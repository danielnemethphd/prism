/** Turning Prism's tasks, chores and events into quests. No React, no I/O. */
import { format } from 'date-fns';
import type { Chore, Task } from '@/types';
import type { CalendarEvent } from '@/types/calendar';
import { parseEventId } from '@/lib/utils/occurrenceId';
import { eventStartDisplayDate, isCalendarEventPast } from '@/lib/utils/timeFormat';
import { addDaysToKey, calendarDaysBetween } from '@/lib/utils/zonedDate';
import { choreProfession, skillGain, taskProfession, taskSkillGain, type Training } from './professions';
import { questPeople } from './shares';
import { MAX_LEVEL, MIN_LEVEL, type Character, type Difficulty, type QuestState } from './state';

/** How far a quest's level sits from its character's: what makes it that colour. */
const LEVEL_GAP: Record<Difficulty, number> = { trivial: -10, easy: -4, normal: 0, hard: 3, deadly: 5 };

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  trivial: 'Trivial', easy: 'Easy', normal: 'Normal', hard: 'Hard', deadly: 'Very hard',
};

export type Assignee = { id: string; name: string; color: string };

export type Quest = {
  /** `task:<id>` or `chore:<id>`. */
  ref: string;
  kind: 'task' | 'chore';
  id: string;
  title: string;
  description?: string;
  /** YYYY-MM-DD. */
  dueDate?: string;
  dueTime?: string;
  assignedTo?: Assignee;
  /** Everyone whose quest it is, by id, its owner first. */
  people: string[];
  difficulty: Difficulty;
  /** The difficulty was picked by hand rather than worked out. */
  picked: boolean;
  /** A chore ticked and waiting for a parent. */
  waiting: boolean;
  points: number;
  /** What it trains; absent for one that cannot, a reminder or a subtask. */
  trains?: Training;
  /** How much skill finishing it gives. */
  skill: number;
  tracked: boolean;
  /** Open subtasks, shown as the quest's objectives. */
  objectives: Array<{ id: string; title: string }>;
};

export type TimedQuest = { ref: string; event: CalendarEvent; /** YYYY-MM-DD it is listed under. */ day: string; tracked: boolean };

/** Before anyone picks one: from the task's priority. */
export function taskDifficulty(priority: Task['priority'] | undefined): Difficulty {
  if (priority === 'high') return 'hard';
  if (priority === 'low') return 'easy';
  return 'normal';
}

/** Before anyone picks one: from the chore's points. */
export function choreDifficulty(points: number): Difficulty {
  if (points <= 0) return 'normal';
  if (points <= 3) return 'easy';
  if (points < 10) return 'normal';
  return 'hard';
}

export function questLevel(characterLevel: number, difficulty: Difficulty): number {
  return Math.min(MAX_LEVEL + 3, Math.max(MIN_LEVEL, characterLevel + LEVEL_GAP[difficulty]));
}

/** The level a quest nobody holds is measured against: the party's average. */
export function partyLevel(characters: Character[]): number {
  if (characters.length === 0) return MIN_LEVEL;
  return Math.round(characters.reduce((sum, c) => sum + c.level, 0) / characters.length);
}

export function eventRef(event: CalendarEvent): string {
  return `event:${parseEventId(event.id).rowId}`;
}

export function buildQuests(tasks: Task[], chores: Chore[], state: QuestState): Quest[] {
  const untracked = new Set(state.untracked);
  const open = tasks.filter((t) => !t.completed);
  const openIds = new Set(open.map((t) => t.id));
  // A subtask is part of its parent's quest. One whose parent is not here stands alone.
  const isObjective = (t: Task) => !!t.parentId && openIds.has(t.parentId);
  const fromTasks = open.filter((t) => !isObjective(t)).map((t): Quest => {
    const ref = `task:${t.id}`;
    return {
      ref, kind: 'task', id: t.id, title: t.title, description: t.description,
      dueDate: t.dueDate, dueTime: t.dueTime, assignedTo: t.assignedTo, people: questPeople(state, ref, t.assignedTo?.id),
      difficulty: state.difficulty[ref] ?? taskDifficulty(t.priority),
      picked: ref in state.difficulty, waiting: false, points: 0, tracked: !untracked.has(ref),
      trains: t.parentId ? undefined : taskProfession(t, state.professions[ref]), skill: taskSkillGain(t.priority),
      objectives: open.filter((o) => o.parentId === t.id).map((o) => ({ id: o.id, title: o.title })),
    };
  });
  const fromChores = chores.filter((c) => c.enabled).map((c): Quest => {
    const ref = `chore:${c.id}`;
    return {
      ref, kind: 'chore', id: c.id, title: c.title, description: c.description,
      dueDate: c.nextDue, dueTime: c.nextDueTime ?? undefined, assignedTo: c.assignedTo, people: questPeople(state, ref, c.assignedTo?.id),
      difficulty: state.difficulty[ref] ?? choreDifficulty(c.pointValue),
      picked: ref in state.difficulty, waiting: !!c.pendingApproval, points: c.pointValue, tracked: !untracked.has(ref),
      trains: c.kind === 'reminder' ? undefined : choreProfession(c, state.professions[ref]), skill: skillGain(c.pointValue),
      objectives: [],
    };
  });
  return [...fromTasks, ...fromChores].sort(byDue);
}

