import { isDeepStrictEqual } from 'node:util';
import { and, desc, eq, gte, isNotNull, inArray, isNull, ne, or } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { choreCompletions, chores, settings, tasks, users } from '@/lib/db/schema';
import { memberOrder } from '@/lib/db/memberOrder';
import { invalidateEntity } from '@/lib/cache/cacheKeys';
import { logActivity } from '@/lib/services/auditLog';
import type { AuthResult } from '@/lib/api/withAuth';
import { applyChange, inheritRepeats, parseState, QUEST_LOG_SETTING, type Assignment, type QuestChange, type QuestState } from './state';
import type { PartyMember } from './party';
import { FINISHED_MS, type FinishedQuest } from './markers';
import { creditedAt, endStaleShares, questPeople, setShare, sharedRefs } from './shares';
import { choreProfession, parseLedger, skillGain, taskProfession, taskSkillGain, totalSkills, updateLedger, type Completion, type Skills } from './professions';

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

/** An equal part of a quest's skill for each of `people`. */
function split(people: string[], id: string, skill: number): Completion[] {
  return people.map((memberId) => ({ memberId, id, skill: skill / people.length }));
}

/** Who owns each of `refs` in Prism now. One that is deleted is absent. */
async function currentOwners(refs: string[]): Promise<Map<string, string | null>> {
  const ids = (kind: string) => refs.filter((r) => r.startsWith(`${kind}:`)).map((r) => r.slice(kind.length + 1));
  const [ofTasks, ofChores] = await Promise.all([
    db.select({ id: tasks.id, owner: tasks.assignedTo }).from(tasks).where(inArray(tasks.id, ids('task'))),
    db.select({ id: chores.id, owner: chores.assignedTo }).from(chores).where(inArray(chores.id, ids('chore'))),
  ]);
  return new Map([...ofTasks.map((t) => [`task:${t.id}`, t.owner] as const), ...ofChores.map((c) => [`chore:${c.id}`, c.owner] as const)]);
}

/**
 * Everyone's skills from the chores that count, approved ones, as for points,
 * and from finished tasks: for whose it was, or whoever ticked it if nobody's.
 */
async function loadSkills(memberIds: string[], state: QuestState): Promise<Skills> {
  // One snapshot: one deleted between two reads would look like a living
  // one with no history, and what it taught would be lost.
  const { row, livingChores, choresDone, livingTasks } = await db.transaction(async (tx) => {
    const [saved] = await tx.select().from(settings).where(eq(settings.key, SKILLS_SETTING));
    return {
      row: saved,
      livingChores: await tx.select({ id: chores.id, category: chores.category, title: chores.title }).from(chores).where(ne(chores.kind, 'reminder')),
      choresDone: await tx
        .select({ memberId: choreCompletions.completedBy, id: choreCompletions.choreId, points: choreCompletions.pointsAwarded, at: choreCompletions.completedAt })
        .from(choreCompletions)
        .where(or(isNotNull(choreCompletions.approvedBy), isNotNull(choreCompletions.approvedAt))),
      // Not subtasks: they are steps of a quest, not quests.
      livingTasks: await tx
        .select({
          id: tasks.id, title: tasks.title, category: tasks.category, priority: tasks.priority,
          completed: tasks.completed, assignedTo: tasks.assignedTo, completedBy: tasks.completedBy,
        })
        .from(tasks)
        .where(isNull(tasks.parentId)),
    };
  }, { isolationLevel: 'repeatable read' });
  const before = parseLedger(row?.value);
  const after = updateLedger(before, {
    memberIds,
    trainers: [
      ...livingChores.map((c) => ({ id: c.id, trains: choreProfession(c, state.professions[`chore:${c.id}`]) })),
      ...livingTasks.map((t) => ({ id: t.id, trains: taskProfession(t, state.professions[`task:${t.id}`]) })),
    ],
    completions: [
      ...choresDone.flatMap(({ memberId, id, points, at }) => split(creditedAt(state, `chore:${id}`, memberId, at), id, skillGain(points ?? 0))),
      ...livingTasks.flatMap((t) => {
        const people = t.assignedTo ? questPeople(state, `task:${t.id}`, t.assignedTo) : t.completedBy ? [t.completedBy] : [];
        return t.completed ? split(people, t.id, taskSkillGain(t.priority)) : [];
      }),
    ],
  });
  // Written outside the snapshot: two screens reading at once both have the
  // same answer, and inside it the second one would be refused.
  if (!isDeepStrictEqual(after, before)) {
    await db.insert(settings).values({ key: SKILLS_SETTING, value: after })
      .onConflictDoUpdate({ target: settings.key, set: { value: after, updatedAt: new Date() } });
  }
  return totalSkills(after);
}

