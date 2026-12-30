/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

let mockTheme = 'quest-log';
jest.mock('@/components/providers', () => ({
  useTheme: () => ({ palette: { id: mockTheme } }),
  useTimeFormat: () => ({ displayTimezone: 'America/Chicago' }),
}));
jest.mock('@/components/modals/RepeatPicker', () => ({ RepeatPicker: () => null, repeatFromRule: () => ({ kind: 'none' }) }));

import { TaskModal } from '@/app/tasks/TaskModal';
import type { FamilyMember, Task } from '@/types';

const task: Task = { id: 't1', title: 'Call Grandma', completed: false, priority: 'medium' };
const fetchMock = jest.fn();
const show = (over: Partial<React.ComponentProps<typeof TaskModal>> = {}) => {
  const onSave = jest.fn();
  render(<TaskModal familyMembers={[]} onClose={jest.fn()} onSave={onSave} {...over} />);
  return onSave;
};
const pressed = () => screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent);

beforeEach(() => {
  mockTheme = 'quest-log';
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ state: { professions: { 'task:t1': 'scribing' } } }) });
  global.fetch = fetchMock;
});

it('shows what a task was set to train, and saves a new pick with the form', async () => {
  show({ task });
  await waitFor(() => expect(pressed()).toEqual(['Scribing']));
  fireEvent.click(screen.getByRole('button', { name: 'Trading' }));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ op: 'profession', ref: 'task:t1', profession: 'trading' });
});

it('guesses while a new task is typed, and hands on only a pick', () => {
  const onSave = show();
  fireEvent.change(screen.getByPlaceholderText('Task title...'), { target: { value: 'Fix the sink' } });
  expect(pressed()).toEqual(['Engineering']);
  fireEvent.click(screen.getByRole('button', { name: 'Add Task' }));
  expect(onSave.mock.calls[0][0].quest).toEqual({});
  fireEvent.click(screen.getByRole('button', { name: 'None' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Task' }));
  expect(onSave.mock.calls[1][0].quest).toEqual({ profession: 'none' });
});

it('stays out of the form under any other theme', () => {
  mockTheme = 'prism';
  show({ task });
  expect(screen.queryByText('Profession')).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

describe('sharing', () => {
  const alex = { id: 'alex', name: 'Alex', color: '#00f', role: 'parent' } as FamilyMember;
  const emma = { id: 'emma', name: 'Emma', color: '#0f0', role: 'child' } as FamilyMember;
  const both = { ...task, assignedTo: alex };

  it('is offered once a task has an owner, and goes with the form', () => {
    const onSave = show({ familyMembers: [alex, emma] });
    expect(screen.queryByText('Shared with')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Task title...'), { target: { value: 'Move the couch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Alex' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Shared with' })).getByRole('button', { name: 'Emma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Task' }));
    expect(onSave.mock.calls[0][0].quest).toEqual({ people: ['alex', 'emma'] });
  });

  it('saves the task back to one person, and nothing when nobody touched it', async () => {
    const shares = { 'task:t1': [{ people: ['alex', 'emma'], from: '2026-12-01T00:00:00.000Z' }] };
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ state: { shares } }) });
    show({ task: both, familyMembers: [alex, emma] });
    const group = within(screen.getByRole('group', { name: 'Shared with' }));
    await waitFor(() => expect(group.getByRole('button', { name: 'Emma', pressed: true })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(group.getByRole('button', { name: 'Emma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ op: 'assign', ref: 'task:t1', memberIds: ['alex'] });
  });
});
