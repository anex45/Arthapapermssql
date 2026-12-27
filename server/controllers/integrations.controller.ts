import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import { integrationsBll } from '../bll/integrations.bll.ts';

export class IntegrationsController {
  async authorizeUpstoxWs(_req: Request, res: Response) {
    res.json(await integrationsBll.authorizeWsV3());
  }

  async upstoxStatus(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await integrationsBll.getUpstoxStatusForUser(u));
  }

  async upstoxConfig(req: Request, res: Response) {
    res.json(
      await integrationsBll.updateUpstoxConfig({
        access_token: req.body?.access_token,
        api_key: req.body?.api_key,
        api_secret: req.body?.api_secret,
        redirect_uri: req.body?.redirect_uri,
      })
    );
  }

  async verifyUpstox(_req: Request, res: Response) {
    res.json(await integrationsBll.verifyUpstoxToken());
  }

  async upstoxOAuthUrl(req: Request, res: Response) {
    res.json(await integrationsBll.getUpstoxOAuthUrl(req.body?.redirect_uri));
  }

  async exchangeUpstoxCode(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(
      await integrationsBll.exchangeUpstoxCode(
        uid,
        String(req.body?.code || ''),
        req.body?.state,
        req.body?.redirect_uri
      )
    );
  }

  upstoxCallback(req: Request, res: Response) {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (!code) {
      res.status(400).send('Missing Upstox authorization code. Return to ArthaPaper Integrations.');
      return;
    }
    integrationsBll
      .handleUpstoxCallback(code, state)
      .then(() => {
        res.send('Upstox token generated successfully and stored in ArthaPaper server memory. You may close this tab.');
      })
      .catch((err: Error) => {
        res.status(400).send(`Token exchange failed: ${err.message}`);
      });
  }

  async requestUpstoxTokenV3(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await integrationsBll.requestUpstoxV3Token(uid));
  }

  async upstoxNotifierWebhook(req: Request, res: Response) {
    res.json(await integrationsBll.handleUpstoxNotifierWebhook((req.body || {}) as Record<string, unknown>));
  }

  async syncUpstoxMarket(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const windowInput = {
      market_days: req.body?.market_days,
      start_date: req.body?.start_date,
      end_date: req.body?.end_date,
    };
    res.json(await integrationsBll.syncLiveUpstoxMarket(uid, windowInput));
  }

  async upstoxTradingDays(req: Request, res: Response) {
    res.json(
      await integrationsBll.getTradingDays({
        market_days: req.query?.days,
        start_date: req.query?.from,
        end_date: req.query?.to,
      })
    );
  }

  async telegramStatus(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await integrationsBll.getTelegramStatusForUser(u));
  }

  async telegramConfig(req: Request, res: Response) {
    res.json(await integrationsBll.updateTelegram(req.body?.bot_token, req.body?.chat_id));
  }

  async telegramTest(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await integrationsBll.sendTelegramTest(uid));
  }

  async telegramPolling(req: Request, res: Response) {
    res.json(await integrationsBll.setTelegramPolling(Boolean(req.body?.enable)));
  }

  async telegramSimulate(req: Request, res: Response) {
    res.json(await integrationsBll.simulateTelegramCommand(String(req.body?.command || '/status')));
  }
}

export const integrationsController = new IntegrationsController();
