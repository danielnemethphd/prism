/**
 * Professions: skills that rise as someone does the chores tied to them. Every
 * chore trains one, by its category until someone picks another. No React, no I/O.
 */
import { z } from 'zod';
import type { Chore } from '@/types';

export const PROFESSIONS = ['cooking', 'tailoring', 'alchemy', 'herbalism', 'taming', 'mining', 'engineering'] as const;
export type Profession = (typeof PROFESSIONS)[number];

export const PROFESSION_LABEL: Record<Profession, string> = {
  cooking: 'Cooking', tailoring: 'Tailoring', alchemy: 'Alchemy', herbalism: 'Herbalism',
  taming: 'Beast Taming', mining: 'Mining', engineering: 'Engineering',
};

/** What kind of chore trains it, said on the character sheet. */
export const PROFESSION_HINT: Record<Profession, string> = {
  cooking: 'Dishes and kitchen', tailoring: 'Laundry', alchemy: 'Cleaning', herbalism: 'Yard',
  taming: 'Pets', mining: 'Trash', engineering: 'Odd jobs',
};

const BY_CATEGORY: Record<Chore['category'], Profession> = {
  dishes: 'cooking', laundry: 'tailoring', cleaning: 'alchemy', yard: 'herbalism', pets: 'taming', trash: 'mining', other: 'engineering',
};

export function choreProfession(category: string, picked: Profession | undefined): Profession {
  return picked ?? BY_CATEGORY[category as Chore['category']] ?? 'engineering';
}

export const MAX_SKILL = 300;
const RANKS = [
  { name: 'Apprentice', cap: 75 }, { name: 'Journeyman', cap: 150 }, { name: 'Expert', cap: 225 }, { name: 'Artisan', cap: MAX_SKILL },
];

/** The rank a skill is in and where it ends: 75 of 75 is still Apprentice, 76 is Journeyman. */
export function rankOf(skill: number): { name: string; cap: number } {
  return RANKS.find((r) => skill <= r.cap) ?? RANKS[RANKS.length - 1]!;
}

/** Skill for one finished chore: 1, and 1 more for every 5 points it paid, up to 5. */
export function skillGain(points: number): number {
  return 1 + Math.min(4, Math.max(0, Math.floor(points / 5)));
}

/**
 * What each person has earned from each chore. Deleting a chore deletes its
 * history in Prism, so this remembers what it taught.
 */
export const ledgerSchema = z.record(z.string(), z.record(z.string(), z.object({
  profession: z.enum(PROFESSIONS),
  skill: z.number().int().min(0),
})));
export type SkillLedger = z.infer<typeof ledgerSchema>;

export function parseLedger(value: unknown): SkillLedger {
  const parsed = ledgerSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : {};
}

export type ChoreInfo = { id: string; category: string };
export type Completion = { memberId: string; choreId: string; points: number };

/**
 * The ledger brought up to date. A chore that still exists is counted again
 * from its history, so an undone tick takes its skill back; one that is gone
 * keeps what it had. Someone who left the family is dropped.
 */
export function updateLedger(
  before: SkillLedger,
  { memberIds, chores, completions, picked }: {
    memberIds: string[];
    chores: ChoreInfo[];
    completions: Completion[];
    picked: Record<string, Profession>;
  },
): SkillLedger {
  const living = new Map(chores.map((c) => [c.id, choreProfession(c.category, picked[`chore:${c.id}`])]));
  const next: SkillLedger = {};
  for (const id of memberIds) {
    next[id] = Object.fromEntries(Object.entries(before[id] ?? {}).filter(([choreId]) => !living.has(choreId)));
  }
  for (const { memberId, choreId, points } of completions) {
    const profession = living.get(choreId);
    const member = next[memberId];
    if (!profession || !member) continue;
    member[choreId] = { profession, skill: (member[choreId]?.skill ?? 0) + skillGain(points) };
  }
  return next;
}

/** Skill by profession, for each person. A profession not started is absent. */
export type Skills = Record<string, Partial<Record<Profession, number>>>;

export function totalSkills(ledger: SkillLedger): Skills {
  return Object.fromEntries(Object.entries(ledger).map(([memberId, chores]) => {
    const totals: Partial<Record<Profession, number>> = {};
    for (const { profession, skill } of Object.values(chores)) {
      totals[profession] = Math.min(MAX_SKILL, (totals[profession] ?? 0) + skill);
    }
    return [memberId, totals];
  }));
}

/** Skills that went up between two reads, for the message that says so. */
export function skillUps(before: Skills, after: Skills): Array<{ memberId: string; profession: Profession; skill: number }> {
  return Object.entries(after).flatMap(([memberId, skills]) => PROFESSIONS.flatMap((profession) => {
    const skill = skills[profession] ?? 0;
    return skill > (before[memberId]?.[profession] ?? 0) ? [{ memberId, profession, skill }] : [];
  }));
}
