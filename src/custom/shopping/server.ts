import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { settings } from '@/lib/db/schema';
import { changeStaples, DEFAULT_STAPLES, MAX_STAPLES, readStaples, type StapleChange } from './staples';

const STAPLES_SETTING = 'custom.shoppingStaples';

export async function loadStaples(): Promise<string[]> {
  const [row] = await db.select().from(settings).where(eq(settings.key, STAPLES_SETTING));
  return readStaples(row?.value);
}

/** Saves one change and returns the staples; null when there are already too many. */
export async function saveStapleChange(change: StapleChange): Promise<string[] | null> {
  return db.transaction(async (tx) => {
    await tx.insert(settings).values({ key: STAPLES_SETTING, value: DEFAULT_STAPLES }).onConflictDoNothing();
    // Locked, so two screens changing the staples at once both count.
    const [row] = await tx.select().from(settings).where(eq(settings.key, STAPLES_SETTING)).for('update');
    const next = changeStaples(readStaples(row?.value), change);
    if (next.length > MAX_STAPLES) return null;
    await tx.update(settings).set({ value: next, updatedAt: new Date() }).where(eq(settings.key, STAPLES_SETTING));
    return next;
  });
}
