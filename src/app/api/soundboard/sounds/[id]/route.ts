import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { deleteSound, updateSound } from '@/lib/soundboard/storage';
import { MANAGE_SOUNDS, soundboardErrorResponse } from '@/lib/soundboard/http';

type Params = { params: Promise<{ id: string }> };

/** Rename a sound, or change its emoji, volume or shortcut key. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withAuth(async () => {
    try {
      const { id } = await params;
      const body = (await request.json().catch(() => ({}))) as { name?: unknown; emoji?: unknown; volume?: unknown; key?: unknown };
      return NextResponse.json(await updateSound(id, { name: body.name, emoji: body.emoji, volume: body.volume, key: body.key }));
    } catch (error) {
      return soundboardErrorResponse(error, 'update sound');
    }
  }, MANAGE_SOUNDS);
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  return withAuth(async () => {
    try {
      const { id } = await params;
      await deleteSound(id);
      return NextResponse.json({ success: true });
    } catch (error) {
      return soundboardErrorResponse(error, 'delete sound');
    }
  }, MANAGE_SOUNDS);
}
