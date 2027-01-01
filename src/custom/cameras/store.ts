import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { settings } from '@/lib/db/schema';
import { decrypt, encrypt } from '@/lib/utils/crypto';
import type { CameraId } from './types';

/** A camera on the account. `deviceId` is the camera's own id, where that differs from the feed's. */
export type Feed = { id: string; name: string; deviceId: string };

export type NanitSecret = { accessToken: string; refreshToken: string };
export type RingSecret = { refreshToken: string };
type Secrets = { nanit: NanitSecret; ring: RingSecret };

export type Account<C extends CameraId> = {
  secret: Secrets[C];
  feeds: Feed[];
  chosenId: string | null;
  needsSignIn: boolean;
};

/**
 * One `settings` row per account, so no schema change. The tokens in it are
 * encrypted; a row is not in publicSettings' list, so only a parent can read
 * even that.
 */
const keyOf = (camera: CameraId) => `custom.cameras.${camera}`;

export async function loadAccount<C extends CameraId>(camera: C): Promise<Account<C> | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, keyOf(camera)));
  const value = row?.value as (Omit<Account<C>, 'secret'> & { secret: string }) | undefined;
  if (!value?.secret) return null;
  return { ...value, secret: JSON.parse(decrypt(value.secret)) };
}

export async function saveAccount<C extends CameraId>(camera: C, account: Account<C>): Promise<void> {
  const value = { ...account, secret: encrypt(JSON.stringify(account.secret)) };
  await db.insert(settings).values({ key: keyOf(camera), value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

export async function deleteAccount(camera: CameraId): Promise<void> {
  await db.delete(settings).where(eq(settings.key, keyOf(camera)));
}

export function chosenFeed(account: { feeds: Feed[]; chosenId: string | null }): Feed | null {
  return account.feeds.find((f) => f.id === account.chosenId) ?? account.feeds[0] ?? null;
}
