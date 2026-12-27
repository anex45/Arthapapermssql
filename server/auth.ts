import type { NextFunction, Request, Response } from 'express';
import { asc, count, eq, lte, or } from 'drizzle-orm';
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  isEncryptionKeyPersistent,
  maskSecret,
  safeEqualSecret,
  signJwt,
  verifyJwt,
  verifyPassword,
} from './cryptoBox.ts';
import { clearOwnerIdCache, db, ensureUserWorkspaceDefaults } from './db.ts';
import { revokedJtis, userIntegrations, users } from '../src/db/schema.ts';
import { updateTelegramConfig } from './telegramService.ts';
import { decodeJwtMeta, updateUpstoxRuntimeConfig } from './upstoxService.ts';

export type UserRole = 'owner' | 'user';

export interface PublicAuthUser {
  id: number;
  username: string;
  display_name: string;
  email: string;
  role: UserRole;
  replay_unlocked: boolean;
  created_at: string;
  integration_ready: boolean;
  has_upstox: boolean;
  has_telegram: boolean;
  has_mssql: boolean;
  uses_owner_env: boolean;
}

export interface AuthRequest extends Request {
  authUser?: PublicAuthUser & { jti: string; exp: number };
}

type UserRow = typeof users.$inferSelect;
type UserIntegrationRow = typeof userIntegrations.$inferSelect;

export interface UserIntegrationsMasked {
  has_upstox: boolean;
  has_upstox_token: boolean;
  has_upstox_api_key: boolean;
  has_upstox_api_secret: boolean;
  upstox_token_masked: string;
  upstox_token_exp: string;
  upstox_token_expired: boolean;
  upstox_user_id: string;
  upstox_redirect_uri: string;
  upstox_source: 'db' | 'owner_env' | 'none';
  has_telegram: boolean;
  telegram_bot_token_masked: string;
  telegram_chat_id_masked: string;
  telegram_source: 'db' | 'owner_env' | 'none';
  has_mssql: boolean;
  mssql_source: 'db' | 'owner_env' | 'none';
  uses_owner_env: boolean;
  encryption_persistent: boolean;
  integration_ready: boolean;
  updated_at: string;
}

// Per-IP sliding-window rate limiter for auth endpoints
const authAttempts = new Map<string, number[]>();
const AUTH_WINDOW_MS = 60_000;
const AUTH_MAX_ATTEMPTS = 15;

export function checkAuthRateLimit(ip: string): boolean {
  const key = ip || 'unknown';
  const now = Date.now();
  const prev = (authAttempts.get(key) || []).filter((t) => now - t < AUTH_WINDOW_MS);
  if (prev.length >= AUTH_MAX_ATTEMPTS) {
    authAttempts.set(key, prev);
    return false;
  }
  prev.push(now);
  authAttempts.set(key, prev);
  if (authAttempts.size > 500) {
    for (const [k, times] of authAttempts.entries()) {
      if (times.every((t) => now - t >= AUTH_WINDOW_MS)) authAttempts.delete(k);
    }
  }
  return true;
}

function deriveUsername(row: UserRow): string {
  if (row.username && row.username.trim()) return row.username.trim().toLowerCase();
  if (row.email && row.email.includes('@')) return row.email.split('@')[0].toLowerCase();
  return row.uid.slice(0, 16).toLowerCase();
}

async function ensureUserIntegrationRow(userId: number) {
  await db
    .insert(userIntegrations)
    .values({ userId, updatedAt: new Date() })
    .onConflictDoNothing({ target: userIntegrations.userId });
}

function getOwnerEnvConfig() {
  const username = (process.env.OWNER_USERNAME || 'ayush').trim().toLowerCase();
  const email = (process.env.OWNER_EMAIL || 'ayushninawe2004@gmail.com').trim().toLowerCase();
  const displayName = (process.env.OWNER_DISPLAY_NAME || 'Ayush').trim() || username;
  const password = (process.env.OWNER_PASSWORD || '').trim();
  return {
    username,
    email,
    displayName,
    password,
    envManaged: password.length > 0,
  };
}

