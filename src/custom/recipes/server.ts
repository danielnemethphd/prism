import { db } from '@/lib/db/client';
import { recipes } from '@/lib/db/schema';
import { invalidateEntity } from '@/lib/cache/cacheKeys';
import { recipeKey } from './bulk';

/** One recipe from the bulk import, already checked by the route. */
export type BulkRecipe = {
  name: string;
  ingredients: { text?: string; heading?: string }[];
  instructions?: string;
  prepTime?: number;
  cookTime?: number;
  servings?: number;
};

/**
 * Saves the recipes in one insert, leaving out any whose name is already in the
 * bank or appears twice in the file (custom, see src/custom/recipes/README.md).
 */
export async function insertRecipes(userId: string, incoming: BulkRecipe[]): Promise<{ added: number; skipped: string[] }> {
  const existing = await db.select({ name: recipes.name }).from(recipes);
  const seen = new Set(existing.map((r) => recipeKey(r.name)));
  const skipped: string[] = [];
  const rows: (typeof recipes.$inferInsert)[] = [];

  for (const r of incoming) {
    const key = recipeKey(r.name);
    if (!key || seen.has(key)) { skipped.push(r.name); continue; }
    seen.add(key);
    rows.push({
      name: r.name.trim(),
      sourceType: 'manual',
      ingredients: r.ingredients,
      instructions: r.instructions?.trim() || null,
      prepTime: r.prepTime ?? null,
      cookTime: r.cookTime ?? null,
      servings: r.servings ?? null,
      tags: [],
      createdBy: userId,
    });
  }

  if (rows.length > 0) {
    await db.insert(recipes).values(rows);
    await invalidateEntity('recipes');
  }
  return { added: rows.length, skipped };
}
