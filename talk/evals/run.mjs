#!/usr/bin/env node
// Ask the models and store every answer as it came. Answers that exist are kept, so a run can be continued.
//   node talk/evals/run.mjs lending --models gpt,mistral --prompts L,R --runs 3
import fs from 'node:fs';
import path from 'node:path';
import { EVALS } from './prompts.mjs';
import { MODELS, ask, pool } from './models.mjs';

const [name, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
const E = EVALS[name]; if (!E) { console.error(`usage: run.mjs ${Object.keys(EVALS).join('|')} [--models a,b] [--prompts A,B] [--runs 3]`); process.exit(1); }
const models = opt('models', Object.keys(MODELS).join()).split(','), prompts = opt('prompts', Object.keys(E.prompts).join()).split(','), runs = Number(opt('runs', 3)), out = path.join(import.meta.dirname, '..', 'data', E.dir);
fs.mkdirSync(out, { recursive: true });
const jobs = models.flatMap((m) => prompts.flatMap((p) => Array.from({ length: runs }, (_, i) => ({ m, p, file: path.join(out, `${m}-${p}${i + 1}.txt`) })))).filter((j) => !fs.existsSync(j.file));
console.log(`${name}: ${jobs.length} answers to get`); let cost = 0, failed = 0;
await pool(jobs, Number(opt('side', 8)), async (j) => { try { const r = await ask(j.m, E.prompts[j.p]); fs.writeFileSync(j.file, `${r.text.trim()}\n`); cost += r.cost; } catch (e) { failed++; console.error(`${path.basename(j.file)}: ${e.message}`); } });
console.log(`done, ${failed} failed, $${cost.toFixed(2)}`); process.exitCode = failed ? 1 : 0;
