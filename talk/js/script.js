// The narration of the talk film, in both languages. One entry is one scene and one take.
//   {name}            a cue: the film fires it when this point is spoken, the stage when the speaker clicks
//   {~name}           a cue that follows on its own: on stage it needs no click
//   {+0.6}            hold the silence at this point 0.6 seconds longer
//   [shown|spoken]    subtitles show the first form, the voice reads the second
//   *word*            the voice stresses this word; subtitles and notes show it plainly
// `gap` is the silence before the take in seconds, `seed` picks one of several readings. `title` is the one sentence the scene has to prove.
export const VOICE = {
  id: '6eK6wHSeLxyFPGMGtWZp',            // "Ralf ex Machina", the cloned voice of the speaker
  model: 'eleven_v4',
  settings: { stability: 0.5, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 1.0 },
};
export const BREATH = 0.3;                // seconds of air after a sentence
export const TIGHT = true;                // this voice hardly pauses: cut at the quietest point
export const LIFT = 4.5;                  // a stressed word is at most this many dB louder than its neighbours: the voice tends to shout

export const TITLE = { en: 'From spec to feature', de: 'Von der Spec zum Feature' };

export const CHAPTERS = [
  { id: 'open', en: 'Submitted months ago', de: 'Vor Monaten eingereicht' },
  { id: 'names', en: 'Names outlast tools', de: 'Namen überdauern Tools' },
  { id: 'spec', en: 'Spec first, then code', de: 'Erst die Spec, dann der Code' },
  { id: 'noise', en: 'Correct the noise', de: 'Fehlerkorrektur' },
  { id: 'end', en: 'What stays', de: 'Was bleibt' },
];

