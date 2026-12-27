# Films computed in the browser

Seven films that render live in the browser. No video files: every picture is computed by code while you watch.

**▶ Watch them: https://rdmueller.github.io/retro-video-demo-new/**

| Film | Model | Idea |
|------|-------|------|
| [`opus/` — PRESS START](https://rdmueller.github.io/retro-video-demo-new/opus/) | Claude Opus 5.5 | From Pong to open worlds: eleven eras as a sequence of scenes. From 1992 on, one landscape and one camera flight while the rendering technology changes. |
| [`fable/` — PLAYER ONE](https://rdmueller.github.io/retro-video-demo-new/fable/) | Claude Fable 5.2 | The same prompt, a second take: one hero for the whole film, the Pong ball. Every transition happens inside the game world. |
| [`resolution/` — RESOLUTION](https://rdmueller.github.io/retro-video-demo-new/resolution/) | Claude Opus 5.6 | The same prompt, a third take: one unbroken camera shot. A single lit square doubles until nobody sees the squares, and from far enough away the planet is one square again. |
| [`nextpoint/` — NEXT POINT WINS](https://rdmueller.github.io/retro-video-demo-new/nextpoint/) | Claude Opus 5.6 | The same prompt, a fourth take, this time a story: a father, a daughter and one match that takes fifty years. Every era looks the way it did then. |
| [`lies/` — TEN BEAUTIFUL LIES](https://rdmueller.github.io/retro-video-demo-new/lies/) | Claude Opus 5.6 | The same prompt, a fifth take, narrated in English and German: ten classics everybody knows, and the tricks with which each of them fools your eye. 17 minutes. |
| [`beam/` — ONE LINE AT A TIME](https://rdmueller.github.io/retro-video-demo-new/beam/) | Claude Fable 5.2 | A narrated explainer (English and German): how an Atari 2600 paints a picture without a frame buffer, and why its pixels are wide and thin. |
| [`talk/` — FROM SPEC TO FEATURE](https://rdmueller.github.io/retro-video-demo-new/talk/) | Claude Opus 5.6 | A conference talk (German and English) as a narrated film, and as a stage that waits for the speaker's click: spec-driven agentic coding with semantic anchors. |

The first five films answer one prompt: show, in one clean transition from the first Pong to today's open-world games, how video games evolved.
The sixth answers a second prompt: explain how an Atari 2600 builds a picture without a graphics card.
The seventh answers a third: prepare two talks, for JavaLand and JCON, as a film.

## TEN BEAUTIFUL LIES — how ten classics fool your eye

No machine could do what its games seem to show. So the people who built them cheated. In the dark each game runs as you remember it; then the light goes on, and the trick stands on the table as a model. Then the light goes on once more, because every game has a second one. 17 minutes (16 in English), in chapters: `N` and `P` jump from game to game.

The table names the main sources. The page [Sources](https://rdmueller.github.io/retro-video-demo-new/lies/sources.html) lists them statement by statement, in English and German, and marks what the film works out for itself.

| Year | Game | The lie | What is really going on | Source |
|------|------|---------|-------------------------|--------|
| 1972 | Pong | There is no ball | No processor, no program. The ball is a counter that runs slightly out of step with the television. | [IEEE Spectrum](https://spectrum.ieee.org/pong), [Falstad](https://www.falstad.com/pong/) |
| | | The paddle has eight parts | Each part sends the ball off at its own angle. A flaw in the circuit keeps the paddle from the top. | [Wikipedia](https://en.wikipedia.org/wiki/Pong) |
| 1978 | Space Invaders | Nobody programmed the panic | One invader moves per picture. Fewer invaders, shorter rounds. | [Computer Archeology](https://www.computerarcheology.com/Arcade/SpaceInvaders/Code.html) |
| | | The color is foil | A black-and-white screen, strips of cellophane, a plastic moon and a half-transparent mirror. | [Wikipedia](https://en.wikipedia.org/wiki/Space_Invaders) |
| 1980 | Pac-Man | There is no plan | Four target squares, and at every crossing the exit that is nearest to them. | [The Pac-Man Dossier](https://pacman.holenet.info/) |
| | | The mercy is a clock | Seven seconds in the corners, twenty seconds of hunt. In level 256 a counter of eight bits runs over. | [The Pac-Man Dossier](https://pacman.holenet.info/) |
| 1984 | Tetris | Nothing falls | A table of 10 × 20. Erase, test, write one row lower. | [Tetris Wiki](https://tetris.wiki/Tetris_(Electronika_60)) |
| | | It falls on in your head | 17 of 27 people saw pieces as they fell asleep, three of them without remembering the game. | [Scientific American](https://www.scientificamerican.com/article/tetris-dreams/) |
| 1985 | Super Mario Bros. | The road is a belt | 40 KB: the bush is a green cloud. The level is a loop two screens long, repainted where nobody looks. | [Iwata Asks](https://www.nintendo.com/en-gb/Iwata-Asks/Super-Mario-Bros-25th-Anniversary/Vol-5-Original-Super-Mario-Developers/4-Designing-Levels-Together/4-Designing-Levels-Together-212908.html) |
| | | The world is a list | Two bytes for each thing. Some lists are used twice: 5-3 is 1-3. | [Disassembly](https://gist.github.com/1wErt3r/4048722), [Super Mario Wiki](https://www.mariowiki.com/World_5-3_(Super_Mario_Bros.)) |
| 1992 | Super Mario Kart | The road is flat | One picture, turned and scaled anew for every line of the screen. | [SNESdev Wiki](https://snes.nesdev.org/wiki/Mode_7_transform) |
| | | Even the jump is painted | The driver slides up the picture, the shadow stays. A second chip in the cartridge does the sums. | [Wikipedia](https://en.wikipedia.org/wiki/List_of_Super_NES_enhancement_chips) |
| 1993 | Doom | The building is a floor plan | Walls are lines with a floor and a ceiling height. A tree of cuts gives the order from near to far. | [Wikipedia](https://en.wikipedia.org/wiki/Doom_engine), [Two-Bit History](https://twobithistory.org/2019/11/06/doom-bsp.html) |
| | | The monsters are photos | Clay models, photographed from up to eight sides. | [Wikipedia](https://en.wikipedia.org/wiki/Development_of_Doom), [MCV](https://www.mcvuk.com/models-from-hell-how-practical-maquettes-defined-the-original-doom) |
| 1996 | Super Mario 64 | The ball is cardboard | Iron balls and trees are flat pictures that always turn towards you. | [Super Mario Wiki](https://www.mariowiki.com/Gallery:Super_Mario_64) |
| | | The camera is somebody | A cameraman on a cloud. You can see him in the mirror of the castle. | [Super Mario Wiki](https://www.mariowiki.com/Lakitu_Bros.) |
| 2001 | Grand Theft Auto III | The city is a bubble | Only the blocks around you exist. Five per cent more drag gave the disc time to deliver the rest. | [Hackaday](https://hackaday.com/2024/04/27/how-additional-aerodynamic-drag-helped-make-gta-iii-work-on-ps2) |
| | | The bends are brakes | A straight road was too fast for the disc, so the streets were rebuilt. The airplane is slow for the same reason. | [80 Level](https://80.lv/articles/gta-3-developer-explained-why-he-had-to-slow-players-down/), [GTA BOOM](https://www.gtaboom.com/gta-untold-5-why-the-dodo-is-the-only-plane-you-could-fly-in-gta-iii-f75d) |
| 2022 | The Witcher 3 (new version) | The pixels are guessed | With every trick switched on, seven of eight pixels come from a neural network. | [NVIDIA](https://www.nvidia.com/en-us/geforce/news/dlss3-ai-powered-neural-graphics-innovations/) |
| | | The network looks back | Pixels of the last picture are used again, moved to where the game says they went. | [Wikipedia](https://en.wikipedia.org/wiki/Deep_learning_super_sampling) |

### How it is made

- **The tricks are real.** The film does what it explains: a circuit of counters for 1972, one invader per picture, four ghosts with their four rules, a map turned line by line, a floor plan cut into a tree of 25 pieces, a meadow with cardboard trees, a clay monster photographed from eight sides, motion vectors measured on the island of today. The model on the table and the picture on the screen read the same data.
- **The pictures are new.** The games are named, their figures and graphics are not used. Everything is drawn for this film in the style of its time.
- **The narration drives the clock.** `lies/js/script.js` holds the text in both languages with cue marks, as in the explainer. Every event hangs on a cue, so switching language keeps your place.
- **One tune for ten machines.** In the dark each machine plays with what it had: three tones, four notes, two pulses and a triangle. When the light goes on, a small band takes over. The music is computed chapter by chapter while the film runs, and game sounds come from the same simulation as the picture.

```
lies/js/script.js          narration in two languages, with cues
lies/js/scenes/            one file per game, and the wall of ten screens
lies/js/scenes/more/       the second trick of each game
lies/js/gfx/studio.js      the studio: lamp, shadows, glowing screens
lies/js/gfx/little.js      a small 3D machine for the pictures of 1996 and 2001
lies/js/gfx/fjord.js       the open world of today: the island of RESOLUTION
lies/js/heard.js           what can be heard of the games
lies/js/score.js           the music
lies/js/sources.js         the facts and where they come from
```

## NEXT POINT WINS — a match that takes fifty years

Ten all, next point wins. Then it is bedtime, the television goes off, and the daughter keeps the ball. The rules of each era tell why the match stays unfinished:

| Time | Era | Picture | What the rules say |
|------|-----|---------|--------------------|
| 0:00 | 1972 | Black and white | Two paddles need each other. |
| 0:32 | 1978 | 224 × 256, one bit | He is the shield in front of her, and she outgrows it. |
| 0:50 | 1980 | 224 × 288, 16 colours | One maze, two timetables. They miss each other at every corner. |
| 1:05 | 1985 | 256 × 240, 25 colours | The world scrolls one way only, and he is not fast enough. |
| 1:32 | 1991 | 256 × 224, 256 colours | On the world map she is an aeroplane, and "Later" is a menu item. |
| 1:50 | 1996 | 320 × 240, 3D | Split screen at Christmas. His half never presses start. |
| 2:10 | 2004 | 1024 × 768 | He is online, she is not. |
| 2:35 | Today | Open world | They meet, and the match goes on. |

### How it is made

- **The old screens are computed at their old size.** 1972 to 1996 are drawn pixel by pixel on the CPU, with the resolution and palette in the table; 1996 has its own software rasteriser with vertices that snap and textures that warp, as they did then. One shader turns the pictures into a tube with scan lines, glow and the reflection of the two people in front of it.
- **The last court is the first one.** The meadow uses the coordinates of 1972 at six centimetres per pixel. When the camera looks straight down, the world and the first picture coincide.
- **The melody is a conversation.** She has the first half of every bar, he has the second. Whoever is missing in the picture is missing in the music.
- **It does not end.** After the last bar the match goes on until you leave.

```
nextpoint/js/story.js      the dialogue
nextpoint/js/scenes/       one file per era
nextpoint/js/raster.js     3D as in 1996
nextpoint/js/tube.js       the television
nextpoint/js/valley.js     the court and the players of today
nextpoint/js/score.js      the music
```

The open world and the maths come from `resolution/`, the sans-serif fonts from `beam/`.

## RESOLUTION — one shot, one square

The camera never cuts. What changes is the number of things the picture is made of, and a counter in the corner says how many there are:

| Time | Era | What happens |
|------|-----|--------------|
| 0:00 | 1972 | One lit square between two paddles. The camera tilts, and the flat picture turns out to be a room with a floor. |
| 0:26 | 1978 | The square is smashed upwards and doubles twelve times. The 4,096 cubes become a swarm. |
| 0:45 | 1980 | The fallen cubes build a maze. The camera drops into it and follows the chase. |
| 1:02 | 1985 | The maze folds up and turns into a side-scrolling world. |
| 1:24 | 1991 | Every cube splits in eight. |
| 1:37 | 1996 | The camera swings behind the hero. The world restarts from 4,096 blocks of land. |
| 1:55 | 2004 | A leap off the plateau. With every bar the terrain halves its cells, and light, water, forest and clouds arrive. |
| 2:08 | Today | A glide through an aqueduct, over a village and up to a lighthouse at sunset. |
| 2:44 | Coda | The camera climbs through the clouds into a moonlit night. The resolution halves with every step until the planet is a single square: the first frame of the film. |

### How it is made

- **No library, no assets.** `resolution/js/gfx/` is a deferred renderer written for this film on plain WebGL 2: ambient occlusion, a light field for glowing cubes, a precomputed atmosphere, screen-space reflections with a height-field ray as fallback, temporal anti-aliasing, depth of field, bloom and a film tone curve.
- **An island from rain.** The landscape is a height map of 1024 × 1024 cells, shaped by simulated droplets that carve and deposit. Terrain tiles refine towards the camera; the same mechanism draws the 4,096 blocks of 1996.
- **Everything is a function of time.** `film.state(t)` returns the whole picture for any moment, so every seek is exact.
- **The score is computed, too.** Three workers calculate the music sample by sample while the page loads. One theme passes through square waves, FM voices and a synthetic orchestra. It leans on an open fourth that resolves only on the last square.
- **It adapts.** A short measurement at the start picks the render size; during playback the film lowers it if the machine falls behind.

```
resolution/js/time.js       bars, beats, eras
resolution/js/film.js       camera, light, state of the picture at time t
resolution/js/gfx/          the renderer
resolution/js/acts/         the cube eras, the hero, the flight path
resolution/js/world/        island, forest, grass, clouds, buildings, planet
resolution/js/score.js      the music
resolution/js/player.js     clock and sound
```

## ONE LINE AT A TIME — how an Atari 2600 paints a picture it cannot remember

The console has 128 bytes of RAM. Its picture has 30,720 pixels. The film explains where the picture comes from:

| Chapter | What it shows |
|---------|---------------|
| 128 bytes | The puzzle: one bit per pixel would need thirty times the memory the machine has. |
| The television | One beam, 262 lines, 60 pictures a second. Down the screen the TV fixes a grid; across it there is none. |
| No frame buffer | The TIA holds a handful of registers: enough to describe exactly one line. |
| 160 color clocks | The pixel clock is the TV's color carrier. The playfield has 20 bits: four color clocks per bit. |
| The program paints | The kernel: a loop that waits for the beam (`WSYNC`) and sets up each line. |
| 76 cycles | The processor runs at a third of the pixel clock: one cycle is three pixels of beam travel. |
| The shape of a pixel | Wide because of the chip, thin because of the television: a brick of about 7 : 1. |
| Position is timing | No X register: a sprite starts where the beam is when the program strobes `RESP0`. |
| A trick for high resolution | Fine things are small (a sprite: 8 pixels) and wide things are coarse (the playfield). The 48-pixel sprite is both: two players, three copies each, and six bytes written per line while the beam passes through the copies. Pixels one color clock wide, with a color per line. Such a picture needs more bytes than the machine has RAM, which is where memory add-ons like the Supercharger (6,272 bytes) come in. From here on the film's program carries the boat as its logo, bottom right. |
| The whole frame | The program even generates the TV's sync: 3 + 37 + 192 + 30 lines, counted by itself. |
| What 128 bytes hold | A second program, a small maze game: the walls are in ROM, the pellets are 20 bytes of RAM, one bit each. Five figures share two sprites, so the chasers flicker. |

### How it is made

- **The picture is real.** `beam/js/vcs/` contains a small 6507 CPU, a TIA and an assembler. The film assembles four programs when it starts and runs them one color clock at a time. What you see on the tube is their output; what the code panels highlight is the instruction that was running at that beam position.
- **The programs run elsewhere too.** `beam/sunset.bin`, `beam/sunset-signed.bin` (the same picture with the logo), `beam/maze.bin` and `beam/banner.bin` are the film's programs as 4K cartridge images (the `.asm` files next to them are their sources). All were run unchanged in MAME 0.264. The emulator's picture and the film's own simulator agree in all 30,720 pixels, apart from the palette; for the maze game that includes the playfield registers being rewritten in the middle of each line, for the banner and the logo the sprite registers rewritten while their copies are being drawn.
- **Slow motion is honest.** The tube shader computes how old each point of phosphor is, so one model covers the eye's view and a beam crawling at a millionth of its speed. The film states the slow-motion factor on screen.
- **The narration drives the clock.** `beam/js/script.js` holds the text in both languages with cue marks. `beam/tools/narrate.mjs` sends it to ElevenLabs, stores one MP3 per take and writes `beam/js/timing.js` with the time of every cue. Every visual event hangs on a cue, so both languages stay in sync although they differ by almost a minute. Switching language keeps your place.

```
beam/js/script.js           narration in two languages, with cues
beam/js/timing.js           generated: take lengths and cue times
beam/js/vcs/                assembler, 6507, TIA, and the three cartridges: sunset, maze, banner
beam/js/machine.js          runs the programs, records traces and registers
beam/js/gfx/crt.js          the picture tube: beam, scan lines, phosphor
beam/js/gfx/ink.js          drawing tools for the diagrams
beam/js/chapters/           the twelve chapters
beam/tools/narrate.mjs      text to speech, cue timing, verification by transcription
beam/tools/buildrom.mjs     writes the cartridge images and their sources
```

To change the narration, edit `beam/js/script.js` and run the tool with your own key:

```bash
ELEVENLABS_API_KEY=... node beam/tools/narrate.mjs --verify
```

Only changed takes are synthesised again. `--verify` transcribes each new take and compares it with the script.

## FROM SPEC TO FEATURE — a talk as a film and as a stage

Spec-driven agentic coding with semantic anchors, for JavaLand (2 March 2027) and JCON Europe (29 April 2027). A talk about AI is submitted half a year before it is given, and tools do not wait that long. So this one asks what you can still rely on when everything drifts. Three things hold for every model: it knows the methods, so a name is enough (**semantic anchors**). It does not know you, so write down what your words mean in every project (**semantic contracts**). It makes mistakes, fewer and fewer, so check them (**correction loops**). The example is a library that lends chainsaws.

One page, two ways to use it:

- **Film.** Twenty-seven minutes in German, twenty-six in English, narrated by Ralf ex Machina, the cloned voice of the speaker, with music. `T` switches music and sounds off, the voice stays.
- **Stage.** The same scenes, but each one waits for a click, the speaker talks, and the machine talks back. There are four versions:

| Version | Link | Scenes | Plan | Slot |
|---|---|---|---|---|
| Long, for JavaLand | `?stage=long` | 34 | 95 min | 100 min |
| Long, with the clock | `?stage=long-clock` | 32 | 91 min | 100 min |
| Short, for JCON | `?stage=short` | 24 | 40 min | 45 min |
| Short, with the clock | `?stage=short-clock` | 24 | 40 min | 45 min |

`&lang=en` starts in English. The film and the long version show the whole way with the chainsaw: the spec, the test that fails, the feature, the checks, and old code that never had a spec. The versions with the clock play a second small program through, from the first question to the green test, including the crash demo. The start page has a switch for it. The minutes are calculated from the recordings and the notes (`talk/js/plan.js`), not rehearsed. Where a title would give the answer away, it asks first.

The version before this one is still there to compare: [`talk-v1/`](https://rdmueller.github.io/retro-video-demo-new/talk-v1/).

**A dialogue on stage.** Ralf ex Machina interrupts the false ending, claims three times to be done, and insists that it always sticks to the rules, almost always. The speaker says a sentence and clicks, the machine answers; a click while it is talking cuts it short. Pictures that move have their sounds, there is no music. `T` switches all of it off, and the clicks for the machine disappear with it. The lines are in `talk/js/dialog.js`.

**Your time on stage.** Enter the end of your slot on the start page, on stage with `E` and four digits, or in the link as `&end=14:45`. The speaker's window then counts to that end and says how much time you have to spare or how much to cut: a late start does not move the next speaker. Without an end it counts from your first click.

The slide has a small sign for you next to its number: a dot means keep going, fast forward with a 3 means that three minutes have to go, pause with a 3 means that you are three minutes ahead and can slow down. The time for questions is not counted as ahead. `U` hides the sign.

| Key on stage | Action |
|--------------|--------|
| `→` / `←`, `Space`, page keys of a presenter | Next / previous step |
| `N` / `P` | Speaker's guide in the page / in a window of its own, with the plan and your time |
| `O` | Overview, click a scene to jump there |
| `U` | Hide or show the sign for your pace |
| `E`, then `1445` | The end of your slot is 14:45. `E` and `Enter` forgets it |
| `T` / `C` | Dialogue and sounds on or off / captions for the machine |
| `V` | The machine speaks this scene, as in the film |
| `B` / `F` / `L` | Black / fullscreen / language |

**The live demo** is one field in every version except the short one with the clock. Type a term from the audience and press `Enter`: [claude.ai](https://claude.ai) opens with the question filled in. Send it, tap the sound wave symbol, and Claude tells the room. Without a network, `Enter` shows 18 recorded runs per term instead. `Esc` leaves the field, so that the keys above work again.

**The crash demo** belongs to the versions with the clock. It is a small Java program, `crash-demo.jar`, linked from the guide and from *To take home*. It runs two clocks that the same model wrote, one without a spec and one with it, each in a process of its own. The space bar starts both, kills them (`kill -9`) and launches them again: one is back at 45:00, the other goes on. The slide plays a recorded run, in case Java fails on stage. `sh talk/crash/build.sh` builds the file. It is in the repository, with its sources inside, and a test checks that they are up to date.

**The speaker's guide** has an example, a question for the room, a bridge, a story of the speaker's own or an idea for one, and something to drop for each scene. The plan has time for some of the questions and stories, the others are marked as spares. The stage shows the guide with `N` and `P`, the page [Speaker's guide](https://rdmueller.github.io/retro-video-demo-new/talk/guide.html) in one piece, with a checklist for the demo.

Circles are handles: drag them to move the noise or the initial error.

**Without a network:** the page [To take home](https://rdmueller.github.io/retro-video-demo-new/talk/take-home.html) saves the whole talk as one file. `node talk/tools/bundle.mjs` writes the same file to `talk/dist/`.

### What is real

- **The run and the interviews.** `Implement UC-3.` is a recorded run of Claude Code, one of ten, and the test on the slide is the one it wrote. The fifteen interviews in which the model asks about the missing rule, and the fifteen with the purpose, are in `talk/data/interview`.
- **The measurements.** Ten models from six vendors, nine prompts, three runs each. The prompts and the counting are code in [`talk/evals/`](talk/evals/README.md), all 270 answers are in `talk/data/`, and a test compares them with the numbers on the slides. More evals ask whether rule and check have to agree, what the tool already brings along, how many tokens a contract costs, what a single contract does, whether the results get better with one (in our small tasks they do not), and whether a different wording helps (sometimes).
- **The twenty runs** of four frameworks and plain Claude Code are the speaker's own measurement and not published.
- **The clock.** `talk/example/` is the Java project as the workflow left it: interview, spec, ADRs, code, 121 tests, the records of three reviews. The stage quotes from these files.
- **The sources.** [Sources and raw data](https://rdmueller.github.io/retro-video-demo-new/talk/sources.html) lists them statement by statement and says what the film simplifies. [To take home](https://rdmueller.github.io/retro-video-demo-new/talk/take-home.html) has the project file, the prompts and the anchors.

### How it is made

Every scene is a function of the seconds since each of its cues. In the film the narration fires the cues, on stage the click does, so there is one set of scenes and both can run backwards. The red thread is one line of 200 points that every scene only bends into shape.

The music is computed in the browser, from the same cues. Its tune breaks off at the false ending and only reaches its last chord with the last words of the film. Where the channel is noisy, notes come out wrong. A sound is only there when something in the picture moves, and the music stays 15 dB or more below the voice. The stage has no music. It plays the sounds of a cue when the speaker clicks, taken from the same score.

```
talk/js/script.js           narration in two languages, with cues
talk/js/clock.js            the text of the scenes with the clock
talk/js/dialog.js           what the machine says on stage, and the sentence of the speaker before it
talk/js/scenes/             the scenes; deep.js and harness.js hold those that only the stage shows
talk/js/notes.js            the speaker's guide and the minutes; guide.js shows it as a page
talk/js/plan.js             how long each scene needs, checked against the plan
talk/js/sets.js             which scenes each stage shows, and what the speaker says instead of the narrator
talk/js/engine.js           scenes, transitions, handles
talk/js/thread.js           the red thread
talk/js/world.js            boats, sea and anchors (three.js); places.js has the library and the road
talk/js/score.js            music and sounds of the film
talk/js/sound.js            plays narration, score, and on stage the lines and sounds of a click
talk/js/data.js             the results behind the strips and dots
talk/evals/                 the evals: prompts, runs, counting
talk/js/stage-clock.js      the clock on the slides, checked against the examples in the specification
talk/js/crash-log.js        a recorded run of the crash demo, played by the slide
talk/crash/                 the crash demo: two answers of the measurement, unchanged, and the window around them
talk/js/bundle.js           packs the talk into one file, in the browser and in Node
```

To change the narration, edit `talk/js/script.js` and run the tool with your own key:

```bash
ELEVENLABS_API_KEY=... node beam/tools/narrate.mjs --film talk --verify
```

There are no marks for emphasis: the model exaggerates them. If a take sounds wrong, `seed` in the script picks another one.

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

## Controls (all films)

| Key | Action |
|-----|--------|
| `Space` / `K` | Play / pause |
| `←` / `→` | Back / forward 5 seconds |
| `N` / `P` | Next / previous era |
| `F` | Fullscreen |
| `M` | Mute |
| `L` / `C` | The three narrated films: switch language / subtitles |

## Run it locally

The site is static and has no build step:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Add `?t=SECONDS` to a film's URL to render a single still frame.

## Credits

Everything is original and procedural: no sprites, models, textures, fonts or samples from existing games. TEN BEAUTIFUL LIES names ten games to explain their technique; its figures and graphics are new drawings, and the names belong to their owners. The scenes of the other films pay homage to genres and techniques, not to specific titles.

- [three.js](https://threejs.org/) (MIT license, see `vendor/THREE-LICENSE`). The first film also uses its `Sky`, `Water` and `Lensflare` add-ons.
- The first film loads fonts from Google Fonts. The other films have no external requests.
- NEXT POINT WINS uses [Newsreader](https://github.com/productiontype/Newsreader) (SIL Open Font License, see `nextpoint/fonts/LICENSE`).
- TEN BEAUTIFUL LIES uses [Big Shoulders](https://github.com/xotypeco/big_shoulders) (SIL Open Font License, see `lies/fonts/LICENSE`). Its narration was synthesised with [ElevenLabs](https://elevenlabs.io/).
- FROM SPEC TO FEATURE uses [Atkinson Hyperlegible Next and Mono](https://github.com/googlefonts/atkinson-hyperlegible-next) (SIL Open Font License, see `talk/fonts/LICENSE`). Its narration is a cloned voice, used with the speaker's consent and synthesised with [ElevenLabs](https://elevenlabs.io/).
- TEN BEAUTIFUL LIES, NEXT POINT WINS, RESOLUTION and the explainer use [IBM Plex](https://github.com/IBM/plex) (SIL Open Font License, see `beam/fonts/LICENSE`). The explainer's narration was synthesised with [ElevenLabs](https://elevenlabs.io/). Its programs are original, including the maze game's layout and figures and the 48-pixel boat; Pac-Man is named in the film only as the well-known game that used the same two techniques; "Atari" and "Atari 2600" are trademarks of their owner and are used here to describe the machine.
