import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { settings, tasks, users } from '@/lib/db/schema';
import { memberOrder } from '@/lib/db/memberOrder';
import { applyChange, inheritRepeats, parseState, QUEST_LOG_SETTING, type QuestChange, type QuestState } from './state';
import type { PartyMember } from './party';

async function openRepeats(): Promise<Array<{ id: string; repeatOfId: string }>> {
  const rows = await db
    .select({ id: tasks.id, repeatOfId: tasks.repeatOfId })
    .from(tasks)
    .where(and(eq(tasks.completed, false), isNotNull(tasks.repeatOfId)));
  return rows.flatMap((r) => (r.repeatOfId ? [{ id: r.id, repeatOfId: r.repeatOfId }] : []));
}

/**
 * Read, change and write the row in one transaction with the row locked, so
 * two screens saving at the same moment both land. Writes only a real change.
 */
async function updateState(change: (state: QuestState) => QuestState): Promise<QuestState> {
  return db.transaction(async (tx) => {
    await tx.insert(settings).values({ key: QUEST_LOG_SETTING, value: {} }).onConflictDoNothing();
    const [row] = await tx.select().from(settings).where(eq(settings.key, QUEST_LOG_SETTING)).for('update');
    const before = parseState(row?.value);
    const after = change(before);
    if (after !== before) {
      await tx.update(settings).set({ value: after, updatedAt: new Date() }).where(eq(settings.key, QUEST_LOG_SETTING));
    }
    return after;
  });
}

export async function loadQuestLog(): Promise<{ state: QuestState; party: PartyMember[] }> {
  const [[row], repeats, party] = await Promise.all([
    db.select().from(settings).where(eq(settings.key, QUEST_LOG_SETTING)),
    openRepeats(),
    db.select({ id: users.id, name: users.name, role: users.role, color: users.color }).from(users).orderBy(...memberOrder),
  ]);
  let state = parseState(row?.value);
  // Saved, not only worked out: the next repeat looks for this one's choices.
  if (inheritRepeats(state, repeats) !== state) state = await updateState((s) => inheritRepeats(s, repeats));
  return { state, party: party.filter((m) => m.role !== 'guest') };
}

export async function saveQuestChange(change: QuestChange): Promise<QuestState> {
  return updateState((s) => applyChange(s, change));
}
