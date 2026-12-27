import { and, asc, count, desc, eq } from 'drizzle-orm';
import {
  db,
  getRiskConfig,
  logDecision,
  serializeDecision,
  serializePosition,
  serializeStrategyRun,
  serializeTrade,
  type RiskConfigRecord,
} from '../db.ts';
import {
  customStrategies,
  decisionLogs,
  paperPositions,
  paperTrades,
  riskConfigs,
  strategyRuns,
} from '../../src/db/schema.ts';
import { AutoDataMode, AutoStrategySource } from '../../shared/enums.ts';

export class TradingDal {
  async listPositionsByUser(userId: number) {
    const rows = await db
      .select()
      .from(paperPositions)
      .where(eq(paperPositions.userId, userId))
      .orderBy(desc(paperPositions.id));
    return rows.map(serializePosition);
  }

  async findPositionByIdForUser(id: number, userId: number) {
    const [row] = await db
      .select()
      .from(paperPositions)
      .where(and(eq(paperPositions.id, id), eq(paperPositions.userId, userId)));
    return row ?? null;
  }

  async updatePositionBracket(id: number, userId: number, stopLoss: number, targetPrice: number) {
    const [updated] = await db
      .update(paperPositions)
      .set({ stopLoss, targetPrice })
      .where(and(eq(paperPositions.id, id), eq(paperPositions.userId, userId)))
      .returning();
    return updated ? serializePosition(updated) : null;
  }

  async listTradesByUser(userId: number, limit?: number, ascending = false) {
    const orderExpr = ascending ? asc(paperTrades.id) : desc(paperTrades.id);
    const query = db.select().from(paperTrades).where(eq(paperTrades.userId, userId)).orderBy(orderExpr);
    const rows = limit ? await query.limit(limit) : await query;
    return rows.map(serializeTrade);
  }

  async listTradeModeSummaries(userId: number) {
    return db
      .select({ mode: paperTrades.mode, netPnl: paperTrades.netPnl, totalCharges: paperTrades.totalCharges })
      .from(paperTrades)
      .where(eq(paperTrades.userId, userId));
  }

  async listDecisionsByUser(userId: number, limit = 150, ascending = false) {
    const orderExpr = ascending ? asc(decisionLogs.id) : desc(decisionLogs.id);
    const rows = await db
      .select()
      .from(decisionLogs)
      .where(eq(decisionLogs.userId, userId))
      .orderBy(orderExpr)
      .limit(limit);
    return rows.map(serializeDecision);
  }

  async listDecisionEventSummaries(userId: number) {
    return db
      .select({ eventType: decisionLogs.eventType, reasoning: decisionLogs.reasoning })
      .from(decisionLogs)
      .where(eq(decisionLogs.userId, userId));
  }

  async countDecisionsByUser(userId: number): Promise<number> {
    const [agg] = await db.select({ cnt: count() }).from(decisionLogs).where(eq(decisionLogs.userId, userId));
    return Number(agg?.cnt ?? 0);
  }

  async insertDecision(
    eventType: string,
    symbol: string,
    price: number | null,
    reasoning: string,
    mode: string,
    userId?: number
  ): Promise<void> {
    await logDecision(eventType, symbol, price, reasoning, mode, userId);
  }

  async getRiskConfig(userId: number): Promise<RiskConfigRecord> {
    return getRiskConfig(userId);
  }