export async function getAuthStatus() {
  const envCfg = getOwnerEnvConfig();
  const [row] = await db.select({ cnt: count() }).from(users);
  const userCount = Number(row?.cnt ?? 0);
  const hasOwner = envCfg.envManaged || userCount > 0;
  return {
    has_users: hasOwner,
    user_count: envCfg.envManaged ? 1 : userCount,
    single_user_mode: true,
    owner_env_managed: envCfg.envManaged,
    paper_trading_only: true,
    encryption_persistent: isEncryptionKeyPersistent(),
    owner_env_available: Boolean(
      (process.env.UPSTOX_ACCESS_TOKEN || '').trim() ||
        (process.env.TELEGRAM_BOT_TOKEN || '').trim() ||
        (process.env.MSSQL_CONNECTION_STRING || '').trim()
    ),
  };
}

export async function getUserIntegrationsMasked(
  userId: number,
  role: UserRole,
  replayUnlocked: boolean
): Promise<UserIntegrationsMasked> {
  await ensureUserIntegrationRow(userId);
  const [row]: UserIntegrationRow[] = await db
    .select()
    .from(userIntegrations)
    .where(eq(userIntegrations.userId, userId));

  const isOwner = role === 'owner';
  const envUpstoxTok = isOwner ? (process.env.UPSTOX_ACCESS_TOKEN || '').trim() : '';
  const envUpstoxKey = isOwner ? (process.env.UPSTOX_API_KEY || '').trim() : '';
  const envUpstoxSecret = isOwner ? (process.env.UPSTOX_API_SECRET || '').trim() : '';
  const envTgBot = isOwner ? (process.env.TELEGRAM_BOT_TOKEN || '').trim() : '';
  const envTgChat = isOwner ? (process.env.TELEGRAM_CHAT_ID || '').trim() : '';
  const envMssql = isOwner ? (process.env.MSSQL_CONNECTION_STRING || '').trim() : '';

  const dbUpstoxTok = decryptSecret(row?.upstoxAccessTokenEnc || '');
  const dbTgBot = decryptSecret(row?.telegramBotTokenEnc || '');
  const dbTgChat = decryptSecret(row?.telegramChatIdEnc || '');

  const hasDbUpstox = Boolean(row?.upstoxAccessTokenEnc || row?.upstoxApiKeyEnc);
  const activeUpstoxTok = dbUpstoxTok || envUpstoxTok;
  const meta = activeUpstoxTok ? decodeJwtMeta(activeUpstoxTok) : { userId: '', expIso: '', expired: true, remainingMinutes: 0 };

  const hasUpstoxToken = Boolean(row?.upstoxAccessTokenEnc || envUpstoxTok);
  const hasUpstoxApiKey = Boolean(row?.upstoxApiKeyEnc || envUpstoxKey);
  const hasUpstoxApiSecret = Boolean(row?.upstoxApiSecretEnc || envUpstoxSecret);
  const hasUpstox = hasDbUpstox || Boolean(envUpstoxTok || envUpstoxKey);

  const upstoxSource: 'db' | 'owner_env' | 'none' = hasDbUpstox ? 'db' : envUpstoxTok || envUpstoxKey ? 'owner_env' : 'none';

  const hasDbTg = Boolean(row?.telegramBotTokenEnc && row?.telegramChatIdEnc);
  const hasEnvTg = Boolean(envTgBot && envTgChat);
  const hasTelegram = hasDbTg || hasEnvTg;
  const telegramSource: 'db' | 'owner_env' | 'none' = hasDbTg ? 'db' : hasEnvTg ? 'owner_env' : 'none';

  const hasDbMssql = Boolean(row?.mssqlConnEnc);
  const hasMssql = hasDbMssql || Boolean(envMssql);
  const mssqlSource: 'db' | 'owner_env' | 'none' = hasDbMssql ? 'db' : envMssql ? 'owner_env' : 'none';

  const usesOwnerEnv = upstoxSource === 'owner_env' || telegramSource === 'owner_env' || mssqlSource === 'owner_env';

  return {
    has_upstox: hasUpstox,
    has_upstox_token: hasUpstoxToken,
    has_upstox_api_key: hasUpstoxApiKey,
    has_upstox_api_secret: hasUpstoxApiSecret,
    upstox_token_masked: dbUpstoxTok
      ? maskSecret(dbUpstoxTok, 6, 4)
      : row?.upstoxTokenMasked || (envUpstoxTok ? maskSecret(envUpstoxTok, 6, 4) : ''),
    upstox_token_exp: meta.expIso || row?.upstoxTokenExp || '',
    upstox_token_expired: !activeUpstoxTok || meta.expired,
    upstox_user_id: meta.userId || row?.upstoxUserId || '',
    upstox_redirect_uri: row?.upstoxRedirectUri || (isOwner ? (process.env.UPSTOX_REDIRECT_URI || '').trim() : ''),
    upstox_source: upstoxSource,
    has_telegram: hasTelegram,
    telegram_bot_token_masked: dbTgBot
      ? maskSecret(dbTgBot, 6, 4)
      : row?.telegramBotTokenMasked || (envTgBot ? maskSecret(envTgBot, 6, 4) : ''),
    telegram_chat_id_masked: dbTgChat
      ? `••••${dbTgChat.slice(-4)}`
      : row?.telegramChatIdMasked || (envTgChat ? `••••${envTgChat.slice(-4)}` : ''),
    telegram_source: telegramSource,
    has_mssql: hasMssql,
    mssql_source: mssqlSource,
    uses_owner_env: usesOwnerEnv,
    encryption_persistent: isEncryptionKeyPersistent(),
    integration_ready: hasUpstox || replayUnlocked,
    updated_at: row?.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
  };
}

