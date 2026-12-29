import { Users } from 'lucide-react';
import type { PartyCharacter } from './party';
import { Sprite } from './Sprite';

const BUTTON = 'flex min-h-[44px] items-center gap-2 rounded-sm border border-border px-3 text-sm aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground';

/** Whose quest it is: tap someone to hand it to them, or Anyone to put it back. */
export function OwnerPicker({ party, ownerId, onPick }: {
  party: PartyCharacter[];
  ownerId?: string;
  onPick: (memberId: string | null) => void;
}) {
  return (
    <div role="group" aria-label="Whose quest">
      <h4 className="mb-1 font-bold">Whose quest</h4>
      <div className="flex flex-wrap gap-1">
        <button type="button" aria-pressed={!ownerId} onClick={() => { if (ownerId) onPick(null); }} className={BUTTON}>
          <Users className="h-5 w-5" aria-hidden />
          Anyone
        </button>
        {party.map((m) => (
          <button key={m.id} type="button" aria-pressed={ownerId === m.id} onClick={() => { if (ownerId !== m.id) onPick(m.id); }} className={BUTTON}>
            <Sprite character={m.character} face className="h-6 w-7 shrink-0" />
            {m.name}
          </button>
        ))}
      </div>
    </div>
  );
}
