import type { Workout } from '../types';
import { distance, duration, intoWeeks, pace } from '../weeks';

const workout = (day: string, over: Partial<Workout> = {}): Workout =>
  ({ id: day, name: 'Run', sport: 'running', day, time: '07:00', seconds: 1800, metres: 5000, ...over });

it('puts workouts in the week they were on, across a new year', () => {
  // 2027-01-01 is a Friday.
  const list = [workout('2027-01-01'), workout('2026-12-27'), workout('2026-12-26'), workout('2026-11-08'), workout('2026-11-07')];
  const sunday = intoWeeks(list, '2027-01-01', 0);
  expect(sunday).toHaveLength(8);
  expect(sunday.map((w) => w.workouts.length)).toEqual([1, 0, 0, 0, 0, 0, 1, 2]);
  expect(sunday[7]).toMatchObject({ start: '2026-12-27', seconds: 3600, metres: 10000 });
  expect(intoWeeks(list, '2027-01-01', 1)[7]).toMatchObject({ start: '2026-12-28', seconds: 1800 });
});

it('writes distance, time and pace in the household units', () => {
  expect(distance(5000, 'imperial')).toBe('3.11 mi');
  expect(distance(42195, 'metric')).toBe('42.2 km');
  expect(duration(45 * 60)).toBe('45 min');
  expect(duration(3599)).toBe('1 h 00 min');
  expect(pace(workout('2027-01-01'), 'metric')).toBe('6:00 /km');
  expect(pace(workout('2027-01-01', { sport: 'trail_running' }), 'imperial')).toBe('9:39 /mi');
  expect(pace(workout('2027-01-01', { sport: 'road_biking', metres: 30000, seconds: 3600 }), 'metric')).toBe('30.0 km/h');
  expect(pace(workout('2027-01-01', { sport: 'strength_training', metres: undefined }), 'metric')).toBeNull();
});
