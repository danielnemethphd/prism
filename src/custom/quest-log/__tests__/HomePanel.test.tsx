/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import type { WeatherData } from '@/components/widgets/WeatherWidget';

const mockWeather = jest.fn();
const mockPhotos = jest.fn();
jest.mock('next-intl', () => ({ useLocale: () => 'en-US', useTranslations: () => Object.assign((k: string) => k, { has: () => false }) }));
jest.mock('@/components/providers/TimeFormatProvider', () => ({
  useTimeFormat: () => ({ timeFormat: '12h' }),
  useDisplayToday: () => ({ today: '2026-12-29', timeZone: 'America/New_York' }),
}));
jest.mock('@/components/widgets/ClockWidget', () => ({ splitDayHalf: () => ({ digits: '9:05', dayHalf: 'PM', dayHalfFirst: false }) }));
jest.mock('@/lib/hooks/useWeather', () => ({ useWeather: () => mockWeather() }));
jest.mock('@/lib/hooks/usePhotos', () => ({ usePhotos: () => mockPhotos() }));
jest.mock('@/lib/hooks/usePerformanceMode', () => ({ usePerformanceLevel: () => 'full' }));

import { HomePanel } from '../HomePanel';
import { isPanelChoice, PANEL_ALL } from '../panel';

// 9:05 pm on the 29th in New York is already the 30th in UTC.
const now = new Date('2026-12-30T02:05:00Z');
const day = (d: number, high: number) => ({ date: new Date(Date.UTC(2026, 11, d)), dayName: 'Mon', high, low: 20, condition: 'sunny' as const });

beforeEach(() => {
  jest.clearAllMocks();
  mockPhotos.mockReturnValue({ photos: [], loading: false });
  mockWeather.mockReturnValue({ data: null, loading: false });
});

it('shows the household’s date, and a forecast that starts today', () => {
  mockWeather.mockReturnValue({
    loading: false,
    data: {
      current: { temperature: 40.6, condition: 'cloudy', description: 'Cloudy' }, units: { temperature: 'F' },
      forecast: [day(28, 99), day(29, 41), day(30, 42)],
    } as unknown as WeatherData,
  });
  render(<HomePanel choice={PANEL_ALL} now={now} />);
  expect(screen.getByText('Tuesday')).toBeTruthy();
  expect(screen.getByText('December 29')).toBeTruthy();
  expect(screen.getByText('41°F')).toBeTruthy();
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Tue41°20°', 'Wed42°20°']);
});

it('says so when there is no weather or no photo', () => {
  render(<HomePanel choice={PANEL_ALL} now={now} />);
  expect(screen.getByText(/weather could not be loaded/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /No photos yet/ })).toBeTruthy();
});

it('leaves out what is off, and goes away with all of it', () => {
  const { container, rerender } = render(<HomePanel choice={{ clock: false, weather: false, photos: true }} now={now} />);
  expect([...container.querySelectorAll<HTMLElement>('[data-panel]')].map((e) => e.dataset.panel)).toEqual(['photos']);
  expect(mockWeather).not.toHaveBeenCalled();
  rerender(<HomePanel choice={{ clock: false, weather: false, photos: false }} now={now} />);
  expect(container.innerHTML).toBe('');
});

it('takes a stored choice only when it is whole', () => {
  expect([PANEL_ALL, null, {}, { clock: true, weather: 'yes', photos: true }].map(isPanelChoice)).toEqual([true, false, false, false]);
});
