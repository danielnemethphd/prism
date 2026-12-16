'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { playInOrder, playToEnd } from '@/lib/soundboard/playQueue';
import { soundUrl } from './useSounds';
import type { Sound } from '@/lib/soundboard/types';

/**
 * Tapping a tile plays that sound on its own player, so quick taps overlap
 * the way a soundboard should. "Play all" runs the board in order on one
 * player and reports which sound is playing so its tile can light up.
 */
export function usePlayer() {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const runRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    runRef.current?.abort();
    runRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const playOne = useCallback((sound: Sound) => {
    const audio = new Audio(soundUrl(sound.id));
    setPlayingId(sound.id);
    audio.addEventListener('ended', () => setPlayingId((cur) => (cur === sound.id ? null : cur)));
    audio.play().catch(() => setPlayingId(null));
  }, []);

  const playAll = useCallback(async (sounds: Sound[]) => {
    stop();
    const controller = new AbortController();
    runRef.current = controller;
    setPlayingAll(true);
    await playInOrder(
      sounds,
      (sound, _i, signal) => {
        setPlayingId(sound.id);
        return playToEnd(new Audio(soundUrl(sound.id)), signal);
      },
      controller.signal,
    );
    // A newer run may have started meanwhile; leave its state alone.
    if (runRef.current !== controller && runRef.current !== null) return;
    runRef.current = null;
    setPlayingAll(false);
    setPlayingId(null);
  }, [stop]);

  return { playingId, playingAll, playOne, playAll, stop };
}
