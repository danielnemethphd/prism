# Exercise page

The **Exercise** page in the menu. For each person who has connected a Garmin
account it shows this week's workouts, time and distance, a bar for each of the
last eight weeks, and the workouts themselves. Tap a bar to see that week.

Distances follow Units in Settings, Display. Weeks start on the household's
first day of the week. To keep the page in the bar at the bottom, or to hide
it, see Settings, Features.

## Connecting a Garmin account

It uses Garmin's own
[Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api/),
which is for a person's own data, and not a password.

1. On a phone or computer, open
   [Personal API Key](https://connect.garmin.com/app/settings/personalApiToken)
   in Garmin Connect, press **Create Key**, and choose how long it lasts (up to
   a year). Garmin shows the key once.
2. In Prism on the same phone or computer, open **Exercise**, press **Connect
   Garmin**, sign in as a parent, pick the person and paste the key.

Each person in the family can connect their own. Garmin emails about a week
before a key runs out. After that the page asks for a new one.

## Who can see it

Anyone who can see the dashboard, as with the calendar. Only a parent can
connect or disconnect an account. Prism never passes on where a workout took
place, but Garmin often puts the town in its name ("Springfield Running").
Rename it in Garmin Connect if that matters.

## How it works

- The key is saved encrypted with `ENCRYPTION_KEY`, in a
  `custom.exercise.garmin.<person>` row of `settings`. No database changes.
- Workouts are kept in memory only, and fetched again after a restart.
- Prism asks Garmin when someone has the page open, at most every 15 minutes
  for each person, or every minute with **Refresh**. After a problem it waits 5
  minutes, or an hour when Garmin says to slow down (429) or refuses (403).
- A workout shows up after the watch has synced to Garmin Connect.

| File | What |
| --- | --- |
| `ExerciseView.tsx`, `PersonCard.tsx`, `WeekBars.tsx`, `GarminDialog.tsx` | The page, one person on it, the bars, the connection box |
| `weeks.ts` | Weeks, totals, distances and pace |
| `server.ts`, `src/app/api/exercise/` | When to ask Garmin, connecting and disconnecting |
| `garmin.ts` | Talking to Garmin |
| `store.ts` | The saved keys |

`GARMIN_API_URL` points Prism at a stand-in for testing. Leave it unset on the
Pi, unless the account is a Garmin China one, which needs
`https://personal.connectapi.garmin.cn`.
