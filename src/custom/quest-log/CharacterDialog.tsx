'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { PartyCharacter } from './party';
import { CLASSES, HAIR_STYLES, HAIRS, MAX_LEVEL, MIN_LEVEL, SKINS, type Character } from './state';
import { capitalize } from './look';
import type { Skills } from './professions';
import { ProfessionBars } from './ProfessionBars';
import { Sprite } from './Sprite';

/** A row of choices, each drawn as the character would look with it. */
function Choices<T extends string>({ label, options, value, preview, onPick }: {
  label: string;
  options: readonly T[];
  value: T;
  preview: (option: T) => Character;
  onPick: (option: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <h4 className="mb-1 font-bold">{label}</h4>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onPick(option)}
            className="flex min-h-[44px] min-w-[52px] flex-col items-center rounded-sm border border-border p-1 text-xs aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          >
            <Sprite character={preview(option)} face className="h-9 w-10" />
            {capitalize(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Someone's character sheet: their professions, and behind a button their class, level and looks. */
export function CharacterDialog({ member, skills, onClose, onSave }: {
  member: PartyCharacter;
  skills: Skills[string];
  onClose: () => void;
  onSave: (character: Character) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(member.character);
  const set = (part: Partial<Character>) => setDraft((d) => ({ ...d, ...part }));
  const step = (by: number) => set({ level: Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, draft.level + by)) });
  if (!editing) {
    return (
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="max-w-2xl" data-character-dialog>
          <DialogTitle>{member.name}</DialogTitle>
          <DialogDescription>Level {member.character.level} {capitalize(member.character.class)}. Finished quests raise professions.</DialogDescription>
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <Sprite character={member.character} className="h-36 w-32 shrink-0" />
            <div className="w-full flex-1"><ProfessionBars skills={skills} /></div>
          </div>
          <Button variant="outline" size="lg" className="min-h-[52px] w-full" onClick={() => setEditing(true)}>Change class and looks</Button>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl" data-character-dialog>
        <DialogTitle>{member.name}</DialogTitle>
        <DialogDescription>Quests are numbered from this character&apos;s level.</DialogDescription>
        <div className="flex items-center gap-6">
          <Sprite character={draft} className="h-36 w-32 shrink-0" />
          <div className="flex items-center gap-3" role="group" aria-label="Level">
            <Button variant="outline" size="icon" className="h-[48px] w-[48px]" onClick={() => step(-1)} disabled={draft.level <= MIN_LEVEL} aria-label="Lower level"><Minus aria-hidden /></Button>
            <span className="min-w-24 text-center text-xl font-bold" aria-live="polite">Level {draft.level}</span>
            <Button variant="outline" size="icon" className="h-[48px] w-[48px]" onClick={() => step(1)} disabled={draft.level >= MAX_LEVEL} aria-label="Raise level"><Plus aria-hidden /></Button>
          </div>
        </div>
        <Choices label="Class" options={CLASSES} value={draft.class} preview={(c) => ({ ...draft, class: c })} onPick={(c) => set({ class: c })} />
        <Choices label="Skin" options={SKINS} value={draft.skin} preview={(skin) => ({ ...draft, skin })} onPick={(skin) => set({ skin })} />
        <Choices label="Hair" options={HAIR_STYLES} value={draft.hairStyle} preview={(hairStyle) => ({ ...draft, hairStyle })} onPick={(hairStyle) => set({ hairStyle })} />
        <Choices label="Hair color" options={HAIRS} value={draft.hair} preview={(hair) => ({ ...draft, hair })} onPick={(hair) => set({ hair })} />
        <Button size="lg" className="min-h-[52px] w-full" onClick={() => onSave(draft)}>Save character</Button>
      </DialogContent>
    </Dialog>
  );
}
