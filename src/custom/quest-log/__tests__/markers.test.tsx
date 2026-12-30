/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import type { Chore, Task } from '@/types';
import { MapMarkers } from '../MapMarkers';
import { MARKER_SIZE, placeMarkers, questMarkers, type Box } from '../markers';
import { buildQuests } from '../quests';
import { EMPTY_STATE } from '../state';

const now = new Date('2026-12-30T15:00:00Z');
const at = { now, today: '2026-12-30' };
const task = (id: string): Task => ({ id, title: id, completed: false, priority: 'medium' });
const chore = (id: string, over: Partial<Chore> = {}): Chore => ({
  id, title: id, category: 'other', frequency: 'daily', enabled: true, requiresApproval: true, pointValue: 5, createdAt: '', ...over,
});

describe('questMarkers', () => {
  const marks = (chores: Chore[], state = EMPTY_STATE, finished = [{ ref: 'task:old', title: 'old' }]) =>
    Object.fromEntries(questMarkers(buildQuests([task('a')], chores, state), chores, finished, state, at).map((m) => [m.ref, m.done]));

  it('marks what is open and what was finished', () => {
    expect(marks([
      chore('due', { nextDue: '2026-12-30', lastCompleted: '2026-12-29T20:00:00Z' }),
      chore('done', { nextDue: '2026-12-31', lastCompleted: '2026-12-30T09:00:00Z' }),
      chore('ahead', { nextDue: '2027-01-02', lastCompleted: '2026-12-26T09:00:00Z' }),
      chore('waiting', { pendingApproval: { completionId: 'x', completedAt: '', completedBy: { id: 'e', name: 'Emma', color: '#fff' } } }),
    ])).toEqual({ 'task:a': false, 'chore:due': false, 'chore:done': true, 'chore:ahead': false, 'chore:waiting': true, 'task:old': true });
  });

  it('leaves out what is off the home screen, finished or not', () => {
    expect(marks([], { ...EMPTY_STATE, untracked: ['task:a', 'task:old'] })).toEqual({});
  });

  it('gives a task opened again one marker, not two', () => {
    expect(marks([], EMPTY_STATE, [{ ref: 'task:a', title: 'a' }])).toEqual({ 'task:a': false });
  });
});

describe('placeMarkers', () => {
  const refs = Array.from({ length: 20 }, (_, i) => `task:${i}`);
  const boxes = (places: Map<string, { left: number; top: number }>): Box[] =>
    [...places.values()].map(({ left, top }) => ({ left, top, right: left + MARKER_SIZE, bottom: top + MARKER_SIZE }));
  const hit = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  it('keeps them inside, clear of the cards and of each other', () => {
    const card = { left: 0, top: 0, right: 500, bottom: 200 };
    const placed = boxes(placeMarkers(refs, 900, 600, [card]));
    expect(placed).toHaveLength(20);
    placed.forEach((a, i) => {
      expect(a.left >= 0 && a.top >= 0 && a.right <= 900 && a.bottom <= 600).toBe(true);
      expect(hit(a, card)).toBe(false);
      expect(placed.slice(i + 1).some((b) => hit(a, b))).toBe(false);
    });
  });

  it('gives a quest the same place every time, whatever order they come in', () => {
    expect(placeMarkers([...refs].reverse(), 900, 600, [])).toEqual(placeMarkers(refs, 900, 600, []));
  });

  it('leaves some out when there is no room', () => {
    expect(placeMarkers(refs, 120, 120, []).size).toBeLessThan(5);
    expect(placeMarkers(refs, 900, 600, [{ left: 0, top: 0, right: 900, bottom: 600 }]).size).toBe(0);
  });
});

it('shows ! and ?, and hands on the one tapped', () => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 0, bottom: 0, width: 900, height: 600 } as DOMRect);
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  const onPick = jest.fn();
  const markers = [{ ref: 'task:a', title: 'Mow', done: false }, { ref: 'task:b', title: 'Cook', done: true }];
  render(<div><div><MapMarkers markers={markers} onPick={onPick} /></div></div>);
  expect(screen.getByRole('button', { name: 'Mow, to do' }).textContent).toBe('!');
  fireEvent.click(screen.getByRole('button', { name: 'Cook, done' }));
  expect(screen.getByRole('button', { name: 'Cook, done' }).textContent).toBe('?');
  expect(onPick).toHaveBeenCalledWith(markers[1]);
  jest.restoreAllMocks();
});