export const SCRIPT = [
  // ------------------------------------------------------------------ prologue
  { id: 'open', ch: 'open', gap: 2.2, seed: { de: 1 },
    title: { de: 'Ein Vortrag über KI altert vor dem ersten Applaus', en: 'A talk about AI ages before the first applause' },
    de: 'Willkommen zu meinem Vortrag über Spec-Driven Development mit semantischen Ankern. {no}Die Kernhypothese, die ich eigentlich bringen wollte, {~cut}macht keinen Sinn mehr. Für so etwas braucht man keine Frameworks mehr. {+0.5}{thanks}Somit danke für eure Aufmerksamkeit. {+0.4}{~over}Das war der Vortrag. {+2.0}Warum gibt es den Vortrag trotzdem im Programm? {+0.3}{but}Weil man so einen Vortrag Monate vorher einreicht. {jl}Bei der JavaLand liegen [169|hundertneunundsechzig] Tage zwischen Einreichschluss und Bühne, {~jc}bei der JCON [181|hunderteinundachtzig]. {dead1}Im September, zehn Tage nach dem ersten Einreichschluss, las man: Der Plan Mode ist tot. {dead2}Und im Dezember las man immer öfter: Spec-Driven Development *auch*.',
    en: 'Welcome to my talk on spec-driven development with semantic anchors. {no}The core thesis I was going to present {~cut}no longer makes sense. You don\'t need a framework for that any more. {+0.5}{thanks}So thank you for your attention. {+0.4}{~over}That was the talk. {+2.0}So why is this talk still on the programme? {+0.3}{but}Because you submit a talk like this months in advance. {jl}At JavaLand, [169|a hundred and sixty-nine] days lie between the deadline and the stage, {~jc}at [JCON|Jay-Con] [181|a hundred and eighty-one]. {dead1}In September, ten days after the first deadline, we read: plan mode is dead. {dead2}And in December we read it more and more often: so is spec-driven development.' },
  { id: 'who', ch: 'open', gap: 1.6, seed: { de: 2 },
    title: { de: 'Was stimmt auch in einem halben Jahr noch?', en: 'What will still be true in half a year?' },
    de: '{wave}Ich bin Ralf ex Machina, die Stimme aus der Maschine. {real}Der *echte* Ralf D. Müller steht auf der Bühne. {+0.3}{~fun}Einer muss ja die Fragen beantworten. {+0.3}{rule}Von ihm stammt die Regel: Sag nie, ein Sprachmodell kann das nicht. In zwei Wochen *kann* es das. {q}Umso wichtiger ist die Frage, was stehen bleibt.',
    en: '{wave}I am Ralf ex Machina, the voice from the machine. {real}The real [Ralf D. Müller|Ralf Dee Mueller] is on stage. {+0.3}{~fun}Somebody has to answer the questions. {+0.3}{rule}He has a rule: never say a language model can\'t do something. In two weeks it will. {q}All the more reason to ask what stays.' },

  // ------------------------------------------------------------------ act 1
  { id: 'sea', ch: 'names', gap: 2.0, seed: { de: 1 },
    title: { de: 'Werkzeuge treiben, Namen liegen fest', en: 'Tools drift, names hold' },
    de: '{boats}Oben treibt, was gerade neu ist: {~n1}Spec Kit, {~n2}OpenSpec, {~n3}BMAD, {~n4}Kiro. {good}Gute Werkzeuge. Welches davon in zwei Jahren noch fährt, weiß keiner. {dive}Darunter liegt, was sich *nicht* bewegt. {+0.5}{a1}[1976|Neunzehnhundertsechsundsiebzig]: Fagan Inspection. {~a2}[2000|Zweitausend]: Use Cases nach [Cockburn|Coburn]. {~a3}[2005|Zweitausendfünf]: [arc42|arc zweiundvierzig]. {~a4}[2009|Zweitausendneun]: Test-Driven Development nach der London School. {~a5}[2011|Zweitausendelf]: Architekturentscheidungen nach Nygard. {book}Das sind *Namen* für Methoden. Sie stehen in Büchern, Papers und zahllosen Diskussionen, und deshalb kennt sie auch das Sprachmodell. {anchor}Ralf nennt sie semantische Anker. {def}Ein kurzer Name ruft im Modell ein ganzes Wissensgebiet auf. {ex}Sag [arc42|arc zweiundvierzig], und es hat zwölf Kapitel im Kopf, von den Zielen bis zum Glossar. {~free}Keines davon musst du erklären.',
    en: '{boats}On the surface drifts whatever is new: {~n1}Spec Kit, {~n2}OpenSpec, {~n3}BMAD, {~n4}Kiro. {good}Good tools. Which of them will still sail in two years, nobody knows. {dive}Below lies what does not move. {+0.5}{a1}[1976|Nineteen seventy-six]: Fagan Inspection. {~a2}[2000|Two thousand]: use cases according to [Cockburn|Coburn]. {~a3}[2005|Two thousand and five]: [arc42|arc forty-two]. {~a4}[2009|Two thousand and nine]: test-driven development, London School. {~a5}[2011|Two thousand and eleven]: architecture decisions according to Nygard. {book}These are names for methods. They are in books, in papers, in countless discussions, and that is why the language model knows them too. {anchor}Ralf calls them semantic anchors. {def}A short name calls up a whole field of knowledge in the model. {ex}Say [arc42|arc forty-two], and it has twelve chapters in mind, from the goals to the glossary. {~free}You don\'t have to explain any of them.' },
  { id: 'case', ch: 'names', gap: 1.6,
    title: { de: 'Das Beispiel: eine Uhr für die Bühne', en: 'The example: a clock for the stage' },
    de: '{h}Und was bringt so ein Name? {clock}Das prüfen wir an etwas, das auf jede Bühne gehört: an einer Uhr. {left}Ein Vortrag dauert fünfundvierzig Minuten, und die Uhr zeigt, was davon noch übrig ist. {green}Sie ist grün. {yellow}Fünf Minuten vor Schluss wird sie gelb. {red}Und wenn die Zeit um ist, rot. {feat}Das ist der *ganze* Auftrag. {+0.4}{~what}Was soll da schon schiefgehen?',
    en: '{h}And what does a name like that get you? {clock}Let us test it on something every stage needs: a clock. {left}A talk lasts forty-five minutes, and the clock shows how much of it is left. {green}It is green. {yellow}Five minutes before the end, it turns yellow. {red}And when the time is up, red. {feat}That is the whole job. {+0.4}{~what}What could possibly go wrong?' },
  { id: 'ab', ch: 'names', gap: 1.6, seed: { de: 2 },
    title: { de: 'Drei Wörter drehen die Reihenfolge um', en: 'Three words turn the order around' },
    de: '{task}Für diesen Film ging der Auftrag an drei Modelle, an jedes dreimal. {a}Erst mit dem Satz: Bau das und schreib Tests. {strA}Jeder Streifen ist eine echte Antwort: {~leg}hell der Code, rot die Tests. {obsA}Der *Code* kam immer zuerst. {b}Dann mit drei Wörtern: TDD, London School. {strB}Neun Antworten, und jedes Mal kam der *Test* vor der Uhr. {how}Von außen nach innen, mit Mocks für die Nachbarn. *Nichts* davon stand im Auftrag.',
    en: '{task}For this film, the job went to three models, three times each. {a}First with the sentence: implement this and add tests. {strA}Every strip is a real answer: {~leg}the code is light, the tests are red. {obsA}The code always came first. {b}Then with three words: TDD, London School. {strB}Nine answers, and every time the test came before the clock. {how}From the outside in, with mocks for the neighbours. None of that was in the prompt.' },
  { id: 'bp', ch: 'names', gap: 1.4, seed: { de: 1 },
    title: { de: '„Best Practices“ ist kein Name', en: '“Best practices” is not a name' },
    de: '{c}Und wenn man gute Tests nach Best Practices verlangt? {strC}Dann kommen die meisten Tests. {none}Aber in keinem einzigen Lauf kommen sie zuerst. {why}Best Practices *klingt* präzise. Nur hat jeder ein *anderes* Buch dazu gelesen.',
    en: '{c}And if you ask for good tests that follow best practices? {strC}Then you get the most tests. {none}But not once do they come first. {why}Best practices sounds precise. It is just that everyone has read a different book about them.' },
  { id: 'crit', ch: 'names', gap: 1.6, seed: { de: 1 },
    title: { de: 'Ein Anker ist präzise, reich und konsistent', en: 'An anchor is precise, rich and consistent' },
    de: 'Drei Dinge machen aus einem Wort einen Anker. {p1}Er ist präzise: Dahinter steht ein bestimmtes Werk. {p2}Er ist reich: Am Namen hängt eine ganze Methode. {wb}Sag Working Backwards, und du bekommst eine Pressemitteilung samt Fragenkatalog, in sechs von sechs Läufen. {~wb0}Ohne den Namen: in *keinem*. {p3}Und er ist konsistent: Alle verstehen dasselbe. {cerc}Abkürzungen fallen da gern durch. Gesucht war einmal [CERC|C, E, R, C], ein Verfahren für die Krisenkommunikation. {~india}Gemeldet hat sich die indische Strombehörde. {test}Den Test machst du mit einer *einzigen* Frage: Was verbindest du mit diesem Begriff?',
    en: 'Three things turn a word into an anchor. {p1}It is precise: one particular work stands behind it. {p2}It is rich: a whole method hangs on the name. {wb}Say Working Backwards, and you get a press release and a list of questions and answers, in six out of six runs. {~wb0}Without the name: in none. {p3}And it is consistent: everyone understands the same thing. {cerc}Abbreviations tend to fail here. Someone once asked for [CERC|C, E, R, C], a method for crisis communication. {~india}The Indian electricity regulator picked up. {test}You run the test with a single question: what do you associate with this term?' },
  { id: 'limit', ch: 'names', gap: 1.6, seed: { de: 2, en: 1 },
    title: { de: 'Der Anker sagt wie, nicht was', en: 'The anchor says how, not what' },
    de: '{h}Also einfach überall einen Anker davor, und alles wird gut? {+0.3}Leider nein. {own}Ohne ihn waren alle neun Uhren gegen einen zweiten Druck auf Start gesichert. {lost}Mit ihm war es *keine*. {note}Einmal aus Versehen gedrückt, und die meisten fangen wieder bei fünfundvierzig an. {m}Der Anker sagt, *wie* gearbeitet wird. {m2}*Was* gebaut werden soll, musst du schon selbst sagen.',
    en: '{h}So just put an anchor in front of everything, and all will be well? {+0.3}Sadly, no. {own}Without it, all nine clocks were protected against a second press of start. {lost}With it, not one of them was. {note}One press by accident, and most of them begin again at forty-five. {m}The anchor says how to work. {m2}What to build, you have to say yourself.' },

  // ------------------------------------------------------------------ act 2
  { id: 'source', ch: 'spec', gap: 2.0, seed: { de: 2 },
    title: { de: 'Stoppuhr oder Wanduhr?', en: 'Stopwatch or wall clock?' },
    de: '{axis}Woher weiß unsere Uhr, wie viel Zeit vergangen ist? {stop}Sie kann die Sekunden zählen, wie eine Stoppuhr. {wall}Oder sie schaut auf die Uhrzeit, wie auf eine Uhr an der Wand. {hole}Im Auftrag steht davon nichts. {split}Siebenundzwanzig Läufe haben trotzdem gewählt: {~s12}zwölfmal die Stoppuhr, {~s15}fünfzehnmal die Wanduhr. {same}Zum Teil war es dasselbe Modell mit demselben Prompt. {diff}Meistens merkt das keiner. {+0.3}{~late}Bis mitten im Vortrag der Rechner abstürzt. {m}*Falsch* ist keine der beiden Antworten. {m2}Es hatte nur niemand *entschieden*.',
    en: '{axis}How does our clock know how much time has passed? {stop}It can count the seconds, like a stopwatch. {wall}Or it looks at the time of day, like a clock on the wall. {hole}The job says nothing about that. {split}Twenty-seven runs chose anyway: {~s12}twelve times the stopwatch, {~s15}fifteen times the wall clock. {same}In some cases it was the same model with the same prompt. {diff}Most of the time, nobody notices. {+0.3}{~late}Until the computer crashes in the middle of the talk. {m}Neither answer is wrong. {m2}It is just that nobody had decided.' },
  { id: 'ask', ch: 'spec', gap: 1.6,
    title: { de: 'Das Modell fragt, bevor es baut', en: 'The model asks before it builds' },
    de: '{h}Also lassen wir uns *fragen*, bevor gebaut wird. {soc}Sokratische Methode, höchstens drei Fragen auf einmal. {~mece}[MECE|Mi-si], also lückenlos und ohne Überschneidung. {q}Gleich in der ersten Runde: Was zeigt die Uhr, wenn die Zeit um ist? {hit}Alle siebenundzwanzig waren bei null einfach stehen geblieben. {ans}Wir wollen aber *wissen*, wie weit wir überziehen. Also zählt sie weiter. {crash}In der zweiten Runde will das Modell nach einem Absturz wieder bei fünfundvierzig anfangen und bittet uns, das zu prüfen. {no}Nein. Sie soll weiterlaufen, als wäre nichts gewesen. {done}Zwei Runden, sechs Fragen. {+0.3}{~one}Einer muss ja die Antworten geben.',
    en: '{h}So we let the model ask us before it builds. {soc}Socratic Method, at most three questions at a time. {~mece}[MECE|Mee-see], so no gaps and no overlaps. {q}In the very first round: what does the clock show when the time is up? {hit}All twenty-seven had simply stopped at zero. {ans}But we want to know how far over we are. So it keeps counting. {crash}In the second round, the model wants to start again at forty-five after a crash, and asks us to check that. {no}No. It should go on as if nothing had happened. {done}Two rounds, six questions. {+0.3}{~one}Somebody has to give the answers.' },
  { id: 'uc', ch: 'spec', gap: 1.6,
    title: { de: 'Eine Spec hält Entscheidungen prüfbar fest', en: 'A spec records decisions you can check' },
    de: '{h}Aus den Antworten wird eine Spec. {uc}Ein Use Case nach [Cockburn|Coburn], fully dressed: {main}der gerade Weg {~ext}und jede Abzweigung. {br}Die Regeln in EARS: ein Satz je Regel, und jede bekommt eine Nummer. {br11}Regel elf ist die, die *gefehlt* hat. {gh}Dazu Beispiele in Gherkin, an denen sich jede Regel prüfen lässt. Die Uhr stürzt bei fünfunddreißig ab. {~gh2}Eine Minute später startet sie neu und zeigt vierunddreißig. {size}Das Ganze hat [181|hunderteinundachtzig] Zeilen. {names}Und *keine* davon musste ein Framework vorgeben. Es reichten drei Namen.',
    en: '{h}The answers become a spec. {uc}A use case according to [Cockburn|Coburn], fully dressed: {main}the straight path {~ext}and every branch. {br}The rules in EARS: one sentence per rule, and each gets a number. {br11}Rule eleven is the one that was missing. {gh}Then examples in Gherkin, with which every rule can be checked. The clock crashes at thirty-five. {~gh2}One minute later it starts again and shows thirty-four. {size}All of it takes [181|a hundred and eighty-one] lines. {names}And no framework had to prescribe a single one. Three names were enough.' },
  { id: 'adr', ch: 'spec', gap: 1.6,
    title: { de: 'Jede Entscheidung hat ihren Preis', en: 'Every decision has its price' },
    de: '{h}Und die Stoppuhr? {+0.2}{~dead}Die stirbt mit dem Programm. {wall}Wer nach dem Absturz weiterzählen will, braucht die Uhr an der Wand. {adr}Ein [ADR|A, D, R] nach Nygard hält fest, was entschieden wurde und *warum*. {pugh}Eine Pugh-Matrix zeigt, was das kostet: besser, gleich, schlechter. {minus}Ein Minus blieb stehen: {jump}Stellt der Rechner mitten im Vortrag seine Uhr nach, springt unsere mit. {fix}Damit können wir leben. Aber jetzt *wissen* wir es. {early}Entschieden, *bevor* es eine Zeile Code gab.',
    en: '{h}And the stopwatch? {+0.2}{~dead}It dies with the program. {wall}To go on counting after a crash, you need the clock on the wall. {adr}An [ADR|A, D, R] according to Nygard records what was decided and why. {pugh}A Pugh matrix shows what that costs: better, same, worse. {minus}One minus remained: {jump}if the computer corrects its time in the middle of the talk, our clock jumps with it. {fix}We can live with that. But now we know. {early}Decided before there was a single line of code.' },
  { id: 'again', ch: 'spec', gap: 1.6, seed: { de: 1 },
    title: { de: 'Was in der Spec steht, wird auch gebaut', en: 'What is in the spec gets built' },
    de: '{h}Jetzt noch einmal dieselben drei Modelle, je dreimal, diesmal mit der Spec. {d1}Nach einem Absturz weiterzählen: neunmal eingebaut. {d2}Der zweite Druck auf Start: neunmal ohne Wirkung. {m}Der Anker lenkt das *Wie*. {~m2}Die Spec legt das *Was* fest. {sdd}Mehr heißt Spec-Driven Development nicht: *erst* das Was, dann der Code.',
    en: '{h}Now the same three models again, three times each, this time with the spec. {d1}Go on counting after a crash: built in nine times. {d2}The second press of start: ignored nine times. {m}The anchor steers the how. {~m2}The spec settles the what. {sdd}Spec-Driven Development means nothing more than that: first the what, then the code.' },
  { id: 'file', ch: 'spec', gap: 1.6, seed: { de: 2 },
    title: { de: 'Eine Datei aus Namen ersetzt den langen Prompt', en: 'A file of names replaces the long prompt' },
    de: '{h}Das alles tippt niemand jedes Mal. {file}Es steht einmal in einer Datei im Repository. {names}Sie besteht fast nur aus *Namen*. {done}Und sie sagt, was fertig heißt: Tests grün, Befunde behoben, Doku aktuell. {share}Sie liegt unter Versionskontrolle wie der Code. Wer das Projekt klont, arbeitet mit denselben Regeln. {short}Halte sie kurz. In einer Studie von [2026|zweitausendsechsundzwanzig] lösten Agenten mit solchen Dateien im Schnitt nicht *mehr* Aufgaben, kosteten aber ein Fünftel mehr. {own}Schreib also nur hinein, was das Modell nicht wissen *kann*: deine Entscheidungen.',
    en: '{h}Nobody types all of this every time. {file}It is written down once, in a file in the repository. {names}It consists almost entirely of names. {done}And it says what done means: tests green, findings fixed, docs current. {share}It is under version control, like the code. Whoever clones the project works by the same rules. {short}Keep it short. In a study from [2026|twenty twenty-six], agents with such files did not solve more tasks on average, but cost a fifth more. {own}So write down only what the model cannot know: your decisions.' },
  { id: 'run', ch: 'spec', gap: 1.6,
    title: { de: 'Vom Test führt ein Faden zurück zur Absicht', en: 'A thread leads from the test back to the intent' },
    de: '{go}Danach ist der Prompt sehr kurz: Implement [UC-1|U, C, one]. {red}Nach anderthalb Minuten stehen da sechsunddreißig Tests, einunddreißig davon rot. {why}So soll es sein. Ein Test, der *nie* rot war, beweist nichts. {five}Und die fünf grünen? Die prüfen, dass nichts passiert. {+0.3}{~empty}Im leeren Programm passiert tatsächlich nichts. {green}Eine Viertelminute später sind alle grün. {id}Jeder Test trägt die Nummer seiner Regel. {t1}Vom Test führt der Faden zur Regel, {~t2}von der Regel zur Frage, {~t3}und von der Frage zu dem, was wir *wollten*.',
    en: '{go}After that, the prompt is very short: implement [UC-1|U, C, one]. {red}After a minute and a half there are thirty-six tests, thirty-one of them red. {why}That is how it should be. A test that was never red proves nothing. {five}And the five green ones? They check that nothing happens. {+0.3}{~empty}In an empty program, nothing does. {green}A quarter of a minute later, all of them are green. {id}Every test carries the number of its rule. {t1}From the test, the thread leads to the rule, {~t2}from the rule to the question, {~t3}and from the question to what we wanted.' },

  // ------------------------------------------------------------------ act 3
  { id: 'shannon', ch: 'noise', gap: 2.2, seed: { de: 1 },
    title: { de: 'Das Modell ist ein verrauschter Kanal', en: 'The model is a noisy channel' },
    de: '{h}Sind wir fertig? {no}Nein. {two}Wir haben es ja gesehen: dasselbe Modell, derselbe Prompt, zwei *verschiedene* Antworten. Dafür gibt es ein Bild, und es liegt noch tiefer als unsere Anker. {fig}[1948|Neunzehnhundertachtundvierzig] zeichnet es Claude Shannon: Eine Nachricht geht durch einen Kanal, und der Kanal rauscht. {proof}Shannon beweist: Sie kann *trotzdem* fast fehlerfrei ankommen, wenn man den Kanal nicht überlastet und genug Redundanz mitschickt. {ingo}Ingo Eichhorst hat dieses Bild auf der JavaLand [2026|zweitausendsechsundzwanzig] auf Sprachmodelle übertragen. {llm}Das Modell ist der verrauschte Kanal. {princ}Ralf nennt das Eichhorst\'s Principle: Verlässlicher Code kommt nicht vom perfekten Prompt, sondern von der *Fehlerkorrektur* drumherum.',
    en: '{h}Are we done? {no}No. {two}We have seen it: same model, same prompt, two different answers. There is a picture for that, and it lies even deeper than our anchors. {fig}In [1948|nineteen forty-eight], Claude Shannon draws it: a message goes through a channel, and the channel is noisy. {proof}Shannon proves: it can still arrive almost free of errors, if you don\'t overload the channel and send enough redundancy along. {ingo}At JavaLand [2026|twenty twenty-six], Ingo Eichhorst applied this picture to language models. {llm}The model is the noisy channel. {princ}Ralf calls it Eichhorst\'s Principle: reliable code does not come from the perfect prompt, but from the error correction around it.' },
  { id: 'chan', ch: 'noise', gap: 1.6, seed: { de: 1 },
    title: { de: 'Redundanz schlägt Rauschen, bis zu einer Grenze', en: 'Redundancy beats noise, up to a limit' },
    de: '{send}Hier geht Regel fünf durch einen Kanal, Bit für Bit. {n1}Kippen fünf von hundert Bits, ist sie kaum noch zu lesen. {code}Jetzt schicken wir jedes Bit siebenmal und lassen die Mehrheit entscheiden. {ok}Sie kommt an. {more}Drehst du das Rauschen weiter auf, hilft irgendwann auch das nicht mehr. {small}Dann brauchst du keinen *längeren* Prompt, sondern eine *kleinere* Aufgabe.',
    en: '{send}Here, rule five goes through a channel, bit by bit. {n1}If five in a hundred bits flip, it is hard to read. {code}Now we send every bit seven times and let the majority decide. {ok}It arrives. {more}Turn the noise up further, and at some point even that no longer helps. {small}Then you don\'t need a longer prompt, but a smaller task.' },
  { id: 'layers', ch: 'noise', gap: 1.6, seed: { de: 1 },
    title: { de: 'Jede Prüfung fängt eine andere Art von Fehler', en: 'Every check catches a different kind of error' },
    de: '{h}In der Software heißt Redundanz: auf *mehreren* Ebenen prüfen. {l1}Der Compiler findet, was kein Java ist. {l2}Der Test findet, was die Regel verletzt. {l3}Das Review findet, woran *keiner* gedacht hat. {fresh}Und zwar in einer frischen Session, mit einem anderen Modell. Die *eigenen* blinden Flecken sieht niemand. {p}Der Prompt: Review [UC-1|U, C, one]. {meth}Wie das geht, steht in der Projektdatei: Fagan Inspection und [OWASP|O-Wasp] Top [10|Ten].',
    en: '{h}In software, redundancy means: check on several levels. {l1}The compiler finds what is not Java. {l2}The test finds what breaks the rule. {l3}The review finds what nobody thought of. {fresh}In a fresh session, that is, with a different model. Nobody sees their own blind spots. {p}The prompt: review [UC-1|U, C, one]. {meth}How to do that is in the project file: Fagan Inspection and [OWASP|Oh-wasp] Top [10|Ten].' },
  { id: 'found', ch: 'noise', gap: 1.6, seed: { de: 2 },
    title: { de: 'Grüne Tests heißen noch nicht fertig', en: 'Green tests do not mean done' },
    de: '{h}So sah das bei unserer Uhr aus. {r1}Erstes Review: neunundsechzig grüne Tests, und *trotzdem* acht Befunde. Einer davon: Liegt dein Finger beim Start noch auf der Reset-Taste, springt die Uhr gleich wieder auf fünfundvierzig. {r2}Alles behoben, vierundneunzig grüne Tests. Zweites Review: neun *neue* Befunde. Läuft das Programm aus Versehen doppelt, kann die eine Uhr den Vortrag der anderen löschen. {r3}Dritte Runde: hundertneunzehn Tests, noch fünf Befunde. {~deep}Und der einzige schwere steckt nicht mehr im Code, sondern in *unserer* Spec: Sie verspricht mehr, als die Uhr hält. {rule}Deshalb verlangt die Projektdatei nicht: kein Befund. Sie verlangt: *jeder* Befund behoben oder beantwortet.',
    en: '{h}This is how it went with our clock. {r1}First review: sixty-nine green tests, and still eight findings. One of them: if your finger is still on the reset key when you start, the clock jumps straight back to forty-five. {r2}All fixed, ninety-four green tests. Second review: nine new findings. If the program runs twice by accident, one clock can wipe the talk of the other. {r3}Third round: a hundred and nineteen tests, still five findings. {~deep}And the only major one is no longer in the code, but in our spec: it promises more than the clock can keep. {rule}That is why the project file does not ask for zero findings. It asks for every finding to be fixed or answered.' },
  { id: 'wrong', ch: 'noise', gap: 1.6, seed: { de: 2 },
    title: { de: 'Sauberer Code kann das Falsche tun', en: 'Clean code can do the wrong thing' },
    de: '{h}Eine Sorte Fehler rutscht durch *jede* Prüfung. {slot}Dein Vortrag soll von zwei bis Viertel vor drei gehen. {late}Der Beamer streikt, und du fängst erst um sechs nach zwei an. {green}Um Viertel vor drei ist deine Zeit um. Unsere Uhr zeigt noch sechs Minuten, in sattem *Grün*. {+0.3}{door}In der Tür steht schon der nächste Vortrag. {ok}Dabei sind alle Tests grün, und jede Regel ist erfüllt. {offer}Im Interview hatte das Modell sogar angeboten, die Uhr zur geplanten Zeit zu starten. {~no}Wir haben *abgelehnt*. {why}Denn *wozu* die Uhr da ist, hat keiner gefragt, und wir haben es keinem gesagt. {pop}Avraham [Poupko|Pupko] unterscheidet *Purpose* und *Task*. {purp}Aufgaben kannst du abgeben. Das *Warum* nicht.',
    en: '{h}One kind of error slips through every check. {slot}Your talk is scheduled from two o\'clock to a quarter to three. {late}The projector is on strike, and you don\'t start until six minutes past two. {green}At a quarter to three, your time is up. Our clock still shows six minutes, in the friendliest green. {+0.3}{door}And the next speaker is already standing in the door. {ok}Yet all tests are green, and every rule is met. {offer}In the interview, the model had even offered to start the clock at the scheduled time. {~no}We declined. {why}Because nobody asked what the clock is for, and we never said. {pop}Avraham [Poupko|Poopko] draws a line between purpose and task. {purp}You can delegate the task. Not the purpose.' },

  // ------------------------------------------------------------------ epilogue
  { id: 'purpose', ch: 'end', gap: 2.0, seed: { de: 2 },
    title: { de: 'Ein Satz mehr', en: 'One more sentence' },
    de: '{h}Also noch einmal derselbe Auftrag, mit *einem* Satz mehr. {sent}Purpose: The next speaker can start on time. {six}Jetzt zählen sechs von neun Uhren auf das Ende des Slots. Vorher war es *keine*. {ask}Zwei fragen sogar nach, ob die Diskussion noch dazugehört. {small}Nur das kleinste Modell überliest den Satz, und zwar dreimal. {+0.4}{own}Lach nicht. Die Uhr für *diesen* Vortrag kannte das Ende ihres Slots auch nicht, bis zum [25.|fünfundzwanzigsten] Dezember. {clock}Jetzt kennt sie es.',
    en: '{h}So, the same job once more, with one more sentence. {sent}Purpose: the next speaker can start on time. {six}Now six out of nine clocks count to the end of the slot. Before, not one of them did. {ask}Two even ask whether the discussion is part of it. {small}Only the smallest model overlooks the sentence, three times in a row. {+0.4}{own}Don\'t laugh. The clock for this very talk did not know the end of its slot either, until the twenty-fifth of December. {clock}Now it does.' },
  { id: 'close', ch: 'end', gap: 2.0, seed: { de: 1 },
    title: { de: 'Was bleibt', en: 'What stays' },
    de: '{h}Die Boote treiben weiter. Bis zum Vortrag sind es vermutlich andere. {k}Darunter bleibt es ruhig. {+0.6}{dead}Ist Spec-Driven Development also tot? {boat}Das Framework vielleicht. {live}Die Spec *nicht*: Einer muss ja sagen, was er will. {+0.6}{k1}Nenne die Methode beim Namen. {k2}Schreib auf, was gebaut wird und was fertig heißt. {k3}Prüfe auf mehr als einer Ebene. {old}Nichts davon ist neu. *Deshalb* hält es. {take}Die Liste der Anker und die Projektdatei kannst du mitnehmen. {~bye}Den Rest erzählt der *echte* Ralf. {+0.4}Falls sich bis dahin nichts ändert. {+0.8}{end}Und diesmal *wirklich*: Danke für eure Aufmerksamkeit. {+0.4}Das war der Vortrag.',
    en: '{h}The boats drift on. By the time of the talk, they will probably be different ones. {k}Below, all is calm. {+0.6}{dead}So is Spec-Driven Development dead? {boat}The framework, maybe. {live}The spec is not: somebody has to say what they want. {+0.6}{k1}Call the method by its name. {k2}Write down what to build and what done means. {k3}Check on more than one level. {old}None of this is new. That is why it holds. {take}The list of anchors and the project file are yours to take. {~bye}The real Ralf will tell you the rest. {+0.4}Unless something changes before then. {+0.8}{end}And this time for real: thank you for your attention. {+0.4}That was the talk.' },
];

