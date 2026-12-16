'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { playInOrder, playToEnd } from '@/lib/soundboard/playQueue';
import { effectiveVolume } from '@/lib/soundboard/volume';
import { soundUrl } from './useSounds';
import type { Sound } from '@/lib/soundboard/types';

/**
 * Tapping a tile plays that sound on its own player, so quick taps overlap
 * the way a soundboard should. "Play all" runs the board in order on one
 * player and reports which sound is playing so its tile can light up.
 *
 * Each player's volume is the sound's own level times `master`, the screen's
 * master level. Moving the master slider also changes sounds already playing.
 */
export function usePlayer(master: number) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const runRef = useRef<AbortController | null>(null);
  const masterRef = useRef(master);
  const active = useRef(new Map<HTMLAudioElement, Sound>());

  const stop = useCallback(() => {
    runRef.current?.abort();
    runRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    masterRef.current = master;
    for (const [audio, sound] of active.current) audio.volume = effectiveVolume(sound, master);
  }, [master]);

  /** A player for one sound, at its volume, tracked while it plays. */
  const playerFor = useCallback((sound: Sound) => {
    const audio = new Audio(soundUrl(sound.id));
    audio.volume = effectiveVolume(sound, masterRef.current);
    active.current.set(audio, sound);
    const forget = () => active.current.delete(audio);
    audio.addEventListener('ended', forget);
    audio.addEventListener('error', forget);
    audio.addEventListener('pause', forget);
    return audio;
  }, []);

  const playOne = useCallback((sound: Sound) => {
    const audio = playerFor(sound);
    setPlayingId(sound.id);
    audio.addEventListener('ended', () => setPlayingId((cur) => (cur === sound.id ? null : cur)));
    audio.play().catch(() => setPlayingId(null));
  }, [playerFor]);

  const playAll = useCallback(async (sounds: Sound[]) => {
    stop();
    const controller = new AbortController();
    runRef.current = controller;
    setPlayingAll(true);
    await playInOrder(
      sounds,
      (sound, _i, signal) => {
        setPlayingId(sound.id);
        return playToEnd(playerFor(sound), signal);
      },
      controller.signal,
    );
    // A newer run may have started meanwhile; leave its state alone.
    if (runRef.current !== controller && runRef.current !== null) return;
    runRef.current = null;
    setPlayingAll(false);
    setPlayingId(null);
  }, [stop, playerFor]);

  return { playingId, playingAll, playOne, playAll, stop };
}
