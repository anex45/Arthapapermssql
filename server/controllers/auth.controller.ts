import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import type { FirebaseAuthRequest } from '../../src/middleware/auth.ts';
import { authBll } from '../bll/auth.bll.ts';
import { IntegrationKind } from '../../shared/enums.ts';

export class AuthController {
  async status(_req: Request, res: Response) {
    res.json(await authBll.getStatus());
  }

  async register(req: Request, res: Response) {
    if (!authBll.checkRateLimit(req.ip || req.socket.remoteAddress || '')) {
      res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
      return;
    }
    try {
      const result = await authBll.register({
        username: String(req.body?.username || ''),
        password: String(req.body?.password || ''),
        display_name: typeof req.body?.display_name === 'string' ? req.body.display_name : undefined,
        email: typeof req.body?.email === 'string' ? req.body.email : undefined,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  }

  async login(req: Request, res: Response) {
    if (!authBll.checkRateLimit(req.ip || req.socket.remoteAddress || '')) {
      res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
      return;
    }
    try {
      const result = await authBll.login({
        username: String(req.body?.username || ''),
        password: String(req.body?.password || ''),
      });
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
    }
  }

  async firebaseLogin(req: FirebaseAuthRequest, res: Response) {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName = req.user!.name ?? '';
      res.json(await authBll.syncFirebaseSignIn(uid, email, displayName));
    } catch (error: unknown) {
      console.error('Firebase Google sign-in sync failed:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Authentication failed.' });
    }
  }

  async cloudSummary(req: FirebaseAuthRequest, res: Response) {
    try {
      const summary = await authBll.getCloudSummary(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      res.json(summary);
    } catch (error: unknown) {
      console.error('Failed to fetch cloud account summary:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch account summary' });
    }
  }

  async cloudTrades(req: FirebaseAuthRequest, res: Response) {
    try {
      const trades = await authBll.getCloudTrades(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      res.json({ trades });
    } catch (error: unknown) {
      console.error('Failed to fetch cloud trades:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch trades' });
    }
  }

  async me(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await authBll.getCurrentProfile(u));
  }

  async logout(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await authBll.logout(u.jti, u.exp));
  }

  async unlockReplay(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await authBll.unlockReplay(u.id));
  }

  async listUsers(_req: Request, res: Response) {
    res.json(await authBll.listUsersForOwner());
  }

  async getIntegrations(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await authBll.getUserIntegrations(u.id, u.role, u.replay_unlocked));
  }

  async updateIntegrations(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    const b = (req.body || {}) as Record<string, unknown>;
    res.json(
      await authBll.updateUserIntegrations(u.id, u.role, u.replay_unlocked, {
        upstox_access_token: typeof b.upstox_access_token === 'string' ? b.upstox_access_token : undefined,
        upstox_api_key: typeof b.upstox_api_key === 'string' ? b.upstox_api_key : undefined,
        upstox_api_secret: typeof b.upstox_api_secret === 'string' ? b.upstox_api_secret : undefined,
        upstox_redirect_uri: typeof b.upstox_redirect_uri === 'string' ? b.upstox_redirect_uri : undefined,
        telegram_bot_token: typeof b.telegram_bot_token === 'string' ? b.telegram_bot_token : undefined,
        telegram_chat_id: typeof b.telegram_chat_id === 'string' ? b.telegram_chat_id : undefined,
        mssql_connection_string: typeof b.mssql_connection_string === 'string' ? b.mssql_connection_string : undefined,
      })
    );
  }

  async deleteIntegration(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    const kind = String(req.params.kind);
    if (
      kind !== IntegrationKind.UPSTOX &&
      kind !== IntegrationKind.TELEGRAM &&
      kind !== IntegrationKind.MSSQL
    ) {
      res.status(400).json({ error: 'Invalid integration kind.' });
      return;
    }
    res.json(await authBll.removeUserIntegration(u.id, u.role, u.replay_unlocked, kind as IntegrationKind));
  }
}

export const authController = new AuthController();
