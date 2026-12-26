// Counts what outcomes.mjs has stored. Prints a table and writes data/outcomes/scores.json.
import fs from 'node:fs';
import path from 'node:path';
import { DEFECTS, FACTS, PROBES, STATED, CONTENT } from './outcomes-tasks.mjs';

const OUT = path.join(import.meta.dirname, '..', 'data', 'outcomes'), files = (d, re) => (fs.existsSync(path.join(OUT, d)) ? fs.readdirSync(path.join(OUT, d)) : []).map((f) => re.exec(f)).filter(Boolean), json = (...f) => JSON.parse(fs.readFileSync(path.join(OUT, ...f), 'utf8')), text = (...f) => fs.readFileSync(path.join(OUT, ...f), 'utf8');
const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), round = (v, n = 1) => (v === null ? null : Math.round(v * 10 ** n) / 10 ** n), words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length, flat = (s) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
// a yes counts only when the quote is in the text
const yes = (v, src) => v.yes && !!v.quote && flat(src).includes(flat(v.quote).slice(0, 40));
// the chance of a difference like this one if the condition did not matter: shuffle the conditions within each model
export function chance(rows, p, q, k) {
  let s = 3; const dice = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }, groups = [...new Set(rows.map((x) => x.m))].map((m) => rows.filter((x) => x.m === m && (x.p === p || x.p === q))), diff = (gs) => avg(gs.map((g) => { const [a, b] = [p, q].map((c) => avg(g.filter((x) => x.p === c).map((x) => x[k]))); return b - a; })), real = Math.abs(diff(groups)); let hit = 0;
  for (let i = 0; i < 4000; i++) if (Math.abs(diff(groups.map((g) => { const ps = g.map((x) => x.p); for (let j = ps.length - 1; j > 0; j--) { const h = Math.floor(dice() * (j + 1)); [ps[j], ps[h]] = [ps[h], ps[j]]; } return g.map((x, j) => ({ ...x, p: ps[j] })); }))) >= real - 1e-9) hit++;
  return round((hit + 1) / 4001, 4);
}
function table(name, rows, keys) {
  const S = {}; for (const p of ['A', 'N', 'C', 'W']) { const l = rows.filter((x) => x.p === p); if (!l.length) continue; S[p] = { runs: l.length, ...Object.fromEntries(keys.map((k) => [k, round(avg(l.map((x) => x[k])), 2)])), perModel: Object.fromEntries([...new Set(rows.map((x) => x.m))].sort().map((m) => [m, Object.fromEntries(keys.map((k) => [k, round(avg(l.filter((x) => x.m === m).map((x) => x[k])), 2)]))])) }; }
  S.chance = Object.fromEntries(keys.map((k) => [k, { AC: chance(rows, 'A', 'C', k), AN: chance(rows, 'A', 'N', k), ...(S.W && { CW: chance(rows, 'C', 'W', k) }) }]));
  console.log(`\n${name}`); for (const p of ['A', 'N', 'C', 'W']) if (S[p]) console.log(` ${p} (${S[p].runs})  ${keys.map((k) => `${k} ${S[p][k]}`).join('  ')}   | ${Object.entries(S[p].perModel).map(([m, v]) => `${m} ${v[keys[0]]}`).join(', ')}`); console.log(` chance A/C: ${keys.map((k) => `${k} ${S.chance[k].AC}`).join('  ')}   A/N: ${S.chance[keys[0]].AN}${S.W ? `   C/W: ${S.chance[keys[0]].CW}` : ''}`); return S;
}
const S = {}, ID = /^(\w+)-([ANC])(\d)\.txt$/;

const R = files('review', ID).filter(([f]) => fs.existsSync(path.join(OUT, 'review', f.replace('.txt', '.json')))).map(([f, m, p]) => { const t = text('review', f), v = json('review', f.replace('.txt', '.json')), hit = Object.keys(DEFECTS).filter((k) => yes(v[k], t)); return { m, p, found: hit.length, words: words(t), hit, lost: Object.keys(DEFECTS).filter((k) => v[k].yes && !hit.includes(k)).length }; });
if (R.length) { S.review = { of: Object.keys(DEFECTS).length, ...table('review: planted defects found', R, ['found', 'words']) }; S.review.perDefect = Object.fromEntries(Object.keys(DEFECTS).map((k) => [k, Object.fromEntries(['A', 'N', 'C'].map((p) => [p, R.filter((x) => x.p === p && x.hit.includes(k)).length]))])); console.log(` quotes not in the text: ${R.reduce((a, x) => a + x.lost, 0)}`); }

