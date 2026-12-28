'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { ThemedHomeProps } from './types';
import { QUEST_LOG_THEME_ID } from '@/custom/quest-log/theme';

/**
 * Home screens that come with a theme, by theme id. While that theme is on,
 * `/` shows its home screen instead of the dashboard grid. The dashboard is
 * not changed, so switching the theme back brings it back as it was, and
 * `/d/<name>` keeps showing the grid either way.
 */
const HOME_SCREENS: Record<string, ComponentType<ThemedHomeProps>> = {
  [QUEST_LOG_THEME_ID]: dynamic(
    () => import('@/custom/quest-log/QuestLogHome').then((m) => ({ default: m.QuestLogHome })),
    { ssr: false },
  ),
};

/** Whether `themeId` brings a home screen, or only recolours. */
export function hasThemedHome(themeId: string): boolean {
  return Object.prototype.hasOwnProperty.call(HOME_SCREENS, themeId);
}

/** The home screen `themeId` brings. Nothing for a theme without one. */
export function ThemedHome({ themeId, ...props }: ThemedHomeProps & { themeId: string }) {
  const Home = HOME_SCREENS[themeId];
  return Home ? <Home {...props} /> : null;
}
