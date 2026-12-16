'use client';

import { useCallback, useState } from 'react';
import { useFetchOnMount } from '@/lib/hooks/useFetchOnMount';
import type { Sound } from '@/lib/soundboard/types';

const BASE = '/api/soundboard/sounds';

/** What the edit panel can change on a sound. */
export type SoundChanges = { name?: string; emoji?: string; volume?: number; key?: string | null };

export const soundUrl = (id: string) => `${BASE}/${id}/audio`;

/** A failed request, carrying the server's message for the toast. */
export class SoundRequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'SoundRequestError';
  }
}

async function check<T>(res: Response, fallback: string): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new SoundRequestError((body as { error?: string }).error ?? fallback, res.status);
  return body as T;
}

export function useSounds() {
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await check<{ sounds: Sound[] }>(await fetch(BASE, { signal }), 'Failed to load sounds');
      setSounds(data.sounds);
      setError(null);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFetchOnMount(load);

  const addSound = useCallback(async (file: File, name: string, emoji: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('name', name);
    form.append('emoji', emoji);
    const sound = await check<Sound>(await fetch(BASE, { method: 'POST', body: form }), 'Failed to add sound');
    setSounds((prev) => [...prev, sound]);
    return sound;
  }, []);

  const updateSound = useCallback(async (id: string, changes: SoundChanges) => {
    const sound = await check<Sound>(
      await fetch(`${BASE}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      }),
      'Failed to update sound',
    );
    setSounds((prev) => prev.map((s) => (s.id === id ? sound : s)));
  }, []);

  const deleteSound = useCallback(async (id: string) => {
    await check(await fetch(`${BASE}/${id}`, { method: 'DELETE' }), 'Failed to delete sound');
    setSounds((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const reorder = useCallback(async (ids: string[]) => {
    const data = await check<{ sounds: Sound[] }>(
      await fetch(`${BASE}/order`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      }),
      'Failed to reorder sounds',
    );
    setSounds(data.sounds);
  }, []);

  return { sounds, loading, error, addSound, updateSound, deleteSound, reorder };
}
