/**
 * @jest-environment jsdom
 */
import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { WIDGET_REGISTRY, ALL_WIDGET_TYPES, SCREENSAVER_WIDGETS } from '@/components/widgets/widgetRegistry';
import { CUSTOM_WIDGETS } from '@/custom/widgets';
import { CountdownWidget, COUNTDOWN_REFRESH_MS } from '@/custom/widgets/CountdownWidget';
import type { CountdownItem } from '@/custom/countdown/countdown';

describe('custom widget seam', () => {
  it('puts every custom widget in the registry the editor reads', () => {
    for (const id of Object.keys(CUSTOM_WIDGETS)) {
      expect(WIDGET_REGISTRY[id]).toBe(CUSTOM_WIDGETS[id]);
      expect(ALL_WIDGET_TYPES).toContain(id);
    }
    expect(SCREENSAVER_WIDGETS.map((w) => w.id)).toContain('countdown');
  });

  it('does not replace a built-in widget', () => {
    expect(WIDGET_REGISTRY.clock?.label).toBe('Clock');
    expect(WIDGET_REGISTRY.calendar?.label).toBe('Calendar');
  });
});

const item = (id: string, title: string, days: number): CountdownItem => ({
  id, title, days, dateKey: '2026-12-25', color: null,
});

describe('CountdownWidget', () => {
  it('shows the next countdown large and the rest as a list', () => {
    render(<CountdownWidget gridH={12} items={[item('a', 'Christmas', 9), item('b', 'Ski trip', 40)]} />);
    expect(screen.getByTestId('countdown-hero').textContent).toContain('9');
    expect(screen.getByTestId('countdown-hero').textContent).toContain('Christmas');
    expect(screen.getByRole('list', { name: 'More countdowns' }).textContent).toContain('Ski trip40 days');
  });

  it('shows only the next one in a short widget', () => {
    render(<CountdownWidget gridH={6} items={[item('a', 'Christmas', 9), item('b', 'Ski trip', 40)]} />);
    expect(screen.queryByRole('list', { name: 'More countdowns' })).toBeNull();
  });

  it('says Tomorrow rather than 1', () => {
    render(<CountdownWidget items={[item('a', 'Recital', 1)]} />);
    expect(screen.getByTestId('countdown-hero').textContent).toContain('Tomorrow');
  });

  it('explains the marker when nothing is marked', () => {
    render(<CountdownWidget items={[]} />);
    expect(screen.getByText(/#countdown/)).toBeTruthy();
  });
});

describe('CountdownWidget refresh', () => {
  const okResponse = (titles: string[]) => ({
    ok: true,
    json: async () => ({ countdowns: titles.map((t, i) => item(String(i), t, 5)) }),
  });
  let fetchMock: jest.Mock;
  const realFetch = global.fetch;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('polls at least every few minutes', () => {
    expect(COUNTDOWN_REFRESH_MS).toBeLessThanOrEqual(2 * 60 * 1000);
  });

  it('refetches when a calendar sync finishes', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(['Old trip'])).mockResolvedValue(okResponse(['New trip']));
    render(<CountdownWidget />);
    await waitFor(() => expect(screen.getByTestId('countdown-hero').textContent).toContain('Old trip'));

    act(() => { window.dispatchEvent(new Event('prism:calendar-synced')); });

    await waitFor(() => expect(screen.getByTestId('countdown-hero').textContent).toContain('New trip'));
    expect(fetchMock.mock.calls.every(([url]) => url === '/api/countdown')).toBe(true);
  });
});
