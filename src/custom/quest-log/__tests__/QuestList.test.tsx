/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { QuestList } from '../QuestList';
import { buildParty } from '../party';
import { buildQuests } from '../quests';
import { EMPTY_STATE } from '../state';

const emma = { id: 'emma', name: 'Emma', role: 'child' as const, color: '#10B981' };
const state = { ...EMPTY_STATE, untracked: ['task:hidden'], difficulty: { 'task:shown': 'deadly' as const } };
const quests = buildQuests([
  { id: 'shown', title: 'Science project', completed: false, priority: 'medium', assignedTo: emma },
  { id: 'hidden', title: 'Make bed', completed: false, priority: 'low', assignedTo: emma },
], [], state);

function show(choosing: boolean, onTrack = jest.fn()) {
  render(<QuestList quests={quests} party={buildParty([emma], state)} sharedLevel={10} today="2026-12-28" choosing={choosing} onOpen={jest.fn()} onTrack={onTrack} />);
  return onTrack;
}

it('shows only the ticked quests on the home screen, coloured and numbered for the child', () => {
  show(false);
  expect(screen.queryByText(/Make bed/)).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
  const title = screen.getByText('[15] Science project');
  expect(title.getAttribute('data-difficulty')).toBe('deadly');
});

it('shows every quest with its tick while choosing', () => {
  const onTrack = show(true);
  const box = screen.getByRole('checkbox', { name: 'Show Make bed on the home screen' });
  expect(box.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(box);
  expect(onTrack).toHaveBeenCalledWith('task:hidden', true);
});
