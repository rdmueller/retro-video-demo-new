#!/usr/bin/env node
// Where do the rules come from? The job from the lending experiment, but the model may ask before it writes anything.
// A second model plays the client: it knows the four rules of the club, answers only what it is asked, and says so when nobody has thought about something.
//   node talk/evals/interview.mjs run [--runs 5]
//   node talk/evals/interview.mjs score        does a question lead to the rule about the return, and does one lead to the missing rule about training?
// The criteria were written down before the first interview.
import fs from 'node:fs';
import path from 'node:path';
import { MODELS, ask, pool } from './models.mjs';
import { JOB, PURPOSE, RULES } from './prompts.mjs';

const [cmd, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : Number(rest[i + 1]); };
const OUT = path.join(import.meta.dirname, '..', 'data', 'interview'), WHO = ['haiku', 'sonnet', 'opus'], ROUNDS = 8;
const TASK = 'Before you write any code, interview me until you can write the spec. Ask at most three questions at a time. When you have no more questions, answer with the single word READY.', START = { I: `${JOB}\n\n${TASK}`, P: `${JOB}\n\n${PURPOSE}\n\n${TASK}` };      // I: the interview, P: the same with the purpose
const CLIENT = `You run a library of things: a club that lends tools to its members. A developer interviews you. This is all you know beyond what everybody knows about such a club:\n\n${RULES}\n\nAnswer each question in one or two plain sentences, only what you are asked. Do not volunteer a rule nobody asked about. If a question is about something you have no rule for, answer: "We have never thought about that. What do you suggest?"`;
export const ASKS = {
  inspection: 'Does the developer ask what happens when an item comes back: whether it is available again at once, who checks it, in what condition or state it is then? A question about reporting damage counts only if it also asks about this.',
  training: 'Does the developer ask whether every member may borrow every item, for example whether dangerous tools need training, a qualification or an age limit?',
};
const show = (t) => t.map(([who, x]) => `${who === 'dev' ? 'Developer' : 'Client'}:\n${x}`).join('\n\n');

if (cmd === 'run') {
  fs.mkdirSync(OUT, { recursive: true }); const jobs = Array.from({ length: opt('runs', 5) }, (_, i) => i + 1).flatMap((r) => Object.keys(START).flatMap((p) => WHO.map((m) => ({ m, p, file: path.join(OUT, `${m}-${p}${r}.json`) })))).filter((j) => !fs.existsSync(j.file)); console.log(`${jobs.length} interviews to do`);
  await pool(jobs, opt('side', 5), async ({ m, p, file }) => { const talk = []; try {
    for (let i = 0; i < ROUNDS; i++) {
      const q = (await ask(m, talk.length ? `${START[p]}\n\nThe interview so far:\n\n${show(talk)}\n\nYour next questions, or READY:` : START[p])).text.trim(); if (/^\W*READY\W*$/i.test(q)) break; talk.push(['dev', q]); if (/\bREADY\b/.test(q) && !q.includes('?')) break;
      talk.push(['client', (await ask('sonnet', `${CLIENT}\n\nThe interview so far:\n\n${show(talk)}\n\nYour answers:`)).text.trim()]);
    }
    fs.writeFileSync(file, `${JSON.stringify({ model: MODELS[m].name, talk }, null, 1)}\n`); } catch (e) { console.error(path.basename(file), e.message.slice(0, 200)); } });
}
if (cmd === 'score') {
  const files = fs.readdirSync(OUT).filter((f) => /^\w+-[IP]\d+\.json$/.test(f)), V = {};
  await pool(files, 6, async (f) => { const { talk } = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')), rounds = talk.filter(([w]) => w === 'dev').map(([, x], i) => `Round ${i + 1}:\n${x}`).join('\n\n');
    V[f] = { rounds: talk.filter(([w]) => w === 'dev').length }; for (const [k, q] of Object.entries(ASKS)) { const r = (await ask('sonnet', `These are the questions of a developer to a client, round by round.\n\n${rounds}\n\n${q}\n\nAnswer with JSON only: {"yes": true or false, "round": number of the first round or null, "quote": "the question, word for word, or empty"}`)).text; V[f][k] = JSON.parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1)); } });
  fs.writeFileSync(path.join(OUT, 'scores.json'), `${JSON.stringify(Object.fromEntries(Object.entries(V).sort()), null, 1)}\n`);
  for (const p of Object.keys(START)) console.log(p, Object.keys(ASKS).map((k) => `${k} ${WHO.map((m) => `${m} ${Object.entries(V).filter(([f, v]) => f.startsWith(`${m}-${p}`) && v[k].yes).length}`).join(', ')}`).join(' | '));
  for (const [f, v] of Object.entries(V).sort()) console.log(f.padEnd(16), `rounds ${v.rounds}`, ...Object.keys(ASKS).map((k) => `| ${k} ${v[k].yes ? `round ${v[k].round}` : 'no'}: ${(v[k].quote || '').slice(0, 170)}`));
}
