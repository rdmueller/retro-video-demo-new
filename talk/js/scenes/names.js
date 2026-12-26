// Act 1: names outlast tools.
import { scene, show, at, lerp, ease, clamp, out, esc } from '../engine.js';
import { line, curve, part, mix, resample } from '../thread.js';
import { FLOOR, GAP } from '../world.js';
import { STRIPS, MODELS, PROMPTS } from '../data.js';
import { clockHtml, showClock } from '../stage-clock.js';
import { LOAD, partCard, gale } from './prologue.js';

export const CARGO = [9, 0, 49, 14];
const BOATS = ['Spec Kit', 'Claude Code', 'BMAD', 'Kiro'], B0 = [[-10.5, -6, 0.5], [-2.2, -11, -0.35], [6.2, -4.5, 0.25], [14.5, -10, -0.5]];
const IRONS = [['1976', 'Fagan Inspection', 'IBM Systems Journal'], ['2000', 'Use Cases, Cockburn', 'Writing Effective Use Cases'], ['2005', 'arc42', 'Starke, Hruschka'], ['2009', 'TDD, London School', 'Freeman, Pryce'], ['2011', 'ADR, Nygard', 'Michael Nygard']];
export const fleet = (T, away = 0) => B0.map(([x, z, r], i) => [x + 0.55 * Math.sin(T * 0.13 + i * 1.9) + away * (9 + i * 5) * (i % 2 ? 1 : -1), z + 0.4 * Math.sin(T * 0.17 + i) - away * (14 + i * 6), r + away * 0.9]);
export const irons = `<div data-k="irons" style="inset:0">${IRONS.map(([y, n, b]) => `<div data-l="iron" class="abs nw" style="left:0;top:0"><b class="x" style="font-size:64px;letter-spacing:-.03em;line-height:1">${y}</b><br><b class="b" style="font-size:32px">${n}</b><br><span class="dim" style="font-size:27px">${b}</span></div>`).join('')}</div>`;
export function placeIrons(st, w, r, seen, all) { r.iron.forEach((el, i) => { if (!w) { el.style.transform = `translate(${100 + i * 300}px, 420px)`; show(el, seen(i)); return; } const p = w.ringAt(i); el.style.transform = `translate(${p.x + lerp(92, -56, all)}px, ${p.y + lerp(10, -172, all)}px) scale(${lerp(1, 0.8, all)})`; el.style.transformOrigin = '0 0'; show(el, seen(i) * (p.d > 0 && p.x > -300 && p.x < 1540 ? 1 : 0)); }); }

