// How long does a scene need? Calculated from the recordings and the notes, not rehearsed. The plan in notes.js has to leave room for it.
import { NOTES, PLANNED, isIdea } from './notes.js';
import { SETS, EXTRA } from './sets.js';
import { LINES } from './dialog.js';
import { TIMING } from './timing.js';

const PACE = 2, SLOWER = 1.35;                                              // words a second on stage; a speaker who waits and clicks takes longer than the narrator
const STORY = 60;                                                           // seconds for a story of your own
const ASK = { sea: 20, case: 60, ab: 20, crit: 10, own: 120, source: 40, ask: 75, crash: 15, again: 15, when: 120, chan: 20, layers: 20, purpose: 30 };          // seconds until the room has answered: hands go up in 20, pairs talk for two minutes
const DO = { own: 240, crash: 60, replay: 35, when: 40, uc: 30, chan: 20, radius: 25, map: 15 };                                                                       // seconds for what happens on the slide: two terms in the live demo, two clocks killed in the other, the recording, the handles
const read = (text) => (text ? text.replace(/<[^>]*>/g, '').trim().split(/\s+/).length / PACE : 0);

export function need(id, set, lang = 'de') {                                // in minutes
  const n = NOTES[id][lang], has = (k) => PLANNED[set][k].includes(id);
  const lines = LINES.filter((l) => l.scene === id).reduce((a, l) => a + TIMING[lang][l.id].dur + read(l.you[lang]) + read(l.then[lang]), 0);
  const cues = 2 * read(Object.values(EXTRA[id]?.say[lang] || {}).join(' '));              // the scenes without a narration only have keywords
  return ((TIMING[lang][id]?.dur || 0) * SLOWER + lines + cues + (DO[id] || 0) + (has('ask') ? ASK[id] : 0) + (has('eg') ? read(n.eg) : 0) + (has('you') && !isIdea(n.you) ? STORY : 0) + 6) / 60;
}
export const needs = (set, lang) => SETS[set].reduce((a, id) => a + need(id, set, lang), 0), plans = (set) => SETS[set].reduce((a, id) => a + NOTES[id].min[set], 0);
