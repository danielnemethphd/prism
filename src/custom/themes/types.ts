import type { CalendarEvent } from '@/types/calendar';
import type { Chore } from '@/types';

/** What the dashboard hands a theme's home screen: its data and its own actions. */
export type ThemedHomeProps = {
  events: CalendarEvent[];
  /** The first load of `events` is still on its way, so none is not yet "nothing on". */
  eventsLoading: boolean;
  chores: Chore[];
  /** Ticks a chore, asking for a PIN or who did it as the Chores widget does. */
  onCompleteChore?: (choreId: string) => void | Promise<void>;
  /** Loads the chores again after the home screen changed one. */
  onChoresChanged?: () => void | Promise<void>;
  onOpenEvent: (event: CalendarEvent) => void;
  /** Whether this household lets the wall tick things without a PIN. */
  pinFree: () => Promise<boolean>;
  /** Room to leave at the foot for a dock that stays on screen, in px. */
  bottomOffset?: number;
};
