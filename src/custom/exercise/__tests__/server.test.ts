import type { Connection } from '../store';

const rows = new Map<string, string | null>();
jest.mock('../store', () => ({
  loadConnections: async (): Promise<Connection[]> =>
    [...rows].map(([userId, key]) => ({ userId, key, name: 'Alex', color: '#3B82F6', avatarUrl: null })),
  loadUnits: async () => 'imperial',
  saveKey: async (id: string, key: string) => { rows.set(id, key); },
  markRefused: async (id: string) => { rows.set(id, null); },
  deleteKey: async (id: string) => { rows.delete(id); },
}));
jest.mock('@/lib/householdTimezone', () => ({ getHouseholdTimezone: async () => 'America/New_York' }));

import { KeyRefusedError } from '../garmin';
import { connect, disconnect, FRESH_MS, loadExercise, PRESSED_MS } from '../server';

const jwt = (mark: string) => `h.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 86_400 })).toString('base64url')}.${mark}`;
const RUN = {
  activityId: 1, activityName: 'Springfield Running', activityType: { typeKey: 'running' }, startTimeLocal: '2027-01-01 07:12:33',
  distance: 5000, duration: 1800, averageHR: 150, calories: 400, startLatitude: 39.8, startLongitude: -89.6, locationName: 'Springfield',
};

let asked: { path: string; query: URLSearchParams; auth: string }[];
let token: () => Response;
let activities: (auth: string, start: number) => Response;
beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-01-02T02:00:00Z'), doNotFake: ['nextTick', 'setImmediate'] });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  rows.clear();
  (globalThis as unknown as { prismExercise: Map<string, unknown> }).prismExercise.clear();
  asked = [];
  token = () => new Response(jwt('one'));
  activities = () => Response.json([RUN]);
  global.fetch = jest.fn(async (input: string, init: RequestInit) => {
    const url = new URL(input);
    const auth = (init.headers as Record<string, string>).Authorization!;
    asked.push({ path: url.pathname, query: url.searchParams, auth });
    return init.method === 'POST' ? token() : activities(auth, Number(url.searchParams.get('start')));
  }) as unknown as typeof fetch;
});
afterEach(() => { jest.useRealTimers(); });
const later = (ms: number) => jest.setSystemTime(Date.now() + ms);
const person = async (pressed = false) => (await loadExercise(pressed)).people[0]!;

it('swaps the key for a token, asks for eight weeks, and passes on no place', async () => {
  await connect('u1', 'the-key');
  expect(asked[0]).toMatchObject({ path: '/personalapitoken-service/personal-api/personal-api-key/token', auth: 'ApiKey the-key' });
  expect(asked[1]!.auth).toBe(`Bearer ${jwt('one')}`);
  // Still New Year's Day at home, though already the 2nd in UTC.
  expect(asked[1]!.query.get('startDate')).toBe('2026-11-06');
  const { workouts, needsKey, problem } = await person();
  expect({ needsKey, problem }).toEqual({ needsKey: false, problem: null });
  expect(workouts).toEqual([{
    id: '1', name: 'Springfield Running', sport: 'running', day: '2027-01-01', time: '07:12',
    seconds: 1800, metres: 5000, averageHeartRate: 150, calories: 400,
  }]);
  expect(JSON.stringify(await loadExercise())).not.toContain('the-key');
});

it('does not save a key Garmin refuses', async () => {
  token = () => new Response('', { status: 401 });
  await expect(connect('u1', 'bad')).rejects.toBeInstanceOf(KeyRefusedError);
  expect(rows.size).toBe(0);
});

it('asks once for several screens, then not again until it is time', async () => {
  rows.set('u1', 'k');
  await Promise.all([loadExercise(), loadExercise(), loadExercise()]);
  expect(asked).toHaveLength(2);
  later(PRESSED_MS + 1);
  await loadExercise();
  expect(asked).toHaveLength(2);
  await loadExercise(true);
  await loadExercise(true);
  expect(asked).toHaveLength(3);
  later(FRESH_MS + 1);
  await loadExercise();
  expect(asked).toHaveLength(4);
});

it('reads on past the first hundred workouts', async () => {
  rows.set('u1', 'k');
  activities = (_, start) => Response.json(Array.from({ length: start ? 20 : 100 }, (_x, i) => ({ ...RUN, activityId: start + i })));
  expect((await person()).workouts).toHaveLength(120);
});

it('gets a new token when Garmin drops the old one early', async () => {
  rows.set('u1', 'k');
  await loadExercise();
  token = () => new Response(jwt('two'));
  activities = (auth) => auth.endsWith('.two') ? Response.json([RUN, { ...RUN, activityId: 2 }]) : new Response('', { status: 401 });
  later(FRESH_MS + 1);
  expect(await person()).toMatchObject({ needsKey: false, problem: null, workouts: [{}, {}] });
});

it('asks for a new key, and stops sending the old one, when it has run out', async () => {
  rows.set('u1', 'k');
  await loadExercise();
  token = () => new Response('', { status: 401 });
  later(25 * 60 * 60_000);
  expect(await person()).toMatchObject({ needsKey: true, workouts: [{ id: '1' }] });
  const before = asked.length;
  later(25 * 60 * 60_000);
  await loadExercise(true);
  expect(asked).toHaveLength(before);
  expect(rows.get('u1')).toBeNull();
  token = () => new Response(jwt('new'));
  await connect('u1', 'k2');
  expect(await person()).toMatchObject({ needsKey: false });
});

it('keeps the last workouts and leaves Garmin alone for an hour when told to slow down', async () => {
  rows.set('u1', 'k');
  await loadExercise();
  activities = () => new Response('', { status: 429 });
  later(FRESH_MS + 1);
  expect(await person()).toMatchObject({ problem: expect.stringContaining('slow down'), workouts: [{ id: '1' }] });
  const before = asked.length;
  later(59 * 60_000);
  await loadExercise(true);
  expect(asked).toHaveLength(before);
  activities = () => Response.json([RUN]);
  later(2 * 60_000);
  expect((await person()).problem).toBeNull();
});

it('forgets a person', async () => {
  await connect('u1', 'k');
  await disconnect('u1');
  expect((await loadExercise()).people).toEqual([]);
});
