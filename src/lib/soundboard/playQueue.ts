/**
 * "Play all": play each sound to its end, one after another, with a short
 * pause between them. A sound that fails to load is skipped so one bad file
 * cannot stall the run. Aborting the signal stops the run at once.
 */
export async function playInOrder<T>(
  items: readonly T[],
  play: (item: T, index: number, signal: AbortSignal) => Promise<void>,
  signal: AbortSignal,
  gapMs = 400,
): Promise<'done' | 'stopped'> {
  for (let i = 0; i < items.length; i++) {
    if (signal.aborted) return 'stopped';
    try {
      await play(items[i]!, i, signal);
    } catch {
      // Skip a sound that will not play.
    }
    if (signal.aborted) return 'stopped';
    if (i < items.length - 1 && gapMs > 0) await wait(gapMs, signal);
  }
  return signal.aborted ? 'stopped' : 'done';
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done);
  });
}

/** Play one audio element to its end; resolves early if the signal aborts. */
export function playToEnd(audio: HTMLAudioElement, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      signal.removeEventListener('abort', onAbort);
    };
    const onEnded = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error('Sound failed to play')); };
    const onAbort = () => { cleanup(); audio.pause(); resolve(); };
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    signal.addEventListener('abort', onAbort);
    audio.play().catch((err) => { cleanup(); reject(err); });
  });
}
