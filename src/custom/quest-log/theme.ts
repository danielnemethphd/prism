import type { Theme } from '@/lib/themes/tokens';

export const QUEST_LOG_THEME_ID = 'quest-log';

/**
 * A fantasy game's quest log: gold lettering on dark leather by night,
 * parchment by day. The palette and every drawing are ours; nothing here is
 * taken from a game.
 */
export const QUEST_LOG_THEME: Theme = {
  id: QUEST_LOG_THEME_ID,
  name: 'Quest Log',
  description: 'WoW-style. The home screen becomes a quest log with your family as the party.',
  light: {
    background: '40 42% 84%',
    foreground: '24 45% 13%',
    card: '42 52% 90%',
    'card-foreground': '24 45% 13%',
    popover: '42 52% 91%',
    'popover-foreground': '24 45% 13%',
    primary: '2 62% 30%',
    'primary-foreground': '46 90% 88%',
    secondary: '38 36% 76%',
    'secondary-foreground': '24 45% 13%',
    muted: '39 34% 78%',
    'muted-foreground': '26 30% 27%',
    accent: '42 62% 68%',
    'accent-foreground': '24 45% 13%',
    destructive: '0 66% 36%',
    'destructive-foreground': '46 80% 94%',
    border: '32 34% 56%',
    input: '32 34% 54%',
    ring: '2 62% 32%',
  },
  dark: {
    background: '26 22% 8%',
    foreground: '42 38% 88%',
    card: '26 18% 13%',
    'card-foreground': '42 38% 88%',
    popover: '26 20% 12%',
    'popover-foreground': '42 38% 88%',
    primary: '47 100% 50%',
    'primary-foreground': '26 40% 9%',
    secondary: '26 16% 20%',
    'secondary-foreground': '42 38% 88%',
    muted: '26 14% 19%',
    'muted-foreground': '38 20% 68%',
    accent: '18 45% 24%',
    'accent-foreground': '46 80% 86%',
    destructive: '2 68% 40%',
    'destructive-foreground': '46 80% 95%',
    border: '34 26% 34%',
    input: '34 26% 36%',
    ring: '47 100% 50%',
  },
  shape: { radius: 0.2, density: 0.95, borderWidth: 2 },
  font: 'serif',
  modes: { events: 'compact', surface: 'card' },
};
