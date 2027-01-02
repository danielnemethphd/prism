import type { Workout } from './types';

/**
 * Garmin's Connect Personal API: a person's own data, with a key they make at
 * connect.garmin.com. The key buys a token that lasts a day, and the token
 * reads the data. There is no password, and nothing here can change anything.
 * https://developer.garmin.com/gc-developer-program/personal/personal-api/
 */
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const ACTIVITIES_PATH = '/activitylist-service/activities/search/activities';
const baseUrl = () => process.env.GARMIN_API_URL || 'https://personal.connectapi.garmin.com';

const TIMEOUT_MS = 20_000;
const DAY_MS = 24 * 60 * 60_000;
/** A token this close to its end is replaced first. */
const RENEW_BEFORE_MS = 10 * 60_000;
const PAGE = 100;
const MAX_PAGES = 5;

/** Garmin does not know the key (any more), so only a new one helps. */
export class KeyRefusedError extends Error {
  constructor() {
    super('Garmin did not accept that key. Check that all of it was copied, or make a new one.');
    this.name = 'KeyRefusedError';
  }
}

/** Anything else that went wrong, with words fit to show on the wall. */
export class GarminError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'GarminError';
  }
}

export type Token = { value: string; expiresAt: number };

async function ask(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${baseUrl()}${path}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new GarminError('Could not reach Garmin.');
  }
}

function problemWith(status: number): GarminError {
  if (status === 429) return new GarminError('Garmin asked Prism to slow down. It tries again in an hour.', status);
  if (status === 403) return new GarminError('Garmin would not share the workouts.', status);
  return new GarminError('Garmin had a problem.', status);
}

/** When a token ends, from the token itself, or a day from now when it does not say. */
function endOf(token: string): number {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'));
    if (typeof exp === 'number') return exp * 1000;
  } catch { /* not a token that can be read */ }
  return Date.now() + DAY_MS;
}

export const stillGood = (token: Token | null): token is Token =>
  !!token && token.expiresAt - Date.now() > RENEW_BEFORE_MS;

export async function getToken(key: string): Promise<Token> {
  const res = await ask(TOKEN_PATH, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${key}` } });
  if (res.status === 401) throw new KeyRefusedError();
  if (!res.ok) throw problemWith(res.status);
  // Plain text today; a JSON string would only add quotes.
  const value = (await res.text()).trim().replace(/^"|"$/g, '');
  if (!/^[\w.~+/=-]+$/.test(value)) throw new GarminError('Garmin had a problem.');
  return { value, expiresAt: endOf(value) };
}

/** Every workout since `firstDay`, newest first; null when the token is not accepted. */
export async function getWorkouts(token: string, firstDay: string): Promise<Workout[] | null> {
  const workouts = new Map<string, Workout>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({
      start: String(page * PAGE), limit: String(PAGE), startDate: firstDay, excludeChildren: 'true', sortOrder: 'desc',
    });
    const res = await ask(`${ACTIVITIES_PATH}?${query}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
    if (res.status === 401) return null;
    if (!res.ok) throw problemWith(res.status);
    const text = await res.text().catch(() => { throw new GarminError('Could not reach Garmin.'); });
    let list: unknown;
    try {
      list = text.trim() ? JSON.parse(text) : [];
    } catch {
      list = null;
    }
    if (!Array.isArray(list)) throw new GarminError('Garmin had a problem.');
    for (const item of list) {
      const workout = readWorkout(item);
      if (workout) workouts.set(workout.id, workout);
    }
    if (list.length < PAGE) break;
  }
  return [...workouts.values()].sort((a, b) => `${b.day}${b.time}`.localeCompare(`${a.day}${a.time}`));
}

const positive = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;

/** Keeps the few fields the page shows out of Garmin's 200 or so. */
export function readWorkout(item: unknown): Workout | null {
  if (!item || typeof item !== 'object') return null;
  const a = item as Record<string, unknown>;
  const start = typeof a.startTimeLocal === 'string' ? a.startTimeLocal.match(/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)/) : null;
  if (!start || (typeof a.activityId !== 'number' && typeof a.activityId !== 'string')) return null;
  const sport = (a.activityType as { typeKey?: unknown } | null | undefined)?.typeKey;
  return {
    id: String(a.activityId),
    name: typeof a.activityName === 'string' && a.activityName.trim() ? a.activityName.trim() : 'Workout',
    sport: typeof sport === 'string' ? sport : 'other',
    day: start[1]!,
    time: start[2]!,
    seconds: positive(a.duration) ?? 0,
    metres: positive(a.distance),
    averageHeartRate: positive(a.averageHR),
    calories: positive(a.calories),
  };
}
