// Which scenes run where. The deep dives have no narration, so their cues and prompts for the speaker are here.
import { SCRIPT } from './script.js';

export const EXTRA = {
  map: { cues: ['p1', 'p2', 'p3', 'p4', 'p5', 'back'], say: { de: { p1: 'Anforderungen: erst fragen, dann PRD, dann Use Cases', p2: 'Architektur: arc42, Entscheidungen als ADR, ATAM gegen die Qualitätsziele', p3: 'Backlog: kleine, unabhängige Stories', p4: 'Umsetzung: Issue für Issue, Test zuerst', p5: 'Prüfung: Review, Security, Ausprobieren', back: 'Rückweg: Befunde ändern die Spec, nicht nur den Code' }, en: { p1: 'Requirements: ask first, then the PRD, then use cases', p2: 'Architecture: arc42, decisions as ADRs, ATAM against the quality goals', p3: 'Backlog: small, independent stories', p4: 'Implementation: issue by issue, test first', p5: 'Checks: review, security, trying it out', back: 'The way back: findings change the spec, not only the code' } } },
  large: { cues: ['big', 'plus', 'm'], say: { de: { big: 'Bausteinsicht: acht Use Cases, zwölf ADRs, 34.000 Zeilen Go', plus: 'Was im Großen dazukommt', m: 'Dieselben Schritte, nur mehr davon' }, en: { big: 'Bausteinsicht: eight use cases, twelve ADRs, 34,000 lines of Go', plus: 'What is added on a larger scale', m: 'The same steps, only more of them' } } },
  own: { cues: ['b', 'c', 'd'], say: { de: { b: 'Einmal fragen ist eine Anekdote: 18 Läufe je Begriff, zum Vergleich', c: 'Dieselbe Aufgabe mit und ohne den Namen', d: 'Auf den Unterschied kommt es an' }, en: { b: 'Asking once is an anecdote: 18 runs per term, to compare', c: 'The same task with and without the name', d: 'The difference is what counts' } } },
  replay: { cues: ['go'], say: { de: { go: 'Aufzeichnung abspielen, zehnfach' }, en: { go: 'play the recording, ten times as fast' } } },
  legacy: { cues: ['five', 'yes', 'no', 'n'], say: { de: { five: 'Die fünf Wurzelfragen', yes: 'Was im Code steht, mit Beleg', no: 'Was nicht im Code steht, mit der Rolle, die es wissen kann', n: 'Bausteinsicht: 13.000 Zeilen Go, elf Fragen' }, en: { five: 'The five root questions', yes: 'What is in the code, with evidence', no: 'What is not in the code, with the role that may know', n: 'Bausteinsicht: 13,000 lines of Go, eleven questions' } } },
  radius: { cues: ['in', 'ex', 'sm'], say: { de: { in: 'Innerhalb: Schleife laufen lassen', ex: 'Außerhalb: anhalten. Griff ziehen und zeigen', sm: 'Kleine Schritte, viel Freiheit' }, en: { in: 'Inside: let the loop run', ex: 'Outside: stop. Drag the handle to show it', sm: 'Small steps, a lot of freedom' } } },
  when: { cues: ['bug', 'feat', 'sys', 'ui'], say: { de: { bug: 'Bugfix', feat: 'Feature', sys: 'System', ui: 'Sonderfall Oberfläche' }, en: { bug: 'Bug fix', feat: 'Feature', sys: 'System', ui: 'User interfaces are special' } } },
};

const film = SCRIPT.map((s) => s.id), after = (list, id, ...more) => { const i = list.indexOf(id); return [...list.slice(0, i + 1), ...more, ...list.slice(i + 1)]; };
let j = after(film, 'crit', 'own'); j = after(j, 'run', 'replay', 'map', 'large', 'when'); j = after(j, 'found', 'radius'); j = after(j, 'wrong', 'legacy');   // each next to the scene that raises its question
export const SETS = { film, long: j, short: after(film, 'run', 'replay') };
export const SLOT = { long: 100, short: 45 };           // minutes on stage; what the plan leaves is for questions
export const version = (name) => ({ javaland: 'long', jcon: 'short' }[name] || (SETS[name] ? name : 'long'));   // the first links carried the names of the conferences
