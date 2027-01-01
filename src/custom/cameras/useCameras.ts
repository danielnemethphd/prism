'use client';

import { useCallback, useEffect } from 'react';
import { useFetch } from '@/lib/hooks/useFetch';
import { NOT_CONNECTED, type CamerasResponse } from './types';

const CHANGED = 'prism:cameras-changed';
const NOTHING: CamerasResponse = { mayWatch: false, videoService: true, cameras: { nanit: NOT_CONNECTED, ring: NOT_CONNECTED } };

/** Tells every camera widget on the page to look again, after a sign-in or a change. */
export function camerasChanged(): void {
  window.dispatchEvent(new Event(CHANGED));
}

export function useCameras(enabled = true) {
  const { data, loading, error, refresh } = useFetch<CamerasResponse>({
    url: '/api/cameras', initialData: NOTHING, refreshInterval: 5 * 60_000, label: 'cameras', enabled,
  });
  const reload = useCallback(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);
  return { data, loading, error, reload };
}
