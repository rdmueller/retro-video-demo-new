import { scene, show, at, lerp, ease, clamp, out } from '../engine.js';
import { line, curve, part } from '../thread.js';
import { waveY as waveAt } from '../world.js';

// the start page: the thread alone
scene('boot', { theme: 'day', untitled: true, thread: (s) => ({ pts: curve([[-80, 850], [330, 838], [740, 848], [1130, 850], [1400, 790], [1490, 650], [1440, 500], [1300, 430], [1230, 310], [1300, 200], [1430, 215], [1450, 340], [1330, 440], [1190, 420], [1130, 250], [1230, 90], [1420, -40]]), w: 16, sway: 10 }) });

// ------------------------------------------------------------------ the calendar
// days are counted from 14 September 2026, the day the JavaLand call for papers closed
const X0 = 190, PX = 5.8, day = (d) => X0 + d * PX;
const MONTHS = [['Sep', -13], ['Okt', 17, 'Oct'], ['Nov', 48], ['Dez', 78, 'Dec'], ['Jan', 109], ['Feb', 140], ['Mär', 168, 'Mar'], ['Apr', 199], ['Mai', 229, 'May']];
const Y = 500;
scene('open', { theme: 'day',
  html: (L) => {
    const de = L === 'de', pin = (k, d, y, a, b, up = true) => `<div data-k="${k}" style="${at(day(d), 0)}"><i class="abs" style="left:-1px;top:${up ? y + 84 : Y}px;width:3px;height:${up ? Y - y - 84 : y - Y}px;background:var(--fg)"></i><div class="abs nw" style="left:0;top:${y}px"><b class="b" style="font-size:30px">${a}</b><br><span class="dim" style="font-size:28px">${b}</span></div></div>`;
    return `<div data-k="axis" style="inset:0">${MONTHS.map(([m, d, en]) => `<span class="abs dim mono" style="left:${day(d) + 6}px;top:${Y + 18}px;font-size:26px">${de ? m : en || m}</span><i class="abs" style="left:${day(d)}px;top:${Y - 2}px;width:2px;height:22px;background:var(--dim)"></i>`).join('')}</div>
      ${pin('sub', 0, 340, de ? 'Einreichschluss' : 'Deadline', de ? 'JavaLand, 14. September' : 'JavaLand, 14 September')}
      <div data-k="num" class="big red" style="${at(day(0) + 232, 172, 700)}"><span data-k="n">169</span> <span style="font-size:52px;letter-spacing:-.01em">${de ? 'Tage' : 'days'}</span></div>
      ${pin('stg', 169, 340, de ? 'Bühne' : 'Stage', de ? 'JavaLand, 2. März' : 'JavaLand, 2 March')}
      <div data-k="jcon" style="${at(day(46), Y + 62, (227 - 46) * PX)}border-top:3px solid var(--fg);padding-top:10px;font-size:26px;text-align:right"><b class="b">JCON: 181 ${de ? 'Tage' : 'days'}</b> <span class="dim">${de ? '30. Oktober bis 29. April' : '30 October to 29 April'}</span></div>
      <div data-k="p1" class="panel" style="${at(day(10) - 8, 624, 452)}padding:16px 22px"><span class="dim" style="font-size:26px">aymannadeem.com, 24 Sept 2026</span><br><b class="b" style="font-size:30px;line-height:1.2;display:block;margin-top:4px">Plan mode is dead</b></div>
      <div data-k="p2" class="panel" style="${at(day(93) - 8, 624, 810)}padding:16px 22px"><span class="dim" style="font-size:26px">Simon Martinelli, martinelli.ch, 16 Dec 2026</span><br><b class="b" style="font-size:30px;line-height:1.2;display:block;margin:4px 0 6px">Is Spec-Driven Development dead?</b><span class="dim" style="font-size:27px;line-height:1.25;display:block">“… I read it more and more often: Spec-Driven Development is already dead.”</span></div>
      <div data-k="joke" class="x" style="${at(90, 330, 1420)}font-size:150px;letter-spacing:-.04em;line-height:.95">Spec-Driven<br>Development</div><div data-k="with" class="b" style="${at(98, 640, 1300)}font-size:52px">${de ? 'mit semantischen Ankern' : 'with semantic anchors'}</div><div data-k="fin" class="x" style="${at(98, 640, 1400)}font-size:72px;letter-spacing:-.02em">${de ? 'Danke für eure Aufmerksamkeit.' : 'Thank you for your attention.'}</div>`;
  },
  frame(s, r) {
    const b = s.p('but', 0.7, 0.1); show(r.h2, s.p('but', 0.7, 0.4)); show(r.joke, s.p(0, 0.3) * (1 - 0.72 * s.p('cut', 0.6)) * (1 - s.p('over', 0.6))); show(r.with, s.p(0, 0.4, 0.8) * (1 - s.p('thanks', 0.25))); show(r.fin, s.p('thanks', 0.3, 0.2) * (1 - s.p('but', 0.4)));
    show(r.axis, s.p('but', 0.8, 0.5)); show(r.sub, s.p('but', 0.5, 0.9)); const k = s.l('jl', 1.9), n = Math.round(ease(k) * 169); r.n.textContent = n; show(r.num, s.p('jl', 0.3)); show(r.stg, s.p('jl', 0.4, 1.7)); show(r.jcon, s.p('jc', 0.5)); show(r.p1, s.p('dead1', 0.4), 14); show(r.p2, s.p('dead2', 0.4), 14);
  },
  thread(s) {
    // under the title, then it strikes the title out, drops off the empty stage and comes back as the time from the deadline to the stage
    const b = s.p('but', 1.0), k = s.p('jl', 1.9), no = s.p('cut', 0.6), gone = s.p('over', 0.9) ** 2 * 420, end = lerp(day(0) + 14, day(169), k);
    const A = part(line(98, 612, 1010, 612), Math.max(0.02, s.p(0, 1.4, 0.2))), B = line(day(0), Y, end, Y), n = A.length;
    const from = A, to = Array.from({ length: n }, (_, i) => [lerp(B[0][0], B[1][0], i / (n - 1)), Y]);
    const d2 = s.p('dead2', 0.5), d1 = s.p('dead1', 0.5), more = [], cut = s.p('cut', 0.6, 0.35);
    if (cut > 0 && b < 0.02) more.push({ pts: part(line(98, 402 + gone * 1.6, 940, 402 + gone * 1.6), Math.max(0.03, cut)), w: 14 });
    if (d1 > 0) more.push({ pts: part(line(day(10), Y, day(10), 624), Math.max(0.05, d1)), w: 4, a: d1 }); if (d2 > 0) more.push({ pts: part(line(day(93), Y, day(93), 624), Math.max(0.05, d2)), w: 4, a: d2 });
    return { pts: from.map((p, i) => [lerp(p[0], to[i][0], b), lerp(p[1] - no * 72 + gone, to[i][1], b)]), w: lerp(14, 11, b), more };
  } });

