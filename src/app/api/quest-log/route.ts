import { NextRequest, NextResponse } from 'next/server';
import { getDisplayAuth } from '@/lib/auth';
import { withAuth } from '@/lib/api/withAuth';
import { assignQuest, loadQuestLog, saveQuestChange } from '@/custom/quest-log/server';
import { assignSchema, EMPTY_STATE, questChangeSchema } from '@/custom/quest-log/state';
import { logError } from '@/lib/utils/logError';

/**
 * The quest log theme's own choices (custom, see src/custom/quest-log/README.md):
 * which quests are on the home screen, their difficulty, and each person's
 * character. Readable wherever the dashboard is.
 */
export async function GET() {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ state: EMPTY_STATE, party: [], skills: {} });
  try {
    return NextResponse.json(await loadQuestLog());
  } catch (error) {
    logError('[quest-log] load failed', error);
    return NextResponse.json({ error: 'Could not load the quest log' }, { status: 500 });
  }
}

/** One change. A child may edit quests and their own character, not somebody else's. */
export async function PATCH(request: NextRequest) {
  return withAuth(async (auth) => {
    const body: unknown = await request.json().catch(() => null);
    const assignment = assignSchema.safeParse(body);
    if (assignment.success) {
      try {
        const refused = await assignQuest(assignment.data, auth);
        return refused ? NextResponse.json({ error: refused.error }, { status: refused.status }) : NextResponse.json({ ok: true });
      } catch (error) {
        logError('[quest-log] assign failed', error);
        return NextResponse.json({ error: 'Could not change whose quest it is' }, { status: 500 });
      }
    }
    const parsed = questChangeSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid change' }, { status: 400 });
    const change = parsed.data;
    if (change.op === 'character' && auth.role !== 'parent' && change.memberId !== auth.userId) {
      return NextResponse.json({ error: 'Only a parent can change someone else’s character' }, { status: 403 });
    }
    try {
      return NextResponse.json({ state: await saveQuestChange(change) });
    } catch (error) {
      logError('[quest-log] save failed', error);
      return NextResponse.json({ error: 'Could not save the quest log' }, { status: 500 });
    }
  }, { permission: 'canManageTasks', rateLimit: { feature: 'quest-log', limit: 120, windowSeconds: 60 } });
}
