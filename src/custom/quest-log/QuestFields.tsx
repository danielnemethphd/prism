'use client';

import { useEffect, useState } from 'react';
import { useTheme } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { navCacheDedupe, navCacheInvalidate } from '@/lib/utils/navCache';
import type { FamilyMember } from '@/types';
import { choreProfession, taskProfession, type Training } from './professions';
import { questPeople } from './shares';
import { EMPTY_STATE, parseState, type QuestState } from './state';
import { QUEST_LOG_THEME_ID } from './theme';
import { TrainingPicker } from './TrainingPicker';

type Kind = 'task' | 'chore';
/** What a form changed about its quest; absent parts were left alone. */
export type QuestPicks = { profession?: Training; people?: string[] };

async function patch(change: object): Promise<void> {
  const res = await fetch('/api/quest-log', {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error);
}

/** Save what a form changed, saying so if it did not save. */
export async function saveQuestPicks(kind: Kind, id: string, { profession, people }: QuestPicks): Promise<void> {
  const ref = `${kind}:${id}`;
  try {
    if (profession) await patch({ op: 'profession', ref, profession });
    if (people) await patch({ op: 'assign', ref, memberIds: people });
  } catch (err) {
    toast({ title: (err instanceof Error && err.message) || 'The profession or sharing did not save. Please try again.', variant: 'destructive' });
  }
  // The home screen may be holding the old ones.
  navCacheInvalidate(/^\/api\/quest-log/);
}

/**
 * The quest log's part of a task or chore form: what it trains and who shares
 * it. Only with the Quest Log theme on, which is where both show.
 */
export function useQuestFields(kind: Kind, id?: string, savedOwnerId?: string) {
  const shown = useTheme().palette.id === QUEST_LOG_THEME_ID;
  const [state, setState] = useState<QuestState>(EMPTY_STATE);
  const [profession, setProfession] = useState<Training>();
  const [helpers, setHelpers] = useState<string[]>();
  useEffect(() => {
    if (!shown || !id) return;
    let gone = false;
    navCacheDedupe('/api/quest-log#form', () => fetch('/api/quest-log').then((res) => (res.ok ? res.json() : null)))
      .then((data) => { if (!gone) setState(parseState((data as { state?: unknown } | null)?.state)); })
      .catch(() => {}); // Then it shows the guess, and saves only a new pick.
    return () => { gone = true; };
  }, [shown, id]);

  const ref = `${kind}:${id}`;
  const savedPeople = questPeople(state, ref, savedOwnerId);
  const sharedWith = helpers ?? savedPeople.slice(1);
  /** What to save, with the owner the form ends on. */
  const picks = (ownerId: string): QuestPicks => {
    const people = ownerId ? [ownerId, ...sharedWith.filter((h) => h !== ownerId)] : [];
    const changed = people.join() !== savedPeople.join() && (people.length > 1 || savedPeople.length > 1);
    return { profession, people: shown && changed ? people : undefined };
  };
  return {
    kind, shown, sharedWith, setHelpers, setProfession, picks,
    training: profession ?? state.professions[ref],
    save: (savedId: string, ownerId: string) => {
      const changes = picks(ownerId);
      if (changes.profession || changes.people) void saveQuestPicks(kind, savedId, changes);
    },
  };
}
export type QuestFields = ReturnType<typeof useQuestFields>;

/** The "Profession" row in the task and chore forms. */
export function ProfessionField({ fields, title, category }: { fields: QuestFields; title: string; category: string }) {
  if (!fields.shown) return null;
  const guess = fields.kind === 'task' ? taskProfession : choreProfession;
  return (
    <div data-profession-field>
      <p className="mb-1 text-sm font-medium">Profession</p>
      <TrainingPicker value={guess({ title, category }, fields.training)} onPick={fields.setProfession} />
      {!fields.training && <p className="mt-1 text-xs text-muted-foreground">Worked out from the words above. Tap one to choose it yourself.</p>}
    </div>
  );
}

/** The "Shared with" row, once the form has an owner for the others to join. */
export function ShareField({ fields, ownerId, members }: { fields: QuestFields; ownerId: string; members: FamilyMember[] }) {
  if (!fields.shown || !ownerId) return null;
  const { sharedWith, setHelpers } = fields;
  return (
    <div role="group" aria-label="Shared with" data-share-field>
      <p className="text-sm font-medium">Shared with</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {members.filter((m) => m.id !== ownerId).map((m) => {
          const on = sharedWith.includes(m.id);
          return (
            <Button key={m.id} type="button" size="sm" variant={on ? 'default' : 'outline'} aria-pressed={on} className="min-h-[44px] gap-1"
              onClick={() => setHelpers(on ? sharedWith.filter((h) => h !== m.id) : [...sharedWith, m.id])}>
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.color }} />
              {m.name}
            </Button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">They split the skill it gives.</p>
    </div>
  );
}
