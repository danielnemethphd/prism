'use client';

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { Loader2, WifiOff } from 'lucide-react';
import type { CameraId } from './types';

/** A camera can take this long to send its first picture. */
export const FIRST_PICTURE_MS = 35_000;
/** After that, a picture that stands still this long is not live any more. */
export const FROZEN_MS = 8_000;
/** Further behind than this, skip ahead: a live view that lags is a wrong one. */
const MAX_LAG_S = 4;
const RETRY_MS = [1_000, 3_000, 5_000, 10_000, 20_000];

/** Safari, and every browser on an iPhone, plays live video only as a playlist. */
export function needsPlaylist(userAgent: string): boolean {
  return /Safari\//.test(userAgent) && !/Chrom(e|ium)\//.test(userAgent);
}

/**
 * The live picture. It never leaves a frozen one on show as if it were live:
 * when the picture stops it is covered, and the camera is asked again, for as
 * long as the view is open.
 */
export function LiveVideo({ camera, muted, videoRef, onTrouble }: {
  camera: CameraId;
  muted: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  /** The picture stopped or never came; the account may need a new sign-in. */
  onTrouble: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'connecting' | 'live' | 'lost'>('connecting');
  const failures = useRef(0);
  const trouble = useEffectEvent(onTrouble);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const file = needsPlaylist(navigator.userAgent) ? 'stream.m3u8' : 'stream.mp4';
    let retry: ReturnType<typeof setTimeout> | undefined;
    let seenAt = 0;
    let movedAt = Date.now();
    let playing = false;

    const fail = () => {
      if (retry) return;
      setPhase('lost');
      trouble();
      const wait = RETRY_MS[Math.min(failures.current, RETRY_MS.length - 1)];
      failures.current += 1;
      retry = setTimeout(() => setAttempt((n) => n + 1), wait);
    };
    const check = () => {
      if (retry) return;
      const now = Date.now();
      // A browser slows a hidden tab down; that is not the camera's doing.
      if (document.hidden) { movedAt = now; return; }
      if (video.currentTime !== seenAt) {
        seenAt = video.currentTime;
        movedAt = now;
        if (!playing) {
          playing = true;
          failures.current = 0;
          setPhase('live');
        }
        const { buffered } = video;
        const newest = buffered.length ? buffered.end(buffered.length - 1) : 0;
        if (newest - video.currentTime > MAX_LAG_S) video.currentTime = newest - 0.5;
      } else if (now - movedAt > (playing ? FROZEN_MS : FIRST_PICTURE_MS)) {
        fail();
      } else if (video.paused) {
        video.play().catch(() => undefined);
      }
    };

    video.src = `/api/cameras/${camera}/${file}?try=${Date.now()}`;
    video.addEventListener('error', fail);
    video.addEventListener('ended', fail);
    video.play().catch(() => undefined);
    const timer = setInterval(check, 1_000);
    return () => {
      clearInterval(timer);
      clearTimeout(retry);
      video.removeEventListener('error', fail);
      video.removeEventListener('ended', fail);
      // Without this the browser keeps the connection, and the camera, going.
      video.removeAttribute('src');
      video.load();
    };
  }, [attempt, camera, videoRef]);

  return (
    <>
      {/* A live camera has no captions to offer. */}
      <video ref={videoRef} muted={muted} playsInline className="h-full w-full object-contain" data-phase={phase} aria-label="Live video" />
      {phase !== 'live' && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black p-3 text-center text-sm text-white">
          {phase === 'connecting'
            ? <><Loader2 className="h-8 w-8 animate-spin" aria-hidden />Connecting to the camera</>
            : <><WifiOff className="h-8 w-8" aria-hidden />No live picture. Trying again.</>}
        </div>
      )}
    </>
  );
}
