'use client';

import { cn } from '@/lib/utils';
import type { PartyCharacter } from './party';
import type { Quest } from './quests';
import { capitalize, CLASS_TEXT } from './look';
import { Sprite } from './Sprite';

/** The family standing at the foot of the map. A "!" over someone's head: a quest is due. */
export function PartyRow({ party, quests, today, onPick }: {
  party: PartyCharacter[];
  quests: Quest[];
  today: string;
  onPick: (member: PartyCharacter) => void;
}) {
  return (
    <ul className="flex flex-wrap items-end justify-center gap-x-6 gap-y-2" aria-label="Party">
      {party.map((p) => {
        const due = quests.some((q) => q.tracked && !q.waiting && q.assignedTo?.id === p.id && !!q.dueDate && q.dueDate <= today);
        return (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p)} aria-label={`${p.name}, level ${p.character.level} ${p.character.class}${due ? ', has a quest due' : ''}`} className="flex flex-col items-center">
              <span className={cn('h-7 text-2xl font-black leading-none text-[#ffd21a] [text-shadow:0_0_2px_#000,0_2px_2px_#000]', !due && 'invisible')} aria-hidden>!</span>
              <Sprite character={p.character} className="h-24 w-20 drop-shadow-[0_3px_2px_rgb(0_0_0/0.35)] lg:h-28 lg:w-24" />
              <span className="mt-1 min-w-24 rounded-sm border border-[#8a6d3b] bg-[#1a130d]/90 px-2 py-0.5 text-center leading-tight">
                <span className={cn('block text-base font-bold', CLASS_TEXT[p.character.class])}>{p.name}</span>
                <span className="block text-xs text-[#d8cbb0]">{p.character.level} {capitalize(p.character.class)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
