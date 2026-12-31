import { asc, eq, gte, inArray } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { meals, recipes, shoppingItems, shoppingLists } from '@/lib/db/schema';
import { invalidateEntity } from '@/lib/cache/cacheKeys';
import { getHouseholdTimezone } from '@/lib/householdTimezone';
import { logError } from '@/lib/utils/logError';
import { guessCategory } from './categories';
import { MEAL_PLAN_SOURCE, planListChanges, type PlannedMealRow, type RecipeLike } from './shopping';

/**
 * Keeps the shopping list in step with the meal plan (custom, see
 * src/custom/mealplan/README.md). The meals API calls this after a meal is
 * planned, changed or removed, so it works from every screen that plans meals.
 */

const mealColumns = {
  id: meals.id, name: meals.name, recipeId: meals.recipeId, ingredients: meals.ingredients,
  date: meals.date, cookedAt: meals.cookedAt,
};

/** The meal as it is now; null when there is none, or it can't be read. */
export async function mealForShopping(id: string): Promise<PlannedMealRow | null> {
  try {
    const [row] = await db.select(mealColumns).from(meals).where(eq(meals.id, id));
    return row ?? null;
  } catch (error) {
    logError('[auto-shop] reading the meal failed', error);
    return null;
  }
}

/** The first grocery list, as "Shop for this week" picks; made if the home has no list. */
async function groceryListId(): Promise<string | null> {
  const lists = await db.select({ id: shoppingLists.id, listType: shoppingLists.listType })
    .from(shoppingLists).orderBy(asc(shoppingLists.sortOrder), asc(shoppingLists.name));
  const list = lists.find((l) => l.listType === 'grocery') ?? lists[0];
  if (list) return list.id;
  const [made] = await db.insert(shoppingLists).values({ name: 'Groceries', listType: 'grocery' })
    .returning({ id: shoppingLists.id });
  return made?.id ?? null;
}

/**
 * Call after a meal changed. `before` is the meal as it was (null for a new
 * one). Never throws: planning a meal must not fail over the shopping list.
 */
export async function updateMealShopping(before: PlannedMealRow | null, mealId: string): Promise<void> {
  try {
    const after = await mealForShopping(mealId);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: await getHouseholdTimezone() }).format(new Date());
    const planned = await db.select(mealColumns).from(meals).where(gte(meals.date, today)).orderBy(asc(meals.date));

    const recipeIds = [...new Set([before, after, ...planned].map((m) => m?.recipeId).filter((id): id is string => !!id))];
    const recipeRows = recipeIds.length === 0 ? [] : await db
      .select({ id: recipes.id, name: recipes.name, ingredients: recipes.ingredients })
      .from(recipes).where(inArray(recipes.id, recipeIds));
    const items = await db.select({
      id: shoppingItems.id, name: shoppingItems.name, checked: shoppingItems.checked,
      source: shoppingItems.source, notes: shoppingItems.notes,
    }).from(shoppingItems).where(eq(shoppingItems.checked, false));

    const { add, renote, remove } = planListChanges({ before, after, planned, recipes: recipeRows as RecipeLike[], items, today });
    if (add.length + renote.length + remove.length === 0) return;

    if (remove.length > 0) await db.delete(shoppingItems).where(inArray(shoppingItems.id, remove));
    for (const { id, notes } of renote) {
      await db.update(shoppingItems).set({ notes, updatedAt: new Date() }).where(eq(shoppingItems.id, id));
    }
    const listId = add.length > 0 ? await groceryListId() : null;
    if (listId) {
      await db.insert(shoppingItems).values(add.map((item) => ({
        ...item, listId, category: guessCategory(item.name), source: MEAL_PLAN_SOURCE,
      })));
    }
    await invalidateEntity('shopping-lists');
  } catch (error) {
    logError('[auto-shop] updating the shopping list failed', error);
  }
}
