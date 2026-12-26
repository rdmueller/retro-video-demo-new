// The numbers on the slides are the numbers in the stored answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TEN, FIRST } from '../js/data.js';
import { MODELS } from '../evals/models.mjs';
import { strip, testFirst } from '../evals/score.mjs';

const read = (dir, f) => fs.readFileSync(new URL(`../data/${dir}/${f}`, import.meta.url), 'utf8'), V = JSON.parse(read('lending', 'verdicts.json')), RUNS = [1, 2, 3];
const yes = (id, prompts, k) => [...prompts].flatMap((p) => RUNS.map((r) => V[`${id}-${p}${r}.txt`][k].yes)).filter(Boolean).length;

test('the ten models are the ones that were asked', () => assert.deepEqual(TEN.map((m) => [m.id, m.name]), Object.entries(MODELS).map(([id, m]) => [id, m.name])));
test('test first: counted again from the answers', () => { for (const p of ['A', 'B', 'C']) assert.equal(TEN.flatMap((m) => RUNS.map((r) => Number(testFirst(strip(read('answers', `${m.id}-${p}${r}.txt`)))))).join(''), FIRST[p] ?? '0'.repeat(30), p); });
test('the lending desk: without your rule never, with it always, after a service not always', () => { for (const m of TEN) { assert.equal(yes(m.id, 'L', 'inspection'), 0, m.name); assert.equal(yes(m.id, 'RB', 'inspection'), 6, m.name); assert.equal(yes(m.id, 'RB', 'service'), m.service, m.name); } });
test('the missing rule: never found without the purpose, always with it', () => { for (const m of TEN) { assert.equal(yes(m.id, 'N', 'training'), 0, m.name); assert.equal(yes(m.id, 'Q', 'training'), 3, m.name); assert.equal(yes(m.id, 'P', 'training'), m.purpose, m.name); assert.equal(yes(m.id, 'B', 'training'), m.both, m.name); } });
