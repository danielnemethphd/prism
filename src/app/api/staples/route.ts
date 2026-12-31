import { NextRequest, NextResponse } from 'next/server';
import { getDisplayAuth } from '@/lib/auth';
import { withAuth } from '@/lib/api/withAuth';
import { logError } from '@/lib/utils/logError';
import { loadStaples, saveStapleChange } from '@/custom/shopping/server';
import { DEFAULT_STAPLES, MAX_STAPLES, stapleChangeSchema } from '@/custom/shopping/staples';

/** The staples offered as buttons on the Shopping page (custom, see src/custom/shopping/README.md). */
export async function GET() {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ staples: DEFAULT_STAPLES });
  try {
    return NextResponse.json({ staples: await loadStaples() });
  } catch (error) {
    logError('[staples] load failed', error);
    return NextResponse.json({ error: 'Could not load the staples' }, { status: 500 });
  }
}

/** Adds or removes one staple. */
export async function PATCH(request: NextRequest) {
  return withAuth(async () => {
    const parsed = stapleChangeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Give the staple a name of up to 60 letters' }, { status: 400 });
    try {
      const staples = await saveStapleChange(parsed.data);
      return staples
        ? NextResponse.json({ staples })
        : NextResponse.json({ error: `There is room for ${MAX_STAPLES} staples. Remove one first.` }, { status: 409 });
    } catch (error) {
      logError('[staples] save failed', error);
      return NextResponse.json({ error: 'Could not save the staples' }, { status: 500 });
    }
  }, { permission: 'canManageTasks', rateLimit: { feature: 'staples', limit: 60, windowSeconds: 60 } });
}