export const OUTRO = 8;

export const SENTENCE_PAUSE = 0.2;

// Split a take into what is spoken, what is shown, where the cues sit and where pauses grow.
// A marked word gets no instruction: the tag [emphatic] made this voice shout it, louder, higher and longer than its
// neighbours. The marks stay as notes on where the stress belongs.
const stress = (word) => word;
export { LINES } from './dialog.js';        // what the machine says on stage

export const plain = (spoken) => spoken.replace(/\[emphatic\] /g, '');

export function parseTake(src) {
  let spoken = '', shown = '', subStart = 0, subText = '';
  const marks = {}, here = {}, auto = [],              // marks: where a cue sits in the spoken text, here: where it sits in the text people read
    subs = [], pauses = [], stressed = [];
  const flush = () => { if (subText.trim()) subs.push({ from: subStart, to: spoken.length, text: subText.trim() }); subStart = spoken.length; subText = ''; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '{') {
      const j = src.indexOf('}', i), name = src.slice(i + 1, j);
      if (name[0] === '+') {
        const last = pauses[pauses.length - 1];
        if (last && spoken.length - last.at <= 2) last.add = Number(name); else pauses.push({ at: spoken.length, add: Number(name) });
      } else if (name[0] === '~') { marks[name.slice(1)] = spoken.length; here[name.slice(1)] = shown.length; auto.push(name.slice(1)); } else { marks[name] = spoken.length; here[name] = shown.length; }
      i = j; continue;
    }
    if (c === '[') {
      const j = src.indexOf(']', i), [a, b] = src.slice(i + 1, j).split('|');
      shown += a; subText += a; spoken += b; i = j; continue;
    }
    if (c === '*') {
      const j = src.indexOf('*', i + 1), word = src.slice(i + 1, j);
      shown += word; subText += word; spoken += stress(word); stressed.push({ from: spoken.length - word.length, to: spoken.length }); i = j; continue;
    }
    spoken += c; shown += c; subText += c;
    if ((c === '.' || c === '?' || c === '!') && (src[i + 1] === ' ' || i === src.length - 1) && !/\b[A-Z]\.$/.test(spoken)) {
      flush();
      if (i < src.length - 1) pauses.push({ at: spoken.length, add: SENTENCE_PAUSE });
    }
  }
  flush();
  return { spoken, shown, marks, here, auto, subs, pauses, stressed };
}
