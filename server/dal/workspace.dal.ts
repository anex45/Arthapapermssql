import { and, asc, count, desc, eq, max } from 'drizzle-orm';
import { db, serializeAlert, serializePlaybookNote, serializeRoutine } from '../db.ts';
import { dailyRoutines, playbookNotes, priceAlerts, watchlists } from '../../src/db/schema.ts';

export class WorkspaceDal {
  async listAlertsByUser(userId: number) {
    const rows = await db
      .select()
      .from(priceAlerts)
      .where(eq(priceAlerts.userId, userId))
      .orderBy(desc(priceAlerts.id));
    return rows.map(serializeAlert);
  }

  async countAlertsByUser(userId: number): Promise<number> {
    const [agg] = await db.select({ cnt: count() }).from(priceAlerts).where(eq(priceAlerts.userId, userId));
    return Number(agg?.cnt ?? 0);
  }

  async createAlert(input: {
    userId: number;
    symbol: string;
    conditionType: string;
    threshold: number;
    note: string;
  }) {
    const [inserted] = await db
      .insert(priceAlerts)
      .values({
        userId: input.userId,
        symbol: input.symbol,
        conditionType: input.conditionType,
        threshold: input.threshold,
        note: input.note,
        active: true,
        triggered: false,
        createdAt: new Date(),
      })
      .returning();
    return serializeAlert(inserted);
  }

  async findAlert(id: number, userId: number) {
    const [row] = await db
      .select()
      .from(priceAlerts)
      .where(and(eq(priceAlerts.id, id), eq(priceAlerts.userId, userId)));
    return row ?? null;
  }

  async updateAlert(id: number, userId: number, active: boolean, reset: boolean) {
    const [updated] = await db
      .update(priceAlerts)
      .set(reset ? { active, triggered: false, triggeredAt: null, triggeredPrice: null } : { active })
      .where(and(eq(priceAlerts.id, id), eq(priceAlerts.userId, userId)))
      .returning();
    return updated ? serializeAlert(updated) : null;
  }

  async deleteAlert(id: number, userId: number): Promise<void> {
    await db.delete(priceAlerts).where(and(eq(priceAlerts.id, id), eq(priceAlerts.userId, userId)));
  }

  async listWatchlists(userId: number) {
    return db
      .select()
      .from(watchlists)
      .where(eq(watchlists.userId, userId))
      .orderBy(asc(watchlists.id));
  }

  async findWatchlist(id: number, userId: number) {
    const [row] = await db
      .select()
      .from(watchlists)
      .where(and(eq(watchlists.id, id), eq(watchlists.userId, userId)));
    return row ?? null;
  }

  async createWatchlist(userId: number, name: string, description: string, symbols: string[]) {
    const now = new Date();
    const [inserted] = await db
      .insert(watchlists)
      .values({ userId, name, description, symbolsJson: symbols, createdAt: now, updatedAt: now })
      .returning();
    return inserted;
  }

  async updateWatchlist(id: number, userId: number, name: string, description: string, symbols: string[]) {
    const now = new Date();
    await db
      .update(watchlists)
      .set({ name, description, symbolsJson: symbols, updatedAt: now })
      .where(and(eq(watchlists.id, id), eq(watchlists.userId, userId)));
    return now;
  }

  async deleteWatchlist(id: number, userId: number): Promise<void> {
    await db.delete(watchlists).where(and(eq(watchlists.id, id), eq(watchlists.userId, userId)));
  }

  async listPlaybookNotes(userId: number) {
    const rows = await db
      .select()
      .from(playbookNotes)
      .where(eq(playbookNotes.userId, userId))
      .orderBy(desc(playbookNotes.id));
    return rows.map(serializePlaybookNote);
  }

  async findPlaybookNote(id: number, userId: number) {
    const [row] = await db
      .select()
      .from(playbookNotes)
      .where(and(eq(playbookNotes.id, id), eq(playbookNotes.userId, userId)));
    return row ?? null;
  }

  async createPlaybookNote(userId: number, title: string, category: string, symbol: string, content: string) {
    const now = new Date();
    const [inserted] = await db
      .insert(playbookNotes)
      .values({ userId, title, category, symbol, content, createdAt: now, updatedAt: now })
      .returning();
    return serializePlaybookNote(inserted);
  }

  async updatePlaybookNote(id: number, userId: number, title: string, category: string, symbol: string, content: string) {
    const [updated] = await db
      .update(playbookNotes)
      .set({ title, category, symbol, content, updatedAt: new Date() })
      .where(and(eq(playbookNotes.id, id), eq(playbookNotes.userId, userId)))
      .returning();
    return updated ? serializePlaybookNote(updated) : null;
  }

  async deletePlaybookNote(id: number, userId: number): Promise<void> {
    await db.delete(playbookNotes).where(and(eq(playbookNotes.id, id), eq(playbookNotes.userId, userId)));
  }

  async listRoutines(userId: number) {
    const rows = await db
      .select()
      .from(dailyRoutines)
      .where(eq(dailyRoutines.userId, userId))
      .orderBy(asc(dailyRoutines.sortOrder), asc(dailyRoutines.id));
    return rows.map(serializeRoutine);
  }

  async createRoutine(userId: number, phase: string, title: string, detail: string) {
    const [maxRow] = await db
      .select({ m: max(dailyRoutines.sortOrder) })
      .from(dailyRoutines)
      .where(eq(dailyRoutines.userId, userId));
    const nextOrder = Number(maxRow?.m ?? 0) + 1;
    const [inserted] = await db
      .insert(dailyRoutines)
      .values({ userId, phase, title, detail, completed: false, sortOrder: nextOrder, updatedAt: new Date() })
      .returning();
    return serializeRoutine(inserted);
  }

  async updateRoutineCompleted(id: number, userId: number, completed: boolean) {
    const [updated] = await db
      .update(dailyRoutines)
      .set({ completed, updatedAt: new Date() })
      .where(and(eq(dailyRoutines.id, id), eq(dailyRoutines.userId, userId)))
      .returning();
    return updated ? serializeRoutine(updated) : null;
  }

  async deleteRoutine(id: number, userId: number): Promise<void> {
    await db.delete(dailyRoutines).where(and(eq(dailyRoutines.id, id), eq(dailyRoutines.userId, userId)));
  }

  async resetRoutines(userId: number) {
    await db
      .update(dailyRoutines)
      .set({ completed: false, updatedAt: new Date() })
      .where(eq(dailyRoutines.userId, userId));
    return this.listRoutines(userId);
  }
}

export const workspaceDal = new WorkspaceDal();
