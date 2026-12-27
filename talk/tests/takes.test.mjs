// The recordings, their times and the script belong together. A run of narrate.mjs that is stopped halfway leaves new sound with old times, and the pictures drift away from the voice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCRIPT, LINES, parseTake } from '../js/script.js';
import { TIMING } from '../js/timing.js';

const TAKES = [...SCRIPT, ...LINES].flatMap((s) => ['de', 'en'].map((lang) => [lang, s.id, parseTake(s[lang])])), bytes = (lang, id) => fs.statSync(new URL(`../audio/${lang}/${id}.mp3`, import.meta.url)).size;
const KBIT = 128;      // the recordings have a constant bit rate, so their size tells their length

test('every take has the cues and the subtitles of the script', () => { for (const [lang, id, p] of TAKES) { const t = TIMING[lang][id]; assert.ok(t, `${lang}/${id} has no times`); assert.deepEqual(Object.keys(t.marks), Object.keys(p.marks), `${lang}/${id}`); assert.equal(t.subs.map((x) => x.text).join(' '), p.shown, `${lang}/${id}`); } });
test('the times belong to the recording', () => { for (const [lang, id] of TAKES) { const { segs } = TIMING[lang][id], length = segs.at(-1)[1], sound = (bytes(lang, id) * 8) / (KBIT * 1000); assert.ok(Math.abs(length - sound) < 0.25, `${lang}/${id}: times for ${length.toFixed(1)} s, sound of ${sound.toFixed(1)} s`); } });
