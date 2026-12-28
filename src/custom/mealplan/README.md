# Meal plan import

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

Either way you check the list (day, meal, name, untick to skip) before
**Add N meals** saves them through the normal `POST /api/meals`. It adds; it
doesn't replace meals already planned.

| File | What |
| --- | --- |
| `parse.ts` | Text to meals |
| `server.ts` | Photo to meals with Claude |
| `ImportMealPlanModal.tsx` | The import box |
| `src/app/api/meal-plan-import/route.ts` | `GET` says if photo import is on; `POST` reads a photo |

No database changes.
