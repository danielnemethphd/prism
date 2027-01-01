import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth } from '@/lib/api/withAuth';
import { logActivity } from '@/lib/services/auditLog';
import { EncryptionKeyError } from '@/lib/utils/crypto';
import { logError } from '@/lib/utils/logError';
import { mayWatchCameras } from '@/custom/cameras/access';
import { CameraError, SignInNeededError } from '@/custom/cameras/errors';
import { cameraStatuses, chooseFeed, disconnect, signIn, videoServiceRunning } from '@/custom/cameras/server';
import { CAMERA_IDS, NOT_CONNECTED, type CamerasResponse } from '@/custom/cameras/types';

/** The Nanit and Ring accounts (custom, see src/custom/cameras/README.md). */
const camera = z.enum(CAMERA_IDS);
const signInSchema = z.object({
  camera,
  email: z.string().trim().min(3).max(200),
  password: z.string().min(1).max(200),
  code: z.string().trim().max(20).optional(),
  mfaToken: z.string().max(4000).optional(),
});
const chooseSchema = z.object({ camera, id: z.string().min(1).max(100) });
const NAMES = { nanit: 'Nanit', ring: 'Ring' } as const;

function failed(error: unknown, doing: string): NextResponse {
  if (error instanceof SignInNeededError || error instanceof CameraError) {
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  logError(`[cameras] ${doing} failed`, error);
  const message = error instanceof EncryptionKeyError ? error.message : 'Something went wrong. Try again.';
  return NextResponse.json({ error: message }, { status: 500 });
}

/** Whether this screen may watch, and what is connected. */
export async function GET() {
  try {
    if (!(await mayWatchCameras())) {
      const hidden: CamerasResponse = { mayWatch: false, videoService: true, cameras: { nanit: NOT_CONNECTED, ring: NOT_CONNECTED } };
      return NextResponse.json(hidden);
    }
    const [cameras, videoService] = await Promise.all([cameraStatuses(), videoServiceRunning()]);
    return NextResponse.json({ mayWatch: true, videoService, cameras } satisfies CamerasResponse);
  } catch (error) {
    return failed(error, 'load');
  }
}

/** Signs in to one account. Answers `needsCode` when it has sent a code. */
export async function POST(request: NextRequest) {
  return withAuth(async (auth) => {
    const parsed = signInSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Enter the email and password.' }, { status: 400 });
    const { camera: id, ...input } = parsed.data;
    try {
      const result = await signIn(id, input);
      if ('connected' in result) {
        logActivity({ userId: auth.userId, action: 'update', entityType: 'integration', summary: `Connected the ${NAMES[id]} camera` });
      }
      return NextResponse.json(result);
    } catch (error) {
      return failed(error, 'sign-in');
    }
  }, { permission: 'canModifySettings', rateLimit: { feature: 'camera-sign-in', limit: 10, windowSeconds: 300 } });
}

/** Picks which camera on the account to show. */
export async function PATCH(request: NextRequest) {
  return withAuth(async () => {
    const parsed = chooseSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Pick a camera.' }, { status: 400 });
    try {
      return await chooseFeed(parsed.data.camera, parsed.data.id)
        ? NextResponse.json({ ok: true })
        : NextResponse.json({ error: 'That camera is not on the account.' }, { status: 404 });
    } catch (error) {
      return failed(error, 'choose');
    }
  }, { permission: 'canModifySettings' });
}

/** Forgets the account. */
export async function DELETE(request: NextRequest) {
  return withAuth(async (auth) => {
    const parsed = camera.safeParse(request.nextUrl.searchParams.get('camera'));
    if (!parsed.success) return NextResponse.json({ error: 'Pick a camera.' }, { status: 400 });
    try {
      await disconnect(parsed.data);
      logActivity({ userId: auth.userId, action: 'delete', entityType: 'integration', summary: `Disconnected the ${NAMES[parsed.data]} camera` });
      return NextResponse.json({ ok: true });
    } catch (error) {
      return failed(error, 'disconnect');
    }
  }, { permission: 'canModifySettings' });
}
