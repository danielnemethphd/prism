/** @jest-environment jsdom */
import { createFingerDetector, findScroller } from '../dragScroll';

describe('telling a finger from a mouse', () => {
  it('takes a press that lands somewhere new for a finger', () => {
    const d = createFingerDetector();
    d.hover({ x: 100, y: 100 });
    expect(d.press({ x: 100, y: 100 })).toBe(true);
    d.release({ x: 100, y: 50 });
    d.hover({ x: 600, y: 400 });
    expect(d.press({ x: 600, y: 400 })).toBe(true);
  });

  it('takes a press at the end of a trail of moves for a mouse, and remembers it', () => {
    const d = createFingerDetector();
    for (let i = 0; i < 6; i++) d.hover({ x: i * 10, y: 0 });
    expect(d.press({ x: 50, y: 0 })).toBe(false);
    d.release({ x: 50, y: 0 });
    // Pressing again without moving is still the mouse.
    expect(d.press({ x: 50, y: 0 })).toBe(false);
  });

  it('goes back to finger when the screen is touched after a mouse was used', () => {
    const d = createFingerDetector();
    for (let i = 0; i < 6; i++) d.hover({ x: i * 10, y: 0 });
    d.press({ x: 50, y: 0 });
    d.release({ x: 50, y: 0 });
    d.hover({ x: 700, y: 300 });
    expect(d.press({ x: 700, y: 300 })).toBe(true);
  });

  it('ignores repeated moves to the same spot', () => {
    const d = createFingerDetector();
    for (let i = 0; i < 10; i++) d.hover({ x: 5, y: 5 });
    expect(d.press({ x: 5, y: 5 })).toBe(true);
  });
});

describe('finding what scrolls', () => {
  function box(overflowY: string, content: number, top = 0) {
    const el = document.createElement('div');
    el.style.overflowY = overflowY;
    Object.defineProperty(el, 'clientHeight', { value: 100 });
    Object.defineProperty(el, 'scrollHeight', { value: content });
    el.scrollTop = top;
    return el;
  }

  it('takes the inner list while it has room, then the page around it', () => {
    const page = box('auto', 500);
    const list = box('auto', 200);
    page.append(list);
    document.body.append(page);
    expect(findScroller(list, 'y', 10)).toBe(list);
    list.scrollTop = 100;
    expect(findScroller(list, 'y', 10)).toBe(page);
  });

  it('skips boxes that clip or already fit', () => {
    const page = box('auto', 500);
    const clipped = box('hidden', 500);
    const fits = box('auto', 100);
    page.append(clipped);
    clipped.append(fits);
    document.body.append(page);
    expect(findScroller(fits, 'y', 10)).toBe(page);
    expect(findScroller(fits, 'x', 10)).toBeNull();
  });
});
