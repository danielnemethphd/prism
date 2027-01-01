import { addDaysToKey, startOfWeekKey } from '@/lib/utils/zonedDate';
import { WEEKS, type Units, type Workout } from './types';

export type Week = { start: string; workouts: Workout[]; seconds: number; metres: number };

/** The last WEEKS weeks, oldest first, ending with the one `today` is in. */
export function intoWeeks(workouts: Workout[], today: string, weekStartsOn: 0 | 1): Week[] {
  const thisWeek = startOfWeekKey(today, weekStartsOn);
  return Array.from({ length: WEEKS }, (_, i) => {
    const start = addDaysToKey(thisWeek, (i - WEEKS + 1) * 7);
    const end = addDaysToKey(start, 7);
    const its = workouts.filter((w) => w.day >= start && w.day < end);
    return {
      start, workouts: its,
      seconds: its.reduce((sum, w) => sum + w.seconds, 0),
      metres: its.reduce((sum, w) => sum + (w.metres ?? 0), 0),
    };
  });
}

const METRES = { imperial: 1609.344, metric: 1000 } as const;
const UNIT = { imperial: 'mi', metric: 'km' } as const;

export function distance(metres: number, units: Units): string {
  const value = metres / METRES[units];
  return `${value.toFixed(value < 10 ? 2 : 1)} ${UNIT[units]}`;
}

/** `45 min` or `1 h 05 min`. */
export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** How fast: minutes for each mile or km on foot, speed on a bike, nothing otherwise. */
export function pace(workout: Workout, units: Units): string | null {
  if (!workout.metres || !workout.seconds) return null;
  const count = workout.metres / METRES[units];
  if (/running|walking|hiking/.test(workout.sport)) {
    const each = Math.round(workout.seconds / count);
    return `${Math.floor(each / 60)}:${String(each % 60).padStart(2, '0')} /${UNIT[units]}`;
  }
  if (/cycling|biking/.test(workout.sport)) {
    return `${(count / (workout.seconds / 3600)).toFixed(1)} ${units === 'metric' ? 'km/h' : 'mph'}`;
  }
  return null;
}

/** A day key as `Mon, Dec 28`, or `Dec 28` without the weekday. */
export function dayLabel(day: string, withWeekday = false): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC', month: 'short', day: 'numeric', ...(withWeekday ? { weekday: 'short' } : {}),
  });
}