// where the camera is on its way from the boats to the anchors
const track = (s) => { let k = 0; for (let i = 2; i <= 5; i++) k += s.p(`a${i}`, 1.6, -0.5); return k; };
const depth = (s) => lerp(5.6, FLOOR + 6.6, s.p('dive', 4.2)), under = (y) => clamp((2.2 - y) / 6.5);
const ARC42 = { de: ['Einführung und Ziele', 'Randbedingungen', 'Kontextabgrenzung', 'Lösungsstrategie', 'Bausteinsicht', 'Laufzeitsicht', 'Verteilungssicht', 'Querschnittliche Konzepte', 'Entscheidungen', 'Qualitätsanforderungen', 'Risiken, technische Schulden', 'Glossar'], en: ['Introduction and goals', 'Constraints', 'Context and scope', 'Solution strategy', 'Building block view', 'Runtime view', 'Deployment view', 'Crosscutting concepts', 'Decisions', 'Quality requirements', 'Risks, technical debt', 'Glossary'] };
scene('sea', { theme: 'day', deep: (s) => under(depth(s)),
  html: (L) => `${partCard(1, L, 140)}${BOATS.map((n) => `<b data-l="boat" class="x nw" style="left:0;top:0;font-size:38px;letter-spacing:-.01em">${n}</b>`).join('')}${irons}
    <div data-k="term" class="x nw" style="${at(90, 560)}font-size:52px;letter-spacing:-.025em;line-height:1">${L === 'de' ? 'Semantischer Anker' : 'Semantic anchor'}</div><div data-k="def" style="${at(90, 632, 530)}font-size:36px;line-height:1.3">${L === 'de' ? 'Ein kurzer Name ruft im Modell ein ganzes Wissensgebiet auf.' : 'A short name calls up a whole field of knowledge in the model.'}</div>
    <div data-k="ex" class="b" style="${at(720, 566)}font-size:36px;line-height:1.2">arc42</div>${ARC42[L].map((c, i) => `<div data-l="ch" class="nw" style="${at(720 + 400 * Math.floor(i / 6), 626 + 37 * (i % 6))}font-size:28px;line-height:1.2"><span class="mono dim" style="display:inline-block;width:44px">${i + 1}</span>${c}</div>`).join('')}`,
  world(s) {
    const T = s.T, d = s.p('dive', 4.2), k = track(s), all = s.p('book', 2.6), y = depth(s), x = lerp(2, k * GAP + 3.6, ease(d));
    return { T, deep: under(y), clear: 80 * all, cam: [lerp(x, 2 * GAP, all), lerp(y, FLOOR + 9, all), lerp(lerp(25, 17.5, d), 68, all)], look: [lerp(x + lerp(0, 0.4, d), 2 * GAP, all), lerp(lerp(2.2, FLOOR + 5.2, d), FLOOR + 6.2, all) - 9 * Math.sin(Math.PI * d) - 4.6 * s.p('anchor', 1.4), lerp(-6, -2, d)], boats: fleet(T), cargo: CARGO };
  },
  frame(s, r, st) {
    const w = st.world, up = 1 - s.p('dive', 0.5); show(r.part, s.p('one', 0.5) * (1 - s.p('dive', 0.3))); show(r.h2, s.p('dive', 0.6, 0.6)); r.boat.forEach((el, i) => { const p = w ? w.boatAt(i) : { x: 200 + i * 340, y: 480 }; el.style.transform = `translate(${p.x}px, ${p.y - (i === 2 ? 74 : 40)}px) translateX(-50%)`; show(el, s.p('boats', 0.4, i * 0.15) * up); });
    const all = s.p('book', 2.6), ex = s.p('ex', 0.5); placeIrons(st, w, r, (i) => s.p(`a${i + 1}`, 0.6) * (all > 0 ? 1 - (i === 2 ? 0 : 0.65 * ex) : clamp(1.25 - Math.abs(track(s) - i) * 1.25)), all);
    show(r.term, s.p('anchor', 0.5, 0.7)); show(r.def, s.p('def', 0.5)); show(r.ex, ex); r.ch.forEach((el, i) => show(el, s.p('ex', 0.3, 0.5 + i * 0.16)));
  },
  thread(s, r, st) {                       // it lies on the water, then runs down to the anchor
    const w = st.world, d = s.p('dive', 1.7), k = track(s), all = s.p('book', 2.6), surf = Array.from({ length: 60 }, (_, i) => [-60 + i * 29.2, 730 + gale(i / 59, s.T, 0.55)]); if (!w) return { pts: surf };
    const i = Math.min(3, Math.floor(k)), a = w.ringAt(i), b = w.ringAt(i + 1), f = ease(k - i), x = lerp(a.x, b.x, f), y = lerp(a.y, b.y, f), down = curve([[1680, 150], [lerp(x, 1680, 0.62), y * 0.62 + 40], [x + 150, y - 34], [x, y]], 20), n = down.length;
    const chain = curve([[-60, w.ringAt(0).y + 60], ...[0, 1, 2, 3, 4].flatMap((j) => { const p = w.ringAt(j); return j ? [[p.x - 95, p.y + 46], [p.x, p.y]] : [[p.x, p.y]]; }), [1660, w.ringAt(4).y + 60]], 14);
    const A = surf.map((p, j) => { const q = down[Math.round((j / 59) * (n - 1))]; return [lerp(p[0], q[0], d), lerp(p[1], q[1], d)]; }), m = chain.length; return { pts: A.map((p, j) => { const q = chain[Math.round((j / 59) * (m - 1))]; return [lerp(p[0], q[0], all), lerp(p[1], q[1], all)]; }), w: 10 };
  } });

