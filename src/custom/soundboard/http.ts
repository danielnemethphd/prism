import { NextResponse } from 'next/server';
import { logError } from '@/lib/utils/logError';
import { SoundboardError } from './storage';

/** Managing the board (add, rename, reorder, delete) is a parent's job. */
export const MANAGE_SOUNDS = {
  permission: 'canModifySettings',
  rateLimit: { feature: 'soundboard', limit: 30, windowSeconds: 60 },
} as const;

/** Turn a storage error into the matching response; anything else is a 500. */
export function soundboardErrorResponse(error: unknown, action: string): NextResponse {
  if (error instanceof SoundboardError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Error && error.message.startsWith('Invalid id')) {
    return NextResponse.json({ error: 'Sound not found' }, { status: 404 });
  }
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (code === 'EACCES' || code === 'EPERM') {
    // The data folder on the host is not owned by the container's user (uid
    // 1001). Say so, rather than a bare "failed", so the fix is findable.
    logError(`Soundboard: no write access to the data folder (${code}). Run: docker run --rm -v "$PWD/data":/d alpine chown -R 1001:1001 /d`, error);
    return NextResponse.json(
      { error: "Prism can't write to its data folder. See \"Photo or avatar uploads return a 500\" in the install guide." },
      { status: 500 },
    );
  }
  logError(`Soundboard: failed to ${action}:`, error);
  return NextResponse.json({ error: `Failed to ${action}` }, { status: 500 });
}
