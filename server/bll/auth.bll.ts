import {
  buildSessionForCloudUser,
  checkAuthRateLimit,
  clearUserIntegration,
  getAuthStatus,
  getUserIntegrationsMasked,
  listUsersForOwner,
  loginUser,
  registerUser,
  revokeJwt,
  saveUserIntegrations,
  unlockReplayForUser,
  type PublicAuthUser,
} from '../auth.ts';
import { authDal } from '../dal/auth.dal.ts';
import { IntegrationKind } from '../../shared/enums.ts';

export class AuthBll {
  checkRateLimit(ip: string): boolean {
    return checkAuthRateLimit(ip);
  }

  async getStatus() {
    return getAuthStatus();
  }

  async register(input: { username: string; password: string; display_name?: string; email?: string }) {
    return registerUser(input);
  }

  async login(input: { username: string; password: string }) {
    return loginUser(input);
  }

  async syncFirebaseSignIn(uid: string, email: string, displayName: string) {
    const cloudUser = await authDal.upsertCloudUser(uid, email, displayName);
    const result = await buildSessionForCloudUser(cloudUser);
    return { ...result, cloud_user_id: cloudUser.id };
  }

  async getCloudSummary(uid: string, email: string, displayName: string) {
    await authDal.upsertCloudUser(uid, email, displayName);
    return authDal.getCloudAccountSummary(uid);
  }

  async getCloudTrades(uid: string, email: string, displayName: string) {
    await authDal.upsertCloudUser(uid, email, displayName);
    return authDal.listRecentCloudTrades(uid, 50);
  }

  async getCurrentProfile(u: PublicAuthUser) {
    return {
      user: {
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        email: u.email,
        role: u.role,
        replay_unlocked: u.replay_unlocked,
        created_at: u.created_at,
        integration_ready: u.integration_ready,
        has_upstox: u.has_upstox,
        has_telegram: u.has_telegram,
        has_mssql: u.has_mssql,
        uses_owner_env: u.uses_owner_env,
      },
      integrations: await getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked),
    };
  }

  async logout(jti: string, exp: number) {
    await revokeJwt(jti, exp);
    return { ok: true };
  }

  async unlockReplay(userId: number) {
    const updated = await unlockReplayForUser(userId);
    return {
      user: updated,
      integrations: await getUserIntegrationsMasked(updated.id, updated.role, updated.replay_unlocked),
    };
  }

  async listUsersForOwner() {
    return { users: await listUsersForOwner() };
  }

  async getUserIntegrations(userId: number, role: 'owner' | 'user', replayUnlocked: boolean) {
    return getUserIntegrationsMasked(userId, role, replayUnlocked);
  }

  async updateUserIntegrations(
    userId: number,
    role: 'owner' | 'user',
    replayUnlocked: boolean,
    payload: {
      upstox_access_token?: string;
      upstox_api_key?: string;
      upstox_api_secret?: string;
      upstox_redirect_uri?: string;
      telegram_bot_token?: string;
      telegram_chat_id?: string;
      mssql_connection_string?: string;
    }
  ) {
    return saveUserIntegrations(userId, role, replayUnlocked, payload);
  }

  async removeUserIntegration(
    userId: number,
    role: 'owner' | 'user',
    replayUnlocked: boolean,
    kind: IntegrationKind
  ) {
    return clearUserIntegration(userId, role, replayUnlocked, kind);
  }
}

export const authBll = new AuthBll();
