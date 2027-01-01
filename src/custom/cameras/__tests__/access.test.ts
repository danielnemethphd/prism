let role: string | null;
let trusted: boolean;
let pass: string | undefined;
const jar = new Map<string, string>();
jest.mock('next/headers', () => ({ cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n) } : undefined) }) }));
jest.mock('@/lib/auth', () => ({ optionalAuth: async () => (role ? { userId: 'u', role } : null) }));
jest.mock('@/lib/auth/authWall', () => ({ isTrustedDevice: async () => trusted }));
jest.mock('@/lib/db/schema', () => ({ settings: { key: 'key' } }));
jest.mock('@/lib/db/client', () => ({ db: {
  select: () => ({ from: () => ({ where: async () => (pass ? [{ value: pass }] : []) }) }),
  insert: () => ({ values: ({ value }: { value: string }) => ({ onConflictDoNothing: async () => { pass ??= value; } }) }),
  delete: () => ({ where: async () => { pass = undefined; } }),
} }));

import { allowScreen, CAMERA_SCREEN_COOKIE, mayWatchCameras, shutOutAllScreens } from '../access';

beforeEach(() => {
  role = null; trusted = false; pass = undefined;
  jar.clear();
  process.env.SESSION_SECRET = 'test-secret';
});

it('hides the cameras from a browser that is neither signed in nor allowed', async () => {
  expect(await mayWatchCameras()).toBe(false);
  role = 'guest';
  expect(await mayWatchCameras()).toBe(false);
  jar.set(CAMERA_SCREEN_COOKIE, 'made-up');
  expect(await mayWatchCameras()).toBe(false);
});

it('shows them to the family and to trusted screens', async () => {
  role = 'child';
  expect(await mayWatchCameras()).toBe(true);
  role = null; trusted = true;
  expect(await mayWatchCameras()).toBe(true);
});

it('shows them on an allowed screen until a parent takes that back, even once screens are allowed again', async () => {
  const cookie = await allowScreen();
  expect(await allowScreen()).toBe(cookie);
  jar.set(CAMERA_SCREEN_COOKIE, cookie);
  expect(await mayWatchCameras()).toBe(true);
  await shutOutAllScreens();
  expect(await mayWatchCameras()).toBe(false);
  await allowScreen();
  expect(await mayWatchCameras()).toBe(false);
});
