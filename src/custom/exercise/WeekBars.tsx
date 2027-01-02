'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';
import { dayLabel, duration, type Week } from './weeks';

/** Time spent in each week, as bars. Tapping one shows that week. */
export function WeekBars({ weeks, picked, onPick }: { weeks: Week[]; picked: string; onPick: (start: string) => void }) {
  const captionId = useId();
  const most = Math.max(...weeks.map((w) => w.seconds), 1);
  return (
    <div role="group" aria-labelledby={captionId} className="mt-4">
      <p id={captionId} className="mb-1 text-sm text-muted-foreground">Time each week</p>
      <div className="grid grid-cols-8">
        {weeks.map((week) => {
          const on = week.start === picked;
          const label = `Week of ${dayLabel(week.start)}: ${duration(week.seconds)}`;
          return (
            <button key={week.start} type="button" aria-pressed={on} aria-label={label} title={label} onClick={() => onPick(week.start)}
              className="group flex flex-col items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex h-28 w-full items-end justify-center border-b border-border">
                {week.seconds > 0 && (
                  <span data-bar className={cn('w-6 rounded-t', on ? 'bg-primary' : 'bg-primary/40 group-hover:bg-primary/60')}
                    style={{ height: `${Math.max(3, (week.seconds / most) * 100)}%` }} />
                )}
              </span>
              <span className={cn('whitespace-nowrap py-1.5 text-xs', on ? 'font-semibold' : 'text-muted-foreground')}>
                {/* Eight dates with month names do not fit across a phone. */}
                <span className="sm:hidden">{`${Number(week.start.slice(5, 7))}/${Number(week.start.slice(8))}`}</span>
                <span className="hidden sm:inline">{dayLabel(week.start)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
