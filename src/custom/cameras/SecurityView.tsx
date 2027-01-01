'use client';

import { useEffect, useRef } from 'react';
import { Cctv, Lock } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from '@/components/ui/use-toast';
import { CameraPanel } from './CameraPanel';
import { camerasChanged, useCameras } from './useCameras';

/** The Security page: the Nanit and the Ring doorbell, side by side (custom, see README.md). */
export function SecurityView() {
  const { requireAuth, activeUser } = useAuth();
  const { data, loading, error, reload } = useCameras();

  // Signing in or out changes what this screen may see.
  const who = activeUser?.id;
  const lastWho = useRef(who);
  useEffect(() => {
    if (lastWho.current === who) return;
    lastWho.current = who;
    reload();
  }, [who, reload]);

  const allowHere = async () => {
    const user = await requireAuth('Show cameras on this screen', 'A parent signs in first', { parentsOnly: true });
    if (!user) return;
    const res = await fetch('/api/cameras/screen', { method: 'POST' }).catch(() => null);
    if (!res?.ok) {
      const problem = await res?.json().catch(() => null);
      toast({ title: typeof problem?.error === 'string' ? problem.error : 'Could not allow this screen. Try again.', variant: 'destructive' });
    }
    camerasChanged();
  };

  return (
    <PageWrapper>
      <div className="h-page flex flex-col">
        <div className="shrink-0 border-b border-border px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)]">
          <h1 className="flex min-h-11 items-center text-xl font-semibold">Security</h1>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {data.mayWatch ? (
            // Side by side on a wide screen, one above the other on a tall one.
            <div className="grid h-full auto-rows-[minmax(16rem,1fr)] gap-4 landscape:grid-cols-2">
              <CameraPanel camera="nanit" status={data.cameras.nanit} videoService={data.videoService} error={error} reload={reload} />
              <CameraPanel camera="ring" status={data.cameras.ring} videoService={data.videoService} error={error} reload={reload} />
            </div>
          ) : loading ? null : error ? (
            <EmptyState icon={<Cctv />} title="Could not load the cameras" description={error}
              action={<Button size="touch" variant="outline" onClick={reload}>Try again</Button>} />
          ) : (
            <EmptyState icon={<Lock />} title="The cameras are private"
              description="Only signed-in family, and screens a parent allows, can see them."
              action={(
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="touch" onClick={allowHere}>Always show here</Button>
                  <Button size="touch" variant="outline" onClick={() => void requireAuth("Who's watching?")}>Sign in</Button>
                </div>
              )} />
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
