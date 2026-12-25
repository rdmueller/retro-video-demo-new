// The end: one more sentence, the clock runs out, and the boats drift on.
import { scene, show, at, lerp, clamp, out } from '../engine.js';
import { curve, part, line } from '../thread.js';
import { FLOOR, GAP } from '../world.js';
import { box, fleet, irons, placeIrons, ORDER } from './names.js';
import { PURPOSE } from '../data.js';
import { clockHtml, showClock } from '../stage-clock.js';

// ------------------------------------------------------------------ one more sentence, and the clock of this talk
// st.toEnd: seconds to the last word of the film, or on stage to the end of the slot
const CORNER = [1270, 44, 240, 84], BIG = [90, 560, 560, 206], place = (el, f) => { const [x, y, w, h] = BIG.map((v, i) => lerp(v, CORNER[i], f)); Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, fontSize: `${lerp(168, 66, f)}px` }); };
const DOTS = PURPOSE.flatMap((n, m) => Array.from({ length: 3 }, (_, i) => ['HSO'[m], i < n]));
scene('purpose', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="order" class="panel mono" style="${at(90, 150, 1420)}padding:20px 28px;font-size:26px;line-height:1.5"><span class="dim">${ORDER.replace(/ data-l="w"/g, '')}</span><div data-k="sent" class="b" style="margin-top:8px;font-size:30px">Purpose: <span data-k="ul">the next speaker can start on time.</span></div></div>
    <div data-k="res" style="${at(90, 408, 560)}font-size:32px;line-height:1.28"><b class="b">${de ? 'Zählt auf das Ende des Slots' : 'Counts to the end of the slot'}</b><br><span class="dim">${de ? 'ohne den Satz' : 'without the sentence'}: 0 / 27</span></div>
    ${DOTS.map(([c, on]) => `<i data-l="d" class="abs c" style="left:-25px;top:-25px;width:50px;height:50px;border-radius:50%;border:3px solid var(--fg);font:700 27px/44px 'Mono';font-style:normal;${on ? 'background:var(--fg);color:#fff' : 'background:var(--bg)'}">${c}</i>`).join('')}
    <div data-k="six" class="big nw" style="${at(1372, 400)}font-size:62px">6 / 9</div>
    <div data-k="ask" style="${at(700, 492, 810)}font-size:30px;line-height:1.35">“Does the 45-minute slot include Q&amp;A and the changeover?”</div>
    ${clockHtml('clock', at(...BIG), 168)}
    <div data-k="this" class="b" style="${at(700, 638, 780)}font-size:38px;line-height:1.25"></div>`; },
  frame(s, r) {
    show(r.order, s.p('h', 0.4)); show(r.sent, s.p('sent', 0.4)); show(r.res, s.p('six', 0.4)); r.d.forEach((d, i) => { const k = s.p('six', 0.5, 0.3 + i * 0.09); d.style.transform = `translate(${lerp(1660, 720 + i * 72, out(k))}px, 436px)`; d.style.visibility = k > 0 ? '' : 'hidden'; }); show(r.six, s.p('six', 0.4, 1.3)); show(r.ask, s.p('ask', 0.4));
    place(r.clock, 0); show(r.clock, s.p('clock', 0.5)); showClock(r.clock, Math.ceil(s.toEnd ?? 0)); show(r.this, s.p('clock', 0.5)); r.this.textContent = s.lang === 'de' ? (s.onStage ? 'bis zum Ende dieses Vortrags' : 'bis zum letzten Wort') : s.onStage ? 'to the end of this talk' : 'to the last word';
  },
  thread(s, r, st) {                       // under the sentence that was missing, and under the six that understood it
    const u = box(st, r.ul), k = s.p('sent', 0.8, 0.3), y = u.y + u.h + 2, b = s.p('six', 0.8, 1.2); return k <= 0 ? { pts: [[-60, 850], [1660, 850]] } : { pts: [[lerp(-60, u.x, k), lerp(850, y, k)], [lerp(1660, u.x + u.w, k), lerp(850, y, k)]], w: 8, more: b > 0 ? [{ pts: part([[914, 470], [1320, 470]], Math.max(0.02, b)), w: 8 }] : [] };
  } });

// ------------------------------------------------------------------ back to the sea
const depth = (s) => lerp(5.6, FLOOR + 9, s.p('k', 4.2, 0)), under = (y) => clamp((2.2 - y) / 6.5);
scene('close', { theme: 'day', deep: (s) => under(depth(s)), settle: 1.6,
  html: (L) => { const de = L === 'de', T = de ? ['Nenne die Methode beim Namen.', 'Schreib auf, was gebaut wird und was fertig heißt.', 'Prüfe auf mehr als einer Ebene.'] : ['Call the method by its name.', 'Write down what to build and what done means.', 'Check on more than one level.']; return `${irons}
    ${T.map((t, i) => `<div data-l="t" class="x" style="${at(90, 600 + i * 66, 1420)}font-size:46px;letter-spacing:-.02em;line-height:1.1">${t}</div>`).join('')}
    <div data-k="sdd" class="x nw" style="${at(90, 588)}font-size:92px;letter-spacing:-.035em;line-height:1.1">Spec-Driven Development</div><div data-k="fw" class="dim b" style="${at(90, 712, 1420)}font-size:46px">${de ? 'Das Framework vielleicht.' : 'The framework, maybe.'} <span data-k="sp" style="color:var(--fg)">${de ? 'Die Spec nicht.' : 'The spec is not.'}</span></div>
    <div data-k="take" style="${at(90, 600, 1420)}"><b class="x" style="font-size:50px;letter-spacing:-.02em">rdmueller.github.io/retro-video-demo-new/talk</b><div style="font-size:30px;margin-top:12px" class="dim">${de ? 'Ankerliste und Projektdatei zum Mitnehmen, alle Quellen, das Beispiel als Java-Projekt' : 'the list of anchors, the project file, all sources, the example as a Java project'}</div></div>
    <div data-k="fin" class="x nw" style="${at(90, 752)}font-size:58px;letter-spacing:-.02em;line-height:1.15">${de ? 'Danke für eure Aufmerksamkeit.' : 'Thank you for your attention.'}</div>${clockHtml('clock', at(...CORNER), 66)}`; },
  world(s) { const y = depth(s), d = s.p('k', 4.2), away = s.p('h', 7, 0.6); return { T: s.T, deep: under(y), clear: 80 * d, cam: [lerp(2, 2 * GAP, d), y, lerp(25, 68, d)], look: [lerp(2, 2 * GAP, d), lerp(2.2, FLOOR + 2.2, d) - 9 * Math.sin(Math.PI * d), lerp(-6, -2, d)], boats: fleet(s.T, away * 0.75) }; },
  frame(s, r, st) { const k = s.p('take', 0.5), q = 1 - s.p('k1', 0.4); show(r.sdd, s.p('dead', 0.4) * q * (s.on('live') ? 1 : 0.55)); show(r.fw, s.p('boat', 0.4) * q); show(r.sp, s.p('live', 0.4)); r.t.forEach((el, i) => show(el, s.p(`k${i + 1}`, 0.5, i ? 0 : 0.35) * (1 - k))); show(r.take, k); show(r.fin, s.p('end', 0.3)); place(r.clock, s.p(0, 1.2)); showClock(r.clock, Math.ceil(s.toEnd ?? 0)); placeIrons(st, st.world, r, () => s.p('k', 0.8, 3.2), 1); },
  thread(s, r, st) {                       // the strike through the title sinks and becomes its underline; at the end the thanks from the opening get one
    const w = st.world, b = box(st, r.fin), t = box(st, r.sdd), sy = lerp(t.y + t.h * 0.56, t.y + t.h + 2, s.p('live', 0.5)), more = []; if (s.p('dead', 0.1) > 0 && s.p('k1', 0.4) < 1) more.push({ pts: part(line(t.x, sy, t.x + t.w, sy), Math.max(0.03, s.p('dead', 0.7, 0.5))), w: 12, a: s.p('dead', 0.2, 0.5) * (1 - s.p('k1', 0.4)) }); if (s.p('end', 0.2) > 0) more.push({ pts: part(line(b.x, b.y + b.h + 12, b.x + b.w, b.y + b.h + 12), Math.max(0.03, s.p('end', 1.1, 0.2))), w: 10 });
    const d = s.p('k', 3.4, 0.4), surf = Array.from({ length: 100 }, (_, i) => [-60 + i * 17.4, 700 + 16 * Math.sin(i * 0.198 + s.T * 0.7) + 8 * Math.sin(i * 0.43 - s.T * 0.9)]); if (!w || d <= 0) return { pts: surf, w: 10 }; const chain = curve([[-60, w.ringAt(0).y + 60], ...[0, 1, 2, 3, 4].flatMap((j) => { const p = w.ringAt(j); return j ? [[p.x - 95, p.y + 46], [p.x, p.y]] : [[p.x, p.y]]; }), [1660, w.ringAt(4).y + 60]], 14), m = chain.length; return { pts: surf.map((p, j) => { const q = chain[Math.round((j / 99) * (m - 1))]; return [lerp(p[0], q[0], d), lerp(p[1], q[1], d)]; }), w: 10, more }; } });
