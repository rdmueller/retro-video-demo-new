// Which scenes run where. The deep dives have no narration, so their cues and prompts for the speaker are here.
import { SCRIPT } from './script.js';

export const EXTRA = {
  map: { cues: ['p1', 'p2', 'p3', 'p4', 'p5', 'back'], say: { de: { p1: 'Anforderungen: erst fragen, dann PRD, dann Use Cases', p2: 'Architektur: arc42, Entscheidungen als ADR, ATAM gegen die Qualitätsziele', p3: 'Backlog: kleine, unabhängige Stories', p4: 'Umsetzung: Issue für Issue, Test zuerst', p5: 'Prüfung: Review, Security, Ausprobieren', back: 'Rückweg: Befunde ändern die Spec, nicht nur den Code' }, en: { p1: 'Requirements: ask first, then the PRD, then use cases', p2: 'Architecture: arc42, decisions as ADRs, ATAM against the quality goals', p3: 'Backlog: small, independent stories', p4: 'Implementation: issue by issue, test first', p5: 'Checks: review, security, trying it out', back: 'The way back: findings change the spec, not only the code' } } },
  large: { cues: ['big', 'plus', 'm'], say: { de: { big: 'Bausteinsicht: acht Use Cases, zwölf ADRs, 34.000 Zeilen Go', plus: 'Was im Großen dazukommt', m: 'Dieselben Schritte, nur mehr davon' }, en: { big: 'Bausteinsicht: eight use cases, twelve ADRs, 34,000 lines of Go', plus: 'What is added on a larger scale', m: 'The same steps, only more of them' } } },
  own: { cues: ['b', 'c', 'd'], say: { de: { b: 'Einmal fragen ist eine Anekdote: 18 Läufe je Begriff, zum Vergleich', c: 'Dieselbe Aufgabe mit und ohne den Namen', d: 'Auf den Unterschied kommt es an' }, en: { b: 'Asking once is an anecdote: 18 runs per term, to compare', c: 'The same task with and without the name', d: 'The difference is what counts' } } },
  replay: { cues: ['go'], say: { de: { go: 'Aufzeichnung abspielen, zehnfach' }, en: { go: 'play the recording, ten times as fast' } } },
  crash: { cues: ['go', 'up'], say: { de: { go: 'Aufzeichnung: beide laufen, nach acht Sekunden kill -9', up: 'Beide starten neu: links 45:00, rechts zählt weiter' }, en: { go: 'Recording: both are running, kill -9 after eight seconds', up: 'Both are launched again: 45:00 on the left, the right one goes on' } } },
  motor: { cues: ['std', 'rev', 'miss', 'less', 'ev'], say: { de: { std: 'Fast alle können es: Subagents, Projektdatei, Skills, Hooks, Plan Mode', rev: 'Ein Security-Review als fertiger Befehl: nur bei Claude Code', miss: 'Dafür fehlt dort: andere Anbieter, ein offener System Prompt, eine Sandbox ab Werk', less: 'Auch die Werkzeuge werfen Ballast ab', ev: 'Gestern das Framework, heute das Werkzeug, morgen das Modell' }, en: { std: 'Almost all of them can do it: subagents, project file, skills, hooks, plan mode', rev: 'A security review as a ready-made command: only in Claude Code', miss: 'What it lacks: other vendors, a public system prompt, a sandbox that is on by default', less: 'The tools are throwing ballast overboard, too', ev: 'Yesterday the framework, today the tool, tomorrow the model' } } },
  legacy: { cues: ['five', 'yes', 'no', 'n'], say: { de: { five: 'Die fünf Wurzelfragen', yes: 'Was im Code steht, mit Beleg', no: 'Was nicht im Code steht, mit der Rolle, die es wissen kann', n: 'Ein Experiment mit Bausteinsicht, damals 13.000 Zeilen Go: elf Fragen reichten' }, en: { five: 'The five root questions', yes: 'What is in the code, with evidence', no: 'What is not in the code, with the role that may know', n: 'An experiment with Bausteinsicht, then 13,000 lines of Go: eleven questions were enough' } } },
  radius: { cues: ['in', 'ex', 'sm'], say: { de: { in: 'Innerhalb: Schleife laufen lassen', ex: 'Außerhalb: anhalten. Griff ziehen und zeigen', sm: 'Kleine Schritte, viel Freiheit' }, en: { in: 'Inside: let the loop run', ex: 'Outside: stop. Drag the handle to show it', sm: 'Small steps, a lot of freedom' } } },
  when: { cues: ['bug', 'feat', 'sys', 'ui'], say: { de: { bug: 'Bugfix', feat: 'Feature', sys: 'System', ui: 'Sonderfall Oberfläche' }, en: { bug: 'Bug fix', feat: 'Feature', sys: 'System', ui: 'User interfaces are special' } } },
};

