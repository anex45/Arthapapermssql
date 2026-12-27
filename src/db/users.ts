import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  dailyRoutines,
  paperPositions,
  paperTrades,
  playbookNotes,
  priceAlerts,
  riskConfigs,
  userIntegrations,
  users,
  watchlists,
} from './schema.ts';

export async function getOrCreateCloudUser(uid: string, email: string, displayName = '') {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim() || cleanEmail.split('@')[0] || 'Trader';
    const countRows = await db.select({ cnt: sql<number>`count(*)::int` }).from(users);
    const isFirstUser = (countRows[0]?.cnt ?? 0) === 0;

    const rows = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        displayName: cleanName,
        role: isFirstUser ? 'owner' : 'user',
        replayUnlocked: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          displayName: cleanName,
          updatedAt: new Date(),
        },
      })
      .returning();

    const user = rows[0];
    await db
      .insert(userIntegrations)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userIntegrations.userId });
    await db
      .insert(riskConfigs)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: riskConfigs.userId });

    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getCloudAccountSummary(uid: string) {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return null;

    const [tradesAgg] = await db
      .select({
        count: sql<number>`count(*)::int`,
        netPnl: sql<number>`coalesce(sum(${paperTrades.netPnl}), 0)::float`,
      })
      .from(paperTrades)
      .where(eq(paperTrades.userId, user.id));

    const [posAgg] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(paperPositions)
      .where(eq(paperPositions.userId, user.id));

    const [alertsAgg] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(priceAlerts)
      .where(eq(priceAlerts.userId, user.id));

    const [wlAgg] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(watchlists)
      .where(eq(watchlists.userId, user.id));

    const [notesAgg] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(playbookNotes)
      .where(eq(playbookNotes.userId, user.id));

    const [rtAgg] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dailyRoutines)
      .where(eq(dailyRoutines.userId, user.id));

    const [integ] = await db
      .select({
        hasUpstoxToken: sql<boolean>`length(${userIntegrations.upstoxAccessTokenEnc}) > 0`,
        hasUpstoxKey: sql<boolean>`length(${userIntegrations.upstoxApiKeyEnc}) > 0`,
        hasTelegram: sql<boolean>`length(${userIntegrations.telegramBotTokenEnc}) > 0 AND length(${userIntegrations.telegramChatIdEnc}) > 0`,
        hasMssql: sql<boolean>`length(${userIntegrations.mssqlConnEnc}) > 0`,
        upstoxTokenMasked: userIntegrations.upstoxTokenMasked,
      })
      .from(userIntegrations)
      .where(eq(userIntegrations.userId, user.id));

    return {
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        replayUnlocked: user.replayUnlocked,
        createdAt: user.createdAt,
      },
      counts: {
        trades: tradesAgg?.count ?? 0,
        realizedNet: Math.round((tradesAgg?.netPnl ?? 0) * 100) / 100,
        positions: posAgg?.count ?? 0,
        alerts: alertsAgg?.count ?? 0,
        watchlists: wlAgg?.count ?? 0,
        notes: notesAgg?.count ?? 0,
        routines: rtAgg?.count ?? 0,
      },
      integrations: integ ?? {
        hasUpstoxToken: false,
        hasUpstoxKey: false,
        hasTelegram: false,
        hasMssql: false,
        upstoxTokenMasked: '',
      },
    };
  } catch (error) {
    console.error('Database summary query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listRecentCloudTradesForUid(uid: string, limit = 50) {
  try {
    return await db
      .select({
        id: paperTrades.id,
        symbol: paperTrades.symbol,
        direction: paperTrades.direction,
        qty: paperTrades.qty,
        mode: paperTrades.mode,
        entryPrice: paperTrades.entryPrice,
        exitPrice: paperTrades.exitPrice,
        grossPnl: paperTrades.grossPnl,
        totalCharges: paperTrades.totalCharges,
        netPnl: paperTrades.netPnl,
        exitReason: paperTrades.exitReason,
        closedAt: paperTrades.closedAt,
      })
      .from(paperTrades)
      .innerJoin(users, eq(paperTrades.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(paperTrades.closedAt))
      .limit(limit);
  } catch (error) {
    console.error('Database trades query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