// ------------------------------------------------------------------ the example: a clock for the stage
export const box = (st, el) => { const a = el.getBoundingClientRect(), b = st.box.getBoundingClientRect(), k = b.width / 1600; return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, w: a.width / k, h: a.height / k }; };
export const ORDER = 'The talk is 45 minutes long. The clock shows the speaker how much time is left. It is <span data-l="w">green</span>, turns <span data-l="w">yellow</span> when five minutes are left, and <span data-l="w">red</span> when the time is up.';      // word for word what the models were given
const HUE = { green: '#0b7d4f', yellow: '#f2c200', red: '#ff6a4d' }, X0 = 90, X1 = 1510, TX = (left) => X1 - (left / 2700) * (X1 - X0);      // the time line: 45 minutes from left to right
scene('case', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de'; return `<div data-k="name" class="x" style="${at(90, 372, 1420)}font-size:128px;letter-spacing:-.035em;line-height:1">TDD, London School</div>
    ${clockHtml('clock', at(90, 170, 900, 330), 270)}
    <div data-k="order" class="mono" style="${at(1040, 176, 470)}font-size:26px;line-height:1.52">${ORDER}</div>
    <div data-k="ticks" style="inset:0">${[[45, 'left'], [5, 'center'], [0, 'right']].map(([m, a]) => `<div data-l="tick" class="dim nw" style="${at(TX(m * 60) - (a === 'left' ? 0 : a === 'right' ? 300 : 150), 640, 300)}text-align:${a};font-size:30px">${m} min</div>`).join('')}</div>
    <div data-k="what" class="x" style="${at(90, 724, 1420)}font-size:58px;letter-spacing:-.025em">${de ? 'Was soll da schon schiefgehen?' : 'What could possibly go wrong?'}</div>`; },
  frame(s, r) {
    show(r.h2, s.p('clock', 0.5, 0.3)); show(r.name, s.p(0, 0.4, 0.2) * (1 - s.p('clock', 0.3))); show(r.clock, s.p('clock', 0.5, 0.2)); show(r.order, s.p('left', 0.5)); showClock(r.clock, left(s));
    ['green', 'yellow', 'red'].forEach((c, i) => { r.w[i].style.color = s.on(c) ? HUE[c] : ''; r.w[i].style.fontWeight = s.on(c) ? 700 : 400; }); r.tick.forEach((el, i) => show(el, s.p(['left', 'yellow', 'red'][i], 0.4))); show(r.what, s.p('what', 0.4));
  },
  thread(s) { const k = s.p('left', 0.8), x = TX(left(s)); return { pts: k <= 0 ? [[-60, 850], [1660, 850]] : [[lerp(-60, X0, k), lerp(850, 600, k)], [lerp(1660, Math.max(X0 + 1, x), k), lerp(850, 600, k)]], w: 10 }; } });
// the clock runs as the sentence goes on: a quick look at 45 minutes
function left(s) { const a = s.l('left', 3.5, 0.6), g = s.l('green', 1.4), y = s.l('yellow', 1.6), r = s.l('red', 0.9); return Math.round(2700 - 600 * a - 1500 * ease(g) - 420 * ease(y) - (r > 0 ? 180 * ease(r) : 0)); }

// ------------------------------------------------------------------ the strips: what came first?
const SY = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => 318 + i * 42 + Math.floor(i / 3) * 22), SX = { l: 260, r: 960 }, SK = 2.1;
const strip = (s, x, y) => { let q = 0, h = ''; for (const [, a, n] of s.matchAll(/([tc])(\d+)/g)) { h += `<rect x="${(q * SK).toFixed(1)}" y="0" width="${Math.max(0.8, n * SK - 0.6).toFixed(1)}" height="30" fill="var(--${a === 't' ? 'thread' : 'code'})"/>`; q += Number(n); } return `<svg data-l="S" class="abs" style="left:${x}px;top:${y}px" width="640" height="30">${h}</svg>`; };
const first = (s) => { let q = 0; for (const [, a, n] of s.matchAll(/([tc])(\d+)/g)) { if (a === 't') return q; q += Number(n); } return q; };
const strips = (left, right, L) => `${['l', 'r'].map((g) => { const k = g === 'l' ? left : right; return `<div data-k="p${g}" class="mono" style="${at(SX[g], 206, 620)}font-size:28px;line-height:1.25;height:76px;display:flex;align-items:end">${PROMPTS[k]}</div><div data-k="g${g}" style="inset:0">${STRIPS[k].map((s, i) => strip(s, SX[g], SY[i])).join('')}</div>`; }).join('')}
  <div data-k="mod" style="inset:0">${MODELS.map((m, i) => `<span class="abs dim" style="left:90px;top:${SY[i * 3] + 37}px;font-size:29px">${m}</span>`).join('')}</div>
  <div data-k="leg" class="dim nw" style="${at(560, 740, 340)}font-size:29px"><i style="display:inline-block;width:34px;height:18px;background:var(--code);margin-right:10px"></i>Code<i style="display:inline-block;width:34px;height:18px;background:var(--thread);margin:0 10px 0 36px"></i>Tests</div>`;
const grow = (list, f) => list.forEach((el, i) => { el.style.clipPath = `inset(0 ${(1 - clamp(f * 1.7 - i * 0.078)) * 100}% 0 0)`; });
const through = (k, g) => STRIPS[k].map((s, i) => [SX[g] + first(s) * SK - 3, SY[i] + 15]);
scene('ab', { theme: 'deep', over: true, halo: true, html: (L) => `${strips('A', 'B', L)}<div data-k="how" class="b" style="${at(986, 742, 550)}font-size:30px">${L === 'de' ? 'von außen nach innen, mit Mocks' : 'from the outside in, with mocks'}</div>`,
  frame(s, r) { show(r.mod, s.p('task', 0.5, 0.3)); show(r.pl, s.p('a', 0.4)); show(r.pr, s.p('b', 0.4)); show(r.leg, s.p('leg', 0.4)); show(r.gl, s.on('strA') ? 1 : 0); show(r.gr, s.on('strB') ? 1 : 0); grow(r.S.slice(0, 9), s.l('strA', 2.0)); grow(r.S.slice(9), s.l('strB', 2.0)); show(r.how, s.p('how', 0.4)); },
  thread(s) {                              // it runs through the first test of every answer
    const a = s.p('obsA', 1.2), b = s.p('strB', 1.4, 0.8), A = through('A', 'l'), B = through('B', 'r'), idle = [[-60, 850], [1660, 850]]; if (a <= 0) return { pts: idle };
    const more = b > 0 ? [{ pts: part([[SX.r - 3, 290], ...B, [SX.r - 3, 760]], Math.max(0.03, b)), w: 8 }] : [], way = [[A[0][0], 290], ...A, [A[8][0], 760]]; return { pts: part(way, Math.max(0.02, a)), w: 8, more };
  }, settle: 0.7 });

// ------------------------------------------------------------------ the spread: how long are the answers?
const total = (t) => [...t.matchAll(/[tc](\d+)/g)].reduce((a, m) => a + Number(m[1]), 0), LEN = { C: STRIPS.C.map(total), B: STRIPS.B.map(total) }, AX = (n) => 360 + n * 4.1, ROW = { C: 372, B: 600 };
const pile = (list, y) => { const seen = {}; return list.map((n) => { const k = Math.round(n / 9), q = (seen[k] = (seen[k] || 0) + 1) - 1; return [AX(n), y - 38 - q * 40]; }); }, DOT = [...pile(LEN.C, ROW.C), ...pile(LEN.B, ROW.B)], range = (l) => [Math.min(...l), Math.max(...l)];
const THINK = { de: [['kurze Methoden', 'viele Kommentare', 'keine Kommentare', 'Checkstyle ist grün', 'so wie meiner'], 'zwölf Kapitel'], en: [['short methods', 'many comments', 'no comments', 'Checkstyle is green', 'like mine'], 'twelve chapters'] };
const head = `<svg viewBox="0 0 100 110" width="92" height="101" style="display:block;margin:0 auto"><circle cx="50" cy="30" r="25" fill="var(--fg)"/><path d="M8 110C8 72 30 62 50 62S92 72 92 110Z" fill="var(--fg)"/></svg>`;
scene('spread', { theme: 'deep', over: true, halo: true, html: (L) => { const de = L === 'de', lab = (k, y, a, b) => `<div data-k="${k}" style="${at(90, y - 84, 262)}"><b class="b" style="font-size:33px;line-height:1.15;display:block">${a}</b><span data-k="${k}n" class="dim" style="font-size:28px">${b}</span></div>`; return `<div data-k="st" style="inset:0">${strips('C', 'B', L)}</div>
    <div data-k="plot" style="inset:0">${lab('lc', ROW.C, 'Best Practices', de ? 'Test zuerst: 0 / 9' : 'test first: 0 / 9')}${lab('lb', ROW.B, 'TDD,<br>London School', de ? 'Test zuerst: 9 / 9' : 'test first: 9 / 9')}${[0, 50, 100, 150, 200, 250].map((n) => `<i class="abs" style="left:${AX(n)}px;top:220px;width:2px;height:${ROW.B - 210}px;background:var(--line)"></i><span class="mono dim c" style="${at(AX(n) - 60, ROW.B + 58, 120)}font-size:26px">${n}</span>`).join('')}<span class="dim" style="${at(90, ROW.B + 56, 200)}font-size:27px">${de ? 'Zeilen' : 'lines'}</span>
    ${DOT.map(([x, y]) => `<i data-l="o" class="abs" style="left:${x - 16}px;top:${y - 16}px;width:32px;height:32px;border-radius:50%;background:var(--fg)"></i>`).join('')}
    ${[['C', 0], ['C', 1], ['B', 0], ['B', 1]].map(([k, e]) => { const n = range(LEN[k])[e]; return `<b data-l="mm${k}" class="mono c" style="${at(AX(n) - 60, ROW[k] + 14, 120)}font-size:32px">${n}</b>`; }).join('')}</div>
    <div data-k="team" style="inset:0"><b class="x nw" style="${at(90, 176)}font-size:60px;letter-spacing:-.025em">${de ? '„sauberer Code“' : '“clean code”'}</b>${THINK[L][0].map((t, i) => `<div data-l="p1" class="c" style="${at(90 + i * 292, 276, 252)}"><div class="panel" style="padding:4px 14px;box-sizing:border-box;font-size:29px;line-height:1.12;height:86px;display:grid;place-items:center;margin-bottom:12px">${t}</div>${head}</div>`).join('')}<b data-k="a42" class="x nw" style="${at(90, 506)}font-size:60px;letter-spacing:-.025em">arc42</b>${[0, 1, 2, 3, 4].map((i) => `<div data-l="p2" class="c" style="${at(90 + i * 292, 606, 252)}"><div class="panel" style="padding:4px 14px;box-sizing:border-box;font-size:29px;line-height:1.12;height:86px;display:grid;place-items:center;margin-bottom:12px">${THINK[L][1]}</div>${head}</div>`).join('')}</div>`; },
  frame(s, r) {
    const d = s.p('dots', 0.5), t = s.p('team', 0.4); show(r.st, 1 - d); show(r.plot, d * (1 - t)); show(r.team, t);
    show(r.mod, 1); show(r.leg, 1); show(r.pl, s.p('c', 0.4)); show(r.pr, 0.55); show(r.gr, 0.55); show(r.gl, s.on('c') ? 1 : 0); grow(r.S.slice(0, 9), s.l('c', 1.8, 0.4));
    r.o.forEach((el, i) => { const b = i > 8, k = b ? s.p('rb', 0.5, (i - 9) * 0.05) : s.p('dots', 0.5, 0.2 + i * 0.07); show(el, k); el.style.transform = `translateX(${(1 - k) * -220}px)`; }); show(r.lc, 1); show(r.lb, s.p('rb', 0.4)); r.mmC.forEach((el, i) => show(el, s.p('rc', 0.3, i * 0.9))); r.mmB.forEach((el, i) => show(el, s.p('rb', 0.3, 0.7 + i * 0.3)));
    r.p1.forEach((el, i) => show(el, s.p('team', 0.3, 0.5 + i * 0.35))); show(r.a42, s.p('team2', 0.3)); r.p2.forEach((el, i) => show(el, s.p('team2', 0.3, 0.4 + i * 0.1)));
  },
  thread(s) {                              // the first tests, then the two ranges, then what the team has in mind
    const C = through('C', 'l'), B = through('B', 'r'), a = s.p('cn', 1.2), d = s.p('dots', 0.7), t = s.p('team', 0.7), two = s.p('team2', 0.8, 0.2), bar = (k, f) => { const [m, n] = range(LEN[k]); return [[AX(m), ROW[k]], [lerp(AX(m) + 1, AX(n), f), ROW[k]]]; };
    if (t > 0) return { pts: resample([[-60, 540], [1660, 540]], 200).map(([x], i) => [x, 480 + gale(i / 199, s.T, 0.16 * (1 - two))]), w: 8, a: t };
    if (d > 0) return { pts: bar('C', s.p('rc', 1.0)), w: 11, a: s.p('rc', 0.3), more: s.p('rb', 0.6) > 0 ? [{ pts: bar('B', s.p('rb', 0.8, 0.5)), w: 11, a: s.p('rb', 0.4, 0.4) }] : [] };
    return { pts: part([[SX.r - 3, 290], ...B, [SX.r - 3, 760]], 1), w: 8, more: a > 0 ? [{ pts: part([[C[0][0], 290], ...C, [C[8][0], 760]], Math.max(0.02, a)), w: 8 }] : [] };
  }, settle: 0.7 });

// ------------------------------------------------------------------ one name, a whole method
// the first lines of two answers from the prior test of 27 November 2026 (Sonnet, the same task with and without the name)
const PRESS = ['PR/FAQ: Seasonal Weekly Basket', 'Press Release', 'FreshCart launches “Seasonal Basket”: a weekly grocery order that plans itself around what’s in season', 'External FAQ', 'Internal FAQ'], PLAIN = ['Proposal', 'Decision requested:', 'Approve a build next quarter by our team of six (about 10 to 12 weeks), or defer.'];
const dot = (x, y, full, l) => `<i data-l="${l}" class="abs" style="left:${x}px;top:${y}px;width:26px;height:26px;border-radius:50%;box-sizing:border-box;border:3px solid var(--fg);${full ? 'background:var(--fg);' : ''}"></i>`;
scene('name', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="pa" class="mono" style="${at(90, 168, 640)}font-size:28px;line-height:1.3">Write a proposal for a new product.</div>
    <div data-k="pb" class="mono" style="${at(830, 168, 700)}font-size:28px;line-height:1.3">Write a proposal for a new product.<br><b data-k="wb">Using Working Backwards.</b></div>
    <div data-k="sa" class="panel" style="${at(90, 276, 620, 330)}padding:26px 32px;box-sizing:border-box"><b class="x" style="font-size:38px;letter-spacing:-.02em">${PLAIN[0]}</b><div style="font-size:30px;line-height:1.35;margin-top:14px"><b class="b">${PLAIN[1]}</b> ${PLAIN[2]}</div></div>
    <div data-k="sb" class="panel" style="${at(830, 276, 680, 330)}padding:26px 32px;box-sizing:border-box"><span class="dim mono" style="font-size:24px">${PRESS[1]}</span><div class="x" style="font-size:34px;letter-spacing:-.015em;line-height:1.18;margin:6px 0 16px">${PRESS[2]}</div><div data-k="faq" class="b" style="font-size:30px;border-top:2px solid var(--line);padding-top:14px">${PRESS[3]} &nbsp;·&nbsp; ${PRESS[4]}</div></div>
    <div data-k="na" style="inset:0">${Array.from({ length: 12 }, (_, i) => dot(90 + i * 36, 632, 0, 'da')).join('')}<b class="big nw" style="${at(540, 618)}font-size:58px">0 / 12</b></div><div data-k="nb" style="inset:0">${Array.from({ length: 12 }, (_, i) => dot(830 + i * 36, 632, 1, 'db')).join('')}<b class="big nw" style="${at(1280, 618)}font-size:58px">12 / 12</b></div>
    <div data-k="q" class="panel mono" style="${at(90, 176, 1420)}padding:26px 34px;font-size:36px;line-height:1.3">What do you associate with “<span data-k="t1">Working Backwards</span><b data-k="t2" style="position:absolute;margin-left:0">CERC”?</b><span data-k="t3">”?</span></div>
    <div data-k="wa" style="${at(90, 366, 1420)}font-size:32px"><span class="dim">${de ? 'Antwort' : 'answer'}</span><br><b class="x" style="font-size:46px;letter-spacing:-.025em;line-height:1.3">Amazon. Press release. External and internal FAQ. Customer obsession. Narrative memos.</b></div><div data-k="cm" style="${at(90, 366, 1420)}font-size:32px"><span class="dim">${de ? 'gesucht' : 'wanted'}</span><br><b class="x" style="font-size:58px;letter-spacing:-.03em;line-height:1.2">Crisis and Emergency Risk Communication</b></div>
    <div data-k="ci" style="${at(90, 560, 1420)}font-size:32px"><span class="dim">${de ? 'gemeldet hat sich' : 'who picked up'}</span><br><b class="x" style="font-size:58px;letter-spacing:-.03em;line-height:1.2">Central Electricity Regulatory Commission</b><br><span class="dim">${de ? 'die Regulierungsbehörde für Strom in Indien' : 'the electricity regulator in India'}</span></div>`; },
  frame(s, r) {
    const q = s.p('q', 0.4), a = 1 - q, c = s.on('cerc'); show(r.pa, s.p('prop', 0.4) * a); show(r.sa, s.p('prop', 0.4, 0.9) * a, 24); show(r.pb, s.p('wb', 0.3) * a); show(r.wb, s.p('wb', 0.3)); show(r.sb, s.p('press', 0.4) * a, 24); show(r.faq, s.p('faq', 0.4)); show(r.na, s.p('six', 0.3, 1.2) * a); show(r.nb, s.p('six', 0.3) * a); r.db.forEach((d, i) => show(d, s.p('six', 0.2, i * 0.09))); r.da.forEach((d, i) => show(d, s.p('six', 0.2, 1.2 + i * 0.05)));
    show(r.q, q); show(r.wa, s.p('q', 0.4, 1.4) * (1 - s.p('cerc', 0.3))); r.t1.style.display = r.t3.style.display = c ? 'none' : ''; r.t2.style.display = c ? '' : 'none'; show(r.cm, s.p('cerc', 0.4, 0.3)); show(r.ci, s.p('india', 0.4));
  },
  thread(s) {                              // the name pulls the whole sheet out; at the end it points at the wrong office
    const k = s.p('wb', 0.6), f = s.p('six', 0.6), c = s.p('cerc', 0.7), i = s.p('india', 0.7), idle = [[-60, 850], [1660, 850]], P = [[lerp(-60, 830, k), lerp(850, 244, k)], [lerp(1660, 830 + 408, k), lerp(850, 244, k)]];
    if (c > 0) return { pts: [[90, lerp(300, lerp(508, 762, i), c)], [lerp(400, lerp(1200, 1300, i), c), lerp(300, lerp(508, 762, i), c)]], w: 9, a: i > 0 ? 1 : 0.0 + c };
    return { pts: s.on('q') ? idle.map(([x], j) => [lerp(P[j][0], x, s.p('q', 0.8)), lerp(244, 850, s.p('q', 0.8))]) : k > 0 ? P : idle, w: 8, more: f > 0 && !s.on('q') ? [{ pts: part([[830, 676], [1250, 676]], Math.max(0.03, f)), w: 8 }] : [] };
  } });

