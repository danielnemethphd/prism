'use client';

import { useRef, useState } from 'react';
import { Users } from 'lucide-react';
import type { PartyCharacter } from './party';
import { Sprite } from './Sprite';

const BUTTON = 'flex min-h-[44px] items-center gap-2 rounded-sm border border-border px-3 text-sm aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground';

/** Whose quest it is: tap people on and off, or Anyone to put it back. */
export function OwnerPicker({ party, people, onPick }: {
  party: PartyCharacter[];
  /** Whose it is now, its owner first. */
  people: string[];
  onPick: (people: string[]) => Promise<void>;
}) {
  // Two quick taps make two people: the second builds on the first, which may
  // still be saving, and is saved after it.
  const [draft, setDraft] = useState<string[] | null>(null);
  const saving = useRef({ count: 0, last: Promise.resolve() });
  const shown = draft ?? people;
  const pick = (next: string[]) => {
    setDraft(next);
    const queue = saving.current;
    queue.count += 1;
    queue.last = queue.last.then(() => onPick(next)).finally(() => {
      queue.count -= 1;
      if (queue.count === 0) setDraft(null);
    });
  };
  return (
    <div role="group" aria-label="Whose quest">
      <h4 className="mb-1 font-bold">Whose quest</h4>
      <div className="flex flex-wrap gap-1">
        <button type="button" aria-pressed={shown.length === 0} onClick={() => { if (shown.length > 0) pick([]); }} className={BUTTON}>
          <Users className="h-5 w-5" aria-hidden />
          Anyone
        </button>
        {party.map((m) => {
          const on = shown.includes(m.id);
          return (
            <button key={m.id} type="button" aria-pressed={on} onClick={() => pick(on ? shown.filter((id) => id !== m.id) : [...shown, m.id])} className={BUTTON}>
              <Sprite character={m.character} face className="h-6 w-7 shrink-0" />
              {m.name}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Pick two or more to share it. They split the skill.</p>
    </div>
  );
}
