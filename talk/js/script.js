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

export const TITLE = { en: 'From spec to feature', de: 'Vom Spec zum Feature' };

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
    de: '{boats}Oben treibt, was gerade neu ist: {~n1}Spec Kit, {~n2}OpenSpec, {~n3}BMAD, {~n4}Kiro. {good}Gute Werkzeuge. Welches davon in zwei Jahren noch fährt, weiß keiner. {dive}Darunter liegt, was sich *nicht* bewegt. {+0.5}{a1}[1976|Neunzehnhundertsechsundsiebzig]: Fagan Inspection. {~a2}[2000|Zweitausend]: Use Cases nach [Cockburn|Coburn]. {~a3}[2005|Zweitausendfünf]: [arc42|arc zweiundvierzig]. {~a4}[2009|Zweitausendneun]: Test-Driven Development nach der London School. {~a5}[2011|Zweitausendelf]: Architekturentscheidungen nach Nygard. {book}Das sind *Namen* für Methoden. Sie stehen in Büchern, Papers und zahllosen Diskussionen, und deshalb kennt sie auch das Sprachmodell. {anchor}Ralf nennt sie semantische Anker.',
    en: '{boats}On the surface drifts whatever is new: {~n1}Spec Kit, {~n2}OpenSpec, {~n3}BMAD, {~n4}Kiro. {good}Good tools. Which of them will still sail in two years, nobody knows. {dive}Below lies what does not move. {+0.5}{a1}[1976|Nineteen seventy-six]: Fagan Inspection. {~a2}[2000|Two thousand]: use cases according to [Cockburn|Coburn]. {~a3}[2005|Two thousand and five]: [arc42|arc forty-two]. {~a4}[2009|Two thousand and nine]: test-driven development, London School. {~a5}[2011|Two thousand and eleven]: architecture decisions according to Nygard. {book}These are names for methods. They are in books, in papers, in countless discussions, and that is why the language model knows them too. {anchor}Ralf calls them semantic anchors.' },
  { id: 'case', ch: 'names', gap: 1.6, seed: { de: 1 },
    title: { de: 'Das Beispiel: ein Abstract nach der Frist ändern', en: 'The example: change an abstract after the deadline' },
    de: '{h}Und was bringt so ein Name? {portal}Das prüfen wir an einem Beispiel, das jeder kennt, der Vorträge hält. {talk}Dieser hier ist eingereicht. {sent}Dann stimmt ein Satz nicht mehr. [237|Zweihundertsiebenunddreißig] Anker hat der Katalog, steht da. {~now}Inzwischen sind es [280|zweihundertachtzig]. {btn}Also: Abstract bearbeiten. {~grey}Geht nicht, die Frist ist vorbei. {want}Das wollen wir *besser* machen. {f1}*Vor* der Frist wird die Änderung sofort gespeichert. {f2}*Nach* der Frist wird sie zum Antrag, und das Programmkomitee bekommt eine Mail. {feat}Das ist unser Feature.',
    en: '{h}And what does a name like that get you? {portal}Let us test it on an example that everyone who gives talks will know. {talk}This one has been submitted. {sent}Then one sentence is no longer true. The catalogue has [237|two hundred and thirty-seven] anchors, it says. {~now}By now there are [280|two hundred and eighty]. {btn}So: edit the abstract. {~grey}Not possible, the deadline has passed. {want}We want to do better. {f1}Before the deadline, the change is saved at once. {f2}After the deadline it becomes a request, and the program committee gets a mail. {feat}That is our feature.' },
  { id: 'ab', ch: 'names', gap: 1.6, seed: { de: 1 },
    title: { de: 'Drei Wörter drehen die Arbeitsweise um', en: 'Three words turn the way of working around' },
    de: '{task}Für diesen Film ging der Auftrag an drei Modelle, an jedes dreimal. {a}Erst mit dem Satz: Bau das und schreib Tests. {strA}Jeder Streifen ist eine echte Antwort: {~leg}hell der Code, rot die Tests. {obsA}Der *Code* kam immer zuerst. {b}Dann mit drei Wörtern: TDD, London School. {strB}Neun Antworten, und jedes Mal kam zuerst der *Test*. {how}Von außen nach innen, mit Mocks für die Nachbarn. *Nichts* davon stand im Auftrag.',
    en: '{task}For this film, the job went to three models, three times each. {a}First with the sentence: implement this and add tests. {strA}Every strip is a real answer: {~leg}the code is light, the tests are red. {obsA}The code always came first. {b}Then with three words: TDD, London School. {strB}Nine answers, and nine times the test came first. {how}From the outside in, with mocks for the neighbours. None of that was in the prompt.' },
  { id: 'bp', ch: 'names', gap: 1.4, seed: { de: 1 },
    title: { de: '„Best Practices“ ist kein Name', en: '“Best practices” is not a name' },
    de: '{c}Und wenn man gute Tests nach Best Practices verlangt? {strC}Dann kommen die meisten Tests. {none}Aber in keinem einzigen Lauf kommen sie zuerst. {why}Best Practices *klingt* präzise. Nur hat jeder ein *anderes* Buch dazu gelesen.',
    en: '{c}And if you ask for good tests that follow best practices? {strC}Then you get the most tests. {none}But not once do they come first. {why}Best practices sounds precise. It is just that everyone has read a different book about them.' },
  { id: 'crit', ch: 'names', gap: 1.6, seed: { de: 1 },
    title: { de: 'Ein Anker ist präzise, reich und konsistent', en: 'An anchor is precise, rich and consistent' },
    de: 'Drei Dinge machen aus einem Wort einen Anker. {p1}Er ist präzise: Dahinter steht ein bestimmtes Werk. {p2}Er ist reich: Am Namen hängt eine ganze Methode. {wb}Sag Working Backwards, und du bekommst eine Pressemitteilung samt Fragenkatalog, in sechs von sechs Läufen. {~wb0}Ohne den Namen: in *keinem*. {p3}Und er ist konsistent: Alle verstehen dasselbe. {cerc}Abkürzungen fallen da gern durch. Gesucht war einmal [CERC|C, E, R, C], ein Verfahren für die Krisenkommunikation. {~india}Gemeldet hat sich die indische Strombehörde. {test}Den Test machst du mit einer *einzigen* Frage: Was verbindest du mit diesem Begriff?',
    en: 'Three things turn a word into an anchor. {p1}It is precise: one particular work stands behind it. {p2}It is rich: a whole method hangs on the name. {wb}Say Working Backwards, and you get a press release and a list of questions and answers, in six out of six runs. {~wb0}Without the name: in none. {p3}And it is consistent: everyone understands the same thing. {cerc}Abbreviations tend to fail here. Someone once asked for [CERC|C, E, R, C], a method for crisis communication. {~india}The Indian electricity regulator picked up. {test}You run the test with a single question: what do you associate with this term?' },
  { id: 'limit', ch: 'names', gap: 1.6, seed: { de: 2 },
    title: { de: 'Der Anker sagt wie, nicht was', en: 'The anchor says how, not what' },
    de: '{h}Also einfach überall einen Anker davor, und alles wird gut? {+0.3}Leider nein. {own}Ohne ihn bauten alle neun Läufe von sich aus eine Prüfung ein: Ändern darf nur, wer den Vortrag eingereicht hat. {lost}Mit ihm taten das nur drei von neun. {note}Die übrigen sechs setzten den Punkt auf die Liste der offenen Fragen. {m}Der Anker sagt, *wie* gearbeitet wird. {m2}*Was* gebaut werden soll, musst du schon selbst sagen.',
    en: '{h}So just put an anchor in front of everything, and all will be well? {+0.3}Sadly, no. {own}Without it, all nine runs added a check on their own: only the person who submitted the talk may change it. {lost}With it, only three of nine did. {note}The other six put it on their list of open points. {m}The anchor says how to work. {m2}What to build, you have to say yourself.' },

  // ------------------------------------------------------------------ act 2
  { id: 'instant', ch: 'spec', gap: 2.0, seed: { de: 1 },
    title: { de: 'Die Lücke steht zwischen zwei Sätzen', en: 'The gap sits between two sentences' },
    de: '{axis}Was gilt, wenn jemand *genau* zum Fristende speichert? {txt}Im Auftrag steht: vor der Frist. Und: nach der Frist. {hole}Für den Moment *dazwischen* steht da nichts. {split}Siebenundzwanzig Läufe haben trotzdem geantwortet. {~s11}Elf sagen: noch rechtzeitig. {~s16}Sechzehn sagen: zu spät. {same}Zum Teil war es dasselbe Modell mit demselben Prompt. {m}Kein Lauf hat falsch programmiert. {m2}Es hatte nur niemand *entschieden*.',
    en: '{axis}What happens if someone saves exactly at the deadline? {txt}The job says: before the deadline. And: after the deadline. {hole}About the moment in between, it says nothing. {split}Twenty-seven runs answered anyway. {~s11}Eleven say: still on time. {~s16}Sixteen say: too late. {same}In some cases it was the same model with the same prompt. {m}No run contains a programming error. {m2}It is just that nobody had decided.' },
  { id: 'ask', ch: 'spec', gap: 1.6, seed: { de: 1 },
    title: { de: 'Das Modell fragt, bevor es baut', en: 'The model asks before it builds' },
    de: '{h}Also lassen wir uns *fragen*, bevor gebaut wird. {soc}Sokratische Methode, höchstens drei Fragen auf einmal. {~mece}[MECE|Mi-si], also lückenlos und ohne Überschneidung. {q}Schon in der ersten Runde kommt diese Frage: Jemand öffnet das Formular um [23:58|dreiundzwanzig Uhr achtundfünfzig] und speichert um [00:01|null Uhr eins]. Welcher Moment zählt, und *wessen* Uhr? {hit}Da ist sie, unsere Lücke. {ans}Unsere Antwort: Es zählt die Uhr des Servers, und genau zur Frist ist noch rechtzeitig. {done}Zwei Runden, sechs Fragen, dann war das Wichtige entschieden.',
    en: '{h}So we let the model ask us before it builds. {soc}Socratic Method, at most three questions at a time. {~mece}[MECE|Mee-see], so no gaps and no overlaps. {q}In the very first round, this question comes up: someone opens the form at [23:58|two minutes to midnight] and clicks save at [00:01|one minute past]. Which moment counts, and whose clock? {hit}There it is, our gap. {ans}Our answer: the server\'s clock counts, and exactly at the deadline is still on time. {done}Two rounds, six questions, and what mattered was decided.' },
  { id: 'uc', ch: 'spec', gap: 1.6, seed: { de: 2 },
    title: { de: 'Eine Spec hält Entscheidungen prüfbar fest', en: 'A spec records decisions you can check' },
    de: '{h}Aus den Antworten wird eine Spec. {uc}Ein Use Case nach [Cockburn|Coburn], fully dressed: {main}der gerade Weg {~ext}und jede Abzweigung. {br}Die Regeln in EARS: ein Satz je Regel, und jede bekommt eine Nummer. {br5}Regel fünf ist die, die *gefehlt* hat. {gh}Dazu Beispiele in Gherkin, an denen sich jede Regel prüfen lässt. {size}Das Ganze hat [93|dreiundneunzig] Zeilen. {names}Und *keine* davon musste ein Framework vorgeben. Es reichten drei Namen.',
    en: '{h}The answers become a spec. {uc}A use case according to [Cockburn|Coburn], fully dressed: {main}the straight path {~ext}and every branch. {br}The rules in EARS: one sentence per rule, and each gets a number. {br5}Rule five is the one that was missing. {gh}Then examples in Gherkin, with which every rule can be checked. {size}All of it takes [93|ninety-three] lines. {names}And no framework had to prescribe a single one. Three names were enough.' },
  { id: 'adr', ch: 'spec', gap: 1.6, seed: { de: 2 },
    title: { de: 'Ein Minus auf Papier findet den Fehler', en: 'A minus on paper finds the bug' },
    de: '{h}Eine Frage gehört in die Architektur: Erst speichern, oder erst die Mail? {adr}Ein [ADR|A, D, R] nach Nygard hält fest, was entschieden wurde und *warum*. {pugh}Eine Pugh-Matrix zeigt, was die Entscheidung kostet: besser, gleich, schlechter. {minus}Ein Minus blieb stehen. {crash}Und beim Schreiben fiel dem Modell auf: Stürzt der Server zwischen Speichern und Mail ab, erfährt das Komitee *nie* davon. {fix}Jetzt trägt jeder Antrag von Anfang an den Vermerk: noch nicht gemeldet. {early}Gefunden, *bevor* es eine Zeile Code gab.',
    en: '{h}One question belongs to the architecture: save first, or mail first? {adr}An [ADR|A, D, R] according to Nygard records what was decided and why. {pugh}A Pugh matrix shows what the decision costs: better, same, worse. {minus}One minus remained. {crash}And while writing, the model noticed: if the server crashes between saving and mailing, the committee never hears about it. {fix}Now every request carries a mark from the start: not yet notified. {early}Found before there was a single line of code.' },
  { id: 'again', ch: 'spec', gap: 1.6, seed: { de: 2 },
    title: { de: 'Mit Spec antworten alle dasselbe', en: 'With the spec, every run gives the same answer' },
    de: '{h}Jetzt noch einmal dieselben drei Modelle, je dreimal, diesmal mit der Spec. {d1}Genau zur Frist: neunmal dieselbe Antwort. {d2}Nur wer den Vortrag eingereicht hat: neunmal eingebaut. {m}Der Anker lenkt das *Wie*. {~m2}Die Spec legt das *Was* fest.',
    en: '{h}Now the same three models again, three times each, this time with the spec. {d1}Exactly at the deadline: nine times the same answer. {d2}Only the person who submitted the talk: built in nine times. {m}The anchor steers the how. {~m2}The spec settles the what.' },
  { id: 'file', ch: 'spec', gap: 1.6, seed: { de: 2 },
    title: { de: 'Eine Datei aus Namen ersetzt den langen Prompt', en: 'A file of names replaces the long prompt' },
    de: '{h}Das alles tippt niemand jedes Mal. {file}Es steht einmal in einer Datei im Repository. {names}Sie besteht fast nur aus *Namen*. {done}Und sie sagt, was fertig heißt: Tests grün, Befunde behoben, Doku aktuell. {share}Sie liegt unter Versionskontrolle wie der Code. Wer das Projekt klont, arbeitet mit denselben Regeln. {short}Halte sie kurz. In einer Studie von [2026|zweitausendsechsundzwanzig] lösten Agenten mit solchen Dateien im Schnitt nicht *mehr* Aufgaben, kosteten aber ein Fünftel mehr. {own}Schreib also nur hinein, was das Modell nicht wissen *kann*: deine Entscheidungen.',
    en: '{h}Nobody types all of this every time. {file}It is written down once, in a file in the repository. {names}It consists almost entirely of names. {done}And it says what done means: tests green, findings fixed, docs current. {share}It is under version control, like the code. Whoever clones the project works by the same rules. {short}Keep it short. In a study from [2026|twenty twenty-six], agents with such files did not solve more tasks on average, but cost a fifth more. {own}So write down only what the model cannot know: your decisions.' },
  { id: 'run', ch: 'spec', gap: 1.6, seed: { de: 4 },
    title: { de: 'Vom Test führt ein Faden zurück zur Absicht', en: 'A thread leads from the test back to the intent' },
    de: '{go}Danach ist der Prompt sehr kurz: Implement [UC-1|U, C, one]. {red}Nach einer Minute stehen da einundzwanzig Tests, alle rot. {why}So soll es sein. Ein Test, der *nie* rot war, beweist nichts. {green}Zehn Sekunden später sind alle grün. {id}Jeder Test trägt die Nummer seiner Regel. {t1}Vom Test führt der Faden zur Regel, {~t2}von der Regel zur Frage, {~t3}und von der Frage zu dem, was wir *wollten*.',
    en: '{go}After that, the prompt is very short: implement [UC-1|U, C, one]. {red}One minute later there are twenty-one tests, all red. {why}That is how it should be. A test that was never red proves nothing. {green}Ten seconds later, all of them are green. {id}Every test carries the number of its rule. {t1}From the test, the thread leads to the rule, {~t2}from the rule to the question, {~t3}and from the question to what we wanted.' },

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
  { id: 'found', ch: 'noise', gap: 1.6, seed: { de: 1 },
    title: { de: 'Grüne Tests heißen noch nicht fertig', en: 'Green tests do not mean done' },
    de: '{h}So sah das bei unserem Feature aus. {r1}Erstes Review: einundzwanzig grüne Tests, jede Regel abgedeckt, und *trotzdem* neun Befunde. {~race}Einer davon: Ein Vortrag wird zurückgezogen, während jemand speichert, und die Änderung geht trotzdem durch. {r2}Dann kam die Schnittstelle dazu. Achtzig grüne Tests, wieder neun Befunde. {r3}Dritte Runde: hundertelf Tests, noch sieben Befunde. {~deep}Und die beiden schweren stecken nicht mehr im Code, sondern in *unseren* Regeln. {rule}Deshalb verlangt die Projektdatei nicht: kein Befund. Sie verlangt: *jeder* Befund behoben oder beantwortet.',
    en: '{h}This is how it went with our feature. {r1}First review: twenty-one green tests, every rule covered, and still nine findings. {~race}One of them: a talk is withdrawn while someone saves, and the change goes through anyway. {r2}Then the interface was added. Eighty green tests, nine findings again. {r3}Third round: a hundred and eleven tests, still seven findings. {~deep}And the two major ones are no longer in the code, but in our rules. {rule}That is why the project file does not ask for zero findings. It asks for every finding to be fixed or answered.' },
  { id: 'wrong', ch: 'noise', gap: 1.6, seed: { de: 2 },
    title: { de: 'Sauberer Code kann das Falsche tun', en: 'Clean code can do the wrong thing' },
    de: '{h}Eine Sorte Fehler kann keine Prüfung beheben. {rule}Die Regel ist falsch, und der Code befolgt sie tadellos. {ada}Bei uns hieß es: Wer den alten Text noch einmal einreicht, ändert *nichts*. Wer es sich nach der Frist anders überlegte, kam deshalb nicht mehr zurück. {ask}Dem Review fiel das auf. *Entscheiden* konnte es nicht, also hat es gefragt. {+0.3}{~one}Einer muss ja die Fragen beantworten. {why}Denn was wir *wollen*, steht nicht im Code. {purp}Aufgaben kannst du abgeben. Das Warum nicht.',
    en: '{h}There is one kind of error that no check can fix. {rule}The rule is wrong, and the code follows it perfectly. {ada}Ours said: whoever submits the old text again changes nothing. So a speaker who had second thoughts after the deadline could not go back. {ask}The review noticed. It could not decide, so it asked. {+0.3}{~one}Somebody has to answer the questions. {why}Because what we want is not in the code. {purp}You can delegate the task. Not the purpose.' },

  // ------------------------------------------------------------------ epilogue
  { id: 'mail', ch: 'end', gap: 2.0, seed: { de: 2 },
    title: { de: 'Der Knopf ist nicht mehr grau', en: 'The button is no longer grey' },
    de: '{h}Zurück zum Abstract. {btn}Der Knopf *lässt* sich drücken. {chg}Aus [237|zweihundertsiebenunddreißig] wird [280|zweihundertachtzig]. {save}Die Frist ist vorbei, also wird daraus ein Antrag. {mail}Und diese Mail hat das fertige Programm *wirklich* geschrieben, am [25.|fünfundzwanzigsten] Dezember, hundertzwei Tage nach dem Einreichschluss. {pc}Was daraus wird, entscheidet das Programmkomitee. {+0.3}{~grow}Hoffentlich bald. Der Katalog wächst weiter.',
    en: '{h}Back to the abstract. {btn}The button works. {chg}[237|Two hundred and thirty-seven] becomes [280|two hundred and eighty]. {save}The deadline has passed, so it turns into a request. {mail}And this mail was really written by the finished program, on the twenty-fifth of December, fifty-six days after the deadline. {pc}What comes of it is up to the program committee. {+0.3}{~grow}Soon, hopefully. The catalogue keeps growing.' },
  { id: 'close', ch: 'end', gap: 2.0, seed: { de: 1 },
    title: { de: 'Was bleibt', en: 'What stays' },
    de: '{h}Die Boote treiben weiter. Bis zum Vortrag sind es vermutlich andere. {k}Darunter bleibt es ruhig. {+0.8}{k1}Nenne die Methode beim Namen. {k2}Schreib auf, was gebaut wird und was fertig heißt. {k3}Prüfe auf mehr als einer Ebene. {old}Nichts davon ist neu. *Deshalb* hält es. {take}Die Liste der Anker und die Projektdatei kannst du mitnehmen. {bye}Den Rest erzählt der *echte* Ralf. {+0.4}Falls sich bis dahin nichts ändert. {+0.8}{end}Und diesmal *wirklich*: Danke für eure Aufmerksamkeit. {+0.4}Das war der Vortrag.',
    en: '{h}The boats drift on. By the time of the talk, they will probably be different ones. {k}Below, all is calm. {+0.8}{k1}Call the method by its name. {k2}Write down what to build and what done means. {k3}Check on more than one level. {old}None of this is new. That is why it holds. {take}The list of anchors and the project file are yours to take. {bye}The real Ralf will tell you the rest. {+0.4}Unless something changes before then. {+0.8}{end}And this time for real: thank you for your attention. {+0.4}That was the talk.' },
];

