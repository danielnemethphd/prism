import type { Chore, Task } from '@/types';
import type { CalendarEvent } from '@/types/calendar';
import { buildQuests, dueText, eventTimer, groupQuests, partyLevel, questLevel, upcomingQuests } from '../quests';
import { EMPTY_STATE } from '../state';

const emma = { id: 'emma', name: 'Emma', color: '#10B981' };
const alex = { id: 'alex', name: 'Alex', color: '#3B82F6' };
const task = (over: Partial<Task>): Task => ({ id: 't', title: 'Task', completed: false, priority: 'medium', ...over });
const chore = (over: Partial<Chore>): Chore => ({
  id: 'c', title: 'Chore', category: 'other', frequency: 'daily', enabled: true, requiresApproval: true, pointValue: 5, createdAt: '', ...over,
});
const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e', title: 'Event', startTime: new Date(), endTime: new Date(), allDay: false, color: '#fff', calendarName: 'Home', calendarId: 'home', ...over,
});

describe('buildQuests', () => {
  it('colours a task by priority until someone picks a difficulty', () => {
    const tasks = [task({ id: 'a', priority: 'high' }), task({ id: 'b', priority: 'low' }), task({ id: 'c' })];
    const byId = (state = EMPTY_STATE) => Object.fromEntries(buildQuests(tasks, [], state).map((q) => [q.id, q.difficulty]));
    expect(byId()).toEqual({ a: 'hard', b: 'easy', c: 'normal' });
    expect(byId({ ...EMPTY_STATE, difficulty: { 'task:b': 'deadly' } }).b).toBe('deadly');
  });

  it('leaves out what is done and marks what is off the home screen', () => {
    const quests = buildQuests([task({ id: 'done', completed: true }), task({ id: 'a' })], [chore({ id: 'x' })], { ...EMPTY_STATE, untracked: ['chore:x'] });
    expect(quests.map((q) => [q.ref, q.tracked])).toEqual(expect.arrayContaining([['task:a', true], ['chore:x', false]]));
    expect(quests).toHaveLength(2);
  });

  it('lists subtasks as objectives, and one without its parent as its own quest', () => {
    const quests = buildQuests([task({ id: 'p' }), task({ id: 's', title: 'Step', parentId: 'p' }), task({ id: 'o', title: 'Orphan', parentId: 'gone' })], [], EMPTY_STATE);
    expect(quests.map((q) => q.id).sort()).toEqual(['o', 'p']);
    expect(quests.find((q) => q.id === 'p')?.objectives).toEqual([{ id: 's', title: 'Step' }]);
  });
});

describe('levels', () => {
  it('numbers a quest from its character, so the same colour is a different level for a child', () => {
    expect(questLevel(10, 'hard')).toBe(13);
    expect(questLevel(30, 'hard')).toBe(33);
    expect(questLevel(1, 'trivial')).toBe(1);
  });

  it('measures shared quests against the party’s average', () => {
    const c = (level: number) => ({ class: 'mage', level, skin: 'tan', hair: 'red', hairStyle: 'long' }) as const;
    expect(partyLevel([c(10), c(30)])).toBe(20);
    expect(partyLevel([])).toBe(1);
  });
});

it('groups quests in family order with shared ones last', () => {
  const quests = buildQuests([task({ id: '1' }), task({ id: '2', assignedTo: alex }), task({ id: '3', assignedTo: emma })], [], EMPTY_STATE);
  expect(groupQuests(quests, [emma, alex]).map((s) => s.assignee?.name ?? 'party')).toEqual(['Emma', 'Alex', 'party']);
});

it('lists a shared quest under each of its people', () => {
  const state = { ...EMPTY_STATE, shares: { 'task:1': [{ people: ['alex', 'emma'], from: '2026-12-01T00:00:00.000Z' }] } };
  const quests = buildQuests([task({ id: '1', assignedTo: alex })], [], state);
  expect(quests[0]?.people).toEqual(['alex', 'emma']);
  expect(groupQuests(quests, [emma, alex]).map((s) => [s.assignee?.name, s.quests.length])).toEqual([['Emma', 1], ['Alex', 1]]);
});

describe('timed quests', () => {
  // 9 pm on the 28th in New York is already the 29th in UTC.
  const now = new Date('2026-12-29T02:00:00Z');
  const at = { now, today: '2026-12-28', timeZone: 'America/New_York' };

  it('lists all-day events on their own date west of UTC', () => {
    const trash = event({ id: 'trash', allDay: true, startTime: new Date('2026-12-29T00:00:00Z'), endTime: new Date('2026-12-30T00:00:00Z') });
    expect(upcomingQuests([trash], EMPTY_STATE, { ...at, days: 1 })).toEqual([]);
    const [quest] = upcomingQuests([trash], EMPTY_STATE, { ...at, days: 2 });
    expect(quest?.day).toBe('2026-12-29');
    expect(eventTimer(quest!, now, at.today).text).toBe('Tomorrow');
  });

  it('drops what is over and keeps what began earlier under today', () => {
    const over = event({ id: 'over', startTime: new Date('2026-12-28T20:00:00Z'), endTime: new Date('2026-12-28T21:00:00Z') });
    const trip = event({ id: 'trip', startTime: new Date('2026-12-26T15:00:00Z'), endTime: new Date('2026-12-29T15:00:00Z') });
    expect(upcomingQuests([over, trip], EMPTY_STATE, { ...at, days: 7 }).map((q) => [q.event.id, q.day])).toEqual([['trip', '2026-12-28']]);
  });

  it('takes a whole repeating series off the home screen at once', () => {
    const lesson = (day: string) => event({ id: `row_${Date.parse(day)}`, startTime: new Date(day), endTime: new Date(Date.parse(day) + 3600_000) });
    const quests = upcomingQuests([lesson('2026-12-30T15:00:00Z'), lesson('2026-12-31T15:00:00Z')], { ...EMPTY_STATE, untracked: ['event:row'] }, { ...at, days: 7 });
    expect(quests.map((q) => q.tracked)).toEqual([false, false]);
  });

  it('counts down to the start, then to the end', () => {
    const quest = (start: string, end: string) => ({ event: event({ startTime: new Date(start), endTime: new Date(end) }), day: '2026-12-28' });
    expect(eventTimer(quest('2026-12-29T02:45:00Z', '2026-12-29T04:00:00Z'), now, at.today)).toEqual({ text: 'Starts in 45m', urgency: 'soon' });
    expect(eventTimer(quest('2026-12-31T05:00:00Z', '2026-12-31T06:00:00Z'), now, at.today).text).toBe('Starts in 2d 3h');
    expect(eventTimer(quest('2026-12-29T01:00:00Z', '2026-12-29T03:30:00Z'), now, at.today)).toEqual({ text: '1h 30m left', urgency: 'now' });
  });
});

it('says when a quest is due', () => {
  expect(dueText(undefined, '2026-12-28')).toBeNull();
  expect(dueText('2026-12-28', '2026-12-28')).toEqual({ text: 'Due today', overdue: false });
  expect(dueText('2026-12-26', '2026-12-28')).toEqual({ text: '2 days overdue', overdue: true });
});
