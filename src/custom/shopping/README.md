# Staples on the Shopping page

Buttons above every grocery list, one tap each: Bread, Milk, Fruit, Veggies and
Rice to start with. A tap adds the staple in its category, or unticks the one
bought last time. A staple already to buy shows a tick.

**Edit staples** adds a button (type a name, or tap an idea such as Dishwasher
detergent) and removes one. Any signed-in family member can. The names are
saved for the whole home in the `custom.shoppingStaples` row of `settings`;
no database changes. The category and picture come from the name.

| File | What |
| --- | --- |
| `staples.ts` | Defaults, ideas, and the rules for changing them |
| `StaplesBar.tsx` | The buttons, and `useFreshLists`, which reloads the lists when the page opens |
| `StaplesDialog.tsx` | The Edit staples box |
| `server.ts`, `src/app/api/staples/route.ts` | Loading and saving |
