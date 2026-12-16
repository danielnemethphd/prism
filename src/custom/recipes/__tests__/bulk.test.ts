import fs from 'fs';
import path from 'path';
import { recipeKey, splitRecipeFile } from '../bulk';

describe('splitRecipeFile', () => {
  it('reads the template into its two recipes', () => {
    const text = fs.readFileSync(path.join(process.cwd(), 'public/custom/recipe-bank-template.txt'), 'utf8');
    const recipes = splitRecipeFile(text);
    expect(recipes.map((r) => r.name)).toEqual(['Chicken Tacos', 'Lasagne']);

    const [tacos, lasagne] = recipes;
    expect(tacos).toMatchObject({ servings: 4, prepTime: 15, cookTime: 20 });
    expect(tacos!.ingredients.map((i) => i.text)).toEqual([
      '500 g chicken thighs', '8 small tortillas', '1 red onion', '2 limes', 'Grated cheese',
    ]);
    expect(tacos!.instructions).toContain('Warm the tortillas');
    expect(lasagne!.cookTime).toBe(60);
    expect(lasagne!.ingredients).toContainEqual({ heading: 'White sauce' });
  });

  it('skips empty chunks and accepts longer dash lines', () => {
    const recipes = splitRecipeFile('---\nPancakes\nIngredients\n2 eggs\n\n-----\n\n---\nSoup\nIngredients\nLeeks\n');
    expect(recipes.map((r) => r.name)).toEqual(['Pancakes', 'Soup']);
  });

  it('keeps dashes inside a recipe', () => {
    const [r] = splitRecipeFile('Salad\nIngredients\n- lettuce\n- tomato -- ripe');
    expect(r!.ingredients.map((i) => i.text)).toEqual(['lettuce', 'tomato -- ripe']);
  });
});

describe('recipeKey', () => {
  it('ignores case and punctuation', () => {
    expect(recipeKey('  Chicken-Tacos! ')).toBe(recipeKey('chicken tacos'));
  });
});
