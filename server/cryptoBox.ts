import crypto from 'crypto';

// Secrets loaded from env with ephemeral in-memory CSPRNG fallback (never hardcoded)
const EPHEMERAL_JWT_KEY = crypto.randomBytes(32);
const EPHEMERAL_ENC_KEY = crypto.randomBytes(32);

function getJwtKey(): Buffer {
  const raw = (process.env.JWT_SECRET || '').trim();
  if (!raw) return EPHEMERAL_JWT_KEY;
  return crypto.createHash('sha256').update(raw).digest();
}

function getEncryptionKey(): Buffer {
  const raw = (process.env.CREDENTIALS_ENCRYPTION_KEY || '').trim();
  if (!raw) return EPHEMERAL_ENC_KEY;
  return crypto.createHash('sha256').update(raw).digest();
}

export function isEncryptionKeyPersistent(): boolean {
  return Boolean((process.env.CREDENTIALS_ENCRYPTION_KEY || '').trim());
}

export function encryptSecret(plaintext: string): string {
  const clean = plaintext.trim();
  if (!clean) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(packed: string): string {
  if (!packed) return '';
  const parts = packed.split('.');
  if (parts.length !== 3) return '';
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hashHex: string, saltHex: string): boolean {
  if (!password || !hashHex || !saltHex) return false;
  try {
    const computed = crypto.scryptSync(password, saltHex, 64);
    const stored = Buffer.from(hashHex, 'hex');
    if (computed.length !== stored.length) return false;
    return crypto.timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
}

export function safeEqualSecret(a: string, b: string): boolean {
  if (!a || !b) return false;
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

export interface JwtClaims {
  sub: number;
  username: string;
  role: 'owner' | 'user';
  jti: string;
  iat: number;
  exp: number;
}

export function signJwt(claims: { sub: number; username: string; role: 'owner' | 'user' }, ttlSeconds = 60 * 60 * 24 * 7): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const fullClaims: JwtClaims = {
    sub: claims.sub,
    username: claims.username,
    role: claims.role,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + ttlSeconds,
  };
  const payload = Buffer.from(JSON.stringify(fullClaims)).toString('base64url');
  const data = `${header}.${payload}`;
  const sig = crypto.createHmac('sha256', getJwtKey()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyJwt(token: string): JwtClaims | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  try {
    const data = `${header}.${payload}`;
    const expected = crypto.createHmac('sha256', getJwtKey()).update(data).digest();
    const provided = Buffer.from(sig, 'base64url');
    if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
      return null;
    }
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<JwtClaims>;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof claims.sub !== 'number' ||
      typeof claims.username !== 'string' ||
      (claims.role !== 'owner' && claims.role !== 'user') ||
      typeof claims.jti !== 'string' ||
      typeof claims.exp !== 'number' ||
      claims.exp <= now
    ) {
      return null;
    }
    return claims as JwtClaims;
  } catch {
    return null;
  }
}

export function maskSecret(value: string, head = 4, tail = 4): string {
  if (!value) return '';
  if (value.length <= head + tail + 2) return '••••••••';
  return `${value.slice(0, head)}••••${value.slice(-tail)}`;
}