const talks = files('discovery', /^(\w+)-([ANCW])(\d)\.json$/).filter(([f]) => fs.existsSync(path.join(OUT, 'discovery', f.replace('.json', '-verdict.json')))).map(([f, m, p]) => { const d = json('discovery', f), v = json('discovery', f.replace('.json', '-verdict.json')), q = d.talk.filter(([w]) => w === 'Consultant').map(([, t]) => t), hit = Object.keys(FACTS).filter((k) => yes(v.facts[k], d.requirements)); return { m, p, facts: hit.length, questions: q.reduce((a, t) => a + (t.match(/\?/g) || []).length, 0), invented: v.invented.length, asked: words(q.join(' ')), words: words(d.requirements), hit }; });
const D = talks.filter((x) => x.p !== 'W'), renewed = new Set(talks.filter((x) => x.p === 'W').map((x) => x.m)); if (renewed.size) S['discovery-new'] = table(`discovery with the new wording (W), only ${[...renewed].join(' and ')}`, talks.filter((x) => renewed.has(x.m)), ['facts', 'questions', 'invented', 'asked', 'words']);
if (D.length) { S.discovery = { of: Object.keys(FACTS).length, ...table('discovery: facts of the client that reach the requirements', D, ['facts', 'questions', 'invented', 'asked', 'words']) }; S.discovery.perFact = Object.fromEntries(Object.keys(FACTS).map((k) => [k, Object.fromEntries(['A', 'N', 'C'].map((p) => [p, D.filter((x) => x.p === p && x.hit.includes(k)).length]))])); }

const P = {}; for (const [f, m, p, r, d] of files('spec', /^(\w+)-([ANC])(\d)-(\w+)\.json$/)) (P[`${m}-${p}${r}`] ||= { m, p, by: {} }).by[d] = json('spec', f);
const X = Object.values(P).filter((x) => Object.keys(x.by).length === 3 && !Object.values(x.by).some((b) => b.broken)).map((x) => { const b = Object.values(x.by), same = (k) => new Set(b.map((v) => v[k])).size === 1; return { ...x, same: (100 * Object.keys(PROBES).filter(same).length) / Object.keys(PROBES).length, right: (100 * avg(b.map((v) => Object.entries(STATED).filter(([k, w]) => v[k] === w).length))) / Object.keys(STATED).length, open: Object.keys(PROBES).filter((k) => !same(k)) }; });
if (X.length) { S.spec = table('spec: probes in which all three programs behave alike, per cent', X, ['same', 'right']); S.spec.perProbe = Object.fromEntries(Object.keys(PROBES).map((k) => [k, Object.fromEntries(['A', 'N', 'C'].map((p) => { const l = X.filter((x) => x.p === p); return [p, round(100 * avg(l.map((x) => Number(!x.open.includes(k)))), 0)]; }))])); const broken = Object.values(P).filter((x) => Object.values(x.by).some((b) => b.broken)); console.log(` left out, because a program did not run: ${broken.length}`); S.spec.leftOut = broken.length; }

const OLD = path.join(OUT, '..', 'contracts'), old = (...f) => fs.readFileSync(path.join(OLD, ...f), 'utf8'); S.content = {};
for (const c of Object.keys(CONTENT)) for (const how of ['limit', 'free']) { const rows = files(`content/${c}`, new RegExp(`^(\\w+)-([ACW])(\\d)-${how}\\.json$`)).map(([f, m, p, r]) => { const v = json('content', c, f), t = how === 'limit' ? old(c, `${m}-${p}${r}.txt`) : text('content', c, `${m}-${p}${r}.txt`), hit = Object.keys(CONTENT[c]).filter((k) => yes(v[k], t)); return { m, p, settled: hit.length, words: words(t), hit, lost: Object.keys(CONTENT[c]).filter((k) => v[k].yes && !hit.includes(k)).length }; }); if (!rows.length) continue; S.content[`${c}-${how}`] = table(`content: ${c}, ${how === 'limit' ? 'with the limit of lines' : 'without a limit'}: points settled of ${Object.keys(CONTENT[c]).length}`, rows, ['settled', 'words']); S.content[`${c}-${how}`].perPoint = Object.fromEntries(Object.keys(CONTENT[c]).map((k) => [k, Object.fromEntries(['A', 'C', 'W'].filter((p) => rows.some((x) => x.p === p)).map((p) => [p, rows.filter((x) => x.p === p && x.hit.includes(k)).length]))])); console.log(` quotes not in the text: ${rows.reduce((a, x) => a + x.lost, 0)}`); }

