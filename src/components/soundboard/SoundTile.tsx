'use client';

import { Emoji } from '@/components/ui/Emoji';
import { cn } from '@/lib/utils';
import type { Sound } from '@/lib/soundboard/types';

type SoundTileProps = {
  sound: Sound;
  playing: boolean;
  onPlay: (sound: Sound) => void;
}

/** One big square on the board: tap to hear it. */
export function SoundTile({ sound, playing, onPlay }: SoundTileProps) {
  return (
    <button
      type="button"
      onClick={() => onPlay(sound)}
      aria-label={`Play ${sound.name}`}
      aria-keyshortcuts={sound.key?.toUpperCase()}
      aria-pressed={playing}
      data-testid="sound-tile"
      className={cn(
        'relative flex aspect-square min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-card p-3',
        'select-none transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        playing ? 'scale-105 border-primary shadow-lg' : 'border-border hover:bg-accent',
      )}
    >
      {sound.key && (
        <kbd className="absolute right-2 top-2 rounded border border-border bg-muted px-1.5 font-mono text-xs text-muted-foreground" aria-hidden>
          {sound.key.toUpperCase()}
        </kbd>
      )}
      <Emoji e={sound.emoji} label="" className="h-14 w-14 sm:h-16 sm:w-16" />
      <span className="line-clamp-2 text-center text-base font-semibold leading-tight">{sound.name}</span>
    </button>
  );
}
