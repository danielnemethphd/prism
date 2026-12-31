/**
 * The week's meals to a shopping list, and meal names to saved recipes
 * (custom, see src/custom/mealplan/README.md). Pure functions; the modals
 * fetch and save.
 */

export type RecipeLike = {
  id: string;
  name: string;
  ingredients?: { text?: string; heading?: string }[] | null;
};

export type MealLike = {
  name: string;
  recipeId?: string | null;
  ingredients?: string | null;
};

export type WeekIngredient = {
  /** The ingredient line, as the recipe has it ("2 cups rice"). */
  text: string;
  /** The meals that need it. */
  meals: string[];
};

/** Lower case, no punctuation or extra spaces: for comparing names. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * The saved recipe a meal name stands for: an exact name match, else the one
 * recipe whose name contains the meal's ("Tacos" -> "Chicken tacos") or is
 * contained in it. Nothing when it's ambiguous.
 */
export function matchRecipe<R extends RecipeLike>(mealName: string, recipes: readonly R[]): R | null {
  const want = normalize(mealName);
  if (!want) return null;
  const exact = recipes.filter((r) => normalize(r.name) === want);
  if (exact.length === 1) return exact[0] ?? null;
  if (exact.length > 1 || want.length < 4) return null;

  const wantWords = ` ${want} `;
  const partial = recipes.filter((r) => {
    const name = normalize(r.name);
    return name.length >= 4 && (` ${name} `.includes(wantWords) || wantWords.includes(` ${name} `));
  });
  return partial.length === 1 ? partial[0] ?? null : null;
}

/** One meal's ingredient lines: its recipe's, else the meal's own (one per line). */
function mealIngredients(meal: MealLike, recipesById: Map<string, RecipeLike>): string[] {
  const recipe = meal.recipeId ? recipesById.get(meal.recipeId) : undefined;
  if (recipe?.ingredients?.length) {
    return recipe.ingredients.filter((i) => i.text && !i.heading).map((i) => i.text ?? '');
  }
  return (meal.ingredients ?? '').split(/\r?\n/);
}

/** Every ingredient the meals need, each once, with the meals that need it. */
export function collectWeekIngredients(meals: readonly MealLike[], recipes: readonly RecipeLike[]): WeekIngredient[] {
  const recipesById = new Map(recipes.map((r) => [r.id, r]));
  const byKey = new Map<string, WeekIngredient>();
  for (const meal of meals) {
    for (const raw of mealIngredients(meal, recipesById)) {
      const text = raw.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim();
      const key = normalize(text);
      if (!key) continue;
      const hit = byKey.get(key);
      if (!hit) byKey.set(key, { text, meals: [meal.name] });
      else if (!hit.meals.includes(meal.name)) hit.meals.push(meal.name);
    }
  }
  return [...byKey.values()];
}

/** Whether a not-yet-bought item with this name is already on the list. */
export function isOnList(text: string, items: readonly { name: string; checked: boolean }[]): boolean {
  const key = normalize(text);
  return items.some((i) => !i.checked && normalize(i.name) === key);
}

/** A planned meal as the database has it. */
export type PlannedMealRow = MealLike & {
  id: string;
  /** The day it's for, YYYY-MM-DD. */
  date: string;
  cookedAt?: Date | string | null;
};

export type ListItemRow = { id: string; name: string; checked: boolean; source: string; notes: string | null };

/** Marks the items the meal plan put on a list, so only those are changed or removed with it. */
export const MEAL_PLAN_SOURCE = 'meal-plan';

export type ListChanges = {
  add: { name: string; notes: string }[];
  renote: { id: string; notes: string }[];
  remove: string[];
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const withDay = (m: PlannedMealRow): MealLike => ({
  ...m, name: `${m.name} (${WEEKDAYS[new Date(`${m.date}T00:00:00Z`).getUTCDay()]})`,
});

/**
 * What a list needs after one meal was planned (`before` null), changed, or
 * taken off the plan (`after` null). Only that meal's ingredients are looked
 * at, so an item someone deleted doesn't come back with the next meal.
 * Items added by hand and items already ticked off are never touched.
 */
export function planListChanges({ before, after, planned, recipes, items, today }: {
  before: PlannedMealRow | null;
  after: PlannedMealRow | null;
  /** Every meal planned from today on, `after` included. */
  planned: readonly PlannedMealRow[];
  recipes: readonly RecipeLike[];
  items: readonly ListItemRow[];
  /** Today for the household, YYYY-MM-DD. */
  today: string;
}): ListChanges {
  const changes: ListChanges = { add: [], renote: [], remove: [] };
  if (before && after && before.name === after.name && before.date === after.date
    && (before.recipeId ?? null) === (after.recipeId ?? null)
    && (before.ingredients ?? '') === (after.ingredients ?? '')) return changes; // e.g. marked cooked

  const toCook = (m: PlannedMealRow) => !m.cookedAt && m.date >= today;
  const keysOf = (m: PlannedMealRow | null) =>
    (m ? collectWeekIngredients([m], recipes) : []).map((i) => normalize(i.text));
  const needed = new Map(
    collectWeekIngredients(planned.filter(toCook).map(withDay), recipes).map((i) => [normalize(i.text), i]),
  );
  const neededBefore = new Set(before && toCook(before) ? keysOf(before) : []);
  const neededAfter = new Set(after && toCook(after) ? keysOf(after) : []);

  for (const key of new Set([...keysOf(before), ...keysOf(after)])) {
    const onList = items.filter((i) => !i.checked && normalize(i.name) === key);
    const ours = onList.filter((i) => i.source === MEAL_PLAN_SOURCE);
    const need = needed.get(key);
    if (!need) {
      changes.remove.push(...ours.map((i) => i.id));
      continue;
    }
    const notes = `For ${need.meals.join(', ')}`.slice(0, 500);
    if (onList.length === 0) {
      if (neededAfter.has(key) && !neededBefore.has(key)) changes.add.push({ name: need.text.slice(0, 255), notes });
    } else {
      changes.renote.push(...ours.filter((i) => i.notes !== notes).map((i) => ({ id: i.id, notes })));
    }
  }
  return changes;
}
