import { test, expect, type Page } from '@playwright/test';
import { getFirstChild, getFirstParent, loginViaAPI, logout } from './helpers/auth';

/**
 * The Soundboard page: a parent adds a sound, anyone taps it, "Play all"
 * runs the board and can be stopped. Uses a generated silent WAV, so the
 * spec needs no audio fixtures.
 */

/** A valid PCM WAV of `seconds` of silence. */
function silentWav(seconds: number): Buffer {
  const rate = 8000;
  const samples = Math.round(rate * seconds);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(36 + samples, 4);
  header.write('WAVEfmt ', 8, 'latin1');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write('data', 36, 'latin1');
  header.writeUInt32LE(samples, 40);
  return Buffer.concat([header, Buffer.alloc(samples, 0x80)]);
}

async function addSound(page: Page, name: string, seconds: number) {
  const res = await page.request.post('/api/soundboard/sounds', {
    multipart: {
      file: { name: `${name}.wav`, mimeType: 'audio/wav', buffer: silentWav(seconds) },
      name,
      emoji: '🐶',
    },
  });
  return res;
}

test.describe('Soundboard', () => {
  const created: string[] = [];

  test.afterEach(async ({ page }) => {
    const parent = await getFirstParent(page);
    await loginViaAPI(page, parent.name);
    for (const id of created.splice(0)) await page.request.delete(`/api/soundboard/sounds/${id}`);
  });

  test('a child cannot add sounds', async ({ page }) => {
    const child = await getFirstChild(page);
    await loginViaAPI(page, child.name);
    const res = await addSound(page, 'Sneaky', 0.2);
    expect(res.status()).toBe(403);
  });

  test('a non-audio file is refused', async ({ page }) => {
    const parent = await getFirstParent(page);
    await loginViaAPI(page, parent.name);
    const res = await page.request.post('/api/soundboard/sounds', {
      multipart: { file: { name: 'x.wav', mimeType: 'audio/wav', buffer: Buffer.from('<html>not audio</html>') }, name: 'X' },
    });
    expect(res.status()).toBe(400);
  });

  test('tiles are big touch targets and Play all runs and stops', async ({ page }) => {
    const parent = await getFirstParent(page);
    await loginViaAPI(page, parent.name);
    for (const name of ['Woof', 'Quack']) {
      const res = await addSound(page, name, 1.5);
      expect(res.status()).toBe(201);
      created.push((await res.json()).id);
    }
    await logout(page);

    await page.goto('/soundboard');
    const woof = page.getByRole('button', { name: 'Play Woof' });
    await expect(woof).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play Quack' })).toBeVisible();

    const box = await woof.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(96);
    expect(box!.height).toBeGreaterThanOrEqual(96);

    // The sound file is served to the signed-out wall display.
    const audio = await page.request.get(`/api/soundboard/sounds/${created[0]}/audio`);
    expect(audio.ok()).toBe(true);
    expect(audio.headers()['content-type']).toBe('audio/wav');

    await page.getByRole('button', { name: 'Play all' }).click();
    const stop = page.getByRole('button', { name: 'Stop' });
    await expect(stop).toBeVisible();
    await expect(page.locator('[data-testid="sound-tile"][aria-pressed="true"]')).toHaveCount(1);
    await stop.click();
    await expect(page.getByRole('button', { name: 'Play all' })).toBeVisible();
    await expect(page.locator('[data-testid="sound-tile"][aria-pressed="true"]')).toHaveCount(0);
  });

  test('a shortcut key plays its sound at its own volume times the master volume', async ({ page }) => {
    const parent = await getFirstParent(page);
    await loginViaAPI(page, parent.name);
    const res = await addSound(page, 'Moo', 1);
    expect(res.status()).toBe(201);
    const { id } = await res.json();
    created.push(id);
    const set = await page.request.patch(`/api/soundboard/sounds/${id}`, { data: { volume: 0.5, key: 'M' } });
    expect(set.ok()).toBe(true);
    await logout(page);

    // Record the volume of every sound the page starts.
    await page.addInitScript(() => {
      const w = window as unknown as { __played: number[] };
      w.__played = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        w.__played.push(this.volume);
        return play.call(this);
      };
    });
    await page.goto('/soundboard');
    const tile = page.getByRole('button', { name: 'Play Moo' });
    await expect(tile).toHaveAttribute('aria-keyshortcuts', 'M');

    const master = page.getByRole('slider', { name: 'Master volume' });
    await master.fill('50');
    await page.keyboard.press('m');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __played: number[] }).__played)).toEqual([0.25]);

    // The master level is kept for this screen across a reload.
    await page.reload();
    await expect(page.getByRole('slider', { name: 'Master volume' })).toHaveValue('50');

    // Ctrl+M belongs to the browser, not the board.
    await page.keyboard.press('Control+m');
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window as unknown as { __played: number[] }).__played)).toEqual([]);
  });
});
