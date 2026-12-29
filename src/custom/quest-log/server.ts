import { isDeepStrictEqual } from 'node:util';
import { and, eq, isNotNull, ne, or } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { choreCompletions, chores, settings, tasks, users } from '@/lib/db/schema';
import { memberOrder } from '@/lib/db/memberOrder';
import { applyChange, inheritRepeats, parseState, QUEST_LOG_SETTING, type QuestChange, type QuestState } from './state';
import type { PartyMember } from './party';
import { parseLedger, totalSkills, updateLedger, type Skills } from './professions';

const SKILLS_SETTING = 'questLogSkills';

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

/** Everyone's skills from the chores that count: approved ones, as for points. */
async function loadSkills(memberIds: string[], state: QuestState): Promise<Skills> {
  // One snapshot: a chore deleted between two reads would look like a living
  // one with no history, and what it taught would be lost.
  const { row, living, completions } = await db.transaction(async (tx) => {
    const [saved] = await tx.select().from(settings).where(eq(settings.key, SKILLS_SETTING));
    return {
      row: saved,
      living: await tx.select({ id: chores.id, category: chores.category, title: chores.title }).from(chores).where(ne(chores.kind, 'reminder')),
      completions: await tx
        .select({ memberId: choreCompletions.completedBy, choreId: choreCompletions.choreId, points: choreCompletions.pointsAwarded })
        .from(choreCompletions)
        .where(or(isNotNull(choreCompletions.approvedBy), isNotNull(choreCompletions.approvedAt))),
    };
  }, { isolationLevel: 'repeatable read' });
  const before = parseLedger(row?.value);
  const after = updateLedger(before, {
    memberIds, chores: living, picked: state.professions, completions: completions.map((c) => ({ ...c, points: c.points ?? 0 })),
  });
  // Written outside the snapshot: two screens reading at once both have the
  // same answer, and inside it the second one would be refused.
  if (!isDeepStrictEqual(after, before)) {
    await db.insert(settings).values({ key: SKILLS_SETTING, value: after })
      .onConflictDoUpdate({ target: settings.key, set: { value: after, updatedAt: new Date() } });
  }
  return totalSkills(after);
}

export async function loadQuestLog(): Promise<{ state: QuestState; party: PartyMember[]; skills: Skills }> {
  const [[row], repeats, party] = await Promise.all([
    db.select().from(settings).where(eq(settings.key, QUEST_LOG_SETTING)),
    openRepeats(),
    db.select({ id: users.id, name: users.name, role: users.role, color: users.color }).from(users).orderBy(...memberOrder),
  ]);
  let state = parseState(row?.value);
  // Saved, not only worked out: the next repeat looks for this one's choices.
  if (inheritRepeats(state, repeats) !== state) state = await updateState((s) => inheritRepeats(s, repeats));
  const family = party.filter((m) => m.role !== 'guest');
  return { state, party: family, skills: await loadSkills(family.map((m) => m.id), state) };
}

export async function saveQuestChange(change: QuestChange): Promise<QuestState> {
  return updateState((s) => applyChange(s, change));
}