function byDue(a: Quest, b: Quest): number {
  const key = (q: Quest) => `${q.dueDate ?? '9999-99-99'} ${q.dueTime ?? '99:99'}`;
  return key(a).localeCompare(key(b)) || a.title.localeCompare(b.title);
}

export type QuestSection = { key: string; assignee: Assignee | null; quests: Quest[] };

/** One section for each person with a quest, in family order, then nobody's. One done together is in each of theirs. */
export function groupQuests(quests: Quest[], members: Assignee[]): QuestSection[] {
  const sections = new Map<string, QuestSection>();
  for (const quest of quests) {
    const others = members.filter((m) => m.id !== quest.assignedTo?.id && quest.people.includes(m.id));
    for (const assignee of [quest.assignedTo ?? null, ...others]) {
      const key = assignee?.id ?? '';
      const section = sections.get(key) ?? { key, assignee, quests: [] };
      section.quests.push(quest);
      sections.set(key, section);
    }
  }
  const place = (s: QuestSection) => {
    if (!s.assignee) return Number.MAX_SAFE_INTEGER;
    const i = members.findIndex((m) => m.id === s.key);
    return i < 0 ? members.length : i;
  };
  return [...sections.values()].sort((a, b) => place(a) - place(b));
}

/** The calendar date an event starts on in `timeZone`, all-day events by their own date. */
export function eventDayKey(event: Pick<CalendarEvent, 'startTime' | 'allDay'>, timeZone?: string): string {
  return format(eventStartDisplayDate(event.startTime, event.allDay, timeZone), 'yyyy-MM-dd');
}

/** Events not over yet and starting within `days` days of `today`, soonest first. */
export function upcomingQuests(
  events: CalendarEvent[],
  state: QuestState,
  { now, today, days, timeZone }: { now: Date; today: string; days: number; timeZone?: string },
): TimedQuest[] {
  const untracked = new Set(state.untracked);
  const lastDay = addDaysToKey(today, days - 1);
  return events
    .filter((e) => !isCalendarEventPast(e.startTime, e.endTime, e.allDay, now, timeZone))
    .map((event) => {
      const started = eventDayKey(event, timeZone);
      // A trip that began last week belongs under today, not under last week.
      return { ref: eventRef(event), event, day: started < today ? today : started, tracked: !untracked.has(eventRef(event)) };
    })
    .filter((q) => q.day <= lastDay)
    .sort((a, b) => a.day.localeCompare(b.day)
      || Number(b.event.allDay) - Number(a.event.allDay)
      || a.event.startTime.getTime() - b.event.startTime.getTime());
}

const MINUTE = 60_000;

function span(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 && hours < 10 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  const d = Math.floor(hours / 24);
  return hours % 24 ? `${d}d ${hours % 24}h` : `${d}d`;
}

export type Timer = { text: string; urgency: 'now' | 'soon' | 'later' };

/** The timer on a timed quest: how long until it starts, or how long is left. */
export function eventTimer({ event, day }: Pick<TimedQuest, 'event' | 'day'>, now: Date, today: string): Timer {
  if (event.allDay) {
    const days = calendarDaysBetween(today, day);
    if (days <= 0) return { text: 'All day', urgency: 'now' };
    return { text: days === 1 ? 'Tomorrow' : `In ${days} days`, urgency: 'later' };
  }
  const start = event.startTime.getTime() - now.getTime();
  if (start <= 0) return { text: `${span(event.endTime.getTime() - now.getTime())} left`, urgency: 'now' };
  return { text: `Starts in ${span(start)}`, urgency: start <= 60 * MINUTE ? 'soon' : 'later' };
}

/** "Due today", "2 days overdue"; empty for a quest with no date. */
export function dueText(dueDate: string | undefined, today: string): { text: string; overdue: boolean } | null {
  if (!dueDate) return null;
  const days = calendarDaysBetween(today, dueDate.slice(0, 10));
  if (days < 0) return { text: days === -1 ? '1 day overdue' : `${-days} days overdue`, overdue: true };
  if (days === 0) return { text: 'Due today', overdue: false };
  if (days === 1) return { text: 'Due tomorrow', overdue: false };
  return { text: `Due in ${days} days`, overdue: false };
}
