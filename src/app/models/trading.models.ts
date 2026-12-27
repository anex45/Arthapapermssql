export * from '../../../shared/enums';
export * from '../../../shared/types';

import {
  NavTab as SharedNavTab,
  type AuthStatusDto,
  type AuthUserDto,
  type DecisionLogDto,
  type LiveFeedStatusDto,
  type ModeStatsSummaryDto,
  type OverviewPayloadDto,
  type PaperPositionDto,
  type PaperTradeDto,
  type ReplayScenarioMetaDto,
  type ReplayStateDto,
  type RiskConfigDto,
  type ScannedStockDto,
  type SignalItemDto,
  type TodayStatsDto,
  type UniverseStockDto,
  type UpstoxStatusDto,
  type UserIntegrationsMaskedDto,
} from '../../../shared/index';

export type NavTab = SharedNavTab | `${SharedNavTab}`;
export type RiskConfig = RiskConfigDto;
export type LiveFeedStatus = LiveFeedStatusDto;
export type TodayStats = TodayStatsDto;
export type ReplayState = ReplayStateDto;
export type ReplayScenarioMeta = ReplayScenarioMetaDto;
export type UniverseStock = UniverseStockDto;
export type PaperPosition = PaperPositionDto;
export type PaperTrade = PaperTradeDto;
export type DecisionLogItem = DecisionLogDto;
export type SignalItem = SignalItemDto;
export type ScannedStock = ScannedStockDto;
export type UpstoxStatus = UpstoxStatusDto;
export type ModeStatsSummary = ModeStatsSummaryDto;
export type OverviewPayload = OverviewPayloadDto;
export type AuthUser = AuthUserDto;
export type AuthStatus = AuthStatusDto;
export type UserIntegrationsMasked = UserIntegrationsMaskedDto;

export function formatINR(val: number, decimals = 2): string {
  const num = Number.isFinite(val) ? val : 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
