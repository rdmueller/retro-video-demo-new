// Act 2: first the spec, then the code. Everything shown here comes from the run that is in ../example.
import { scene, show, at, lerp, clamp, out, esc } from '../engine.js';
import { line, curve, part } from '../thread.js';
import { SOURCE } from '../data.js';
import { clockHtml, showClock } from '../stage-clock.js';
import { box } from './names.js';

const pane = (k, x, y, w, h, html, size = 23) => `<div data-k="${k}" class="panel" style="${at(x, y, w, h)}padding:20px 26px;font-size:${size}px;line-height:1.42;overflow:hidden">${html}</div>`;

// ------------------------------------------------------------------ where the time comes from: the thread draws two clocks
const CX = [500, 1100], CY0 = 380, CR = 150;
const dots = (n, x0, y0, dir) => { let i = 0, h = ''; n.forEach((c, m) => { for (let k = 0; k < c; k++, i++) h += `<i data-l="d" data-x="${x0 + dir * (Math.floor(i / 3) * 46)}" data-y="${y0 + (i % 3) * 46}" class="abs" style="left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:var(--fg);color:#fff;font:700 17px/34px 'Mono';font-style:normal;text-align:center">${'HSO'[m]}</i>`; }); return h; };
const round = (cx, from, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = from - (i / n) * Math.PI * 2; return [cx + CR * Math.cos(a), CY0 + CR * Math.sin(a)]; });
const hand = (k, cx, len, w, col = 'var(--fg)') => `<i data-k="${k}" class="abs" style="left:${cx - w / 2}px;top:${CY0 - len}px;width:${w}px;height:${len}px;border-radius:${w}px;background:${col};transform-origin:50% 100%"></i>`;
scene('source', { theme: 'day', over: false,
  html: (L) => { const de = L === 'de', cap = (k, x, al, a, b) => `<div data-k="${k}" style="${at(x, 316, 230)}text-align:${al};font-size:33px;line-height:1.25"><b class="b">${a}</b><br><span class="dim" style="font-size:27px">${b}</span></div>`; return `
    ${cap('c1', 90, 'right', de ? 'Stoppuhr' : 'Stopwatch', de ? 'zählt die Sekunden' : 'counts the seconds')}${cap('c2', 1280, 'left', de ? 'Wanduhr' : 'Wall clock', de ? 'kennt die Uhrzeit' : 'knows the time of day')}
    <div data-k="sw" style="inset:0"><i class="abs" style="left:${CX[0] - 15}px;top:${CY0 - CR - 36}px;width:30px;height:32px;border-radius:4px;background:var(--fg)"></i>${hand('h1', CX[0], 116, 7)}</div>
    <div data-k="wc" style="inset:0">${[...Array(12)].map((_, i) => `<i class="abs" style="left:${CX[1] - 3}px;top:${CY0 - 130}px;width:6px;height:16px;background:var(--fg);transform-origin:50% 130px;transform:rotate(${i * 30}deg)"></i>`).join('')}${hand('h2', CX[1], 72, 11)}${hand('h3', CX[1], 108, 7)}</div>
    <div data-k="q" class="x red" style="${at(740, 308, 120)}font-size:120px;line-height:1;text-align:center">?</div>
    <div data-k="n1" class="big" style="${at(90, 586, 170)}font-size:110px;text-align:right">12</div><div data-k="n2" class="big" style="${at(1340, 586, 170)}font-size:110px">15</div>
    ${dots(SOURCE.map((x) => x[0]), 722, 602, -1)}${dots(SOURCE.map((x) => x[1]), 878, 602, 1)}
    <div data-k="leg" class="dim" style="${at(90, 752, 1420)}text-align:center;font-size:22px">H Haiku 5.5 · S Sonnet 5.6 · O Opus 5.6</div>
    <div data-k="off" class="b c" style="${at(CX[0] - 250, 752, 500)}font-size:30px"></div>`; },
  frame(s, r) {
    show(r.sw, s.p('stop', 0.5)); show(r.c1, s.p('stop', 0.5)); show(r.wc, s.p('wall', 0.5)); show(r.c2, s.p('wall', 0.5)); show(r.q, s.p('hole', 0.4) * (1 - s.p('split', 0.3)));
    r.h1.style.transform = `rotate(${s.on('late') ? 0 : Math.floor(s.e('stop')) * 6}deg)`; const m = 846 + s.T / 60; r.h3.style.transform = `rotate(${m * 6}deg)`; r.h2.style.transform = `rotate(${m / 2}deg)`; r.sw.style.filter = r.c1.style.filter = s.on('late') ? 'opacity(0.32)' : '';      // the program has crashed: one of them has forgotten everything
    show(r.n1, s.p('s12', 0.5)); show(r.n2, s.p('s15', 0.5)); show(r.leg, s.p('split', 0.5));
    r.d.forEach((d, i) => { const k = s.p(i < 12 ? 's12' : 's15', 0.9, (i % 12) * 0.05), X = Number(d.dataset.x), Y = Number(d.dataset.y); d.style.transform = `translate(${lerp(800, X, k)}px, ${lerp(500, Y, k)}px)`; show2(d, s.p('split', 0.2, 0.1 + (i % 12) * 0.03)); });
  },
  thread(s) { const a = s.p('stop', 1.0), b = s.p('wall', 1.0), way = [[-60, CY0 + CR], ...round(CX[0], Math.PI / 2).map(([x, y]) => [x, y]), ...round(CX[1], Math.PI / 2)], P = [...way, [1660, CY0 + CR]]; return { pts: part(P, clamp(0.08 + 0.44 * a + 0.48 * b)), w: 10 }; } });
