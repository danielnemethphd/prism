/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { navCacheInvalidate } from '@/lib/utils/navCache';
import { ExerciseView } from '../ExerciseView';
import type { ExerciseResponse, PersonExercise } from '../types';

jest.mock('@/components/ui/use-toast', () => ({ toast: jest.fn() }));
jest.mock('@/components/layout/PageWrapper', () => ({ PageWrapper: ({ children }: { children: unknown }) => children }));
jest.mock('@/components/providers', () => ({ useAuth: () => ({ requireAuth: async () => ({ id: 'u1', role: 'parent' }) }) }));
jest.mock('@/components/providers/FamilyProvider', () => ({
  useFamily: () => ({ members: [{ id: 'u1', name: 'Alex', role: 'parent' }, { id: 'u2', name: 'Jordan', role: 'parent' }] }),
}));
jest.mock('@/components/providers/TimeFormatProvider', () => ({ useTimeFormat: () => ({ timeFormat: '12h', displayTimezone: 'UTC' }) }));
jest.mock('@/lib/hooks/useLocalDateKey', () => ({ useLocalDateKey: () => '2027-01-01' }));
jest.mock('@/lib/hooks/useWeekStartsOn', () => ({ useWeekStartsOn: () => ({ weekStartsOn: 0 }) }));

const ALEX: PersonExercise = {
  userId: 'u1', name: 'Alex', color: '#3B82F6', avatarUrl: null, updatedAt: '2027-01-01T12:00:00Z', needsKey: false, problem: null,
  workouts: [
    { id: '1', name: 'Morning run', sport: 'running', day: '2027-01-01', time: '07:12', seconds: 1800, metres: 5000, averageHeartRate: 150.4 },
    { id: '2', name: 'Long ride', sport: 'cycling', day: '2026-12-22', time: '15:30', seconds: 7200, metres: 48280 },
  ],
};
let state: ExerciseResponse;
let fetchMock: jest.Mock;
beforeEach(() => {
  navCacheInvalidate(/.*/);
  state = { units: 'imperial', people: [ALEX] };
  fetchMock = jest.fn(async () => ({ ok: true, json: async () => state }));
  global.fetch = fetchMock as unknown as typeof fetch;
});

it("shows this week's workouts, and another week's when its bar is tapped", async () => {
  render(<ExerciseView />);
  const card = within(await screen.findByRole('region', { name: "Alex's workouts" }));
  expect(card.getByText('Morning run')).toBeTruthy();
  expect(card.getByText('Running · 3.11 mi · 30 min · 9:39 /mi · 150 bpm')).toBeTruthy();
  expect(card.getByText('Fri, Jan 1, 7:12 AM')).toBeTruthy();
  expect(card.queryByText('Long ride')).toBeNull();
  fireEvent.click(card.getByRole('button', { name: 'Week of Dec 20: 2 h 00 min' }));
  expect(card.getByText('Long ride')).toBeTruthy();
  expect(card.queryByText('Morning run')).toBeNull();
});

it('connects the picked person with the pasted key', async () => {
  state.people = [];
  render(<ExerciseView />);
  fireEvent.click(await screen.findByRole('button', { name: 'Connect Garmin' }));
  const save = await screen.findByRole('button', { name: 'Save' });
  fireEvent.change(screen.getByLabelText('Key'), { target: { value: 'pasted-key' } });
  expect((save as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('radio', { name: 'Jordan' }));
  fireEvent.click(save);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
  expect(JSON.parse(post![1].body)).toEqual({ userId: 'u2', key: 'pasted-key' });
});

it('keeps the workouts on screen while asking for a new key', async () => {
  state.people = [{ ...ALEX, needsKey: true }];
  render(<ExerciseView />);
  expect(await screen.findByRole('button', { name: 'Add a new key' })).toBeTruthy();
  expect(screen.getByText('Morning run')).toBeTruthy();
});