async function toPublicUser(row: UserRow): Promise<PublicAuthUser> {
  const role: UserRole = row.role === 'owner' ? 'owner' : 'user';
  const replayUnlocked = Boolean(row.replayUnlocked);
  const integ = await getUserIntegrationsMasked(row.id, role, replayUnlocked);
  const uname = deriveUsername(row);
  return {
    id: Number(row.id),
    username: uname,
    display_name: row.displayName || uname,
    email: row.email || '',
    role,
    replay_unlocked: replayUnlocked,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    integration_ready: integ.integration_ready,
    has_upstox: integ.has_upstox,
    has_telegram: integ.has_telegram,
    has_mssql: integ.has_mssql,
    uses_owner_env: integ.uses_owner_env,
  };
}

export async function syncOwnerRuntimeFromDbOrEnv() {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'owner'))
    .orderBy(asc(users.id))
    .limit(1);

  const [row] = owner
    ? await db.select().from(userIntegrations).where(eq(userIntegrations.userId, owner.id))
    : [];

  const upstoxTok = decryptSecret(row?.upstoxAccessTokenEnc || '') || (process.env.UPSTOX_ACCESS_TOKEN || '').trim();
  const upstoxKey = decryptSecret(row?.upstoxApiKeyEnc || '') || (process.env.UPSTOX_API_KEY || '').trim();
  const upstoxSecret = decryptSecret(row?.upstoxApiSecretEnc || '') || (process.env.UPSTOX_API_SECRET || '').trim();
  const redirectUri = row?.upstoxRedirectUri || (process.env.UPSTOX_REDIRECT_URI || '').trim();

  if (upstoxTok || upstoxKey || upstoxSecret || redirectUri) {
    await updateUpstoxRuntimeConfig({
      access_token: upstoxTok || undefined,
      api_key: upstoxKey || undefined,
      api_secret: upstoxSecret || undefined,
      redirect_uri: redirectUri || undefined,
    });
  }

  const tgBot = decryptSecret(row?.telegramBotTokenEnc || '') || (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChat = decryptSecret(row?.telegramChatIdEnc || '') || (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (tgBot || tgChat) {
    await updateTelegramConfig(tgBot || undefined, tgChat || undefined);
  }
}

async function ensureSingleOwnerRow(username: string, displayName: string, email: string, password: string): Promise<UserRow> {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.role, 'owner'))
    .orderBy(asc(users.id))
    .limit(1);

  const now = new Date();
  const { hash, salt } = hashPassword(password);

  if (existing) {
    const [updated] = await db
      .update(users)
      .set({
        username,
        displayName,
        email,
        passwordHash: hash,
        passwordSalt: salt,
        role: 'owner',
        updatedAt: now,
      })
      .where(eq(users.id, existing.id))
      .returning();
    await ensureUserIntegrationRow(updated.id);
    await ensureUserWorkspaceDefaults(updated.id);
    return updated;
  }

  const [inserted] = await db
    .insert(users)
    .values({
      uid: `owner:${username}`,
      username,
      displayName,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      role: 'owner',
      replayUnlocked: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await ensureUserIntegrationRow(inserted.id);
  await ensureUserWorkspaceDefaults(inserted.id);
  clearOwnerIdCache();
  return inserted;
}

export async function registerUser(input: { username: string; password: string; display_name?: string; email?: string }) {
  const envCfg = getOwnerEnvConfig();
  if (envCfg.envManaged) {
    const err = new Error('Single-user owner credentials are managed by server environment. Registration is disabled.');
    (err as { status?: number }).status = 403;
    throw err;
  }

  const [cntRow] = await db.select({ cnt: count() }).from(users);
  if (Number(cntRow?.cnt ?? 0) > 0) {
    const err = new Error('Single-user mode: the owner account is already set up. Please sign in.');
    (err as { status?: number }).status = 403;
    throw err;
  }

  const rawIdentifier = String(input.username || '').trim().toLowerCase();
  const password = String(input.password || '');
  const inputEmail = String(input.email || '').trim().toLowerCase().slice(0, 120);

  let username = rawIdentifier;
  let email = inputEmail;
  if (rawIdentifier.includes('@')) {
    if (!email) email = rawIdentifier.slice(0, 120);
    const localPart = rawIdentifier.split('@')[0] || 'owner';
    username = localPart.replace(/[^a-z0-9._-]/g, '').slice(0, 32);
    if (username.length < 3) username = `${username}_owner`.slice(0, 32);
  }
  const displayName = String(input.display_name || '').trim().slice(0, 60) || username;

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new Error('Username must be 3–32 characters using letters, numbers, dot, underscore, or hyphen.');
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error('Password must be between 8 and 128 characters.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address or leave it blank.');
  }

  const inserted = await ensureSingleOwnerRow(username, displayName, email, password);
  await syncOwnerRuntimeFromDbOrEnv();

  const user = await toPublicUser(inserted);
  const token = signJwt({ sub: user.id, username: user.username, role: 'owner' });
  return {
    token,
    user,
    integrations: await getUserIntegrationsMasked(user.id, 'owner', user.replay_unlocked),
  };
}

