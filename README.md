# One prompt, two films — from Pong to open worlds

Two AI models received the same request: show, in one clean transition from the first Pong to today's open-world games, how video games evolved.
Each built a three-minute film that renders live in the browser. No video files, no downloaded assets: every pixel and every sound is computed by code.

**▶ Watch both: https://rdmueller.github.io/retro-video-demo-new/**

| Film | Model | Idea |
|------|-------|------|
| [`opus/` — PRESS START](https://rdmueller.github.io/retro-video-demo-new/opus/) | Claude Opus 5.5 | Eleven eras as a sequence of scenes. From 1992 on, one landscape and one camera flight while the rendering technology changes. |
| [`fable/` — PLAYER ONE](https://rdmueller.github.io/retro-video-demo-new/fable/) | Claude Fable 5.2 | One hero for the whole film: the Pong ball. Every transition happens inside the game world. |

The first film is unchanged apart from its new folder and the shared `vendor/` path.

## PLAYER ONE — a dot grows up

The film follows a single protagonist through fifty years of technology:

| Time | Era | What happens |
|------|-----|--------------|
| 0:02 | 1972 | A dot between two paddles, on an RF-fed black-and-white TV. |
| 0:18 | 1976 | The net turns into a wall of bricks, coloured by cellophane strips. The dot breaks out. |
| 0:26 | 1978 | The bricks come alive. The dot docks onto the paddle and becomes a cannon. |
| 0:42 | 1980 | Four survivors gain colour and hunt the dot through a maze. |
| 0:58 | 1985 | The dot leaves through the tunnel. The screen scrolls for the first time, and the dot grows a body. |
| 1:14 | 1991 | A chip triggers an upgrade wave: the same world in 16 bits, at sunrise. |
| 1:30 | 1993 | Through the hero's eyes: a software raycaster with doors, sprites and torch light. |
| 1:46 | 1996 | Out of the dungeon into the third dimension: tile textures, wobbling vertices, fog. |
| 2:00 | 2001 | The fog recedes. Bigger worlds, smoother shapes. |
| 2:12 | 2007 | A leap off the ledge. High definition, bloom and haze. |
| 2:26 | 2020s | Eroded mountains, forests, reflections, cloud shadows. A time-lapse sunset on a cliff. |
| 3:06 | Coda | Night falls. Among the stars, a dot bounces between two paddles. |

### How it differs technically

- **Choreography first.** The Pong rally, the brick wall, the alien march, the maze chase and the platform level are planned, not simulated freely. Every impact lands on a 120 BPM grid, so for the first minute the games *are* the music.
- **Transitions inside the world.** Generation changes are triggered by the hero and spread as a wave: a circle in 2D, a sphere in world space in 3D. Both generations render with the same camera, and a per-pixel distance stored in the alpha channel decides which one is visible.
- **A real raycaster.** The 1993 act casts rays through a grid map in JavaScript at 320×200: textured walls, sliding doors, floor casting, depth-sorted sprites and per-cell light.
- **A landscape from one function.** The 3D acts share an analytic height function with derivative-damped fractal noise, shaped around the hero's journey. The modern shader adds soft shadows by marching the height map, aerial perspective, cloud shadows and mountain reflections in the lake.
- **A display for every era.** The post pipeline emulates the screen as well: RF ghosting and line jitter in 1972, shadow mask and scanlines in the arcade, VGA in 1993, dithering in 1996. All parameters change continuously.

### Source layout

```
fable/js/film.js            timeline, captions, display looks
fable/js/post.js            display emulation (CRT, bloom, grade)
fable/js/acts/arcade.js     1972-1980: Pong, bricks, invaders, maze
fable/js/acts/scroller.js   1985 and 1991: side-scroller with upgrade wave
fable/js/acts/dungeon.js    1993: the raycaster
fable/js/acts/world/        1996-today: terrain, shaders, hero, camera
fable/js/audio/             synthesizer, score, audio engine
```

## Controls (both films)

| Key | Action |
|-----|--------|
| `Space` / `K` | Play / pause |
| `←` / `→` | Back / forward 5 seconds |
| `N` / `P` | Next / previous era |
| `F` | Fullscreen |
| `M` | Mute |

## Run it locally

The site is static and has no build step:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Add `?t=SECONDS` to a film's URL to render a single still frame.

## Credits

Everything is original and procedural: no sprites, models, textures, fonts or samples from existing games. The scenes pay homage to genres and techniques, not to specific titles.

- [three.js](https://threejs.org/) (MIT license, see `vendor/THREE-LICENSE`). The first film also uses its `Sky`, `Water` and `Lensflare` add-ons.
- The first film loads fonts from Google Fonts. The second film has no external requests.
