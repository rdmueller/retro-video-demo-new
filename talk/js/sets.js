// Which scenes run where. The scenes that only the stage shows have no narration, so their cues and prompts for the speaker are here.
import { SCRIPT } from './script.js';

export const EXTRA = {
  own: { cues: ['b', 'c', 'd'], say: { de: { b: 'Einmal fragen ist eine Anekdote: 18 Läufe je Begriff, zum Vergleich', c: 'Dieselbe Aufgabe mit und ohne den Namen', d: 'Auf den Unterschied kommt es an' }, en: { b: 'Asking once is an anecdote: 18 runs per term, to compare', c: 'The same task with and without the name', d: 'The difference is what counts' } } },
  replay: { cues: ['go'], say: { de: { go: 'Aufzeichnung abspielen, zehnfach' }, en: { go: 'play the recording, ten times as fast' } } },
  crash: { cues: ['go', 'up'], say: { de: { go: 'Aufzeichnung: beide laufen, nach acht Sekunden kill -9', up: 'Beide starten neu: links 45:00, rechts zählt weiter' }, en: { go: 'Recording: both are running, kill -9 after eight seconds', up: 'Both are launched again: 45:00 on the left, the right one goes on' } } },
};

// Where the film talks about Ralf or to a single viewer, the speaker reads what they would say themselves. '' is nothing to say.
export const SAY = {
  who: { de: { wave: 'Das ist Ralf ex Machina, die Stimme aus der Maschine.', real: 'Und ich bin der echte Ralf D. Müller.', rule: 'Ich habe eine Regel: Sag nie, ein Sprachmodell kann das nicht. In zwei Wochen kann es das.' }, en: { wave: 'This is Ralf ex Machina, the voice from the machine.', real: 'And I am the real Ralf D. Müller.', rule: 'I have a rule: never say a language model can’t do something. In two weeks it will.' } },
  race: { de: { h: 'Ich wollte wissen, welches Framework das beste ist. Also habe ich sie gegeneinander antreten lassen.', b4: 'Meine eigene Methode, die semantischen Anker: 3.000.' }, en: { h: 'I wanted to know which framework is the best. So I made them race.', b4: 'My own method, the semantic anchors: 3,000.' } },
  sea: { de: { anchor: 'Ich nenne sie semantische Anker.' }, en: { anchor: 'I call them semantic anchors.' } },
  lib: { de: { why: 'Das war eine der Aufgaben aus dem Rennen. Ich habe sie gewählt, weil es sie nicht fertig im Internet gibt.' }, en: { why: 'It was one of the tasks in the race. I chose it because you will not find it ready-made on the internet.' } },
  manual: { de: { arc: 'Als ich die Anker einmal vorstellte, sagte ich: Nennt arc42, und das Modell kennt die zwölf Kapitel.', con: 'Ich nenne das einen semantischen Contract, eine Vereinbarung über Bedeutung.' }, en: { arc: 'When I once presented the anchors, I said: name arc42, and the model knows the twelve chapters.', con: 'I call this a semantic contract, an agreement on meaning.' } },
  light: { de: { motor: 'Und vieles macht das Werkzeug inzwischen selbst: planen, Aufgaben verteilen, Reviews. Das ist der Motor des leeren Boots.', lean: 'Sogar der wird leichter: Im Juli strich Anthropic vier Fünftel der Anleitung in Claude Code und maß keinen Unterschied.' }, en: { motor: 'And much of it, the tool now does by itself: planning, handing out tasks, reviews. That is the engine of the empty boat.', lean: 'Even that is getting lighter: in July, Anthropic deleted four fifths of the instructions inside Claude Code and measured no difference.' } },
  map: { de: { big: 'Das trägt auch, wenn es größer wird. Mein Open-Source-Projekt Bausteinsicht ist diesen Weg gegangen: acht Use Cases, zwölf Architekturentscheidungen, 34.000 Zeilen Go.' }, en: { big: 'This still works when things get bigger. My open-source project Bausteinsicht has gone this way: eight use cases, twelve architecture decisions, 34,000 lines of Go.' } },
  wheel: { de: { all: 'Es gibt viel mehr. Alles, was das Modell in der Spur hält, nennt man Harness, wie das Geschirr beim Pferd. Mein Harness Coverage Wheel zählt 71 Prüfungen in neun Gruppen, vom Build über Security und Daten bis zur Doku.' }, en: { all: 'There are many more. Everything that keeps the model on track is called the harness, like the one on a horse. My Harness Coverage Wheel counts 71 checks in nine groups, from the build through security and data to the docs.' } },
  radar: { de: { five: 'Mein Vibe-Coding Risk Radar stellt dafür fünf Fragen:' }, en: { five: 'My Vibe-Coding Risk Radar asks five questions:' } },
  learn: { de: { leg: 'Ich habe ein Modell die Architektur eines fremden Programms aufschreiben lassen, 43.000 Zeilen Python,' }, en: { leg: 'I had a model write down the architecture of somebody else’s program, 43,000 lines of Python,' } },
  close: { de: { h: 'Und die Boote? Die treiben weiter. In einem Jahr sind es vermutlich andere.', mon: 'Drei Dinge könnt ihr am Montag tun.', k1: 'Ersetzt eine lange Erklärung durch einen Namen.', k2: 'Schreibt ein Wort auf, das bei euch etwas anderes heißt als überall.', k3: 'Und baut eine Prüfung für den Fehler, der schon zweimal kam.', you: 'Aber über euch weiß es nur, was ihr aufschreibt.', take: 'Die Liste der Anker und die Projektdatei könnt ihr mitnehmen.', bye: '' }, en: { h: 'And the boats? They drift on. In a year, they will probably be different ones.', bye: '' } },
};
// What comes with a cue, as the speaker would say it, along with the cues that follow by themselves. p is the parsed text of the scene.
export function wordsOf(p, id, lang, name) {
  const all = Object.keys(p.here), out = []; let i = all.indexOf(name);
  do out.push(SAY[id]?.[lang]?.[all[i]] ?? p.shown.slice(p.here[all[i]], p.here[all[i + 1]]).trim()); while (p.auto.includes(all[++i]));
  return out.filter(Boolean).join(' ');
}

