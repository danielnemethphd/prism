# Easier scrolling on the touchscreen

- **Drag anywhere to scroll**, on every page, list and window. Lift while
  moving and it glides to a stop; tap to stop it. A swipe never presses the
  button or ticks the task it started on.
- **Hold for half a second, then drag** to move something that can be moved,
  such as a calendar item, a meal or a task column. A quick swipe scrolls.
- **Wider scroll bars**: 24px instead of 8px on pages, task, chore and wish
  columns, windows and the Quest Log home screen. Lists inside widgets keep the
  thin bar and scroll by dragging. Phones are unchanged.

## Why it is needed

Raspberry Pi OS can pass touches to the browser as mouse input ("mouse
emulation"), and a mouse drag selects text instead of scrolling. Only mouse
input is handled here; real touch input already scrolls in the browser.

A real mouse still selects text and drags items at once. It is told apart by
the moves it makes with no button down, which a finger does not make.

| File | What |
| --- | --- |
| `dragScroll.ts` | The dragging, and telling a finger from a mouse |
| `TouchScroll.tsx` | Turns it on, mounted once in the root layout |
| `touch-scroll.css` | The wider scroll bars |

Tests: `__tests__/dragScroll.test.ts` and `e2e/touch-scroll.spec.ts`.
