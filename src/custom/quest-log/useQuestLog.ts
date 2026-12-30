'use client';

import { createElement, useCallback, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '@/components/providers';
import { toast } from '@/components/ui/use-toast';
import { ToastAction, type ToastActionElement } from '@/components/ui/toast';
import { useFetch } from '@/lib/hooks/useFetch';
import type { Chore } from '@/types';
import { useTasks } from '@/lib/hooks/useTasks';
import type { FinishedQuest } from './markers';
import { buildParty, type PartyMember } from './party';
import { MAX_SKILL, PROFESSION_LABEL, skillUps, type Skills } from './professions';
import { applyChange, EMPTY_STATE, parseState, type QuestChange, type QuestState } from './state';

type QuestLogData = { state: QuestState; party: PartyMember[]; skills: Skills; finished: FinishedQuest[] };
const EMPTY: QuestLogData = { state: EMPTY_STATE, party: [], skills: {}, finished: [] };

/** Often enough that a quest ticked on or off from a phone reaches the wall while you look. */
const REFRESH_MS = 60 * 1000;
/** The most /api/tasks returns at once. */
const TASK_LIMIT = 100;

function transform(json: unknown): QuestLogData {
  const { state, party, skills, finished } = (json ?? {}) as { state?: unknown; party?: unknown; skills?: Skills; finished?: FinishedQuest[] };
  return { state: parseState(state), party: Array.isArray(party) ? (party as PartyMember[]) : [], skills: skills ?? {}, finished: finished ?? [] };
}

const failed = () => toast({ title: 'That did not save. Please try again.', variant: 'destructive' });

/** The quest log's choices and the open tasks, with the ways to change them. */
export function useQuestLog(pinFree: () => Promise<boolean>, chores: Chore[], onChoresChanged?: () => void | Promise<void>) {
  const { requireAuth } = useAuth();
  const { data, setData, refresh, error } = useFetch<QuestLogData>({
    url: '/api/quest-log', initialData: EMPTY, transform, refreshInterval: REFRESH_MS, label: 'quest log',
  });
  const { tasks, toggleTask, refresh: refreshTasks, error: tasksError, loading } = useTasks({ limit: TASK_LIMIT });

  // The Tasks page may have just changed one, and its copy is not this one.
  useEffect(() => { void refreshTasks(); }, [refreshTasks]);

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
        // The skill a quest gave moves with it, which is not somebody learning.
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

  /** Give a task or chore to these people, or to nobody. The server says who may. */
  const assign = useCallback(async (ref: string, memberIds: string[]): Promise<void> => {
    if (!(await requireAuth("Who's handing out this quest?"))) return;
    try {
      const res = await fetch('/api/quest-log', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'assign', ref, memberIds }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
        toast({ title: typeof body?.error === 'string' ? body.error : 'That did not save. Please try again.', variant: 'destructive' });
      }
    } catch {
      failed();
    }
    // Also after a refusal: someone else may have taken it first.
    await Promise.all([refresh(), ref.startsWith('task:') ? refreshTasks() : onChoresChanged?.()]);
  }, [requireAuth, refresh, refreshTasks, onChoresChanged]);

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
        onClick: () => { toggleTask(id, false).then(() => { void refreshTasks(); void refresh(); }, failed); },
      }, 'Undo') as unknown as ToastActionElement,
    });
    // A repeating quest has a new one waiting, and a skill may have gone up.
    void refreshTasks();
    void refresh();
    return true;
  }, [pinFree, requireAuth, toggleTask, refreshTasks, refresh]);

  const party = useMemo(() => buildParty(data.party, data.state), [data]);
  return { state: data.state, skills: data.skills, finished: data.finished, party, tasks, loading, error: error ?? tasksError, change, assign, completeTask };
}
