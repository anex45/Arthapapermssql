export enum NavTab {
  OVERVIEW = 'overview',
  GOAL_TRADER = 'goal_trader',
  TERMINAL = 'terminal',
  WATCHLISTS = 'watchlists',
  ALERTS = 'alerts',
  PORTFOLIO = 'portfolio',
  STRATEGY_LAB = 'strategy_lab',
  CUSTOM_SCRIPTS = 'custom_scripts',
  JOURNAL = 'journal',
  STRATEGY_PNL = 'strategy_pnl',
  FEES = 'fees',
  COACH = 'coach',
  PLAYBOOK = 'playbook',
  CHALLENGES = 'challenges',
  WORKFLOW = 'workflow',
  RISK = 'risk',
  REPORTS = 'reports',
  INTEGRATIONS = 'integrations',
}

export enum TradeDirection {
  BUY = 'BUY',
  SHORT = 'SHORT',
}

export enum StrategySignalAction {
  BUY = 'BUY',
  SHORT = 'SHORT',
  WAIT = 'WAIT',
}

export enum TradeMode {
  REPLAY = 'replay',
  LIVE = 'live',
}

export enum UserRole {
  OWNER = 'owner',
  USER = 'user',
}

export enum RiskTier {
  CONSERVATIVE = 'conservative',
  BALANCED = 'balanced',
  AGGRESSIVE = 'aggressive',
}

export enum ReplayScenario {
  TRENDING_BULL = 'trending_bull',
  TRENDING_BEAR = 'trending_bear',
  CHOPPY_RANGE = 'choppy_range',
  BREAKOUT_RALLY = 'breakout_rally',
}

export enum DataSourceType {
  REPLAY_SNAPSHOT = 'replay_snapshot',
  UPSTOX_LIVE = 'upstox_live',
}

export enum AutoDataMode {
  REPLAY_PAPER = 'replay_paper',
  LIVE_UPSTOX_PAPER = 'live_upstox_paper',
}

export enum AutoStrategySource {
  BUILTIN_CONFLUENCE = 'builtin_confluence',
  PREDEFINED_SELECTED = 'predefined_selected',
  CUSTOM_SCRIPT = 'custom_script',
}

export enum BuiltinStrategyKey {
  VWAP = 'vwap',
  ORB = 'orb',
  EMA = 'ema',
  RSI = 'rsi',
  RVOL = 'rvol',
  MEAN_REVERSION = 'mean_reversion',
}

export enum AlertCondition {
  PRICE_ABOVE = 'PRICE_ABOVE',
  PRICE_BELOW = 'PRICE_BELOW',
  VWAP_CROSS_UP = 'VWAP_CROSS_UP',
  VWAP_CROSS_DN = 'VWAP_CROSS_DN',
  DAY_CHANGE_PCT_UP = 'DAY_CHANGE_PCT_UP',
}

export enum MarketRegime {
  TRENDING_BULL = 'TRENDING_BULL',
  TRENDING_BEAR = 'TRENDING_BEAR',
  CHOPPY = 'CHOPPY',
}

export enum ExitReason {
  TARGET_HIT = 'TARGET_HIT',
  TRAILING_SL = 'TRAILING_SL',
  STOP_LOSS = 'STOP_LOSS',
  MIS_SQUAREOFF_1515 = 'MIS_SQUAREOFF_1515',
  MANUAL_EXIT = 'MANUAL_EXIT',
  MANUAL_SQUAREOFF_ALL = 'MANUAL_SQUAREOFF_ALL',
  KILL_SWITCH_EXIT = 'KILL_SWITCH_EXIT',
}

export enum LiveFeedState {
  STOPPED = 'stopped',
  STREAMING = 'streaming',
  WAITING_FOR_TOKEN = 'waiting_for_token',
  ERROR = 'error',
}

export enum IntegrationKind {
  UPSTOX = 'upstox',
  TELEGRAM = 'telegram',
  MSSQL = 'mssql',
}

export enum IntegrationSource {
  DB = 'db',
  OWNER_ENV = 'owner_env',
  NONE = 'none',
}

export enum ReportCsvKind {
  TRADES = 'trades',
  DECISIONS = 'decisions',
  STRATEGY_RUNS = 'strategy_runs',
  TAX_SUMMARY = 'tax_summary',
}

export enum ExportArtifactKind {
  SCHEMA = 'schema',
  EXPORTER = 'exporter',
}

export enum BotLogDirection {
  IN = 'IN',
  OUT = 'OUT',
}

export const BUILTIN_STRATEGY_KEYS: readonly BuiltinStrategyKey[] = [
  BuiltinStrategyKey.VWAP,
  BuiltinStrategyKey.ORB,
  BuiltinStrategyKey.EMA,
  BuiltinStrategyKey.RSI,
  BuiltinStrategyKey.RVOL,
  BuiltinStrategyKey.MEAN_REVERSION,
];

export const VALID_ALERT_CONDITIONS: readonly AlertCondition[] = [
  AlertCondition.PRICE_ABOVE,
  AlertCondition.PRICE_BELOW,
  AlertCondition.VWAP_CROSS_UP,
  AlertCondition.VWAP_CROSS_DN,
  AlertCondition.DAY_CHANGE_PCT_UP,
];
