// Packs the whole talk into one HTML file that runs without a network. Runs in the browser (take-home page) and in Node (tools/bundle.mjs).
// Every module becomes a data: URL in an import map; fonts and narration are inlined as Base64.
import { TIMING } from './timing.js';

const TALK = new URL('..', import.meta.url), ROOT = new URL('..', TALK), BASE = 'https://rdmueller.github.io/retro-video-demo-new/talk-v1/';
const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error(`index.html has no ${a}`); return s.replace(a, () => b); };

// read: (URL) => Uint8Array, langs: whose narration goes in, step: (done, of) after each take
export async function bundle(read, langs = ['de', 'en'], step = () => {}) {
  const text = async (u) => new TextDecoder().decode(await read(u)), id = (u) => `talk:${u.href.slice(ROOT.href.length)}`, modules = {};
  const add = async (u) => {               // relative imports become names in the import map
    if (modules[id(u)] !== undefined) return id(u); modules[id(u)] = ''; let code = await text(u);
    for (const [all, a, q, rel] of [...code.matchAll(/(\bfrom\s*|\bimport\s*)(['"])(\.[^'"]+)\2/g)]) { const name = await add(new URL(rel, u)); code = code.replace(all, () => `${a}${q}${name}${q}`); }
    modules[id(u)] = `data:text/javascript;base64,${b64(new TextEncoder().encode(code))}`; return id(u);
  };
  const entry = await add(new URL('js/main.js', TALK));
  const takes = langs.flatMap((l) => Object.keys(TIMING[l]).map((id) => `audio/${l}/${id}.mp3`)), files = Object.fromEntries(takes.map((f) => [f, ''])), queue = [...takes]; let done = 0, failed = false;
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length && !failed) { const f = queue.shift(); try { files[f] = b64(await read(new URL(f, TALK))); } catch (err) { failed = true; throw err; } if (!failed) step(++done, takes.length); } }));
  let css = await text(new URL('css/talk.css', TALK)); for (const [all, f] of [...css.matchAll(/url\(\.\.\/(fonts\/[^)]+)\)/g)]) { const d = b64(await read(new URL(f, TALK))); css = css.replace(all, () => `url(data:font/woff2;base64,${d})`); }
  let html = (await text(new URL('index.html', TALK))).replace(/\n\s*<link rel="preload"[^>]*>/g, '');
  html = swap(html, '<link rel="stylesheet" href="css/talk.css">', `<style>${css}</style>\n  <script type="importmap">${JSON.stringify({ imports: modules })}</script>\n  <script>window.__base = ${JSON.stringify(BASE)}; window.__files = ${JSON.stringify(files)};</script>`);
  html = swap(html, '<script type="module" src="js/main.js"></script>', `<script type="module">import '${entry}';</script>`);
  return { html, modules: Object.keys(modules).length, takes: takes.length };
}
