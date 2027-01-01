'use client';

import { useEffect } from 'react';

const EVERY_MS = 15_000;
const LAST_ACTIVITY_KEY = 'prism-last-activity';

/**
 * Holds the screensaver off while a camera plays. Its countdown restarts on any
 * mouse movement (useIdleDetection), so this makes one. That also counts as
 * someone being at the screen, which would keep a parent signed in all night,
 * so the time of the last real touch is put back.
 */
export function useKeepScreenOn(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const nudge = () => {
      try {
        const last = localStorage.getItem(LAST_ACTIVITY_KEY);
        window.dispatchEvent(new Event('mousemove'));
        if (last !== null) localStorage.setItem(LAST_ACTIVITY_KEY, last);
      } catch { /* storage off: the screensaver may come on */ }
    };
    const timer = setInterval(nudge, EVERY_MS);
    return () => clearInterval(timer);
  }, [on]);
}
