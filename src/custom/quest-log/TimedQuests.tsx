'use client';

import { Hourglass } from 'lucide-react';
import { useTimeFormat } from '@/components/providers';
import { formatDisplayTime } from '@/lib/utils/timeFormat';
import { dateOnlyToFloatingUtc } from '@/lib/utils/zonedDate';
import { cn } from '@/lib/utils';
import type { CalendarEvent } from '@/types/calendar';
import type { PartyCharacter } from './party';
import { eventTimer, type TimedQuest } from './quests';
import { Sprite } from './Sprite';
import { TrackBox } from './QuestList';

function dayLabel(day: string, today: string): string {
  const date = dateOnlyToFloatingUtc(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
  return day === today ? `Today, ${date}` : date;
}

function TimedQuestCard({ quest, owner, today, now, choosing, onOpen, onTrack }: {
  quest: TimedQuest;
  owner?: PartyCharacter;
  today: string;
  now: Date;
  choosing: boolean;
  onOpen: () => void;
  onTrack: (tracked: boolean) => void;
}) {
  const { timeFormat, displayTimezone } = useTimeFormat();
  const { event } = quest;
  const timer = eventTimer(quest, now, today);
  const time = event.allDay ? null : formatDisplayTime(event.startTime, timeFormat, {}, displayTimezone);
  return (
    <li className={cn('relative flex items-center rounded-sm border border-[#8a6430] bg-[#f3e4bd]/85 shadow-sm', choosing && !quest.tracked && 'opacity-60')} data-quest={quest.ref}>
      <button type="button" onClick={onOpen} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left">
        {owner
          ? <Sprite character={owner.character} face className="h-9 w-10 shrink-0" />
          : (
            <svg viewBox="0 0 10 10" className="h-9 w-10 shrink-0" aria-hidden>
              <circle cx="5" cy="5" r="3" fill={event.color} stroke="#33200f" strokeWidth="0.6" />
            </svg>
          )}
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold leading-tight break-words">{event.title}</span>
          <span className="block truncate text-sm text-[#553a1c]">{[time, event.location].filter(Boolean).join(' · ') || event.calendarName}</span>
        </span>
        <span
          className={cn('flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums',
            timer.urgency === 'now' ? 'text-[#1f5a1c]' : timer.urgency === 'soon' ? 'text-[#9c1c12]' : 'text-[#553a1c]')}
          data-timer={timer.urgency}
        >
          <Hourglass className="h-4 w-4" aria-hidden />
          {timer.text}
        </span>
      </button>
      {choosing && <TrackBox title={event.title} tracked={quest.tracked} onChange={onTrack} />}
    </li>
  );
}

/** The calendar as timed quests, a heading a day, each with its countdown. */
export function TimedQuests({ quests, party, today, now, choosing, onOpen, onTrack }: {
  quests: TimedQuest[];
  party: PartyCharacter[];
  today: string;
  now: Date;
  choosing: boolean;
  onOpen: (event: CalendarEvent) => void;
  onTrack: (ref: string, tracked: boolean) => void;
}) {
  const shown = choosing ? quests : quests.filter((q) => q.tracked);
  const days = [...new Set(shown.map((q) => q.day))];
  if (days.length === 0) return <p className="p-8 text-center text-lg">No timed quests ahead. The road is clear.</p>;
  // A calendar shows its person's colour, so the colour says whose quest it is.
  const ownerOf = (event: CalendarEvent) => party.find((p) => p.color.toLowerCase() === event.color.toLowerCase());
  return (
    <div className="flex flex-col gap-4">
      {days.map((day) => (
        <section key={day}>
          <h3 className="relative mb-2 border-b-2 border-[#8a6430]/60 text-xl font-bold text-[#4a1f0c]">{dayLabel(day, today)}</h3>
          <ul className="grid gap-2 xl:grid-cols-2">
            {shown.filter((q) => q.day === day).map((q) => (
              <TimedQuestCard
                key={q.event.id}
                quest={q}
                owner={ownerOf(q.event)}
                today={today}
                now={now}
                choosing={choosing}
                onOpen={() => onOpen(q.event)}
                onTrack={(tracked) => onTrack(q.ref, tracked)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