// ------------------------------------------------------------------ the voice
scene('who', { theme: 'day', voice: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="me" style="${at(90, 620, 700)}"><b class="x" style="font-size:58px;letter-spacing:-.02em">Ralf ex Machina</b><br><span class="dim" style="font-size:28px">${de ? 'eine geklonte Stimme' : 'a cloned voice'}</span></div>
    <div data-k="him" style="${at(880, 620, 640)}"><b class="x" style="font-size:58px;letter-spacing:-.02em">Ralf D. Müller</b><br><span class="dim" style="font-size:28px">arc42, docToolchain, Semantic Anchors</span><br><b data-k="fun" class="b red" style="font-size:28px">${de ? 'beantwortet die Fragen' : 'answers the questions'}</b></div>
    <div data-k="rule" style="${at(90, 210, 1250)}font-size:44px;line-height:1.25">${de ? '„Sag nie, ein Sprachmodell kann X nicht.<br>In zwei Wochen kann es das.“' : '“Don’t say an LLM can’t do X.<br>Chances are it will in two weeks.”'}</div>`; },
  frame(s, r) { show(r.me, s.p('wave', 0.4)); show(r.him, s.p('real', 0.4)); show(r.fun, s.p('fun', 0.4)); show(r.rule, s.p('rule', 0.4)); },
  thread(s) {                              // the loudness of the voice you are hearing
    const P = [], amp = s.mode === 'film' || s.speaks ? s.level : 0.25 + 0.2 * Math.sin(s.T * 1.7) * Math.sin(s.T * 0.61);
    for (let i = 0; i <= 190; i++) { const u = i / 190, x = -40 + u * 1680, w = Math.exp(-(((u - 0.5) / 0.3) ** 2)); P.push([x, 510 + w * amp * 96 * Math.sin(u * 74 + s.T * 9) * Math.cos(u * 23 - s.T * 5.3)]); }
    return { pts: P, w: 9 };
  } });

// ------------------------------------------------------------------ what it was all about: roles, and who plays them
const CARD = [[90, -1.6], [570, 1.1], [1050, -0.8]], CY = 470, CW = 460, CH = 330;
const face = `<svg viewBox="0 0 120 120" width="132" height="132" style="display:block;margin:0 auto 10px"><path d="M60 8 L104 34 L104 86 L60 112 L16 86 L16 34 Z" fill="none" stroke="var(--fg)" stroke-width="6"/><path d="M60 60 L104 34 M60 60 L16 34 M60 60 L60 112" stroke="var(--fg)" stroke-width="6" fill="none"/></svg>`;
scene('sdd', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', R = de ? [['Analyst', 'fragt'], ['Architektin', 'plant'], ['Entwickler', 'programmiert']] : [['Analyst', 'asks'], ['Architect', 'plans'], ['Developer', 'writes the code']]; return `
    <div data-k="n1" style="${at(90, 178, 620)}"><b class="x" style="font-size:66px;letter-spacing:-.03em">Spec</b><div class="dim" style="font-size:32px;margin-top:4px">${de ? 'aufschreiben, was gebaut wird' : 'write down what to build'}</div></div>
    <div data-k="n2" style="${at(980, 178, 530)}"><b class="x" style="font-size:66px;letter-spacing:-.03em">Code</b><div class="dim" style="font-size:32px;margin-top:4px">${de ? 'die KI bauen lassen' : 'let the AI build it'}</div></div>
    ${R.map(([n, v], i) => `<div data-l="card" style="${at(CARD[i][0], CY, CW, CH)}perspective:1400px"><div data-l="in" style="position:absolute;inset:0;transform-style:preserve-3d"><div class="panel" style="position:absolute;inset:0;padding:34px 36px;box-sizing:border-box;backface-visibility:hidden;box-shadow:0 14px 34px rgba(14,42,47,.16)"><span class="dim mono" style="font-size:26px">${de ? 'Rolle' : 'role'} ${i + 1}</span><br><b class="x" style="font-size:58px;letter-spacing:-.03em;line-height:1.25">${n}</b><br><span style="font-size:36px">${v}</span></div><div style="position:absolute;inset:0;padding:44px 30px;box-sizing:border-box;backface-visibility:hidden;transform:rotateY(180deg);background:#0e2a2f;color:#dfe8e6;border-radius:6px;text-align:center;--fg:#dfe8e6">${face}<b class="x" style="font-size:42px;letter-spacing:-.02em;color:#dfe8e6">${de ? 'Sprachmodell' : 'Language model'}</b></div></div></div>`).join('')}`; },
  frame(s, r) {
    show(r.h2, s.p('sdd', 0.4)); show(r.n1, s.p('s1', 0.4), 12); show(r.n2, s.p('s2', 0.4), 12);
    r.card.forEach((c, i) => { const k = s.p(`r${i + 1}`, 0.6); show(c, k); c.style.transform = `translateY(${(1 - k) * 60}px) rotate(${CARD[i][1]}deg)`; r.in[i].style.transform = `rotateY(${180 * s.p('same', 0.9, 0.15 + i * 0.22)}deg)`; });
  },
  thread(s) {                              // from the spec to the code, and at the end once through all three of them
    const a = s.p('s1', 0.7), b = s.p('s2', 0.9), k = s.p('same', 1.4, 0.5), top = [[90, 300], [lerp(400, 1180, b), 300]], P = a <= 0 ? [[-60, 850], [1660, 850]] : [[lerp(-60, 90, a), lerp(850, 318, a)], [lerp(1660, lerp(330, 1330, b), a), lerp(850, 318, a)]];
    return { pts: P, w: 10, more: k > 0 ? [{ pts: part(curve([[-60, 850], [40, 800], [200, 758], [540, 764], [800, 752], [1060, 764], [1400, 754], [1560, 800], [1660, 850]]), Math.max(0.02, k)), w: 10 }] : [], top };
  } });

// ------------------------------------------------------------------ the race: five boats, five loads, one chart
// one container stands for about 2,300 words of instructions, so BMAD carries 49
export const LOAD = [['BMAD', 112000, 49], ['Kiro', 33000, 14], ['Spec Kit', 22000, 9], ['Semantische Anker', 3000, 1, 'Semantic anchors'], ['Claude Code', 0, 0]];
const LANE = [2, -2.4, -6.8, -11.2, -15.6], FIN = 7, ORDER = [0.42, 0.08, 0.6, 0.2, 0], fmtN = (n, L) => Math.round(n).toLocaleString(L === 'de' ? 'de-DE' : 'en-US');      // ORDER: how late each one crosses the line
const run = (s, i) => { const g = s.e('go') - 0.3; return g <= 0 ? -13 : lerp(-13, FIN + 4.2 + 3.4 * (1 - ORDER[i]), ease(g / (2.7 + ORDER[i] * 1.1))); };
const raceBoats = (s) => { const f = s.p('rule', 2.6); return LOAD.map(([, , n], i) => { const k = s.p(`b${i + 1}`, 1.4), low = (0.55 * n) / 49; return [lerp((i - 2) * 6.5, run(s, i), f), lerp(-3 + 0.7 * (i % 2), LANE[i], f), lerp([0.42, 0.3, 0.36, 0.28, 0.4][i], 0, f), low * k]; }); };
// the chart: a requirement in which every question is answered. It comes back near the end (scene asks)
export const COURSE = [[880, 408], [1000, 420], [1120, 330], [1250, 372], [1330, 260], [1440, 226]];
export const chart = (L) => `<svg viewBox="0 0 660 520" width="660" height="520" style="inset:0;position:absolute"><g stroke="var(--line)" stroke-width="2" fill="none">${[1, 2, 3, 4, 5].map((i) => `<path d="M${i * 110} 24V430M24 ${i * 72}H636"/>`).join('')}<rect x="24" y="24" width="612" height="406" stroke="var(--fg)" stroke-width="4"/></g><path d="M24 118C96 96 150 150 212 128S262 52 340 24H24Z" fill="#cfdcda" stroke="var(--fg)" stroke-width="3"/><path d="M430 430C452 372 520 392 548 340S600 292 636 300V430Z" fill="#cfdcda" stroke="var(--fg)" stroke-width="3"/><g font-family="Mono" font-size="20" fill="#48646a">${[[90, 214], [196, 300], [304, 190], [392, 288], [470, 150], [560, 232], [300, 380], [120, 356]].map(([x, y], i) => `<text x="${x}" y="${y}">${[12, 18, 9, 21, 14, 11, 24, 16][i]}</text>`).join('')}</g></svg><b class="b" style="${at(28, 446, 610)}font-size:30px;line-height:1.2">${L === 'de' ? 'die Anforderung, in der jede Frage beantwortet ist' : 'the requirement with every question answered'}</b>`;
const buoy = (w, z) => w.at(FIN, waveAt(FIN, z, w.last.T) + 0.3, z);
scene('race', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `${LOAD.map(([n, , , e]) => `<div data-l="lb" class="nw c" style="left:0;top:0"><b class="x" style="font-size:34px;letter-spacing:-.01em">${de ? n : e || n}</b><br><span data-l="nu" class="mono" style="font-size:27px"></span></div>`).join('')}
    <div data-k="rl" class="panel" style="${at(90, 158, 560)}padding:22px 30px;font-size:32px;line-height:1.4"><b class="b">${de ? '5 Teilnehmer × 2 Aufgaben × 2' : '5 entrants × 2 tasks × 2'}</b><br><span class="dim">${de ? '20 Läufe zu je 90 Minuten' : '20 runs of 90 minutes'}</span></div>
    <div data-k="all" class="panel" style="${at(90, 158, 560)}padding:22px 30px"><span class="big" style="font-size:112px">20<span class="dim" style="font-size:58px"> / 20</span></span><div style="font-size:32px;margin-top:8px">${de ? 'im Ziel, auch das leere Boot' : 'finished, the empty boat too'}</div><div data-k="goal" style="font-size:32px;line-height:1.5;margin-top:14px">${(de ? ['Software läuft', 'entspricht dem PRD', 'Dokumentation dabei'] : ['software runs', 'meets the PRD', 'documentation included']).map((t) => `<b class="b" style="color:var(--ok)">✓</b> ${t}`).join('<br>')}</div></div>
    <div data-k="map" class="panel" style="${at(820, 176, 660, 520)}box-shadow:0 24px 60px rgba(14,42,47,.34);transform-origin:80% 100%">${chart(L)}</div>`; },
  world(s) {
    const f = s.p('rule', 2.6), g = s.p('all', 2.4, -0.8); return { T: s.T, deep: 0, cam: [lerp(0, lerp(19.5, 21, g), f), lerp(5.4, 9.5, f), lerp(27, 19, f)], look: [lerp(0, lerp(2.4, 5.4, g), f), lerp(2.5, 0.6, f), lerp(-3, -7, f)], boats: raceBoats(s), cargo: LOAD.map(([, , n], i) => Math.round(n * out(s.l(`b${i + 1}`, 1.5)))), red: 3 };
  },
  frame(s, r, st) {
    const w = st.world, f = s.p('rule', 1.6), up = (i) => 3.0 + (2.1 * LOAD[i][2]) / 49 * s.p(`b${i + 1}`, 1.2);
    r.lb.forEach((el, i) => { const p = w ? w.boatAt(i, up(i)) : { x: 190 + i * 300, y: 420 }, n = LOAD[i][1]; el.style.transform = `translate(${p.x}px, ${p.y - 84 + 40 * f}px) translateX(-50%) scale(${lerp(1, 0.86, f)})`; show(el, s.p(`b${i + 1}`, 0.4) * (1 - f) + (i === 4 ? s.p('plain', 0.4) * (1 - s.p('map', 0.3)) : 0)); r.nu[i].textContent = `${fmtN(n * out(s.l(`b${i + 1}`, 1.2)), s.lang)} ${s.lang === 'de' ? 'Wörter' : 'words'}`; r.nu[i].style.opacity = 1 - f; });
    show(r.rl, s.p('rule', 0.5) * (1 - s.p('all', 0.3))); show(r.all, s.p('all', 0.4, 0.2)); show(r.goal, s.p('goal', 0.4)); r.goal.style.display = s.on('goal') ? '' : 'none'; const m = s.p('map', 0.9), q = s.p('keep', 0.8); show(r.map, m); r.map.style.transform = `translate(${q * 60}px, ${(1 - m) * 240 - q * 0}px) rotate(${lerp(9, 1.6, m) + q * 1.2}deg) scale(${lerp(1, 0.8, q)})`;
  },
  thread(s, r, st) {                       // the water line, then the finish line, then the course on the chart
    const w = st.world, f = s.p('rule', 2.0), sea = Array.from({ length: 40 }, (_, i) => [-60 + i * 44.2, 760 + 14 * Math.sin(i * 0.5 + s.T * 0.7)]); if (!w) return { pts: sea };
    const a = buoy(w, LANE[0] + 3.4), b = buoy(w, LANE[4] - 3), P = sea.map((p, i) => { const u = i / 39, x = lerp(b.x, a.x, u), y = lerp(b.y, a.y, u) + 16 * Math.sin(Math.PI * u) + 3 * Math.sin(u * 14 + s.T * 1.6); return [lerp(p[0], x, f), lerp(p[1], y, f)]; });
    const m = s.p('map', 1.4, 0.7), q = s.p('keep', 0.5); return { pts: P, w: lerp(9, 7, f), a: 1 - s.p('map', 0.6), more: m > 0 && q < 1 ? [{ pts: part(curve(COURSE), Math.max(0.03, m)), w: 7, a: 1 - q }] : [] };
  } });

// ------------------------------------------------------------------ the storm, and three things that hold
export const PILLARS = { de: [['Es kennt die Methoden.', 'semantische Anker'], ['Es kennt dich nicht.', 'semantische Contracts'], ['Es macht Fehler.', 'Korrekturschleifen']], en: [['It knows the methods.', 'semantic anchors'], ['It does not know you.', 'semantic contracts'], ['It makes mistakes.', 'correction loops']] };
// the number that opens a part of the talk
export const partCard = (n, L, y = 196) => `<div data-k="part" style="${at(90, y, 1420)}display:flex;align-items:center;gap:44px"><span class="big" style="font-size:236px;line-height:.86">${n}</span><span class="x" style="font-size:96px;letter-spacing:-.035em;line-height:1">${PILLARS[L][n - 1][0]}</span></div>`;
// the storm as a line: d = how much of it is left, 1..0
export const gale = (u, t, d) => d * (92 * Math.sin(u * 11 + t * 2.3) * Math.sin(u * 3.1 - t * 0.9) + 46 * Math.sin(u * 27 - t * 4.1) + 22 * Math.sin(u * 61 + t * 7.7));
const NEWS = { de: ['neues Modell', 'neues Tool', 'neuer Trick', 'neues Framework', 'neuer Agent', 'neues Modell'], en: ['new model', 'new tool', 'new trick', 'new framework', 'new agent', 'new model'] }, NP = [[250, 250], [1180, 200], [720, 330], [140, 470], [1240, 430], [760, 180]];
scene('three', { theme: 'day', over: true, deep: (s) => 0.64 * s.p('storm', 1.6) * (1 - s.p('look', 1.6)),
  html: (L) => { const de = L === 'de'; return `${NEWS[L].map((t) => `<b data-l="nw" class="x nw" style="left:0;top:0;font-size:46px;letter-spacing:-.02em;color:#f4faf9">${t}</b>`).join('')}
    ${PILLARS[L].map(([a, b], i) => `<div data-l="pl" class="panel" style="${at(90 + i * 480, 214, 460, 420)}padding:26px 32px;box-sizing:border-box;box-shadow:0 18px 44px rgba(14,42,47,.2)"><span class="big" style="font-size:118px">${i + 1}</span><div class="x" style="font-size:50px;letter-spacing:-.025em;line-height:1.08;margin-top:16px">${a}</div><div data-l="bu" style="position:absolute;left:32px;top:312px;right:20px;font-size:31px" class="b"><span class="dim" style="font-weight:400">${de ? 'Darauf baust du' : 'You build on it with'}</span><br>${b}</div></div>`).join('')}`; },
  world(s) { const k = s.p('storm', 1.8) * (1 - s.p('look', 2.2)), a = 1 - s.p('k1', 1.2); return { T: s.T, deep: 0.64 * k, swell: lerp(1, 3.1, k), roll: 0.075 * k * Math.sin(s.T * 0.9), a: lerp(0.35, 1, a), cam: [2 + 0.8 * k * Math.sin(s.T * 0.7), 5.6 + 1.1 * k * Math.sin(s.T * 1.1), 25], look: [2, 2.0, -6], boats: LOAD.map((_, i) => [-10 + i * 6 + 1.4 * k * Math.sin(s.T * 0.6 + i * 2), -6 - 3 * (i % 2), 0.4 - 0.35 * i + 0.5 * k * Math.sin(s.T * 0.5 + i)]), cargo: LOAD.map((l) => l[2]), red: 3 }; },
  frame(s, r) {
    const calm = s.p('look', 0.6); r.nw.forEach((el, i) => { const e = s.e('storm') - 0.8 - i * 1.15, k = clamp(e / 0.25) * (1 - clamp((e - 2.6) / 0.7)), [x, y] = NP[i]; show(el, k * (1 - calm)); el.style.transform = `translate(${x + 60 * e}px, ${y + 26 * Math.sin(s.T * 1.3 + i * 2)}px) rotate(${8 * Math.sin(s.T * 1.1 + i)}deg)`; });
    r.pl.forEach((el, i) => { const k = s.p(`k${i + 1}`, 0.7); show(el, k); el.style.transform = `translateY(${(1 - k) * 120}px)`; show(r.bu[i], s.p('m2', 0.4, i * 0.3)); });
  },
  thread(s) {                              // whipped by the storm; every pillar takes some of it away
    const st = s.p('storm', 1.2), k = [1, 2, 3].map((i) => s.p(`k${i}`, 1.2, 0.3)), d = st * (0.25 + 0.75 * (1 - 0.35 * s.p('look', 1.5))), P = [];
    for (let i = 0; i <= 199; i++) { const x = -60 + i * 8.65, left = k.reduce((a, q, j) => a * (1 - 0.72 * q * ease((x - (300 + j * 480)) / 90 + 0.5)), 1); P.push([x, 736 + gale(i / 199, s.T, d * left)]); } return { pts: P, w: 10 };
  } });
