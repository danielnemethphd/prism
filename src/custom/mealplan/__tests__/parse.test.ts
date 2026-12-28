import { parseMealPlanText } from '../parse';

describe('parseMealPlanText', () => {
  it('reads one dinner per day line', () => {
    expect(parseMealPlanText('Monday: Tacos\nTue - Spaghetti\nwed. Fish & chips')).toEqual([
      { dayOfWeek: 'monday', mealType: 'dinner', name: 'Tacos' },
      { dayOfWeek: 'tuesday', mealType: 'dinner', name: 'Spaghetti' },
      { dayOfWeek: 'wednesday', mealType: 'dinner', name: 'Fish & chips' },
    ]);
  });

  it('splits labelled meals on one line', () => {
    expect(parseMealPlanText('Thurs B: Oats; L: Tomato soup, D: Lasagne')).toEqual([
      { dayOfWeek: 'thursday', mealType: 'breakfast', name: 'Oats' },
      { dayOfWeek: 'thursday', mealType: 'lunch', name: 'Tomato soup' },
      { dayOfWeek: 'thursday', mealType: 'dinner', name: 'Lasagne' },
    ]);
  });

  it('carries the day to the lines under it', () => {
    const text = 'Meal plan\n\nFriday\n- Breakfast: Pancakes\n• Lunch - Wraps\nDinner Pizza\nSaturday\nBBQ';
    expect(parseMealPlanText(text)).toEqual([
      { dayOfWeek: 'friday', mealType: 'breakfast', name: 'Pancakes' },
      { dayOfWeek: 'friday', mealType: 'lunch', name: 'Wraps' },
      { dayOfWeek: 'friday', mealType: 'dinner', name: 'Pizza' },
      { dayOfWeek: 'saturday', mealType: 'dinner', name: 'BBQ' },
    ]);
  });

  it('ignores text before the first day and keeps single letters inside names', () => {
    expect(parseMealPlanText('Week of 14 Dec\nSun: B L T sandwiches\nSunday snack: S\'mores')).toEqual([
      { dayOfWeek: 'sunday', mealType: 'dinner', name: 'B L T sandwiches' },
      { dayOfWeek: 'sunday', mealType: 'snack', name: 'S\'mores' },
    ]);
  });

  it('returns nothing for text without days', () => {
    expect(parseMealPlanText('Tacos\nPizza')).toEqual([]);
  });
});
