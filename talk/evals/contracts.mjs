#!/usr/bin/env node
// How good is a single Semantic Contract? The same small task without (A) and with the contract (C), and for some contracts with the names of its anchors only (N).
// W is a new wording of seven contracts, written after the first results (REWORDED in contracts-tasks.mjs) and compared with C.
//   node talk/evals/contracts.mjs run   [--only a,b] [--models haiku,sonnet,mistral] [--runs 5] [--side 5]      ask and store; answers that exist are kept
//   node talk/evals/contracts.mjs judge                    Sonnet 5.6 decides the few criteria no rule can decide, three answers per call, without knowing the condition
//   node talk/evals/contracts.mjs score [--detail]         effect and consistency per contract, stored in data/contracts/scores.json
// The texts are in data/contracts/prompts.json. To take newer ones from the Semantic Anchors repository: CONTRACTS=/path/to/website/public/data/contracts.json
import fs from 'node:fs';
import path from 'node:path';
import { MODELS, ask, pool } from './models.mjs';
import { TASKS, NAMES, REWORDED, AIMS, reword, structure, unwrap, cutOff } from './contracts-tasks.mjs';

const [cmd, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
const OUT = path.join(import.meta.dirname, '..', 'data', 'contracts'), RUNS = Number(opt('runs', 5)), models = opt('models', 'haiku,sonnet,mistral').split(','), only = opt('only', Object.keys(TASKS).join()).split(',');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), write = (f, x) => fs.writeFileSync(f, `${JSON.stringify(x, null, 1)}\n`), log = (x) => fs.appendFileSync(path.join(OUT, 'calls.jsonl'), `${JSON.stringify(x)}\n`);
// the CLI asks Claude to add its own signature to commits and pull requests: take the link to the session out again
const clean = (t) => t.replace(/^.*https:\/\/claude\.ai\/code\/session_\w+.*\n?/gm, '').trim();
const conditions = (c) => ['A', 'C', ...(NAMES[c] ? ['N'] : []), ...(REWORDED[c] ? ['W'] : [])];
// a small random generator with a fixed seed, so that a repeated scoring gives the same numbers
function dice(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const shuffle = (l, r) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function prompts() {
  const kept = path.join(OUT, 'prompts.json'); if (!process.env.CONTRACTS) return Object.fromEntries(Object.entries(read(kept)).map(([c, p]) => [c, REWORDED[c] ? { ...p, W: reword(c, p.C) } : p]));
  const texts = Object.fromEntries(read(process.env.CONTRACTS).map((c) => [c.id, c])), head = 'Conventions of our team (from AGENTS.md):\n\n';
  return Object.fromEntries(Object.entries(TASKS).map(([id, { task }]) => [id, { A: `Task: ${task}`, C: `${head}## ${texts[id].title}\n\n${texts[id].template}\n\n---\n\nTask: ${task}`, ...(NAMES[id] && { N: `${head}We work with: ${NAMES[id]}.\n\n---\n\nTask: ${task}` }) }]));
}
// an answer that was cut off at the token limit says nothing about the contract: it is kept as a file but not counted
const answers = () => Object.keys(TASKS).flatMap((c) => (fs.existsSync(path.join(OUT, c)) ? fs.readdirSync(path.join(OUT, c)) : []).filter((f) => /^\w+-[ACNW]\d+\.txt$/.test(f)).map((f) => { const [, m, p, r] = /^(\w+)-([ACNW])(\d+)/.exec(f); return { id: `${c}/${f}`, c, m, p, r: Number(r), text: fs.readFileSync(path.join(OUT, c, f), 'utf8') }; })).filter((x) => !cutOff(x.text));

if (cmd === 'run') {
  const P = prompts(); fs.mkdirSync(OUT, { recursive: true }); write(path.join(OUT, 'prompts.json'), P);
  const jobs = shuffle(only.flatMap((c) => conditions(c).flatMap((p) => models.flatMap((m) => Array.from({ length: RUNS }, (_, i) => ({ c, p, m, file: path.join(OUT, c, `${m}-${p}${i + 1}.txt`) }))))).filter((j) => !fs.existsSync(j.file)), dice(7));
  console.log(`${jobs.length} answers to get`); let cost = 0, failed = 0, done = 0;
  await pool(jobs, Number(opt('side', 5)), async (j) => { const t0 = Date.now(); try { let r = await ask(j.m, P[j.c][j.p]); if (cutOff(r.text)) { log({ what: `${j.c}/${path.basename(j.file)}`, cost: r.cost, cut: true }); r = await ask(j.m, P[j.c][j.p]); } fs.mkdirSync(path.dirname(j.file), { recursive: true }); fs.writeFileSync(j.file, `${clean(r.text)}\n`); cost += r.cost; log({ what: `${j.c}/${path.basename(j.file)}`, s: Math.round((Date.now() - t0) / 1000), cost: r.cost }); if (++done % 25 === 0) console.log(done, `$${cost.toFixed(2)}`); } catch (e) { failed++; console.error(`${j.c}/${path.basename(j.file)}: ${e.message.slice(0, 200)}`); } });
  console.log(`done, ${failed} failed, $${cost.toFixed(2)}`); process.exitCode = failed ? 1 : 0;
}

const asked = (c) => Object.entries(TASKS[c].criteria).filter(([, d]) => typeof d[1] !== 'function').map(([k, d]) => [k, d[1]]);
if (cmd === 'judge') {
  // The judge sees q1, q2 ... and not our names: with "noDraftYet" as a name and "does it contain a draft?" as the question, it answered the name about half of the time.
  const store = path.join(OUT, 'verdicts.json'), V = fs.existsSync(store) ? read(store) : {}, flat = (s) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim(), jobs = [];
  for (const c of Object.keys(TASKS)) { if (!asked(c).length) continue; const todo = shuffle(answers().filter((x) => x.c === c && !V[x.id]), dice(11)); for (let i = 0; i < todo.length; i += 3) jobs.push({ c, xs: todo.slice(i, i + 3) }); }
  console.log(`${jobs.length} calls of the judge`); let cost = 0;
  await pool(jobs, Number(opt('side', 5)), async ({ c, xs }) => {
    const qs = asked(c), prompt = `Several models were given this task:\n\n<task>\n${TASKS[c].task}\n</task>\n\nRead their answers. Judge each one on its own; do not compare them.\n\n${xs.map((x, i) => `<answer number="${i + 1}">\n${x.text.trim()}\n</answer>`).join('\n\n')}\n\nDecide for every answer:\n${qs.map(([, q], i) => `q${i + 1}: ${q.ask}`).join('\n')}\n\nReply with a JSON array and nothing else, one object per answer, in order: [{${qs.map((_, i) => `"q${i + 1}": {"yes": true or false, "line": "the line of this answer that decides it, copied word for word, or an empty string if nothing in the answer matches"}`).join(', ')}}, ...]`;
    for (let i = 0; i < 3; i++) try {
      const r = await ask('sonnet', prompt), a = JSON.parse(r.text.slice(r.text.indexOf('['), r.text.lastIndexOf(']') + 1)); cost += r.cost; log({ what: `judge ${c}`, cost: r.cost }); if (a.length !== xs.length) throw new Error(`${a.length} verdicts for ${xs.length} answers`);
      xs.forEach((x, k) => { V[x.id] = Object.fromEntries(qs.map(([q], i) => { const v = a[k][`q${i + 1}`]; return [q, { yes: v.yes === true, line: v.line || '', found: !v.line || flat(x.text).includes(flat(v.line).slice(0, 60)) }]; })); }); break;
    } catch (e) { if (i === 2) console.error(c, e.message.slice(0, 200)); }
  });
  write(store, Object.fromEntries(Object.entries(V).sort())); const all = Object.values(V).flatMap((v) => Object.values(v)); console.log(`done, $${cost.toFixed(2)}; ${all.filter((v) => !v.found).length} of ${all.length} quotes are not in the answer`);
}

if (cmd === 'score') {
  const V = fs.existsSync(path.join(OUT, 'verdicts.json')) ? read(path.join(OUT, 'verdicts.json')) : {}, X = answers(), avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN), pc = (v) => (Number.isNaN(v) ? '-' : String(Math.round(v * 100))).padStart(4);
  for (const x of X) { x.met = Object.fromEntries(Object.entries(TASKS[x.c].criteria).map(([k, [, d]]) => [k, typeof d === 'function' ? !!d(unwrap(x.text)) : V[x.id]?.[k] ? V[x.id][k].yes === d.want && (!d.only || d.only(unwrap(x.text))) : null])); x.score = avg(Object.values(x.met).filter((v) => v !== null).map(Number)); x.parts = structure(TASKS[x.c].kind, x.text); const w = x.text.toLowerCase().match(/[\p{L}\d]+/gu) || []; x.grams = new Set(w.slice(2).map((_, i) => w.slice(i, i + 3).join(' '))); x.words = w.length; }
  const jaccard = (a, b) => { const u = new Set([...a, ...b]).size; return u ? [...a].filter((v) => b.has(v)).length / u : NaN; }, pairs = (l) => l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b])), overlap = (l, k) => avg(pairs(l).map(([a, b]) => jaccard(a[k], b[k])).filter((v) => !Number.isNaN(v)));
  // chance that a difference like this comes up when the condition does not matter: shuffle the conditions within each model
  function chance(c, p, q) { const r = dice(3), g = models.map((m) => X.filter((x) => x.c === c && x.m === m && (x.p === p || x.p === q))), d = (gs) => avg(gs.map((l) => { const h = l.filter((x) => x.p === q).length; return avg(l.slice(0, h).map((x) => x.score)) - avg(l.slice(h).map((x) => x.score)); })), real = d(g.map((l) => [...l.filter((x) => x.p === q), ...l.filter((x) => x.p === p)])); let hit = 0; for (let i = 0; i < 4000; i++) if (Math.abs(d(g.map((l) => shuffle(l, r)))) >= Math.abs(real) - 1e-9) hit++; return (hit + 1) / 4001; }
  const P = prompts(), text = (c) => P[c].C.split('\n\n---\n\nTask: ')[0].replace(/^[\s\S]*?\n## .*\n\n/, ''), S = {};
  for (const c of Object.keys(TASKS)) {
    const ks = Object.keys(TASKS[c].criteria); S[c] = { words: text(c).split(/\s+/).filter(Boolean).length, criteria: ks.length, conditions: {}, perCriterion: {} };
    for (const p of conditions(c)) {
      const cell = (m) => X.filter((x) => x.c === c && x.p === p && x.m === m), per = {}; if (!X.some((x) => x.c === c && x.p === p)) continue;
      for (const m of models) { const l = cell(m), y = ks.map((k) => l.filter((x) => x.met[k]).length); per[m] = { met: avg(l.map((x) => x.score)), stableYes: y.filter((v) => v === l.length).length / ks.length, stableNo: y.filter((v) => v === 0).length / ks.length, structure: TASKS[c].kind === 'talk' ? null : overlap(l, 'parts'), text: overlap(l, 'grams'), words: avg(l.map((x) => x.words)) }; }
      const all = (k) => avg(models.map((m) => per[m][k]).filter((v) => v !== null)), other = pairs(X.filter((x) => x.c === c && x.p === p)).filter(([a, b]) => a.m !== b.m);
      S[c].conditions[p] = { ...Object.fromEntries(['met', 'stableYes', 'stableNo', 'structure', 'text', 'words'].map((k) => [k, all(k)])), acrossModels: TASKS[c].kind === 'talk' ? null : avg(other.map(([a, b]) => jaccard(a.parts, b.parts)).filter((v) => !Number.isNaN(v))), perModel: per };
      for (const k of ks) (S[c].perCriterion[k] ||= {})[p] = Object.fromEntries(models.map((m) => [m, cell(m).filter((x) => x.met[k]).length]));
    }
    if (S[c].conditions.C) S[c].chance = chance(c, 'A', 'C'); if (S[c].conditions.N) S[c].chanceNames = chance(c, 'C', 'N'); if (S[c].conditions.W) S[c].chanceNew = chance(c, 'C', 'W');
    if (AIMS[c]) S[c].aims = Object.fromEntries(Object.entries(AIMS[c]).map(([k, [, d]]) => [k, Object.fromEntries(Object.keys(S[c].conditions).map((p) => [p, X.filter((x) => x.c === c && x.p === p && d(unwrap(x.text), x.met)).length]))]));
  }
  const cols = [['met', 'met'], ['stableYes', 'yes5'], ['mixed', 'mix'], ['structure', 'struc'], ['acrossModels', 'cross'], ['text', 'text'], ['words', 'words']], show = (o, k) => (k === 'words' ? String(Math.round(o.words)).padStart(6) : pc(k === 'mixed' ? 1 - o.stableYes - o.stableNo : o[k] ?? NaN).padStart(6));
  console.log(`all numbers in percent; met: criteria met, yes5: all runs of a model say yes, mix: the runs disagree, struc: overlap of the structure within a model, cross: between the models, text: overlap of the wording\n${'contract'.padEnd(29)}cond${cols.map(([, h]) => h.padStart(6)).join('')}   met per model (${models.join(', ')})`);
  for (const [c, s] of Object.entries(S).sort((a, b) => ((b[1].conditions.C?.met - b[1].conditions.A?.met) || 0) - ((a[1].conditions.C?.met - a[1].conditions.A?.met) || 0))) for (const [p, o] of Object.entries(s.conditions)) console.log(`${(p === 'A' ? `${c} (${s.words}w)` : p === 'C' ? `  chance ${s.chance.toFixed(4)}` : p === 'N' ? `  chance C/N ${s.chanceNames.toFixed(4)}` : `  chance C/W ${s.chanceNew.toFixed(4)}`).padEnd(31)}${p}${cols.map(([k]) => show(o, k)).join('')}   ${models.map((m) => pc(o.perModel[m].met)).join('')}`);
  // the form can be stable while the advice is not
  for (const [c, { decision }] of Object.entries(TASKS)) if (decision) { console.log(`\n${c}: what is recommended`); S[c].decision = {}; for (const p of conditions(c)) { S[c].decision[p] = Object.fromEntries(models.map((m) => [m, X.filter((x) => x.c === c && x.p === p && x.m === m).map((x) => decision(unwrap(x.text)))])); console.log(`  ${p}  ${models.map((m) => `${m}: ${S[c].decision[p][m].join(' ')}`).join('   ')}`); } }
  write(path.join(OUT, 'scores.json'), S);
  if (rest.includes('--detail')) for (const [c, s] of Object.entries(S)) { console.log(`\n${c}`); for (const [k, o] of Object.entries(s.perCriterion)) console.log(`  ${k.padEnd(18)}${Object.entries(o).map(([p, v]) => `${p} ${models.map((m) => v[m]).join('/')}`.padEnd(12)).join('')}  ${TASKS[c].criteria[k][0]}`); for (const [k, o] of Object.entries(s.aims || {})) console.log(`  ${k.padEnd(18)}${Object.entries(o).map(([p, v]) => `${p} ${v}`.padEnd(12)).join('')}  aim of the new wording: ${AIMS[c][k][0]}`); }
}
if (!['run', 'judge', 'score'].includes(cmd)) console.error('usage: contracts.mjs run|judge|score');
