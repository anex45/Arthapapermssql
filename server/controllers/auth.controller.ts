import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import { authBll } from '../bll/auth.bll.ts';
import { IntegrationKind } from '../../shared/enums.ts';

function cookieOptions(req: Request) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isSecure = req.secure || proto === 'https';
  return {
    httpOnly: true,
    path: '/',
    sameSite: (isSecure ? 'none' : 'lax') as 'none' | 'lax',
    secure: isSecure,
  };
}

function setSessionCookie(req: Request, res: Response, token: string) {
  res.cookie('arthapaper_jwt', token, {
    ...cookieOptions(req),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearSessionCookie(req: Request, res: Response) {
  res.clearCookie('arthapaper_jwt', cookieOptions(req));
}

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
      setSessionCookie(req, res, result.token);
      res.status(201).json(result);
    } catch (err) {
      const status =
        err && typeof err === 'object' && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 400;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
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
      setSessionCookie(req, res, result.token);
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
    }
  }

  async me(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await authBll.getCurrentProfile(u));
  }

  async logout(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    clearSessionCookie(req, res);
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

  async deleteAllIntegrations(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await authBll.removeAllUserIntegrations(u.id, u.role, u.replay_unlocked));
  }
}

export const authController = new AuthController();
