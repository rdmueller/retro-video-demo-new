// Act 2: first the spec, then the code. Everything shown here comes from the run that is in ../example.
import { scene, show, at, lerp, clamp } from '../engine.js';
import { line, curve, part } from '../thread.js';
import { box } from './names.js';

const pane = (k, x, y, w, h, html, size = 23) => `<div data-k="${k}" class="panel" style="${at(x, y, w, h)}padding:20px 26px;font-size:${size}px;line-height:1.42;overflow:hidden">${html}</div>`;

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
scene('uc', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    ${pane('uc', 90, 150, 720, 362, `<b class="x" style="font-size:32px">UC-1: Keep a Talk on Time</b><ol data-k="main" style="padding-left:1.1em;margin-top:8px"><li>The speaker presses <span class="mono">Space</span>.</li><li>The clock saves the start and counts down from <span class="mono">45:00</span> on green. …</li></ol><div data-k="ext" style="margin-top:8px"><b class="b">2-4b. The program or computer crashes:</b> … The clock goes on from the saved start.</div>`, 30)}
    ${pane('br', 846, 150, 664, 362, `<div class="dim">BR-10 …</div><div data-k="br11" style="font-size:34px;line-height:1.3;margin:14px 0"><b class="x" data-k="b11">BR-11</b> When launched with a saved start, the clock shall <b class="b">go on running from it</b> without a key press. …</div><div class="dim">BR-12 …</div>`, 30)}
    ${pane('gh', 400, 548, 1110, 200, `<div class="mono" style="font-size:29px;line-height:40px;white-space:pre"><b>Scenario:</b> <b data-k="g11">BR-11</b> Restart after a crash<br>  <b>Given</b> the clock crashed when it showed <b>"35:00"</b><br>  <b>When</b> it is launched 1 minute later<br><span data-k="then">  <b>Then</b> it shows <b class="red">"34:00"</b> on green</span></div>`)}
    <div data-k="size" style="${at(90, 560, 290)}"><span class="big" style="font-size:110px">181</span><br><span style="font-size:32px">${de ? 'Zeilen Spec' : 'lines of spec'}</span></div>
    <div data-k="names" class="x red" style="${at(90, 768, 1420)}font-size:46px;letter-spacing:-.02em">Cockburn. EARS. Gherkin.</div>`; },
  frame(s, r) { show(r.uc, s.p('uc', 0.5)); show(r.main, 0.3 + 0.7 * s.p('main', 0.4)); show(r.ext, 0.3 + 0.7 * s.p('ext', 0.4)); show(r.br, s.p('br', 0.5)); r.br11.className = s.on('br11') ? '' : 'dim'; r.g11.className = s.p('gh', 0.1, 1.1) > 0 ? 'red' : ''; show(r.gh, s.p('gh', 0.5)); show(r.then, s.p('gh2', 0.4)); show(r.size, s.p('size', 0.4)); show(r.names, s.p('names', 0.4)); },
  thread(s, r, st) {                       // from the rule to the example that proves it
    const a = box(st, r.b11), b = box(st, r.g11), k = s.p('br11', 0.6), g = s.p('gh', 0.9, 0.3), idle = [[-60, 850], [1660, 850]], y = a.y + a.h + 1; if (k <= 0) return { pts: idle };
    if (g <= 0) return { pts: [[lerp(-60, a.x, k), lerp(850, y, k)], [lerp(1660, a.x + a.w, k), lerp(850, y, k)]], w: 7 };
    return { pts: part([...line(a.x + a.w, y, a.x, y), ...curve([[a.x, y], [a.x - 40, y + 60], [828, 488], [790, 529], [b.x + b.w / 2 + 60, 531], [b.x + b.w / 2, b.y - 3]], 14)], 0.12 + 0.88 * g), w: 7 };
  } });

// ------------------------------------------------------------------ red, green, and the way back
// the 36 tests of the first round in the order of the file, with the rule in their name (3+ stands for BR-3/5/6/7); `idle` marks the five that check that nothing happens, so they were never red
const RUNS = [['BR-1', 1], ['BR-2', 1], ['BR-3+', 10], ['BR-3', 1], ['BR-4', 1], ['BR-8', 3], ['BR-8', 1, 'idle'], ['BR-9', 2], ['BR-10', 2], ['BR-10', 2, 'idle'], ['BR-8/9', 4], ['BR-10', 2, 'idle'], ['BR-11', 1], ['BR-12', 1], ['BR-7', 1], ['BR-13', 1], ['BR-8', 1], ['BR-9', 1]];
const TESTS = RUNS.flatMap(([n, k, idle]) => Array.from({ length: k }, () => [n, idle])), T11 = TESTS.findIndex(([n]) => n === 'BR-11'), GX = (i) => 676 + (i % 9) * 93, GY = (i) => 184 + Math.floor(i / 9) * 67;
scene('run', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', st = (k, x, w, a, b) => `<div data-k="${k}" style="${at(x, 556, w)}"><span class="dim" style="font-size:29px">${a}</span><div style="font-size:31px;line-height:1.25;margin-top:4px" class="b">${b}</div></div>`; return `
    <div data-k="term" style="${at(90, 184, 540, 262)}background:var(--fg);color:#e6f1ef;border-radius:6px;padding:24px 28px" class="mono"><span style="color:#ff6a4d">&gt;</span> <span data-k="cmd" style="font-size:34px"></span><div style="font-size:30px;line-height:1.5;margin-top:18px"><div data-k="o1">&nbsp;85 s <b style="color:#ff8f78">36 tests, 31 failed</b></div><div data-k="o2">102 s <b style="color:#7fdcb8">36 tests, 36 passed</b></div></div></div>
    <div data-k="cap" class="dim" style="${at(GX(0), 138, 840)}font-size:29px">${de ? '36 Tests, jeder mit der Nummer seiner Regel' : '36 tests, each with the number of its rule'}</div>
    ${TESTS.map(([n], i) => `<div data-l="t" class="mono c" style="${at(GX(i), GY(i), 86, 60)}border-radius:5px;color:#fff;font-size:32px;line-height:1;display:grid;place-content:center;font-weight:700"><span data-l="tn">${n.slice(3)}</span></div>`).join('')}
    ${st('c1', 90, 340, 'Test', '“a saved start is resumed without a key press”')}${st('c2', 470, 330, de ? 'Regel' : 'Rule', 'BR-11 … go on running from it without a key press')}${st('c3', 850, 310, de ? 'Frage' : 'Question', '“… the clock starts again at 45:00. Please check”')}${st('c4', 1210, 300, de ? 'Absicht' : 'Intent', de ? 'Ein Absturz kostet mich nicht auch noch die Uhr.' : 'A crash must not cost me the clock as well.')}`; },
  frame(s, r) {
    const cmd = 'Implement UC-1.'; show(r.term, s.p('go', 0.3)); r.cmd.textContent = cmd.slice(0, Math.floor(s.l('go', 1.1, 1.2) * cmd.length)); show(r.o1, s.p('red', 0.2)); show(r.o2, s.p('green', 0.2)); show(r.cap, s.p('id', 0.4)); const id = s.p('id', 0.4), tr = s.p('t1', 0.4), five = s.p('five', 0.4) * (1 - s.p('green', 0.3));
    r.t.forEach((d, i) => { const idle = TESTS[i][1]; show(d, s.p('red', 0.2, 0.3 + i * 0.03)); d.style.background = idle || s.e('green') > 0.2 + i * 0.03 ? '#17705a' : '#c42a17'; const dim = Math.max(i === T11 ? 0 : 0.7 * tr, idle ? 0 : 0.7 * five); if (dim > 0) d.style.opacity = 1 - dim; }); r.tn.forEach((n) => { n.style.opacity = id; });
    show(r.c1, s.p('t1', 0.4)); show(r.c2, s.p('t2', 0.4)); show(r.c3, s.p('t3', 0.4)); show(r.c4, s.p('t3', 0.4, 1.3));
  },
  thread(s) {                              // from the green square down to the test, then to the right
    const k = 0.24 * s.p('t1', 0.7) + 0.24 * s.p('t2', 0.6) + 0.24 * s.p('t3', 0.6) + 0.28 * s.p('t3', 0.8, 1.2), x = GX(T11) + 43, y = GY(T11) + 60, P = [...curve([[x, y], [x - 24, 484], [560, 505], [150, 507], [72, 526], [140, 544]], 16), [440, 544], [470, 544], [820, 544], [850, 544], [1180, 544], [1210, 544], [1510, 544]]; return k <= 0 ? { pts: [[-60, 850], [1660, 850]] } : { pts: part(P, Math.max(0.02, k + 0.26 * clamp(k * 4))), w: 8 };
  } });
