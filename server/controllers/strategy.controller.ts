import type { Request, Response } from 'express';
import type { AuthRequest } from '../auth.ts';
import { strategyBll } from '../bll/strategy.bll.ts';
import type { ReplayScenario } from '../instruments.ts';

export class StrategyController {
  candles(req: Request, res: Response) {
    res.json(strategyBll.getCandles(String(req.params.symbol || 'RELIANCE'), req.query.full === '1'));
  }

  async scanner(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.runScanner(uid));
  }

  async goalPlan(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.generateGoalPlan(uid, (req.body || {}) as Record<string, unknown>));
  }

  async activateGoalPlan(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.activateGoalPlan(uid, (req.body || {}) as Record<string, unknown>));
  }

  async backtest(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(
      await strategyBll.runBacktest(
        uid,
        String(req.body?.symbol || 'RELIANCE'),
        req.body?.scenario as ReplayScenario | undefined,
        (req.body?.params || {}) as Record<string, unknown>,
        {
          market_days: req.body?.market_days,
          start_date: req.body?.start_date,
          end_date: req.body?.end_date,
        }
      )
    );
  }

  async optimize(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.runOptimize(uid, (req.body || {}) as Record<string, unknown>));
  }

  async listRuns(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.listStrategyRuns(uid));
  }

  listScripts(_req: Request, res: Response) {
    res.json(strategyBll.getBuiltinPythonScripts());
  }

  async listCustom(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.listCustomStrategies(uid));
  }

  async previewCustom(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.previewCustomStrategy(uid, (req.body || {}) as Record<string, unknown>));
  }

  async createCustom(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const out = await strategyBll.createCustomStrategy(uid, (req.body || {}) as Record<string, unknown>);
    res.status(out.status).json(out.body);
  }

  async updateCustom(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const out = await strategyBll.updateCustomStrategy(uid, Number(req.params.id), (req.body || {}) as Record<string, unknown>);
    res.status(out.status).json(out.body);
  }

  async deleteCustom(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.deleteCustomStrategy(uid, Number(req.params.id)));
  }

  async runCustom(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    const out = await strategyBll.runCustomStrategy(uid, Number(req.params.id), (req.body || {}) as Record<string, unknown>);
    res.status(out.status).json(out.body);
  }

  async arena(req: Request, res: Response) {
    const uid = (req as AuthRequest).authUser!.id;
    res.json(await strategyBll.runStrategyArena(uid, (req.body || {}) as Record<string, unknown>));
  }
}

export const strategyController = new StrategyController();
