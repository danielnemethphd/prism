'use client';

import { useState } from 'react';
import { Dumbbell, Plus, RefreshCw } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { useAuth } from '@/components/providers';
import { useTimeFormat } from '@/components/providers/TimeFormatProvider';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from '@/components/ui/use-toast';
import { useFetch } from '@/lib/hooks/useFetch';
import { useLocalDateKey } from '@/lib/hooks/useLocalDateKey';
import { useWeekStartsOn } from '@/lib/hooks/useWeekStartsOn';
import { GarminDialog } from './GarminDialog';
import { PersonCard } from './PersonCard';
import type { ExerciseResponse } from './types';

const NOTHING: ExerciseResponse = { units: 'imperial', people: [] };

/** The Exercise page: each person's workouts from Garmin Connect (custom, see README.md). */
export function ExerciseView() {
  const { requireAuth } = useAuth();
  const { displayTimezone } = useTimeFormat();
  const today = useLocalDateKey(displayTimezone);
  const { weekStartsOn } = useWeekStartsOn();
  const { data, loading, error, refresh } = useFetch<ExerciseResponse>({
    url: '/api/exercise', initialData: NOTHING, refreshInterval: 15 * 60_000, label: 'workouts',
  });
  const [refreshing, setRefreshing] = useState(false);
  /** Whose connection is open; '' is a new one. */
  const [editing, setEditing] = useState<string | null>(null);

  const open = async (userId: string) => {
    const user = await requireAuth('Connect Garmin', 'A parent signs in first', { parentsOnly: true });
    if (!user) return;
    if (user.role === 'parent') setEditing(userId);
    else toast({ title: 'Ask a parent to connect Garmin', variant: 'destructive' });
  };

  const askGarmin = async () => {
    setRefreshing(true);
    await fetch('/api/exercise?fresh=1').catch(() => null);
    await refresh();
    setRefreshing(false);
  };

  return (
    <PageWrapper>
      <div className="h-page flex flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)]">
          <h1 className="mr-auto flex min-h-11 items-center text-xl font-semibold">Exercise</h1>
          {data.people.length > 0 && (
            <>
              <Button size="touch" variant="outline" aria-label="Refresh" disabled={refreshing} onClick={askGarmin}>
                <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin sm:mr-2' : 'h-4 w-4 sm:mr-2'} /><span className="hidden sm:inline">Refresh</span>
              </Button>
              <Button size="touch" variant="outline" aria-label="Add person" onClick={() => void open('')}>
                <Plus className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Add person</span>
              </Button>
            </>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {data.people.length > 0 ? (
            <div className="mx-auto grid max-w-6xl items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(26rem,1fr))]">
              {data.people.map((person) => (
                <PersonCard key={person.userId} person={person} units={data.units} today={today}
                  weekStartsOn={weekStartsOn} onEdit={() => void open(person.userId)} />
              ))}
            </div>
          ) : loading ? null : error ? (
            <EmptyState icon={<Dumbbell />} title="Could not load the workouts"
              action={<Button size="touch" variant="outline" onClick={() => void refresh()}>Try again</Button>} />
          ) : (
            <EmptyState icon={<Dumbbell />} title="No workouts here yet"
              description="Connect a Garmin account to see its runs, rides and other workouts."
              action={<Button size="touch" onClick={() => void open('')}>Connect Garmin</Button>} />
          )}
        </div>
      </div>
      {editing !== null && (
        <GarminDialog userId={editing} connected={data.people} onChanged={() => void refresh()} onClose={() => setEditing(null)} />
      )}
    </PageWrapper>
  );
}
