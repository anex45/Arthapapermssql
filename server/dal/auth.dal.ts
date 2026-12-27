import { getCloudAccountSummary, getOrCreateCloudUser, listRecentCloudTradesForUid } from '../../src/db/users.ts';

export class AuthDal {
  async upsertCloudUser(uid: string, email: string, displayName: string) {
    return getOrCreateCloudUser(uid, email, displayName);
  }

  async getCloudAccountSummary(uid: string) {
    return getCloudAccountSummary(uid);
  }

  async listRecentCloudTrades(uid: string, limit = 50) {
    return listRecentCloudTradesForUid(uid, limit);
  }
}

export const authDal = new AuthDal();
