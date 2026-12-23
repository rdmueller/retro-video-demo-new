// Where the facts of the film come from, game by game. `lie` and `also` take their headings from js/script.js.
// A statement is { de, en, src: [names from S] }. `own` marks what is calculated or explained by the film itself,
// `more` what a source tells more precisely than the film does, `note` a remark on the source itself.
const W = 'https://en.wikipedia.org/wiki/';
export const S = {
  spectrum: ['IEEE Spectrum', 'https://spectrum.ieee.org/pong'],
  falstad: ['Falstad: Pong circuit', 'https://www.falstad.com/pong/'],
  falstadBall: ['Falstad: the ball', 'https://www.falstad.com/pong/ball.html'],
  pong: ['Wikipedia: Pong', `${W}Pong`],
  invaders: ['Wikipedia: Space Invaders', `${W}Space_Invaders`],
  archeology: ['Computer Archeology', 'https://www.computerarcheology.com/Arcade/SpaceInvaders/Code.html'],
  pacman: ['Wikipedia: Pac-Man', `${W}Pac-Man`],
  dossier: ['The Pac-Man Dossier', 'https://pacman.holenet.info/'],
  tetris: ['Wikipedia: Tetris', `${W}Tetris`],
  tetrisWiki: ['Tetris Wiki', 'https://tetris.wiki/Tetris_(Electronika_60)'],
  sciam: ['Scientific American', 'https://www.scientificamerican.com/article/tetris-dreams/'],
  science: ['Stickgold et al., Science 290 (2000)', 'https://doi.org/10.1126/science.290.5490.350'],
  smb: ['Wikipedia: Super Mario Bros.', `${W}Super_Mario_Bros.`],
  iwata: ['Nintendo: Iwata Asks', 'https://www.nintendo.com/en-gb/Iwata-Asks/Super-Mario-Bros-25th-Anniversary/Vol-5-Original-Super-Mario-Developers/4-Designing-Levels-Together/4-Designing-Levels-Together-212908.html'],
  nametables: ['NESdev: nametables', 'https://www.nesdev.org/wiki/PPU_nametables'],
  scrolling: ['NESdev: scrolling', 'https://www.nesdev.org/wiki/PPU_scrolling'],
  smbdis: ['Super Mario Bros. disassembly', 'https://gist.github.com/1wErt3r/4048722'],
  w53: ['Super Mario Wiki: World 5-3', 'https://www.mariowiki.com/World_5-3_(Super_Mario_Bros.)'],
  mode7: ['Wikipedia: Mode 7', `${W}Mode_7`],
  snesdev: ['SNESdev: Mode 7', 'https://snes.nesdev.org/wiki/Mode_7_transform'],
  kart: ['Wikipedia: Super Mario Kart', `${W}Super_Mario_Kart`],
  chips: ['Wikipedia: Super NES enhancement chips', `${W}List_of_Super_NES_enhancement_chips`],
  engine: ['Wikipedia: Doom engine', `${W}Doom_engine`],
  making: ['Wikipedia: Development of Doom', `${W}Development_of_Doom`],
  doom: ['Wikipedia: Doom', `${W}Doom_(1993_video_game)`],
  twobit: ['Two-Bit History', 'https://twobithistory.org/2019/11/06/doom-bsp.html'],
  mcv: ['MCV/DEVELOP', 'https://www.mcvuk.com/models-from-hell-how-practical-maquettes-defined-the-original-doom'],
  gallery: ['Super Mario Wiki: sprites', 'https://www.mariowiki.com/Gallery:Super_Mario_64'],
  billboard: ['Wikipedia: 2.5D', `${W}2.5D`],
  n64: ['Nintendo64EVER', 'https://www.nintendo64ever.com/Nintendo-64-Technical-Specifications.html'],
  lakitu: ['Super Mario Wiki: Lakitu Bros.', 'https://www.mariowiki.com/Lakitu_Bros.'],
  sm64: ['Super Mario Wiki: Super Mario 64', 'https://www.mariowiki.com/Super_Mario_64'],
  gta: ['Wikipedia: Grand Theft Auto III', `${W}Grand_Theft_Auto_III`],
  hackaday: ['Hackaday', 'https://hackaday.com/2024/04/27/how-additional-aerodynamic-drag-helped-make-gta-iii-work-on-ps2'],
  lv80: ['80 Level', 'https://80.lv/articles/gta-3-developer-explained-why-he-had-to-slow-players-down/'],
  liberty: ['LibertyCity.net', 'https://libertycity.net/news/8122-how-cars-appear-and-disappear-in-the.html'],
  boom: ['GTA BOOM', 'https://www.gtaboom.com/gta-untold-5-why-the-dodo-is-the-only-plane-you-could-fly-in-gta-iii-f75d'],
  witcher: ['NVIDIA: The Witcher 3 update', 'https://www.nvidia.com/en-us/geforce/news/witcher-3-wild-hunt-dlss-rtx-ray-tracing-free-update-out-now/'],
  dlss3: ['NVIDIA: DLSS 3', 'https://www.nvidia.com/en-us/geforce/news/dlss3-ai-powered-neural-graphics-innovations/'],
  dlss: ['Wikipedia: Deep Learning Super Sampling', `${W}Deep_learning_super_sampling`],
  i8080: ['Wikipedia: Intel 8080', `${W}Intel_8080`],
};
export const SOURCES = {
  pong: {
    story: [
      { de: 'Pong war eine Übungsaufgabe für den neuen Ingenieur Allan Alcorn.', en: 'Pong was a warm-up exercise for the new engineer Allan Alcorn.', src: ['spectrum', 'pong'] },
      { de: 'Der erste Automat stand in einer Kneipe und streikte, weil der Münzkasten voll war.', en: 'The first machine stood in a bar and quit because its coin box was full.', src: ['spectrum', 'pong'] },
    ],
    lie: [
      { de: 'Kein Programm und kein Prozessor, nur Logikchips.', en: 'No program and no processor, just logic chips.', src: ['falstad'] },
      { de: 'Rund siebzig Chips.', en: 'About seventy chips.', src: ['spectrum'], more: { de: 'Im Prototyp waren es 73.', en: 'The prototype had 73.' } },
      { de: 'Der Ball ist ein Zähler, der gegen das Fernsehbild aus dem Takt läuft.', en: 'The ball is a counter that runs out of step with the television picture.', src: ['spectrum', 'falstadBall'] },
    ],
    also: [{ de: 'Acht Teile mit eigenem Winkel, ein Ball, der schneller wird, und die Lücke oben, die Alcorn stehen ließ.', en: 'Eight parts with angles of their own, a ball that speeds up, and the gap at the top that Alcorn left in.', src: ['pong'] }],
  },
  inv: {
    story: [{ de: 'Tomohiro Nishikado baute Spiel und Maschine. Auf Menschen zu schießen fand er unmoralisch.', en: 'Tomohiro Nishikado built the game and its machine. He found it immoral to shoot at people.', src: ['invaders'], more: { de: 'Die Tonschaltung stammt von Michiyuki Kamei.', en: 'The sound circuits are by Michiyuki Kamei.' } }],
    lie: [
      { de: 'Das Programm bewegt einen Angreifer pro Bild und überspringt die abgeschossenen.', en: 'The program moves one invader per picture and skips those that were shot.', src: ['archeology'] },
      { de: 'Nishikado bemerkte das Tempo und behielt es. Auch die Musik wird schneller.', en: 'Nishikado noticed the speed and kept it. The music speeds up as well.', src: ['invaders'] },
      { de: 'Fast eine Sekunde für 55, eine sechstel Sekunde für 10: Zahl der Angreifer, geteilt durch 60 Bilder pro Sekunde.', en: 'Almost a second for 55, a sixth of a second for 10: the number of invaders divided by 60 pictures a second.', own: true },
    ],
    also: [{ de: 'Cellophan in Orange und Grün, ein Mond aus Plastik und ein halb durchlässiger Spiegel.', en: 'Orange and green cellophane, a plastic moon and a half-transparent mirror.', src: ['invaders'] }],
  },
  pac: {
    story: [{ de: 'Toru Iwatani wollte ein fröhliches, friedliches Spiel, das auch Frauen anzieht.', en: 'Toru Iwatani wanted a cheerful, nonviolent game that appealed to women as well.', src: ['pacman'] }],
    lie: [{ de: 'Vier Zielfelder, und an jeder Kreuzung der Ausgang, der ihnen am nächsten liegt.', en: 'Four target squares, and at every crossing the exit that is nearest to them.', src: ['dossier'] }],
    also: [
      { de: 'Sieben Sekunden Ecken, zwanzig Sekunden Jagd, viermal im ersten Level.', en: 'Seven seconds of corners, twenty seconds of hunt, four times in the first level.', src: ['dossier'], more: { de: 'Die dritte und vierte Pause dauern nur fünf Sekunden.', en: 'The third and fourth breaks last only five seconds.' } },
      { de: 'In Level 256 läuft der Zähler über, und die rechte Hälfte des Labyrinths zerfällt.', en: 'In level 256 the counter runs over, and the right half of the maze falls apart.', src: ['dossier', 'pacman'] },
    ],
  },
  tet: {
    story: [
      { de: 'Vorbild war ein Puzzle aus zwölf Teilen zu je fünf Quadraten. Paschitnow nahm vier.', en: 'The model was a puzzle of twelve pieces with five squares each. Pajitnov took four.', src: ['tetris'] },
      { de: 'Das Spiel ging kostenlos auf Disketten durch Moskau und dann nach Osteuropa.', en: 'The game went through Moscow on free floppy disks, then to Eastern Europe.', src: ['tetris'] },
    ],
    lie: [{ de: 'Die Klötze der ersten Fassung sind Schriftzeichen. Das Spielfeld misst 10 × 20.', en: 'The blocks of the first version are text characters. The field measures 10 × 20.', src: ['tetrisWiki'] }],
    also: [{ de: '17 von 27 Leuten sahen beim Einschlafen fallende Steine, darunter drei mit schwerem Gedächtnisverlust.', en: '17 of 27 people saw falling pieces as they fell asleep, among them three with severe memory loss.', src: ['sciam', 'science'], note: { de: 'Die Zahlen stammen aus dem Bericht im Scientific American. Die Studie selbst lag nicht vor.', en: 'The numbers come from the report in Scientific American. The study itself was not at hand.' } }],
  },
  smb: {
    story: [
      { de: '32 KB Programm und 8 KB Grafik für acht Welten mit je vier Leveln.', en: '32 KB of program and 8 KB of graphics for eight worlds of four levels each.', src: ['smb'] },
      { de: 'Ein Handyfoto ist fünfzigmal so groß, wenn man es mit 2 MB ansetzt.', en: 'A phone photo is fifty times that size, if you assume 2 MB.', own: true },
    ],
    lie: [
      { de: 'Busch und Wolke sind dieselbe Zeichnung in einer anderen Farbe.', en: 'Bush and cloud are the same drawing in another color.', src: ['smb', 'iwata'] },
      { de: 'Die Konsole merkt sich zwei Bildschirme und übermalt die Streifen, die gerade niemand sieht.', en: 'The console remembers two screens and repaints the strips that nobody sees.', src: ['nametables', 'scrolling'] },
    ],
    also: [{ de: 'Zwei Byte für jedes Ding. 5-3 benutzt die Liste von 1-3, und 7-2 die von 2-2.', en: 'Two bytes for each thing. 5-3 uses the list of 1-3, and 7-2 that of 2-2.', src: ['smbdis', 'w53'] }],
  },
  kart: {
    story: [{ de: 'Das Bild ist auch dann geteilt, wenn man allein fährt.', en: 'The screen is split even when you drive alone.', src: ['kart'] }],
    lie: [
      { de: 'Der Chip dreht und streckt eine flache Ebene, und das für jede Bildzeile neu.', en: 'The chip turns and stretches one flat layer, anew for every line of the picture.', src: ['mode7', 'snesdev'] },
      { de: 'Die Fahrer sind flache Bilder aus 16 Richtungen.', en: 'The drivers are flat pictures from 16 directions.', src: ['kart'] },
    ],
    also: [
      { de: 'Im Spielmodul steckt ein zweiter Chip für die Mathematik, der DSP-1.', en: 'The cartridge holds a second chip for the mathematics, the DSP-1.', src: ['chips', 'kart'] },
      { de: 'Der Sprung als Rutschen im Bild: Das folgt aus der flachen Karte.', en: 'The jump as a slide up the picture: that follows from the flat map.', own: true },
    ],
  },
  doom: {
    lie: [
      { de: 'Jeder Bereich hat eine Höhe für den Boden und eine für die Decke. Räume übereinander gibt es nicht.', en: 'Every area has one height for its floor and one for its ceiling. There are no rooms on top of each other.', src: ['engine', 'making'] },
      { de: 'Der Plan wird vorab zu einem Baum zerschnitten. Gezeichnet wird von vorn nach hinten, bis die Spalten voll sind.', en: 'The plan is cut into a tree beforehand. Drawing goes from near to far until the columns are full.', src: ['engine', 'twobit'] },
      { de: 'Die Forschungsarbeit dazu erschien 1980.', en: 'The research paper behind it appeared in 1980.', src: ['twobit'] },
    ],
    also: [
      { de: 'Einige Monster waren Tonfiguren, aufgenommen aus fünf bis acht Winkeln.', en: 'Some of the monsters were clay models, captured from five to eight angles.', src: ['making', 'mcv'], more: { de: 'Das größte, die Spinne, war aus Latex und Metall.', en: 'The biggest one, the spider, was made of latex and metal.' } },
      { de: 'Im Spiel sind sie flache Bilder.', en: 'In the game they are flat pictures.', src: ['doom'] },
    ],
  },
  sm64: {
    lie: [
      { de: 'Eisenkugeln und Bäume liegen als flache Bilder vor, die sich zur Kamera drehen.', en: 'Iron balls and trees are stored as flat pictures that turn to the camera.', src: ['gallery', 'billboard'] },
      { de: 'Ein paar Tausend Dreiecke pro Bild: rund 100.000 in der Sekunde, geteilt durch 30 Bilder.', en: 'A few thousand triangles per picture: about 100,000 a second divided by 30 pictures.', src: ['n64'], own: true },
    ],
    also: [
      { de: 'Der Kameramann auf der Wolke heißt Lakitu, und im Spiegel vor Snowman’s Land sieht man ihn.', en: 'The cameraman on the cloud is a Lakitu, and the mirror near Snowman’s Land shows him.', src: ['lakitu'] },
      { de: 'Fünfzehn Welten, die meisten hinter Gemälden.', en: 'Fifteen worlds, most of them behind paintings.', src: ['sm64'] },
    ],
  },
  gta: {
    story: [{ de: 'Eine Stadt auf drei Inseln, für eine Konsole mit 32 MB Speicher.', en: 'A city on three islands, for a console with 32 MB of memory.', src: ['gta', 'hackaday'] }],
    lie: [
      { de: 'Die Stadt wird während der Fahrt von der Disc geladen und wieder aus dem Speicher entfernt.', en: 'The city is loaded from the disc while you drive, and removed from memory again.', src: ['hackaday', 'lv80'] },
      { de: 'Autos, die gerade niemand sieht, verschwinden schon nach etwa 25 Metern.', en: 'Cars that nobody is looking at disappear after about 25 meters.', src: ['liberty'] },
      { de: 'Fünf Prozent mehr Luftwiderstand bremsen den Spieler.', en: 'Five percent more drag slows the player down.', src: ['lv80', 'hackaday'] },
    ],
    also: [
      { de: 'Straßen mit Umwegen und mehrfach abgelegte Dateien auf der Disc.', en: 'Streets with detours, and files stored more than once on the disc.', src: ['lv80'] },
      { de: 'Das Flugzeug fliegt gerade so langsam, dass die Stadt nachkommt.', en: 'The airplane flies just slowly enough for the city to keep up.', src: ['boom'] },
    ],
  },
  now: {
    lie: [
      { de: 'Die Fassung vom Dezember 2022 brachte verfolgte Lichtstrahlen und DLSS 3.', en: 'The version of December 2022 brought ray tracing and DLSS 3.', src: ['witcher'] },
      { de: 'Mit allen Tricks sind sieben von acht Pixeln ergänzt.', en: 'With every trick switched on, seven of eight pixels are filled in.', src: ['dlss3'] },
    ],
    also: [
      { de: 'Das Netz nutzt frühere Bilder und die Bewegung jedes Pixels. Trainiert wurde es an fertig gerechneten Bildern.', en: 'The network uses earlier pictures and the motion of every pixel. It was trained on fully computed ones.', src: ['dlss3', 'dlss'] },
      { de: 'Bei schnellen Bewegungen bleiben Geisterbilder.', en: 'Fast motion leaves ghosts behind.', src: ['dlss'] },
      { de: 'Millionenfach schneller: Der Prozessor von Space Invaders schafft einige Hunderttausend Befehle in der Sekunde, eine Grafikkarte von heute viele Billionen Rechnungen. Das ist eine grobe Schätzung.', en: 'Millions of times faster: the processor of Space Invaders manages several hundred thousand instructions a second, a graphics card of today many trillions of calculations. This is a rough estimate.', src: ['i8080'], own: true },
    ],
  },
};
