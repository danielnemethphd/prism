import { parseRecipeText, type ParsedRecipeText } from '@/lib/utils/recipeTextParser';

/**
 * A whole recipe bank in one text file (custom, see src/custom/recipes/README.md).
 * Recipes are separated by a line of three or more dashes; each one is read by
 * Prism's own "Paste recipe text" parser, so the same layout works in both.
 */

export const MAX_BULK_RECIPES = 200;

const SEPARATOR = /^\s*-{3,}\s*$/m;

export function splitRecipeFile(text: string): ParsedRecipeText[] {
  return text
    .split(SEPARATOR)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => parseRecipeText(chunk))
    .filter((r) => r.name.trim());
}

/** Lower case without punctuation, for spotting a recipe that's already saved. */
export function recipeKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
