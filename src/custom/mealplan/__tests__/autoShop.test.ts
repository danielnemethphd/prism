import { guessCategory } from '../categories';
import { MEAL_PLAN_SOURCE, planListChanges, type ListItemRow, type PlannedMealRow } from '../shopping';

const recipes = [
  { id: 'tacos', name: 'Tacos', ingredients: [{ heading: 'Filling' }, { text: '500 g chicken' }, { text: '1 onion' }] },
  { id: 'soup', name: 'Soup', ingredients: [{ text: '1 onion' }, { text: '3 carrots' }] },
];
const today = '2026-12-31'; // a Thursday
const meal = (id: string, recipeId: string, date: string, extra: Partial<PlannedMealRow> = {}): PlannedMealRow =>
  ({ id, name: recipeId === 'tacos' ? 'Tacos' : 'Soup', recipeId, date, cookedAt: null, ...extra });
const item = (id: string, name: string, extra: Partial<ListItemRow> = {}): ListItemRow =>
  ({ id, name, checked: false, source: MEAL_PLAN_SOURCE, notes: null, ...extra });
const none = { add: [], renote: [], remove: [] };

const tacos = meal('m1', 'tacos', '2027-01-01');
const soup = meal('m2', 'soup', '2027-01-02');

describe('planListChanges', () => {
  it('adds a new meal\'s ingredients, with the meal and day', () => {
    expect(planListChanges({ before: null, after: tacos, planned: [tacos], recipes, items: [], today })).toEqual({
      ...none, add: [{ name: '500 g chicken', notes: 'For Tacos (Fri)' }, { name: '1 onion', notes: 'For Tacos (Fri)' }],
    });
  });

  it('shares an ingredient two meals need, and leaves one added by hand alone', () => {
    const items = [item('i1', '1 onion', { notes: 'For Tacos (Fri)' }), item('i2', '3 Carrots', { source: 'internal' })];
    expect(planListChanges({ before: null, after: soup, planned: [tacos, soup], recipes, items, today })).toEqual({
      ...none, renote: [{ id: 'i1', notes: 'For Tacos (Fri), Soup (Sat)' }],
    });
  });

  it('adds again what is only on the list ticked off', () => {
    const items = [item('i1', '1 onion', { checked: true })];
    expect(planListChanges({ before: null, after: soup, planned: [soup], recipes, items, today }).add.map((a) => a.name))
      .toEqual(['1 onion', '3 carrots']);
  });

  it('removes a deleted meal\'s items, but not shared, ticked or hand-added ones', () => {
    const items = [
      item('i1', '1 onion', { notes: 'For Tacos (Fri), Soup (Sat)' }), item('i2', '500 g chicken'),
      item('i3', '500 g chicken', { checked: true }), item('i4', '500 g chicken', { source: 'internal' }),
    ];
    expect(planListChanges({ before: tacos, after: null, planned: [soup], recipes, items, today })).toEqual({
      ...none, renote: [{ id: 'i1', notes: 'For Soup (Sat)' }], remove: ['i2'],
    });
  });

  it('swaps the ingredients when the meal gets another recipe', () => {
    const after = { ...tacos, name: 'Soup', recipeId: 'soup' };
    const items = [item('i1', '500 g chicken'), item('i2', '1 onion', { notes: 'For Tacos (Fri)' })];
    expect(planListChanges({ before: tacos, after, planned: [after], recipes, items, today })).toEqual({
      add: [{ name: '3 carrots', notes: 'For Soup (Fri)' }], renote: [{ id: 'i2', notes: 'For Soup (Fri)' }], remove: ['i1'],
    });
  });

  it('does not bring back a deleted item when the meal moves or is cooked', () => {
    const moved = { ...tacos, date: '2027-01-03' };
    expect(planListChanges({ before: tacos, after: moved, planned: [moved], recipes, items: [], today })).toEqual(none);
    const cooked = { ...tacos, cookedAt: new Date() };
    expect(planListChanges({ before: tacos, after: cooked, planned: [cooked], recipes, items: [item('i1', '1 onion')], today }))
      .toEqual(none);
  });

  it('does not shop for days gone by, but does for today', () => {
    const past = meal('m3', 'tacos', '2026-12-30');
    expect(planListChanges({ before: null, after: past, planned: [], recipes, items: [], today })).toEqual(none);
    const now = meal('m4', 'tacos', today);
    expect(planListChanges({ before: null, after: now, planned: [now], recipes, items: [], today }).add).toHaveLength(2);
  });
});

describe('guessCategory', () => {
  it.each([
    ['500 g chicken thighs', 'meat'], ['2 cups chicken stock', 'pantry'], ['1 cup half-and-half', 'dairy'],
    ['8 frozen waffles', 'frozen'], ['2 bell peppers', 'produce'], ['1 loaf bread', 'bakery'], ['Bread', 'bakery'],
    ['Milk', 'dairy'], ['Fruit', 'produce'], ['Veggies', 'produce'], ['Rice', 'pantry'], ['Eggs', 'dairy'],
    ['1 pound ground beef', 'meat'], ['2 eggplants', 'produce'], ['1 (15-ounce) can black beans', 'pantry'],
    ['1 frozen deep-dish pie crust', 'frozen'], ['Dishwasher detergent', 'housewares'], ['Cleaning supplies', 'housewares'],
    ['Trash bags', 'housewares'], ['2 (1-pound) balls pizza dough', 'pantry'], ['Saffron', 'other'],
  ])('%s is %s', (text, category) => expect(guessCategory(text)).toBe(category));
});
