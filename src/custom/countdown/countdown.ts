/**
 * Countdown logic, free of the database and the DOM so it is easy to test.
 *
 * A calendar event takes part when its title carries the marker `#countdown`
 * (any case). Families add the marker in the calendar app they already use,
 * iCloud included, so the widget needs no settings screen and no new table.
 */
import { calendarDaysBetween, floatingUtcToDateKey, todayKey } from '@/lib/utils/zonedDate';

export const COUNTDOWN_MARKER = '#countdown';

/** How far ahead the widget looks, in days. Calendar sync covers a year ahead. */
export const COUNTDOWN_HORIZON_DAYS = 365;

/** How many countdowns the API returns at most. */
export const MAX_COUNTDOWNS = 5;

const MARKER_RE = /#countdown\b/gi;

export type CountdownItem = {
  /** The event id, or the occurrence id for a repeating event. */
  id: string;
  /** The title without the marker. */
  title: string;
  /** The day it happens, `YYYY-MM-DD` in the household zone. */
  dateKey: string;
  /** Whole days from today: 0 = today, 1 = tomorrow. */
  days: number;
  color: string | null;
};

/** One occurrence of a marked event, as the server read it. */
export type CountdownOccurrence = {
  id: string;
  title: string;
  start: Date;
  allDay: boolean;
  color: string | null;
};

export function hasCountdownMarker(title: string | null | undefined): boolean {
  if (!title) return false;
  MARKER_RE.lastIndex = 0;
  return MARKER_RE.test(title);
}

/** The title as the family should read it: marker gone, spaces tidied. */
export function cleanCountdownTitle(title: string): string {
  const cleaned = title.replace(MARKER_RE, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'Countdown';
}

/** The calendar day an occurrence falls on, in the household zone. */
export function occurrenceDateKey(start: Date, allDay: boolean, timeZone: string): string {
  // All-day events are stored as UTC midnight of their date ("floating").
  return allDay ? floatingUtcToDateKey(start) : todayKey(timeZone, start);
}

/**
 * Today and the days ahead only, soonest first, ties by title, one entry per
 * title (the next one, so a weekly marked event does not fill the list).
 */
export function buildCountdowns(
  occurrences: CountdownOccurrence[],
  timeZone: string,
  now: Date = new Date(),
  max: number = MAX_COUNTDOWNS,
): CountdownItem[] {
  const today = todayKey(timeZone, now);
  const items = occurrences
    .map((o): CountdownItem => {
      const dateKey = occurrenceDateKey(o.start, o.allDay, timeZone);
      return {
        id: o.id,
        title: cleanCountdownTitle(o.title),
        dateKey,
        days: calendarDaysBetween(today, dateKey),
        color: o.color,
      };
    })
    .filter((item) => item.days >= 0 && item.days <= COUNTDOWN_HORIZON_DAYS)
    .sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));

  const seen = new Set<string>();
  const unique: CountdownItem[] = [];
  for (const item of items) {
    const key = item.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= max) break;
  }
  return unique;
}

/** "Today", "Tomorrow", "12 days". */
export function daysLabel(days: number): string {
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `${days} days`;
}
