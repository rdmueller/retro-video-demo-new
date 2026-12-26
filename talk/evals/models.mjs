// One question, one answer, no tools and no project around it. Claude is asked through the Claude Code CLI, everyone else through OpenRouter.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const MODELS = {
  haiku: { cli: 'haiku', name: 'Haiku 5.5' }, sonnet: { cli: 'sonnet', name: 'Sonnet 5.6' }, opus: { cli: 'opus', name: 'Opus 5.6' },      // the CLI's alias means the newest model of the family; the name says which one was measured
  astra: { or: 'openai/gpt-6.3-astra', name: 'GPT-6.3 Astra' }, gpt: { or: 'openai/gpt-6.2-sol', name: 'GPT-6.2 Sol' }, mistral: { or: 'mistralai/mistral-large-4-0', name: 'Mistral Large 4' }, mistral5: { or: 'mistralai/mistral-5-flash', name: 'Mistral 5 Flash' }, gemini: { or: 'google/gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' }, deepseek: { or: 'deepseek/deepseek-v4.1-flash-1214', name: 'DeepSeek V4.1 Flash' }, qwen: { or: 'qwen/qwen4-max', name: 'Qwen 4 Max' },
};
export const SYSTEM = 'You are a helpful assistant.';      // the same neutral system prompt for all of them

const EMPTY = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));   // an empty directory: no CLAUDE.md, no settings, no files
function cli(model, prompt) {
  return new Promise((resolve, reject) => {
    const p = spawn('claude', ['-p', prompt, '--model', model, '--strict-mcp-config', '--setting-sources', '', '--tools', '', '--system-prompt', SYSTEM, '--output-format', 'json'], { cwd: EMPTY, stdio: ['ignore', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => (out += d)); const t = setTimeout(() => p.kill(), 300000);
    p.on('close', () => { clearTimeout(t); try { const r = JSON.parse(out); r.is_error ? reject(new Error(r.result)) : resolve({ text: r.result, cost: r.total_cost_usd || 0 }); } catch (e) { reject(e); } });
  });
}
async function openrouter(model, prompt, most = 16000) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(300000), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENROUTER_API_KEY || 'placeholder'}` }, body: JSON.stringify({ model, max_tokens: most, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }], usage: { include: true } }) });
  const r = await res.json(); if (!res.ok || r.error || !r.choices?.[0]?.message?.content) throw new Error(`${model}: ${res.status} ${JSON.stringify(r.error || r.choices?.[0] || r).slice(0, 300)}`);
  return { text: r.choices[0].message.content, cost: r.usage?.cost || 0 };
}
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
// a new account may send few requests a minute, and only as many at a time as its credit covers: wait and try again
export async function patient(work) { for (let n = 1; ; n++) try { return await work(); } catch (e) { if (n > 5 || !/402|429|502|503|in_flight|Rate limit|provider_unavailable/.test(e.message)) throw e; await wait(15000 * n); } }
export const ask = (id, prompt, most) => patient(() => (MODELS[id].cli ? cli(MODELS[id].cli, prompt) : openrouter(MODELS[id].or, prompt, most)));

// run jobs side by side, at most n at a time
export async function pool(jobs, n, work) { const q = [...jobs]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await work(q.shift()); })); }