const film = SCRIPT.map((s) => s.id), after = (list, id, ...more) => { const i = list.indexOf(id); return [...list.slice(0, i + 1), ...more, ...list.slice(i + 1)]; }, without = (list, ...ids) => list.filter((id) => !ids.includes(id));
// The long version is the film with the live demo. The clock is a second example, from the first question to the green test, so it takes the place of the scenes that show the same with the saw.
const long = after(film, 'name', 'own'), clock = ['case', 'ask', 'uc', 'crash', 'run', 'replay'];
const short = without(long, 'spread', 'name', 'motor', 'learn', 'map', 'legacy', 'chan', 'wheel', 'radar', 'radius', 'asks');          // in 45 minutes, the live demo shows what `spread` and `name` tell
export const SETS = { film, long, short, 'long-clock': after(without(long, 'motor', 'build', 'map', 'legacy', 'chan', 'wheel', 'radius', 'asks'), 'fit', ...clock), 'short-clock': after(without(short, 'own', 'gherkin', 'build'), 'fit', ...without(clock, 'uc', 'replay')) };
export const SLOT = { long: 100, short: 45, 'long-clock': 100, 'short-clock': 45 };           // minutes on stage; what the plan leaves is for questions
export const version = (name) => ({ javaland: 'long', jcon: 'short' }[name] || (SETS[name] ? name : 'long'));   // the first links carried the names of the conferences
export const withClock = (name, on) => name.replace('-clock', '') + (on ? '-clock' : '');       // the same talk with or without the clock as a worked example
