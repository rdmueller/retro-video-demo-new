// Act 1: names outlast tools.
import { scene, show, at, lerp, ease, clamp, out, esc } from '../engine.js';
import { line, curve, part, mix, resample } from '../thread.js';
import { FLOOR, GAP } from '../world.js';
import { STRIPS, MODELS, PROMPTS } from '../data.js';

const BOATS = ['Spec Kit', 'OpenSpec', 'BMAD', 'Kiro'], B0 = [[-10.5, -6, 0.5], [-2.2, -11, -0.35], [6.2, -4.5, 0.25], [14.5, -10, -0.5]];
const IRONS = [['1976', 'Fagan Inspection', 'IBM Systems Journal'], ['2000', 'Use Cases, Cockburn', 'Writing Effective Use Cases'], ['2005', 'arc42', 'Starke, Hruschka'], ['2009', 'TDD, London School', 'Freeman, Pryce'], ['2011', 'ADR, Nygard', 'Michael Nygard']];
export const fleet = (T, away = 0) => B0.map(([x, z, r], i) => [x + 0.55 * Math.sin(T * 0.13 + i * 1.9) + away * (9 + i * 5) * (i % 2 ? 1 : -1), z + 0.4 * Math.sin(T * 0.17 + i) - away * (14 + i * 6), r + away * 0.9]);
export const irons = `<div data-k="irons" style="inset:0">${IRONS.map(([y, n, b]) => `<div data-l="iron" class="abs nw" style="left:0;top:0"><b class="x" style="font-size:64px;letter-spacing:-.03em;line-height:1">${y}</b><br><b class="b" style="font-size:32px">${n}</b><br><span class="dim" style="font-size:23px">${b}</span></div>`).join('')}</div>`;
export function placeIrons(st, w, r, seen, all) { r.iron.forEach((el, i) => { if (!w) { el.style.transform = `translate(${100 + i * 300}px, 420px)`; show(el, seen(i)); return; } const p = w.ringAt(i); el.style.transform = `translate(${p.x + lerp(92, -56, all)}px, ${p.y + lerp(10, -172, all)}px) scale(${lerp(1, 0.8, all)})`; el.style.transformOrigin = '0 0'; show(el, seen(i) * (p.d > 0 && p.x > -300 && p.x < 1540 ? 1 : 0)); }); }

