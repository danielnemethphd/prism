'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Emoji } from '@/components/ui/Emoji';
import { MAX_EMOJI_LENGTH, MAX_NAME_LENGTH, type Sound } from '@/lib/soundboard/types';
import { fromPercent, soundVolume, toPercent } from '@/lib/soundboard/volume';
import type { SoundChanges } from './useSounds';

type SoundRowProps = {
  sound: Sound;
  isFirst: boolean;
  isLast: boolean;
  /** Resolves false when the change was refused. */
  onSave: (changes: SoundChanges) => Promise<boolean>;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
}

/** One sound in the edit panel: rename, change emoji, volume or shortcut key, move, delete. */
export function SoundRow({ sound, isFirst, isLast, onSave, onMove, onDelete }: SoundRowProps) {
  const [name, setName] = useState(sound.name);
  const [emoji, setEmoji] = useState(sound.emoji);
  const [volume, setVolume] = useState(toPercent(soundVolume(sound.volume)));
  const [key, setKey] = useState(sound.key?.toUpperCase() ?? '');

  const saveName = () => {
    const next = name.trim();
    if (!next) setName(sound.name);
    else if (next !== sound.name) void onSave({ name: next });
  };
  const saveEmoji = () => {
    const next = emoji.trim();
    if (next && next !== sound.emoji) void onSave({ emoji: next });
    else setEmoji(sound.emoji);
  };

  // Saved when the slider is let go, not on every step of a drag.
  const saveVolume = () => {
    const saved = toPercent(soundVolume(sound.volume));
    if (volume === saved) return;
    void onSave({ volume: fromPercent(volume) }).then((ok) => { if (!ok) setVolume(saved); });
  };
  const saveKey = () => {
    const next = key.trim().toLowerCase();
    if (next === (sound.key ?? '')) return;
    // A key another sound already has is refused with a toast; show the old one again.
    void onSave({ key: next || null }).then((ok) => { if (!ok) setKey(sound.key?.toUpperCase() ?? ''); });
  };

  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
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
      {/* Second line: how loud it plays, and the key that plays it. */}
      <div className="flex basis-full items-center gap-2 pl-10">
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          onPointerUp={saveVolume}
          onKeyUp={saveVolume}
          onBlur={saveVolume}
          aria-label={`Volume for ${sound.name}`}
          aria-valuetext={`${volume}%`}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
        />
        <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{volume}%</span>
        <Input
          aria-label={`Shortcut key for ${sound.name}`}
          title="A letter or digit that plays this sound from a keyboard"
          placeholder="Key"
          className="w-14 shrink-0 text-center uppercase"
          value={key}
          maxLength={1}
          onChange={(e) => setKey(e.target.value.toUpperCase())}
          onBlur={saveKey}
        />
      </div>
    </li>
  );
}
