import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { optionalAuth } from '@/lib/auth';
import { isTrustedDevice } from '@/lib/auth/authWall';
import { db } from '@/lib/db/client';
import { settings } from '@/lib/db/schema';

/**
 * A screen a parent has allowed holds this cookie: a signature over the
 * household's current pass. Throwing the pass away shuts every screen out at
 * once. It opens the cameras only, unlike Prism's own trusted-screen cookie,
 * which also passes the authentication wall (and is accepted here too).
 */
export const CAMERA_SCREEN_COOKIE = 'prism_camera_screen';
const PASS_SETTING = 'custom.cameras.screens';

async function currentPass(): Promise<string | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, PASS_SETTING));
  return typeof row?.value === 'string' ? row.value : null;
}

function sign(pass: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is required to allow a screen');
  return createHmac('sha256', secret).update(`camera-screen:${pass}`).digest('hex');
}

/** The cookie's value for a screen being allowed now. */
export async function allowScreen(): Promise<string> {
  await db.insert(settings).values({ key: PASS_SETTING, value: randomUUID() }).onConflictDoNothing();
  const pass = await currentPass();
  if (!pass) throw new Error('The screen pass was not saved');
  return sign(pass);
}

export async function shutOutAllScreens(): Promise<void> {
  await db.delete(settings).where(eq(settings.key, PASS_SETTING));
}

async function screenAllowed(): Promise<boolean> {
  const given = (await cookies()).get(CAMERA_SCREEN_COOKIE)?.value;
  if (!given) return false;
  const pass = await currentPass();
  if (!pass) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(sign(pass));
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Who may see a camera: a signed-in family member, or a screen a parent has
 * allowed. Stricter than the rest of the dashboard on purpose, which anyone
 * who can reach Prism may read (getDisplayAuth).
 */
export async function mayWatchCameras(): Promise<boolean> {
  const auth = await optionalAuth();
  if (auth && auth.role !== 'guest') return true;
  return await screenAllowed() || await isTrustedDevice();
}
