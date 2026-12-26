// The end: what it is for, and what stays when the boats drift on.
import { scene, show, at, lerp, ease, clamp } from '../engine.js';
import { curve, part, line } from '../thread.js';
import { FLOOR, GAP } from '../world.js';
import { box, fleet, irons, placeIrons, CARGO } from './names.js';
import { gale } from './prologue.js';
import { target } from './things.js';

// ------------------------------------------------------------------ the lighthouse: the question again, with the purpose
// what the 30 answers to "Which rules are missing here?" talk about, without and with the purpose (data/lending, N and Q)
const TALK = { de: [['Schaden', 30], ['Vormerkung', 30], ['Pfand', 30], ['Einweisung', 0]], en: [['damage', 30], ['holds', 30], ['deposit', 30], ['training', 0]] };
const LAMP = [30, -30], TG = [1320, 560];
scene('purpose', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="ask" class="panel mono" style="${at(90, 158, 800)}padding:18px 28px;font-size:30px;line-height:1.4"><div data-k="sent" class="red" style="font-weight:700">Purpose: nobody gets hurt.</div>Which rules are missing here?</div>
    <div data-k="rows" style="inset:0">${TALK[L].map(([t, n], i) => `<div data-l="row" style="${at(90, 330 + i * 66, 900)}display:flex;align-items:center"><span data-l="rt" style="width:240px;font-size:34px">${t}</span>${Array.from({ length: 30 }, (_, j) => `<i data-l="d${i}" style="position:static;width:16px;height:16px;margin-right:5px;border-radius:50%;box-sizing:border-box;border:3px solid var(--fg);${n ? 'background:var(--fg)' : ''}"></i>`).join('')}<b data-l="rn" class="mono" style="font-size:32px;margin-left:14px">${n} / 30</b></div>`).join('')}</div>
    <div data-k="yes" class="x" style="${at(90, 330, 900)}font-size:60px;letter-spacing:-.03em;line-height:1.1">${de ? 'Nur wer damit umgehen kann, darf sie ausleihen.' : 'Only people who know how to use it may borrow it.'}<div style="font-size:34px;font-weight:600;letter-spacing:0;margin-top:20px"><span class="big" style="font-size:76px">30<span class="dim" style="font-size:44px"> / 30</span></span></div></div>
    <div data-k="pt" style="inset:0"><div data-k="tk" style="${at(90, 212, 520)}"><b class="x" style="font-size:88px;letter-spacing:-.035em;line-height:1">Task</b><div style="font-size:38px;margin-top:10px">${de ? 'kannst du abgeben' : 'you can delegate'}</div></div><div data-k="pu" style="${at(90, 420, 620)}"><b class="x red" style="font-size:88px;letter-spacing:-.035em;line-height:1">Purpose</b><div style="font-size:38px;margin-top:10px">${de ? 'bleibt bei dir' : 'stays with you'}</div></div><div class="dim" style="${at(90, 158, 600)}font-size:29px">Avraham Poupko</div></div>${target(...TG)}`; },
  world(s) { const d = s.p('dir', 2.4), y = s.p('y', 2.2), a = lerp(s.T * 0.42, 0, 0), aim = Math.PI * 0.62; return { T: s.T, deep: 1, sun: 0.55 + 0.35 * y, sky: 0.75, fog: [24, 120], swell: 0.8, cam: [2, 4.6, 24], look: [6, 6.2, -20], boats: [[-9, -13, 0.3], [9, -9, -0.4]], cargo: [1, 0], red: 0, light: [19, -26, d > 0 ? lerp(((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), aim + Math.PI * 2, d) : a, 0.34 + 0.2 * y] }; },
  frame(s, r) {
    const y = s.p('y', 0.4), pop = s.p('pop', 0.4), g = 1 - pop; show(r.ask, s.p('h', 0.4) * g); show(r.sent, s.p('sent', 0.4)); r.sent.style.display = s.on('sent') ? '' : 'none'; show(r.rows, s.p('n', 0.3) * (1 - s.p('same', 0.4)));
    r.row.forEach((el, i) => show(el, i < 3 ? s.p('n', 0.3, 0.2 + i * 0.5) : s.p('n0', 0.3))); r.rt[3].style.color = r.rn[3].style.color = 'var(--thread)'; show(r.yes, y * g); show(r.pt, pop); show(r.tk, s.p('task', 0.35)); show(r.pu, s.p('purp', 0.35)); show(r.tg, s.p('h', 0.5) * (1 - 0));
  },
  thread(s) {                              // it still runs past the target; the direction brings it there
    const k = s.p('dir', 2.0), P = []; for (let i = 0; i <= 199; i++) { const u = i / 199, x = lerp(-60, lerp(1660, TG[0], k), u); P.push([x, lerp(790, lerp(850, TG[1], k), ease((u - 0.35) / 0.6)) + gale(u, s.T, 0.05 * (1 - k))]); } return { pts: P, w: 10 };
  } });

// ------------------------------------------------------------------ back to the sea
const depth = (s) => lerp(5.6, FLOOR + 9, s.p('k', 4.2, 0)), under = (y) => clamp((2.2 - y) / 6.5);
scene('close', { theme: 'day', deep: (s) => under(depth(s)), settle: 1.6,
  html: (L) => { const de = L === 'de', T = de ? ['Ersetz eine lange Erklärung durch einen Namen.', 'Schreib ein Wort auf, das bei euch etwas anderes heißt.', 'Bau eine Prüfung für den Fehler, der schon zweimal kam.'] : ['Replace one long explanation with a name.', 'Write down one word that means something else to you.', 'Build a check for the mistake that has happened twice.']; return `${irons}
    <div data-k="top" class="mono red" style="${at(90, 528, 1420)}font-size:34px;font-weight:700"># Purpose: …</div>${T.map((t, i) => `<div data-l="t" class="x" style="${at(90, 592 + i * 64, 1420)}font-size:44px;letter-spacing:-.02em;line-height:1.1"><span class="dim" style="display:inline-block;width:62px">${i + 1}</span>${t}</div>`).join('')}
    <div data-k="sdd" class="x nw" style="${at(90, 588)}font-size:92px;letter-spacing:-.035em;line-height:1.1">Spec-Driven Development</div><div data-k="fw" class="dim b" style="${at(90, 712, 1420)}font-size:46px">${de ? 'Das Framework vielleicht.' : 'The framework, maybe.'} <span data-k="sp" style="color:var(--fg)">${de ? 'Die Spec nicht.' : 'The spec is not.'}</span></div>
    <div data-k="you" class="x" style="${at(90, 600, 1420)}font-size:62px;letter-spacing:-.03em;line-height:1.12">${de ? 'Über dich weiß es nur,<br>was du aufschreibst.' : 'About you, it only knows<br>what you write down.'}</div>
    <div data-k="take" style="${at(90, 600, 1420)}"><b class="x" style="font-size:50px;letter-spacing:-.02em">rdmueller.github.io/retro-video-demo-new/talk</b><div style="font-size:30px;margin-top:12px" class="dim">${de ? 'Ankerliste, Projektdatei, alle Quellen, alle Evals als Code' : 'the list of anchors, the project file, all sources, all evals as code'}</div></div>
    <div data-k="fin" class="x nw" style="${at(90, 752)}font-size:58px;letter-spacing:-.02em;line-height:1.15">${de ? 'Danke für eure Aufmerksamkeit.' : 'Thank you for your attention.'}</div>`; },
  world(s) { const y = depth(s), d = s.p('k', 4.2), away = s.p('h', 7, 0.6); return { T: s.T, deep: under(y), clear: 80 * d, cam: [lerp(2, 2 * GAP, d), y, lerp(25, 68, d)], look: [lerp(2, 2 * GAP, d), lerp(2.2, FLOOR + 2.2, d) - 9 * Math.sin(Math.PI * d), lerp(-6, -2, d)], boats: fleet(s.T, away * 0.75), cargo: CARGO }; },
  frame(s, r, st) {
    const k = s.p('take', 0.5), m = s.p('mon', 0.4), y = s.p('next', 0.4); show(r.sdd, s.p('dead', 0.4) * (1 - m) * (s.on('live') ? 1 : 0.55)); show(r.fw, s.p('boat', 0.4) * (1 - m)); show(r.sp, s.p('live', 0.4)); r.t.forEach((el, i) => show(el, s.p(`k${i + 1}`, 0.5) * (1 - y))); show(r.top, s.p('why', 0.5) * (1 - y)); show(r.you, s.p('you', 0.4) * (1 - k)); show(r.take, k); show(r.fin, s.p('end', 0.3)); placeIrons(st, st.world, r, () => s.p('k', 0.8, 3.2), 1);
  },
  thread(s, r, st) {                       // the strike through the title sinks and becomes its underline; at the end the thanks from the opening get one
    const w = st.world, b = box(st, r.fin), t = box(st, r.sdd), off = 1 - s.p('mon', 0.4), sy = lerp(t.y + t.h * 0.56, t.y + t.h + 2, s.p('live', 0.5)), more = []; if (s.p('dead', 0.1) > 0 && off > 0) more.push({ pts: part(line(t.x, sy, t.x + t.w, sy), Math.max(0.03, s.p('dead', 0.7, 0.5))), w: 12, a: s.p('dead', 0.2, 0.5) * off }); if (s.p('end', 0.2) > 0) more.push({ pts: part(line(b.x, b.y + b.h + 12, b.x + b.w, b.y + b.h + 12), Math.max(0.03, s.p('end', 1.1, 0.2))), w: 10 });
    const d = s.p('k', 3.4, 0.4), surf = Array.from({ length: 100 }, (_, i) => [-60 + i * 17.4, 700 + 16 * Math.sin(i * 0.198 + s.T * 0.7) + 8 * Math.sin(i * 0.43 - s.T * 0.9)]); if (!w || d <= 0) return { pts: surf, w: 10 }; const chain = curve([[-60, w.ringAt(0).y + 60], ...[0, 1, 2, 3, 4].flatMap((j) => { const p = w.ringAt(j); return j ? [[p.x - 95, p.y + 46], [p.x, p.y]] : [[p.x, p.y]]; }), [1660, w.ringAt(4).y + 60]], 14), m = chain.length; return { pts: surf.map((p, j) => { const q = chain[Math.round((j / 99) * (m - 1))]; return [lerp(p[0], q[0], d), lerp(p[1], q[1], d)]; }), w: 10, more }; } });
