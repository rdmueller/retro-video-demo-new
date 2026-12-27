// Deep dives into error correction: which checks exist (Harness Coverage Wheel) and how many of them a piece of code needs (Vibe-Coding Risk Radar).
import { scene, show, at, lerp } from '../engine.js';
import { part } from '../thread.js';
import { carry, COUNTER, HOME } from '../places.js';

// The 71 layers of the wheel, counted on 26 December 2026. G: right and wrong are defined outside the project, you only switch it on. A: comes with defaults, you adapt them.
// R: only your project can say what is right. The number is the tier of the Risk Radar from which on the layer is suggested.
export const WHEEL = [['Build', 'G1 G1 G1 G1 A1'], ['Tests', 'G2 R2 R4 R4 R2 R3 R3 R3 R3 R3 R2 R3'], ['Security', 'G1 G1 G2 G2 G3 G3 G2 A2 A3 A4 A2 R3'], ['Architecture', 'G2 A2 R4 R2 A2 R3 R3 R3 R4 R3 R2'], ['Data', 'A2 A2 A3 R2 R3'], ['UX', 'G2 G2 G3 G2 A3 A3 R3'], ['Operations', 'G2 A3 A3 R2 R2 R3 R4 R2'], ['Formal', 'G4 G3 R4 R4'], ['Docs', 'G1 G1 G2 G1 G2 A2 R3']].map(([n, c]) => ({ n, layers: c.split(' ').map((x) => ({ kind: x[0], tier: Number(x[1]) })) }));
const ALL = WHEEL.flatMap((g) => g.layers), GROUP = { de: { Architecture: 'Architektur', Data: 'Daten', Operations: 'Betrieb', Formal: 'Beweise', Docs: 'Doku' }, en: { Operations: 'Ops', Formal: 'Proofs' } };
export const count = (f) => ALL.filter(f).length, upTo = (tier) => count((x) => x.tier <= tier);

const CX = 400, CY = 492, R = 232, GAP = 0.09, STEP = (Math.PI * 2 - GAP * WHEEL.length) / ALL.length;
const SPOT = []; { let a = -Math.PI / 2 + GAP / 2; for (const g of WHEEL) { g.from = a; for (const x of g.layers) { SPOT.push([a + STEP / 2, x]); a += STEP; } g.mid = (g.from + a) / 2; a += GAP; } }
const ring = (r, from = -Math.PI / 2, n = 160) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (i / n) * Math.PI * 2; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; });

