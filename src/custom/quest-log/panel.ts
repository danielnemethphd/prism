/** What the panel beside the map shows. Kept on each screen, as a phone and a wall want different things. */
export const PANEL_PARTS = ['clock', 'weather', 'photos'] as const;
export type PanelPart = (typeof PANEL_PARTS)[number];
export type PanelChoice = Record<PanelPart, boolean>;

export const PANEL_LABEL: Record<PanelPart, string> = { clock: 'Time and date', weather: 'Weather', photos: 'Photos' };
export const PANEL_KEY = 'prism-quest-log-panel';
export const PANEL_ALL: PanelChoice = { clock: true, weather: true, photos: true };

export function isPanelChoice(value: unknown): value is PanelChoice {
  return !!value && typeof value === 'object' && PANEL_PARTS.every((p) => typeof (value as PanelChoice)[p] === 'boolean');
}
