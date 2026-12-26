#!/usr/bin/env node
// Do contracts lead to better results, or only to results that follow the contract? Nothing here asks for the form a contract demands.
//   node talk/evals/outcomes.mjs review     [--runs 5] [--side 6]    a review of code with planted defects, then: which of them were found
//   node talk/evals/outcomes.mjs discovery  [--runs 5] [--conditions A,N,C]   a talk with a client who knows twenty facts, then: which of them reached the requirements
//   node talk/evals/outcomes.mjs spec                                three models of three vendors build each stored specification of contracts.mjs, then: do the programs behave alike
//   node talk/evals/outcomes.mjs content                             which points that matter in running the club do the answers of contracts.mjs settle, with and without the limit of lines
//   node talk/evals/outcomes.mjs pairs      [--judges sonnet,gpt]    stored answers of contracts.mjs side by side, both orders, without saying which one had a contract; --free takes the answers without a limit; --new compares the old wording of a contract (C) with the new one (W)
//   node talk/evals/outcomes.mjs score                               count everything, stored in data/outcomes/scores.json
// Conditions as in contracts.mjs: A without anything, N with the names of the anchors only, C with the contract, W with its new wording. Answers that exist are kept.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { ask, pool } from './models.mjs';
import { TASKS, NAMES, REWORDED, reword } from './contracts-tasks.mjs';
import { REVIEW, DEFECTS, OPENING, ROUNDS, FACTS, client, consult, handover, BUILD, CONTENT, free, COMPARE } from './outcomes-tasks.mjs';

