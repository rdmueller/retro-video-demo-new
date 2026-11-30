// The narration, in both languages. One entry is one take: a breath of speech that
// is synthesised as a unit. Two kinds of markup:
//   {name}              a cue: the film looks up when this point is spoken
//   {+0.6}              hold the silence at this point 0.6 seconds longer
//   [shown|spoken]      subtitles show the first form, the voice reads the second
// `gap` is the silence before the take, in seconds.
export const VOICE = {
  id: 'Bln19NIJw0MUD9YPzbVE',            // "Kamal": German native speaker, narrates in English as well
  model: 'eleven_multilingual_v2',
  settings: { stability: 0.5, similarity_boost: 0.8, style: 0.0, use_speaker_boost: true, speed: 0.95 },
};

export const CHAPTERS = [
  { id: 'hook', en: '128 bytes', de: '128 Byte' },
  { id: 'tv', en: 'The television', de: 'Der Fernseher' },
  { id: 'fb', en: 'No frame buffer', de: 'Kein Framebuffer' },
  { id: 'clk', en: '160 color clocks', de: '160 Farbtakte' },
  { id: 'prg', en: 'The program paints', de: 'Das Programm malt' },
  { id: 'cyc', en: '76 cycles', de: '76 Takte' },
  { id: 'pix', en: 'The shape of a pixel', de: 'Die Form der Pixel' },
  { id: 'spr', en: 'Position is timing', de: 'Position ist Timing' },
  { id: 'big', en: 'A trick for high resolution', de: 'Ein Trick für hohe Auflösung' },
  { id: 'frm', en: 'The whole frame', de: 'Das ganze Bild' },
  { id: 'ram', en: 'What 128 bytes hold', de: 'Was in 128 Byte steht' },
  { id: 'end', en: 'One line at a time', de: 'Zeile für Zeile' },
];