export async function loginUser(input: { username: string; password: string }) {
  const identifier = String(input.username || '').trim().toLowerCase();
  const password = String(input.password || '');
  if (!identifier || !password) {
    throw new Error('Username and password are required.');
  }

  const envCfg = getOwnerEnvConfig();
  if (envCfg.envManaged) {
    const idMatches = identifier === envCfg.username || (Boolean(envCfg.email) && identifier === envCfg.email);
    const pwMatches = safeEqualSecret(password, envCfg.password);
    if (!idMatches || !pwMatches) {
      throw new Error('Invalid username or password.');
    }
    const ownerRow = await ensureSingleOwnerRow(envCfg.username, envCfg.displayName, envCfg.email, envCfg.password);
    await syncOwnerRuntimeFromDbOrEnv();
    const user = await toPublicUser(ownerRow);
    const token = signJwt({ sub: user.id, username: user.username, role: 'owner' });
    return {
      token,
      user,
      integrations: await getUserIntegrationsMasked(user.id, 'owner', user.replay_unlocked),
    };
  }

  const [row] = await db
    .select()
    .from(users)
    .where(or(eq(users.username, identifier), eq(users.email, identifier)))
    .limit(1);

  if (
    !row ||
    row.role !== 'owner' ||
    !row.passwordHash ||
    !row.passwordSalt ||
    !verifyPassword(password, row.passwordHash, row.passwordSalt)
  ) {
    throw new Error('Invalid username or password.');
  }

  await syncOwnerRuntimeFromDbOrEnv();
  const user = await toPublicUser(row);
  const token = signJwt({ sub: user.id, username: user.username, role: 'owner' });
  return {
    token,
    user,
    integrations: await getUserIntegrationsMasked(user.id, 'owner', user.replay_unlocked),
  };
}

