/**
 * Turns the text of a hand-written weekly meal plan into meals (custom, see
 * src/custom/mealplan/README.md).
 *
 * The text usually comes from iPhone Live Text on a photo of the plan, so it
 * is forgiving: a line that starts with a day sets the day, and a meal label
 * ("Breakfast:", "L -", "Dinner") sets the meal. A day with no label is dinner.
 *
 *   Monday: Tacos                      -> Monday dinner: Tacos
 *   Tue  B: Oats; L: Soup; D: Lasagne  -> three meals on Tuesday
 *   Wednesday                          -> Wednesday...
 *   Lunch - Sandwiches                 -> ...lunch: Sandwiches
 */

export const PLAN_DAYS = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
] as const;
export const PLAN_MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export type PlanDay = typeof PLAN_DAYS[number];
export type PlanMealType = typeof PLAN_MEAL_TYPES[number];

export type PlannedMeal = {
  dayOfWeek: PlanDay;
  mealType: PlanMealType;
  name: string;
}

const DAY_PATTERNS: [RegExp, PlanDay][] = [
  [/^mon(?:day)?\b/i, 'monday'],
  [/^tue(?:s|sday)?\b|^tu\b/i, 'tuesday'],
  [/^wed(?:s|nesday)?\b/i, 'wednesday'],
  [/^thu(?:r|rs|rsday)?\b|^th\b/i, 'thursday'],
  [/^fri(?:day)?\b/i, 'friday'],
  [/^sat(?:urday)?\b/i, 'saturday'],
  [/^sun(?:day)?\b/i, 'sunday'],
];

const TYPE_WORDS: Partial<Record<string, PlanMealType>> = {
  breakfast: 'breakfast', bfast: 'breakfast', b: 'breakfast',
  lunch: 'lunch', l: 'lunch',
  dinner: 'dinner', supper: 'dinner', tea: 'dinner', d: 'dinner',
  snack: 'snack', snacks: 'snack', s: 'snack',
};

// A meal label: a whole word followed by ':' or a dash. Single letters need the
// separator so a meal called "S'mores" or "B L T" isn't read as a label.
const LABEL_RE = /(^|[\s,;|/])(breakfast|bfast|lunch|dinner|supper|tea|snacks?|b|l|d|s)\s*(?::|-|–|—)\s*/gi;
// A full meal word at the start of a line with only a space after it ("Dinner Tacos").
const LEADING_WORD_RE = /^(breakfast|lunch|dinner|supper|snacks?)\b\s*/i;

const MAX_NAME = 255;

function cleanName(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;|:.\-–—]+|[\s,;|:\-–—]+$/g, '')
    .trim()
    .slice(0, MAX_NAME);
}

function readDay(line: string): { day: PlanDay; rest: string } | null {
  for (const [re, day] of DAY_PATTERNS) {
    const m = line.match(re);
    if (m) {
      return { day, rest: line.slice(m[0].length).replace(/^[\s.:,\-–—)]+/, '') };
    }
  }
  return null;
}

/** Splits one line's text into labelled meals; text before any label gets `fallback`. */
function readMeals(text: string, fallback: PlanMealType): { mealType: PlanMealType; name: string }[] {
  const labels: { index: number; end: number; type: PlanMealType }[] = [];
  for (const m of text.matchAll(LABEL_RE)) {
    const [whole, lead = '', word = ''] = m;
    const type = TYPE_WORDS[word.toLowerCase()];
    if (!type) continue;
    labels.push({ index: m.index + lead.length, end: m.index + whole.length, type });
  }

  if (labels.length === 0) {
    const lead = text.match(LEADING_WORD_RE);
    const leadType = lead && TYPE_WORDS[(lead[1] ?? '').toLowerCase()];
    if (lead && leadType) {
      const name = cleanName(text.slice(lead[0].length));
      return name ? [{ mealType: leadType, name }] : [];
    }
    const name = cleanName(text);
    return name ? [{ mealType: fallback, name }] : [];
  }

  const out: { mealType: PlanMealType; name: string }[] = [];
  const before = cleanName(text.slice(0, labels[0]!.index));
  if (before) out.push({ mealType: fallback, name: before });
  labels.forEach((label, i) => {
    const name = cleanName(text.slice(label.end, labels[i + 1]?.index ?? text.length));
    if (name) out.push({ mealType: label.type, name });
  });
  return out;
}

export function parseMealPlanText(text: string): PlannedMeal[] {
  const meals: PlannedMeal[] = [];
  let day: PlanDay | null = null;

  for (const rawLine of text.split(/\r?\n/)) {
    // Bullets and list numbers that Live Text keeps.
    const line = rawLine.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim();
    if (!line) continue;

    const dayHit = readDay(line);
    if (dayHit) day = dayHit.day;
    if (!day) continue; // a title such as "Meal plan" before the first day

    const text = dayHit ? dayHit.rest : line;
    for (const meal of readMeals(text, 'dinner')) {
      meals.push({ dayOfWeek: day, ...meal });
    }
  }
  return meals;
}
