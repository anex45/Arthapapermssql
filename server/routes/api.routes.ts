import { Router } from 'express';
import { type AuthRequest, requireJwt, requireOwner } from '../auth.ts';
import { requireAuth as requireFirebaseAuth, type FirebaseAuthRequest } from '../../src/middleware/auth.ts';
import { asyncRoute } from '../controllers/http.ts';
import { authController } from '../controllers/auth.controller.ts';
import { systemController } from '../controllers/system.controller.ts';
import { tradingController } from '../controllers/trading.controller.ts';
import { strategyController } from '../controllers/strategy.controller.ts';
import { workspaceController } from '../controllers/workspace.controller.ts';
import { integrationsController } from '../controllers/integrations.controller.ts';

const PUBLIC_API_ROUTES = new Set([
  'GET:/api/health',
  'GET:/api/auth/status',
  'POST:/api/auth/register',
  'POST:/api/auth/login',
  'POST:/api/auth/firebase',
  'GET:/api/cloud/summary',
  'GET:/api/cloud/trades',
  'GET:/api/upstox/callback',
  'POST:/api/upstox/notifier',
]);

export function createApiRouter(): Router {
  const router = Router();

  // Public health & authentication routes
  router.get('/health', (req, res) => systemController.health(req, res));
  router.get('/auth/status', asyncRoute((req, res) => authController.status(req, res)));
  router.post('/auth/register', (req, res) => void authController.register(req, res));
  router.post('/auth/login', (req, res) => void authController.login(req, res));
  router.post('/auth/firebase', requireFirebaseAuth, (req, res) =>
    void authController.firebaseLogin(req as FirebaseAuthRequest, res)
  );
  router.get('/cloud/summary', requireFirebaseAuth, (req, res) =>
    void authController.cloudSummary(req as FirebaseAuthRequest, res)
  );
  router.get('/cloud/trades', requireFirebaseAuth, (req, res) =>
    void authController.cloudTrades(req as FirebaseAuthRequest, res)
  );
  router.get('/upstox/callback', (req, res) => integrationsController.upstoxCallback(req, res));
  router.post('/upstox/notifier', asyncRoute((req, res) => integrationsController.upstoxNotifierWebhook(req, res)));

  // Enforce JWT Bearer authentication on all remaining /api/* routes
  router.use((req, res, next) => {
    const key = `${req.method.toUpperCase()}:/api${req.path === '/' ? '' : req.path}`;
    if (PUBLIC_API_ROUTES.has(key)) {
      next();
      return;
    }
    requireJwt(req as AuthRequest, res, next);
  });

  // Auth profile, role & per-user encrypted integrations
  router.get('/auth/me', asyncRoute((req, res) => authController.me(req, res)));
  router.post('/auth/logout', asyncRoute((req, res) => authController.logout(req, res)));
  router.post('/auth/unlock-replay', asyncRoute((req, res) => authController.unlockReplay(req, res)));
  router.get('/auth/users', requireOwner, asyncRoute((req, res) => authController.listUsers(req, res)));
  router.get('/user/integrations', asyncRoute((req, res) => authController.getIntegrations(req, res)));
  router.put('/user/integrations', asyncRoute((req, res) => authController.updateIntegrations(req, res)));
  router.delete('/user/integrations/:kind', asyncRoute((req, res) => authController.deleteIntegration(req, res)));

  // System defaults, SSE stream & dashboard overview
  router.get('/system/defaults', asyncRoute((req, res) => systemController.defaults(req, res)));
  router.get('/stream', (req, res) => systemController.stream(req, res));
  router.get('/overview', asyncRoute((req, res) => systemController.overview(req, res)));

  // Market candles, scanner, goal planner, strategy lab, custom Python scripts & arena
  router.get('/candles/:symbol', (req, res) => strategyController.candles(req, res));
  router.get('/scanner', asyncRoute((req, res) => strategyController.scanner(req, res)));
  router.post('/goal-plan', asyncRoute((req, res) => strategyController.goalPlan(req, res)));
  router.post('/goal-plan/activate', asyncRoute((req, res) => strategyController.activateGoalPlan(req, res)));
  router.post('/strategy/backtest', asyncRoute((req, res) => strategyController.backtest(req, res)));
  router.post('/strategy/optimize', asyncRoute((req, res) => strategyController.optimize(req, res)));
  router.get('/strategy/runs', asyncRoute((req, res) => strategyController.listRuns(req, res)));
  router.get('/strategy/scripts', (req, res) => strategyController.listScripts(req, res));
  router.get('/strategy/custom', asyncRoute((req, res) => strategyController.listCustom(req, res)));
  router.post('/strategy/custom/preview', asyncRoute((req, res) => strategyController.previewCustom(req, res)));
  router.post('/strategy/custom', asyncRoute((req, res) => strategyController.createCustom(req, res)));
  router.put('/strategy/custom/:id', asyncRoute((req, res) => strategyController.updateCustom(req, res)));
  router.delete('/strategy/custom/:id', asyncRoute((req, res) => strategyController.deleteCustom(req, res)));
  router.post('/strategy/custom/:id/run', asyncRoute((req, res) => strategyController.runCustom(req, res)));
  router.post('/strategy/arena', asyncRoute((req, res) => strategyController.arena(req, res)));

  // Paper execution, positions, journal, attribution, fees, replay, risk, live feed & auto-trader
  router.post('/paper/order', (req, res) => void tradingController.placeOrder(req, res));
  router.patch('/paper/positions/:id', asyncRoute((req, res) => tradingController.updatePosition(req, res)));
  router.post('/paper/positions/:id/close', (req, res) => void tradingController.closePosition(req, res));
  router.post('/paper/squareoff-all', asyncRoute((req, res) => tradingController.squareOffAll(req, res)));
  router.get('/journal', asyncRoute((req, res) => tradingController.journal(req, res)));
  router.get('/analytics/strategy-stock', asyncRoute((req, res) => tradingController.strategyStockAttribution(req, res)));
  router.post('/fees/calculate', (req, res) => tradingController.calculateFees(req, res));
  router.get('/replay', (req, res) => tradingController.replayStatus(req, res));
  router.post('/replay/load', asyncRoute((req, res) => tradingController.loadReplay(req, res)));
  router.post('/replay/step', asyncRoute((req, res) => tradingController.stepReplay(req, res)));
  router.post('/replay/play', (req, res) => tradingController.playReplay(req, res));
  router.post('/replay/pause', (req, res) => tradingController.pauseReplay(req, res));
  router.post('/replay/speed', (req, res) => tradingController.speedReplay(req, res));
  router.get('/risk', asyncRoute((req, res) => tradingController.getRisk(req, res)));
  router.put('/risk', asyncRoute((req, res) => tradingController.updateRisk(req, res)));
  router.get('/live-feed/status', (req, res) => tradingController.liveFeedStatus(req, res));
  router.post('/live-feed/start', asyncRoute((req, res) => tradingController.startLiveFeed(req, res)));
  router.post('/live-feed/stop', (req, res) => tradingController.stopLiveFeed(req, res));
  router.post('/auto-trader/start', asyncRoute((req, res) => tradingController.startAutoTrader(req, res)));
  router.post('/auto-trader/stop', asyncRoute((req, res) => tradingController.stopAutoTrader(req, res)));
  router.get('/top-picks', asyncRoute((req, res) => tradingController.topPicks(req, res)));

  // Workspace modules: coach, portfolio, alerts, reports, challenges, exports, watchlists, playbook, routines
  router.get('/coach', asyncRoute((req, res) => workspaceController.coach(req, res)));
  router.get('/portfolio', asyncRoute((req, res) => workspaceController.portfolio(req, res)));
  router.get('/alerts', asyncRoute((req, res) => workspaceController.listAlerts(req, res)));
  router.post('/alerts', asyncRoute((req, res) => workspaceController.createAlert(req, res)));
  router.patch('/alerts/:id', asyncRoute((req, res) => workspaceController.updateAlert(req, res)));
  router.delete('/alerts/:id', asyncRoute((req, res) => workspaceController.deleteAlert(req, res)));
  router.get('/reports/summary', asyncRoute((req, res) => workspaceController.reportsSummary(req, res)));
  router.get('/reports/csv/:kind', asyncRoute((req, res) => workspaceController.reportsCsv(req, res)));
  router.get('/challenges', asyncRoute((req, res) => workspaceController.challenges(req, res)));
  router.get('/exports/source-zip', (req, res) => workspaceController.exportSourceZip(req, res));
  router.get('/exports/doc/:docName', (req, res) => workspaceController.exportDoc(req, res));
  router.get('/exports/:kind', (req, res) => workspaceController.exportPythonArtifact(req, res));
  router.get('/watchlists', asyncRoute((req, res) => workspaceController.listWatchlists(req, res)));
  router.post('/watchlists', asyncRoute((req, res) => workspaceController.createWatchlist(req, res)));
  router.put('/watchlists/:id', asyncRoute((req, res) => workspaceController.updateWatchlist(req, res)));
  router.delete('/watchlists/:id', asyncRoute((req, res) => workspaceController.deleteWatchlist(req, res)));
  router.get('/watchlists/screener', asyncRoute((req, res) => workspaceController.screener(req, res)));
  router.get('/playbook', asyncRoute((req, res) => workspaceController.listPlaybook(req, res)));
  router.post('/playbook', asyncRoute((req, res) => workspaceController.createPlaybook(req, res)));
  router.put('/playbook/:id', asyncRoute((req, res) => workspaceController.updatePlaybook(req, res)));
  router.delete('/playbook/:id', asyncRoute((req, res) => workspaceController.deletePlaybook(req, res)));
  router.get('/routines', asyncRoute((req, res) => workspaceController.listRoutines(req, res)));
  router.post('/routines', asyncRoute((req, res) => workspaceController.createRoutine(req, res)));
  router.patch('/routines/:id', asyncRoute((req, res) => workspaceController.updateRoutine(req, res)));
  router.delete('/routines/:id', asyncRoute((req, res) => workspaceController.deleteRoutine(req, res)));
  router.post('/routines/reset', asyncRoute((req, res) => workspaceController.resetRoutines(req, res)));

  // External integrations: Upstox & Telegram
  router.get('/upstox/ws-authorize', asyncRoute((req, res) => integrationsController.authorizeUpstoxWs(req, res)));
  router.get('/upstox/status', asyncRoute((req, res) => integrationsController.upstoxStatus(req, res)));
  router.post('/upstox/config', requireOwner, asyncRoute((req, res) => integrationsController.upstoxConfig(req, res)));
  router.post('/upstox/verify', requireOwner, asyncRoute((req, res) => integrationsController.verifyUpstox(req, res)));
  router.post('/upstox/oauth-url', requireOwner, asyncRoute((req, res) => integrationsController.upstoxOAuthUrl(req, res)));
  router.post('/upstox/exchange-code', requireOwner, asyncRoute((req, res) => integrationsController.exchangeUpstoxCode(req, res)));
  router.post('/upstox/request-token-v3', requireOwner, asyncRoute((req, res) => integrationsController.requestUpstoxTokenV3(req, res)));
  router.post('/upstox/sync-market', asyncRoute((req, res) => integrationsController.syncUpstoxMarket(req, res)));
  router.get('/telegram/status', asyncRoute((req, res) => integrationsController.telegramStatus(req, res)));
  router.post('/telegram/config', requireOwner, asyncRoute((req, res) => integrationsController.telegramConfig(req, res)));
  router.post('/telegram/test', requireOwner, asyncRoute((req, res) => integrationsController.telegramTest(req, res)));
  router.post('/telegram/polling', requireOwner, asyncRoute((req, res) => integrationsController.telegramPolling(req, res)));
  router.post('/telegram/simulate-cmd', asyncRoute((req, res) => integrationsController.telegramSimulate(req, res)));

  return router;
}
