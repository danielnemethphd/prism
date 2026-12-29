/**
 * Drag anywhere to scroll, for a touchscreen that reports a finger as a mouse.
 *
 * Raspberry Pi OS can hand touches to the browser as mouse input ("mouse
 * emulation"). The browser then selects text or drags items instead of
 * scrolling. A finger that arrives as real touch input already scrolls, so
 * only mouse pointers are handled here.
 *
 * A real mouse keeps working as before. It is told apart by how it gets
 * places: a mouse trails moves behind it, a finger lands somewhere new.
 */

/** Movement before a press becomes a scroll. dnd-kit's mouse drags start at 5px, so stay under. */
export const SLOP_PX = 4;
/** Rest this long on something draggable to drag it instead, as with a real finger. */
export const HOLD_MS = 500;
/** This many moves with no button down can only be a mouse. */
const MOUSE_TRAIL = 4;
/** A press this far from the last one, with no trail between, is a finger. */
const LANDING_PX = 40;

type Point = { x: number; y: number };
type Axis = 'x' | 'y';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Decides whether presses come from a finger or from a real mouse. */
export function createFingerDetector() {
  let finger = true;
  let trail = 0;
  let last: Point | null = null;
  let released: Point | null = null;
  return {
    hover(p: Point) {
      if (last && last.x === p.x && last.y === p.y) return;
      last = p;
      trail += 1;
    },
    /** Whether this press is a finger's. */
    press(p: Point): boolean {
      if (trail >= MOUSE_TRAIL) finger = false;
      else if (!released || distance(released, p) > LANDING_PX) finger = true;
      trail = 0;
      return finger;
    },
    release(p: Point) {
      trail = 0;
      last = p;
      released = p;
    },
  };
}

function scrolls(el: Element, axis: Axis): boolean {
  const style = getComputedStyle(el);
  const overflow = axis === 'y' ? style.overflowY : style.overflowX;
  if (overflow !== 'auto' && overflow !== 'scroll') return false;
  return axis === 'y' ? el.scrollHeight - el.clientHeight > 1 : el.scrollWidth - el.clientWidth > 1;
}

function hasRoom(el: Element, axis: Axis, by: number): boolean {
  const at = axis === 'y' ? el.scrollTop : el.scrollLeft;
  const end = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
  return by < 0 ? at > 0 : at < end - 1;
}

/** The nearest box that can scroll `by`'s way, or else the nearest that scrolls on this axis at all. */
export function findScroller(from: Element, axis: Axis, by: number): Element | null {
  let nearest: Element | null = null;
  for (let el: Element | null = from; el && el !== document.body; el = el.parentElement) {
    if (!scrolls(el, axis)) continue;
    if (hasRoom(el, axis, by)) return el;
    nearest ??= el;
  }
  return nearest;
}

/** Things that need the press themselves: typing, sliders, maps, resize handles. */
function keepsPress(target: Element, p: Point): boolean {
  if (target.closest('input:not([type=checkbox]):not([type=radio]), textarea, select, [role=slider], [contenteditable]:not([contenteditable=false])')) return true;
  // On the scroll bar itself.
  const box = target.getBoundingClientRect();
  if (scrolls(target, 'y') && p.x >= box.left + target.clientLeft + target.clientWidth) return true;
  if (scrolls(target, 'x') && p.y >= box.top + target.clientTop + target.clientHeight) return true;
  for (let el: Element | null = target; el; el = el.parentElement) {
    // A whole card marked draggable also turns touch panning off, but there a hold drags it.
    if (getComputedStyle(el).touchAction === 'none' && el.getAttribute('draggable') !== 'true') return true;
  }
  return false;
}

const DRAGGABLE = '[draggable=true], [aria-roledescription=draggable], [aria-roledescription=sortable]';