  async updateRiskConfigFields(
    userId: number,
    fields: {
      capitalPerStock?: number;
      netTargetPerTrade?: number;
      dailyProfitGoal?: number;
      dailyMaxLoss?: number;
      maxOpenPositions?: number;
      paperSlippageBps?: number;
      maxConsecutiveLosses?: number;
      sectorCap?: number;
      leverage?: number;
      riskTier?: string;
      adxMinThreshold?: number;
      dailyGoalLockEnabled?: boolean;
      trailingStopEnabled?: boolean;
      regimeFilterEnabled?: boolean;
      killSwitchActive?: boolean;
      killSwitchReason?: string;
      dailyGoalLocked?: boolean;
      autoTraderActive?: boolean;
      autoDataMode?: AutoDataMode | `${AutoDataMode}`;
      onlySellOnProfit?: boolean;
      enforceMisCutoff?: boolean;
      liveFeedIntervalMs?: number;
      autoStrategySource?: AutoStrategySource | `${AutoStrategySource}`;
      autoBuiltinStrategies?: string[];
      autoCustomStrategyId?: number | null;
      activePlanJson?: string;
      trackedSymbols?: string[];
      strategyWeights?: Record<string, number>;
    }
  ): Promise<RiskConfigRecord> {
    await getRiskConfig(userId);
    await db
      .update(riskConfigs)
      .set({
        ...fields,
        updatedAt: new Date(),
      })
      .where(eq(riskConfigs.userId, userId));
    return getRiskConfig(userId);
  }

  async insertStrategyRun(
    userId: number,
    runType: string,
    symbol: string,
    paramsJson: Record<string, unknown>,
    summaryJson: Record<string, unknown>
  ): Promise<void> {
    await db.insert(strategyRuns).values({
      userId,
      runType,
      symbol,
      paramsJson,
      summaryJson,
      createdAt: new Date(),
    });
  }

  async listStrategyRuns(userId: number, limit = 40, ascending = false) {
    const orderExpr = ascending ? asc(strategyRuns.id) : desc(strategyRuns.id);
    const rows = await db
      .select()
      .from(strategyRuns)
      .where(eq(strategyRuns.userId, userId))
      .orderBy(orderExpr)
      .limit(limit);
    return rows.map(serializeStrategyRun);
  }

  async listRawStrategyRuns(userId: number, limit = 200) {
    return db
      .select()
      .from(strategyRuns)
      .where(eq(strategyRuns.userId, userId))
      .orderBy(desc(strategyRuns.id))
      .limit(limit);
  }

  async countStrategyRunsByUser(userId: number): Promise<number> {
    const [agg] = await db.select({ cnt: count() }).from(strategyRuns).where(eq(strategyRuns.userId, userId));
    return Number(agg?.cnt ?? 0);
  }

  async listCustomStrategies(userId: number) {
    return db
      .select()
      .from(customStrategies)
      .where(eq(customStrategies.userId, userId))
      .orderBy(desc(customStrategies.updatedAt), desc(customStrategies.id));
  }

  async findCustomStrategy(id: number, userId: number) {
    const [row] = await db
      .select()
      .from(customStrategies)
      .where(and(eq(customStrategies.id, id), eq(customStrategies.userId, userId)));
    return row ?? null;
  }

  async createCustomStrategy(input: {
    userId: number;
    name: string;
    description: string;
    symbolDefault: string;
    code: string;
    isActive: boolean;
  }) {
    const now = new Date();
    const [inserted] = await db
      .insert(customStrategies)
      .values({
        userId: input.userId,
        name: input.name,
        description: input.description,
        symbolDefault: input.symbolDefault,
        code: input.code,
        isActive: input.isActive,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return inserted;
  }

  async updateCustomStrategy(
    id: number,
    userId: number,
    patch: {
      name?: string;
      description?: string;
      symbolDefault?: string;
      code?: string;
      isActive?: boolean;
      lastResultJson?: Record<string, unknown> | null;
    }
  ) {
    const [updated] = await db
      .update(customStrategies)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(customStrategies.id, id), eq(customStrategies.userId, userId)))
      .returning();
    return updated ?? null;
  }

  async deleteCustomStrategy(id: number, userId: number): Promise<void> {
    await db
      .delete(customStrategies)
      .where(and(eq(customStrategies.id, id), eq(customStrategies.userId, userId)));
  }
}

export const tradingDal = new TradingDal();
