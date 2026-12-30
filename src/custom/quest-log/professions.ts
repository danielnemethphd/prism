/**
 * Professions: skills that rise as someone does the tasks and chores tied to
 * them. What one trains is guessed from its words until someone picks.
 * No React, no I/O.
 */
import { z } from 'zod';
import type { Chore, Task } from '@/types';

export const PROFESSIONS = ['cooking', 'tailoring', 'engineering', 'alchemy', 'herbalism', 'taming', 'trading', 'scribing'] as const;
export type Profession = (typeof PROFESSIONS)[number];
/** What a quest trains: a profession, or on purpose nothing. */
export const TRAININGS = [...PROFESSIONS, 'none'] as const;
export type Training = (typeof TRAININGS)[number];

export const PROFESSION_LABEL: Record<Profession, string> = {
  cooking: 'Cooking', tailoring: 'Tailoring', engineering: 'Engineering', alchemy: 'Alchemy',
  herbalism: 'Herbalism', taming: 'Beast Taming', trading: 'Trading', scribing: 'Scribing',
};

/** What kind of work trains it, said on the character sheet. */
export const PROFESSION_HINT: Record<Profession, string> = {
  cooking: 'Meals and prep', tailoring: 'Laundry and clothes', engineering: 'Car and house',
  alchemy: 'Cleaning, dishes', herbalism: 'Yard and plants', taming: 'Pets',
  trading: 'Shopping, errands', scribing: 'Bills, work, study',
};

const BY_CATEGORY: Record<Chore['category'], Profession> = {
  dishes: 'alchemy', laundry: 'tailoring', cleaning: 'alchemy', yard: 'herbalism', pets: 'taming', trash: 'alchemy', other: 'engineering',
};

/**
 * Prism has no category for cooking, repairs, errands or paperwork, so those
 * chores sit under Other, or under Cleaning, which a new chore starts as. For
 * these two the title decides first. The first match wins, so the order
 * matters: "Buy dog food" is an errand and "Clean up after dinner" is cleaning.
 */
const VAGUE = new Set(['other', 'cleaning']);
const BY_TITLE: Array<[Profession, RegExp]> = [
  ['tailoring', /\b(laundry|cloth(es|ing)|dry cleaning|iron(ing)?|sew(ing)?|mend(ing)?|socks?|shirts?|uniforms?|bedding|linens?|towels)\b/i],
  ['alchemy', /\b(clean(ing)?|wash(ing)?|wipe|vacuum(ing)?|sweep|mop|dust(ing)?|scrub|tidy|dishes|dishwasher|trash|garbage|recycling)\b/i],
  ['trading', /\b(buy|shop(ping)?|grocer(y|ies)|errands?|pick up|drop off|return)\b/i],
  ['taming', /\b(pets?|dogs?|cats?|puppy|kitten|litter|fish tank|hamster|vet)\b/i],
  ['herbalism', /\b(yard|garden(ing)?|lawn|mow|plants?|weed(s|ing)?|rake|leaves)\b/i],
  ['cooking', /\b(cook(ing)?|bak(e|ing)|meals?|breakfast|lunch(es)?|dinner|supper|recipes?|menu)\b/i],
  ['scribing', /\b(bills?|tax(es)?|budget|insurance|paperwork|forms?|emails?|appointments?|schedule|homework|school|study|read(ing)?|work|report)\b/i],
  ['engineering', /\b(fix(ing)?|repairs?|replace|install|assemble|cars?|oil|tires?|batter(y|ies)|light ?bulbs?|filters?|gutters?|leak(s|y)?)\b/i],
];

const guess = (text: string) => BY_TITLE.find(([, words]) => words.test(text))?.[0];

/** What a chore trains: the one someone picked, or a guess from what it says. */
export function choreProfession({ category, title }: { category: string; title: string }, picked: Training | undefined): Training {
  const byTitle = VAGUE.has(category) ? guess(title) : undefined;
  return picked ?? byTitle ?? BY_CATEGORY[category as Chore['category']] ?? 'engineering';
}

/** The same for a task. Its category is free text, and one that says nothing trains nothing. */
export function taskProfession({ category, title }: { category?: string | null; title: string }, picked: Training | undefined): Training {
  return picked ?? guess(title) ?? guess(category ?? '') ?? 'none';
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

/** Skill for one finished task, which pays no points: by its priority. */
export function taskSkillGain(priority: Task['priority'] | null | undefined): number {
  return priority === 'high' ? 3 : priority === 'low' ? 1 : 2;
}

/**
 * What each person has earned from each chore and task, by its id. Deleting
 * one deletes its history in Prism, so this remembers what it taught.
 */
export const ledgerSchema = z.record(z.string(), z.record(z.string(), z.object({
  profession: z.enum(PROFESSIONS),
  /** A share of it, for a quest done together. */
  skill: z.number().min(0),
})));
export type SkillLedger = z.infer<typeof ledgerSchema>;

export function parseLedger(value: unknown): SkillLedger {
  const parsed = ledgerSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : {};
}

/** A chore or task that exists, and what it trains. */
export type Trainer = { id: string; trains: Training };
export type Completion = { memberId: string; id: string; skill: number };

/**
 * The ledger brought up to date. One that still exists is counted again from its
 * history, so an undone tick takes its skill back; one that is gone keeps what
 * it had. Someone who left the family is dropped.
 */
export function updateLedger(
  before: SkillLedger,
  { memberIds, trainers, completions }: { memberIds: string[]; trainers: Trainer[]; completions: Completion[] },
): SkillLedger {
  const living = new Map(trainers.map((t) => [t.id, t.trains]));
  const next: SkillLedger = {};
  for (const memberId of memberIds) {
    next[memberId] = Object.fromEntries(Object.entries(before[memberId] ?? {}).filter(([id]) => !living.has(id)));
  }
  for (const { memberId, id, skill } of completions) {
    const profession = living.get(id);
    const member = next[memberId];
    if (!profession || profession === 'none' || !member) continue;
    member[id] = { profession, skill: (member[id]?.skill ?? 0) + skill };
  }
  return next;
}

/** Skill by profession, for each person. A profession not started is absent. */
export type Skills = Record<string, Partial<Record<Profession, number>>>;

export function totalSkills(ledger: SkillLedger): Skills {
  return Object.fromEntries(Object.entries(ledger).map(([memberId, earned]) => {
    const totals: Partial<Record<Profession, number>> = {};
    for (const { profession, skill } of Object.values(earned)) {
      totals[profession] = (totals[profession] ?? 0) + skill;
    }
    // Shares add up before they are rounded: two halves are a whole. The bit
    // added is for three thirds, which come to a hair under one.
    for (const p of PROFESSIONS) if (totals[p] !== undefined) totals[p] = Math.min(MAX_SKILL, Math.floor(totals[p] + 1e-6));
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
