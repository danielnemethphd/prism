'use client';

import Link from 'next/link';
import { Cloud, CloudRain, CloudSnow, CloudSun, Sun, Zap } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { SlideshowCore } from '@/components/photos/SlideshowCore';
import { useDisplayToday, useTimeFormat } from '@/components/providers/TimeFormatProvider';
import { splitDayHalf } from '@/components/widgets/ClockWidget';
import type { WeatherCondition } from '@/components/widgets/WeatherWidget';
import { PHOTO_SLIDESHOW_INTERVAL_DEFAULT } from '@/lib/constants';
import { usePerformanceLevel } from '@/lib/hooks/usePerformanceMode';
import { usePhotos } from '@/lib/hooks/usePhotos';
import { useWeather } from '@/lib/hooks/useWeather';
import { formatDisplayTime } from '@/lib/utils/timeFormat';
import { dateOnlyToFloatingUtc } from '@/lib/utils/zonedDate';
import { cn } from '@/lib/utils';
import { FRAME } from './look';
import type { PanelChoice } from './panel';

const PLATE = cn('min-w-0 rounded-sm bg-[#17110c] p-3', FRAME);
const FORECAST_DAYS = 4;

function ClockPlate({ now }: { now: Date }) {
  const { timeFormat } = useTimeFormat();
  const { today, timeZone } = useDisplayToday();
  const locale = useLocale();
  const { digits, dayHalf, dayHalfFirst } = splitDayHalf(formatDisplayTime(now, timeFormat, {}, timeZone));
  const half = dayHalf && <span className="mx-1 text-2xl">{dayHalf}</span>;
  const date = dateOnlyToFloatingUtc(today);
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString(locale, { ...options, timeZone: 'UTC' });
  return (
    <section aria-label="Time and date" className={cn(PLATE, 'flex flex-col items-center justify-center text-center')} data-panel="clock">
      <time className="whitespace-nowrap text-5xl font-bold leading-none tabular-nums text-[#ffe01f] sm:text-6xl">{dayHalfFirst && half}{digits}{!dayHalfFirst && half}</time>
      <time dateTime={today} className="mt-2 text-lg leading-tight">
        <span className="block font-bold">{part({ weekday: 'long' })}</span>
        {part({ month: 'long', day: 'numeric' })}
      </time>
    </section>
  );
}

const ICONS: Record<WeatherCondition, typeof Sun> = {
  sunny: Sun, 'partly-cloudy': CloudSun, cloudy: Cloud, rainy: CloudRain, snowy: CloudSnow, stormy: Zap,
};
function WeatherIcon({ condition, className }: { condition: WeatherCondition; className: string }) {
  const Icon = ICONS[condition] ?? Cloud;
  return <Icon className={cn('shrink-0 text-[#ffe01f]', className)} aria-hidden />;
}

function WeatherPlate() {
  const { data, loading } = useWeather();
  const { today } = useDisplayToday();
  const locale = useLocale();
  const t = useTranslations('weather');
  if (!data) {
    return (
      <section aria-label="Weather" className={cn(PLATE, 'flex min-h-24 items-center justify-center text-center text-sm text-[#d8cbb0]')} data-panel="weather">
        {loading ? '' : 'No word from the skies. The weather could not be loaded.'}
      </section>
    );
  }
  const { current } = data;
  const key = `conditions.${current.descriptionKey}`;
  // A forecast day is UTC midnight of its own date.
  const ahead = data.forecast.filter((d) => d.date.toISOString().slice(0, 10) >= today).slice(0, FORECAST_DAYS);
  return (
    <section aria-label="Weather" className={cn(PLATE, 'flex flex-col justify-center')} data-panel="weather">
      <div className="flex items-center justify-center gap-3">
        <WeatherIcon condition={current.condition} className="h-10 w-10" />
        <div className="min-w-0">
          <p className="text-4xl font-bold leading-none tabular-nums">{Math.round(current.temperature)}°{data.units.temperature}</p>
          <p className="text-sm leading-tight text-[#d8cbb0] first-letter:uppercase">{current.descriptionKey && t.has(key) ? t(key) : current.description}</p>
        </div>
      </div>
      {ahead.length > 0 && (
        <ul className="mt-3 flex justify-around gap-1 border-t border-[#6d4a28] pt-2 text-center text-sm" aria-label="Forecast">
          {ahead.map((d) => (
            <li key={d.date.toISOString()}>
              <span className="block font-bold">{d.date.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })}</span>
              <WeatherIcon condition={d.condition} className="mx-auto my-1 h-5 w-5" />
              <span className="block tabular-nums">{Math.round(d.high)}°</span>
              <span className="block tabular-nums text-[#b9a98a]">{Math.round(d.low)}°</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PhotoPlate() {
  // One still photo only at the lightest level, as the Photos widget does.
  const still = usePerformanceLevel() === 'minimal';
  const { photos, loading } = usePhotos({ sort: 'random', limit: still ? 1 : 50 });
  return (
    <section aria-label="Photos" className={cn('relative min-h-48 overflow-hidden rounded-sm bg-[#17110c] sm:min-h-0 xl:flex-1', FRAME)} data-panel="photos">
      {photos.length > 0
        ? <div className="absolute inset-1"><SlideshowCore photos={photos} interval={PHOTO_SLIDESHOW_INTERVAL_DEFAULT} transition="fade" /></div>
        : !loading && (
          <Link href="/photos" className="absolute inset-0 flex items-center justify-center p-4 text-center text-base text-[#d8cbb0] underline">No photos yet. Add some on the Photos page.</Link>
        )}
    </section>
  );
}

/** The time, the weather and the family's photos: down the side of a wide screen, along the top of a narrow one. */
export function HomePanel({ choice, now }: { choice: PanelChoice; now: Date }) {
  if (!choice.clock && !choice.weather && !choice.photos) return null;
  return (
    <aside aria-label="Time, weather and photos" className="grid shrink-0 gap-2 sm:auto-cols-fr sm:grid-flow-col xl:flex xl:w-72 xl:flex-col 2xl:w-96">
      {choice.clock && <ClockPlate now={now} />}
      {choice.weather && <WeatherPlate />}
      {choice.photos && <PhotoPlate />}
    </aside>
  );
}
