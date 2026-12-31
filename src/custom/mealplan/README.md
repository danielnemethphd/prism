# Meal plan import and weekly shopping

Turns a hand-written weekly meal plan into meals in Prism, so the Meals page,
the Meals widget and the dashboard's Meals tile show today's meals.

On the Meals page, go to the week the plan is for, then **Add > Import meal
plan (photo or text)**:

- **Text:** on an iPhone, open the photo, tap the Live Text button, then
  **Copy All**, and paste. Start each day on its own line. Labels such as
  `Breakfast:`, `L -` or `Dinner` set the meal; a day with no label is dinner.
- **Photo:** shown only when `ANTHROPIC_API_KEY` is set in `.env`. The photo is
  scaled down on the device, sent to Claude (`claude-opus-5-5`, low effort), and
  read into meals. Nothing is stored; the photo goes to Anthropic's API.

Meals whose names match a saved recipe (exactly, or one recipe whose name
contains the meal's, like "Tacos" for "Chicken tacos") are linked to it; the
list marks them with a book.

Either way you check the list (day, meal, name, untick to skip) before
**Add N meals** saves them through the normal `POST /api/meals`. It adds; it
doesn't replace meals already planned.

## The shopping list fills itself

Planning a meal with a saved recipe (Add meal, Add to Meal Plan on a recipe, or
the import above) puts its ingredients on the first grocery list, noted with
the meals and days that need them. If the home has no list, one called
Groceries is made.

- An ingredient several meals need is listed once. One already on the list, not
  ticked off, isn't added again. Amounts are not added up.
- Changing the meal's recipe or deleting the meal takes its items off again,
  unless another planned meal needs them. Items added by hand and items ticked
  off are never touched.
- An item you delete stays deleted, until another meal that needs it is planned.
- Meals on days gone by add nothing, nor do meals planned before this feature:
  use Shop for this week for those.
- Meals synced from Tandoor or Mealie don't do this.
- The category is guessed from the words in the ingredient (`categories.ts`).

The items are marked with `source = 'meal-plan'`, a column upstream has.

## Shop for this week

**Add > Shop for this week** on the Meals page lists the ingredients of every
meal in the week on screen: from its linked recipe, else the meal's own
ingredients. Each appears once, with the meals that need it. Items already on
the chosen list (and not ticked off) are skipped; untick what you have, then
**Add N items**. The first grocery list is picked unless you choose another.

| File | What |
| --- | --- |
| `parse.ts` | Text to meals |
| `server.ts` | Photo to meals with Claude |
| `shopping.ts` | Week's ingredients, recipe matching, already-on-list check |
| `autoShop.ts` | Fills the list when a meal is planned; called by the meals API |
| `categories.ts` | Ingredient to shopping category |
| `ShopForWeekModal.tsx` | The shop-for-this-week box |
| `ImportMealPlanModal.tsx` | The import box |
| `src/app/api/meal-plan-import/route.ts` | `GET` says if photo import is on; `POST` reads a photo |

No database changes.