// Where the film talks about Ralf or to a single viewer, the speaker reads what they would say themselves. '' is nothing to say.
export const SAY = {
  who: { de: { wave: 'Das ist Ralf ex Machina, die Stimme aus der Maschine.', real: 'Und ich bin der echte Ralf D. Müller.', rule: 'Ich habe eine Regel: Sag nie, ein Sprachmodell kann das nicht. In zwei Wochen kann es das.' }, en: { wave: 'This is Ralf ex Machina, the voice from the machine.', real: 'And I am the real Ralf D. Müller.', rule: 'I have a rule: never say a language model can’t do something. In two weeks it will.' } },
  sea: { de: { anchor: 'Ich nenne sie semantische Anker.' }, en: { anchor: 'I call them semantic anchors.' } },
  ab: { de: { task: 'Für diesen Vortrag ging der Auftrag an drei Modelle, an jedes dreimal.' }, en: { task: 'For this talk, the job went to three models, three times each.' } },
  shannon: { de: { princ: 'Ich nenne das Eichhorst’s Principle: Verlässlicher Code kommt nicht vom perfekten Prompt, sondern von der Fehlerkorrektur drumherum.' }, en: { princ: 'I call it Eichhorst’s Principle: reliable code does not come from the perfect prompt, but from the error correction around it.' } },
  purpose: { de: { own: 'Lacht nicht. Die Uhr für diesen Vortrag kannte das Ende ihres Slots auch nicht, bis zum 25. Dezember.' }, en: {} },
  close: { de: { h: 'Die Boote treiben weiter. In einem Jahr sind es vermutlich andere.', k1: 'Nennt die Methode beim Namen.', k2: 'Schreibt auf, was gebaut wird und was fertig heißt.', k3: 'Prüft auf mehr als einer Ebene.', take: 'Die Liste der Anker und die Projektdatei könnt ihr mitnehmen.', bye: '' }, en: { h: 'The boats drift on. In a year, they will probably be different ones.', bye: '' } },
};
// What comes with a cue, as the speaker would say it, along with the cues that follow by themselves. p is the parsed text of the scene.
export function wordsOf(p, id, lang, name) {
  const all = Object.keys(p.here), out = []; let i = all.indexOf(name);
  do out.push(SAY[id]?.[lang]?.[all[i]] ?? p.shown.slice(p.here[all[i]], p.here[all[i + 1]]).trim()); while (p.auto.includes(all[++i]));
  return out.filter(Boolean).join(' ');
}

const film = SCRIPT.map((s) => s.id), after = (list, id, ...more) => { const i = list.indexOf(id); return [...list.slice(0, i + 1), ...more, ...list.slice(i + 1)]; };
let j = after(film, 'crit', 'own'); j = after(j, 'adr', 'crash'); j = after(j, 'again', 'legacy'); j = after(j, 'run', 'replay', 'when', 'map', 'large'); j = after(j, 'found', 'radius');   // each next to the scene that raises its question; nothing stands between the climax (wrong) and its answer (purpose)
export const SETS = { film, long: j, short: after(after(film, 'adr', 'crash'), 'run', 'replay') };
export const SLOT = { long: 100, short: 45 };           // minutes on stage; what the plan leaves is for questions
export const version = (name) => ({ javaland: 'long', jcon: 'short' }[name] || (SETS[name] ? name : 'long'));   // the first links carried the names of the conferences
