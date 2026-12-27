import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import { systemBll } from '../bll/system.bll.ts';
import { PAPER_TRADING_ONLY, getReplayState, subscribeEvents } from '../paperEngine.ts';

export class SystemController {
  health(_req: Request, res: Response) {
    res.json(systemBll.getHealth());
  }

  async defaults(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await systemBll.getSystemDefaults(u));
  }

  stream(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    send('connected', { paper_trading_only: PAPER_TRADING_ONLY, replay: getReplayState() });
    const unsub = subscribeEvents(send);
    const keepAlive = setInterval(() => res.write(': ping\n\n'), 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsub();
    });
  }

  async overview(req: Request, res: Response) {
    const u = (req as AuthRequest).authUser!;
    res.json(await systemBll.getOverview(u));
  }
}

export const systemController = new SystemController();
