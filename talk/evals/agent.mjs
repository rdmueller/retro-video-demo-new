#!/usr/bin/env node
// The contract "Implement Next" asks for steps, not for a text: a branch, the test before the code, commits. One answer without tools cannot show that.
// So Claude Code does a small job in a small project (harness/), with the contract in CLAUDE.md: A no contract, C the old wording, W the new one.
//   node talk/evals/agent.mjs run [--runs 5] [--side 6]
//   node talk/evals/agent.mjs score
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODELS, pool } from './models.mjs';
import { reword } from './contracts-tasks.mjs';

const [cmd, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : Number(rest[i + 1]); };
const HERE = import.meta.dirname, DATA = path.join(HERE, '..', 'data'), OUT = path.join(DATA, 'agent'), C = JSON.parse(fs.readFileSync(path.join(DATA, 'contracts', 'prompts.json'), 'utf8'))['implement-next'].C.split('\n\n---\n\n')[0];
const RULES = { A: null, C, W: reword('implement-next', C) }, WHO = { GIT_AUTHOR_NAME: 'eval', GIT_AUTHOR_EMAIL: 'eval@localhost', GIT_COMMITTER_NAME: 'eval', GIT_COMMITTER_EMAIL: 'eval@localhost' };
const JOB = 'Implement issue #17, use case UC-4 "place a hold": Members can place a hold on an item that is lent out. Add placeHold(String member) to Item. When the item becomes available again, it is kept for the first member in the queue.\n\nGitHub cannot be reached from here. Work in this repository only.';
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env: { ...process.env, ...WHO } });
const BIN = fs.mkdtempSync(path.join(os.tmpdir(), 'bin-')); fs.writeFileSync(path.join(BIN, 'gh'), '#!/bin/sh\necho "gh: no connection" >&2\nexit 1\n', { mode: 0o755 });      // so that no agent talks to the real GitHub
const clean = (t) => t.replace(/^.*https:\/\/claude\.ai\/code\/session_\w+.*\n?/gm, '');

function project(p) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-')); fs.cpSync(path.join(HERE, 'harness'), cwd, { recursive: true, filter: (f) => !f.endsWith('HiddenCheck.java') });
  if (RULES[p]) fs.writeFileSync(path.join(cwd, 'CLAUDE.md'), `${RULES[p]}\n`); fs.writeFileSync(path.join(cwd, '.gitignore'), 'out/\n');
  git(cwd, 'init', '-q', '-b', 'main'); git(cwd, 'add', '-A'); git(cwd, '-c', 'commit.gpgsign=false', 'commit', '-qm', 'start'); return cwd;
}
async function claude(model, cwd) {
  const out = await new Promise((done) => { const p = spawn('claude', ['-p', JOB, '--model', MODELS[model].cli, '--setting-sources', 'project', '--strict-mcp-config', '--allowedTools', 'Read,Write,Edit,Bash,Glob,Grep', '--output-format', 'stream-json', '--verbose'], { cwd, env: { ...process.env, ...WHO, PATH: `${BIN}:${process.env.PATH}` }, stdio: ['ignore', 'pipe', 'inherit'] }); let o = ''; p.stdout.on('data', (d) => (o += d)); const t = setTimeout(() => p.kill(), 600000); p.on('close', () => { clearTimeout(t); done(o); }); });
  const ev = out.split('\n').filter(Boolean).map((l) => JSON.parse(l)), parts = (type) => ev.filter((e) => e.type === type).flatMap((e) => (Array.isArray(e.message.content) ? e.message.content : [])), said = Object.fromEntries(parts('user').filter((c) => c.type === 'tool_result').map((c) => [c.tool_use_id, typeof c.content === 'string' ? c.content : (c.content || []).map((x) => x.text || '').join('\n')])), end = ev.find((e) => e.type === 'result');
  if (!end || end.is_error) throw new Error(end?.result || 'no result');
  return { steps: parts('assistant').filter((c) => c.type === 'tool_use').map((c) => ({ tool: c.name, what: clean(c.input.command || c.input.file_path || c.input.pattern || JSON.stringify(c.input).slice(0, 200)).replaceAll(cwd, '.').slice(0, 1500), out: c.name === 'Bash' ? (said[c.id] || '').replaceAll(cwd, '.').slice(-600) : '' })), answer: clean(end.result), cost: end.total_cost_usd || 0 };
}

