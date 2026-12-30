/**
 * Quests two or more people do together. Prism's own task or chore holds one
 * person, so that stays its owner and the rest are remembered here, with since
 * when: a chore's history from before it was shared is not split. No React, no I/O.
 */
import { MAX_REFS, type QuestState } from './state';

/** Changes remembered for one chore. */
const MAX_CHANGES = 20;

const latest = (state: QuestState, ref: string) => state.shares[ref]?.at(-1);
const samePeople = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Record who shares `ref` from now on. Fewer than two people is not sharing. */
export function setShare(state: QuestState, ref: string, people: string[], now: Date): QuestState {
  const together = people.length > 1 ? people : [];
  if (samePeople(latest(state, ref)?.people ?? [], together)) return state;
  const { [ref]: before = [], ...rest } = state.shares;
  const changes = [...before, { people: together, from: now.toISOString() }].slice(-MAX_CHANGES);
  return { ...state, shares: Object.fromEntries([...Object.entries(rest), [ref, changes] as const].slice(-MAX_REFS)) };
}

/** Everyone whose quest it is now, its owner first. Sharing ended if Prism's owner is someone else by now. */
export function questPeople(state: QuestState, ref: string, ownerId: string | null | undefined): string[] {
  if (!ownerId) return [];
  const people = latest(state, ref)?.people ?? [];
  return people.includes(ownerId) ? [ownerId, ...people.filter((id) => id !== ownerId)] : [ownerId];
}

/** Who a tick at `when` by `memberId` counts for. Someone outside the group did it alone. */
export function creditedAt(state: QuestState, ref: string, memberId: string, when: Date): string[] {
  const people = state.shares[ref]?.findLast((s) => s.from <= when.toISOString())?.people ?? [];
  return people.includes(memberId) ? people : [memberId];
}

/** The quests being shared, to check against who owns them. */
export function sharedRefs(state: QuestState): string[] {
  return Object.keys(state.shares).filter((ref) => (latest(state, ref)?.people.length ?? 0) > 0);
}

/**
 * End the sharing of quests given to somebody outside the group elsewhere in
 * Prism. `judged` is the state `owners` was read after: a share changed since
 * is left alone.
 */
export function endStaleShares(state: QuestState, judged: QuestState, owners: Map<string, string | null>, now: Date): QuestState {
  return sharedRefs(judged).reduce((next, ref) => {
    const share = latest(judged, ref);
    const owner = owners.get(ref);
    if (owner === undefined || !share || (owner && share.people.includes(owner)) || latest(next, ref)?.from !== share.from) return next;
    return setShare(next, ref, [], now);
  }, state);
}
