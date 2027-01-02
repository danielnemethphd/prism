import { getHouseholdTimezone } from '@/lib/householdTimezone';
import { logError } from '@/lib/utils/logError';
import { addDaysToKey, todayKey } from '@/lib/utils/zonedDate';
import { GarminError, getToken, getWorkouts, KeyRefusedError, stillGood, type Token } from './garmin';
import { deleteKey, loadConnections, loadUnits, markRefused, saveKey } from './store';
import { WEEKS, type ExerciseResponse, type Workout } from './types';

/** However many screens are open, Garmin is asked this often at most. */
export const FRESH_MS = 15 * 60_000;
/** The same, when someone presses Refresh. */
export const PRESSED_MS = 60_000;
const REST_MS = 5 * 60_000;
const LONG_REST_MS = 60 * 60_000;

type Person = {
  token: Token | null;
  workouts: Workout[] | null;
  askedAt: number;
  updatedAt: number | null;
  restUntil: number;
  refused: boolean;
  problem: string | null;
  pending: Promise<void> | null;
};

/**
 * Workouts are kept in memory only, not in the database. On globalThis, since
 * each route gets its own copy of this module.
 */
const shared = globalThis as unknown as { prismExercise?: Map<string, Person> };
const people = (shared.prismExercise ??= new Map<string, Person>());

const newPerson = (): Person => ({
  token: null, workouts: null, askedAt: 0, updatedAt: null, restUntil: 0, refused: false, problem: null, pending: null,
});

async function fetchWorkouts(person: Person, key: string): Promise<void> {
  const firstDay = addDaysToKey(todayKey(await getHouseholdTimezone()), -7 * WEEKS);
  const hadToken = stillGood(person.token);
  if (!stillGood(person.token)) person.token = await getToken(key);
  let workouts = await getWorkouts(person.token!.value, firstDay);
  if (!workouts && hadToken) {
    // A token can stop working before its time. The key says whether that is all.
    person.token = await getToken(key);
    workouts = await getWorkouts(person.token.value, firstDay);
  }
  if (!workouts) {
    person.token = null;
    throw new GarminError('Garmin would not share the workouts.', 403);
  }
  Object.assign(person, { workouts, updatedAt: Date.now(), askedAt: Date.now(), problem: null, restUntil: 0 });
}

/** Brings one person up to date, once, however many screens ask. Never throws. */
function update(userId: string, person: Person, key: string, maxAge: number): Promise<void> {
  if (person.pending) return person.pending;
  const now = Date.now();
  if (person.refused || now < person.restUntil || now - person.askedAt < maxAge) return Promise.resolve();
  person.pending = fetchWorkouts(person, key).catch(async (error: unknown) => {
    if (error instanceof KeyRefusedError) {
      person.refused = true;
      // Unless a new key was saved while this one was being turned down.
      if (people.get(userId) === person) await markRefused(userId);
      return;
    }
    if (!(error instanceof GarminError)) logError('[exercise] update failed', error);
    else if (error.status) console.error('[exercise] Garmin answered %d', error.status);
    person.problem = error instanceof GarminError ? error.message : 'Something went wrong.';
    const long = error instanceof GarminError && (error.status === 429 || error.status === 403);
    person.restUntil = Date.now() + (long ? LONG_REST_MS : REST_MS);
  }).catch((error: unknown) => logError('[exercise] saving failed', error))
    .finally(() => { person.pending = null; });
  return person.pending;
}

export async function loadExercise(pressed = false): Promise<ExerciseResponse> {
  const [connections, units] = await Promise.all([loadConnections(), loadUnits()]);
  return {
    units,
    people: await Promise.all(connections.map(async ({ key, ...who }) => {
      let person = people.get(who.userId);
      if (!person) people.set(who.userId, person = newPerson());
      if (key) await update(who.userId, person, key, pressed ? PRESSED_MS : FRESH_MS);
      return {
        ...who,
        workouts: person.workouts ?? [],
        updatedAt: person.updatedAt ? new Date(person.updatedAt).toISOString() : null,
        needsKey: !key || person.refused,
        problem: person.problem,
      };
    })),
  };
}

/** Tries the key at Garmin first, and saves it only when it works. */
export async function connect(userId: string, key: string): Promise<void> {
  const person = newPerson();
  await fetchWorkouts(person, key);
  await saveKey(userId, key);
  people.set(userId, person);
}

export async function disconnect(userId: string): Promise<void> {
  await deleteKey(userId);
  people.delete(userId);
}
