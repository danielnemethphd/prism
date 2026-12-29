/**
 * What the quest log remembers, and the changes a screen may make to it.
 *
 * Kept in one row of the settings table (key `questLog`), so it needs no
 * schema change. Prism's own tasks, chores, events and members are only read.
 */
import { z } from 'zod';
import { PROFESSIONS } from './professions';

export const QUEST_LOG_SETTING = 'questLog';

/** Hardest last. The colours are the ones a WoW player reads at a glance. */
export const DIFFICULTIES = ['trivial', 'easy', 'normal', 'hard', 'deadly'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const CLASSES = ['warrior', 'paladin', 'hunter', 'rogue', 'priest', 'shaman', 'mage', 'warlock', 'druid'] as const;
export type CharacterClass = (typeof CLASSES)[number];

export const SKINS = ['fair', 'light', 'tan', 'brown', 'deep', 'green', 'blue'] as const;
export const HAIRS = ['black', 'brown', 'auburn', 'blond', 'grey', 'white', 'red', 'teal'] as const;
export const HAIR_STYLES = ['short', 'long', 'bald'] as const;

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 60;

export const characterSchema = z.object({
  class: z.enum(CLASSES),
  level: z.number().int().min(MIN_LEVEL).max(MAX_LEVEL),
  skin: z.enum(SKINS),
  hair: z.enum(HAIRS),
  hairStyle: z.enum(HAIR_STYLES),
});
export type Character = z.infer<typeof characterSchema>;

/** `task:<id>`, `chore:<id>` or `event:<id>`; a repeating event has one ref for the series. */
const refSchema = z.string().regex(/^(task|chore|event):[\w:.@-]{1,200}$/);

/** Far more than a household keeps open; the oldest go first past it. */
export const MAX_REFS = 2000;

export const questStateSchema = z.object({
  /** Quests taken off the home screen. Everything else is on it. */
  untracked: z.array(refSchema).max(MAX_REFS).catch([]).default([]),
  difficulty: z.record(refSchema, z.enum(DIFFICULTIES)).catch({}).default({}),
  characters: z.record(z.string(), characterSchema).catch({}).default({}),
  /** Chores someone moved to another profession than the one worked out for them. */
  professions: z.record(refSchema, z.enum(PROFESSIONS)).catch({}).default({}),
});
export type QuestState = z.infer<typeof questStateSchema>;

export const EMPTY_STATE: QuestState = { untracked: [], difficulty: {}, characters: {}, professions: {} };

/** The stored row, whatever is in it; a damaged part reads as unset. */
export function parseState(value: unknown): QuestState {
  const parsed = questStateSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : EMPTY_STATE;
}

/**
 * One change at a time rather than the whole state, so two screens changing
 * different quests do not overwrite each other.
 */
export const questChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('track'), ref: refSchema, tracked: z.boolean() }),
  z.object({ op: z.literal('difficulty'), ref: refSchema, difficulty: z.enum(DIFFICULTIES).nullable() }),
  z.object({ op: z.literal('profession'), ref: refSchema.refine((r) => r.startsWith('chore:')), profession: z.enum(PROFESSIONS) }),
  z.object({ op: z.literal('character'), memberId: z.string().uuid(), character: characterSchema }),
]);
export type QuestChange = z.infer<typeof questChangeSchema>;

export function applyChange(state: QuestState, change: QuestChange): QuestState {
  switch (change.op) {
    case 'track': {
      const rest = state.untracked.filter((r) => r !== change.ref);
      return { ...state, untracked: change.tracked ? rest : [...rest, change.ref].slice(-MAX_REFS) };
    }
    case 'difficulty': {
      const { [change.ref]: _old, ...rest } = state.difficulty;
      if (change.difficulty === null) return { ...state, difficulty: rest };
      const entries = [...Object.entries(rest), [change.ref, change.difficulty] as const].slice(-MAX_REFS);
      return { ...state, difficulty: Object.fromEntries(entries) };
    }
    case 'profession': {
      const { [change.ref]: _old, ...rest } = state.professions;
      const entries = [...Object.entries(rest), [change.ref, change.profession] as const].slice(-MAX_REFS);
      return { ...state, professions: Object.fromEntries(entries) };
    }
    case 'character':
      return { ...state, characters: { ...state.characters, [change.memberId]: change.character } };
  }
}

/**
 * Ticking a repeating task makes a new one with its own id. Hand the old
 * one's choices to the new one, or a daily quest would lose its colour, and
 * come back to the home screen, every day. Returns `state` itself when there
 * is nothing to hand on.
 */
export function inheritRepeats(state: QuestState, repeats: Array<{ id: string; repeatOfId: string }>): QuestState {
  let next = state;
  for (const { id, repeatOfId } of repeats) {
    const from = `task:${repeatOfId}`;
    const to = `task:${id}`;
    const difficulty = next.difficulty[from];
    const hidden = next.untracked.includes(from);
    if (!difficulty && !hidden) continue;
    const { [from]: _moved, ...others } = next.difficulty;
    next = {
      ...next,
      difficulty: difficulty ? { ...others, [to]: next.difficulty[to] ?? difficulty } : next.difficulty,
      untracked: hidden ? [...next.untracked.filter((r) => r !== from && r !== to), to] : next.untracked,
    };
  }
  return next;
}
