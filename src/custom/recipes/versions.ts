import { recipeKey } from './bulk';

/**
 * The family's own versions of a recipe (custom, see src/custom/recipes/README.md).
 * A version is a copy named "Lasagne (our version)", "(our version 2)" and so
 * on; recipes that share the name before the brackets are versions of each other.
 */

export const VERSION_TAG = 'our version';

const SUFFIX = /\s*\(our version(?:\s+(\d+))?\)\s*$/i;

/** The recipe's name without " (our version N)". */
export function baseName(name: string): string {
  return name.replace(SUFFIX, '').trim();
}

/** The name for a new version: the first "(our version N)" no recipe has yet. */
export function nextVersionName(name: string, all: readonly { name: string }[]): string {
  const base = baseName(name);
  const taken = new Set(all.map((r) => recipeKey(r.name)));
  for (let n = 1; ; n++) {
    const candidate = `${base} (our version${n === 1 ? '' : ` ${n}`})`;
    if (!taken.has(recipeKey(candidate))) return candidate;
  }
}

/** The other versions of a recipe: the original first, then by version number. */
export function versionsOf<R extends { id: string; name: string }>(recipe: R, all: readonly R[]): R[] {
  const key = recipeKey(baseName(recipe.name));
  const order = (name: string) => {
    const m = name.match(SUFFIX);
    return m ? Number(m[1] ?? 1) : 0;
  };
  return all
    .filter((r) => r.id !== recipe.id && recipeKey(baseName(r.name)) === key)
    .sort((a, b) => order(a.name) - order(b.name));
}

/** What a new version copies from the recipe it's made from. */
export function versionCopy<I, R extends {
  name: string; description?: string | null; url?: string | null; ingredients: I[];
  instructions?: string | null; prepTime?: number | null; cookTime?: number | null; servings?: number | null;
  tags: string[]; cuisine?: string | null; category?: string | null; imageUrl?: string | null; notes?: string | null;
}>(recipe: R, all: readonly { name: string }[]) {
  return {
    name: nextVersionName(recipe.name, all),
    description: recipe.description ?? null,
    url: recipe.url ?? null,
    ingredients: recipe.ingredients,
    instructions: recipe.instructions ?? null,
    prepTime: recipe.prepTime ?? null,
    cookTime: recipe.cookTime ?? null,
    servings: recipe.servings ?? null,
    tags: recipe.tags.includes(VERSION_TAG) ? recipe.tags : [...recipe.tags, VERSION_TAG],
    cuisine: recipe.cuisine ?? null,
    category: recipe.category ?? null,
    imageUrl: recipe.imageUrl ?? null,
    notes: [`Our version of "${recipe.name}".`, recipe.notes].filter(Boolean).join('\n\n'),
  };
}
