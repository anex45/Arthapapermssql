import { getUserIntegrationsMasked, saveUserIntegrations, type PublicAuthUser } from '../auth.ts';
import { tradingDal } from '../dal/trading.dal.ts';
import { broadcast, getTodayNetStats, refreshLiveUpstoxMarketData } from '../paperEngine.ts';
import {
  getTelegramStatus,
  sendTelegramAlert,
  startTelegramPolling,
  stopTelegramPolling,
  testSimulateTelegramCommand,
  updateTelegramConfig,
} from '../telegramService.ts';
import {
  acceptNotifierWebhookToken,
  authorizeUpstoxWsFeedV3,
  createOAuthLoginUrl,
  exchangeUpstoxAuthCode,
  fetchUpstoxTradingDates,
  getUpstoxRuntimeAccessToken,
  getUpstoxStatus,
  requestUpstoxAccessTokenV3,
  updateUpstoxRuntimeConfig,
  verifyUpstoxTokenHealth,
} from '../upstoxService.ts';
import { getUpstoxCalendarInfo, type MarketWindowInput } from '../instruments.ts';
import { TradeMode } from '../../shared/enums.ts';

export class IntegrationsBll {
  async authorizeWsV3() {
    return authorizeUpstoxWsFeedV3();
  }

  async getUpstoxStatusForUser(u: PublicAuthUser) {
    const integ = await getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked);
    return {
      paper_trading_only: true,
      has_token: integ.has_upstox_token,
      token_masked: integ.upstox_token_masked,
      has_api_key: integ.has_upstox_api_key,
      has_api_secret: integ.has_upstox_api_secret,
      redirect_uri: integ.upstox_redirect_uri,
      notifier_webhook_url: '/api/upstox/notifier',
      user_id: integ.upstox_user_id,
      token_exp: integ.upstox_token_exp,
      token_expired: integ.upstox_token_expired,
      remaining_minutes: 0,
      last_status: integ.has_upstox_token ? 'saved_encrypted' : 'not_configured',
      last_checked: integ.updated_at,
    };
  }

  async updateUpstoxConfig(payload: {
    access_token?: string;
    api_key?: string;
    api_secret?: string;
    redirect_uri?: string;
  }) {
    return updateUpstoxRuntimeConfig(payload);
  }

  async verifyUpstoxToken() {
    return verifyUpstoxTokenHealth();
  }

  async getUpstoxOAuthUrl(redirectUri?: string) {
    return createOAuthLoginUrl(redirectUri);
  }

  async exchangeUpstoxCode(u: PublicAuthUser, code: string, state?: string, redirectUri?: string) {
    if (!code) throw new Error('Authorization code is required.');
    const status = await exchangeUpstoxAuthCode(code, state, redirectUri);
    const tok = getUpstoxRuntimeAccessToken();
    if (tok) {
      await saveUserIntegrations(u.id, u.role, u.replay_unlocked, {
        upstox_access_token: tok,
        upstox_redirect_uri: redirectUri,
      });
    }
    await tradingDal.insertDecision('UPSTOX_TOKEN', '', null, 'Generated fresh Upstox access token via OAuth v2 code exchange.', TradeMode.LIVE, u.id);
    return status;
  }

  async handleUpstoxCallback(code: string, state: string) {
    await exchangeUpstoxAuthCode(code, state);
    await tradingDal.insertDecision(
      'UPSTOX_TOKEN',
      '',
      null,
      'Completed Upstox OAuth v2 redirect callback and stored fresh token in server memory.',
      TradeMode.LIVE
    );
  }

  async requestUpstoxV3Token(userId: number) {
    const result = await requestUpstoxAccessTokenV3();
    await tradingDal.insertDecision(
      'UPSTOX_V3_REQ',
      '',
      null,
      'Sent Upstox v3 Access Token approval request to user mobile/WhatsApp.',
      TradeMode.LIVE,
      userId
    );
    return result;
  }

  async handleUpstoxNotifierWebhook(body: Record<string, unknown>) {
    const accepted = await acceptNotifierWebhookToken(body);
    if (accepted) {
      await tradingDal.insertDecision('UPSTOX_TOKEN', '', null, 'Received fresh Upstox access token via v3 Notifier Webhook.', TradeMode.LIVE);
      void sendTelegramAlert('Upstox daily access token refreshed automatically via v3 Notifier Webhook.', 'TOKEN_REFRESH');
      broadcast('upstox_updated', await getUpstoxStatus());
    }
    return { status: 'success', accepted };
  }

  async syncLiveUpstoxMarket(userId: number, windowInput?: MarketWindowInput) {
    return refreshLiveUpstoxMarketData(userId, windowInput);
  }

  async getTradingDays(windowInput?: MarketWindowInput) {
    const { window, calendar_source } = await fetchUpstoxTradingDates(windowInput);
    const cal = getUpstoxCalendarInfo();
    return {
      ...window,
      calendar_source,
      holidays_synced: cal.synced,
      holidays_synced_at: cal.synced_at,
    };
  }

  async getTelegramStatusForUser(u: PublicAuthUser) {
    const [integ, rt] = await Promise.all([
      getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked),
      getTelegramStatus(),
    ]);
    return {
      configured: integ.has_telegram,
      has_bot_token: integ.has_telegram,
      bot_token_masked: integ.telegram_bot_token_masked,
      chat_id_masked: integ.telegram_chat_id_masked,
      polling_active: integ.has_telegram && rt.polling_active,
      last_update_id: integ.has_telegram ? rt.last_update_id : 0,
      logs: integ.has_telegram ? rt.logs : [],
    };
  }

  async updateTelegram(botToken?: string, chatId?: string) {
    return updateTelegramConfig(botToken, chatId);
  }

  async sendTelegramTest(userId: number) {
    const [stats, cfg] = await Promise.all([getTodayNetStats(userId), tradingDal.getRiskConfig(userId)]);
    const msg = `ArthaPaper Connected · PAPER_TRADING_ONLY=true · Goal: ₹${cfg.daily_profit_goal} · Today Net: ₹${stats.realized_net.toFixed(2)}`;
    return sendTelegramAlert(msg, 'TEST_PING');
  }

  async setTelegramPolling(enable: boolean) {
    return enable ? startTelegramPolling() : stopTelegramPolling();
  }

  async simulateTelegramCommand(commandText: string) {
    return testSimulateTelegramCommand(commandText);
  }
}

export const integrationsBll = new IntegrationsBll();
