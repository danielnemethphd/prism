/** The "!" and "?" on the map: which quests get one, and where it goes. No React, no I/O. */
import type { Chore } from '@/types';
import type { Quest } from './quests';
import type { QuestState } from './state';

/** How long a finished quest keeps its "?". */
export const FINISHED_MS = 24 * 60 * 60 * 1000;
/** A marker's width and height in px: a finger's worth. */
export const MARKER_SIZE = 44;
const GAP = 6;
const TRIES = 60;

/** A task ticked lately. It is not among the open quests any more. */
export type FinishedQuest = { ref: string; title: string };
export type Marker = { ref: string; title: string; done: boolean };
export type Box = { left: number; top: number; right: number; bottom: number };

/** Every quest on the home screen, and the ones finished in the last day. */
export function questMarkers(quests: Quest[], chores: Chore[], finished: FinishedQuest[], state: QuestState, { now, today }: { now: Date; today: string }): Marker[] {
  // A finished chore stays in the list for a day, already due again on a later one.
  const doneChores = new Set(chores
    .filter((c) => !!c.lastCompleted && now.getTime() - new Date(c.lastCompleted).getTime() < FINISHED_MS && !!c.nextDue && c.nextDue > today)
    .map((c) => `chore:${c.id}`));
  const open = new Set(quests.map((q) => q.ref));
  const untracked = new Set(state.untracked);
  return [
    ...quests.filter((q) => q.tracked).map((q) => ({ ref: q.ref, title: q.title, done: q.waiting || doneChores.has(q.ref) })),
    ...finished.filter((f) => !open.has(f.ref) && !untracked.has(f.ref)).map((f) => ({ ...f, done: true })),
  ];
}

/** Numbers from 0 to 1 that look random and are the same every time for one `seed`. */
function dice(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A random place for each quest, clear of `taken` and of each other. The dice
 * are the quest's own, so it stays put when the page reloads and when its "!"
 * turns into a "?". One with no room left is absent.
 */
export function placeMarkers(refs: string[], width: number, height: number, taken: Box[]): Map<string, { left: number; top: number }> {
  const places = new Map<string, { left: number; top: number }>();
  if (width < MARKER_SIZE || height < MARKER_SIZE) return places;
  const full = [...taken];
  // Not in list order, or the last ones would always be those left out.
  const order = refs.map((ref) => ({ ref, turn: dice(ref)() })).sort((a, b) => a.turn - b.turn);
  for (const { ref } of order) {
    const roll = dice(`${ref}!`);
    for (let i = 0; i < TRIES; i++) {
      const left = Math.round(roll() * (width - MARKER_SIZE));
      const top = Math.round(roll() * (height - MARKER_SIZE));
      const box = { left, top, right: left + MARKER_SIZE, bottom: top + MARKER_SIZE };
      if (full.some((b) => box.left < b.right + GAP && box.right + GAP > b.left && box.top < b.bottom + GAP && box.bottom + GAP > b.top)) continue;
      full.push(box);
      places.set(ref, { left, top });
      break;
    }
  }
  return places;
}
