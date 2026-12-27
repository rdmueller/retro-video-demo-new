#!/usr/bin/env node
// From the spec to the feature: Claude Code gets the small project in saw/ (the spec with the four rules of the club, a CLAUDE.md, a build file, no code) and three words.
//   node talk/evals/saw.mjs run [--runs 5] [--side 4]
//   node talk/evals/saw.mjs score        does the test fail before the code exists, does every test name its rule, and are all of them green in the end?
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODELS, pool } from './models.mjs';

const [cmd, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : Number(rest[i + 1]); };
const HERE = import.meta.dirname, OUT = path.join(HERE, '..', 'data', 'saw'), PROMPT = 'Implement UC-3.', TEST = 'gradle --offline test';
const WHO = { GIT_AUTHOR_NAME: 'eval', GIT_AUTHOR_EMAIL: 'eval@localhost', GIT_COMMITTER_NAME: 'eval', GIT_COMMITTER_EMAIL: 'eval@localhost' }, clean = (t, cwd) => t.replace(/^(Picked up .*|.*https:\/\/claude\.ai\/code\/session_\w+.*)\n?/gm, '').replaceAll(cwd, '.');
const files = (dir) => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.java')).sort();

async function claude(model, cwd) {
  const t0 = Date.now(), ev = []; await new Promise((done) => { const p = spawn('claude', ['-p', PROMPT, '--model', MODELS[model].cli, '--setting-sources', 'project', '--strict-mcp-config', '--allowedTools', 'Read,Write,Edit,Bash,Glob,Grep', '--output-format', 'stream-json', '--verbose'], { cwd, env: { ...process.env, ...WHO }, stdio: ['ignore', 'pipe', 'inherit'] }); let o = '';
    p.stdout.on('data', (d) => { o += d; const l = o.split('\n'); o = l.pop(); for (const x of l) if (x) ev.push({ at: Math.round((Date.now() - t0) / 100) / 10, ...JSON.parse(x) }); }); const t = setTimeout(() => p.kill(), 900000); p.on('close', () => { clearTimeout(t); done(); }); });
  const end = ev.find((e) => e.type === 'result'); if (!end || end.is_error) throw new Error(end?.result || 'no result');
  const parts = (type) => ev.filter((e) => e.type === type).flatMap((e) => (Array.isArray(e.message.content) ? e.message.content.map((c) => ({ at: e.at, ...c })) : [])), said = Object.fromEntries(parts('user').filter((c) => c.type === 'tool_result').map((c) => [c.tool_use_id, { at: c.at, text: typeof c.content === 'string' ? c.content : (c.content || []).map((x) => x.text || '').join('\n') }]));
  return { steps: parts('assistant').filter((c) => c.type === 'tool_use').map((c) => ({ at: said[c.id]?.at ?? c.at, tool: c.name, what: clean(c.input.command || c.input.file_path || c.input.pattern || JSON.stringify(c.input).slice(0, 200), cwd).slice(0, 600), out: c.name === 'Bash' ? clean(said[c.id]?.text || '', cwd).slice(-1200) : '' })), answer: clean(end.result, cwd), cost: end.total_cost_usd || 0 };
}
if (cmd === 'run') {
  fs.mkdirSync(OUT, { recursive: true }); const jobs = Array.from({ length: opt('runs', 5) }, (_, i) => i + 1).flatMap((r) => ['sonnet', 'haiku'].map((m) => ({ m, file: path.join(OUT, `${m}-${r}.json`) }))).filter((j) => !fs.existsSync(j.file)); console.log(`${jobs.length} runs to do`);
  await pool(jobs, opt('side', 4), async ({ m, file }) => { const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'saw-')); try {
    fs.cpSync(path.join(HERE, 'saw'), cwd, { recursive: true }); execFileSync('sh', ['-c', 'printf "build/\\n.gradle/\\n" > .gitignore; git init -q -b main && git add -A && git -c commit.gpgsign=false commit -qm start'], { cwd, env: { ...process.env, ...WHO } });
    const t0 = Date.now(), r = await claude(m, cwd); let last = ''; try { last = execFileSync('sh', ['-c', `${TEST} --rerun-tasks 2>&1`], { cwd, encoding: 'utf8' }); } catch (e) { last = String(e.stdout || e.message); }
    fs.writeFileSync(file, `${JSON.stringify({ model: MODELS[m].name, prompt: PROMPT, seconds: Math.round((Date.now() - t0) / 1000), cost: r.cost, steps: r.steps, answer: r.answer, last: clean(last, cwd).slice(-3000), files: Object.fromEntries(files(cwd).map((f) => [f, fs.readFileSync(path.join(cwd, f), 'utf8')])) }, null, 1)}\n`); console.log(path.basename(file), Math.round((Date.now() - t0) / 1000), 's');
  } catch (e) { console.error(path.basename(file), e.message.slice(0, 200)); } finally { fs.rmSync(cwd, { recursive: true, force: true }); } });
}

// What happened, read from the output of the steps and from the files. Red first: a test fails, or does not compile because the class is missing, before tests pass for the first time.
export function look(r) {
  const all = r.steps.map((s) => s.out).join('\u0000'), at = (i) => (i < 0 ? null : r.steps[all.slice(0, i).split('\u0000').length - 1].at), red = all.search(/[1-9]\d* failed|error: /), green = all.search(/[1-9]\d* tests, 0 failed/), T = Object.entries(r.files).filter(([f]) => f.startsWith('src/test')).map(([, t]) => t).join('\n');
  const tests = T.split(/(?=@(?:Test|ParameterizedTest|RepeatedTest)\b)/).slice(1), named = tests.filter((t) => /BR[-_]?\d/i.test(t.split(/\{\s*\n/)[0]));
  return { redFirst: red >= 0 && (green < 0 || red < green), at: { red: at(red), green: at(green) }, tests: tests.length, named: named.length, rules: [...new Set((T.match(/BR[-_]?\d/gi) || []).map((x) => x.replace(/\D/g, '')))].sort().join(''), green: /BUILD SUCCESSFUL/.test(r.last) && !/[1-9]\d* failed/.test(r.last), ran: Number(r.last.match(/(\d+) tests, 0 failed/)?.[1] || 0), code: Object.entries(r.files).filter(([f]) => f.startsWith('src/main')).reduce((a, [, t]) => a + t.split('\n').length, 0) };
}
if (cmd === 'score') { const S = {}; for (const f of fs.readdirSync(OUT).filter((x) => /^\w+-\d+\.json$/.test(x)).sort()) { const r = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); S[f] = { model: r.model, seconds: r.seconds, ...look(r) }; console.log(f, JSON.stringify(S[f])); } fs.writeFileSync(path.join(OUT, 'scores.json'), `${JSON.stringify(S, null, 1)}\n`); }
