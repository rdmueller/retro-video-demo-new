// The dialogue on stage: every line hangs on a cue that exists, is recorded, and stays short. Every sound of a cue ends soon.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LINES, parseTake } from '../js/script.js';
import { TIMING } from '../js/timing.js';
import { buildTimeline, ROWS } from '../js/engine.js';
import { score, soundsOf } from '../js/score.js';
import { SETS, EXTRA } from '../js/sets.js';

const LANGS = ['de', 'en'], cues = (id, lang) => { const s = ROWS[id]; return s ? parseTake(s[lang]) : { marks: Object.fromEntries(EXTRA[id].cues.map((c) => [c, 0])), auto: EXTRA[id].auto || [] }; };

test('every line hangs on one cue of its scene, in both languages', () => {
  assert.equal(new Set(LINES.map((l) => l.id)).size, LINES.length);
  for (const l of LINES) for (const lang of LANGS) {
    const where = [l.before, l.after, l.with].filter(Boolean); assert.equal(where.length, 1, l.id); const p = cues(l.scene, lang); assert.ok(where[0] in p.marks, `${l.id}: ${where[0]}`);
    if (!l.after) assert.ok(!p.auto.includes(where[0]), `${l.id}: ${where[0]} needs no click, so the line would never come`);
    for (const c of Object.keys(parseTake(l[lang]).marks)) assert.ok(p.auto.includes(c), `${l.id} fires ${c}, which waits for a click`);
  }
});

test('every line is recorded, short, and has a sentence that leads to it', () => {
  for (const l of LINES) for (const lang of LANGS) {
    const t = TIMING[lang][l.id]; assert.ok(t, `${lang}/${l.id}`); assert.ok(fs.existsSync(new URL(`../audio/${lang}/${l.id}.mp3`, import.meta.url)), `${lang}/${l.id}.mp3`);
    assert.ok(t.dur < 14, `${lang}/${l.id} takes ${t.dur} s`); assert.ok(l.you[lang].length > 5); assert.equal(t.subs.map((x) => x.text).join(' '), parseTake(l[lang]).shown);
  }
});

test('every line is heard with or without the clock, and the machine talks in every version', () => {
  assert.ok(LINES.every((l) => SETS.long.includes(l.scene) || SETS['long-clock'].includes(l.scene)));
  for (const set of ['long', 'short', 'long-clock', 'short-clock']) assert.ok(LINES.filter((l) => SETS[set].includes(l.scene)).length >= 15, set);
});

test('the sounds of a cue come at once and do not go on under the speaker', () => {
  for (const lang of LANGS) {
    const tl = buildTimeline(lang), all = score(tl); let n = 0;
    for (const s of tl.scenes) for (const [c, d] of Object.entries(s.cues)) { const ev = soundsOf(tl, all, s.id, c); if (ev.length) n++; for (const e of ev) { assert.ok(e.t - (s.start + d) < 4, `${s.id}:${c} waits`); assert.ok((e.z ?? e.t) - (s.start + d) < 5, `${s.id}:${c} goes on`); assert.notEqual(e.k, 'pad'); } }
    const rate = n / (tl.duration / 60); assert.ok(rate > 2 && rate < 3.5, `${lang}: ${n} cues with a sound, ${rate.toFixed(1)} a minute`);
    for (const [id, c] of [['open', 'cut'], ['sea', 'dive'], ['lib', 'back'], ['wrong', 'never']]) assert.ok(soundsOf(tl, all, id, c).length, `${id}:${c} is silent`);
  }
});
