// The narration, in both languages. Markup as in the explainer (see beam/js/script.js):
//   {name} a cue · {+0.6} a longer pause · [shown|spoken] · `gap` silence before the take, in seconds
import { VOICE as KAMAL, parseTake } from '../../beam/js/script.js';
export { parseTake };
export const VOICE = { ...KAMAL, settings: { ...KAMAL.settings, stability: 0.45, speed: 1.0 }, per: { de: { speed: 1.07 } } };

export const TITLE = { en: 'Ten beautiful lies', de: 'Zehn schöne Lügen' };
// lie: what the chapter reveals, short enough for the wall of pictures at the end
export const CHAPTERS = [
  { id: 'hook', en: 'Ten games', de: 'Zehn Spiele' },
  { id: 'pong', year: 1972, en: 'Pong', de: 'Pong', lie: { en: 'There is no ball', de: 'Es gibt keinen Ball' } },
  { id: 'inv', year: 1978, en: 'Space Invaders', de: 'Space Invaders', lie: { en: 'Nobody programmed the panic', de: 'Die Panik hat niemand programmiert' } },
  { id: 'pac', year: 1980, en: 'Pac-Man', de: 'Pac-Man', lie: { en: 'There is no plan', de: 'Es gibt keinen Plan' } },
  { id: 'tet', year: 1984, en: 'Tetris', de: 'Tetris', lie: { en: 'Nothing falls', de: 'Hier fällt nichts' } },
  { id: 'smb', year: 1985, en: 'Super Mario Bros.', de: 'Super Mario Bros.', lie: { en: 'The road is a belt', de: 'Der Weg ist ein Laufband' } },
  { id: 'kart', year: 1992, en: 'Super Mario Kart', de: 'Super Mario Kart', lie: { en: 'The road is flat', de: 'Die Straße ist flach' } },
  { id: 'doom', year: 1993, en: 'Doom', de: 'Doom', lie: { en: 'The building is a floor plan', de: 'Das Gebäude ist ein Grundriss' } },
  { id: 'sm64', year: 1996, en: 'Super Mario 64', de: 'Super Mario 64', lie: { en: 'The ball is cardboard', de: 'Die Kugel ist aus Pappe' } },
  { id: 'gta', year: 2001, en: 'Grand Theft Auto III', de: 'Grand Theft Auto III', lie: { en: 'The city is a bubble', de: 'Die Stadt ist eine Blase' } },
  { id: 'now', year: 2022, en: 'The Witcher 3', de: 'The Witcher 3', lie: { en: 'The pixels are guessed', de: 'Die Pixel sind geraten' } },
  { id: 'end', en: 'Ten lies', de: 'Zehn Lügen' },
];