for (const [dir, name] of [['pairs', 'pairs: which answer is better to work with (both orders have to agree)'], ['pairs-free', 'pairs without a limit of lines']]) {
  if (!fs.existsSync(path.join(OUT, dir))) continue; const T = {}; console.log(`\n${name}`);
  for (const c of fs.readdirSync(path.join(OUT, dir))) {
    const V = {}; for (const [f, id, j, first] of files(`${dir}/${c}`, /^(\w+?\d)-(\w+)-([AC])\.json$/)) (V[`${id}-${j}`] ||= { j, v: {} }).v[first] = json(dir, c, f).better;
    const l = Object.values(V).filter((x) => x.v.A && x.v.C), won = (x) => (x.v.A === x.v.C && x.v.A !== 'same' ? x.v.A : 'open'), line = (xs) => ({ contract: xs.filter((x) => won(x) === 'C').length, without: xs.filter((x) => won(x) === 'A').length, open: xs.filter((x) => won(x) === 'open').length });
    T[c] = { ...line(l), perJudge: Object.fromEntries([...new Set(l.map((x) => x.j))].sort().map((j) => [j, line(l.filter((x) => x.j === j))])) };
  }
  S[dir] = Object.fromEntries(Object.entries(T).sort((a, b) => b[1].contract - b[1].without - a[1].contract + a[1].without));
  for (const [c, v] of Object.entries(S[dir])) console.log(` ${c.padEnd(28)} contract ${String(v.contract).padStart(2)}  without ${String(v.without).padStart(2)}  undecided ${String(v.open).padStart(2)}   | ${Object.entries(v.perJudge).map(([j, w]) => `${j} ${w.contract}:${w.without}`).join('  ')}`);
}
if (fs.existsSync(path.join(OUT, 'pairs-new'))) {
  S['pairs-new'] = {}; console.log('\npairs: old wording of the contract against the new one'); for (const c of fs.readdirSync(path.join(OUT, 'pairs-new'))) {
    const V = {}; for (const [f, id, first] of files(`pairs-new/${c}`, /^(\w+?\d)-\w+-([CW])\.json$/)) (V[id] ||= {})[first] = json('pairs-new', c, f).better;
    const w = Object.values(V).filter((x) => x.C && x.W).map((x) => (x.C === x.W && x.C !== 'same' ? x.C : 'open')), n = (k) => w.filter((x) => x === k).length; S['pairs-new'][c] = { old: n('C'), new: n('W'), open: n('open') }; console.log(` ${c.padEnd(28)} old ${n('C')}  new ${n('W')}  undecided ${n('open')}`);
  }
}
// Could the judges have gone by length or by place instead of content? And do they agree with each other?
S.judges = {}; for (const [dir, from] of [['pairs', (c, f) => old(c, f)], ['pairs-free', (c, f) => text('content', c, f)]]) {
  if (!fs.existsSync(path.join(OUT, dir))) continue; const B = { decided: 0, longerWins: 0, calls: 0, firstWins: 0, both: 0, agree: 0 };
  for (const c of fs.readdirSync(path.join(OUT, dir))) {
    const V = {}; for (const [f, id, j, first] of files(`${dir}/${c}`, /^(\w+?\d)-(\w+)-([AC])\.json$/)) { const v = json(dir, c, f); ((V[id] ||= {})[j] ||= {})[first] = v; B.calls++; if (v.better === first) B.firstWins++; }
    for (const by of Object.values(V)) { const won = Object.values(by).map(({ A, C }) => (A.better === C.better && A.better !== 'same' ? A.better : 'open')); if (won.length === 2) { B.both++; if (won[0] === won[1]) B.agree++; } const { A: v } = Object.values(by)[0], more = words(from(c, v.without)) > words(from(c, v.with)) ? 'A' : 'C'; for (const w of won.filter((x) => x !== 'open')) { B.decided++; if (w === more) B.longerWins++; } }
  }
  S.judges[dir] = B; console.log(`\n${dir}: the longer answer wins ${B.longerWins} of ${B.decided}, the first place ${B.firstWins} of ${B.calls} calls, both judges agree in ${B.agree} of ${B.both}`);
}
fs.writeFileSync(path.join(OUT, 'scores.json'), `${JSON.stringify(S, null, 1)}\n`);
