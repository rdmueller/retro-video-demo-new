// The numbers on the slides are the numbers in the stored answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TEN, FIRST, CONTRACTS, OUTCOMES, REWORDED, UNASKED, BUILT, NAMED, ASKED, RUN, STEPS, TOKENS } from '../js/data.js';
import { MODELS } from '../evals/models.mjs';
import { TASKS, unwrap, cutOff } from '../evals/contracts-tasks.mjs';
import { strip, testFirst } from '../evals/score.mjs';
import { look } from '../evals/saw.mjs';

const read = (dir, f) => fs.readFileSync(new URL(`../data/${dir}/${f}`, import.meta.url), 'utf8'), V = JSON.parse(read('lending', 'verdicts.json')), RUNS = [1, 2, 3];
const yes = (id, prompts, k) => [...prompts].flatMap((p) => RUNS.map((r) => V[`${id}-${p}${r}.txt`][k].yes)).filter(Boolean).length;

test('the ten models are the ones that were asked', () => assert.deepEqual(TEN.map((m) => [m.id, m.name]), Object.entries(MODELS).map(([id, m]) => [id, m.name])));
test('test first: counted again from the answers', () => { for (const p of ['A', 'B', 'C']) assert.equal(TEN.flatMap((m) => RUNS.map((r) => Number(testFirst(strip(read('answers', `${m.id}-${p}${r}.txt`)))))).join(''), FIRST[p] ?? '0'.repeat(30), p); });
test('the lending desk: without your rule never, with it always, after a service not always', () => { for (const m of TEN) { assert.equal(yes(m.id, 'L', 'inspection'), 0, m.name); assert.equal(yes(m.id, 'RB', 'inspection'), 6, m.name); assert.equal(yes(m.id, 'RB', 'service'), m.service, m.name); } });
test('with the four rules, no program asks for training', () => { const n = Object.keys(V).filter((k) => /-R\d\.txt$/.test(k)); assert.deepEqual([TEN.reduce((a, m) => a + yes(m.id, 'R', 'training'), 0), n.length], [UNASKED.yes, UNASKED.of]); });
test('with the rules and the purpose, three programs ask for training', () => { const n = Object.keys(V).filter((k) => /-B\d\.txt$/.test(k)); assert.deepEqual([TEN.reduce((a, m) => a + yes(m.id, 'B', 'training'), 0), n.length], [BUILT.yes, BUILT.of]); });
test('one of the ten models makes the mistake in every run', () => assert.equal(TEN.filter((m) => m.service === 0).length, 1));
test('the missing rule: never found without the purpose, always with it', () => { for (const m of TEN) { assert.equal(yes(m.id, 'N', 'training'), 0, m.name); assert.equal(yes(m.id, 'Q', 'training'), 3, m.name); assert.equal(yes(m.id, 'P', 'training'), m.purpose, m.name); assert.equal(yes(m.id, 'B', 'training'), m.both, m.name); } });
test('single contracts: the table is the stored score, and the averages in the text are its averages', () => {
  const S = JSON.parse(read('contracts', 'scores.json')), pc = (v) => Math.round(v * 100), avg = (l) => pc(l.reduce((a, b) => a + b, 0) / l.length), all = (l, c, k) => avg(l.map((x) => x.conditions[c][k]));
  assert.deepEqual(CONTRACTS.map(([id]) => id).sort(), Object.keys(S).sort());
  for (const [id, words, a, names, c, stableA, stableC] of CONTRACTS) { const { A, N, C } = S[id].conditions; assert.deepEqual([words, a, names, c, stableA, stableC], [S[id].words, pc(A.met), N ? pc(N.met) : null, pc(C.met), pc(A.stableYes), pc(C.stableYes)], id); }
  const X = Object.values(S), six = X.filter((x) => x.conditions.N);
  assert.deepEqual([all(X, 'A', 'met'), all(X, 'C', 'met'), all(X, 'A', 'stableYes'), all(X, 'C', 'stableYes'), all(X, 'A', 'text'), all(X, 'C', 'text')], [34, 87, 20, 79, 10, 10]);
  assert.deepEqual([six.length, all(six, 'A', 'met'), all(six, 'N', 'met'), all(six, 'C', 'met')], [6, 23, 51, 92]);
});
test('what the names bring, and what they cannot know', () => { const P = JSON.parse(read('contracts', 'scores.json'))['architecture-documentation'].perCriterion; for (const k of ['arc42', 'nygard', 'c4']) assert.equal(Object.values(P[k].N).reduce((a, b) => a + b, 0), NAMED[k], k); });
test('the interviews: who asks about training, and does the rule come out', () => {
  const S = JSON.parse(read('interview', 'scores.json')), says = (p) => Object.keys(S).filter((f) => f.includes(`-${p}`)).filter((f) => JSON.parse(read('interview', f)).talk.some(([who, x]) => who === 'client' && /inspect/i.test(x))).length;
  assert.equal(Object.keys(S).length, 2 * ASKED.of); assert.deepEqual([says('I'), says('P')], [ASKED.rule, ASKED.rule]);
  ASKED.models.forEach(([name, i, p], k) => { const m = ['haiku', 'sonnet', 'opus'][k], n = (c) => Object.entries(S).filter(([f, v]) => f.startsWith(`${m}-${c}`) && v.training.yes).length; assert.deepEqual([n('I'), n('P')], [i, p], name); assert.equal(JSON.parse(read('interview', `${m}-I1.json`)).model, name); });
  assert.ok(Object.entries(S).filter(([f]) => f.includes('-P')).every(([, v]) => v.training.round === 1));
});
test('the run on the slide is the recorded one', () => {
  const r = JSON.parse(read('saw', 'sonnet-5.json')), all = r.steps.map((s) => s.out).join('\n'), at = (x) => r.steps.find((s) => s.out.includes(x)).at; assert.equal(r.prompt, 'Implement UC-3.');
  assert.deepEqual([at(`${RUN.tests} tests, ${RUN.tests} failed`), at(`${RUN.tests} tests, 0 failed`)], [RUN.red, RUN.green]); assert.ok(all.length && Object.values(r.files).some((f) => f.includes('BR-1: a returned item is in inspection and nobody can borrow it') && f.includes('assertFalse(item.isBorrowableBy("Ada"));')));
  const S = fs.readdirSync(new URL('../data/saw/', import.meta.url)).filter((f) => /-\d/.test(f)).map((f) => look(JSON.parse(read('saw', f)))); assert.equal(S.length, 10); assert.deepEqual([S.filter((x) => x.redFirst).length, S.filter((x) => x.green).length], [9, 10]);
});
test('test first with and without the contract, and the price of German', () => { const G = JSON.parse(read('agent', 'scores.json')); assert.deepEqual([G.A.runs, G.A.redFirst, G.W.redFirst], [STEPS.of, STEPS.without, STEPS.contract]); assert.equal(Math.round((11093 / 7170 - 1) * 100), TOKENS); });
test('better results: table and text are the stored score', () => {
  const S = JSON.parse(read('outcomes', 'scores.json')), D = { found: [S.review, 'found', 1], facts: [S.discovery, 'facts', 1], invented: [S.discovery, 'invented', 1], same: [S.spec, 'same', 0] }, near = (v, x, n) => assert.ok(Math.abs(v - x) <= 0.5 / 10 ** n + 1e-9, `${v} ${x}`);
  for (const [id, a, names, c, chance] of OUTCOMES) { const [s, k, n] = D[id] ?? [S.content[id], 'settled', 1]; near(s.A[k], a, n); near(s.C[k], c, n); if (names !== null) near(s.N[k], names, n); near(s.chance[k].AC, chance, chance < 0.01 ? 3 : 2); }
  const sum = (l) => ['without', 'contract', 'open'].map((k) => l.reduce((n, x) => n + x[k], 0)), short = ['explaining-teaching', 'concise-response', 'simple-explanation'], P = S.pairs, free = S.content['architecture-documentation-free'], limit = S.content['architecture-documentation-limit'];
  assert.deepEqual(sum(Object.values(P)), [110, 37, 21]); assert.deepEqual(sum(Object.keys(P).filter((k) => !short.includes(k)).map((k) => P[k])).slice(0, 2), [78, 36]); assert.deepEqual([P['writing-style'].contract, P['writing-style'].without], [9, 1]);
  assert.deepEqual([S.judges.pairs.longerWins, S.judges.pairs.decided, S.judges.pairs.agree, S.judges.pairs.both], [77, 147, 59, 84]);
  assert.deepEqual([S.review.perDefect.extendAnybody, S.discovery.perFact.success], [{ A: 7, N: 15, C: 14 }, { A: 9, N: 15, C: 15 }]); assert.equal(Math.round((free.C.words / free.A.words - 1) * 100), 39);
  assert.deepEqual([limit.A.runs, limit.C.runs, limit.perPoint.serverLost, limit.perPoint.signIn], [15, 14, { A: 13, C: 6, W: 15 }, { A: 7, C: 0, W: 6 }]);
});
test('new wordings: the table is counted from the stored answers', () => {
  const C = JSON.parse(read('contracts', 'scores.json')), O = JSON.parse(read('outcomes', 'scores.json')), G = JSON.parse(read('agent', 'scores.json')), dir = (c) => new URL(`../data/contracts/${c}/`, import.meta.url);
  const all = (c, p, keys) => fs.readdirSync(dir(c)).filter((f) => f.includes(`-${p}`)).map((f) => fs.readFileSync(new URL(f, dir(c)), 'utf8')).filter((x) => !cutOff(x)).filter((x) => keys.every((k) => TASKS[c].criteria[k][1](unwrap(x)))).length, sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const aim = { 'crosscutting-concepts': (p) => C['crosscutting-concepts'].aims.domainModel[p], 'architecture-documentation': (p) => O.content['architecture-documentation-limit'].perPoint.serverLost[p], 'requirements-discovery': (p) => C['requirements-discovery'].aims.openly[p], 'backlog-management': (p) => sum(C['backlog-management'].perCriterion.wont[p]), 'implement-next': (p) => G[p].redFirst, 'simple-explanation': (p) => all('simple-explanation', p, ['noCode', 'noJargon']), 'code-quality': (p) => all('code-quality', p, ['noSynonyms', 'smallMethods', 'fewTypes']) };
  for (const [id, [c], [w], blind] of REWORDED) assert.deepEqual([aim[id]('C'), aim[id]('W'), O['pairs-new'][id].old, O['pairs-new'][id].new], [c, w, ...blind], id);
  const points = (c) => ['C', 'W'].map((p) => Math.round(O.content[`${c}-limit`][p].settled * 10) / 10); assert.deepEqual([points('architecture-documentation'), points('crosscutting-concepts')], [[4.5, 5.8], [5.9, 7.1]]); assert.deepEqual(['C', 'W'].map((p) => O['discovery-new'][p].facts), [11.5, 10.8]);
  assert.deepEqual(['A', 'C', 'W'].map((p) => [G[p].redFirst, G[p].branch, G[p].commits, G[p].works]), [[0, 0, 0, 10], [9, 10, 10, 10], [10, 10, 10, 10]]); assert.equal(sum(C['implement-next'].perCriterion.testFirst.C), 3);
});
