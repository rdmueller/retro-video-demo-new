# PRESS START — From Pong to Open Worlds

A three-minute film about fifty years of video games, rendered live in your browser.
One unbroken journey leads from a single bouncing dot in 1972 to a golden-hour open world of today.
Every frame is computed in real time, and every sound is synthesised on the fly.

**▶ Watch it: https://raifdmueller.github.io/retro-video-demo/**

## What you will see

| Year | Era | How it is made |
|------|-----|----------------|
| 1972 | The First Bounce | A deterministic paddle rally on a warming CRT. The court finally rotates, and the left paddle becomes the cannon of the next era. |
| 1978 | The Arcade Invasion | A marching alien formation with a colour-overlay cabinet look, eroding bunkers and a UFO. |
| 1980 | Lines of Light | A first-person wireframe world drawn like a vector monitor. |
| 1985 | 8-Bit Adventures | A side-scroller whose level is generated from the hero's jump script, so every jump lands. |
| 1991 | The 16-Bit Golden Age | The same world at twice the pixel density: Scale2x-remastered sprites and parallax layers. |
| 1992 | Faking the Third Dimension | A Mode 7 race on a flat, textured plane. |
| 1993 | Polygons Arrive | Flat-shaded mountains rise out of that plane at 15 frames per second. |
| 1996 | Textured Worlds | Wobbling vertices, affine texture warping, dithering and fog. |
| 2001 | The Cinematic Age | Smooth textures, lens flares and letterboxing. |
| 2007 | High Definition | Shadows, bloom and the brown-and-bloom grade, up into the clouds. |
| 2020s | Worlds Without Edges | Wind-swept grass, real-time reflections, sky lighting and a sunset over the valley. |

From 1992 onward, everything happens in **one** landscape and **one** continuous camera flight.
Only the rendering technology changes around it.

The soundtrack carries a single leitmotif through every era: square-wave beeps, NES pulse channels, 16-bit FM synthesis, a 90s breakbeat and finally a full orchestra in D major.
Sound effects come from the same simulations that drive the pictures, so every bounce, step and jump stays in sync.

## Controls

| Key | Action |
|-----|--------|
| `Space` / `K` | Play / pause |
| `←` / `→` | Back / forward 5 seconds |
| `N` / `P` | Next / previous era |
| `F` | Fullscreen |
| `M` | Mute |

You can also click the timeline: each tick marks the start of an era.

## Run it locally

The film is a static site with no build step. Serve the folder with any web server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.
Add `?t=SECONDS` to render a single still frame, for example `?t=160`.

## How it is built

- `js/timeline.js` defines every era: when it starts, how it hands over to the next era, its caption and its display look.
- `js/compositor.js` mixes two scenes with era-typical transitions (mosaic, SNES spin, wipe, dissolve). It then emulates the display of the time: CRT curvature, scanlines, shadow mask, bloom, tone mapping, dithering and letterboxing.
- `js/scenes/` holds the 2D eras, drawn with Canvas 2D at their native resolutions.
- `js/world/` holds the 3D world (three.js): an analytic terrain plus six rendering stages, from a Mode 7 plane to physically based lighting.
- `js/audio/` renders the score with the Web Audio API in an `OfflineAudioContext`. This makes the sound seekable and sample-accurate.

All simulations are deterministic, so you can scrub to any moment and see exactly the same frame.

## Credits

Everything here is original and procedural: no sprites, models, textures, fonts or samples from existing games.
The era scenes pay homage to genres and techniques, not to specific titles.

- [three.js](https://threejs.org/) (MIT license, see `vendor/THREE-LICENSE`), including its `Sky`, `Water` and `Lensflare` add-ons.
- Fonts from Google Fonts: Press Start 2P, VT323, Orbitron, Inter.