export const SCRIPT = [
  { id: 'hook1', ch: 'hook', gap: 3.2,
    en: 'This is an Atari [2600|twenty-six hundred]. It went on sale in [1977|nineteen seventy-seven]. {mem}It has [128|one hundred and twenty-eight] bytes of memory. {+0.4}{notkb}Not kilobytes. Bytes.',
    de: 'Das ist ein Atari [2600|zweitausendsechshundert]. Er kam [1977|neunzehnhundertsiebenundsiebzig] auf den Markt. {mem}Er hat [128|einhundertachtundzwanzig] Byte Arbeitsspeicher. {+0.4}{notkb}Nicht Kilobyte. Byte.' },
  { id: 'hook2', ch: 'hook', gap: 0.9, seed: { de: 7 },
    en: '{pic}The picture it sends to the television has more than [30,000|thirty thousand] pixels. {fit}Even at a single bit per pixel, storing it would take thirty times the memory the machine has.',
    de: '{pic}Das Bild, das er zum Fernseher schickt, hat mehr als [30.000|dreißigtausend] Bildpunkte. {fit}Selbst mit nur einem Bit pro Bildpunkt bräuchte es dreißigmal so viel Speicher, wie die Maschine besitzt.' },
  { id: 'hook3', ch: 'hook', gap: 0.9,
    en: '{q}So where does it keep the picture? {+0.7}{nowhere}Nowhere. {+0.6}{exists}The picture exists only in the moment it is drawn.',
    de: '{q}Wo also liegt das Bild? {+0.7}{nowhere}Nirgends. {+0.6}{exists}Es existiert nur in dem Augenblick, in dem es gezeichnet wird.' },

  { id: 'tv1', ch: 'tv', gap: 3.0,
    en: 'To see how, forget the computer for a moment and look at the television. {beam}Inside the tube, a single beam of electrons sweeps across the glass: {l2r}left to right, line after line, top to bottom.',
    de: 'Um das zu verstehen, vergessen wir kurz den Computer und sehen uns den Fernseher an. {beam}In der Röhre fährt ein einziger Elektronenstrahl über das Glas: {l2r}von links nach rechts, Zeile für Zeile, von oben nach unten.' },
  { id: 'tv2', ch: 'tv', gap: 1.2,
    en: '{n262}[262|Two hundred and sixty-two] lines make one picture. {sixty}Sixty pictures every second. {us}That leaves [64|sixty-four] millionths of a second for each line.',
    de: '{n262}[262|Zweihundertzweiundsechzig] Zeilen ergeben ein Bild. {sixty}Sechzig Bilder in jeder Sekunde. {us}Für eine Zeile bleiben [64|vierundsechzig] Millionstel Sekunden.' },
  { id: 'tv3', ch: 'tv', gap: 1.2,
    en: '{asym}Notice an asymmetry. {vert}Vertically, the picture is cut into lines. That grid is fixed by the television. {horiz}Horizontally, there is no grid at all. A line is one continuous signal, {who}and whoever feeds the television decides how often it changes.',
    de: '{asym}Hier steckt eine Asymmetrie. {vert}Senkrecht ist das Bild in Zeilen zerlegt. Dieses Raster gibt der Fernseher vor. {horiz}Waagerecht gibt es kein Raster. Eine Zeile ist ein einziges, durchgehendes Signal. {who}Wie oft es sich ändert, bestimmt, wer den Fernseher füttert.' },

  { id: 'fb1', ch: 'fb', gap: 2.6,
    en: '{fb}Most computers keep a copy of the picture in memory: the frame buffer. {reads}A video chip reads it out, in step with the beam.',
    de: '{fb}Die meisten Computer halten eine Kopie des Bildes im Speicher: den Framebuffer. {reads}Ein Videochip liest ihn aus, im Takt des Strahls.' },
  { id: 'fb2', ch: 'fb', gap: 1.0,
    en: '{vcs}The Atari has a video chip too. It is called the [TIA|T-I-A]. {noram}But there is no picture for it to read. {regs}All it has is a handful of registers: {r1}a background color, {r2}twenty bits of playfield, {r3}two sprites of eight bits each, {r4}two missiles and a ball.',
    de: '{vcs}Auch der Atari hat einen Videochip. Er heißt [TIA|T-I-A]. {noram}Aber es gibt kein Bild, das er auslesen könnte. {regs}Er hat nur eine Handvoll Register: {r1}eine Hintergrundfarbe, {r2}zwanzig Bit Playfield, {r3}zwei Sprites mit je acht Bit, {r4}zwei Missiles und einen Ball.' },
  { id: 'fb3', ch: 'fb', gap: 1.0,
    en: '{oneline}That is enough to describe one line. {exactly}And one line is exactly what the [TIA|T-I-A] understands. {notop}It has no idea that a picture has a top or a bottom.',
    de: '{oneline}Das reicht, um eine Zeile zu beschreiben. {exactly}Und genau eine Zeile versteht der [TIA|T-I-A]. {notop}Dass ein Bild ein Oben und ein Unten hat, weiß er nicht.' },

  { id: 'clk1', ch: 'clk', gap: 2.6,
    en: '{clock}The [TIA|T-I-A] runs on a clock of [3.58|three point five eight] megahertz: the color clock. {why358}That is the frequency a television uses to carry color, so one cheap crystal does both jobs.',
    de: '{clock}Der [TIA|T-I-A] läuft mit einem Takt von [3,58|drei Komma fünf acht] Megahertz: dem Farbtakt. {why358}Mit dieser Frequenz überträgt ein Fernseher die Farbe. So erledigt ein einziger billiger Quarz beide Aufgaben.' },
  { id: 'clk2', ch: 'clk', gap: 1.0,
    en: '{ticks}While the beam crosses the visible part of a line, that clock ticks [160|one hundred and sixty] times. {res}So a line can change color at most [160|a hundred and sixty] times. {silicon}That is the horizontal resolution, fixed in silicon.',
    de: '{ticks}Während der Strahl den sichtbaren Teil einer Zeile überquert, tickt dieser Takt [160|einhundertsechzig] Mal. {res}Eine Zeile kann ihre Farbe also höchstens [160|einhundertsechzig] Mal wechseln. {silicon}Das ist die waagerechte Auflösung, festgelegt in Silizium.' },
  { id: 'clk3', ch: 'clk', gap: 1.0,
    en: '{pf}The playfield is coarser still. {bits}Twenty bits have to cover half the screen, {four}so each bit stays on for four color clocks. {mirror}The other half is a copy of the first, {flip}or its mirror image.',
    de: '{pf}Das Playfield ist noch gröber. {bits}Zwanzig Bit müssen für den halben Bildschirm reichen. {four}Jedes Bit bleibt deshalb vier Farbtakte lang stehen. {mirror}Die andere Hälfte ist eine Kopie der ersten, {flip}oder ihr Spiegelbild.' },

  { id: 'prg1', ch: 'prg', gap: 3.6,
    en: '{stripes}Now load the registers once, and then do nothing. {same}Every line comes out the same. {vstripes}Vertical stripes.',
    de: '{stripes}Jetzt laden wir die Register ein einziges Mal und tun dann nichts mehr. {same}Jede Zeile sieht gleich aus. {vstripes}Senkrechte Streifen.' },
  { id: 'prg2', ch: 'prg', gap: 1.0,
    en: '{change}To make a picture, something has to change the registers before the next line begins. {cpu}That something is the processor, running the game.',
    de: '{change}Für ein Bild muss jemand die Register ändern, bevor die nächste Zeile beginnt. {cpu}Dieser Jemand ist der Prozessor, auf dem das Spiel läuft.' },
  { id: 'prg3', ch: 'prg', gap: 1.0,
    en: '{kernel}So the heart of every Atari program is a loop that runs in step with the beam. {wsync}One special write, [WSYNC|double-you sync], stops the processor until the beam starts a new line. {then}Then the program sets up that line, {again}and waits again.',
    de: '{kernel}Das Herz jedes Atari-Programms ist deshalb eine Schleife, die im Gleichschritt mit dem Strahl läuft. {wsync}Ein besonderer Schreibzugriff, [WSYNC|W-Sync], hält den Prozessor an, bis der Strahl eine neue Zeile beginnt. {then}Dann richtet das Programm diese Zeile ein {again}und wartet wieder.' },
  { id: 'prg4', ch: 'prg', gap: 1.4,
    en: '{free}That makes vertical detail almost free. {rainbow}Change one color register on every line, {grad}and you get fine bands of color for the price of a single instruction.',
    de: '{free}Senkrechte Details kosten deshalb fast nichts. {rainbow}Wer in jeder Zeile ein Farbregister ändert, {grad}bekommt feine Farbbänder zum Preis eines einzigen Befehls.' },

  { id: 'cyc1', ch: 'cyc', gap: 2.6,
    en: "{slow}But the processor is slow. {third}It runs at exactly one third of the [TIA|T-I-A] clock. {three}During a single processor cycle, the beam moves three pixels.",
    de: '{slow}Doch der Prozessor ist langsam. {third}Er läuft mit genau einem Drittel des [TIA-Takts|T-I-A-Takts]. {three}Während eines einzigen Prozessortakts wandert der Strahl drei Pixel weiter.' },
  { id: 'cyc2', ch: 'cyc', gap: 1.0,
    en: '{seventysix}A whole line lasts [76|seventy-six] cycles. {instr}Fetching a value from a table and writing it to a register takes seven. {few}That leaves room for about ten register changes per line, {lands}and each one lands wherever the beam happens to be.',
    de: '{seventysix}Eine ganze Zeile dauert [76|sechsundsiebzig] Prozessortakte. {instr}Einen Wert aus einer Tabelle holen und in ein Register schreiben kostet sieben. {few}Das reicht für etwa zehn Registerwechsel pro Zeile. {lands}Und jeder landet dort, wo der Strahl gerade ist.' },
  { id: 'cyc3', ch: 'cyc', gap: 1.0,
    en: '{race}Programmers called it racing the beam.',
    de: '{race}Die Programmierer nannten das: Racing the Beam. Wettlauf mit dem Strahl.' },

  { id: 'pix1', ch: 'pix', gap: 2.8,
    en: '{shape}And that explains the shape of the pixels. {wide}Along the line, detail is limited by the hardware: four color clocks per playfield bit. {thin}Down the screen, it is limited only by the television: one scan line.',
    de: '{shape}Und das erklärt die Form der Pixel. {wide}Entlang der Zeile begrenzt die Hardware das Detail: vier Farbtakte pro Playfield-Bit. {thin}Von oben nach unten begrenzt es nur der Fernseher: eine Zeile.' },
  { id: 'pix2', ch: 'pix', gap: 1.0,
    en: '{brick}Put together, the natural Atari pixel is a brick, {ratio}about seven times as wide as it is tall.',
    de: '{brick}Zusammen ergibt das den typischen Atari-Pixel: einen Ziegel, {ratio}etwa siebenmal so breit wie hoch.' },
  { id: 'pix3', ch: 'pix', gap: 1.2,
    en: '{tall}Most games repeat each row for several lines, to save memory and time. {blocks}That is where the chunky look comes from. {butthin}But look closely at a curve or a horizon, and you find the thin slices.',
    de: '{tall}Die meisten Spiele wiederholen jede Reihe über mehrere Zeilen. Das spart Speicher und Rechenzeit. {blocks}Daher kommt der klobige Look. {butthin}Aber an einer Rundung oder am Horizont findet man die dünnen Scheiben.' },

  { id: 'spr1', ch: 'spr', gap: 2.6,
    en: '{spr}Sprites are finer: one color clock per bit. {where}But where on the line does a sprite go? {noreg}There is no register for the horizontal position.',
    de: '{spr}Sprites sind feiner: ein Farbtakt pro Bit. {where}Aber an welcher Stelle der Zeile steht ein Sprite? {noreg}Ein Register für die waagerechte Position gibt es nicht.' },
  { id: 'spr2', ch: 'spr', gap: 1.0,
    en: '{strobe}Instead, the program writes to a reset register at the very moment the beam passes the spot it wants. {timing}Position is a matter of timing. {coarse}And because the processor can only act every three pixels, {nudge}a second register nudges the sprite the last few pixels into place.',
    de: '{strobe}Stattdessen schreibt das Programm in ein Reset-Register, genau in dem Moment, in dem der Strahl die gewünschte Stelle passiert. {timing}Position ist eine Frage des Timings. {coarse}Weil der Prozessor nur alle drei Pixel eingreifen kann, {nudge}schiebt ein zweites Register das Sprite die letzten Pixel an seinen Platz.' },

  { id: 'big1', ch: 'big', gap: 2.8,
    en: '{want}So far, whatever is fine is small: {eight}a sprite is only eight pixels wide. {goal}And whatever is wide is coarse: the bricks of the playfield. {trick}But there is a trick for a picture that is both wide and fine. {copies}The [TIA|T-I-A] can draw each sprite up to three times in a row. {inter}And two sprites, shifted by eight pixels, interlock. {six}That makes six copies side by side: [48|forty-eight] pixels.',
    de: '{want}Bisher gilt: Was fein ist, ist klein. {eight}Ein Sprite ist nur acht Pixel breit. {goal}Und was breit ist, ist grob: die Ziegel des Playfields. {trick}Es gibt aber einen Trick für ein Bild, das breit und fein zugleich ist. {copies}Der [TIA|T-I-A] kann jedes Sprite bis zu dreimal nebeneinander zeichnen. {inter}Und zwei Sprites, um acht Pixel versetzt, greifen ineinander. {six}Das ergibt sechs Kopien am Stück: [48|achtundvierzig] Pixel.' },
  { id: 'big2', ch: 'big', gap: 1.2,
    en: '{same}Left alone, every copy shows the same eight bits. {rewrite}So the program rewrites the sprite registers while the beam is passing through the copies: {writes}six bytes per line, each one written on the exact color clock. {buf}A second register behind each sprite holds the next byte ready.',
    de: '{same}Von allein zeigt jede Kopie dieselben acht Bit. {rewrite}Das Programm schreibt die Sprite-Register deshalb neu, während der Strahl gerade durch die Kopien läuft: {writes}sechs Byte pro Zeile, jedes auf den Farbtakt genau geschrieben. {buf}Ein zweites Register hinter jedem Sprite hält das nächste Byte bereit.' },
  { id: 'big3', ch: 'big', gap: 1.2,
    en: '{fine}The result is a picture with pixels one color clock wide: {four}four times finer than the playfield. {mem}But every byte has to lie ready in memory, and this one picture needs more bytes than the machine has RAM. {logo}So the trick suits shapes that never change: digits and company logos.',
    de: '{fine}Das Ergebnis ist ein Bild mit Pixeln von einem Farbtakt Breite: {four}viermal feiner als das Playfield. {mem}Aber jedes Byte muss fertig im Speicher liegen. Und dieses eine Bild braucht mehr Byte, als die Maschine RAM hat. {logo}Der Trick taugt deshalb für Formen, die sich nie ändern: Ziffern und Firmenlogos.' },

  { id: 'big4', ch: 'big', gap: 1.4,
    en: '{sc}Later, an add-on called the Supercharger raised the memory from [128|one hundred and twenty-eight] bytes to more than six thousand. {ram}With that much RAM, a picture like this no longer has to be fixed: {change}it can live in memory, and change while the game runs.',
    de: '{sc}Später hob eine Erweiterung namens Supercharger den Speicher von [128|einhundertachtundzwanzig] Byte auf über sechstausend. {ram}Mit so viel RAM muss ein solches Bild nicht mehr feststehen: {change}Es kann im Speicher liegen und sich im Spiel ändern.' },

  { id: 'big5', ch: 'big', gap: 1.4,
    en: '{ours}And the boat? From here on it sails along as our logo, at the bottom right: {studio}the way game studios signed their cartridges.',
    de: '{ours}Und das Boot? Es fährt ab jetzt als unser Logo mit, unten rechts: {studio}so, wie Spielestudios ihre Module signierten.' },

  { id: 'frm1', ch: 'frm', gap: 2.6,
    en: '{frame}The program even has to tell the television when a picture ends. {vsync}Three lines of vertical sync, {vblank}thirty-seven lines of blanking, {vis}[192|one hundred and ninety-two] lines of picture, {over}thirty lines of overscan. {count}The program counts them itself.',
    de: '{frame}Das Programm muss dem Fernseher sogar sagen, wann ein Bild zu Ende ist. {vsync}Drei Zeilen vertikale Synchronisation, {vblank}siebenunddreißig Zeilen Austastlücke, {vis}[192|einhundertzweiundneunzig] Zeilen Bild, {over}dreißig Zeilen Overscan. {count}Das Programm zählt sie selbst.' },
  { id: 'frm2', ch: 'frm', gap: 1.0,
    en: '{logic}And the game itself? Moving, scoring, reading the joystick? {gaps}All of that has to fit into the gaps, while the beam is off the screen.',
    de: '{logic}Und das Spiel selbst? Bewegen, Punkte zählen, den Joystick lesen? {gaps}All das muss in die Lücken passen, solange der Strahl außerhalb des Bildes ist.' },

  { id: 'ram1', ch: 'ram', gap: 2.8,
    en: '{q}So what does a game actually keep in its [128|one hundred and twenty-eight] bytes? {maze}Take a maze game. The walls never change, so they stay in the cartridge. {dots}The pellets do change. {bits}Each one is a single bit of memory. {copy}On every line, the program copies those bits into the playfield registers. {eat}Eating a pellet means clearing a bit.',
    de: '{q}Was merkt sich ein Spiel eigentlich in seinen [128|einhundertachtundzwanzig] Byte? {maze}Nehmen wir ein Labyrinth-Spiel. Die Wände ändern sich nie. Sie bleiben deshalb im Modul. {dots}Die Kekse ändern sich. {bits}Jeder ist ein einzelnes Bit im Speicher. {copy}In jeder Zeile kopiert das Programm diese Bits in die Playfield-Register. {eat}Einen Keks fressen heißt: ein Bit löschen.' },
  { id: 'ram2', ch: 'ram', gap: 1.2,
    en: '{fb}That is the closest this machine gets to a frame buffer: {tiny}one bit deep, twenty bytes small. {wide}And because the pellets are playfield pixels, they come out as wide dashes.',
    de: '{fb}Näher kommt diese Maschine einem Bildspeicher nicht: {tiny}ein Bit tief, zwanzig Byte klein. {wide}Und weil die Kekse Playfield-Pixel sind, erscheinen sie als breite Striche.' },
  { id: 'ram3', ch: 'ram', gap: 1.6,
    en: '{five}The hero and four chasers make five moving figures. {two}But the [TIA|T-I-A] has only two sprites. {share}So the four chasers share one. {turns}Each picture shows just one of them, {flicker}and the eye has to fill in the rest. That is why they flicker.',
    de: '{five}Der Held und vier Verfolger: das sind fünf bewegliche Figuren. {two}Der [TIA|T-I-A] hat aber nur zwei Sprites. {share}Die vier Verfolger teilen sich deshalb eines. {turns}Jedes Bild zeigt nur einen von ihnen, {flicker}und das Auge muss den Rest ergänzen. Deshalb flackern sie.' },
  { id: 'ram4', ch: 'ram', gap: 1.4,
    en: '{pm}Pac-Man on the Atari stored its dots this way. And this is why its ghosts flickered.',
    de: '{pm}So speicherte Pac-Man auf dem Atari seine Kekse. Und deshalb flackerten seine Geister.' },

  { id: 'end1', ch: 'end', gap: 3.0,
    en: '{all}Sixty times a second, {l192}[192|one hundred and ninety-two] lines, {c76}[76|seventy-six] cycles each. {noimg}Nowhere in the machine is there a picture. {perf}There is only a program, performing it, {again}again and again, {end}one line at a time.',
    de: '{all}Sechzigmal pro Sekunde, {l192}[192|einhundertzweiundneunzig] Zeilen, {c76}je [76|sechsundsiebzig] Prozessortakte. {noimg}Nirgends in der Maschine gibt es ein Bild. {perf}Es gibt nur ein Programm, das es aufführt: {again}wieder und wieder, {end}Zeile für Zeile.' },
];

