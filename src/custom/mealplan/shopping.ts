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