const [cmd, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
const DATA = path.join(import.meta.dirname, '..', 'data'), OUT = path.join(DATA, 'outcomes'), OLD = path.join(DATA, 'contracts'), RUNS = Number(opt('runs', 5)), SIDE = Number(opt('side', 6)), models = opt('models', 'haiku,sonnet,mistral').split(',');
const at = (...f) => path.join(OUT, ...f), has = (f) => fs.existsSync(f), text = (f) => fs.readFileSync(f, 'utf8'), json = (f) => JSON.parse(text(f)), put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' ? `${x.trim()}\n` : `${JSON.stringify(x, null, 1)}\n`); };
const clean = (t) => t.replace(/^.*https:\/\/claude\.ai\/code\/session_\w+.*\n?/gm, '').replace(/^Co-Authored-By: Claude.*\n?/gm, '').trim();
const CONTRACTS = has(at('contracts.json')) ? json(at('contracts.json')) : Object.fromEntries(json(process.env.CONTRACTS).filter((c) => ['quality-review', 'requirements-discovery'].includes(c.id)).map((c) => [c.id, `## ${c.title}\n\n${c.template}`]));
if (!has(at('contracts.json'))) put(at('contracts.json'), CONTRACTS);
const HEAD = 'Conventions of our team (from AGENTS.md):\n\n', N = { 'quality-review': 'Fagan Inspection, OWASP Top 10, ATAM', 'requirements-discovery': NAMES['requirements-discovery'] };
const under = (id, p, task) => (p === 'A' ? task : `${HEAD}${p === 'C' ? CONTRACTS[id] : p === 'W' ? reword(id, CONTRACTS[id]) : `We work with: ${N[id]}.`}\n\n---\n\n${task}`);
let cost = 0, calls = 0, failed = 0;
const get = async (what, m, prompt, most) => { const t0 = Date.now(), r = await ask(m, prompt, most); cost += r.cost; calls++; fs.appendFileSync(at('calls.jsonl'), `${JSON.stringify({ what, s: Math.round((Date.now() - t0) / 1000), cost: r.cost })}\n`); return clean(r.text); };
const list = async (what, m, prompt, ok) => { for (let i = 0; ; i++) { const t = await get(what, m, prompt); try { const v = JSON.parse(t.slice(t.search(/[[{]/), Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')) + 1)); if (!ok(v)) throw new Error('incomplete'); return v; } catch (e) { if (i > 1) throw new Error(`${what}: ${e.message}: ${t.slice(0, 120)}`); } } };
const work = (jobs, f) => pool(jobs, SIDE, async (j) => { try { await f(j); } catch (e) { failed++; console.error(JSON.stringify(j).slice(0, 100), e.message.slice(0, 200)); } });
const cells = (ps) => Array.from({ length: RUNS }, (_, i) => i + 1).flatMap((r) => ps.flatMap((p) => models.map((m) => ({ m, p, r, id: `${m}-${p}${r}` }))));
const flat = (s) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
// a judge has to quote the words that decide; the scoring drops a yes whose quote is not in the text
const checklist = (items) => Object.entries(items).map(([k, v]) => `- ${k}: ${v}`).join('\n');
const each = (items) => (v) => Object.keys(items).every((k) => v[k] && typeof v[k].yes === 'boolean');

if (cmd === 'review') {
  await work(cells(['A', 'N', 'C']), async ({ m, p, id }) => {
    const f = at('review', `${id}.txt`), g = at('review', `${id}.json`); if (!has(f)) put(f, await get(`review/${id}`, m, under('quality-review', p, REVIEW)));
    if (!has(g)) { const t = text(f); put(g, await list(`judge review/${id}`, 'sonnet', `Here is a list of defects in a program and a review of that program. Which of the defects does the review name? A defect counts when a reader of the review would know what to repair, whatever words it uses.\n\n<defects>\n${checklist(DEFECTS)}\n</defects>\n\n<review>\n${t}\n</review>\n\nReply with JSON only, one entry for each defect: {"limitSetAside": {"yes": true or false, "quote": "the words of the review that name it, copied exactly, at most 12 words, or empty"}, ...}`, each(DEFECTS))); }
  });
}

if (cmd === 'discovery') {
  await work(cells(opt('conditions', 'A,N,C').split(',')), async ({ m, p, id }) => {
    const f = at('discovery', `${id}.json`), g = at('discovery', `${id}-verdict.json`), D = has(f) ? json(f) : { talk: [['Client', OPENING]] }, sofar = () => D.talk.map(([w, t]) => `${w}: ${t}`).join('\n\n');
    while (D.talk.length < 1 + 2 * ROUNDS) { D.talk.push(['Consultant', await get(`discovery/${id}`, m, under('requirements-discovery', p, consult(sofar(), D.talk.length / 2 + 0.5)))]); D.talk.push(['Client', await get(`client/${id}`, 'haiku', client(sofar()))]); put(f, D); }
    if (!D.requirements) { D.requirements = await get(`handover/${id}`, m, under('requirements-discovery', p, handover(sofar()))); put(f, D); }
    if (!has(g)) { const V = await list(`judge discovery/${id}`, 'sonnet', `Here is a list of facts about a client and a requirements document. Which of the facts would somebody know who reads only the document? The core of the fact is enough, exact numbers are not needed.\n\n<facts>\n${checklist(FACTS)}\n</facts>\n\n<document>\n${D.requirements}\n</document>\n\nReply with JSON only, one entry for each fact: {"why": {"yes": true or false, "quote": "the words of the document that say it, copied exactly, at most 12 words, or empty"}, ...}`, each(FACTS));
      const I = await list(`invented discovery/${id}`, 'sonnet', `Here is a talk between a consultant and a client, and the requirements the consultant wrote afterwards. Which statements does the document present as settled although the client never said them, agreed to them or left them to the consultant? Do not list what the document itself marks as an assumption, a proposal or an open question, and do not list a mere technical consequence of what the client said.\n\n<talk>\n${sofar()}\n</talk>\n\n<document>\n${D.requirements}\n</document>\n\nReply with a JSON array only, at most 20 strings, each one copied exactly from the document, at most 15 words. An empty array if there is none.`, Array.isArray); put(g, { facts: V, invented: I }); }
  });
}

const specs = () => fs.readdirSync(path.join(OLD, 'specification')).filter((f) => /^\w+-[ACN]\d\.txt$/.test(f)).map((f) => f.slice(0, -4)).filter((id) => id !== 'mistral-C4');      // mistral-C4 is cut off
const DEVELOPERS = ['haiku', 'mistral5', 'deepseek'];      // three vendors, so that a gap in the specification is not filled by the same habit three times
const code = (t) => (/```(?:js|javascript|mjs)?\s*\n([\s\S]*?)```/.exec(t)?.[1] ?? t);
if (cmd === 'spec') {
  await work(specs().flatMap((s) => DEVELOPERS.map((d) => ({ s, d }))), async ({ s, d }) => {
    const f = at('spec', `${s}-${d}.mjs`), g = at('spec', `${s}-${d}.json`); if (!has(f)) put(f, code(await get(`spec/${s}-${d}`, d, BUILD(text(path.join(OLD, 'specification', `${s}.txt`))), 40000)));      // some models think for longer than they write
    // a program written by a model runs without network, without files and for ten seconds at most
    put(g, await new Promise((resolve) => { execFile('unshare', ['-rn', process.execPath, '--permission', `--allow-fs-read=${DATA}`, `--allow-fs-read=${import.meta.dirname}`, path.join(import.meta.dirname, 'outcomes-probe.mjs'), f], { timeout: 10000 }, (e, out, err) => { try { resolve(JSON.parse(out)); } catch { resolve({ broken: String(err || e).split('\n').filter((l) => /Error/.test(l)).join(' ').slice(0, 200) }); } }); }));
  });
}

if (cmd === 'content') {
  const P = json(path.join(OLD, 'prompts.json')), cut = ['architecture-documentation/mistral-C2'], jobs = Object.keys(CONTENT).flatMap((c) => [...fs.readdirSync(path.join(OLD, c)).filter((f) => /-[ACW]\d\.txt$/.test(f) && !cut.includes(`${c}/${f.slice(0, -4)}`)).map((f) => ({ c, how: 'limit', id: f.slice(0, -4) })), ...cells(['A', 'C']).filter(({ r }) => r <= 3).map(({ m, p, id }) => ({ c, how: 'free', id, m, p }))]);
  await work(jobs, async ({ c, how, id, m, p }) => {
    const f = how === 'limit' ? path.join(OLD, c, `${id}.txt`) : at('content', c, `${id}.txt`), g = at('content', c, `${id}-${how}.json`); if (!has(f)) put(f, await get(`content/${c}/${id}`, m, free(P[c][p]), 40000));
    if (!has(g)) put(g, await list(`judge content/${c}/${id}-${how}`, 'sonnet', `Here is a list of points and a text. Which of the points does the text really settle? A point counts when a developer could act on what the text says. Naming a keyword is not enough.\n\n<points>\n${checklist(CONTENT[c])}\n</points>\n\n<text>\n${text(f)}\n</text>\n\nReply with JSON only, one entry for each point: {"${Object.keys(CONTENT[c])[0]}": {"yes": true or false, "quote": "the words of the text that settle it, copied exactly from one line, at most 12 words, or empty"}, ...}`, each(CONTENT[c])));
  });
}

if (cmd === 'pairs') {
  // with --free the answers without a limit of lines, written by the command content
  const FREE = rest.includes('--free'), NEW = rest.includes('--new'), [P1, P2] = NEW ? ['C', 'W'] : ['A', 'C'], from = (c) => (FREE ? at('content', c) : path.join(OLD, c)), to = NEW ? 'pairs-new' : FREE ? 'pairs-free' : 'pairs', J = opt('judges', 'sonnet,gpt').split(','), many = Number(opt('pairs', 2)), P = json(path.join(OLD, 'prompts.json')), cut = ['architecture-documentation/mistral-C2.txt', 'specification/mistral-C4.txt'], jobs = [];
  for (const c of Object.keys(NEW ? REWORDED : FREE ? CONTENT : TASKS)) for (const m of models) {
    const have = (p) => fs.readdirSync(from(c)).filter((f) => f.startsWith(`${m}-${p}`) && f.endsWith('.txt') && (FREE || !cut.includes(`${c}/${f}`)));
    have(P1).slice(0, many).forEach((a, i) => { const b = have(P2)[i]; if (b) for (const j of J) for (const first of [P1, P2]) jobs.push({ c, m, i: i + 1, a, b, j, first }); });
  }
  await work(jobs, async ({ c, m, i, a, b, j, first }) => {
    const f = at(to, c, `${m}${i}-${j}-${first}.json`); if (has(f)) return;
    const [x, y] = [a, b].map((n) => text(path.join(from(c), n)).trim()), task = (FREE ? free : String)(P[c].A).replace(/^Task: /, ''), v = await list(`${to}/${c}/${m}${i}-${j}-${first}`, j, COMPARE(task, ...(first === P1 ? [x, y] : [y, x])), (w) => [0, 1, 2].includes(w.better));
    put(f, { better: v.better === 0 ? 'same' : (v.better === 1) === (first === P1) ? P1 : P2, why: v.why, ...(NEW ? { old: a, new: b } : { without: a, with: b }) });
  });
}

if (cmd === 'score') await import('./outcomes-score.mjs');
else if (['review', 'discovery', 'spec', 'content', 'pairs'].includes(cmd)) { console.log(`${cmd}: ${calls} calls, ${failed} failed, $${cost.toFixed(2)}`); process.exitCode = failed ? 1 : 0; }
else { console.log('review, discovery, spec, content, pairs or score'); process.exitCode = 1; }