function show2(el, f) { el.style.opacity = f; el.style.visibility = f < 0.004 ? 'hidden' : ''; }

// ------------------------------------------------------------------ the model asks
const said = (k, y, html) => `<div data-k="${k}" style="${at(450, y, 1060, 74)}background:var(--fg);color:#f6faf9;border-radius:6px;padding:0 28px;font-size:29px;line-height:74px" class="nw">${html}</div>`;
scene('ask', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    ${pane('soc', 90, 160, 1420, 80, `<span class="mono" style="font-size:26px;line-height:40px">Clarify with the <b class="red" data-k="w1">Socratic Method</b>: at most three questions at a time, <b data-k="w2">MECE</b>.</span>`)}
    ${pane('q', 90, 262, 1000, 196, `<b class="b" style="font-size:30px">3. End: what does the clock show once the 45 minutes are up?</b><div style="font-size:26px;line-height:1.42;margin-top:8px">a) It turns red and counts the overrun, such as <span class="mono">-01:30</span><br><span data-k="hit">b) It turns red and stays at <span class="mono">00:00</span></span><br>c) It turns red and flashes to get your attention</div>`)}
    <div data-k="all" style="${at(1130, 268, 380)}font-size:28px;line-height:1.25"><span class="big" style="font-size:84px">27 / 27</span><br>${de ? 'haben b gebaut, ohne zu fragen' : 'built b without asking'}</div>
    ${said('ans', 478, 'a)')}
    ${pane('crash', 90, 574, 1000, 120, `<div style="font-size:28px;line-height:1.38"><b class="b">Restart:</b> if the program or computer crashes, the running time is lost, and the clock starts again at <span class="mono">45:00</span>. Please check […]</div>`)}
    ${said('no', 714, 'One change: the clock has to survive a crash.')}
    <div data-k="done" class="b" style="${at(90, 734, 340)}font-size:30px">${de ? '2 Runden, 6 Fragen' : '2 rounds, 6 questions'}</div>`; },
  frame(s, r) { show(r.soc, s.p('soc', 0.4)); r.w2.className = s.on('mece') ? 'red' : ''; show(r.q, s.p('q', 0.5)); show(r.all, s.p('hit', 0.4, 0.4)); show(r.ans, s.p('ans', 0.4)); show(r.crash, s.p('crash', 0.5)); show(r.no, s.p('no', 0.4)); show(r.done, s.p('done', 0.4)); },
  thread(s, r, st) { const h = box(st, r.hit), y = h.y + h.h + 1, a = s.p('hit', 0.7), idle = [[-60, 850], [1660, 850]]; return { pts: a <= 0 ? idle : [[lerp(-60, h.x, a), lerp(850, y, a)], [lerp(1660, h.x + h.w, a), lerp(850, y, a)]], w: 7 }; } });

// ------------------------------------------------------------------ the spec on one page
const gh = 'font-size:23px;line-height:1.45';
scene('uc', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    ${pane('uc', 90, 150, 700, 414, `<b class="x" style="font-size:27px">UC-1: Keep a Talk on Time</b><div style="margin-top:8px"><span class="dim">Primary actor</span> Speaker</div><ol data-k="main" style="padding-left:1.1em;margin-top:6px"><li>The speaker presses <span class="mono">Space</span>.</li><li>The clock saves the start and counts down from <span class="mono">45:00</span> on green.</li><li>The clock turns yellow when five minutes are left. …</li></ol><div data-k="ext" style="margin-top:6px"><b class="b">2-4b. The program or computer crashes:</b> the speaker launches the clock again. The clock goes on from the saved start. …</div>`, 24)}
    ${pane('br', 830, 150, 680, 414, `<div class="dim">BR-10 If <span class="mono">R</span> or <span class="mono">Esc</span> is released before two seconds have passed, then the clock shall ignore it.</div><div data-k="br11" style="font-size:28px;line-height:1.36;margin:12px 0"><b class="x" data-k="b11">BR-11</b> When launched with a saved start, the clock shall <b class="b">go on running from it</b> without a key press. Time during the outage counts as talk time.</div><div class="dim">BR-12 If the saved start is unreadable or lies in the future, then the clock shall be ready.</div>`, 24)}
    ${pane('gh', 400, 590, 1110, 146, `<div class="mono" style="${gh}"><b>Scenario:</b> <b data-k="g11">BR-11</b> Restart after a crash<br>&nbsp;&nbsp;<b>Given</b> the clock crashed when it showed <b>"35:00"</b><br>&nbsp;&nbsp;<b>When</b> it is launched 1 minute later <span data-k="then"><b>Then</b> it shows <b class="red">"34:00"</b> on green</span></div>`)}
    <div data-k="size" style="${at(90, 588, 290)}"><span class="big" style="font-size:96px">181</span><br><span style="font-size:27px">${de ? 'Zeilen Spec' : 'lines of spec'}</span></div>
    <div data-k="names" class="x red" style="${at(90, 754, 1420)}font-size:44px;letter-spacing:-.02em">Cockburn. EARS. Gherkin.</div>`; },
  frame(s, r) { show(r.uc, s.p('uc', 0.5)); show(r.main, 0.3 + 0.7 * s.p('main', 0.4)); show(r.ext, 0.3 + 0.7 * s.p('ext', 0.4)); show(r.br, s.p('br', 0.5)); r.br11.className = s.on('br11') ? '' : 'dim'; r.g11.className = s.p('gh', 0.1, 1.1) > 0 ? 'red' : ''; show(r.gh, s.p('gh', 0.5)); show(r.then, s.p('gh2', 0.4)); show(r.size, s.p('size', 0.4)); show(r.names, s.p('names', 0.4)); },
  thread(s, r, st) {                       // from the rule to the example that proves it
    const a = box(st, r.b11), b = box(st, r.g11), k = s.p('br11', 0.6), g = s.p('gh', 0.9, 0.3), idle = [[-60, 850], [1660, 850]], y = a.y + a.h + 1; if (k <= 0) return { pts: idle };
    if (g <= 0) return { pts: [[lerp(-60, a.x, k), lerp(850, y, k)], [lerp(1660, a.x + a.w, k), lerp(850, y, k)]], w: 7 };
    return { pts: part([...line(a.x + a.w, y, a.x, y), ...curve([[a.x, y], [a.x - 40, y + 60], [806, 500], [760, 574], [b.x + b.w / 2 + 40, 577], [b.x + b.w / 2, b.y - 3]], 14)], 0.12 + 0.88 * g), w: 7 };
  } });

