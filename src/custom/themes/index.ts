import type { Theme } from '@/lib/themes/tokens';
import { QUEST_LOG_THEME } from '@/custom/quest-log/theme';

/**
 * Themes for this home, added to the built-in ones by appThemes.ts. They show
 * in Settings, Appearance beside Prism's own and are switched the same way.
 *
 * A theme on its own only changes colours, corners and type. One that also
 * replaces the home screen says so in src/custom/themes/homeScreens.tsx.
 */
export const CUSTOM_THEMES: Theme[] = [QUEST_LOG_THEME];
