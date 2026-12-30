# Quest Log theme

A WoW-style theme. Pick **Quest Log** under Settings, Appearance, Palette. It recolours all of
Prism, and `/` becomes a quest log until another theme is picked. The dashboard
under it is not changed. All art here is drawn for Prism; none of it comes from
a game, and none should be added, because this fork is public.

The map (`ParchmentMap.tsx`) is the coast from Jupiter to West Palm Beach, drawn over
the real shoreline. A narrow screen crops its west side.

- **Timed quests:** calendar events on the map, each with a countdown. An event
  shows a person's face when its colour is that person's colour.
- **Markers:** a "!" on the map for each quest on the home screen still to do, and
  a "?" for each one done in the last day or waiting for a parent. Each has a
  random place that it keeps, clear of the cards and the town names (`markers.ts`).
  When the map is too full, some are left out. Tap one to open its quest.
- **Time, date, weather and photos:** a panel down the side of a wide screen and
  along the top of a narrow one. The button beside the settings gear turns each
  part on or off, for that screen only. Weather and photos are the ones Prism
  already has, from Settings and the Photos page.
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
- **Whose quest:** tap a quest to hand it to someone or put it back to Anyone.
  A parent can give any quest to anyone. A child can take one that is nobody's.
  The task's or chore's own assignee holds it, so a repeating one stays theirs.
- **Together:** a parent can pick two or more people, there or under Shared with
  in the task and chore forms. The quest shows under each of them, and they
  split its skill evenly; halves add up. Prism itself knows one owner, so its
  own pages show only the first, and a chore's points go to whoever ticks it.
  Ticks from before it was shared are not split. Giving it to someone else in
  Prism ends the sharing.
- **Professions:** a finished task or chore raises one skill, once a parent has
  approved it if it needs that. A chore counts for whoever did it. A task counts
  for whose it is, or for whoever ticked it if it is nobody's (nobody, if the
  wall ticked it without a PIN). They are Cooking
  (cooking, prepping and planning meals), Tailoring (laundry, clothes),
  Engineering (car and house fixes, odd jobs), Alchemy (cleaning, dishes,
  trash), Herbalism (yard, plants), Beast Taming (pets), Trading (shopping,
  errands) and Scribing (bills, work, study). What one trains is worked out from words
  in its title, a chore's category (used first, except Other and Cleaning) or
  a task's own category (`professions.ts`). To choose it yourself, or None, tap
  the quest, or use Profession in the forms on the Tasks and Chores pages, which
  is there while this theme is on. A chore gives 1 skill, plus 1 for every 5
  points it pays, up to 5; a task 1, 2 or 3 by priority. Subtasks give none.
  Ranks end at 75 (Apprentice), 150 (Journeyman), 225 (Expert) and 300
  (Artisan). Work done before this existed counts too. Tap a character to see
  their skills.

## Where things are stored

One row in Prism's `settings` table, key `questLog` (`state.ts`), through
`/api/quest-log`. No schema change. Deleting the row resets the choices.

Skills are worked out from Prism's finished tasks and chores. A second row,
`questLogSkills`, remembers what each one taught, so deleting it takes no skill away.

## Adding another theme

Add a `Theme` to `CUSTOM_THEMES` in `src/custom/themes/index.ts`. To give it a
home screen of its own too, add a component to `HOME_SCREENS` in
`src/custom/themes/homeScreens.tsx`; it gets the props in `types.ts`.