/** Start listening. Returns the function that stops. */
export function installDragScroll(): () => void {
  const detector = createFingerDetector();
  let press: { start: Point; target: Element; at: number; draggable: boolean } | null = null;
  let scroll: { el: Element; axis: Axis; from: number; origin: number; samples: { t: number; v: number }[] } | null = null;
  let skipClick = false;
  let glide = 0;

  const isMouse = (e: PointerEvent) => e.pointerType === 'mouse';
  const point = (e: MouseEvent): Point => ({ x: e.clientX, y: e.clientY });
  const scrollTo = (el: Element, axis: Axis, v: number) =>
    // Instant, because some lists set smooth scrolling, which would lag behind the finger.
    el.scrollTo({ [axis === 'y' ? 'top' : 'left']: v, behavior: 'instant' });
  const position = (el: Element, axis: Axis) => (axis === 'y' ? el.scrollTop : el.scrollLeft);

  function stopGlide(): boolean {
    if (!glide) return false;
    cancelAnimationFrame(glide);
    glide = 0;
    return true;
  }

  /** Carry on after the finger lifts, slowing down. `speed` is px per ms. */
  function startGlide(el: Element, axis: Axis, speed: number) {
    let v = speed;
    let at = position(el, axis);
    let then = performance.now();
    const step = (now: number) => {
      const dt = Math.max(0, Math.min(now - then, 50));
      then = now;
      at += v * dt;
      v *= Math.exp(-dt / 325);
      scrollTo(el, axis, at);
      const stuck = Math.abs(position(el, axis) - at) > 2;
      glide = Math.abs(v) < 0.03 || stuck ? 0 : requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  }

  function onDown(e: PointerEvent) {
    skipClick = false;
    press = null;
    scroll = null;
    const gliding = stopGlide();
    if (!isMouse(e) || e.button !== 0) return;
    const finger = detector.press(point(e));
    if (!finger || !(e.target instanceof Element) || keepsPress(e.target, point(e))) return;
    // A tap on a page that is still moving stops it, and presses nothing.
    skipClick = gliding;
    press = { start: point(e), target: e.target, at: e.timeStamp, draggable: !!e.target.closest(DRAGGABLE) };
  }

  function onMove(e: PointerEvent) {
    if (!isMouse(e)) return;
    if (e.buttons === 0) {
      press = null;
      scroll = null;
      detector.hover(point(e));
      return;
    }
    if (press && !scroll) {
      if (press.draggable && e.timeStamp - press.at >= HOLD_MS) {
        press = null;
        return;
      }
      const dx = press.start.x - e.clientX;
      const dy = press.start.y - e.clientY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP_PX) return;
      const axis: Axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
      const el = findScroller(press.target, axis, axis === 'y' ? dy : dx);
      if (!el) {
        press = null;
        return;
      }
      scroll = { el, axis, from: position(el, axis), origin: axis === 'y' ? press.start.y : press.start.x, samples: [] };
      window.getSelection()?.removeAllRanges();
    }
    if (scroll) {
      const v = scroll.from + scroll.origin - (scroll.axis === 'y' ? e.clientY : e.clientX);
      scrollTo(scroll.el, scroll.axis, v);
      scroll.samples = [...scroll.samples.filter((s) => e.timeStamp - s.t < 100), { t: e.timeStamp, v }];
    }
  }

  function onUp(e: PointerEvent) {
    if (!isMouse(e)) return;
    detector.release(point(e));
    const done = scroll;
    press = null;
    scroll = null;
    if (!done) return;
    // The lift must not press what is under the finger. Menus act on pointerup, the rest on click.
    skipClick = true;
    e.stopImmediatePropagation();
    const recent = done.samples.filter((s) => e.timeStamp - s.t < 100);
    const first = recent[0];
    const last = recent[recent.length - 1];
    if (!first || !last || last.t <= first.t) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const speed = (last.v - first.v) / (last.t - first.t);
    if (Math.abs(speed) > 0.1) startGlide(done.el, done.axis, Math.max(-4, Math.min(4, speed)));
  }

  function onCancel() {
    press = null;
    scroll = null;
  }

  /** Keep a swipe from also dragging the calendar item or card it started on. */
  function onMouseMove(e: MouseEvent) {
    if (scroll || press?.draggable) e.stopImmediatePropagation();
  }

  function onDragStart(e: DragEvent) {
    if (!press) return;
    const held = e.timeStamp - press.at >= HOLD_MS;
    if (press.draggable && held && !scroll) {
      press = null;
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function onSelectStart(e: Event) {
    if (press) e.preventDefault();
  }

  function onClick(e: MouseEvent) {
    // detail 0 is a click from the keyboard or from code.
    if (!skipClick || e.detail === 0) return;
    skipClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  const off = new AbortController();
  const capture = { capture: true, signal: off.signal };
  window.addEventListener('pointerdown', onDown, capture);
  window.addEventListener('pointermove', onMove, capture);
  window.addEventListener('pointerup', onUp, capture);
  window.addEventListener('pointercancel', onCancel, capture);
  window.addEventListener('mousemove', onMouseMove, capture);
  window.addEventListener('dragstart', onDragStart, capture);
  window.addEventListener('selectstart', onSelectStart, capture);
  window.addEventListener('click', onClick, capture);
  window.addEventListener('wheel', stopGlide, { ...capture, passive: true });
  return () => {
    stopGlide();
    off.abort();
  };
}