// where the camera is on its way from the boats to the anchors
const track = (s) => { let k = 0; for (let i = 2; i <= 5; i++) k += s.p(`a${i}`, 1.6, -0.5); return k; };
const depth = (s) => lerp(5.6, FLOOR + 6.6, s.p('dive', 4.2)), under = (y) => clamp((2.2 - y) / 6.5);
scene('sea', { theme: 'day', deep: (s) => under(depth(s)),
  html: () => `${BOATS.map((n) => `<b data-l="boat" class="x nw" style="left:0;top:0;font-size:38px;letter-spacing:-.01em">${n}</b>`).join('')}${irons}`,
  world(s) {
    const T = s.T, d = s.p('dive', 4.2), k = track(s), all = s.p('book', 2.6), y = depth(s), x = lerp(2, k * GAP + 3.6, ease(d));
    return { T, deep: under(y), clear: 80 * all, cam: [lerp(x, 2 * GAP, all), lerp(y, FLOOR + 9, all), lerp(lerp(25, 17.5, d), 68, all)], look: [lerp(x + lerp(0, 0.4, d), 2 * GAP, all), lerp(lerp(2.2, FLOOR + 5.2, d), FLOOR + 6.2, all) - 9 * Math.sin(Math.PI * d) , lerp(-6, -2, d)], boats: fleet(T) };
  },
  frame(s, r, st) {
    const w = st.world, up = 1 - s.p('dive', 0.5); r.boat.forEach((el, i) => { const p = w ? w.boatAt(i) : { x: 200 + i * 340, y: 480 }; el.style.transform = `translate(${p.x}px, ${p.y - 40}px) translateX(-50%)`; show(el, s.p(`n${i + 1}`, 0.4) * up); });
    const all = s.p('book', 2.6); placeIrons(st, w, r, (i) => s.p(`a${i + 1}`, 0.6) * (all > 0 ? 1 : clamp(1.25 - Math.abs(track(s) - i) * 1.25)), all);
  },
  thread(s, r, st) {                       // it lies on the water, then runs down to the anchor
    const w = st.world, d = s.p('dive', 1.7), k = track(s), all = s.p('book', 2.6), surf = Array.from({ length: 60 }, (_, i) => [-60 + i * 29.2, 700 + 16 * Math.sin(i * 0.33 + s.T * 0.7) + 8 * Math.sin(i * 0.71 - s.T * 0.9)]); if (!w) return { pts: surf };
    const i = Math.min(3, Math.floor(k)), a = w.ringAt(i), b = w.ringAt(i + 1), f = ease(k - i), x = lerp(a.x, b.x, f), y = lerp(a.y, b.y, f), down = curve([[1680, 150], [lerp(x, 1680, 0.62), y * 0.62 + 40], [x + 150, y - 34], [x, y]], 20), n = down.length;
    const chain = curve([[-60, w.ringAt(0).y + 60], ...[0, 1, 2, 3, 4].flatMap((j) => { const p = w.ringAt(j); return j ? [[p.x - 95, p.y + 46], [p.x, p.y]] : [[p.x, p.y]]; }), [1660, w.ringAt(4).y + 60]], 14);
    const A = surf.map((p, j) => { const q = down[Math.round((j / 59) * (n - 1))]; return [lerp(p[0], q[0], d), lerp(p[1], q[1], d)]; }), m = chain.length; return { pts: A.map((p, j) => { const q = chain[Math.round((j / 59) * (m - 1))]; return [lerp(p[0], q[0], all), lerp(p[1], q[1], all)]; }), w: 10 };
  } });

// ------------------------------------------------------------------ the example: a portal, a sentence, a button
export const PORTAL = {
  de: { head: 'Mein Vortrag', title: 'Vom Spec zum Feature: Spec-Driven Agentic Coding mit semantischen Ankern', before: '… „Best Practices“ nicht: Darunter versteht jeder etwas anderes. ', sent: ['Ich pflege einen offenen Katalog mit ', ' solcher Anker.'], after: ' Der Vortrag zeigt einen vollständigen Workflow, der darauf aufbaut. …', due: 'Einreichschluss: 14. September 2026', btn: 'Abstract bearbeiten', state: 'eingereicht' },
  en: { head: 'My talk', title: 'From Spec to Feature: Spec-Driven Agentic Coding with Semantic Anchors', before: '… “Best practices” doesn’t: everyone means something different by it. ', sent: ['I maintain an open catalogue of ', ' such anchors.'], after: ' The talk shows a complete workflow built on them. …', due: 'Deadline: 30 October 2026', btn: 'Edit abstract', state: 'submitted' },
};
export const portal = (L) => { const p = PORTAL[L]; return `<div data-k="portal" class="panel" style="${at(90, 176, 830, 590)}padding:30px 38px">
    <div style="display:flex;justify-content:space-between;font-size:22px"><b class="b">${p.head}</b><span class="dim">${p.state}</span></div>
    <div data-k="talk" class="x" style="font-size:35px;line-height:1.16;margin-top:18px;letter-spacing:-.01em">${p.title}</div>
    <div data-k="text" style="font-size:27px;line-height:1.4;margin-top:22px">${p.before}<div data-k="sent" class="b nw" style="font-size:29px;margin:52px 0 30px">${p.sent[0]}<span data-k="num" style="position:relative;display:inline-block">237<b data-k="new" class="x red" style="position:absolute;left:50%;top:-46px;font-size:48px;line-height:1;transform:translateX(-50%)">280</b></span>${p.sent[1]}</div>${p.after}</div>
    <div class="abs dim" style="left:38px;bottom:42px;font-size:22px">${p.due}</div><div data-k="btn" class="abs b" style="right:38px;bottom:30px;padding:12px 24px;border-radius:5px;font-size:25px;border:2px solid currentColor">${p.btn}</div></div>`; };