export async function revokeJwt(jti: string, exp: number) {
  const nowSec = Math.floor(Date.now() / 1000);
  await db.delete(revokedJtis).where(lte(revokedJtis.expiresAt, nowSec));
  await db.insert(revokedJtis).values({ jti, expiresAt: exp }).onConflictDoNothing({ target: revokedJtis.jti });
}

export function requireJwt(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const claims = verifyJwt(match[1].trim());
  if (!claims) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  void (async () => {
    try {
      const [revoked] = await db
        .select({ jti: revokedJtis.jti })
        .from(revokedJtis)
        .where(eq(revokedJtis.jti, claims.jti))
        .limit(1);
      if (revoked) {
        res.status(401).json({ error: 'Session has been signed out. Please sign in again.' });
        return;
      }
      const [row] = await db.select().from(users).where(eq(users.id, claims.sub)).limit(1);
      if (!row || row.role !== 'owner') {
        res.status(401).json({ error: 'Account no longer exists.' });
        return;
      }
      req.authUser = {
        ...(await toPublicUser(row)),
        jti: claims.jti,
        exp: claims.exp,
      };
      next();
    } catch (err) {
      console.error('Auth verification error:', err);
      res.status(500).json({ error: 'Database verification failed. Please try again.' });
    }
  })();
}

export function requireOwner(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'owner') {
    res.status(403).json({ error: 'Owner permission required.' });
    return;
  }
  next();
}

