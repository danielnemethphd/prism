'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AddSoundForm } from './AddSoundForm';
import { SoundRow } from './SoundRow';
import type { Sound } from '@/lib/soundboard/types';
import type { SoundChanges } from './useSounds';

type SoundEditorProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sounds: Sound[];
  onAdd: (file: File, name: string, emoji: string) => Promise<void>;
  /** Resolves false when the change was refused, so the row can undo it. */
  onUpdate: (id: string, changes: SoundChanges) => Promise<boolean>;
  onReorder: (ids: string[]) => void;
  onDelete: (sound: Sound) => void;
}

/** The parent-only panel for managing what is on the board. */
export function SoundEditor({ open, onOpenChange, sounds, onAdd, onUpdate, onReorder, onDelete }: SoundEditorProps) {
  const move = (index: number, delta: -1 | 1) => {
    const ids = sounds.map((s) => s.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id!);
    onReorder(ids);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit sounds</DialogTitle>
          <DialogDescription>Add your own sounds, rename them, set how loud each one plays, or change the order “Play all” uses.</DialogDescription>
        </DialogHeader>
        <AddSoundForm onAdd={onAdd} />
        {sounds.length > 0 && (
          <ul className="divide-y divide-border" aria-label="Sounds on the board">
            {sounds.map((sound, i) => (
              <SoundRow
                key={sound.id}
                sound={sound}
                isFirst={i === 0}
                isLast={i === sounds.length - 1}
                onSave={(changes) => onUpdate(sound.id, changes)}
                onMove={(delta) => move(i, delta)}
                onDelete={() => onDelete(sound)}
              />
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
