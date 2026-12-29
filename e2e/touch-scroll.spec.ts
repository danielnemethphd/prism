import { test, expect, type Page } from '@playwright/test';
import { getFirstParent, loginViaAPI, verifySettingsPinViaAPI } from './helpers/auth';

/**
 * CUSTOM: a finger that reaches the browser as mouse input, as Raspberry Pi OS
 * can send it, drags pages up and down (src/custom/touch-scroll).
 * One jump and a press is what such a finger looks like; a real mouse trails
 * moves behind it.
 */
const HAS_TEST_DB = process.env.E2E_HAS_TEST_DB === '1';

async function swipe(page: Page, x: number, y: number, by: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + by, { steps: 12 });
  await page.mouse.up();
}

const helpBox = (page: Page) => page.locator('.h-page > .overflow-auto');
const top = (page: Page) => helpBox(page).evaluate((el) => el.scrollTop);

async function openHelp(page: Page) {
  await page.setViewportSize({ width: 1197, height: 606 });
  await page.goto('/help');
  await expect(page.getByRole('button', { name: /Troubleshooting/ }).last()).toBeAttached({ timeout: 60_000 });
}

test.describe('scrolling with a finger sent as a mouse', () => {
  test.skip(!HAS_TEST_DB, 'needs the seeded test database');
  test.setTimeout(90_000);

  test('a swipe on a button scrolls and does not press it; a tap still does', async ({ page }) => {
    await openHelp(page);
    const back = page.getByRole('button', { name: 'Back to Help' });
    const box = (await helpBox(page).getByRole('button').nth(3).boundingBox())!;
    await swipe(page, box.x + 40, box.y + box.height / 2, -200);
    await expect.poll(() => top(page)).toBeGreaterThan(150);
    await page.waitForTimeout(1500); // the glide ends
    await expect(back).toHaveCount(0);

    // A tap on a topic that is on the screen now.
    const topics = helpBox(page).getByRole('button');
    for (let i = 0; i < await topics.count(); i++) {
      const at = (await topics.nth(i).boundingBox())!;
      if (at.y < 200) continue;
      await page.mouse.click(at.x + 40, at.y + at.height / 2);
      break;
    }
    await expect(back).toBeVisible();
  });

  test('a real mouse does not drag the page', async ({ page }) => {
    await openHelp(page);
    await page.mouse.move(200, 200);
    await page.mouse.move(500, 400, { steps: 12 });
    await page.mouse.down();
    await page.mouse.move(500, 200, { steps: 12 });
    await page.mouse.up();
    expect(await top(page)).toBe(0);
  });

  test('the page scroll bar is wide enough for a finger', async ({ page }) => {
    await openHelp(page);
    const width = await helpBox(page).evaluate((el) => (el as HTMLElement).offsetWidth - el.clientWidth);
    // Headless Chrome hides scroll bars unless told otherwise; the style is what counts.
    const styled = await helpBox(page).evaluate((el) => getComputedStyle(el, '::-webkit-scrollbar').width);
    expect(width === 24 || styled === '24px').toBe(true);
  });

  test('settings scroll by dragging', async ({ page }) => {
    await page.setViewportSize({ width: 1197, height: 606 });
    const parent = await getFirstParent(page);
    await verifySettingsPinViaAPI(page, parent.name);
    await page.goto('/settings?section=display');
    const scroller = page.locator('[data-settings-scroller]');
    await expect(scroller.getByText('Color Scheme').first()).toBeVisible({ timeout: 60_000 });
    await swipe(page, 700, 450, -250);
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);
  });

  test('a swipe on a task column scrolls it, and holding first still picks the column up', async ({ page }) => {
    await page.setViewportSize({ width: 1197, height: 420 });
    const parent = await getFirstParent(page);
    await loginViaAPI(page, parent.name);
    const made: string[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await page.request.post('/api/tasks', { data: { title: `Swipe ${i}`, assignedTo: parent.id } });
      expect(res.ok()).toBe(true);
      made.push((await res.json()).id);
    }
    try {
      await page.goto('/tasks');
      await page.getByRole('button', { name: /^Group/ }).click();
      await page.getByRole('menuitemcheckbox', { name: 'Person' }).click();
      await page.keyboard.press('Escape');
      const column = page.locator('.overscroll-contain').filter({ hasText: 'Swipe 1' }).first();
      await expect(column).toBeVisible({ timeout: 60_000 });
      await page.evaluate(() => {
        const w = window as unknown as { drags: number };
        w.drags = 0;
        document.addEventListener('dragstart', () => { w.drags += 1; });
      });
      const drags = () => page.evaluate(() => (window as unknown as { drags: number }).drags);
      const box = (await column.boundingBox())!;
      const x = box.x + box.width / 2;
      await swipe(page, x, box.y + box.height - 20, -120);
      await expect.poll(() => column.evaluate((el) => el.scrollTop)).toBeGreaterThan(80);
      expect(await drags(), 'the swipe did not pick the column up').toBe(0);

      await page.waitForTimeout(1500);
      await page.mouse.move(box.x + box.width / 2, box.y - 20);
      await page.mouse.down();
      await page.waitForTimeout(700);
      await page.mouse.move(box.x + box.width / 2 + 60, box.y - 20, { steps: 8 });
      await expect.poll(drags).toBe(1);
      await page.mouse.up();
    } finally {
      for (const id of made) await page.request.delete(`/api/tasks/${id}`);
    }
  });

  test('a swipe on a calendar task scrolls the agenda and leaves the task on its day', async ({ page }) => {
    await page.setViewportSize({ width: 1197, height: 500 });
    const parent = await getFirstParent(page);
    await loginViaAPI(page, parent.name);
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const made: string[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await page.request.post('/api/tasks', { data: { title: `Agenda swipe ${i}`, dueDate: today } });
      expect(res.ok()).toBe(true);
      made.push((await res.json()).id);
    }
    try {
      await page.addInitScript(() => {
        localStorage.setItem('prism-calendar-view-type', 'agenda');
        localStorage.setItem('prism-calendar-display-mode', 'cards');
      });
      await page.goto('/calendar');
      const list = page.locator('[data-agenda-list]');
      const row = page.locator('[data-scroll-anchor]:not(:has([data-scroll-anchor]))').filter({ hasText: 'Agenda swipe' });
      await expect(row.first()).toBeVisible({ timeout: 60_000 });
      const at = () => list.evaluate((el) => el.scrollTop);
      const area = (await list.boundingBox())!;
      let from: { x: number; y: number } | null = null;
      for (const r of await row.all()) {
        const b = await r.boundingBox();
        if (b && b.y > area.y + 130 && b.y + b.height < area.y + area.height) from = { x: b.x + 20, y: b.y + b.height / 2 };
      }
      expect(from, 'a task low enough to swipe up from').not.toBeNull();
      const before = await at();
      await swipe(page, from!.x, from!.y, -120);
      await expect.poll(at).toBeGreaterThan(before + 80);
      await page.waitForTimeout(500);
      for (const id of made) {
        const task = await (await page.request.get(`/api/tasks/${id}`)).json();
        expect(String(task.dueDate).slice(0, 10)).toBe(today);
      }
    } finally {
      for (const id of made) await page.request.delete(`/api/tasks/${id}`);
    }
  });
});
