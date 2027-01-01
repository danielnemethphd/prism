import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { logActivity } from '@/lib/services/auditLog';
import { logError } from '@/lib/utils/logError';
import { allowScreen, CAMERA_SCREEN_COOKIE, shutOutAllScreens } from '@/custom/cameras/access';

const FIVE_YEARS = 60 * 60 * 24 * 365 * 5;

/** Lets this screen show the cameras with nobody signed in (custom, see src/custom/cameras/README.md). */
export async function POST(request: NextRequest) {
  return withAuth(async (auth) => {
    try {
      const response = NextResponse.json({ ok: true });
      response.cookies.set(CAMERA_SCREEN_COOKIE, await allowScreen(), {
        httpOnly: true,
        secure: request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https',
        sameSite: 'lax',
        maxAge: FIVE_YEARS,
        path: '/',
      });
      logActivity({ userId: auth.userId, action: 'update', entityType: 'setting', summary: 'Allowed the cameras on a screen' });
      return response;
    } catch (error) {
      logError('[cameras] allowing a screen failed', error);
      return NextResponse.json({ error: 'Could not allow this screen. Try again.' }, { status: 500 });
    }
  }, { permission: 'canModifySettings' });
}

/** Takes the cameras off every screen allowed so far. */
export async function DELETE() {
  return withAuth(async (auth) => {
    try {
      await shutOutAllScreens();
      logActivity({ userId: auth.userId, action: 'update', entityType: 'setting', summary: 'Took the cameras off every screen' });
      return NextResponse.json({ ok: true });
    } catch (error) {
      logError('[cameras] shutting out the screens failed', error);
      return NextResponse.json({ error: 'Could not do that. Try again.' }, { status: 500 });
    }
  }, { permission: 'canModifySettings' });
}
