# This fork's customizations

Everything this home adds to Prism, and every line it changes in upstream
files, so an upstream merge knows what to keep.

## Branches

- `master` is this home's branch and what the Pi builds. Upstream is not
  mirrored on a branch here; it is the `upstream` remote.
- Changes go on `feat/<name>` branches and reach `master` by pull request.
- Upstream updates arrive the same way: a `sync/upstream-<date>` branch that
  merges `upstream/master`, opened as a pull request so the tests run first.

```bash
git remote add upstream https://github.com/sandydargoport/prism.git   # once
git fetch upstream
git checkout -b sync/upstream-$(date +%F) master
git merge upstream/master
```

## Deploying to the Pi

```bash
bash ~/prism/custom/deploy/pi-update.sh
```

It pulls `master`, sets `data/` and `uploads/` to uid 1001 (the app's user in
the container), then runs `docker compose up -d --build`.

## Our code

| Feature | Code | Docs |
| --- | --- | --- |
| Soundboard page (offered upstream, so laid out the upstream way) | `src/lib/soundboard/`, `src/components/soundboard/`, `src/app/soundboard/`, `src/app/api/soundboard/`, `public/soundboard/` | `docs/features/SOUNDBOARD.md` |
| Custom themes, and home screens that come with one | `src/custom/themes/` | `src/custom/quest-log/README.md` |
| Quest Log theme | `src/custom/quest-log/`, `src/app/api/quest-log/` | `src/custom/quest-log/README.md` |
| Custom widgets | `src/custom/widgets/` | `src/custom/widgets/README.md` |
| Countdown widget | `src/custom/widgets/CountdownWidget.tsx`, `src/custom/countdown/`, `src/app/api/countdown/` | `src/custom/widgets/README.md` |
| Meal plan import (photo or pasted text) | `src/custom/mealplan/`, `src/app/api/meal-plan-import/`, `@anthropic-ai/sdk` dependency, `ANTHROPIC_API_KEY` in `.env.example` | `src/custom/mealplan/README.md` |
| Drag to scroll, and wider scroll bars | `src/custom/touch-scroll/` | `src/custom/touch-scroll/README.md` |

None of it changes the database schema.

## Lines changed in upstream files

Each is marked `// CUSTOM` where the file allows comments. After an upstream
merge, check they are still there.

| File | Change | For |
| --- | --- | --- |
| `src/components/widgets/widgetRegistry.ts` | Import, then spread `CUSTOM_WIDGETS` into `WIDGET_REGISTRY` and `CUSTOM_SCREENSAVER_WIDGETS` into `SCREENSAVER_WIDGETS` (3 lines) | Custom widgets |
| `src/app/meals/MealsView.tsx` | Import, `Camera` icon, `showImportModal` state, the menu item and the modal (marked `CUSTOM: meal plan import`) | Meal plan import |
| `src/lib/constants/navItems.ts` | `Music` icon import and the Soundboard nav entry | Soundboard |
| `src/i18n/messages/en.json`, `de.json` | `nav.soundboard` label | Soundboard |
| `src/lib/constants/layoutTemplates.ts` | `/soundboard` in `NEW_INSTALL_HIDDEN_PAGES` | Soundboard |
| `src/app/help/HelpView.tsx`, `docs/HELP.md`, `docs/CHANGELOG.md`, `docs/credits.md`, `docs/features-index.md`, `mkdocs.yml` | Soundboard help, docs and credits | Soundboard |
| `src/lib/themes/appThemes.ts` | Import, then spread `CUSTOM_THEMES` into `BUILTIN_THEMES` (2 lines) | Custom themes |
| `src/components/dashboard/Dashboard.tsx` | Two imports, the theme id, the `themedHomeScreen` block, and one branch each in the phone and wall layouts | A theme's own home screen |
| `src/app/tasks/TaskModal.tsx`, `src/app/chores/ChoreModal.tsx` | Import, `useQuestFields`, saving it on submit, and the `ProfessionField` and `ShareField` rows | Professions and sharing on tasks and chores |
| `src/app/tasks/TasksView.tsx`, `src/app/chores/useChoreModals.ts` | `saveQuestPicks` for a new task or chore. `TasksView` also sends `null` for "Anyone", which upstream drops | Professions, and taking an owner off a task |
| `src/app/api/tasks/[id]/route.ts` | Records who ticked a task in `completedBy` (2 lines) | Professions |
| `src/app/layout.tsx` | Two imports and `<TouchScroll />` (3 lines) | Easier scrolling |
| `e2e/calendar-page.spec.ts` | The mouse drag test moves to the task in steps, so it reads as a mouse | Easier scrolling |
