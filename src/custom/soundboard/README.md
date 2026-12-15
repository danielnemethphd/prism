# Soundboard (custom)

A local animal soundboard page at `/soundboard`. Tap a tile to play its sound;
"Play all" plays the board in order and can be stopped. Parents add, rename,
reorder and delete sounds from "Edit sounds".

Everything for it lives in this folder, with thin route files in
`src/app/soundboard/` and `src/app/api/soundboard/`. The only edits to
upstream files are the nav entry in `src/lib/constants/navItems.ts` and its
label in `src/i18n/messages/{en,de}.json`.

## Storage

No database table. Sounds are files under `<data root>/sounds/` (`./data/sounds`
with Docker Compose, `/data/sounds` in the Home Assistant add-on), with a
`sounds.json` manifest beside them that holds names, emojis and board order.
Override the folder with `PRISM_SOUNDS_ROOT`.

Uploads are checked by their first bytes (MP3, OGG, WAV, M4A, WebM), capped at
5 MB, and stored under a UUID file name.

## Starter sounds

On first run, if `public/soundboard/starter/starter.json` exists, its sounds are
copied onto the board once:

```json
[{ "file": "dog.ogg", "name": "Dog", "emoji": "🐶", "credit": "CC0, by … on freesound.org" }]
```

Deleting every sound afterwards does not bring them back.