// ------------------------------------------------------------------ the price of a decision
scene('adr', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', row = (t, v, k = '') => `<tr><td style="padding:9px 16px 9px 0">${t}</td><td class="c mono" style="color:var(--dim)">0</td><td class="c mono" style="font-weight:700"${k}>${v}</td></tr>`; return `
    <div data-k="two" style="inset:0"><div data-k="w1" style="${at(90, 170, 680)}font-size:40px;line-height:1.25"><b class="x" data-k="sw">${de ? 'Stoppuhr' : 'Stopwatch'}</b> <span class="mono dim" style="font-size:25px">System.nanoTime()</span><br><span data-k="dead" class="red b">${de ? 'stirbt mit dem Programm' : 'dies with the program'}</span></div><div data-k="w2" style="${at(830, 170, 680)}font-size:40px;line-height:1.25"><b class="x">${de ? 'Wanduhr' : 'Wall clock'}</b> <span class="mono dim" style="font-size:25px">java.time.Clock</span><br><span class="b">${de ? 'weiß es auch danach noch' : 'still knows afterwards'}</span></div></div>
    ${pane('adr', 90, 306, 1420, 316, `<b class="x" style="font-size:30px">ADR 3: System Clock as Time Source</b> <span class="dim">Accepted</span>
      <table data-k="pugh" style="width:100%;margin-top:14px;border-collapse:collapse;font-size:27px;line-height:1.25"><tr class="dim" style="font-size:22px;border-bottom:2px solid var(--line)"><td style="padding-bottom:8px">Criterion</td><td class="c" style="width:300px">System clock at launch, then monotonic timer</td><td class="c" style="width:220px">System clock only</td></tr>${row('Correct after the computer was suspended', '+1')}${row('Simplicity: one source, same path before and after a crash', '+1')}${row('Immune to corrections of the system clock', '<span data-k="m">−1</span>')}</table>`)}
    <div data-k="jump" style="${at(90, 664, 560)}display:flex;align-items:center;gap:26px">${clockHtml('j1', 'width:236px;height:92px;', 72)}<span class="red x" style="font-size:52px">→</span>${clockHtml('j2', 'width:236px;height:92px;', 72)}</div>
    <div data-k="fix" class="b" style="${at(720, 668, 790)}font-size:34px;line-height:1.25">${de ? 'Damit können wir leben. Und wir wissen es.' : 'We can live with that. And we know it.'}</div>
    <div data-k="early" class="b red" style="${at(720, 716, 790)}font-size:34px">${de ? '0 Zeilen Code bis hierher' : '0 lines of code so far'}</div>`; },
  frame(s, r) { show(r.w1, s.p('h', 0.4)); show(r.dead, s.p('dead', 0.4)); show(r.w2, s.p('wall', 0.4)); show(r.adr, s.p('adr', 0.4)); show(r.pugh, s.p('pugh', 0.4)); show(r.jump, s.p('jump', 0.4)); showClock(r.j1, 1260); showClock(r.j2, 1140); show(r.fix, s.p('fix', 0.4)); show(r.early, s.p('early', 0.4)); },
  thread(s, r, st) {                       // it strikes the stopwatch out, then circles the minus
    const m = box(st, r.m), sw = box(st, r.sw), d = s.p('dead', 0.6), k = s.p('minus', 0.7), more = [], cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    if (k > 0) more.push({ pts: part(Array.from({ length: 40 }, (_, i) => { const w = -2.2 + (i / 39) * 6.7; return [cx + Math.cos(w) * (46 + i * 0.12), cy + Math.sin(w) * 27]; }), Math.max(0.03, k)), w: 6 });
    return { pts: d <= 0 ? [[-60, 850], [1660, 850]] : [[lerp(-60, sw.x - 6, d), lerp(850, 197, d)], [lerp(1660, sw.x + sw.w + 2, d), lerp(850, 197, d)]], w: 8, more };
  } });

// ------------------------------------------------------------------ the same question again, with a spec
const pearl = (l) => `<i data-l="${l}" class="abs" style="left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:var(--fg);border:3px solid var(--fg)"></i>`;
scene('again', { theme: 'day',
  html: (L) => { const de = L === 'de', nine = (l) => [...Array(9)].map(() => pearl(l)).join(''); return `
    <div data-k="a" style="${at(90, 236, 560)}font-size:34px;line-height:1.28"><b class="b">${de ? 'Zählt nach einem Absturz weiter' : 'Goes on after a crash'}</b><br><span class="dim">${de ? 'ohne Spec' : 'without a spec'}: 0 / 27</span></div>${nine('p')}<div data-k="ar" class="b" style="${at(1130, 352, 380)}font-size:30px;text-align:right">9 / 9</div>
    <div data-k="b" style="${at(90, 446, 560)}font-size:34px;line-height:1.28"><b class="b">${de ? 'Zweiter Druck auf Start' : 'Second press of start'}</b><br><span class="dim">${de ? 'abgewehrt, nur mit Anker' : 'ignored, anchor only'}: 0 / 9</span></div>${nine('q')}<div data-k="brr" class="b" style="${at(1130, 562, 380)}font-size:30px;text-align:right">9 / 9</div>
    <div data-k="m1" class="x" style="${at(90, 664, 1400)}font-size:50px;letter-spacing:-.02em">${de ? 'Der Anker lenkt das Wie.' : 'The anchor steers the how.'} <span data-k="m2" class="red">${de ? 'Die Spec legt das Was fest.' : 'The spec settles the what.'}</span></div>`; },
  frame(s, r) { show(r.a, s.p('d1', 0.4)); show(r.b, s.p('d2', 0.4)); show(r.ar, s.p('d1', 0.4, 1.9)); show(r.brr, s.p('d2', 0.4, 1.9)); show(r.m1, s.p('m', 0.4)); show(r.m2, s.p('m2', 0.4)); for (const [l, c, y] of [['p', 'd1', 296], ['q', 'd2', 506]]) r[l].forEach((d, i) => { const k = s.p(c, 0.5, 0.5 + i * 0.13); d.style.transform = `translate(${lerp(1660, 700 + i * 92, out(k))}px, ${y}px)`; show2(d, k > 0 ? 1 : 0); }); },
  thread(s) { const b = s.p('d2', 0.8), way = [[640, 296], [1660, 296]]; return { pts: way, w: 8, more: b > 0 ? [{ pts: part([[1660, 506], [640, 506]], Math.max(0.02, b)), w: 8 }] : [] }; } });

// ------------------------------------------------------------------ the project file: names in red
const FILE = [['h', '# Stage clock – how we work'], ['', ''], ['h', '## Requirements'], ['', 'Clarify with the *Socratic Method*: at most three questions at a time, *MECE*.'], ['', 'Ask me for decisions. Look up facts yourself.'], ['h', '## Spec (docs/spec.adoc)'], ['', '- Use cases: *fully dressed, according to Cockburn*'], ['', '- Business rules: *EARS* syntax, one numbered list (BR-1, BR-2, …)'], ['', '- Acceptance criteria: *Gherkin*. Each scenario names the rule it proves.'], ['h', '## Architecture (docs/adr/)'], ['', '- *ADRs according to Nygard*, with a three-point *Pugh matrix*'], ['h', '## Implementation'], ['', '- *TDD, London School*. Each test names the rule it proves.'], ['', '- *Conventional Commits*'], ['h', '## Review, in a fresh session'], ['', '- *Fagan Inspection*'], ['', '- *OWASP Top 10*'], ['d', '## Done means'], ['d', '1. All tests are green.'], ['d', '2. Every review finding is fixed or answered.'], ['d', '3. Spec and ADRs say what the code does.']];
scene('file', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="file" class="panel" style="${at(90, 150, 1090, 688)}padding:22px 26px"><div class="mono" style="font-size:22px;line-height:30.6px">${FILE.map(([k, t]) => `<div data-l="ln" style="white-space:pre;${k === 'h' ? 'font-weight:700' : ''}${t.includes('## Done') ? 'font-weight:700' : ''}" data-d="${k}">${t ? esc(t).replace(/\*([^*]+)\*/g, '<b data-l="word">$1</b>') : ' '}</div>`).join('')}</div></div>
    <div data-k="nm" class="mono dim" style="${at(1214, 168, 300)}font-size:27px">CLAUDE.md<br>AGENTS.md</div>
    <div data-k="share" style="${at(1214, 286, 300)}font-size:30px;line-height:1.3">${de ? 'liegt im Repository, wie der Code' : 'lives in the repository, like the code'}</div>
    <div data-k="study" style="${at(1214, 450, 300)}font-size:30px;line-height:1.3"><span class="big nw" style="font-size:76px">&gt; 20 %</span><br>${de ? 'mehr Kosten im Schnitt, aber nicht mehr gelöste Aufgaben' : 'more cost on average, but not more tasks solved'}<br><span class="dim" style="font-size:22px">arXiv 2602.11988</span></div>`; },
  frame(s, r) { show(r.file, s.p('file', 0.5)); show(r.nm, s.p('file', 0.4, 0.5)); const n = s.l('names', 1.6), d = s.p('done', 0.4); r.word.forEach((el, i) => { el.style.color = n * 12 > i ? 'var(--thread)' : ''; el.style.fontWeight = n * 12 > i ? 700 : 400; }); r.ln.forEach((el) => { el.style.opacity = d > 0 && !s.on('share') && el.dataset.d !== 'd' ? 1 - 0.62 * d : 1; }); show(r.share, s.p('share', 0.4)); show(r.study, s.p('short', 0.4, 1)); },
  thread(s) { return { pts: [[90, 152], [90, lerp(153, 836, s.p('file', 0.9))]], w: 9, a: s.p('file', 0.2) }; } });

