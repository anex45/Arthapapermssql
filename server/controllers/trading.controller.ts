import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import { tradingBll } from '../bll/trading.bll.ts';
import type { ReplayScenario } from '../instruments.ts';

export class TradingController {
  async placeOrder(req: Request, res: Response) {
    try {
      const uid = (req as AuthRequest).authUser!.id;
      const result = await tradingBll.placeOrder(uid, {
        symbol: String(req.body?.symbol || ''),
        direction: String(req.body?.direction || 'BUY'),
        qty: Number(req.body?.qty || 1),
        leverage: Number(req.body?.leverage || 5),
        stop_loss: Number(req.body?.stop_loss || 0),
        target_price: Number(req.body?.target_price || 0),
        trailing_trigger: req.body?.trailing_trigger ? Number(req.body.trailing_trigger) : undefined,
        strategy_tag: String(req.body?.strategy_tag || 'Manual Ticket'),
        rationale: String(req.body?.rationale || 'User-initiated capital-aware bracket paper order.'),
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  }

  async updatePosition(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const id = Number(req.params.id);
    const result = await tradingBll.modifyPositionBracket(
      uid,
      id,
      req.body?.stop_loss !== undefined ? Number(req.body.stop_loss) : undefined,
      req.body?.target_price !== undefined ? Number(req.body.target_price) : undefined
    );
    if (!result) {
      res.status(404).json({ error: 'Position not found' });
      return;
    }
    res.json(result);
  }

  async closePosition(req: Request, res: Response) {
    try {
      const uid = (req as AuthRequest).authUser!.id;
      const result = await tradingBll.closePosition(uid, Number(req.params.id));
      if (!result) {
        res.status(404).json({ error: 'Position not found' });
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  }

  async squareOffAll(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.squareOffAll(uid));
  }

  async journal(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.getJournal(uid));
  }

  async strategyStockAttribution(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.getStrategyStockAttribution(uid));
  }

  calculateFees(req: Request, res: Response) {
    res.json(tradingBll.calculateFees(req.body || {}));
  }

  replayStatus(_req: Request, res: Response) {
    res.json(tradingBll.getReplayStatus());
  }

  async loadReplay(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const scenario = (req.body?.scenario || 'trending_bull') as ReplayScenario;
    const cursor = req.body?.cursor ? Number(req.body.cursor) : 24;
    const windowInput = {
      market_days: req.body?.market_days,
      start_date: req.body?.start_date,
      end_date: req.body?.end_date,
    };
    res.json(await tradingBll.loadReplay(uid, scenario, cursor, windowInput));
  }

  async stepReplay(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const bars = Math.max(1, Math.min(10, Number(req.body?.bars || 1)));
    res.json(await tradingBll.stepReplay(uid, bars));
  }

  playReplay(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(tradingBll.playReplay(uid, req.body?.speed ? Number(req.body.speed) : undefined));
  }

  pauseReplay(_req: Request, res: Response) {
    res.json(tradingBll.pauseReplay());
  }

  speedReplay(req: Request, res: Response) {
    res.json(tradingBll.changeReplaySpeed(Number(req.body?.speed || 4)));
  }

  async getRisk(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.getRiskState(uid));
  }

  async updateRisk(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.updateRiskState(uid, (req.body || {}) as Record<string, unknown>));
  }

  liveFeedStatus(_req: Request, res: Response) {
    res.json(tradingBll.getLiveFeedState());
  }

  async startLiveFeed(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.startLiveFeed(uid, req.body?.interval_ms ? Number(req.body.interval_ms) : undefined));
  }

  stopLiveFeed(_req: Request, res: Response) {
    res.json(tradingBll.stopLiveFeed());
  }

  async startAutoTrader(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.startAutoTrader(uid, (req.body || {}) as Record<string, unknown>));
  }

  async stopAutoTrader(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await tradingBll.stopAutoTrader(uid));
  }

  async topPicks(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(
      await tradingBll.getTopPicks(uid, {
        scope: typeof req.query.scope === 'string' ? req.query.scope : 'all',
        capital: req.query.capital ? Number(req.query.capital) : undefined,
        leverage: req.query.leverage ? Number(req.query.leverage) : undefined,
      })
    );
  }
}

export const tradingController = new TradingController();
