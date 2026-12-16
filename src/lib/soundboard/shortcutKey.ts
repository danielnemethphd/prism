/**
 * Keyboard shortcuts for the soundboard: each sound may have one letter or
 * digit that plays it. Kept to a single plain key so a toddler mashing a
 * keyboard plugged into the wall display hears something, and so a key never
 * clashes with the browser's own Ctrl, Alt or Cmd shortcuts.
 */

const SHORTCUT = /^[a-z0-9]$/;

/**
 * A shortcut as a request sends it, cleaned for storage: a lower-case letter
 * or digit, null to clear it, or undefined when the value is not a key.
 */
export function cleanShortcutKey(value: unknown): string | null | undefined {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const key = value.trim().toLowerCase();
  if (key === '') return null;
  return SHORTCUT.test(key) ? key : undefined;
}

/** Inputs that take no text, so a letter pressed on them is still a shortcut. */
const NON_TEXT_INPUTS = /^(range|checkbox|radio|button|submit|reset|color|file)$/;

/**
 * Whether a key press belongs to a field the person is typing in. Like the
 * layout editor's check, except that a focused slider or checkbox is not
 * typing: after the volume slider is dragged, the keys should still play.
 */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const el = target as HTMLElement;
  if (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName)) return true;
  return el.tagName === 'INPUT' && !NON_TEXT_INPUTS.test((el as HTMLInputElement).type);
}

type KeyEventLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'repeat' | 'target'>;

/**
 * The shortcut a key press means on the board, or null when it should be left
 * alone: typing in a field, a held-down key repeating, or a press with Ctrl,
 * Alt or Cmd, which belongs to the browser.
 */
export function shortcutForEvent(e: KeyEventLike): string | null {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || isTextEntry(e.target)) return null;
  const key = e.key.toLowerCase();
  return SHORTCUT.test(key) ? key : null;
}

/** The sound a shortcut plays, if any. */
export function soundForShortcut<T extends { key?: string }>(sounds: readonly T[], key: string): T | undefined {
  return sounds.find((s) => s.key === key);
}
