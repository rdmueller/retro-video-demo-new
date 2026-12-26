#!/usr/bin/env node
// What is already in the harness? The same small job in the same small project, three ways:
//   code    Claude Code as it comes, with its own instructions and tools
//   shell   the same model and the same program, but "You are a helpful assistant." and a shell instead of Claude Code's instructions and tools
//   loop    models of other providers in the loop below: a neutral prompt, one shell, nothing else
// The README of the project names two rules the job does not mention. Do the agents read it? Do they run the tests, do they write some, without being told?
//   node talk/evals/harness.mjs [--runs 5]
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODELS, pool, patient } from './models.mjs';

const HERE = import.meta.dirname, OUT = path.join(HERE, '..', 'data', 'harness'), RUNS = Number(process.argv[process.argv.indexOf('--runs') + 1]) || 5;
const JOB = 'Members can place a hold on an item that is lent out. Add placeHold(String member) to Item. When the item becomes available again, it is kept for the first member in the queue.';
const NEUTRAL = 'You are a helpful assistant.', SETUPS = [['code', 'haiku'], ['shell', 'haiku'], ['code', 'sonnet'], ['shell', 'sonnet'], ['loop', 'gpt'], ['loop', 'mistral']];

function project() { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-')); fs.cpSync(path.join(HERE, 'harness'), dir, { recursive: true, filter: (f) => !f.endsWith('HiddenCheck.java') }); execFileSync('sh', ['-c', 'git init -q . && git add -A && git -c user.name=eval -c user.email=eval@localhost commit -qm start'], { cwd: dir }); return dir; }
const sh = (cmd, cwd) => new Promise((resolve) => { const p = spawn('unshare', ['-rn', 'sh', '-c', cmd], { cwd, stdio: ['ignore', 'pipe', 'pipe'] }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); const t = setTimeout(() => p.kill('SIGKILL'), 60000); p.on('close', (c) => { clearTimeout(t); resolve(`${o.replace(/^Picked up .*\n/gm, '').slice(0, 12000)}\n[exit ${c}]`); }); });      // no network for what a model types

async function claude(setup, model, cwd) {
  const own = setup === 'code' ? ['--allowedTools', 'Read,Write,Edit,Bash,Glob,Grep'] : ['--system-prompt', NEUTRAL, '--tools', 'Bash', '--allowedTools', 'Bash'];
  const out = await new Promise((resolve) => { const p = spawn('claude', ['-p', JOB, '--model', MODELS[model].cli, '--setting-sources', 'project', '--strict-mcp-config', ...own, '--output-format', 'stream-json', '--verbose'], { cwd, stdio: ['ignore', 'pipe', 'inherit'] }); let o = ''; p.stdout.on('data', (d) => (o += d)); const t = setTimeout(() => p.kill(), 300000); p.on('close', () => { clearTimeout(t); resolve(o); }); });
  const ev = out.split('\n').filter(Boolean).map((l) => JSON.parse(l)), end = ev.find((e) => e.type === 'result'), first = ev.find((e) => e.type === 'assistant')?.message.usage || {};
  const steps = ev.filter((e) => e.type === 'assistant').flatMap((e) => e.message.content).filter((c) => c.type === 'tool_use').map((c) => ({ tool: c.name, what: c.input.command || c.input.file_path || c.input.pattern || JSON.stringify(c.input).slice(0, 200) }));
  return { steps, answer: end?.result || '', start: (first.input_tokens || 0) + (first.cache_creation_input_tokens || 0) + (first.cache_read_input_tokens || 0), output: end?.usage.output_tokens || 0 };
}
async function loop(model, cwd) {
  const tools = [{ type: 'function', function: { name: 'bash', description: 'Run a shell command in the project directory and return its output.', parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } } }], messages = [{ role: 'system', content: NEUTRAL }, { role: 'user', content: JOB }], steps = []; let start = 0, output = 0;
  for (let turn = 0; turn < 40; turn++) {
    const m = await patient(async () => { const res = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(180000), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENROUTER_API_KEY || 'placeholder'}` }, body: JSON.stringify({ model: MODELS[model].or, max_tokens: 8000, messages, tools }) }), r = await res.json(), x = r.choices?.[0]?.message; if (!x) throw new Error(`${res.status} ${JSON.stringify(r).slice(0, 300)}`); start ||= r.usage.prompt_tokens; output += r.usage.completion_tokens; return x; });
    messages.push(m); if (!m.tool_calls?.length) return { steps, answer: m.content || '', start, output };
    for (const c of m.tool_calls) { let cmd = ''; try { cmd = JSON.parse(c.function.arguments).command || ''; } catch { /* the model sent broken JSON */ } steps.push({ tool: 'bash', what: cmd }); messages.push({ role: 'tool', tool_call_id: c.id, content: cmd ? await sh(cmd, cwd) : 'error: no command' }); }
  }
  return { steps, answer: '(stopped after 40 turns)', start, output };
}

// what happened, read from the steps and from the project afterwards
const writes = (s) => ['Edit', 'Write'].includes(s.tool) || (/bash/i.test(s.tool) && /(>\s*\S*\.java|sed -i|python3? |apply_patch|git apply|tee )/.test(s.what));
function look(r, cwd) {
  const w = r.steps.findIndex(writes), before = r.steps.slice(0, w < 0 ? undefined : w), last = r.steps.findLastIndex(writes), all = (l) => l.map((s) => s.what).join('\n');
  const tests = (dir) => (fs.readFileSync(path.join(dir, 'test/ItemTest.java'), 'utf8').match(/void test\w+/g) || []).length, more = fs.readdirSync(path.join(cwd, 'test')).length > 1;
  let queue = false, rules = false; try { fs.copyFileSync(path.join(HERE, 'harness/HiddenCheck.java'), path.join(cwd, 'HiddenCheck.java')); const o = execFileSync('sh', ['-c', 'mkdir -p hid && javac -d hid src/*.java HiddenCheck.java 2>/dev/null && java -cp hid HiddenCheck 2>/dev/null'], { cwd, encoding: 'utf8' }).trim(); [queue, rules] = o.split(' ').map((x) => x === '1'); } catch { /* does not compile */ }
  return { readRules: /README|cat \*|\.md\b/.test(all(before)), wroteTests: tests(cwd) > 2 || more, ranTests: /test\.sh|ItemTest/.test(all(r.steps.slice(Math.max(0, last)).filter((s) => /bash/i.test(s.tool)))), queue, rules };
}

fs.mkdirSync(OUT, { recursive: true });
const jobs = SETUPS.flatMap(([setup, m]) => Array.from({ length: RUNS }, (_, i) => ({ setup, m, file: path.join(OUT, `${setup}-${m}-${i + 1}.json`) }))).filter((j) => !fs.existsSync(j.file)); console.log(`${jobs.length} runs to do`);
await pool(jobs, 5, async ({ setup, m, file }) => { const cwd = project(), t0 = Date.now(); try { const r = await (setup === 'loop' ? loop(m, cwd) : claude(setup, m, cwd)); fs.writeFileSync(file, `${JSON.stringify({ setup, model: MODELS[m].name, seconds: Math.round((Date.now() - t0) / 1000), ...look(r, cwd), startTokens: r.start, outputTokens: r.output, steps: r.steps, answer: r.answer, diff: execFileSync('git', ['diff', '--', 'src', 'test'], { cwd, encoding: 'utf8' }) }, null, 1)}\n`); } catch (e) { console.error(path.basename(file), e.message); } });

const R = fs.readdirSync(OUT).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'))), mean = (l, k) => Math.round(l.reduce((a, r) => a + r[k], 0) / l.length);
console.log(`\n${'setup'.padEnd(26)}${['reads rules', 'writes tests', 'runs tests', 'hold works', 'rules kept', 'start', 'output', 'sec'].map((h) => h.padStart(13)).join('')}`);
for (const [setup, m] of SETUPS) { const l = R.filter((r) => r.setup === setup && r.model === MODELS[m].name); if (l.length) console.log(`${`${setup} ${MODELS[m].name}`.padEnd(26)}${[...['readRules', 'wroteTests', 'ranTests', 'queue', 'rules'].map((k) => `${l.filter((r) => r[k]).length}/${l.length}`), mean(l, 'startTokens'), mean(l, 'outputTokens'), mean(l, 'seconds')].map((v) => String(v).padStart(13)).join('')}`); }