// ------------------------------------------------------------------ red, green, and the way back
// the 36 tests of the first round in the order of the file; `idle` marks the five that check that nothing happens, so they were never red
const RUNS = [['BR-1', 1], ['BR-2', 1], ['BR-3/5/6/7', 10], ['BR-3', 1], ['BR-4', 1], ['BR-8', 3], ['BR-8', 1, 'idle'], ['BR-9', 2], ['BR-10', 2], ['BR-10', 2, 'idle'], ['BR-8/9', 4], ['BR-10', 2, 'idle'], ['BR-11', 1], ['BR-12', 1], ['BR-7', 1], ['BR-13', 1], ['BR-8', 1], ['BR-9', 1]];
const TESTS = RUNS.flatMap(([n, k, idle]) => Array.from({ length: k }, () => [n, idle])), T11 = TESTS.findIndex(([n]) => n === 'BR-11'), GX = (i) => 676 + (i % 9) * 93, GY = (i) => 184 + Math.floor(i / 9) * 67;
scene('run', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', st = (k, x, w, a, b) => `<div data-k="${k}" style="${at(x, 560, w)}"><span class="dim" style="font-size:24px">${a}</span><div style="font-size:29px;line-height:1.25;margin-top:4px" class="b">${b}</div></div>`; return `
    <div data-k="term" style="${at(90, 184, 540, 262)}background:var(--fg);color:#e6f1ef;border-radius:6px;padding:24px 28px" class="mono"><span style="color:#ff6a4d">&gt;</span> <span data-k="cmd" style="font-size:31px"></span><div style="font-size:24px;line-height:1.5;margin-top:18px"><div data-k="o1">&nbsp;85 s&nbsp;&nbsp;<b style="color:#ff8f78">36 tests, 31 failed</b></div><div data-k="o2">102 s&nbsp;&nbsp;<b style="color:#7fdcb8">36 tests, 36 passed</b></div></div></div>
    ${TESTS.map(([n], i) => `<div data-l="t" class="mono c" style="${at(GX(i), GY(i), 86, 60)}border-radius:5px;color:#fff;font-size:17px;line-height:1.2;display:grid;place-content:center;font-weight:700"><span data-l="tn">${n.replace('BR-3/', 'BR-3/<br>')}</span></div>`).join('')}
    ${st('c1', 90, 340, 'Test', '“a saved start is resumed without a key press”')}${st('c2', 470, 330, de ? 'Regel' : 'Rule', 'BR-11 … go on running from it without a key press')}${st('c3', 850, 310, de ? 'Frage' : 'Question', '“… the clock starts again at 45:00. Please check”')}${st('c4', 1210, 300, de ? 'Absicht' : 'Intent', de ? 'Ein Absturz kostet mich nicht auch noch die Uhr.' : 'A crash must not cost me the clock as well.')}`; },
  frame(s, r) {
    const cmd = 'Implement UC-1.'; show(r.term, s.p('go', 0.3)); r.cmd.textContent = cmd.slice(0, Math.floor(s.l('go', 1.1, 1.2) * cmd.length)); show(r.o1, s.p('red', 0.2)); show(r.o2, s.p('green', 0.2)); const id = s.p('id', 0.4), tr = s.p('t1', 0.4), five = s.p('five', 0.4) * (1 - s.p('green', 0.3));
    r.t.forEach((d, i) => { const idle = TESTS[i][1]; show(d, s.p('red', 0.2, 0.3 + i * 0.03)); d.style.background = idle || s.e('green') > 0.2 + i * 0.03 ? '#17705a' : '#c42a17'; const dim = Math.max(i === T11 ? 0 : 0.7 * tr, idle ? 0 : 0.7 * five); if (dim > 0) d.style.opacity = 1 - dim; }); r.tn.forEach((n) => { n.style.opacity = id; });
    show(r.c1, s.p('t1', 0.4)); show(r.c2, s.p('t2', 0.4)); show(r.c3, s.p('t3', 0.4)); show(r.c4, s.p('t3', 0.4, 1.3));
  },
  thread(s) {                              // from the green square down to the test, then to the right
    const k = 0.24 * s.p('t1', 0.7) + 0.24 * s.p('t2', 0.6) + 0.24 * s.p('t3', 0.6) + 0.28 * s.p('t3', 0.8, 1.2), x = GX(T11) + 43, y = GY(T11) + 60, P = [...curve([[x, y], [x - 24, 484], [560, 505], [150, 507], [72, 526], [140, 544]], 16), [440, 544], [470, 544], [820, 544], [850, 544], [1180, 544], [1210, 544], [1510, 544]]; return k <= 0 ? { pts: [[-60, 850], [1660, 850]] } : { pts: part(P, Math.max(0.02, k + 0.26 * clamp(k * 4))), w: 8 };
  } });
