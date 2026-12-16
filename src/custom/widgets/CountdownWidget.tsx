'use client';

import * as React from 'react';
import { Hourglass } from 'lucide-react';
import { WidgetContainer, WidgetEmpty } from '@/components/widgets/WidgetContainer';
import { useFetch } from '@/lib/hooks/useFetch';
import { dateOnlyToFloatingUtc } from '@/lib/utils/zonedDate';
import { daysLabel, type CountdownItem } from '@/custom/countdown/countdown';

export type CountdownWidgetProps = {
  className?: string;
  gridW?: number;
  gridH?: number;
  /** For tests and previews; the widget fetches its own data otherwise. */
  items?: CountdownItem[];
};

const REFRESH_MS = 15 * 60 * 1000;

function transform(json: unknown): CountdownItem[] {
  const list = (json as { countdowns?: unknown })?.countdowns;
  return Array.isArray(list) ? (list as CountdownItem[]) : [];
}

/** "Sat, Dec 20", read from the date key so no zone can shift it. */
function shortDate(dateKey: string): string {
  return dateOnlyToFloatingUtc(dateKey).toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  });
}

function Hero({ item }: { item: CountdownItem }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-1 py-1" data-testid="countdown-hero">
      <span className="text-5xl font-bold tabular-nums leading-none">
        {item.days <= 1 ? daysLabel(item.days) : item.days}
      </span>
      {item.days > 1 && <span className="text-sm text-muted-foreground">days until</span>}
      <span className="text-lg font-semibold line-clamp-2">{item.title}</span>
      <span className="text-xs text-muted-foreground">{shortDate(item.dateKey)}</span>
    </div>
  );
}

function Row({ item }: { item: CountdownItem }) {
  return (
    <li className="flex items-center gap-2 py-1.5 border-t border-border/50 first:border-t-0">
      <span className="text-sm font-medium truncate flex-1">{item.title}</span>
      <span className="text-sm tabular-nums text-muted-foreground shrink-0">{daysLabel(item.days)}</span>
    </li>
  );
}

export function CountdownWidget({ className, gridH, items: givenItems }: CountdownWidgetProps) {
  const { data, loading, error } = useFetch<CountdownItem[]>({
    url: '/api/countdown',
    initialData: [],
    transform,
    refreshInterval: REFRESH_MS,
    label: 'countdowns',
    enabled: givenItems === undefined,
    pollWhileIdle: true,
  });
  const items = givenItems ?? data;
  const [first, ...rest] = items;
  // Short widgets show only the next countdown.
  const showRest = (gridH ?? 99) >= 10 && rest.length > 0;

  return (
    <WidgetContainer
      title="Countdown"
      widgetType="countdown"
      icon={<Hourglass className="h-4 w-4" />}
      size="medium"
      loading={givenItems === undefined && loading && items.length === 0}
      error={error}
      className={className}
    >
      {!first ? (
        <WidgetEmpty
          icon={<Hourglass className="h-8 w-8" />}
          message="Add #countdown to an event's title to count down to it"
        />
      ) : (
        <div className="flex flex-col h-full overflow-auto">
          <Hero item={first} />
          {showRest && (
            <ul className="mt-2" aria-label="More countdowns">
              {rest.map((item) => <Row key={item.id} item={item} />)}
            </ul>
          )}
        </div>
      )}
    </WidgetContainer>
  );
}
