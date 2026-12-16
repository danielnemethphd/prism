# Soundboard

A page of big buttons that play short sounds, for small children to tap. It
starts with six farm animals, and a parent can add the family's own sounds.

## Use it

Open **Soundboard** from the dock or from **More**. A new install starts with
the page hidden; turn it on in **Settings > Features**.

- **Tap a tile** to play its sound. Quick taps on several tiles overlap, the
  way a soundboard should.
- **Play all** plays every sound in board order, one after another. **Stop**
  ends it.
- **The volume slider** beside Play all is the master volume for this screen.
  It is kept in the browser, so a kitchen display and a phone each keep their
  own, and moving it also changes a sound that is already playing.
- **A keyboard** plugged into the screen plays a sound when its shortcut key is
  pressed. A tile with a key shows it in its corner. Keys do nothing while
  someone is typing in a text box, while a window such as Edit sounds is open,
  or with Ctrl, Alt or Cmd held down.
- **Edit sounds** is for a parent and asks for a parent's PIN. It adds a sound
  from a file, renames a sound or changes its emoji, moves a sound up or down
  the board, and deletes a sound. Each sound also has its own **volume** slider,
  for evening out a loud rooster and a quiet cat, and a **Key** box for its
  shortcut: one letter or digit, used by one sound at a time. Clear the box to
  remove the shortcut.

A sound plays at its own volume times the master volume. iPhones and iPads do
not let a web page set the volume, so there both sliders have no effect and the
device's own volume buttons apply.

A sound can be an MP3, OGG, WAV, M4A or WebM file of up to 5 MB. Prism checks
the start of the file rather than its name, so a renamed file that is not audio
is refused.

## Starter sounds

On the first visit, the board is filled with six animal sounds bundled with
Prism: a dog, a cat, a rooster, a duck, a cow and a sheep. They are Creative
Commons 0 recordings from Freesound, listed in
`public/soundboard/starter/CREDITS.md` and on the [credits page](../credits.md).
They are copied onto the board once. A household that deletes them does not get
them back.

## Where the sounds are kept

The sounds are files in the `sounds` folder inside Prism's data folder, with a
`sounds.json` file beside them that holds each sound's name, emoji, volume,
shortcut key and place on the board. That is `./data/sounds` with Docker Compose and `/data/sounds` in the
Home Assistant app. Nothing is stored in the database.

`PRISM_SOUNDS_ROOT` moves the folder elsewhere. If Prism cannot write to the
data folder, adding a sound says so and points to "Photo or avatar uploads
return a 500" in the install guide, which has the fix.