scene('wheel', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de', stat = (k, y, n, a, b) => `<div data-k="${k}" style="${at(850, y, 670)}display:flex;gap:30px;align-items:center"><b class="big" style="font-size:92px;line-height:1;flex:0 0 118px;text-align:right">${n}</b><span style="font-size:32px;line-height:1.25"><b class="b">${a}</b><br>${b}</span></div>`; return `
    ${SPOT.map(([a]) => `<i data-l="d" class="abs" style="left:${CX + Math.cos(a) * R - 9}px;top:${CY + Math.sin(a) * R - 9}px;width:18px;height:18px;border-radius:50%;box-sizing:border-box;border:3px solid var(--dim)"></i>`).join('')}
    ${WHEEL.map((g) => { const x = Math.cos(g.mid), y = Math.sin(g.mid); return `<div data-l="gr" class="nw b" style="${at(CX + x * (R + 30), CY + y * (R + 30))}font-size:27px;transform:translate(${-50 + 50 * Math.max(-1, Math.min(1, x * 2.2))}%,${-50 + 34 * y}%)">${GROUP[L][g.n] || g.n}</div>`; }).join('')}
    <div data-k="three" class="x" style="${at(90, 300, 900)}font-size:104px;letter-spacing:-.035em;line-height:1.2">Compiler<br>Test<br>Review</div>
    <div data-k="mid" class="c" style="${at(CX - 130, CY - 74, 260)}"><div class="big" style="font-size:110px;line-height:1">${ALL.length}</div><div style="font-size:28px">${de ? 'Prüfungen' : 'checks'}</div></div>
    ${stat('a', 196, count((x) => x.kind === 'G'), de ? 'schaltest du nur ein' : 'you only switch on', de ? 'Compiler, Secret Scanning, Link Checker' : 'compiler, secret scanning, link checker')}
    ${stat('b', 334, count((x) => x.kind === 'A'), de ? 'passt du an' : 'you adapt', de ? 'Linter, SAST, LLM-Review' : 'linter, SAST, LLM review')}
    ${stat('c', 472, count((x) => x.kind === 'R'), de ? 'kannst nur du schreiben' : 'only you can write', de ? 'Tests, Architekturregeln, Threat Model' : 'tests, architecture rules, threat model')}
    <div data-k="z" class="x red" style="${at(850, 640, 670)}font-size:42px;line-height:1.14;letter-spacing:-.02em">${de ? 'Keine einzige findet die Regel, die niemand aufgeschrieben hat.' : 'Not one of them finds the rule nobody wrote down.'}</div>`; },
  frame(s, r) { show(r.three, s.p('h', 0.4, 0.3) * (1 - s.p('all', 0.3))); show(r.mid, s.p('all', 0.5, 0.6)); r.gr.forEach((el, i) => show(el, s.p('all', 0.3, 0.6 + i * 0.12))); show(r.a, s.p('free', 0.4)); show(r.b, s.p('mine', 0.4)); show(r.c, s.p('mine', 0.4, 0.5)); show(r.z, s.p('blind', 0.5));
    SPOT.forEach(([, x], i) => { const f = x.kind === 'G' ? s.p('free', 0.3, i * 0.012) : x.kind === 'A' ? s.p('mine', 0.3, i * 0.006) : 0, own = x.kind === 'R' ? s.p('mine', 0.3, 0.5 + i * 0.006) : 0, el = r.d[i]; el.style.opacity = s.p('all', 0.3, 0.3 + i * 0.03); el.style.background = f > 0.5 ? (x.kind === 'G' ? 'var(--thread)' : 'var(--fg)') : ''; el.style.borderColor = f > 0.5 ? (x.kind === 'G' ? 'var(--thread)' : 'var(--fg)') : own > 0.5 ? 'var(--fg)' : ''; }); },
  thread(s) { const f = s.p('all', 2.2, 0.2); return { pts: f < 1 ? part(ring(R - 42), Math.max(0.02, f)) : ring(R - 42), w: 7, a: s.p('all', 0.3) }; } });

// ------------------------------------------------------------------ five questions, and the worst answer counts
const AXES = [['Was für Code?', 'What kind of code?'], ['Welche Sprache?', 'Which language?'], ['Wo läuft er?', 'Where does it run?'], ['Welche Daten?', 'Which data?'], ['Was geht kaputt?', 'What can break?']];
export const CASES = { build: [1, 1, 1, 0, 0], book: [2, 1, 2, 2, 2], saw: [2, 1, 2, 2, 4] };                       // scored with the scales of the Risk Radar
export const tierOf = (v) => Math.max(1, ...v);
const RX = 440, RY = 486, RR = 240, spoke = (i, v) => { const a = -Math.PI / 2 + ((i + 4) % 5) * (Math.PI * 2 / 5) + Math.PI * 2 / 5; return [RX + Math.cos(a) * v * (RR / 4), RY + Math.sin(a) * v * (RR / 4)]; };
const web = (v) => `<path d="M${[0, 1, 2, 3, 4].map((i) => spoke(i, v).map((x) => x.toFixed(1)).join(' ')).join('L')}Z"/>`;
const RADAR = 'https://llm-coding.github.io/vibe-coding-risk-radar/';
scene('radar', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de', row = (k, y, a, t, b) => `<div data-k="${k}" style="${at(860, y, 660)}"><div style="font-size:34px;line-height:1.2"><b class="b">${a}</b></div><div style="display:flex;align-items:baseline;gap:24px;margin-top:2px"><b class="big nw" style="font-size:58px;line-height:1.1">${de ? 'Stufe' : 'Tier'} ${t}</b><span style="font-size:28px;line-height:1.2">${b}</span></div></div>`, n = (t) => `${upTo(t)} ${de ? 'von' : 'of'} ${ALL.length} ${de ? 'Prüfungen' : 'checks'}`; return `
    <i class="abs" style="z-index:-1;left:640px;right:-800px;top:-600px;bottom:-600px;background:linear-gradient(90deg,transparent,var(--bg) 140px)"></i><i class="abs" style="z-index:-1;left:-800px;right:-800px;top:770px;height:700px;background:linear-gradient(transparent,var(--bg) 40px)"></i><svg data-k="web" width="1600" height="900" viewBox="0 0 1600 900" class="abs" style="left:0;top:0;fill:none;stroke:var(--dim);stroke-width:2">${[1, 2, 3, 4].map(web).join('')}${[0, 1, 2, 3, 4].map((i) => { const [x, y] = spoke(i, 4); return `<path d="M${RX} ${RY}L${x.toFixed(1)} ${y.toFixed(1)}"/>`; }).join('')}</svg>
    ${AXES.map((t, i) => { const [x, y] = spoke(i, 4); return `<div data-l="ax" class="b nw" style="${at(x, y + (y > RY + 100 ? 30 : i === 1 || i === 4 ? -58 : -34))}font-size:27px;transform:translate(${i === 1 ? -36 : i === 4 ? -64 : -50}%,-50%)">${de ? t[0] : t[1]}</div>`; }).join('')}
    ${row('a', 196, de ? 'Build-Skript in Kotlin, nur im Haus' : 'Build script in Kotlin, in-house only', tierOf(CASES.build), n(1))}
    ${row('b', 348, de ? 'Ausleihe für Bücher' : 'Lending out books', tierOf(CASES.book), n(2))}
    ${row('c', 500, de ? 'Dieselbe Ausleihe, für Kettensägen' : 'The same program, for chainsaws', tierOf(CASES.saw), n(4))}
    <a data-k="url" class="b" target="_blank" rel="noopener" href="${RADAR}" style="${at(860, 700, 660)}font-size:29px;line-height:1.3;color:inherit">${de ? 'Euer Code? Ausprobieren:' : 'Your code? Try it:'}<br><span class="red">llm-coding.github.io/<wbr>vibe-coding-risk-radar</span></a>`; },
  build(r) { r.url.addEventListener('click', (e) => e.stopPropagation()); },
  world(s) { const k = s.p('saw', 1.6); return { T: s.T, place: 'lib', deep: 1, a: 0.6 * s.p('book', 0.8), sun: 0.8, sky: 0.5, fog: [13, 30], books: 1 - k, saw: s.on('saw') ? carry(COUNTER, HOME, s.p('saw', 1.8, 0.6), 0.5, -0.5, 0.7) : [40, 0, 0, 0], brake: 0.5, cam: [0, 2.6, 11], look: [3.3, 2.05, -2] }; },
  frame(s, r) { show(r.web, s.p('h', 0.6, 0.8)); r.ax.forEach((el, i) => { show(el, s.p(`a${i + 1}`, 0.35)); el.style.color = i === 4 && s.on('saw') ? 'var(--thread)' : ''; }); show(r.a, s.p('build', 0.4)); show(r.b, s.p('book', 0.4)); show(r.c, s.p('saw', 0.4, 0.5)); show(r.url, s.p('own', 0.4)); },
  thread(s) { const k = [s.p('build', 0.9), s.p('book', 0.9), s.p('saw', 0.9)], v = CASES.build.map((x, i) => lerp(lerp(lerp(0.12, x || 0.12, k[0]), CASES.book[i], k[1]), CASES.saw[i], k[2])), P = [0, 1, 2, 3, 4, 0].map((i) => spoke(i, v[i])); return { pts: P, w: 9 }; } });