export const SCRIPT = [
  { id: 'hook1', ch: 'hook', gap: 2.4,
    en: '{grid}Ten games the whole world knows. {+0.4}{lie}And every one of them is lying to you. {+0.4}{why}None of these machines could do what you think you see. {so}So the people who built the games cheated. {+0.3}{fine}Beautifully.',
    de: '{grid}Zehn Spiele, die jeder kennt. {+0.4}{lie}Und jedes davon lügt dich an. {+0.4}{why}Keine dieser Maschinen konnte, was du zu sehen glaubst. {so}Also haben die Entwickler geschummelt. {+0.3}{fine}Und zwar wunderschön.' },

  { id: 'pong1', ch: 'pong', gap: 2.6,
    en: '{name}Pong, [1972|nineteen seventy-two]. {play}Two paddles, one ball. {lie}The lie: there is no ball. {+0.4}{nocode}There isn’t even a program. {chips}Pong is about seventy chips, wired to a television, {beam}and all they do is count along with its beam.',
    de: '{name}Pong, [1972|neunzehnhundertzweiundsiebzig]. {play}Zwei Schläger, ein Ball. {lie}Die Lüge: Es gibt keinen Ball. {+0.4}{nocode}Es gibt nicht einmal ein Programm. {chips}Nur rund siebzig Chips an einem Fernseher, {beam}und die zählen mit seinem Strahl mit.' },
  { id: 'pong2', ch: 'pong', gap: 0.9,
    en: '{slow}Let’s slow the beam down. {net}When the count says: middle of the line, the circuit sends white. That’s the net. {paddle}White again, here: a paddle. {ball}And the ball is a second counter, running slightly out of step. {drift}So its white dot drifts across the screen, {roll}like the picture on a badly tuned television. {+0.4}{moment}The ball is not a thing. It’s a moment.',
    de: '{slow}Bremsen wir den Strahl ab. {net}Sagt der Zähler: Mitte der Zeile, dann wird es weiß. Das ist das Netz. {paddle}Noch einmal Weiß: ein Schläger. {ball}Und der Ball ist ein zweiter Zähler, der ein klein wenig aus dem Takt läuft. {drift}Darum wandert sein Punkt über den Schirm, {roll}wie das Bild auf einem schlecht eingestellten Fernseher. {+0.4}{moment}Der Ball ist kein Ding. Er ist ein Zeitpunkt.' },

  { id: 'inv1', ch: 'inv', gap: 2.6,
    en: '{name}Space Invaders, [1978|nineteen seventy-eight]. {play}Fifty-five attackers. The more of them you shoot, {fast}the faster the rest come at you. {lie}It feels like rage. {+0.4}{slow}It’s a slow computer.',
    de: '{name}Space Invaders, [1978|neunzehnhundertachtundsiebzig]. {play}Fünfundfünfzig Angreifer. Je mehr du abschießt, {fast}desto schneller kommt der Rest. {lie}Das fühlt sich an wie Wut. {+0.4}{slow}Es ist ein langsamer Computer.' },
  { id: 'inv2', ch: 'inv', gap: 0.9,
    en: '{one}The program moves exactly one invader per picture. {walk}One, then the next, then the next. {full}With fifty-five of them, a single step takes almost a second. {ten}With ten, a sixth of a second. {last}The last one moves in every single picture, and it races. {+0.3}{nobody}Nobody programmed the panic. {kept}It’s what happens when a machine has less and less to do.',
    de: '{one}Das Programm bewegt pro Bild genau einen Angreifer. {walk}Einen, dann den nächsten, dann den nächsten. {full}Bei fünfundfünfzig dauert ein Schritt fast eine Sekunde, {ten}bei zehn eine sechstel Sekunde. {last}Der letzte bewegt sich in jedem Bild: Er rast. {+0.3}{nobody}Diese Panik hat niemand programmiert. {kept}Die Maschine hat nur immer weniger zu tun.' },

  { id: 'pac1', ch: 'pac', gap: 2.6,
    en: '{name}Pac-Man, [1980|nineteen eighty]. {play}Four ghosts, hunting as a pack. {trap}They cut you off, they close in from both sides. {lie}It looks like a plan. {+0.4}{none}There is no plan.',
    de: '{name}Pac-Man, [1980|neunzehnhundertachtzig]. {play}Vier Geister jagen im Rudel. {trap}Sie schneiden dir den Weg ab, sie kommen von zwei Seiten. {lie}Das sieht nach einem Plan aus. {+0.4}{none}Es gibt keinen Plan.' },
  { id: 'pac2', ch: 'pac', gap: 0.9,
    en: '{red}Red heads for the square you are on. {pink}Pink heads for the square four steps ahead of you. {blue}Light blue draws a line from Red to a point just in front of you, and doubles it. {orange}Orange comes after you, too, until it gets close. Then it loses its nerve. {fork}And at every junction, a ghost only asks: which exit is nearer to my target, {crow}as the crow flies? {+0.2}{no}It doesn’t think any further. {pack}Four little rules. The pack is in your head.',
    de: '{red}Rot will auf dein Feld. {pink}Rosa auf das Feld vier Schritte vor dir. {blue}Hellblau zieht eine Linie von Rot zu einem Punkt knapp vor dir und verdoppelt sie. {orange}Orange verfolgt dich auch, aber kurz vor dir verlässt es der Mut. {fork}An jeder Kreuzung fragt ein Geist nur: Welcher Ausgang liegt näher an meinem Ziel, {crow}und zwar Luftlinie? {+0.2}{no}Weiter denkt er nicht. {pack}Vier kleine Regeln. Das Rudel entsteht in deinem Kopf.' },

  { id: 'tet1', ch: 'tet', gap: 2.6,
    en: '{name}Tetris, [1984|nineteen eighty-four]. {play}Blocks falling from the sky. {lie}Except that nothing falls. And there are no blocks. {+0.4}{term}Alexey Pajitnov’s computer in Moscow couldn’t draw. It could only write. {brack}So his blocks are made of characters, like the letters in this sentence.',
    de: '{name}Tetris, [1984|neunzehnhundertvierundachtzig]. {play}Klötze fallen vom Himmel. {lie}Nur fällt hier nichts. Und Klötze gibt es auch nicht. {+0.4}{term}Der Computer von Alexei Paschitnow konnte nicht zeichnen. Er konnte nur schreiben. {brack}Also sind seine Klötze Schriftzeichen, wie die Buchstaben in diesem Satz.' },
  { id: 'tet2', ch: 'tet', gap: 0.9,
    en: '{table}The game itself is a table: ten columns, twenty rows. Every cell is either empty or taken. {step}To move a piece, the program erases it and writes it back, one row lower. {ask}But first it asks: are those four cells free? {no}If not, the piece stays where it is. {full}A full row is deleted, and everything above it is copied down. {+0.3}{all}Two hundred cells: that’s the whole world. {you}The falling is done by you.',
    de: '{table}Das Spiel ist eine Tabelle: zehn Spalten, zwanzig Zeilen. Jedes Feld ist leer oder belegt. {step}Um einen Stein zu bewegen, löscht das Programm ihn und schreibt ihn eine Zeile tiefer wieder hin. {ask}Vorher fragt es: Sind die vier Felder frei? {no}Wenn nicht, bleibt er liegen. {full}Eine volle Zeile wird gelöscht, und alles darüber rückt nach. {+0.3}{all}Zweihundert Felder, das ist die ganze Welt. {you}Das Fallen siehst nur du.' },

  { id: 'smb1', ch: 'smb', gap: 2.6,
    en: '{name}[Super Mario Bros.|Super Mario Brothers], [1985|nineteen eighty-five]. {play}A whole kingdom to run through. {size}It had to fit into forty kilobytes. A single photo on your phone is fifty times that size. {look}So look closely. {bush}This is a bush. {cloud}And this is a cloud. {+0.4}{same}It’s the same drawing, in a different color.',
    de: '{name}[Super Mario Bros.|Super Mario Brothers], [1985|neunzehnhundertfünfundachtzig]. {play}Ein ganzes Königreich zum Durchlaufen. {size}Es musste in vierzig Kilobyte passen. Ein Handyfoto ist fünfzigmal so groß. {look}Also sieh genau hin. {bush}Das ist ein Busch. {cloud}Und das ist eine Wolke. {+0.4}{same}Es ist dieselbe Zeichnung, nur in einer anderen Farbe.' },
  { id: 'smb2', ch: 'smb', gap: 0.9,
    en: '{belt}And the road ahead? It doesn’t exist yet. {two}The console remembers two screens, side by side, and no more. {run}While you run, {col}the strip you have just left behind is painted over with whatever comes next. {+0.3}{drum}The kingdom is a conveyor belt, {spot}and you are running on the spot.',
    de: '{belt}Und der Weg vor dir? Den gibt es noch nicht. {two}Die Konsole merkt sich zwei Bildschirme nebeneinander, mehr nicht. {run}Während du läufst, {col}wird der Streifen hinter dir mit dem übermalt, was als Nächstes kommt. {+0.3}{drum}Das Königreich ist ein Laufband, {spot}und du rennst auf der Stelle.' },

  { id: 'kart1', ch: 'kart', gap: 2.6,
    en: '{name}Super Mario Kart, [1992|nineteen ninety-two]. {play}A race track, stretching to the horizon, {lie}on a console that has no idea what a horizon is. {can}Its chip can take one flat picture, {rot}turn it, {zoom}and make it bigger or smaller. That’s all.',
    de: '{name}Super Mario Kart, [1992|neunzehnhundertzweiundneunzig]. {play}Eine Rennstrecke bis zum Horizont, {lie}auf einer Konsole, die gar nicht weiß, was ein Horizont ist. {can}Ihr Chip kann ein flaches Bild nehmen, {rot}es drehen {zoom}und es größer oder kleiner machen. Mehr nicht.' },
  { id: 'kart2', ch: 'kart', gap: 0.9,
    en: '{line}The trick happens between the lines. {each}Before every single line of the picture, the game changes the size. {far}Far lines: small. {near}Near lines: large. {strip}A hundred strips of one flat map, each stretched a little more than the last, {road}and your eye says: road. {+0.3}{karts}The drivers are flat, too: drawings, made in advance from every side.',
    de: '{line}Der Trick passiert zwischen den Zeilen. {each}Vor jeder Bildzeile ändert das Spiel die Größe. {far}Ferne Zeilen: klein. {near}Nahe Zeilen: groß. {strip}Hundert Streifen einer flachen Karte, jeder etwas stärker gestreckt als der vorige, {road}und dein Auge sagt: Straße. {+0.3}{karts}Auch die Fahrer sind flach: vorab gezeichnet, von allen Seiten.' },

  { id: 'doom1', ch: 'doom', gap: 2.6,
    en: '{name}Doom, [1993|nineteen ninety-three]. {play}Stairs, pits, dark corridors. {deep}You’d swear you were inside a building. {lie}You’re standing on a floor plan. {+0.4}{plan}Doom’s world is a flat drawing. Every area carries just two heights: {floor}one for its floor {ceil}and one for its ceiling. {room}That’s why no room in Doom ever lies above another.',
    de: '{name}Doom, [1993|neunzehnhundertdreiundneunzig]. {play}Treppen, Gruben, dunkle Hallen. {deep}Du würdest schwören, du stehst in einem Gebäude. {lie}Du stehst auf einem Grundriss. {+0.4}{plan}Die Welt von Doom ist eine flache Zeichnung. Jeder Bereich hat nur zwei Höhen: {floor}eine für den Boden {ceil}und eine für die Decke. {room}Darum liegt in Doom nie ein Raum über einem anderen.' },
  { id: 'doom2', ch: 'doom', gap: 0.9,
    en: '{cut}Long before you play, that plan is cut in two, {again}and again, {again2}and again, until it’s a tree. {ask}Wherever you stand, the tree knows which wall is nearest. {front}So Doom draws from front to back, column by column, {stop}and stops as soon as the screen is full. {+0.3}{never}What you can’t see is never drawn.',
    de: '{cut}Lange bevor du spielst, wird dieser Plan zerschnitten, {again}und wieder, {again2}und wieder, bis er ein Baum ist. {ask}Wo immer du stehst: Der Baum weiß, welche Wand am nächsten ist. {front}Also zeichnet Doom von vorn nach hinten, Spalte für Spalte, {stop}und hört auf, sobald der Schirm voll ist. {+0.3}{never}Was du nicht siehst, wird nie gezeichnet.' },

  { id: 'sm641', ch: 'sm64', gap: 2.6,
    en: '{name}Super Mario [64|sixty-four], [1996|nineteen ninety-six]. {play}Now the world really is three-dimensional. {free}You can walk wherever you like. {lie}So where’s the lie? {+0.4}{round}In the things that look round.',
    de: '{name}Super Mario [64|vierundsechzig], [1996|neunzehnhundertsechsundneunzig]. {play}Jetzt ist die Welt wirklich dreidimensional. {free}Du kannst laufen, wohin du willst. {lie}Wo also steckt die Lüge? {+0.4}{round}In den Dingen, die rund aussehen.' },
  { id: 'sm642', ch: 'sm64', gap: 0.9,
    en: '{tri}A smooth ball takes hundreds of triangles, and the console can afford only a few thousand for the whole picture. {flat}So the ball is a drawing. {tree}So is the tree. {turn}Flat as cardboard, and always facing the camera. {walk}Walk around them, and they turn with you. {+0.3}{out}Only when we leave the camera {see}do we see what is really standing there.',
    de: '{tri}Eine glatte Kugel braucht Hunderte Dreiecke. Die Konsole schafft für das ganze Bild nur ein paar Tausend. {flat}Also ist die Kugel eine Zeichnung. {tree}Und der Baum auch. {turn}Flach wie Pappe, immer der Kamera zugewandt. {walk}Gehst du um sie herum, drehen sie sich mit. {+0.3}{out}Erst wenn wir die Kamera verlassen, {see}sehen wir, was da wirklich steht.' },

  { id: 'gta1', ch: 'gta', gap: 2.6,
    en: '{name}Grand Theft Auto [III|three], [2001|two thousand and one]. {play}A whole city, {free}and you can drive wherever you want. {lie}That city doesn’t exist. {+0.4}{mem}It’s far too big for the thirty-two megabytes of the PlayStation 2. {bubble}What exists is a bubble around your car.',
    de: '{name}Grand Theft Auto [III|drei], [2001|zweitausendeins]. {play}Eine ganze Stadt, {free}und du kannst fahren, wohin du willst. {lie}Diese Stadt gibt es nicht. {+0.4}{mem}Sie ist viel zu groß für die zweiunddreißig Megabyte der [PlayStation 2|PlayStation zwei]. {bubble}Es gibt nur eine Blase rund um dein Auto.' },
  { id: 'gta2', ch: 'gta', gap: 0.9,
    en: '{ahead}What lies ahead is fetched from the disc while you drive. {behind}What lies behind is thrown away. {cars}Turn around, and the car you have just passed is gone. {+0.3}{fast}And because the disc couldn’t keep up with fast drivers, {air}the developers quietly made the air thicker: five percent more drag. {nobody}Hardly anyone noticed.',
    de: '{ahead}Was vor dir liegt, wird während der Fahrt von der Disc geholt. {behind}Was hinter dir liegt, wird weggeworfen. {cars}Dreh dich um, und das Auto von eben ist verschwunden. {+0.3}{fast}Und weil die Disc bei schnellen Fahrern nicht mitkam, {air}machten die Entwickler heimlich die Luft dicker: fünf Prozent mehr Widerstand. {nobody}Gemerkt hat es kaum jemand.' },

  { id: 'now1', ch: 'now', gap: 2.6,
    en: '{name}And today? {play}Take The Witcher [3|three], in its version of [2022|twenty twenty-two]: mountains, weather, light that is traced ray by ray. {count}A sharp [4K|four-K] picture has eight million pixels, {many}and real light is too expensive to work out for all of them.',
    de: '{name}Und heute? {play}Nehmen wir The Witcher [3|drei] in der Fassung von [2022|zweitausendzweiundzwanzig]: Berge, Wetter, Licht, Strahl für Strahl verfolgt. {count}Ein Bild in [4K|vier K] hat acht Millionen Pixel. {many}Echtes Licht ist zu teuer, um es für jedes davon auszurechnen.' },
  { id: 'now2', ch: 'now', gap: 0.9,
    en: '{lie}So the machine doesn’t. {+0.3}{quarter}It computes one pixel in four. {half}It skips every other picture entirely. {guess}A neural network fills in the rest. {seven}With all the tricks switched on, seven out of eight pixels were never computed. {+0.3}{guessed}They were guessed.',
    de: '{lie}Also lässt die Maschine es bleiben. {+0.3}{quarter}Sie berechnet nur jedes vierte Pixel. {half}Jedes zweite Bild überspringt sie ganz. {guess}Den Rest ergänzt ein neuronales Netz. {seven}Sind alle Tricks eingeschaltet, wurden sieben von acht Pixeln nie berechnet. {+0.3}{guessed}Sie sind geraten.' },

  { id: 'end1', ch: 'end', gap: 2.6,
    en: '{grid}Ten games, ten lies. {+0.3}{never}There was never enough memory, never enough time, never enough triangles. {idea}But there was always somebody who knew what your eye would fill in. {+0.6}{know}Now you know how it’s done. {+0.6}{again}And you’ll fall for it again.',
    de: '{grid}Zehn Spiele, zehn Lügen. {+0.3}{never}Nie war genug Speicher da, nie genug Zeit, nie genug Dreiecke. {idea}Aber immer war jemand da, der wusste, was dein Auge ergänzt. {+0.6}{know}Jetzt weißt du, wie es geht. {+0.6}{again}Und du wirst wieder darauf hereinfallen.' },
];
export const OUTRO = 8;      // seconds of picture after the last word
