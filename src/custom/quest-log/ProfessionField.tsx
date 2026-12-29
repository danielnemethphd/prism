'use client';

import { useEffect, useState } from 'react';
import { useTheme } from '@/components/providers';
import { toast } from '@/components/ui/use-toast';
import { navCacheInvalidate } from '@/lib/utils/navCache';
import { choreProfession, taskProfession, type Training } from './professions';
import { parseState } from './state';
import { QUEST_LOG_THEME_ID } from './theme';
import { TrainingPicker } from './TrainingPicker';

export type { Training };
type Kind = 'task' | 'chore';

/** Save what a task or chore trains, saying so if it did not save. */
export async function saveProfession(kind: Kind, id: string, profession: Training): Promise<void> {
  try {
    const res = await fetch('/api/quest-log', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'profession', ref: `${kind}:${id}`, profession }),
    });
    if (!res.ok) throw new Error(String(res.status));
    // The home screen may be holding the old one.
    navCacheInvalidate(/^\/api\/quest-log/);
  } catch {
    toast({ title: 'The profession did not save. Please try again.', variant: 'destructive' });
  }
}

export type ProfessionPick = {
  kind: Kind;
  shown: boolean;
  /** Picked just now in this form. */
  picked?: Training;
  /** Picked before. */
  stored?: Training;
  pick: (training: Training) => void;
  save: (id: string) => void;
};

/** What a form's task or chore trains. Only with the Quest Log theme on, which is where it shows. */
export function useProfessionPick(kind: Kind, id?: string): ProfessionPick {
  const shown = useTheme().palette.id === QUEST_LOG_THEME_ID;
  const [picked, setPicked] = useState<Training>();
  const [stored, setStored] = useState<Training>();
  useEffect(() => {
    if (!shown || !id) return;
    const gone = new AbortController();
    fetch('/api/quest-log', { signal: gone.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { state?: unknown } | null) => setStored(parseState(data?.state).professions[`${kind}:${id}`]))
      .catch(() => {}); // Then it shows the guess, and saves only a new pick.
    return () => gone.abort();
  }, [shown, kind, id]);
  return { kind, shown, picked, stored, pick: setPicked, save: (savedId) => { if (picked) void saveProfession(kind, savedId, picked); } };
}

/** The "Profession" row in the task and chore forms. */
export function ProfessionField({ pick, title, category }: { pick: ProfessionPick; title: string; category: string }) {
  if (!pick.shown) return null;
  const chosen = pick.picked ?? pick.stored;
  const guess = pick.kind === 'task' ? taskProfession : choreProfession;
  return (
    <div data-profession-field>
      <p className="mb-1 text-sm font-medium">Profession</p>
      <TrainingPicker value={guess({ title, category }, chosen)} onPick={pick.pick} />
      {!chosen && <p className="mt-1 text-xs text-muted-foreground">Worked out from the words above. Tap one to choose it yourself.</p>}
    </div>
  );
}
