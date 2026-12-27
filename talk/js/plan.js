// How long does a scene need? Calculated from the recordings and the notes, not rehearsed. The plan in notes.js has to leave room for it.
import { NOTES, PLANNED, isIdea } from './notes.js';
import { SETS, EXTRA } from './sets.js';
import { LINES } from './dialog.js';
import { TIMING } from './timing.js';
import { ROWS } from './engine.js';

const PACE = 2, SLOWER = 1.35;                                              // words a second on stage; a speaker who waits and clicks takes longer than the narrator
const STORY = (set) => (set.startsWith('long') ? 60 : 30);                   // seconds for a story of your own; in the short version it is told in a few sentences
const ASK = { sea: 20, race: 15, ab: 20, own: 120, lib: 20, manual: 120, case: 40, ask: 60, crash: 15, chan: 15, radar: 120, layers: 15, purpose: 30 };          // seconds until the room has answered: hands go up in 20, pairs talk for two minutes
const DO = { own: 180, crash: 60, replay: 35, uc: 20, chan: 20, radius: 20, map: 15 };                                                                       // seconds for what happens on the slide: two terms in the live demo, two clocks killed in the other, the recording, the handles
const read = (text) => (text ? text.replace(/<[^>]*>/g, '').trim().split(/\s+/).length / PACE : 0);

export function need(id, set, lang = 'de') {                                // in minutes
  const n = NOTES[id][lang], has = (k) => PLANNED[set][k].includes(id);
  const lines = LINES.filter((l) => l.scene === id).reduce((a, l) => a + (TIMING[lang][l.id]?.dur || 0) + read(l.you[lang]) + read(l.then[lang]), 0);
  const cues = 2 * read(Object.values(EXTRA[id]?.say[lang] || {}).join(' '));              // the scenes without a narration only have keywords
  return ((TIMING[lang][id]?.dur ?? read(ROWS[id]?.[lang].replace(/\{[^}]*\}|\|[^\]]*\]|\[/g, ''))) * SLOWER + lines + cues + (DO[id] || 0) + (has('ask') ? ASK[id] : 0) + (has('eg') ? read(n.eg) : 0) + (has('you') && !isIdea(n.you) ? STORY(set) : 0) + 6) / 60;
}
export const needs = (set, lang) => SETS[set].reduce((a, id) => a + need(id, set, lang), 0), plans = (set) => SETS[set].reduce((a, id) => a + NOTES[id].min[set], 0);
