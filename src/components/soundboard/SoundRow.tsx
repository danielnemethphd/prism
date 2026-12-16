'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Emoji } from '@/components/ui/Emoji';
import { MAX_EMOJI_LENGTH, MAX_NAME_LENGTH, type Sound } from '@/lib/soundboard/types';

type SoundRowProps = {
  sound: Sound;
  isFirst: boolean;
  isLast: boolean;
  onSave: (changes: { name?: string; emoji?: string }) => void;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
}

/** One sound in the edit panel: rename, change emoji, move, delete. */
export function SoundRow({ sound, isFirst, isLast, onSave, onMove, onDelete }: SoundRowProps) {
  const [name, setName] = useState(sound.name);
  const [emoji, setEmoji] = useState(sound.emoji);

  const saveName = () => {
    const next = name.trim();
    if (!next) setName(sound.name);
    else if (next !== sound.name) onSave({ name: next });
  };
  const saveEmoji = () => {
    const next = emoji.trim();
    if (next && next !== sound.emoji) onSave({ emoji: next });
    else setEmoji(sound.emoji);
  };

  return (
    <li className="flex items-center gap-2 py-2">
      {/* Kiosk browsers often lack an emoji font, so show the Twemoji too. */}
      <Emoji e={emoji || sound.emoji} label="" className="h-8 w-8 shrink-0" />
      <Input
        aria-label={`Emoji for ${sound.name}`}
        className="w-14 text-center"
        value={emoji}
        maxLength={MAX_EMOJI_LENGTH}
        onChange={(e) => setEmoji(e.target.value)}
        onBlur={saveEmoji}
      />
      <div className="min-w-0 flex-1">
        <Input
          aria-label={`Name of ${sound.name}`}
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
        />
        {sound.credit && <p className="mt-1 truncate text-xs text-muted-foreground">{sound.credit}</p>}
      </div>
      <Button type="button" variant="ghost" size="icon" disabled={isFirst} onClick={() => onMove(-1)} aria-label={`Move ${sound.name} up`}>
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon" disabled={isLast} onClick={() => onMove(1)} aria-label={`Move ${sound.name} down`}>
        <ArrowDown />
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={onDelete} aria-label={`Delete ${sound.name}`}>
        <Trash2 className="text-destructive" />
      </Button>
    </li>
  );
}
