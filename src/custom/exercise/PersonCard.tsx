'use client';

import { useState } from 'react';
import { Settings2 } from 'lucide-react';
import { useTimeFormat } from '@/components/providers/TimeFormatProvider';
import { UserAvatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import type { PersonExercise, Units, Workout } from './types';
import { WeekBars } from './WeekBars';
import { dayLabel, distance, duration, intoWeeks, pace } from './weeks';

/** `trail_running` as `Trail running`. */
const sportName = (sport: string) => {
  const words = sport.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

function WorkoutRow({ workout, units }: { workout: Workout; units: Units }) {
  const { timeFormat } = useTimeFormat();
  const time = new Date(`${workout.day}T${workout.time}:00Z`).toLocaleTimeString('en-US', {
    timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: timeFormat === '12h',
  });
  const figures = [
    workout.metres ? distance(workout.metres, units) : null,
    duration(workout.seconds),
    pace(workout, units),
    workout.averageHeartRate ? `${Math.round(workout.averageHeartRate)} bpm` : null,
    workout.calories ? `${Math.round(workout.calories)} cal` : null,
  ].filter(Boolean);
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{workout.name}</span>
        <span className="shrink-0 text-sm text-muted-foreground">{dayLabel(workout.day, true)}, {time}</span>
      </div>
      <p className="text-sm text-muted-foreground">{[sportName(workout.sport), ...figures].join(' · ')}</p>
    </li>
  );
}

/** One person: a week's totals, the last eight weeks to pick from, and that week's workouts. */
export function PersonCard({ person, units, today, weekStartsOn, onEdit }: {
  person: PersonExercise;
  units: Units;
  today: string;
  weekStartsOn: 0 | 1;
  onEdit: () => void;
}) {
  const weeks = intoWeeks(person.workouts, today, weekStartsOn);
  // By its first day, so a picked week stays picked as new weeks begin.
  const [picked, setPicked] = useState<string | null>(null);
  const current = weeks[weeks.length - 1]!;
  const week = weeks.find((w) => w.start === picked) ?? current;
  const totals = [
    ['Workouts', String(week.workouts.length)],
    ['Time', duration(week.seconds)],
    ['Distance', distance(week.metres, units)],
  ];

  return (
    <section aria-label={`${person.name}'s workouts`} className="rounded-lg border border-border bg-card p-4 text-card-foreground">
      <div className="flex items-center gap-3">
        <UserAvatar name={person.name} color={person.color} imageUrl={person.avatarUrl ?? undefined} />
        <h2 className="mr-auto text-lg font-semibold">{person.name}</h2>
        <Button variant="ghost" className="h-11 w-11 p-0" aria-label={`${person.name}'s Garmin connection`} onClick={onEdit}>
          <Settings2 className="h-5 w-5" />
        </Button>
      </div>
      {person.needsKey ? (
        <div role="status" className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-muted p-3 text-sm">
          <span className="mr-auto">Garmin no longer accepts the saved key.</span>
          <Button size="touch" onClick={onEdit}>Add a new key</Button>
        </div>
      ) : person.problem ? (
        <p role="status" className="mt-3 rounded-md bg-muted p-3 text-sm">
          {person.problem}{person.updatedAt ? ' These workouts may be out of date.' : ''}
        </p>
      ) : null}
      {person.updatedAt && (
        <>
          <p className="mt-4 text-sm text-muted-foreground">
            {week === current ? 'This week' : `Week of ${dayLabel(week.start)}`}
          </p>
          <dl className="mt-1 grid grid-cols-3 gap-2">
            {totals.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <WeekBars weeks={weeks} picked={week.start} onPick={setPicked} />
          {week.workouts.length > 0 ? (
            <ul className="mt-2 divide-y divide-border">
              {week.workouts.map((w) => <WorkoutRow key={w.id} workout={w} units={units} />)}
            </ul>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {week === current ? 'No workouts yet this week.' : 'No workouts that week.'}
            </p>
          )}
        </>
      )}
    </section>
  );
}
