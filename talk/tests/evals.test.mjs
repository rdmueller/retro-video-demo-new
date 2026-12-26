// The numbers on the slides are the numbers in the stored answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TEN, FIRST, CONTRACTS, OUTCOMES } from '../js/data.js';
import { MODELS } from '../evals/models.mjs';
import { strip, testFirst } from '../evals/score.mjs';

const read = (dir, f) => fs.readFileSync(new URL(`../data/${dir}/${f}`, import.meta.url), 'utf8'), V = JSON.parse(read('lending', 'verdicts.json')), RUNS = [1, 2, 3];
const yes = (id, prompts, k) => [...prompts].flatMap((p) => RUNS.map((r) => V[`${id}-${p}${r}.txt`][k].yes)).filter(Boolean).length;

test('the ten models are the ones that were asked', () => assert.deepEqual(TEN.map((m) => [m.id, m.name]), Object.entries(MODELS).map(([id, m]) => [id, m.name])));
test('test first: counted again from the answers', () => { for (const p of ['A', 'B', 'C']) assert.equal(TEN.flatMap((m) => RUNS.map((r) => Number(testFirst(strip(read('answers', `${m.id}-${p}${r}.txt`)))))).join(''), FIRST[p] ?? '0'.repeat(30), p); });
test('the lending desk: without your rule never, with it always, after a service not always', () => { for (const m of TEN) { assert.equal(yes(m.id, 'L', 'inspection'), 0, m.name); assert.equal(yes(m.id, 'RB', 'inspection'), 6, m.name); assert.equal(yes(m.id, 'RB', 'service'), m.service, m.name); } });
test('the missing rule: never found without the purpose, always with it', () => { for (const m of TEN) { assert.equal(yes(m.id, 'N', 'training'), 0, m.name); assert.equal(yes(m.id, 'Q', 'training'), 3, m.name); assert.equal(yes(m.id, 'P', 'training'), m.purpose, m.name); assert.equal(yes(m.id, 'B', 'training'), m.both, m.name); } });
test('single contracts: the table is the stored score, and the averages in the text are its averages', () => {
  const S = JSON.parse(read('contracts', 'scores.json')), pc = (v) => Math.round(v * 100), avg = (l) => pc(l.reduce((a, b) => a + b, 0) / l.length), all = (l, c, k) => avg(l.map((x) => x.conditions[c][k]));
  assert.deepEqual(CONTRACTS.map(([id]) => id).sort(), Object.keys(S).sort());
  for (const [id, words, a, names, c, stableA, stableC] of CONTRACTS) { const { A, N, C } = S[id].conditions; assert.deepEqual([words, a, names, c, stableA, stableC], [S[id].words, pc(A.met), N ? pc(N.met) : null, pc(C.met), pc(A.stableYes), pc(C.stableYes)], id); }
  const X = Object.values(S), six = X.filter((x) => x.conditions.N);
  assert.deepEqual([all(X, 'A', 'met'), all(X, 'C', 'met'), all(X, 'A', 'stableYes'), all(X, 'C', 'stableYes'), all(X, 'A', 'text'), all(X, 'C', 'text')], [35, 86, 21, 78, 10, 10]);
  assert.deepEqual([six.length, all(six, 'A', 'met'), all(six, 'N', 'met'), all(six, 'C', 'met')], [6, 25, 52, 92]);
});
test('better results: table and text are the stored score', () => {
  const S = JSON.parse(read('outcomes', 'scores.json')), D = { found: [S.review, 'found', 1], facts: [S.discovery, 'facts', 1], invented: [S.discovery, 'invented', 1], same: [S.spec, 'same', 0] }, near = (v, x, n) => assert.ok(Math.abs(v - x) <= 0.5 / 10 ** n + 1e-9, `${v} ${x}`);
  for (const [id, a, names, c, chance] of OUTCOMES) { const [s, k, n] = D[id] ?? [S.content[id], 'settled', 1]; near(s.A[k], a, n); near(s.C[k], c, n); if (names !== null) near(s.N[k], names, n); near(s.chance[k].AC, chance, chance < 0.01 ? 3 : 2); }
  const sum = (l) => ['without', 'contract', 'open'].map((k) => l.reduce((n, x) => n + x[k], 0)), short = ['explaining-teaching', 'concise-response', 'simple-explanation'], P = S.pairs, free = S.content['architecture-documentation-free'], limit = S.content['architecture-documentation-limit'];
  assert.deepEqual(sum(Object.values(P)), [110, 37, 21]); assert.deepEqual(sum(Object.keys(P).filter((k) => !short.includes(k)).map((k) => P[k])).slice(0, 2), [78, 36]); assert.deepEqual([P['writing-style'].contract, P['writing-style'].without], [9, 1]);
  assert.deepEqual([S.judges.pairs.longerWins, S.judges.pairs.decided, S.judges.pairs.agree, S.judges.pairs.both], [77, 147, 59, 84]);
  assert.deepEqual([S.review.perDefect.extendAnybody, S.discovery.perFact.success], [{ A: 7, N: 15, C: 14 }, { A: 9, N: 15, C: 15 }]); assert.equal(Math.round((free.C.words / free.A.words - 1) * 100), 39);
  assert.deepEqual([limit.A.runs, limit.C.runs, limit.perPoint.serverLost, limit.perPoint.signIn], [15, 14, { A: 13, C: 6 }, { A: 7, C: 0 }]);
});
