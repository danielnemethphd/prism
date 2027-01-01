'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Baby, BellRing, Maximize, Play, Settings2, Square, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { WidgetContainer } from '@/components/widgets/WidgetContainer';
import { CameraSetupDialog } from './CameraSetupDialog';
import { LiveVideo } from './LiveVideo';
import { useKeepScreenOn } from './keepScreenOn';
import type { CameraId, CameraStatus } from './types';
import { camerasChanged } from './useCameras';

/** A doorbell may run on a battery, and every second of video uses it. */
export const RING_LIMIT_MS = 5 * 60_000;

const KINDS = {
  nanit: { title: 'Nanit', icon: Baby, limitMs: null },
  ring: { title: 'Ring doorbell', icon: BellRing, limitMs: RING_LIMIT_MS },
} as const;

/**
 * A live camera (custom, see README.md beside this file). It plays only after a
 * tap, and holds the screensaver off while it does.
 */
export function CameraPanel({ camera, status, videoService, error, reload }: {
  camera: CameraId;
  status: CameraStatus;
  /** Whether the container that fetches the video is up. */
  videoService: boolean;
  error: string | null;
  reload: () => void;
}) {
  const { title, icon: Icon, limitMs } = KINDS[camera];
  const { requireAuth } = useAuth();
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [timedOut, setTimedOut] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const ready = status.connected && !status.needsSignIn;
  const live = playing && ready;
  useKeepScreenOn(live);

  const stop = useCallback(() => {
    setPlaying(false);
    setMuted(true);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);

  useEffect(() => {
    if (!live || !limitMs) return;
    const timer = setTimeout(() => { stop(); setTimedOut(true); }, limitMs);
    return () => clearTimeout(timer);
  }, [live, limitMs, stop]);

  const setUp = async () => {
    const user = await requireAuth(`Set up ${title}`, 'A parent signs in first', { parentsOnly: true });
    if (!user) return;
    if (user.role === 'parent') setSettingUp(true);
    else toast({ title: 'Only a parent can set up cameras.' });
  };

  const fullScreen = () => {
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (frameRef.current?.requestFullscreen) void frameRef.current.requestFullscreen().catch(() => undefined);
    else video?.webkitEnterFullscreen?.(); // iPhone: only the video itself can
  };

  return (
    <WidgetContainer
      title={title}
      size="small" // one row of the page; the default takes two
      widgetType={`camera-${camera}`}
      icon={<Icon className="h-4 w-4" />}
      error={live ? null : error}
      actions={ready && (
        <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`${title} settings`} onClick={setUp}>
          <Settings2 className="h-4 w-4" />
        </Button>
      )}
    >
      {live ? (
        <div ref={frameRef} className="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-black">
          <LiveVideo key={status.chosenId} camera={camera} muted={muted} videoRef={videoRef} onTrouble={reload} />
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 p-2">
            <VideoButton label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => setMuted(!muted)}>
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </VideoButton>
            <VideoButton label="Full screen" onClick={fullScreen}><Maximize className="h-5 w-5" /></VideoButton>
            <VideoButton label="Stop" onClick={stop}><Square className="h-5 w-5" /></VideoButton>
          </div>
        </div>
      ) : !videoService ? (
        <Notice icon={<Icon className="h-8 w-8" />} text="The video service is not running. Update Prism on the Pi to start it.">
          <Button className="h-11" variant="outline" onClick={reload}>Check again</Button>
        </Notice>
      ) : !ready ? (
        <Notice icon={<Icon className="h-8 w-8" />} text={status.needsSignIn ? `${title} signed Prism out.` : 'Sign in once to see the camera here.'}>
          <Button className="h-11" onClick={setUp}>{status.needsSignIn ? 'Sign in again' : 'Set up'}</Button>
        </Notice>
      ) : (
        <button type="button" aria-label={`Watch ${title} live`}
          className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg bg-black text-white"
          onClick={() => { setTimedOut(false); setPlaying(true); }}>
          <Play className="h-12 w-12" aria-hidden />
          <span className="text-sm">{timedOut ? 'Stopped after 5 minutes. Tap to keep watching.' : 'Tap to watch live'}</span>
        </button>
      )}
      {settingUp && (
        <CameraSetupDialog camera={camera} status={status} onChanged={camerasChanged} onClose={() => setSettingUp(false)} />
      )}
    </WidgetContainer>
  );
}

function VideoButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white">
      {children}
    </button>
  );
}

function Notice({ icon, text, children }: { icon: ReactNode; text: string; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-auto text-center">
      <span className="text-muted-foreground" aria-hidden>{icon}</span>
      <p className="text-sm text-muted-foreground">{text}</p>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
