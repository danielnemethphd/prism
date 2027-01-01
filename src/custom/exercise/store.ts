import { eq, like } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { settings, users } from '@/lib/db/schema';
import { decrypt, encrypt } from '@/lib/utils/crypto';
import type { Units } from './types';

/**
 * One `settings` row per person, so no schema change. The key in it is
 * encrypted; the row is not in publicSettings' list, so only a parent can read
 * even that.
 */
const PREFIX = 'custom.exercise.garmin.';
type Row = { secret: string; refused: boolean };

export type Connection = {
  userId: string;
  name: string;
  color: string;
  avatarUrl: string | null;
  /** Null when Garmin refused it, or it can no longer be read (a changed ENCRYPTION_KEY). */
  key: string | null;
};

function readKey(row: Row): string | null {
  if (row.refused) return null;
  try {
    return decrypt(row.secret);
  } catch {
    return null;
  }
}

export async function loadConnections(): Promise<Connection[]> {
  const [rows, people] = await Promise.all([
    db.select().from(settings).where(like(settings.key, `${PREFIX}%`)),
    db.select({ id: users.id, name: users.name, color: users.color, avatarUrl: users.avatarUrl }).from(users),
  ]);
  const byKey = new Map(rows.map((r) => [r.key, r.value as Row]));
  return people
    .filter((p) => byKey.has(PREFIX + p.id))
    .map(({ id, ...person }) => ({ ...person, userId: id, key: readKey(byKey.get(PREFIX + id)!) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function personExists(userId: string): Promise<boolean> {
  return (await db.select({ id: users.id }).from(users).where(eq(users.id, userId))).length > 0;
}

export async function saveKey(userId: string, key: string): Promise<void> {
  const value: Row = { secret: encrypt(key), refused: false };
  await db.insert(settings).values({ key: PREFIX + userId, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/** Remembers that Garmin turned the key down, so Prism stops sending it. */
export async function markRefused(userId: string): Promise<void> {
  const value: Row = { secret: '', refused: true };
  await db.update(settings).set({ value, updatedAt: new Date() }).where(eq(settings.key, PREFIX + userId));
}

export async function deleteKey(userId: string): Promise<void> {
  await db.delete(settings).where(eq(settings.key, PREFIX + userId));
}

/** Miles or kilometres, from Units in Settings > Display. */
export async function loadUnits(): Promise<Units> {
  const [row] = await db.select().from(settings).where(eq(settings.key, 'weather'));
  return (row?.value as { units?: unknown } | undefined)?.units === 'metric' ? 'metric' : 'imperial';
}