export const OUTRO = 9;      // seconds of picture after the last word

export const SENTENCE_PAUSE = 0.2;   // every sentence end gets this much extra silence

// Split a take into what is spoken, what is shown, where the cues sit and where pauses grow.
export function parseTake(src) {
  let spoken = '', shown = '';
  const marks = {}, subs = [], pauses = [];
  let subStart = 0, subText = '';
  const flush = () => { if (subText.trim()) subs.push({ from: subStart, to: spoken.length, text: subText.trim() }); subStart = spoken.length; subText = ''; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '{') {
      const j = src.indexOf('}', i), name = src.slice(i + 1, j);
      if (name[0] === '+') {
        const last = pauses[pauses.length - 1];
        if (last && spoken.length - last.at <= 2) last.add = Number(name); else pauses.push({ at: spoken.length, add: Number(name) });
      } else marks[name] = spoken.length;
      i = j; continue;
    }
    if (c === '[') {
      const j = src.indexOf(']', i), [a, b] = src.slice(i + 1, j).split('|');
      shown += a; subText += a; spoken += b; i = j; continue;
    }
    spoken += c; shown += c; subText += c;
    if ((c === '.' || c === '?' || c === '!') && (src[i + 1] === ' ' || i === src.length - 1)) {
      flush();
      if (i < src.length - 1) pauses.push({ at: spoken.length, add: SENTENCE_PAUSE });
    }
  }
  flush();
  return { spoken, shown, marks, subs, pauses };
}
