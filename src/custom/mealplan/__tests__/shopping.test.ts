import { collectWeekIngredients, isOnList, matchRecipe } from '../shopping';

const recipes = [
  { id: 'r1', name: 'Chicken Tacos', ingredients: [{ heading: 'Filling' }, { text: '500g chicken' }, { text: '8 tortillas' }] },
  { id: 'r2', name: 'Lasagne', ingredients: [{ text: '1 jar passata' }, { text: '500g beef mince' }] },
  { id: 'r3', name: 'Beef tacos', ingredients: [{ text: '8 Tortillas' }] },
  { id: 'r4', name: 'Pie', ingredients: [] },
];

describe('matchRecipe', () => {
  it('matches the exact name, ignoring case and punctuation', () => {
    expect(matchRecipe('lasagne!', recipes)?.id).toBe('r2');
  });

  it('matches one recipe whose name contains the meal', () => {
    expect(matchRecipe('Chicken tacos night', recipes)?.id).toBe('r1');
    expect(matchRecipe('Beef', recipes)?.id).toBe('r3');
  });

  it('matches nothing when it is ambiguous or too short', () => {
    expect(matchRecipe('Tacos', recipes)).toBeNull(); // chicken or beef
    expect(matchRecipe('Pi', recipes)).toBeNull();
    expect(matchRecipe('Soup', recipes)).toBeNull();
  });
});

describe('collectWeekIngredients', () => {
  it('lists each ingredient once with the meals that need it', () => {
    const meals = [
      { name: 'Chicken Tacos', recipeId: 'r1' },
      { name: 'Beef tacos', recipeId: 'r3' },
      { name: 'Lasagne', recipeId: 'r2' },
      { name: 'Salad', ingredients: '- lettuce\n- 8 tortillas\n\n' },
      { name: 'Takeaway' },
    ];
    expect(collectWeekIngredients(meals, recipes)).toEqual([
      { text: '500g chicken', meals: ['Chicken Tacos'] },
      { text: '8 tortillas', meals: ['Chicken Tacos', 'Beef tacos', 'Salad'] },
      { text: '1 jar passata', meals: ['Lasagne'] },
      { text: '500g beef mince', meals: ['Lasagne'] },
      { text: 'lettuce', meals: ['Salad'] },
    ]);
  });

  it('uses the meal\'s own ingredients when its recipe has none or is missing', () => {
    expect(collectWeekIngredients([
      { name: 'Pie', recipeId: 'r4', ingredients: 'pastry' },
      { name: 'Gone', recipeId: 'deleted', ingredients: 'eggs' },
    ], recipes).map((i) => i.text)).toEqual(['pastry', 'eggs']);
  });
});

describe('isOnList', () => {
  it('counts only items not yet bought', () => {
    const items = [{ name: '8 Tortillas', checked: false }, { name: 'lettuce', checked: true }];
    expect(isOnList('8 tortillas', items)).toBe(true);
    expect(isOnList('lettuce', items)).toBe(false);
  });
});
