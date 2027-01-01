/** One workout, as the page shows it. Where it took place is left out on purpose. */
export type Workout = {
  id: string;
  name: string;
  /** Garmin's own word for the sport, such as `trail_running`. */
  sport: string;
  /** Local day and time where it was recorded: `2027-01-01` and `07:12`. */
  day: string;
  time: string;
  seconds: number;
  /** Missing for a workout without a distance, such as strength training. */
  metres?: number;
  averageHeartRate?: number;
  calories?: number;
};

export type Units = 'imperial' | 'metric';

export type PersonExercise = {
  userId: string;
  name: string;
  color: string;
  avatarUrl: string | null;
  workouts: Workout[];
  /** When Garmin last answered, or null when it has not since Prism started. */
  updatedAt: string | null;
  /** Garmin turned the saved key down: it ran out, or was deleted. */
  needsKey: boolean;
  /** Why the workouts are missing or not up to date, in words fit for the wall. */
  problem: string | null;
};

export type ExerciseResponse = { units: Units; people: PersonExercise[] };

/** The weeks the page draws, this one included. */
export const WEEKS = 8;
