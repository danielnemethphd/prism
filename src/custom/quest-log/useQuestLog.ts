'use client';

import { createElement, useCallback, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '@/components/providers';
import { toast } from '@/components/ui/use-toast';
import { ToastAction, type ToastActionElement } from '@/components/ui/toast';
import { useFetch } from '@/lib/hooks/useFetch';
import type { Chore } from '@/types';
import { useTasks } from '@/lib/hooks/useTasks';
import { buildParty, type PartyMember } from './party';
import { MAX_SKILL, PROFESSION_LABEL, skillUps, type Skills } from './professions';
import { applyChange, EMPTY_STATE, parseState, type QuestChange, type QuestState } from './state';

type QuestLogData = { state: QuestState; party: PartyMember[]; skills: Skills };
const EMPTY: QuestLogData = { state: EMPTY_STATE, party: [], skills: {} };

/** Often enough that a quest ticked on or off from a phone reaches the wall while you look. */
const REFRESH_MS = 60 * 1000;
/** The most /api/tasks returns at once. */
const TASK_LIMIT = 100;

function transform(json: unknown): QuestLogData {
  const { state, party, skills } = (json ?? {}) as { state?: unknown; party?: unknown; skills?: Skills };
  return { state: parseState(state), party: Array.isArray(party) ? (party as PartyMember[]) : [], skills: skills ?? {} };
}

const failed = () => toast({ title: 'That did not save. Please try again.', variant: 'destructive' });

/** The quest log's choices and the open tasks, with the ways to change them. */
export function useQuestLog(pinFree: () => Promise<boolean>, chores: Chore[]) {
  const { requireAuth } = useAuth();
  const { data, setData, refresh, error } = useFetch<QuestLogData>({
    url: '/api/quest-log', initialData: EMPTY, transform, refreshInterval: REFRESH_MS, label: 'quest log',
  });
  const { tasks, toggleTask, refresh: refreshTasks, error: tasksError, loading } = useTasks({ limit: TASK_LIMIT });

  // A chore ticked or approved here reloads the chores, so ask what it taught.
  const seenChores = useRef(chores);
  useEffect(() => {
    if (seenChores.current === chores) return;
    seenChores.current = chores;
    void refresh();
  }, [chores, refresh]);

  // Say when a skill goes up, but not for what was there when the page opened.
  const seenSkills = useRef<Skills | null>(null);
  useEffect(() => {
    if (data === EMPTY) return;
    const before = seenSkills.current;
    seenSkills.current = data.skills;
    if (!before || before === data.skills) return;
    for (const { memberId, profession, skill } of skillUps(before, data.skills)) {
      const name = data.party.find((m) => m.id === memberId)?.name;
      if (name) toast({ title: `${name}'s skill in ${PROFESSION_LABEL[profession]} has increased to ${skill}${skill === MAX_SKILL ? ', the highest there is!' : '.'}` });
    }
  }, [data]);

  /** Save one change. It shows at once, and goes back if the server refuses it. */
  const change = useCallback(async (next: QuestChange): Promise<boolean> => {
    if (!(await requireAuth("Who's changing the quest log?"))) return false;
    setData((d) => ({ ...d, state: applyChange(d.state, next) }));
    try {
      const res = await fetch('/api/quest-log', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next),
      });
      if (res.ok) {
        // The skill a chore gave moves with it, which is not somebody learning.
        if (next.op === 'profession') { seenSkills.current = null; void refresh(); }
        return true;
      }
      const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
      toast({ title: typeof body?.error === 'string' ? body.error : 'That did not save. Please try again.', variant: 'destructive' });
    } catch {
      failed();
    }
    void refresh();
    return false;
  }, [requireAuth, setData, refresh]);

  /** Tick a task, asking who it is unless the household turned that off (#835). */
  const completeTask = useCallback(async (id: string): Promise<boolean> => {
    if (!(await pinFree()) && !(await requireAuth("Who's completing this quest?"))) return false;
    try {
      await toggleTask(id, true);
    } catch {
      failed();
      return false;
    }
    toast({
      title: 'Quest complete!',
      action: createElement(ToastAction, {
        altText: 'Undo',
        onClick: () => { toggleTask(id, false).then(refreshTasks, failed); },
      }, 'Undo') as unknown as ToastActionElement,
    });
    // A repeating quest has a new one waiting.
    void refreshTasks();
    return true;
  }, [pinFree, requireAuth, toggleTask, refreshTasks]);

  const party = useMemo(() => buildParty(data.party, data.state), [data]);
  return { state: data.state, skills: data.skills, party, tasks, loading, error: error ?? tasksError, change, completeTask };
}
