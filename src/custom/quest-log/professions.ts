/**
 * Professions: skills that rise as someone does the chores tied to them. Every
 * chore trains one, by its title and category until someone picks another.
 * No React, no I/O.
 */
import { z } from 'zod';
import type { Chore } from '@/types';

export const PROFESSIONS = ['cooking', 'tailoring', 'engineering', 'alchemy', 'herbalism', 'taming', 'trading', 'scribing'] as const;
export type Profession = (typeof PROFESSIONS)[number];

export const PROFESSION_LABEL: Record<Profession, string> = {
  cooking: 'Cooking', tailoring: 'Tailoring', engineering: 'Engineering', alchemy: 'Alchemy',
  herbalism: 'Herbalism', taming: 'Beast Taming', trading: 'Trading', scribing: 'Scribing',
};

/** What kind of chore trains it, said on the character sheet. */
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
  ['scribing', /\b(bills?|tax(es)?|budget|insurance|paperwork|forms?|emails?|appointments?|schedule|homework|study|read(ing)?|work|report)\b/i],
  ['engineering', /\b(fix(ing)?|repairs?|replace|install|assemble|cars?|oil|tires?|batter(y|ies)|light ?bulbs?|filters?|gutters?|leak(s|y)?)\b/i],
];

/** What a chore trains: the one someone picked, or a guess from what it says. */
export function choreProfession({ category, title }: Omit<ChoreInfo, 'id'>, picked: Profession | undefined): Profession {
  const byTitle = VAGUE.has(category) ? BY_TITLE.find(([, words]) => words.test(title))?.[0] : undefined;
  return picked ?? byTitle ?? BY_CATEGORY[category as Chore['category']] ?? 'engineering';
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

export type ChoreInfo = { id: string; category: string; title: string };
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
  const living = new Map(chores.map((c) => [c.id, choreProfession(c, picked[`chore:${c.id}`])]));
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
