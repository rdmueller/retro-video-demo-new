// Packs the whole talk into one HTML file that runs without a network: node talk/tools/bundle.mjs [out.html] [--lang de|en]
// No dependencies. Every module becomes a data: URL in an import map; fonts and narration are inlined as Base64.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const TALK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), only = args.includes('--lang') ? args.splice(args.indexOf('--lang'), 2)[1] : null, out = path.resolve(args[0] || path.join(TALK, 'dist/from-spec-to-feature.html'));
const BASE = 'https://rdmueller.github.io/retro-video-demo-new/talk/', b64 = (f) => readFileSync(f).toString('base64'), id = (f) => `talk:${path.relative(path.dirname(TALK), f)}`;

const modules = {};
function add(file) {                       // relative imports become names in the import map
  if (modules[id(file)] !== undefined) return id(file); modules[id(file)] = '';
  const code = readFileSync(file, 'utf8').replace(/(\bfrom\s*|\bimport\s*)(['"])(\.[^'"]+)\2/g, (_, a, q, rel) => `${a}${q}${add(path.resolve(path.dirname(file), rel))}${q}`);
  modules[id(file)] = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`; return id(file);
}
const entry = add(path.join(TALK, 'js/main.js'));

const files = {}; for (const lang of only ? [only] : ['de', 'en']) for (const f of readdirSync(path.join(TALK, 'audio', lang)).filter((x) => x.endsWith('.mp3'))) files[`audio/${lang}/${f}`] = b64(path.join(TALK, 'audio', lang, f));
const css = readFileSync(path.join(TALK, 'css/talk.css'), 'utf8').replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(path.join(TALK, f))})`);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error(`index.html has no ${a}`); return s.replace(a, () => b); };
let html = readFileSync(path.join(TALK, 'index.html'), 'utf8').replace(/\n\s*<link rel="preload"[^>]*>/g, '');
html = swap(html, '<link rel="stylesheet" href="css/talk.css">', `<style>${css}</style>\n  <script type="importmap">${JSON.stringify({ imports: modules })}</script>\n  <script>window.__base = ${JSON.stringify(BASE)}; window.__files = ${JSON.stringify(files)};</script>`);
html = swap(html, '<script type="module" src="js/main.js"></script>', `<script type="module">import '${entry}';</script>`);
mkdirSync(path.dirname(out), { recursive: true }); writeFileSync(out, html); console.log(`${out}: ${(html.length / 1e6).toFixed(1)} MB, ${Object.keys(modules).length} modules, ${Object.keys(files).length} takes`);
