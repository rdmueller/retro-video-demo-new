// The dialogue on stage: every line hangs on a cue that exists, is recorded, and stays short. Every sound of a cue ends soon.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LINES, SCRIPT, parseTake } from '../js/script.js';
import { TIMING } from '../js/timing.js';
import { buildTimeline } from '../js/engine.js';
import { score, soundsOf } from '../js/score.js';
import { SETS, EXTRA } from '../js/sets.js';

const LANGS = ['de', 'en'], cues = (id, lang) => { const s = SCRIPT.find((x) => x.id === id); return s ? parseTake(s[lang]) : { marks: Object.fromEntries(EXTRA[id].cues.map((c) => [c, 0])), auto: EXTRA[id].auto || [] }; };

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

test('the long version has every line, the short one all but the one on the map', () => { assert.ok(LINES.every((l) => SETS.long.includes(l.scene))); assert.deepEqual(LINES.filter((l) => !SETS.short.includes(l.scene)).map((l) => l.id), ['map-1']); });

test('the sounds of a cue come at once and do not go on under the speaker', () => {
  for (const lang of LANGS) {
    const tl = buildTimeline(lang), all = score(tl); let n = 0;
    for (const s of tl.scenes) for (const [c, d] of Object.entries(s.cues)) { const ev = soundsOf(tl, all, s.id, c); if (ev.length) n++; for (const e of ev) { assert.ok(e.t - (s.start + d) < 4, `${s.id}:${c} waits`); assert.ok((e.z ?? e.t) - (s.start + d) < 5, `${s.id}:${c} goes on`); assert.notEqual(e.k, 'pad'); } }
    assert.ok(n > 30 && n < 50, `${lang}: ${n} cues with a sound`);
    for (const [id, c] of [['open', 'cut'], ['adr', 'dead'], ['wrong', 'door'], ['run', 'red']]) assert.ok(soundsOf(tl, all, id, c).length, `${id}:${c} is silent`);
    assert.equal(soundsOf(tl, all, 'ask', 'soc').length, 0);
  }
});