export async function unlockReplayForUser(userId: number) {
  const [row] = await db
    .update(users)
    .set({ replayUnlocked: true, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();
  return toPublicUser(row);
}

export async function saveUserIntegrations(
  userId: number,
  role: UserRole,
  replayUnlocked: boolean,
  input: {
    upstox_access_token?: string;
    upstox_api_key?: string;
    upstox_api_secret?: string;
    upstox_redirect_uri?: string;
    telegram_bot_token?: string;
    telegram_chat_id?: string;
    mssql_connection_string?: string;
  }
): Promise<UserIntegrationsMasked> {
  await ensureUserIntegrationRow(userId);
  const [cur] = await db.select().from(userIntegrations).where(eq(userIntegrations.userId, userId));

  const upstoxTok = typeof input.upstox_access_token === 'string' && input.upstox_access_token.trim()
    ? input.upstox_access_token.trim()
    : '';
  const upstoxKey = typeof input.upstox_api_key === 'string' && input.upstox_api_key.trim()
    ? input.upstox_api_key.trim()
    : '';
  const upstoxSecret = typeof input.upstox_api_secret === 'string' && input.upstox_api_secret.trim()
    ? input.upstox_api_secret.trim()
    : '';
  const redirectUri = typeof input.upstox_redirect_uri === 'string'
    ? input.upstox_redirect_uri.trim().slice(0, 300)
    : cur.upstoxRedirectUri;

  const tgBot = typeof input.telegram_bot_token === 'string' && input.telegram_bot_token.trim()
    ? input.telegram_bot_token.trim()
    : '';
  const tgChat = typeof input.telegram_chat_id === 'string' && input.telegram_chat_id.trim()
    ? input.telegram_chat_id.trim()
    : '';
  const mssqlConn = typeof input.mssql_connection_string === 'string' && input.mssql_connection_string.trim()
    ? input.mssql_connection_string.trim()
    : '';

  const tokMeta = upstoxTok ? decodeJwtMeta(upstoxTok) : null;

  await db
    .update(userIntegrations)
    .set({
      upstoxAccessTokenEnc: upstoxTok ? encryptSecret(upstoxTok) : cur.upstoxAccessTokenEnc,
      upstoxApiKeyEnc: upstoxKey ? encryptSecret(upstoxKey) : cur.upstoxApiKeyEnc,
      upstoxApiSecretEnc: upstoxSecret ? encryptSecret(upstoxSecret) : cur.upstoxApiSecretEnc,
      upstoxRedirectUri: redirectUri,
      upstoxTokenMasked: upstoxTok ? maskSecret(upstoxTok, 6, 4) : cur.upstoxTokenMasked,
      upstoxTokenExp: tokMeta ? tokMeta.expIso : cur.upstoxTokenExp,
      upstoxUserId: tokMeta ? tokMeta.userId : cur.upstoxUserId,
      upstoxLastStatus: upstoxTok || upstoxKey ? 'saved_encrypted' : cur.upstoxLastStatus,
      telegramBotTokenEnc: tgBot ? encryptSecret(tgBot) : cur.telegramBotTokenEnc,
      telegramChatIdEnc: tgChat ? encryptSecret(tgChat) : cur.telegramChatIdEnc,
      telegramBotTokenMasked: tgBot ? maskSecret(tgBot, 6, 4) : cur.telegramBotTokenMasked,
      telegramChatIdMasked: tgChat ? `••••${tgChat.slice(-4)}` : cur.telegramChatIdMasked,
      mssqlConnEnc: mssqlConn ? encryptSecret(mssqlConn) : cur.mssqlConnEnc,
      updatedAt: new Date(),
    })
    .where(eq(userIntegrations.userId, userId));

  if (role === 'owner') {
    if (upstoxTok || upstoxKey || upstoxSecret || typeof input.upstox_redirect_uri === 'string') {
      await updateUpstoxRuntimeConfig({
        access_token: upstoxTok || undefined,
        api_key: upstoxKey || undefined,
        api_secret: upstoxSecret || undefined,
        redirect_uri: redirectUri || undefined,
      });
    }
    if (tgBot || tgChat) {
      await updateTelegramConfig(tgBot || undefined, tgChat || undefined);
    }
  }

  return getUserIntegrationsMasked(userId, role, replayUnlocked);
}

export async function clearUserIntegration(
  userId: number,
  role: UserRole,
  replayUnlocked: boolean,
  kind: 'upstox' | 'telegram' | 'mssql'
): Promise<UserIntegrationsMasked> {
  await ensureUserIntegrationRow(userId);
  const now = new Date();
  if (kind === 'upstox') {
    await db
      .update(userIntegrations)
      .set({
        upstoxAccessTokenEnc: '',
        upstoxApiKeyEnc: '',
        upstoxApiSecretEnc: '',
        upstoxRedirectUri: '',
        upstoxTokenMasked: '',
        upstoxTokenExp: '',
        upstoxUserId: '',
        upstoxLastStatus: 'not_configured',
        updatedAt: now,
      })
      .where(eq(userIntegrations.userId, userId));
  } else if (kind === 'telegram') {
    await db
      .update(userIntegrations)
      .set({
        telegramBotTokenEnc: '',
        telegramChatIdEnc: '',
        telegramBotTokenMasked: '',
        telegramChatIdMasked: '',
        updatedAt: now,
      })
      .where(eq(userIntegrations.userId, userId));
  } else if (kind === 'mssql') {
    await db
      .update(userIntegrations)
      .set({ mssqlConnEnc: '', updatedAt: now })
      .where(eq(userIntegrations.userId, userId));
  }
  if (role === 'owner') {
    await syncOwnerRuntimeFromDbOrEnv();
  }
  return getUserIntegrationsMasked(userId, role, replayUnlocked);
}

export async function listUsersForOwner() {
  const rows = await db.select().from(users).orderBy(asc(users.id));
  return Promise.all(rows.map((r) => toPublicUser(r)));
}
