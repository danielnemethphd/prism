import { test, expect } from '@playwright/test';
import { getSeededParentId } from './helpers/auth';

/**
 * Custom (src/custom/mealplan, src/custom/shopping): a recipe put on the meal
 * plan fills the shopping list, and staples are one tap.
 */
const HAS_TEST_DB = process.env.E2E_HAS_TEST_DB === '1';
const PIN = process.env.E2E_PIN || '1234';

type Item = { id: string; name: string; category: string; notes: string | null; checked: boolean };

test.describe('shopping from the meal plan', () => {
  test.skip(!HAS_TEST_DB, 'needs the seeded test database');
  test.setTimeout(90_000);
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    expect((await page.request.post('/api/auth/login', { data: { userId: getSeededParentId(), pin: PIN } })).ok()).toBe(true);
  });

  test('a planned recipe fills the list, and taking it off the plan empties it again', async ({ page }) => {
    const mark = Date.now();
    const items = async (): Promise<Item[]> => {
      const { lists } = await (await page.request.get('/api/shopping-lists?includeItems=true')).json();
      return lists.flatMap((l: { items: Item[] }) => l.items).filter((i: Item) => i.name.includes(String(mark)));
    };
    const recipe = await (await page.request.post('/api/recipes', {
      data: { name: `Tacos ${mark}`, ingredients: [{ text: `500 g chicken ${mark}` }, { text: `2 limes ${mark}` }] },
    })).json();
    const mealIds: string[] = [];
    try {
      // The Shopping page's copy of the lists is loaded before the meal is planned.
      await page.goto('/shopping');
      await expect(page.locator('[data-shopping-calm]')).toBeVisible({ timeout: 60_000 });

      const sunday = new Date(Date.now() + 14 * 86_400_000);
      sunday.setUTCDate(sunday.getUTCDate() - sunday.getUTCDay());
      const weekOf = sunday.toISOString().slice(0, 10);
      for (const dayOfWeek of ['monday', 'tuesday']) {
        const res = await page.request.post('/api/meals', {
          data: { name: recipe.name, recipeId: recipe.id, weekOf, dayOfWeek, mealType: 'dinner' },
        });
        expect(res.status()).toBe(201);
        mealIds.push((await res.json()).id);
      }
      expect((await items()).map((i) => [i.name, i.category, i.notes]).sort()).toEqual([
        [`2 limes ${mark}`, 'produce', `For ${recipe.name} (Mon), ${recipe.name} (Tue)`],
        [`500 g chicken ${mark}`, 'meat', `For ${recipe.name} (Mon), ${recipe.name} (Tue)`],
      ]);
      // Leaving the page and coming back shows them, not the copy from before.
      await page.getByRole('link', { name: 'Meals' }).first().click();
      await page.waitForURL('**/meals');
      await page.getByRole('link', { name: 'Shopping' }).first().click();
      await expect(page.locator('[data-shopping-category="meat"]').getByText(`500 g chicken ${mark}`)).toBeVisible();

      expect((await page.request.delete(`/api/meals/${mealIds[0]}`)).ok()).toBe(true);
      expect(await items()).toHaveLength(2); // Tuesday still needs them
      expect((await page.request.delete(`/api/meals/${mealIds[1]}`)).ok()).toBe(true);
      expect(await items()).toHaveLength(0);
    } finally {
      for (const id of mealIds) await page.request.delete(`/api/meals/${id}`);
      await page.request.delete(`/api/recipes/${recipe.id}`);
    }
  });

  test('a new staple is made from an idea and added with one tap', async ({ page }) => {
    const name = 'Dishwasher detergent';
    try {
      await page.goto('/shopping');
      const staples = page.locator('[data-staples]');
      for (const s of ['Bread', 'Milk', 'Fruit', 'Veggies', 'Rice']) {
        await expect(staples.getByRole('button', { name: new RegExp(`^(Add ${s}|${s} is on the list)$`) })).toBeVisible({ timeout: 60_000 });
      }
      await staples.getByRole('button', { name: 'Edit staples' }).click();
      await page.getByRole('button', { name: `Add ${name} to the staples` }).click();
      await expect(page.getByRole('button', { name: `Remove ${name} from the staples` })).toBeVisible();
      await page.getByRole('button', { name: 'Done' }).click();
      await staples.getByRole('button', { name: `Add ${name}` }).click();
      await expect(staples.getByRole('button', { name: `${name} is on the list` })).toBeDisabled();
      await expect(page.locator('[data-shopping-category="housewares"]').getByText(name)).toBeVisible();
    } finally {
      await page.request.patch('/api/staples', { data: { op: 'remove', name } });
      const { lists } = await (await page.request.get('/api/shopping-lists?includeItems=true')).json();
      for (const i of lists.flatMap((l: { items: Item[] }) => l.items).filter((i: Item) => i.name === name)) {
        await page.request.delete(`/api/shopping-items/${i.id}`);
      }
    }
  });
});
