import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { reorderSounds } from '@/lib/soundboard/storage';
import { MANAGE_SOUNDS, soundboardErrorResponse } from '@/lib/soundboard/http';

/** Put the board in a new order: body { ids: [...] } listing every sound. */
export async function PUT(request: NextRequest) {
  return withAuth(async () => {
    try {
      const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
      return NextResponse.json({ sounds: await reorderSounds(body.ids) });
    } catch (error) {
      return soundboardErrorResponse(error, 'reorder sounds');
    }
  }, MANAGE_SOUNDS);
}
