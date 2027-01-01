import { lazy } from 'react';
import type { WidgetRegistryEntry } from '@/components/widgets/widgetRegistry';

/**
 * Custom widgets for this home's Prism. widgetRegistry.ts spreads these into
 * WIDGET_REGISTRY, so the layout editor, the grid and hide-when-empty treat
 * them like built-in ones. How to add one: README.md beside this file.
 *
 * Ids must not clash with upstream's; a `custom` prefix would be safest, but
 * the id is saved in layouts, so keep an id once it is in use.
 */
const CountdownWidget = lazy(() => import('./CountdownWidget').then((m) => ({ default: m.CountdownWidget })));
const NanitWidget = lazy(() => import('@/custom/cameras/CameraWidget').then((m) => ({ default: m.NanitWidget })));
const RingWidget = lazy(() => import('@/custom/cameras/CameraWidget').then((m) => ({ default: m.RingWidget })));

export const CUSTOM_WIDGETS: Record<string, WidgetRegistryEntry> = {
  countdown: {
    component: CountdownWidget,
    label: 'Countdown',
    icon: 'Hourglass',
    minW: 8,
    minH: 6,
    defaultW: 12,
    defaultH: 10,
    canBeEmpty: true,
  },
  nanitCamera: {
    component: NanitWidget,
    label: 'Nanit camera',
    icon: 'Baby',
    minW: 10,
    minH: 8,
    defaultW: 16,
    defaultH: 12,
  },
  ringCamera: {
    component: RingWidget,
    label: 'Ring doorbell',
    icon: 'BellRing',
    minW: 10,
    minH: 8,
    defaultW: 16,
    defaultH: 12,
  },
};

/** Custom widgets that may also sit on the screensaver. */
export const CUSTOM_SCREENSAVER_WIDGETS: Array<{ id: string; label: string }> = [
  { id: 'countdown', label: 'Countdown' },
];
