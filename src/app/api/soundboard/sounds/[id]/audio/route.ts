import { NextRequest, NextResponse } from 'next/server';
import { getDisplayAuth } from '@/lib/auth';
import { readSoundFile } from '@/lib/soundboard/storage';
import { soundboardErrorResponse } from '@/lib/soundboard/http';

/**
 * The audio file itself, for the page's <audio> player. It takes Prism's
 * default no-store policy: the files are small and served on the local
 * network. A longer cache would be an entry in src/lib/api/cachePolicy.ts.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  try {
    const { id } = await params;
    const { buffer, mimeType } = await readSoundFile(id);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(buffer.length),
      },
    });
  } catch (error) {
    return soundboardErrorResponse(error, 'load sound');
  }
}
