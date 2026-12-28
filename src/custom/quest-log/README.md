# Quest Log theme

A WoW-style theme. Pick **Quest Log** under Settings, Appearance, Palette. It recolours all of
Prism, and `/` becomes a quest log until another theme is picked. The dashboard
under it is not changed. All art here is drawn for Prism; none of it comes from
a game, and none should be added, because this fork is public.

- **Timed quests:** calendar events on the map, each with a countdown. An event
  shows a person's face when its colour is that person's colour.
- **Quests:** open tasks and the chores that are due, grouped by person. Subtasks
  are objectives. Tap a quest to complete it or change it.
- **Difficulty:** trivial (grey), easy (green), normal (yellow), hard (orange),
  very hard (red). It starts from a task's priority or a chore's points until
  someone picks one. The number is the character's level plus a fixed gap for
  the colour, as in the game.
- **Home screen or not:** "All quests" shows everything with a tick. Unticked
  quests stay off the home screen. New ones start ticked. It covers a whole
  repeating event. A repeating task's choices pass to its next round.
- **Characters:** tap someone to change class, level and looks. A child can
  change their own; a parent can change anyone's.

## Where things are stored

One row in Prism's `settings` table, key `questLog` (`state.ts`), through
`/api/quest-log`. No schema change. Deleting the row resets the choices.

## Adding another theme

Add a `Theme` to `CUSTOM_THEMES` in `src/custom/themes/index.ts`. To give it a
home screen of its own too, add a component to `HOME_SCREENS` in
`src/custom/themes/homeScreens.tsx`; it gets the props in `types.ts`.