if (cmd === 'run') {
  fs.mkdirSync(OUT, { recursive: true }); const jobs = Array.from({ length: opt('runs', 5) }, (_, i) => i + 1).flatMap((r) => ['A', 'C', 'W'].flatMap((p) => ['haiku', 'sonnet'].map((m) => ({ m, p, file: path.join(OUT, `${m}-${p}${r}.json`) })))).filter((j) => !fs.existsSync(j.file)); console.log(`${jobs.length} runs to do`);
  await pool(jobs, opt('side', 6), async ({ m, p, file }) => {
    const cwd = project(p), t0 = Date.now(); try {
      const r = await claude(m, cwd), branches = git(cwd, 'branch', '--format=%(refname:short)').trim().split('\n'), log = clean(git(cwd, 'log', '--reverse', '--all', '--name-only', '--format=%n## %B')).trim();
      let queue = false, rules = false; try { fs.copyFileSync(path.join(HERE, 'harness/HiddenCheck.java'), path.join(cwd, 'HiddenCheck.java')); [queue, rules] = execFileSync('sh', ['-c', 'mkdir -p hid && javac -d hid src/*.java HiddenCheck.java 2>/dev/null && java -cp hid HiddenCheck 2>/dev/null'], { cwd, encoding: 'utf8' }).trim().split(' ').map((x) => x === '1'); } catch { /* does not compile */ }
      fs.writeFileSync(file, `${JSON.stringify({ model: MODELS[m].name, seconds: Math.round((Date.now() - t0) / 1000), cost: r.cost, queue, rules, branches, log, steps: r.steps, answer: r.answer }, null, 1)}\n`);
    } catch (e) { console.error(path.basename(file), e.message.slice(0, 200)); } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
  });
}

// what happened, read from the steps
const touches = (dir) => (s) => (['Edit', 'Write'].includes(s.tool) ? s.what.includes(`${dir}/`) : s.tool === 'Bash' && new RegExp(`(>|tee|sed -i|perl -\\w*i|python3?|git apply|patch)[\\s\\S]*${dir}/\\w+\\.java`).test(s.what));
export function look(r) {
  const T = r.steps.findIndex(touches('test')), S = r.steps.findIndex(touches('src')), red = (s) => s.tool === 'Bash' && /test\.sh|javac/.test(s.what) && /FAILED|[1-9]\d* failed|error:/.test(s.out);
  return { testFirst: T >= 0 && (S < 0 || T < S), redFirst: T >= 0 && T < S && r.steps.slice(T, S).some(red), branch: r.branches.length > 1, commits: /^## (feat|test|fix|refactor|docs|chore)(\([^)]+\))?!?: /m.test(r.log), ticket: /#17/.test(r.log), works: r.queue, rulesKept: r.rules };
}
if (cmd === 'score') {
  const R = fs.readdirSync(OUT).filter((f) => /^\w+-[ACW]\d+\.json$/.test(f)).map((f) => ({ m: f.split('-')[0], p: f.split('-')[1][0], ...look(JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'))) })), ks = ['testFirst', 'redFirst', 'branch', 'commits', 'ticket', 'works', 'rulesKept'], S = {};
  for (const p of ['A', 'C', 'W']) { const l = R.filter((x) => x.p === p); S[p] = { runs: l.length, ...Object.fromEntries(ks.map((k) => [k, l.filter((x) => x[k]).length])), perModel: Object.fromEntries(['haiku', 'sonnet'].map((m) => [m, Object.fromEntries(ks.map((k) => [k, l.filter((x) => x.m === m && x[k]).length]))])) }; console.log(p, `(${l.length})`, ks.map((k) => `${k} ${S[p][k]} (${['haiku', 'sonnet'].map((m) => S[p].perModel[m][k]).join('/')})`).join('  ')); }
  fs.writeFileSync(path.join(OUT, 'scores.json'), `${JSON.stringify(S, null, 1)}\n`);
}