// ------------------------------------------------------------------ what the boats were carrying
// o: one container after the other goes overboard, and with every one the boat rises
const gone = (s, i) => (i === 0 ? 0 : clamp((s.e('off') - 0.5 - (49 - i) * 0.075) / 2.6)), KNOWN = { de: ['was ein Review ist', 'wie man testet', 'was eine User Story ist', 'wie eine Architektur aussieht', 'wer der Product Owner ist'], en: ['what a review is', 'how to test', 'what a user story is', 'what an architecture looks like', 'who the product owner is'] };
scene('light', { theme: 'day',
  html: (L) => { const de = L === 'de'; return `<div data-k="bm" class="nw" style="${at(90, 176)}"><b class="x" style="font-size:72px;letter-spacing:-.03em;line-height:1">BMAD</b><br><span style="font-size:34px">${de ? '49 Skills, 112.000 Wörter' : '49 skills, 112,000 words'}</span></div>
    ${KNOWN[L].map((t, i) => `<div data-l="kn" class="panel nw" style="${at([1010, 1100, 1010, 1100, 1010][i], 190 + i * 74)}padding:9px 20px;font-size:29px">${t}</div>`).join('')}
    <b data-k="cc" class="panel nw" style="left:0;top:0;font-size:32px;padding:6px 16px">Claude Code</b>
    <div data-k="lean" class="panel" style="${at(90, 176, 610)}padding:24px 32px 26px"><span class="big" style="font-size:124px;line-height:.95">−80 %</span><div style="font-size:34px;line-height:1.25;margin-top:10px">${de ? 'Anleitung in Claude Code,<br>und kein messbarer Unterschied' : 'instructions inside Claude Code,<br>and no measurable difference'}</div><div class="dim" style="font-size:28px;margin-top:8px">Anthropic, ${de ? 'Juli' : 'July'} 2026</div></div>
    <div data-k="one" class="panel" style="${at(90, 176, 560)}padding:24px 32px"><b class="mono" style="font-size:42px">CLAUDE.md</b><div style="font-size:32px;line-height:1.3;margin-top:6px">${de ? 'eine Datei, 3.000 Wörter' : 'one file, 3,000 words'}</div><div data-k="unk" class="b" style="font-size:32px;line-height:1.25;margin-top:14px">${de ? 'Darin steht, was das Modell nicht wissen kann.' : 'It says what the model cannot know.'}</div></div>`; },
  world(s) { const n = s.p('off', 6.5, 0.5), z = s.p('one', 3.2), k = s.p(0, 3), m = clamp(s.e('motor') / 9); return { T: s.T, deep: 0, cam: [lerp(lerp(3, 0.6, k), 0.4, z), lerp(lerp(5.4, 4.0, k), 3.3, z), lerp(lerp(22, 14.5, k), 9.4, z)], look: [lerp(1.0, -0.6, z), lerp(2.2, 1.3, z), -2], boats: [[0, -2, 0.5, 0.55 * (1 - n)], [-19, -26, 0.4], [15, -30, -0.3], [27, -24, 0.3], ...(m > 0 ? [[lerp(12, -20, m), 2.6, 0.05, -0.1]] : [])], cargo: [49, 14, 9, 1], motor: [4, 1], red: 3, off: (b, i) => (b === 0 ? gone(s, i) : 0), keep: n }; },
  frame(s, r, st) { const a = 1 - s.p('one', 0.4), w = st.world, q = w && s.on('motor') ? w.boatAt(4, 3.6) : { x: -400, y: 0 }; r.cc.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -100%)`; show(r.cc, s.p('motor', 0.4)); show(r.lean, s.p('lean', 0.4) * (1 - s.p('off', 0.4))); show(r.bm, s.p('big', 0.4) * a * (1 - s.p('lean', 0.3) * (1 - s.p('off', 0.4)))); r.kn.forEach((el, i) => { const u = s.p('off', 0.5, 0.4 + i * 0.7); show(el, s.p('known', 0.3, i * 0.42) * (1 - s.p('motor', 0.3) * (1 - s.p('off', 0.3))) * (1 - u)); el.style.transform = `translateY(${u * 170}px) rotate(${u * 14}deg)`; }); show(r.one, s.p('one', 0.4, 0.3)); show(r.unk, s.p('unk', 0.4)); },
  thread(s) { return { pts: resample([[-60, 0], [1660, 0]], 160).map(([x], i) => [x, 818 + gale(i / 159, s.T, lerp(0.34, 0.12, s.p('one', 2)))]), w: 10 }; } });

// ------------------------------------------------------------------ pearls on a string: the check that got lost
const PX = (i) => 620 + i * 84, FATE = [[6, 'von vorn', 'start all over', 0, 810], [2, 'zwei Countdowns', 'two countdowns', 34, 1200], [1, 'kein Start', 'no start key', 118, 1410]], FX = (i) => PX(i) + FATE[i < 6 ? 0 : i < 8 ? 1 : 2][3];      // what a second press does to the nine clocks built with the anchor
const EVERY = { de: ['Bau das und schreib Tests.', 'Räum den Code auf.', 'Schreib die Doku.', 'Koch Kaffee.'], en: ['Build this and write tests.', 'Clean up the code.', 'Write the docs.', 'Make coffee.'] };
scene('limit', { theme: 'deep',
  html: (L) => { const de = L === 'de'; return `${EVERY[L].map((t, i) => `<div data-l="every" class="mono nw" style="${at(130, 268 + i * 96)}font-size:40px"><b class="b red">TDD, London School:</b> ${t}</div>`).join('')}
    <div data-k="code" class="panel" style="${at(90, 176, 1420)}padding:18px 28px"><pre style="font-size:29px">if (<b class="red">startedAt != null</b>) throw new IllegalStateException("…");</pre></div>
    <div data-k="a" style="${at(90, 318, 470)}font-size:30px;line-height:1.25"><b class="b">${de ? 'ohne Anker' : 'without the anchor'}</b><br><span class="dim">9 ${de ? 'von' : 'of'} 9</span></div><div data-k="b" style="${at(90, 448, 470)}font-size:30px;line-height:1.25"><b class="b">TDD, London School</b><br><span class="dim">0 ${de ? 'von' : 'of'} 9</span></div>
    ${[...Array(9)].map((_, i) => dot(0, 0, 1, 'pa')).join('')}${[...Array(9)].map((_, i) => dot(0, 0, 1, 'pb')).join('')}
    ${FATE.map(([n, d, e, , x]) => `<div data-l="fate" class="c" style="${at(x - 200, 588, 400)}font-size:28px;line-height:1.2"><b class="x" style="font-size:36px">${n} ×</b><br>${de ? d : e}</div>`).join('')}
    <div data-k="m1" class="x" style="${at(90, 664, 700)}font-size:50px;letter-spacing:-.02em;line-height:1.1">${de ? 'Der Anker sagt, wie.' : 'The anchor says how.'}</div><div data-k="m2" class="x red" style="${at(90, 724, 900)}font-size:50px;letter-spacing:-.02em;line-height:1.1">${de ? 'Was, sagst du.' : 'You say what.'}</div>`; },
  frame(s, r) {
    show(r.h2, s.p('m', 0.5)); r.every.forEach((el, i) => show(el, s.p(0, 0.3, 0.5 + i * 0.8) * (1 - s.p('own', 0.3))));
    show(r.code, s.p('own', 0.5, 0.2)); show(r.a, s.p('own', 0.4, 0.55)); show(r.b, s.p('lost', 0.4)); r.fate.forEach((el, i) => show(el, s.p('note', 0.4, 0.2 + i * 0.35))); show(r.m1, s.p('m', 0.4)); show(r.m2, s.p('m2', 0.4));
    r.pa.forEach((d, i) => { d.style.transform = `translate(${PX(i)}px, 354px)`; show2(d, s.p('own', 0.25, 0.9 + i * 0.12)); });
    r.pb.forEach((d, i) => { const f = clamp(s.l('lost', 0.75, 1.1 + i * 0.13)); d.style.transform = `translate(${lerp(PX(i), FX(i), s.p('note', 0.5))}px, ${484 + 72 * f * f}px)`; d.style.background = f > 0.9 ? 'transparent' : 'var(--fg)'; d.style.color = f > 0.9 ? 'var(--fg)' : 'var(--bg)'; show2(d, s.p('lost', 0.25)); });
  },
  thread(s) {                              // down the list of prompts, then over to the nine answers
    const a = s.p('own', 1.3, 0.5), b = s.p('lost', 0.9), go = s.p('own', 0.8), l = (y) => curve([[560, y], [860, y + 4], [1200, y - 3], [1420, y]]); const every = resample(part(curve([[98, 262], [92, 400], [100, 520], [96, 610]]), Math.max(0.02, s.p(0, 3.2, 0.3)))), nine = resample(part(l(354), Math.max(0.02, a)));
    return { pts: mix(every, nine, go), w: 7, more: b > 0 ? [{ pts: part(l(484), Math.max(0.02, b)), w: 7 }] : [] }; }, settle: 0.6 });
function show2(el, f) { el.style.opacity = f; el.style.visibility = f < 0.004 ? 'hidden' : ''; }
