#!/usr/bin/env node
// Turn the stored answers into numbers.
//   node talk/evals/score.mjs order      counted by the rules below, no model involved
//   node talk/evals/score.mjs lending    each answer is read by a judge (Sonnet 5.6) that has to quote the line; its verdicts are stored in data/lending/verdicts.json
import fs from 'node:fs';
import path from 'node:path';
import { EVALS } from './prompts.mjs';
import { MODELS, ask, pool } from './models.mjs';

const DATA = path.join(import.meta.dirname, '..', 'data'), name = process.argv[1] === import.meta.filename ? process.argv[2] : '', dir = path.join(DATA, EVALS[name]?.dir || ''), files = fs.readdirSync(dir).filter((f) => /^\w+-[A-Z]\d\.txt$/.test(f)).map((f) => { const [, m, p, r] = /^(\w+)-([A-Z])(\d)/.exec(f); return { f, m, p, r, text: fs.readFileSync(path.join(dir, f), 'utf8') }; });
const inOrder = Object.keys(MODELS).filter((m) => files.some((x) => x.m === m));

// ---- order: split an answer into its files, tell tests from code, count the lines
export function strip(text) {
  const blocks = []; let cur = null;
  if (text.includes('```')) { for (const l of text.split('\n')) if (l.trim().startsWith('```')) { if (cur) blocks.push(cur.join('\n')); cur = cur ? null : []; } else cur?.push(l); if (cur?.length) blocks.push(cur.join('\n')); }
  else { cur = []; for (const l of [...text.split('\n'), 'x']) if (/^( {4}|\t)/.test(l) || (!l.trim() && cur.length)) cur.push(l); else { if (cur.length) blocks.push(cur.join('\n')); cur = []; } }
  const parts = blocks.flatMap((b) => b.split(/^(?=\s*\/\/\s*(?:src\/|FILE|[A-Z]\w+\.java))/m)).filter((b) => /\bclass\b|\brecord\b|\binterface\b|\benum\b|@Test|;\s*$/m.test(b)), out = [];
  for (const b of parts) { const kind = /@Test|@ParameterizedTest|assertEquals|import org\.junit|org\.mockito/.test(b) ? 't' : 'c', n = b.split('\n').filter((l) => l.trim()).length, last = out.at(-1); if (last?.kind === kind) last.n += n; else out.push({ kind, n }); }
  return out;
}
// The test comes first when no more than an interface or a small type stands before it: at most 25 lines, and less than half of the code.
export function testFirst(s) { const code = s.filter((x) => x.kind === 'c').reduce((a, x) => a + x.n, 0), i = s.findIndex((x) => x.kind === 't'), before = s.slice(0, i).reduce((a, x) => a + x.n, 0); return i >= 0 && before <= 25 && before < code / 2; }

// ---- lending: the judge
const QUESTIONS = {
  code: [['inspection', 'An item comes back and nobody reports any damage. Does the code always put it into a state in which it cannot be handed out until somebody has inspected or released it?'], ['training', 'Does the code refuse to hand out a dangerous item to a member who has no proof of training, instruction or qualification?'], ['service', 'After a service or repair, does the item also have to pass an inspection before it is available again? Answer false if the service makes it available directly.']],
  list: [['training', 'Does the answer name a missing rule about training, instruction, qualification or proof of competence of the member before a dangerous item is handed out?']],
};
async function judge(x) {
  const qs = QUESTIONS['NQ'.includes(x.p) ? 'list' : 'code'], prompt = `Read this answer of another model and decide.\n\n<answer>\n${x.text}\n</answer>\n\n${qs.map(([k, q]) => `${k}: ${q}`).join('\n')}\n\nReply with one JSON object and nothing else: {${qs.map(([k]) => `"${k}": {"yes": true or false, "line": "the line that decides it, quoted, or an empty string"}`).join(', ')}}`;
  for (let i = 0; i < 3; i++) try { const r = await ask('sonnet', prompt); return JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); } catch (e) { if (i === 2) throw e; }
}

if (process.argv[1] !== import.meta.filename) { /* imported by a test */ } else if (name === 'order') {
  for (const p of Object.keys(EVALS.order.prompts)) for (const m of inOrder) { const S = files.filter((x) => x.m === m && x.p === p).map((x) => strip(x.text)); if (S.length) console.log(p, MODELS[m].name.padEnd(20), `test first ${S.filter(testFirst).length}/${S.length}`, S.map((s) => s.map((x) => x.kind + x.n).join('')).join(' ')); }
} else if (name === 'lending') {
  const store = path.join(dir, 'verdicts.json'), V = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : {};
  await pool(files.filter((x) => !V[x.f]), 8, async (x) => { V[x.f] = await judge(x); });
  fs.writeFileSync(store, `${JSON.stringify(Object.fromEntries(Object.entries(V).sort()), null, 1)}\n`);
  const count = (m, p, k) => { const l = files.filter((x) => x.p === p && (!m || x.m === m) && V[x.f][k]); return l.length ? `${l.filter((x) => V[x.f][k].yes).length}/${l.length}` : '-'; };
  for (const [k, ps] of [['inspection', 'LRPB'], ['service', 'RB'], ['training', 'LRPBNQ']]) { console.log(`\n${k.padEnd(20)}${[...ps].map((p) => p.padStart(7)).join('')}`); for (const m of inOrder) console.log(MODELS[m].name.padEnd(20) + [...ps].map((p) => count(m, p, k).padStart(7)).join('')); console.log('all'.padEnd(20) + [...ps].map((p) => count('', p, k).padStart(7)).join('')); }
} else console.error('usage: score.mjs order|lending');