/** Tasks ticked in the last day, newest first. Chores say it themselves. */
async function finishedTasks(): Promise<FinishedQuest[]> {
  const rows = await db.select({ id: tasks.id, title: tasks.title }).from(tasks)
    .where(and(eq(tasks.completed, true), isNull(tasks.parentId), gte(tasks.completedAt, new Date(Date.now() - FINISHED_MS))))
    .orderBy(desc(tasks.completedAt))
    .limit(50);
  return rows.map((t) => ({ ref: `task:${t.id}`, title: t.title }));
}

export async function loadQuestLog(): Promise<{ state: QuestState; party: PartyMember[]; skills: Skills; finished: FinishedQuest[] }> {
  const [[row], repeats, party, finished] = await Promise.all([
    db.select().from(settings).where(eq(settings.key, QUEST_LOG_SETTING)),
    openRepeats(),
    db.select({ id: users.id, name: users.name, role: users.role, color: users.color }).from(users).orderBy(...memberOrder),
    finishedTasks(),
  ]);
  let state = parseState(row?.value);
  // Saved, not only worked out: the next repeat looks for this one's choices.
  if (inheritRepeats(state, repeats) !== state) state = await updateState((s) => inheritRepeats(s, repeats));
  if (sharedRefs(state).length > 0) {
    // Read after the state: an owner older than a share would seem to end it.
    const judged = state;
    const owners = await currentOwners(sharedRefs(judged));
    const now = new Date();
    if (endStaleShares(judged, judged, owners, now) !== judged) state = await updateState((s) => endStaleShares(s, judged, owners, now));
  }
  const family = party.filter((m) => m.role !== 'guest');
  return { state, party: family, skills: await loadSkills(family.map((m) => m.id), state), finished };
}

export async function saveQuestChange(change: QuestChange): Promise<QuestState> {
  return updateState((s) => applyChange(s, change));
}

/**
 * Give a task or chore to these people, or to nobody. A parent may give any to
 * anyone; anybody else may only take one that is nobody's, for themselves.
 * Returns why not, or null when done.
 */
export async function assignQuest({ ref, memberIds }: Assignment, auth: AuthResult): Promise<{ error: string; status: number } | null> {
  const parent = auth.role === 'parent';
  const people = [...new Set(memberIds)];
  if (!parent && (people.length !== 1 || people[0] !== auth.userId)) {
    return { error: 'Only a parent can hand out or share quests. You can take one that is nobody’s.', status: 403 };
  }
  if (people.length > 0) {
    const members = await db.select({ id: users.id }).from(users).where(and(inArray(users.id, people), ne(users.role, 'guest')));
    if (members.length !== people.length) return { error: 'That person is not in the family', status: 400 };
  }
  const kind = ref.startsWith('task:') ? 'task' : 'chore';
  const id = ref.slice(kind.length + 1);
  const table = kind === 'task' ? tasks : chores;
  // In the update itself, so two people reaching for it cannot both have it.
  const [saved] = await db.update(table).set({ assignedTo: people[0] ?? null, updatedAt: new Date() })
    .where(parent ? eq(table.id, id) : and(eq(table.id, id), isNull(table.assignedTo)))
    .returning({ title: table.title });
  if (!saved) return parent ? { error: 'That quest is gone', status: 404 } : { error: 'Somebody already has that quest', status: 409 };
  await updateState((s) => setShare(s, ref, people, new Date()));
  await invalidateEntity(kind === 'task' ? 'tasks' : 'chores');
  logActivity({ userId: auth.userId, action: 'update', entityType: kind, entityId: id, summary: `${people.length > 0 ? 'Assigned' : 'Unassigned'} ${kind}: ${saved.title}` });
  return null;
}
