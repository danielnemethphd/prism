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
  logError(`Soundboard: failed to ${action}:`, error);
  return NextResponse.json({ error: `Failed to ${action}` }, { status: 500 });
}
