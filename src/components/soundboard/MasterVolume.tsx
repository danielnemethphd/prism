'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { fromPercent, toPercent } from '@/lib/soundboard/volume';

type MasterVolumeProps = {
  value: number;
  onChange: (volume: number) => void;
}

/** The screen's master level for every sound on the board. */
export function MasterVolume({ value, onChange }: MasterVolumeProps) {
  const Icon = value === 0 ? VolumeX : Volume2;
  return (
    <label className="flex min-h-11 items-center gap-2">
      <Icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={toPercent(value)}
        onChange={(e) => onChange(fromPercent(Number(e.target.value)))}
        aria-label="Master volume"
        aria-valuetext={`${toPercent(value)}%`}
        className="h-11 w-28 cursor-pointer accent-primary sm:w-36"
      />
    </label>
  );
}
