# Credits

Prism is built on work other people gave away. This page credits it, and for
the emoji artwork it is also a licence obligation rather than a courtesy.

The full licence texts ship with Prism: `NOTICE` and `third-party/` are inside
the container image as well as the repository.

## Emoji artwork — Twemoji

Emoji are drawn with the **Twemoji** graphics rather than left to the device,
so a birthday cake looks the same on the kitchen display, a phone and a cheap
kiosk stick — many of which have no colour emoji font at all.

- Copyright © 2014–2021 Twitter, Inc and other contributors
- Copyright © 2022–present Jason Sofonia & Justine De Caires
- Graphics licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Code licensed under the MIT License
- Source: <https://github.com/discord/twemoji>

The graphics are used unmodified. CC-BY requires attribution from anyone
redistributing them, which includes anyone running or forking Prism.

## Typeface — Inter

- Copyright © 2016 The Inter Project Authors
- [SIL Open Font License 1.1](https://openfontlicense.org/)
- Source: <https://github.com/rsms/inter>

Self-hosted from your own instance. Prism never asks a third-party font host
for it, so a display on a private network renders the same as one online.

## Emoji font — Noto Color Emoji

- Copyright 2021 Google Inc.
- [SIL Open Font License 1.1](https://openfontlicense.org/)
- Source: <https://github.com/fontsource/font-files>

A fallback for clients with no emoji font of their own. Split by unicode-range
so a display downloads only the ranges it actually draws.

## Star data: d3-celestial

- Copyright © 2015, Olaf Frohn
- BSD 3-Clause License
- Source: <https://github.com/ofrohn/d3-celestial>

The screensaver's night sky uses its star positions (from the XHIP Hipparcos
compilation), constellation lines (from the IAU charts) and Milky Way outlines
(from the Milky Way Outline Catalog by Jose R. Vieira), trimmed to what a
screen across a room can show.

## Aurora forecast: NOAA Space Weather Prediction Center

- Public domain (a work of the US government)
- Source: <https://www.swpc.noaa.gov/products/aurora-30-minute-forecast>

When switched on, the night sky's aurora line comes from the OVATION model's
short-range forecast. The server fetches it; nothing is bundled.

## Soundboard starter sounds: Freesound

The six animal sounds a new Soundboard starts with are recordings from
[Freesound](https://freesound.org), each released by its author under
[Creative Commons 0](https://creativecommons.org/publicdomain/zero/1.0/).
CC0 asks for no attribution; they are credited here anyway. Each was trimmed,
converted to mono MP3 and loudness-normalised.

- Dog: [Dog bark.wav](https://freesound.org/people/sadc0415/sounds/236967/) by sadc0415
- Cat: [cat meow](https://freesound.org/people/tuberatanka/sounds/110011/) by tuberatanka
- Rooster: [Rooster - Crow 3 - 96kHz.wav](https://freesound.org/people/JarredGibb/sounds/233167/) by JarredGibb
- Duck: [single quack from a duck](https://freesound.org/people/Mikes-MultiMedia/sounds/418509/) by Mikes-MultiMedia
- Cow: [Cow moo #1](https://freesound.org/people/spurioustransients/sounds/513559/) by spurioustransients
- Sheep: [Sheep bleating](https://freesound.org/people/zachrau/sounds/362283/) by zachrau

## Prism itself

Prism is licensed under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/).
That covers Prism's own code; the assets above keep their own, more permissive
licences, and bundling them places no condition on Prism.
