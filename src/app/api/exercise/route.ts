import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth } from '@/lib/api/withAuth';
import { getDisplayAuth } from '@/lib/auth';
import { logActivity } from '@/lib/services/auditLog';
import { EncryptionKeyError } from '@/lib/utils/crypto';
import { logError } from '@/lib/utils/logError';
import { GarminError, KeyRefusedError } from '@/custom/exercise/garmin';
import { connect, disconnect, loadExercise } from '@/custom/exercise/server';
import { personExists } from '@/custom/exercise/store';
import type { ExerciseResponse } from '@/custom/exercise/types';

/** Workouts from Garmin Connect (custom, see src/custom/exercise/README.md). */
const connectSchema = z.object({
  userId: z.string().uuid(),
  // One unbroken run of plain characters, so it is safe in a header.
  key: z.string().trim().min(20).max(4000).regex(/^[\x21-\x7e]+$/),
});

/** Readable wherever the dashboard is. `?fresh=1` is the Refresh button. */
export async function GET(request: NextRequest) {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ units: 'imperial', people: [] } satisfies ExerciseResponse);
  try {
    return NextResponse.json(await loadExercise(request.nextUrl.searchParams.get('fresh') === '1'));
  } catch (error) {
    logError('[exercise] load failed', error);
    return NextResponse.json({ error: 'Could not load the workouts' }, { status: 500 });
  }
}

/** Connects a family member's Garmin account, or gives it a new key. */
export async function POST(request: NextRequest) {
  return withAuth(async (auth) => {
    const parsed = connectSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Pick a person and paste the whole key, without spaces.' }, { status: 400 });
    const { userId, key } = parsed.data;
    try {
      if (!(await personExists(userId))) return NextResponse.json({ error: 'That person is not in the family.' }, { status: 404 });
      await connect(userId, key);
      logActivity({ userId: auth.userId, action: 'update', entityType: 'integration', summary: 'Connected a Garmin account' });
      return NextResponse.json({ ok: true });
    } catch (error) {
      if (error instanceof KeyRefusedError || error instanceof GarminError) {
        return NextResponse.json({ error: error.message }, { status: 422 });
      }
      logError('[exercise] connect failed', error);
      const message = error instanceof EncryptionKeyError ? error.message : 'Something went wrong. Try again.';
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }, { permission: 'canModifySettings', rateLimit: { feature: 'garmin-connect', limit: 10, windowSeconds: 300 } });
}

/** Forgets a family member's key and workouts. */
export async function DELETE(request: NextRequest) {
  return withAuth(async (auth) => {
    const userId = z.string().uuid().safeParse(request.nextUrl.searchParams.get('userId'));
    if (!userId.success) return NextResponse.json({ error: 'Pick a person.' }, { status: 400 });
    try {
      await disconnect(userId.data);
      logActivity({ userId: auth.userId, action: 'delete', entityType: 'integration', summary: 'Disconnected a Garmin account' });
      return NextResponse.json({ ok: true });
    } catch (error) {
      logError('[exercise] disconnect failed', error);
      return NextResponse.json({ error: 'Could not do that. Try again.' }, { status: 500 });
    }
  }, { permission: 'canModifySettings' });
}