export const OUTRO = 8;

export const SENTENCE_PAUSE = 0.2;

// Split a take into what is spoken, what is shown, where the cues sit and where pauses grow.
// How the model is told to stress a word. Measured with this voice: capitals do nothing, the tag puts the
// accent on the word in 7 of 10 takes. With quotation marks around the word it hits no better, but shouts.
const stress = (word) => `[emphatic] ${word}`;
export const plain = (spoken) => spoken.replace(/\[emphatic\] /g, '');

export function parseTake(src) {
  let spoken = '', shown = '', subStart = 0, subText = '';
  const marks = {}, auto = [], subs = [], pauses = [], stressed = [];
  const flush = () => { if (subText.trim()) subs.push({ from: subStart, to: spoken.length, text: subText.trim() }); subStart = spoken.length; subText = ''; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '{') {
      const j = src.indexOf('}', i), name = src.slice(i + 1, j);
      if (name[0] === '+') {
        const last = pauses[pauses.length - 1];
        if (last && spoken.length - last.at <= 2) last.add = Number(name); else pauses.push({ at: spoken.length, add: Number(name) });
      } else if (name[0] === '~') { marks[name.slice(1)] = spoken.length; auto.push(name.slice(1)); } else marks[name] = spoken.length;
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
  return { spoken, shown, marks, auto, subs, pauses, stressed };
}
