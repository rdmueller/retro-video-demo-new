// Writes the one-file version of the talk: node talk/tools/bundle.mjs [out.html] [--lang de|en]. The take-home page does the same in the browser.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { bundle } from '../js/bundle.js';
const args = process.argv.slice(2), only = args.includes('--lang') ? args.splice(args.indexOf('--lang'), 2)[1] : null, out = path.resolve(args[0] || fileURLToPath(new URL('../dist/from-spec-to-feature.html', import.meta.url)));
const { html, modules, takes } = await bundle((u) => readFileSync(u), only ? [only] : undefined);
mkdirSync(path.dirname(out), { recursive: true }); writeFileSync(out, html); console.log(`${out}: ${(html.length / 1e6).toFixed(1)} MB, ${modules} modules, ${takes} takes`);
