import { NextResponse } from 'next/server';
import { getDisplayAuth } from '@/lib/auth';
import { loadCountdowns } from '@/custom/countdown/server';
import { logError } from '@/lib/utils/logError';

/**
 * The next calendar events marked `#countdown` (custom, see
 * src/custom/widgets/README.md). Readable wherever the dashboard is.
 */
export async function GET() {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ countdowns: [] });
  try {
    return NextResponse.json({ countdowns: await loadCountdowns() });
  } catch (error) {
    logError('[countdown] load failed', error);
    return NextResponse.json({ error: 'Could not load countdowns' }, { status: 500 });
  }
}
