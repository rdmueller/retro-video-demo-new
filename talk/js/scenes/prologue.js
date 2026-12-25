import { scene, show, at, lerp, ease, clamp, out } from '../engine.js';
import { line, curve, part } from '../thread.js';

// the start page: the thread alone
scene('boot', { theme: 'day', untitled: true, thread: (s) => ({ pts: curve([[-80, 850], [330, 838], [740, 848], [1130, 850], [1400, 790], [1490, 650], [1440, 500], [1300, 430], [1230, 310], [1300, 200], [1430, 215], [1450, 340], [1330, 440], [1190, 420], [1130, 250], [1230, 90], [1420, -40]]), w: 16, sway: 10 }) });

// ------------------------------------------------------------------ the calendar
// days are counted from 14 September 2026, the day the JavaLand call for papers closed
const X0 = 190, PX = 5.8, day = (d) => X0 + d * PX;
const MONTHS = [['Sep', -13], ['Okt', 17, 'Oct'], ['Nov', 48], ['Dez', 78, 'Dec'], ['Jan', 109], ['Feb', 140], ['Mär', 168, 'Mar'], ['Apr', 199], ['Mai', 229, 'May']];
const Y = 500;
scene('open', { theme: 'day',
  html: (L) => {
    const de = L === 'de', pin = (k, d, y, a, b, up = true) => `<div data-k="${k}" style="${at(day(d), 0)}"><i class="abs" style="left:-1px;top:${up ? y + 84 : Y}px;width:3px;height:${up ? Y - y - 84 : y - Y}px;background:var(--fg)"></i><div class="abs nw" style="left:0;top:${y}px"><b class="b" style="font-size:30px">${a}</b><br><span class="dim" style="font-size:24px">${b}</span></div></div>`;
    return `<div data-k="axis" style="inset:0">${MONTHS.map(([m, d, en]) => `<span class="abs dim mono" style="left:${day(d) + 6}px;top:${Y + 20}px;font-size:20px">${de ? m : en || m}</span><i class="abs" style="left:${day(d)}px;top:${Y - 2}px;width:2px;height:22px;background:var(--dim)"></i>`).join('')}</div>
      ${pin('sub', 0, 340, de ? 'Einreichschluss' : 'Deadline', de ? 'JavaLand, 14. September' : 'JavaLand, 14 September')}
      <div data-k="num" class="big red" style="${at(day(0) + 232, 172, 700)}"><span data-k="n">169</span> <span style="font-size:52px;letter-spacing:-.01em">${de ? 'Tage' : 'days'}</span></div>
      ${pin('stg', 169, 340, de ? 'Bühne' : 'Stage', de ? 'JavaLand, 2. März' : 'JavaLand, 2 March')}
      <div data-k="jcon" style="${at(day(46), Y + 62, (227 - 46) * PX)}border-top:3px solid var(--fg);padding-top:10px;font-size:26px;text-align:right"><b class="b">JCON: 181 ${de ? 'Tage' : 'days'}</b> <span class="dim">${de ? '30. Oktober bis 29. April' : '30 October to 29 April'}</span></div>
      <div data-k="p1" class="panel" style="${at(day(10) - 8, 624, 410)}padding:16px 22px"><span class="dim mono" style="font-size:19px">aymannadeem.com, 24 Sept 2026</span><br><b class="b" style="font-size:30px;line-height:1.2;display:block;margin-top:4px">Plan mode is dead</b></div>
      <div data-k="p2" class="panel" style="${at(day(93) - 8, 624, 810)}padding:16px 22px"><span class="dim mono" style="font-size:19px">Simon Martinelli, martinelli.ch, 16 Dec 2026</span><br><b class="b" style="font-size:30px;line-height:1.2;display:block;margin:4px 0 6px">Is Spec-Driven Development dead?</b><span class="dim" style="font-size:22px;line-height:1.3;display:block">“… I read it more and more often: Spec-Driven Development is already dead.”</span></div>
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
