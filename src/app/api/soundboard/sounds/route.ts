import { NextRequest, NextResponse } from 'next/server';
import { getDisplayAuth } from '@/lib/auth';
import { withAuth } from '@/lib/api/withAuth';
import { addSound, listSounds } from '@/custom/soundboard/storage';
import { MANAGE_SOUNDS, soundboardErrorResponse } from '@/custom/soundboard/http';
import { MAX_SOUND_BYTES } from '@/custom/soundboard/types';

/** The board, in order. Readable wherever the dashboard is. */
export async function GET() {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  try {
    return NextResponse.json({ sounds: await listSounds() });
  } catch (error) {
    return soundboardErrorResponse(error, 'load sounds');
  }
}

/** Upload a new sound: multipart form with file, name and emoji. */
export async function POST(request: NextRequest) {
  return withAuth(async () => {
    try {
      const form = await request.formData();
      const file = form.get('file');
      if (!(file instanceof Blob)) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      }
      if (file.size > MAX_SOUND_BYTES) {
        return NextResponse.json({ error: 'That file is over 5 MB' }, { status: 413 });
      }
      const sound = await addSound({
        buffer: Buffer.from(await file.arrayBuffer()),
        name: form.get('name'),
        emoji: form.get('emoji'),
      });
      return NextResponse.json(sound, { status: 201 });
    } catch (error) {
      return soundboardErrorResponse(error, 'add sound');
    }
  }, MANAGE_SOUNDS);
}