export const box = (st, el) => { const a = el.getBoundingClientRect(), b = st.box.getBoundingClientRect(), k = b.width / 1600; return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, w: a.width / k, h: a.height / k }; };
const arm = (a, b) => Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t, q = (p0, p1, p2, p3) => u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; return [q(950, 1020, 985, 1048), q(a, a, b, b)]; }); // one arm of the fork, from height a to height b
scene('case', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de', name = `<div data-k="name" class="x" style="${at(90, 372, 1420)}font-size:128px;letter-spacing:-.035em;line-height:1">TDD, London School</div>`, rule = (k, y, a, b) => `<div data-k="${k}" style="${at(1070, y, 450)}"><span class="dim" style="font-size:26px">${a}</span><br><b class="x" style="font-size:40px;line-height:1.12;letter-spacing:-.015em">${b}</b></div>`; return `${name}${portal(L)}
    ${rule('f1', 300, de ? 'Vor der Frist' : 'Before the deadline', de ? 'sofort speichern' : 'save at once')}${rule('f2', 486, de ? 'Nach der Frist' : 'After the deadline', de ? 'Antrag stellen,<br>Komitee per Mail informieren' : 'store a request,<br>mail the committee')}`; },
  frame(s, r) {
    show(r.h2, s.p('portal', 0.5, 0.3)); show(r.name, s.p(0, 0.4, 0.2) * (1 - s.p('portal', 0.3))); show(r.portal, s.p('portal', 0.5, 0.2)); show(r.talk, s.p('talk', 0.4) * 0.999 + 0.001); show(r.text, s.p('talk', 0.5, 0.4)); show(r.new, s.p('now', 0.35)); r.sent.style.color = s.on('sent') ? '' : 'inherit';
    const g = s.p('grey', 0.25); r.btn.style.opacity = lerp(1, 0.32, g); r.btn.style.background = s.on('btn') && !g ? 'rgba(255,255,255,.12)' : 'none'; const e = s.e('grey'); r.btn.style.transform = `translateX(${e > 0 && e < 0.5 ? Math.sin(e * 38) * 7 * (1 - e * 2) : 0}px)`; show(r.f1, s.p('f1', 0.5)); show(r.f2, s.p('f2', 0.5));
  },
  thread(s, r, st) {                       // under the number, over to the two rules
    const n = box(st, r.num), y = n.y + n.h + 3, a = s.p('sent', 0.8), w = s.p('want', 1.1), idle = [[-60, 850], [1660, 850]], under = [[n.x - 6, y], [n.x + n.w + 6, y]]; if (w <= 0) return { pts: a <= 0 ? idle : [[lerp(-60, under[0][0], a), lerp(850, y, a)], [lerp(1660, under[1][0], a), lerp(850, y, a)]], w: lerp(9, 7, a) };
    const f = part([...curve([[n.x - 6, y], [n.x + n.w + 6, y], [950, y + 6]]), ...arm(y + 6, 352)], clamp(0.12 + w * 0.88)), b = s.p('f2', 0.7), more = b > 0 ? [{ pts: part(arm(y + 6, 538), Math.max(0.05, b)), w: 7 }] : []; return { pts: f, w: 7, more };
  } });

// ------------------------------------------------------------------ the strips: what came first?
const SY = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => 318 + i * 42 + Math.floor(i / 3) * 22), SX = { l: 260, r: 960 }, SK = 2.1;
const strip = (s, x, y) => { let q = 0, h = ''; for (const [, a, n] of s.matchAll(/([tc])(\d+)/g)) { h += `<rect x="${(q * SK).toFixed(1)}" y="0" width="${Math.max(0.8, n * SK - 0.6).toFixed(1)}" height="30" fill="var(--${a === 't' ? 'thread' : 'code'})"/>`; q += Number(n); } return `<svg data-l="S" class="abs" style="left:${x}px;top:${y}px" width="640" height="30">${h}</svg>`; };
const first = (s) => { let q = 0; for (const [, a, n] of s.matchAll(/([tc])(\d+)/g)) { if (a === 't') return q; q += Number(n); } return q; };
const strips = (left, right, L) => `${['l', 'r'].map((g) => { const k = g === 'l' ? left : right; return `<div data-k="p${g}" class="mono" style="${at(SX[g], 206, 620)}font-size:25px;line-height:1.3;height:76px;display:flex;align-items:end">${PROMPTS[k]}</div><div data-k="g${g}" style="inset:0">${STRIPS[k].map((s, i) => strip(s, SX[g], SY[i])).join('')}</div>`; }).join('')}
  <div data-k="mod" style="inset:0">${MODELS.map((m, i) => `<span class="abs dim" style="left:90px;top:${SY[i * 3] + 39}px;font-size:25px">${m}</span>`).join('')}</div>
  <div data-k="leg" class="dim" style="${at(600, 742, 300)}font-size:24px"><i style="display:inline-block;width:34px;height:18px;background:var(--code);margin-right:10px"></i>Code<i style="display:inline-block;width:34px;height:18px;background:var(--thread);margin:0 10px 0 36px"></i>Tests</div>`;
const grow = (list, f) => list.forEach((el, i) => { el.style.clipPath = `inset(0 ${(1 - clamp(f * 1.7 - i * 0.078)) * 100}% 0 0)`; });
const through = (k, g) => STRIPS[k].map((s, i) => [SX[g] + first(s) * SK - 3, SY[i] + 15]);
scene('ab', { theme: 'deep', over: true, halo: true, html: (L) => `${strips('A', 'B', L)}<div data-k="how" class="b" style="${at(986, 742, 550)}font-size:30px">${L === 'de' ? 'von außen nach innen, mit Mocks' : 'from the outside in, with mocks'}</div>`,
  frame(s, r) { show(r.mod, s.p('task', 0.5, 0.3)); show(r.pl, s.p('a', 0.4)); show(r.pr, s.p('b', 0.4)); show(r.leg, s.p('leg', 0.4)); show(r.gl, s.on('strA') ? 1 : 0); show(r.gr, s.on('strB') ? 1 : 0); grow(r.S.slice(0, 9), s.l('strA', 2.0)); grow(r.S.slice(9), s.l('strB', 2.0)); show(r.how, s.p('how', 0.4)); },
  thread(s) {                              // it runs through the first test of every answer
    const a = s.p('obsA', 1.2), b = s.p('strB', 1.4, 0.8), A = through('A', 'l'), B = through('B', 'r'), idle = [[-60, 850], [1660, 850]]; if (a <= 0) return { pts: idle };
    const more = b > 0 ? [{ pts: part([[SX.r - 3, 290], ...B, [SX.r - 3, 760]], Math.max(0.03, b)), w: 8 }] : [], way = [[A[0][0], 290], ...A, [A[8][0], 760]]; return { pts: part(way, Math.max(0.02, a)), w: 8, more };
  }, settle: 0.7 });
scene('bp', { theme: 'deep', over: true, halo: true, html: (L) => strips('C', 'B', L),
  frame(s, r) { show(r.mod, 1); show(r.leg, 1); show(r.pl, s.p('c', 0.4)); show(r.pr, 0.55); show(r.gr, 0.55); show(r.gl, s.on('strC') ? 1 : 0); grow(r.S.slice(0, 9), s.l('strC', 2.0)); },
  thread(s) { const C = through('C', 'l'), B = through('B', 'r'), a = s.p('none', 1.2); return { pts: part([[SX.r - 3, 290], ...B, [SX.r - 3, 760]], 1), w: 8, more: a > 0 ? [{ pts: part([[C[0][0], 290], ...C, [C[8][0], 760]], Math.max(0.02, a)), w: 8 }] : [] }; }, settle: 0.7 });

// ------------------------------------------------------------------ three criteria
const dot = (x, y, full, l = 'dot', t = '') => `<i data-l="${l}" class="abs" style="left:${x - 17}px;top:${y - 17}px;width:34px;height:34px;border-radius:50%;border:3px solid var(--fg);${full ? 'background:var(--fg);' : ''}font:700 16px/28px 'Mono';font-style:normal;text-align:center;color:${full ? 'var(--bg)' : 'var(--fg)'}">${t}</i>`;
scene('crit', { theme: 'deep',
  html: (L) => { const de = L === 'de', row = (k, y, w, sub) => `<div data-k="${k}" style="${at(150, y, 430)}"><b class="x" style="font-size:58px;letter-spacing:-.025em;line-height:1">${w}</b><div class="dim" style="font-size:26px;margin-top:8px">${sub}</div></div>`; return `
    ${row('p1', 186, de ? 'präzise' : 'precise', de ? 'ein bestimmtes Werk' : 'one particular work')}${row('p2', 356, de ? 'reich' : 'rich', de ? 'eine ganze Methode' : 'a whole method')}${row('p3', 526, de ? 'konsistent' : 'consistent', de ? 'alle verstehen dasselbe' : 'everyone understands the same')}
    <div data-k="e1" style="${at(640, 190, 870)}font-size:30px;line-height:1.35">TDD, London School<br><span class="dim">Freeman, Pryce:<br>Growing Object-Oriented Software, Guided by Tests</span></div>
    <div data-k="e2" style="${at(640, 356, 870)}font-size:30px"><div class="abs nw">Working Backwards</div>${[0, 1, 2, 3, 4, 5].map((i) => dot(452 + i * 46, 20, 1, 'd1')).join('')}<span class="abs nw dim" style="left:0;top:58px">${de ? 'ohne den Namen' : 'without the name'}</span>${[0, 1, 2, 3, 4, 5].map((i) => dot(452 + i * 46, 78, 0, 'd0')).join('')}<span class="abs nw dim" style="left:740px;top:22px;font-size:22px;line-height:1.2">${de ? 'mit Presse-<br>mitteilung' : 'with a press<br>release'}</span></div>
    <div data-k="e3" style="${at(640, 526, 870)}font-size:30px;line-height:1.35"><b class="b">CERC</b> <span class="dim">${de ? 'gemeint' : 'meant'}:</span> Crisis and Emergency Risk Communication<br><span data-k="ind"><span class="dim">${de ? 'verstanden' : 'understood'}:</span> Central Electricity Regulatory Commission</span></div>
    <div data-k="q" class="panel mono" style="${at(150, 700, 1360)}padding:18px 26px;font-size:28px">What concepts do you associate with “…”?</div>`; },
  frame(s, r) { for (const k of ['p1', 'p2', 'p3']) show(r[k], s.p(k, 0.4)); show(r.e1, s.p('p1', 0.4, 0.8)); show(r.e2, s.p('wb', 0.3)); r.d1.forEach((d, i) => show(d, s.p('wb', 0.2, 2.2 + i * 0.12))); r.d0.forEach((d, i) => show(d, s.p('wb0', 0.2, i * 0.1))); show(r.e3, s.p('cerc', 0.4)); show(r.ind, s.p('india', 0.4)); show(r.q, s.p('test', 0.5)); },
  thread(s) { const k = 0.02 + 0.33 * s.p('p1', 0.8) + 0.3 * s.p('p2', 0.8) + 0.35 * s.p('p3', 0.8); return { pts: part([[100, 180], [100, 640]], k), w: 9 }; } });

// ------------------------------------------------------------------ pearls on a string: the check that got lost
const PX = (i) => 620 + i * 84;
const EVERY = { de: ['Bau das und schreib Tests.', 'Räum den Code auf.', 'Schreib die Doku.', 'Koch Kaffee.'], en: ['Build this and write tests.', 'Clean up the code.', 'Write the docs.', 'Make coffee.'] };
scene('limit', { theme: 'deep',
  html: (L) => { const de = L === 'de'; return `${EVERY[L].map((t, i) => `<div data-l="every" class="mono nw" style="${at(130, 268 + i * 96)}font-size:40px"><b class="b red">TDD, London School:</b> ${t}</div>`).join('')}
    <div data-k="code" class="panel" style="${at(90, 176, 1420)}padding:18px 28px"><pre style="font-size:25px">if (!talk.<b class="red">speakerId</b>().equals(<b class="red">speakerId</b>)) {</pre></div>
    <div data-k="a" style="${at(90, 318, 470)}font-size:30px;line-height:1.25"><b class="b">${de ? 'ohne Anker' : 'without the anchor'}</b><br><span class="dim">9 ${de ? 'von' : 'of'} 9</span></div><div data-k="b" style="${at(90, 448, 470)}font-size:30px;line-height:1.25"><b class="b">TDD, London School</b><br><span class="dim">3 ${de ? 'von' : 'of'} 9</span></div>
    ${[...Array(9)].map((_, i) => dot(0, 0, 1, 'pa')).join('')}${[...Array(9)].map((_, i) => dot(0, 0, 1, 'pb')).join('')}
    <div data-k="open" class="dim" style="${at(860, 590, 660)}font-size:28px">${de ? 'offene Fragen am Ende der Antwort' : 'open points at the end of the answer'}</div>
    <div data-k="m1" class="x" style="${at(90, 664, 700)}font-size:50px;letter-spacing:-.02em;line-height:1.1">${de ? 'Der Anker sagt, wie.' : 'The anchor says how.'}</div><div data-k="m2" class="x red" style="${at(90, 724, 900)}font-size:50px;letter-spacing:-.02em;line-height:1.1">${de ? 'Was, sagst du.' : 'You say what.'}</div>`; },
  frame(s, r) {
    show(r.h2, s.p('m', 0.5)); r.every.forEach((el, i) => show(el, s.p(0, 0.3, 0.5 + i * 0.8) * (1 - s.p('own', 0.3))));
    show(r.code, s.p('own', 0.5, 0.2)); show(r.a, s.p('own', 0.4, 0.55)); show(r.b, s.p('lost', 0.4)); show(r.open, s.p('note', 0.5)); show(r.m1, s.p('m', 0.4)); show(r.m2, s.p('m2', 0.4));
    r.pa.forEach((d, i) => { d.style.transform = `translate(${PX(i)}px, 354px)`; show2(d, s.p('own', 0.25, 0.9 + i * 0.12)); });
    r.pb.forEach((d, i) => { const f = i < 3 ? 0 : clamp(s.l('lost', 0.75, 1.1 + (i - 3) * 0.13)); d.style.transform = `translate(${PX(i)}px, ${484 + 72 * f * f}px)`; d.style.background = i > 2 && f > 0.9 ? 'transparent' : 'var(--fg)'; d.style.color = i > 2 && f > 0.9 ? 'var(--fg)' : 'var(--bg)'; show2(d, s.p('lost', 0.25)); });
  },
  thread(s) {                              // down the list of prompts, then over to the nine answers
    const a = s.p('own', 1.3, 0.5), b = s.p('lost', 0.9), go = s.p('own', 0.8), l = (y) => curve([[560, y], [860, y + 4], [1200, y - 3], [1420, y]]); const every = resample(part(curve([[98, 262], [92, 400], [100, 520], [96, 610]]), Math.max(0.02, s.p(0, 3.2, 0.3)))), nine = resample(part(l(354), Math.max(0.02, a)));
    return { pts: mix(every, nine, go), w: 7, more: b > 0 ? [{ pts: part(l(484), Math.max(0.02, b)), w: 7 }] : [] }; }, settle: 0.6 });
function show2(el, f) { el.style.opacity = f; el.style.visibility = f < 0.004 ? 'hidden' : ''; }
