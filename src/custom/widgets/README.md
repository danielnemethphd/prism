# Custom widgets

Widgets for this home's dashboard, kept out of upstream's files. The one seam
is in `src/components/widgets/widgetRegistry.ts`, which spreads
`CUSTOM_WIDGETS` from `index.ts` into the registry. The layout editor, the
grid, the screensaver designer and hide-when-empty all read that registry, so
a widget listed here shows up everywhere a built-in one does.

## Adding a widget

1. Write the component in this folder. Wrap it in `WidgetContainer` and show
   `WidgetEmpty` when there is nothing to show. Tailwind only, touch targets
   at least 44px.
2. Have it fetch its own data with `useFetch` from `@/lib/hooks/useFetch`.
   Built-in widgets get data handed in by `useWidgetProps.ts`; custom ones
   don't, so that upstream file stays untouched.
3. If it needs a server endpoint, put the logic in `src/custom/<feature>/`
   and a thin route in `src/app/api/<feature>/route.ts`. Read with
   `getDisplayAuth()` so a wall display without a signed-in user can see it.
4. Add an entry to `CUSTOM_WIDGETS` in `index.ts` (lazy import, grid sizes,
   `canBeEmpty: true` if it has an empty state). Add it to
   `CUSTOM_SCREENSAVER_WIDGETS` too if it belongs on the screensaver.
5. Add a jest test under `__tests__/`, then run `npx tsc --noEmit`,
   `npm run lint` and `npx jest`.

The widget id is saved in layouts. Don't rename it once it is in use, and
don't reuse an id upstream already has.

## Countdown

Counts down to the next calendar events whose title contains `#countdown`
(any case), for example `Ski trip #countdown`. Add the marker in the iCloud
Calendar app on a phone; it reaches the wall at the next calendar sync (every
10 minutes), or straight away after **Sync now** in Settings, Calendars. The marker is hidden on screen.

- The soonest event shows large ("9 days until Christmas"), with up to four
  more listed below when the widget is at least 10 rows tall.
- Looks a year ahead, which is how far calendar sync reaches.
- A repeating marked event counts down to its next occurrence only.
- Days are calendar days in the household time zone (Settings), so it flips
  at midnight, not 24 hours before the event. It asks the server again every minute (every 2.5 minutes at the minimal
  performance level), so an edited event shows a minute or two after the sync.

Data: `GET /api/countdown` returns `{ countdowns: [{ id, title, dateKey, days, color }] }`.

## Nanit camera and Ring doorbell

Live video. They live in `src/custom/cameras/`; see the README there.
