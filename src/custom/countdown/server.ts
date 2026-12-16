import { and, eq, gte, ilike, isNotNull, isNull, lte, or } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { calendarSources, calendarGroups, events, users } from '@/lib/db/schema';
import { visibleEventsCondition } from '@/lib/services/hiddenEvents';
import { getHouseholdTimezone } from '@/lib/householdTimezone';
import { expandSeries, isSeriesRow, occurrenceId } from '@/lib/utils/recurrence';
import {
  buildCountdowns,
  COUNTDOWN_HORIZON_DAYS,
  COUNTDOWN_MARKER,
  type CountdownItem,
  type CountdownOccurrence,
} from './countdown';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The next marked events, read straight from the events table. Read-only, and
 * the same visibility rules as the calendar: hidden events and disabled
 * calendars stay out.
 */
export async function loadCountdowns(now: Date = new Date()): Promise<CountdownItem[]> {
  const timeZone = await getHouseholdTimezone();
  // A day of slack on each side covers zone offsets; buildCountdowns does the
  // exact per-day cut in the household zone.
  const rangeStart = new Date(now.getTime() - DAY_MS);
  const rangeEnd = new Date(now.getTime() + (COUNTDOWN_HORIZON_DAYS + 1) * DAY_MS);

  const rows = await db
    .select({
      id: events.id,
      title: events.title,
      startTime: events.startTime,
      endTime: events.endTime,
      allDay: events.allDay,
      recurrenceRule: events.recurrenceRule,
      seriesKey: events.seriesKey,
      color: events.color,
      userColor: users.color,
      groupColor: calendarGroups.color,
      sourceColor: calendarSources.color,
    })
    .from(events)
    .leftJoin(calendarSources, eq(events.calendarSourceId, calendarSources.id))
    .leftJoin(users, eq(calendarSources.userId, users.id))
    .leftJoin(calendarGroups, eq(calendarSources.groupId, calendarGroups.id))
    .where(and(
      ilike(events.title, `%${COUNTDOWN_MARKER}%`),
      visibleEventsCondition(),
      or(eq(calendarSources.enabled, true), isNull(events.calendarSourceId)),
      or(
        and(gte(events.endTime, rangeStart), lte(events.startTime, rangeEnd)),
        // A repeating series is stored once, at its first occurrence.
        and(isNotNull(events.recurrenceRule), isNull(events.seriesKey), lte(events.startTime, rangeEnd)),
      ),
    ))
    .limit(500);

  const occurrences: CountdownOccurrence[] = rows.flatMap((row) => {
    const color = row.color ?? row.userColor ?? row.groupColor ?? row.sourceColor ?? null;
    if (!isSeriesRow(row)) {
      return [{ id: row.id, title: row.title, start: row.startTime, allDay: row.allDay, color }];
    }
    return expandSeries(row, rangeStart, rangeEnd, timeZone).map(({ start }) => ({
      id: occurrenceId(row.id, start),
      title: row.title,
      start,
      allDay: row.allDay,
      color,
    }));
  });

  return buildCountdowns(occurrences, timeZone, now);
}
