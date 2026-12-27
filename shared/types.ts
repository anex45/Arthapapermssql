import {
  AutoDataMode,
  AutoStrategySource,
  DataSourceType,
  IntegrationSource,
  LiveFeedState,
  MarketRegime,
  ReplayScenario,
  RiskTier,
  StrategySignalAction,
  TradeDirection,
  UserRole,
} from './enums';

export type DirectionValue = TradeDirection | `${TradeDirection}`;
export type StrategySignalActionValue = StrategySignalAction | `${StrategySignalAction}`;
export type RiskTierValue = RiskTier | `${RiskTier}`;
export type ReplayScenarioValue = ReplayScenario | `${ReplayScenario}`;
export type AutoDataModeValue = AutoDataMode | `${AutoDataMode}`;
export type AutoStrategySourceValue = AutoStrategySource | `${AutoStrategySource}`;
export type DataSourceTypeValue = DataSourceType | `${DataSourceType}`;
export type LiveFeedStateValue = LiveFeedState | `${LiveFeedState}`;
export type MarketRegimeValue = MarketRegime | `${MarketRegime}`;
export type UserRoleValue = UserRole | `${UserRole}`;
export type IntegrationSourceValue = IntegrationSource | `${IntegrationSource}`;

export interface Candle {
  time: string;
  date?: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface NseCharges {
  buy_turnover: number;
  sell_turnover: number;
  total_turnover: number;
  brokerage: number;
  stt: number;
  exchange_txn: number;
  sebi: number;
  stamp_duty: number;
  gst: number;
  regulatory_charges: number;
  slippage: number;
  total_charges: number;
  gross_pnl: number;
  net_pnl: number;
  breakeven_points: number;
}

export interface TradePlanLeg {
  symbol: string;
  name: string;
  sector: string;
  direction: DirectionValue;
  qty: number;
  entry_price: number;
  target_price: number;
  stop_loss: number;
  trailing_trigger: number;
  move_points: number;
  move_pct: number;
  breakeven_points: number;
  capital_1x: number;
  margin_required: number;
  leverage: number;
  target_net_profit: number;
  gross_profit_needed: number;
  charges: NseCharges;
  max_loss_net: number;
  reward_risk: number;
  atr: number;
  target_atr_ratio: number;
  feasibility: 'High' | 'Moderate' | 'Stretch';
  confidence: number;
  win_rate: number;
  regime: string;
  agreeing_strategies: number;
  total_strategies: number;
  invalidation: string;
  strategy_reasons: string[];
}

export interface TradePlan {
  id: string;
  title: string;
  tier: string;
  subtitle: string;
  recommended: boolean;
  goal_target_net: number;
  expected_net_profit: number;
  gross_profit_needed: number;
  total_charges: number;
  total_capital_1x: number;
  total_margin_required: number;
  leverage: number;
  max_loss_net: number;
  reward_risk: number;
  avg_win_rate: number;
  avg_confidence: number;
  why_plan: string[];
  risk_fit_note: string;
  within_capital_cap: boolean;
  legs: TradePlanLeg[];
}

export interface RiskConfigDto {
  capital_per_stock: number;
  net_target_per_trade: number;
  daily_profit_goal: number;
  daily_max_loss: number;
  max_open_positions: number;
  paper_slippage_bps: number;
  max_consecutive_losses: number;
  sector_cap: number;
  leverage: number;
  risk_tier: RiskTierValue;
  adx_min_threshold: number;
  daily_goal_lock_enabled: boolean;
  trailing_stop_enabled: boolean;
  regime_filter_enabled: boolean;
  kill_switch_active: boolean;
  kill_switch_reason: string;
  daily_goal_locked: boolean;
  auto_trader_active: boolean;
  auto_trader_mode: string;
  auto_data_mode: AutoDataModeValue;
  only_sell_on_profit: boolean;
  enforce_mis_cutoff: boolean;
  live_feed_interval_ms: number;
  auto_strategy_source: AutoStrategySourceValue;
  auto_builtin_strategies: string[];
  auto_custom_strategy_id: number | null;
  tracked_symbols: string[];
  strategy_weights: Record<string, number>;
  active_plan: TradePlan | null;
}

export interface LiveFeedStatusDto {
  active: boolean;
  status: LiveFeedStateValue;
  interval_ms: number;
  tick_count: number;
  last_tick_at: string;
  latency_ms: number;
  last_error: string;
  data_source: DataSourceTypeValue;
}

export interface TodayStatsDto {
  realized_net: number;
  realized_gross: number;
  unrealized_net: number;
  total_mtm: number;
  total_charges: number;
  open_positions_count: number;
  closed_trades_count: number;
  deployed_margin: number;
  consecutive_losses: number;
  win_count: number;
  win_rate: number;
}

export interface MarketWindowMetaDto {
  start_date: string;
  end_date: string;
  market_days: number;
  dates: string[];
  label: string;
  scenario?: ReplayScenarioValue;
  data_source?: DataSourceTypeValue;
  calendar_source?: 'upstox_historical' | 'upstox_holidays' | 'weekday_fallback';
  bars?: number;
}

export interface ReplayStateDto {
  scenario: ReplayScenarioValue;
  data_source: DataSourceTypeValue;
  calendar_source?: 'upstox_historical' | 'upstox_holidays' | 'weekday_fallback';
  cursor: number;
  total_bars: number;
  current_time: string;
  current_date: string;
  session_date: string;
  start_date: string;
  end_date: string;
  market_days: number;
  dates: string[];
  window_label: string;
  playing: boolean;
  speed: number;
}

export interface ReplayScenarioMetaDto {
  id: ReplayScenarioValue;
  label: string;
  description: string;
  session_date: string;
}

export interface UniverseStockDto {
  symbol: string;
  name: string;
  sector: string;
  instrument_key: string;
  base_price: number;
  ltp: number;
  change_pct?: number;
}

export interface PaperPositionDto {
  id: number;
  symbol: string;
  sector: string;
  direction: DirectionValue;
  qty: number;
  leverage: number;
  mode: string;
  entry_price: number;
  current_price: number;
  stop_loss: number;
  initial_stop_loss: number;
  target_price: number;
  trailing_trigger: number;
  trailing_active: number;
  breakeven_locked: number;
  mfe: number;
  mae: number;
  strategy_tag: string;
  rationale: string;
  opened_at: string;
}

export interface PaperTradeDto {
  id: number;
  symbol: string;
  sector: string;
  direction: DirectionValue;
  qty: number;
  leverage: number;
  mode: string;
  entry_price: number;
  exit_price: number;
  stop_loss: number;
  target_price: number;
  gross_pnl: number;
  total_charges: number;
  brokerage: number;
  stt: number;
  exchange_txn: number;
  sebi: number;
  stamp_duty: number;
  gst: number;
  slippage: number;
  net_pnl: number;
  mfe: number;
  mae: number;
  exit_reason: string;
  strategy_tag: string;
  rationale: string;
  opened_at: string;
  closed_at: string;
}

export interface DecisionLogDto {
  id: number;
  event_type: string;
  symbol: string;
  price: number | null;
  reasoning: string;
  mode: string;
  created_at: string;
}

export interface SignalItemDto {
  label: string;
  signal: number;
  weight: number;
  note: string;
}

export interface ScannedStockDto {
  symbol: string;
  name: string;
  sector: string;
  ltp: number;
  open: number;
  day_high: number;
  day_low: number;
  day_change_pct: number;
  volume: number;
  rvol: number;
  vwap: number;
  ema9: number;
  ema21: number;
  rsi: number;
  atr: number;
  atr_pct: number;
  est_move_capacity: number;
  orb_high: number;
  orb_low: number;
  adx: number;
  regime: MarketRegimeValue;
  allow_breakouts: boolean;
  score: number;
  confidence: number;
  agreeing_strategies: number;
  total_strategies: number;
  action: StrategySignalActionValue;
  direction: DirectionValue;
  suggested_sl: number;
  suggested_target: number;
  stop_distance: number;
  estimated_win_rate: number;
  invalidation: string;
  signals: Record<string, SignalItemDto>;
}

export interface UpstoxStatusDto {
  paper_trading_only: boolean;
  has_token: boolean;
  token_masked: string;
  has_api_key: boolean;
  has_api_secret: boolean;
  redirect_uri: string;
  notifier_webhook_url: string;
  user_id: string;
  token_exp: string;
  token_expired: boolean;
  remaining_minutes: number;
  last_status: string;
  last_checked: string;
}

export interface ModeStatsSummaryDto {
  realized_net: number;
  unrealized_est: number;
  total_charges: number;
  closed_trades: number;
  open_positions: number;
  win_rate: number;
}

export interface OverviewPayloadDto {
  paper_trading_only: boolean;
  db_path: string;
  config: RiskConfigDto;
  stats: TodayStatsDto;
  mode_stats?: {
    replay: ModeStatsSummaryDto;
    live: ModeStatsSummaryDto;
  };
  replay: ReplayStateDto;
  scenarios: ReplayScenarioMetaDto[];
  universe: UniverseStockDto[];
  positions: PaperPositionDto[];
  recent_decisions: DecisionLogDto[];
  upstox: UpstoxStatusDto;
  live_feed?: LiveFeedStatusDto;
  telegram: { configured: boolean; polling_active: boolean };
  custom_strategies?: Array<{
    id: number;
    name: string;
    description: string;
    symbol_default: string;
    is_active: boolean;
    last_result: Record<string, unknown> | null;
  }>;
}

export interface AuthUserDto {
  id: number;
  username: string;
  display_name: string;
  email: string;
  role: UserRoleValue;
  replay_unlocked: boolean;
  created_at: string;
  integration_ready: boolean;
  has_upstox: boolean;
  has_telegram: boolean;
  has_mssql: boolean;
  uses_owner_env: boolean;
}

export interface AuthStatusDto {
  has_users: boolean;
  user_count: number;
  single_user_mode: boolean;
  owner_env_managed: boolean;
  paper_trading_only: boolean;
  encryption_persistent: boolean;
  owner_env_available: boolean;
}

export interface UserIntegrationsMaskedDto {
  has_upstox: boolean;
  has_upstox_token: boolean;
  has_upstox_api_key: boolean;
  has_upstox_api_secret: boolean;
  upstox_token_masked: string;
  upstox_token_exp: string;
  upstox_token_expired: boolean;
  upstox_user_id: string;
  upstox_redirect_uri: string;
  upstox_source: IntegrationSourceValue;
  has_telegram: boolean;
  telegram_bot_token_masked: string;
  telegram_chat_id_masked: string;
  telegram_source: IntegrationSourceValue;
  has_mssql: boolean;
  mssql_source: IntegrationSourceValue;
  uses_owner_env: boolean;
  encryption_persistent: boolean;
  integration_ready: boolean;
  updated_at: string;
}
