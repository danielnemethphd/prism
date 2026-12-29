/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

let mockTheme = 'quest-log';
jest.mock('@/components/providers', () => ({
  useTheme: () => ({ palette: { id: mockTheme } }),
  useTimeFormat: () => ({ displayTimezone: 'America/Chicago' }),
}));
jest.mock('@/components/modals/RepeatPicker', () => ({ RepeatPicker: () => null, repeatFromRule: () => ({ kind: 'none' }) }));

import { TaskModal } from '@/app/tasks/TaskModal';
import type { Task } from '@/types';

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
  expect(onSave.mock.calls[0][0].profession).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'None' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Task' }));
  expect(onSave.mock.calls[1][0].profession).toBe('none');
});

it('stays out of the form under any other theme', () => {
  mockTheme = 'prism';
  show({ task });
  expect(screen.queryByText('Profession')).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});
