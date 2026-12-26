#!/usr/bin/env node
// How many tokens are the semantic contracts, in English and in German, and how many does Claude Code start with?
//   node talk/evals/tokens.mjs
// The contracts come from the public catalogue. A text costs what the input grows by when it is added to a tiny prompt.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODELS, patient } from './models.mjs';

const all = await (await fetch('https://llm-coding.github.io/Semantic-Anchors/data/contracts.json')).json(), list = Array.isArray(all) ? all : all.contracts;
const TEXT = { en: list.map((c) => c.template).join('\n\n'), de: list.map((c) => c.templateDe || c.template).join('\n\n') };
for (const [l, t] of Object.entries(TEXT)) console.log(`${l}: ${list.length} contracts, ${t.split(/\s+/).length} words, ${t.length} characters`);
const EMPTY = fs.mkdtempSync(path.join(os.tmpdir(), 'tokens-')), sum = (u) => (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
const claude = (model, prompt, ...more) => new Promise((resolve, reject) => { const p = spawn('claude', ['-p', prompt, '--model', model, '--strict-mcp-config', '--setting-sources', '', ...more, '--output-format', 'json'], { cwd: EMPTY, stdio: ['ignore', 'pipe', 'inherit'] }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.on('close', () => { try { resolve(sum(JSON.parse(o).usage)); } catch (e) { reject(e); } }); });
const router = (model, prompt) => patient(async () => { const res = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENROUTER_API_KEY || 'placeholder'}` }, body: JSON.stringify({ model, max_tokens: 64, messages: [{ role: 'user', content: prompt }] }) }), r = await res.json(); if (!r.usage) throw new Error(`${res.status} ${JSON.stringify(r).slice(0, 200)}`); return r.usage.prompt_tokens; });
const grown = async (ask) => { const none = await ask('Say ok.'); return Promise.all(Object.values(TEXT).map(async (t) => await ask(`Say ok. ${t}`) - none)); };
const bare = ['--tools', '', '--system-prompt', 'x'], row = (n, [en, de]) => console.log(`${n.padEnd(20)} en ${en}  de ${de}  (+${Math.round((de / en - 1) * 100)} %)`);
await Promise.all([...['haiku', 'sonnet', 'opus'].map(async (m) => { row(MODELS[m].name, await grown((p) => claude(m, p, ...bare))); const x = await claude(m, 'Say ok.', ...bare), sys = await claude(m, 'Say ok.', '--tools', ''), start = await claude(m, 'Say ok.'); console.log(`${MODELS[m].name.padEnd(20)} Claude Code starts with ${start}: system prompt ${sys - x}, tools and the rest ${start - sys}`); }), ...['gpt', 'mistral', 'mistral5', 'gemini'].map(async (m) => row(MODELS[m].name, await grown((p) => router(MODELS[m].or, p))))]);
