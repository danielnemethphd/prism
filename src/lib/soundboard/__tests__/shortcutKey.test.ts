/**
 * @jest-environment jsdom
 */
import { cleanShortcutKey, isTextEntry, shortcutForEvent, soundForShortcut } from '../shortcutKey';

function press(key: string, extra: Partial<KeyboardEvent> = {}, target: EventTarget | null = document.body) {
  return { key, ctrlKey: false, altKey: false, metaKey: false, repeat: false, target, ...extra } as KeyboardEvent;
}

function element(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.firstElementChild as HTMLElement;
}

describe('cleanShortcutKey', () => {
  it('keeps one letter or digit, lower-cased', () => {
    expect(cleanShortcutKey('Q')).toBe('q');
    expect(cleanShortcutKey(' 7 ')).toBe('7');
  });

  it('clears on empty or null', () => {
    expect(cleanShortcutKey('')).toBeNull();
    expect(cleanShortcutKey('  ')).toBeNull();
    expect(cleanShortcutKey(null)).toBeNull();
  });

  it('refuses anything else', () => {
    for (const bad of ['ab', '!', 'é', 'Enter', 5, {}]) expect(cleanShortcutKey(bad)).toBeUndefined();
  });
});

describe('shortcutForEvent', () => {
  it('reads a plain letter or digit, ignoring case', () => {
    expect(shortcutForEvent(press('Q'))).toBe('q');
    expect(shortcutForEvent(press('3'))).toBe('3');
  });

  it('leaves the browser its Ctrl, Alt and Cmd shortcuts, and ignores a held key', () => {
    expect(shortcutForEvent(press('r', { ctrlKey: true }))).toBeNull();
    expect(shortcutForEvent(press('r', { metaKey: true }))).toBeNull();
    expect(shortcutForEvent(press('r', { altKey: true }))).toBeNull();
    expect(shortcutForEvent(press('r', { repeat: true }))).toBeNull();
  });

  it('ignores keys that are not shortcuts', () => {
    expect(shortcutForEvent(press('Enter'))).toBeNull();
    expect(shortcutForEvent(press(' '))).toBeNull();
  });

  it('does not fire while someone types in a text field', () => {
    expect(shortcutForEvent(press('q', {}, element('<input type="text">')))).toBeNull();
    expect(shortcutForEvent(press('q', {}, element('<input>')))).toBeNull();
    expect(shortcutForEvent(press('q', {}, element('<textarea></textarea>')))).toBeNull();
    expect(shortcutForEvent(press('q', {}, element('<select></select>')))).toBeNull();
    const editable = element('<div contenteditable="true"></div>');
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    expect(shortcutForEvent(press('q', {}, editable))).toBeNull();
  });

  it('still fires with the volume slider focused', () => {
    expect(isTextEntry(element('<input type="range">'))).toBe(false);
    expect(shortcutForEvent(press('q', {}, element('<input type="range">')))).toBe('q');
  });
});

it('soundForShortcut finds the sound with that key', () => {
  const sounds = [{ id: 'a', key: 'd' }, { id: 'b' }, { id: 'c', key: '1' }];
  expect(soundForShortcut(sounds, '1')?.id).toBe('c');
  expect(soundForShortcut(sounds, 'x')).toBeUndefined();
});
