# Recipe bank import

Loads many recipes at once from one text file. On the Recipes page:
**Add > Import recipe bank (text file)**. Choose the file (or paste it), check
the list, then **Add N recipes**.

Get the template from the **Template** button in that box, or at
`/custom/recipe-bank-template.txt` (`public/custom/recipe-bank-template.txt`).
The layout:

```
Chicken Tacos
Serves: 4
Prep: 15 min
Cook: 20 min

Ingredients
500 g chicken thighs
8 small tortillas

Instructions
1. Fry the chicken.
2. Fill the tortillas.

---

Next recipe…
```

- A line of three or more dashes separates recipes.
- Each recipe is read by Prism's own "Paste recipe text" parser
  (`src/lib/utils/recipeTextParser.ts`), so a short line ending in `:` inside
  Ingredients ("White sauce:") becomes a section heading.
- Recipes whose name is already saved are skipped (case and punctuation
  ignored), in the box and again on the server.
- At most 200 recipes per import.

| File | What |
| --- | --- |
| `bulk.ts` | Splits the file into recipes |
| `server.ts` | Saves them in one insert, skipping names already saved |
| `BulkImportRecipesModal.tsx` | The import box |
| `src/app/api/recipes-bulk-import/route.ts` | `POST`, needs permission to manage recipes |

No database changes.
