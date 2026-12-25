// The end: the button is no longer grey, and the boats drift on.
import { scene, show, at, lerp, ease, clamp, esc } from '../engine.js';
import { curve, part, line } from '../thread.js';
import { FLOOR, GAP } from '../world.js';
import { portal, PORTAL, box, fleet, irons, placeIrons } from './names.js';
import { MAIL } from '../data.js';

scene('mail', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', m = MAIL[L]; return `${portal(L).replace('height:590px', 'height:560px')}
    <div data-k="ok" class="b" style="${at(960, 186, 550)}font-size:29px;line-height:1.3"><span class="mono">202 Accepted</span><br><span class="dim" style="font-weight:400">${esc(m.answer)}</span></div>
    <div data-k="eml" class="panel" style="${at(960, 296, 550, 440)}padding:20px 24px;font-size:22px;line-height:1.36"><div class="mono dim" style="font-size:17.5px;line-height:1.5">To: ${m.to}<br>Date: ${m.date}</div><b class="b" style="display:block;margin:8px 0 10px">Late change: ${esc(m.title)}</b><div>A speaker asks for a change after the deadline.</div><div class="dim" style="margin-top:10px">Old abstract:</div><div>&gt; ${esc(m.old)}</div><div class="dim" style="margin-top:8px">New abstract:</div><div class="b">&gt; ${esc(m.now).replace('280', '<span class="red x">280</span>')}</div></div>`; },
  frame(s, r) {
    show(r.portal, s.p('h', 0.4)); const live = s.p('btn', 0.4); r.btn.style.opacity = 0.35 + 0.65 * live; r.btn.style.background = s.on('btn') ? 'var(--fg)' : 'none'; r.btn.style.color = s.on('btn') ? '#fff' : ''; const c = s.p('chg', 0.5, 0.4); show(r.new, 0); r.num.firstChild.textContent = c > 0.5 ? '280' : '237'; r.num.style.color = c > 0.5 ? 'var(--thread)' : ''; show(r.ok, s.p('save', 0.4, 0.6)); show(r.eml, s.p('mail', 0.5));
  },
  thread(s, r, st) { const n = box(st, r.num), b = box(st, r.btn), y = n.y + n.h + 3, c = s.p('chg', 0.7), v = s.p('save', 1.1), u = [[n.x - 6, y], [n.x + n.w + 6, y]]; if (c <= 0) return { pts: [[-60, 850], [1660, 850]] }; if (v <= 0) return { pts: [[lerp(-60, u[0][0], c), lerp(850, y, c)], [lerp(1660, u[1][0], c), lerp(850, y, c)]], w: 7 }; const q = clamp((v - 0.55) / 0.45), bx = b.x + b.w - 34; return { pts: part([...u, ...curve([[u[1][0], y], [790, y + 1], [bx - 8, y + 22], [bx, y + 90], [bx, b.y - 1]], 14)], 0.16 + 0.84 * clamp(v / 0.6)), more: q > 0 ? [{ pts: part(curve([[b.x + b.w, b.y + b.h / 2], [922, b.y + 10], [936, 520], [934, 300], [950, 206]], 14), Math.max(0.03, q)), w: 7 }] : [], w: 7 }; } });

// ------------------------------------------------------------------ back to the sea
const depth = (s) => lerp(5.6, FLOOR + 9, s.p('k', 4.2, 0)), under = (y) => clamp((2.2 - y) / 6.5);
scene('close', { theme: 'day', deep: (s) => under(depth(s)), settle: 1.6,
  html: (L) => { const de = L === 'de', T = de ? ['Nenne die Methode beim Namen.', 'Schreib auf, was gebaut wird und was fertig heißt.', 'Prüfe auf mehr als einer Ebene.'] : ['Call the method by its name.', 'Write down what to build and what done means.', 'Check on more than one level.']; return `${irons}
    ${T.map((t, i) => `<div data-l="t" class="x" style="${at(90, 600 + i * 66, 1420)}font-size:46px;letter-spacing:-.02em;line-height:1.1">${t}</div>`).join('')}
    <div data-k="take" style="${at(90, 600, 1420)}"><b class="x" style="font-size:50px;letter-spacing:-.02em">rdmueller.github.io/retro-video-demo-new/talk</b><div style="font-size:30px;margin-top:12px" class="dim">${de ? 'Ankerliste und Projektdatei zum Mitnehmen, alle Quellen, das Beispiel als Java-Projekt' : 'the list of anchors, the project file, all sources, the example as a Java project'}</div></div>
    <div data-k="fin" class="x nw" style="${at(90, 752)}font-size:58px;letter-spacing:-.02em;line-height:1.15">${de ? 'Danke für eure Aufmerksamkeit.' : 'Thank you for your attention.'}</div>`; },
  world(s) { const y = depth(s), d = s.p('k', 4.2), away = s.p('h', 7, 0.6); return { T: s.T, deep: under(y), clear: 80 * d, cam: [lerp(2, 2 * GAP, d), y, lerp(25, 68, d)], look: [lerp(2, 2 * GAP, d), lerp(2.2, FLOOR + 2.2, d) - 9 * Math.sin(Math.PI * d), lerp(-6, -2, d)], boats: fleet(s.T, away * 0.75) }; },
  frame(s, r, st) { const k = s.p('take', 0.5); r.t.forEach((el, i) => show(el, s.p(`k${i + 1}`, 0.5) * (1 - k))); show(r.take, k); show(r.fin, s.p('end', 0.3)); placeIrons(st, st.world, r, () => s.p('k', 0.8, 3.2), 1); },
  thread(s, r, st) { const w = st.world, b = box(st, r.fin), d = s.p('k', 3.4, 0.4), surf = Array.from({ length: 100 }, (_, i) => [-60 + i * 17.4, 700 + 16 * Math.sin(i * 0.198 + s.T * 0.7) + 8 * Math.sin(i * 0.43 - s.T * 0.9)]); if (!w || d <= 0) return { pts: surf, w: 10 }; const chain = curve([[-60, w.ringAt(0).y + 60], ...[0, 1, 2, 3, 4].flatMap((j) => { const p = w.ringAt(j); return j ? [[p.x - 95, p.y + 46], [p.x, p.y]] : [[p.x, p.y]]; }), [1660, w.ringAt(4).y + 60]], 14), m = chain.length; return { pts: surf.map((p, j) => { const q = chain[Math.round((j / 99) * (m - 1))]; return [lerp(p[0], q[0], d), lerp(p[1], q[1], d)]; }), w: 10, more: s.p('end', 0.2) > 0 ? [{ pts: part(line(b.x, b.y + b.h + 12, b.x + b.w, b.y + b.h + 12), Math.max(0.03, s.p('end', 1.1, 0.2))), w: 10 }] : [] }; } });
