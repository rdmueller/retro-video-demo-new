// Act 2: first the spec, then the code. Everything shown here comes from the run that is in ../example.
import { scene, show, at, lerp, ease, clamp, out, esc, handle } from '../engine.js';
import { line, curve, part } from '../thread.js';
import { INSTANT, MODELS } from '../data.js';
import { box } from './names.js';

const pane = (k, x, y, w, h, html, size = 23) => `<div data-k="${k}" class="panel" style="${at(x, y, w, h)}padding:20px 26px;font-size:${size}px;line-height:1.42;overflow:hidden">${html}</div>`;

// ------------------------------------------------------------------ the moment between two sentences
const DX = 800, AY = 420, GAP = 13;
const dots = (n, x0, y0, dir, L) => { let i = 0, h = ''; n.forEach((c, m) => { for (let k = 0; k < c; k++, i++) { const x = x0 + dir * (Math.floor(i / 4) * 46), y = y0 + (i % 4) * 46; h += `<i data-l="d" data-x="${x}" data-y="${y}" data-s="${dir}" class="abs" style="left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:var(--fg);color:#fff;font:700 17px/34px 'Mono';font-style:normal;text-align:center">${'HSO'[m]}</i>`; } }); return h; };
scene('instant', { theme: 'day',
  html: (L) => { const de = L === 'de'; return `
    <div data-k="tl" style="${at(120, 226, 600)}text-align:right;font-size:36px;line-height:1.25"><span class="dim">${de ? 'Vor der Frist' : 'Before the deadline'}</span><br><b class="b">${de ? 'sofort speichern' : 'save at once'}</b></div>
    <div data-k="tr" style="${at(880, 226, 600)}font-size:36px;line-height:1.25"><span class="dim">${de ? 'Nach der Frist' : 'After the deadline'}</span><br><b class="b">${de ? 'als Antrag speichern' : 'store as a request'}</b></div>
    <div data-k="q" class="x red" style="${at(DX - 60, 204, 120)}font-size:120px;line-height:1;text-align:center">?</div>
    <div data-k="grip" style="${at(0, AY - 27)}width:54px;height:54px;margin-left:-27px;border-radius:50%;background:var(--bg);border:5px solid var(--fg)"><b data-k="time" class="mono abs nw" style="left:50%;top:62px;transform:translateX(-50%);font-size:26px;font-weight:700;padding:2px 10px"></b></div>
    <div data-k="n1" class="big" style="${at(120, 556, 250)}font-size:110px;text-align:right">11</div><div data-k="t1" style="${at(120, 664, 250)}text-align:right;font-size:28px">${de ? 'noch rechtzeitig' : 'still on time'}</div>
    <div data-k="n2" class="big" style="${at(1230, 556, 250)}font-size:110px">16</div><div data-k="t2" style="${at(1230, 664, 250)}font-size:28px">${de ? 'zu spät' : 'too late'}</div>
    ${dots(INSTANT.map((x) => x[0]), DX - 90, 566, -1, L)}${dots(INSTANT.map((x) => x[1]), DX + 90, 566, 1, L)}
    <div data-k="leg" class="dim" style="${at(480, 752, 640)}text-align:center;font-size:22px">H Haiku 5.5 · S Sonnet 5.6 · O Opus 5.6</div>`; },
  build(r, L, st) { handle(st, r.grip, 140, 1460, 'when', L === 'de' ? 'Zeitpunkt des Speicherns' : 'moment of saving'); },
  frame(s, r, st) {
    show(r.tl, s.p('txt', 0.4)); show(r.tr, s.p('txt', 0.4, 1.4)); show(r.q, s.p('hole', 0.4) * (st.user.when === undefined || Math.abs(st.user.when - 0.5) < 0.013 ? 1 : 0.12));
    const auto = lerp(0.2, 0.5, s.p('axis', 2.4, 0.3)), f = st.user.when ?? auto, near = Math.abs(f - 0.5) < 0.013, x = near ? DX : 140 + f * 1320, sec = near ? 0 : Math.round((x - DX) * 0.36); if (st.user.when === undefined) r.grip.setAttribute('aria-valuenow', Math.round(f * 100));
    r.grip.style.transform = `translateX(${x}px)`; show(r.grip, s.p('axis', 0.4)); const t = 86400 + sec, p = (v) => String(v).padStart(2, '0'); r.time.textContent = `${p(Math.floor(t / 3600) % 24)}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`;
    const a = s.p('s11', 0.5), b = s.p('s16', 0.5); show(r.n1, a); show(r.t1, a); show(r.n2, b); show(r.t2, b); show(r.leg, s.p('split', 0.5));
    r.d.forEach((d, i) => { const k = s.p('split', 0.9, 0.2 + (i % 11) * 0.05), X = Number(d.dataset.x), Y = Number(d.dataset.y); d.style.transform = `translate(${lerp(DX, X, k)}px, ${lerp(AY, Y, k)}px)`; show2(d, s.p('split', 0.2, 0.1)); });
  },
  thread(s) { const k = s.p('hole', 0.6) * GAP, u = s.p('axis', 0.1); return { pts: [[-60, AY], [DX - k * 1.6, AY]], w: 11, a: 1, more: [{ pts: [[DX + k * 1.6, AY], [1660, AY]], w: 11 }] }; } });
function show2(el, f) { el.style.opacity = f; el.style.visibility = f < 0.004 ? 'hidden' : ''; }

// ------------------------------------------------------------------ the model asks
scene('ask', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    ${pane('soc', 90, 176, 1420, 92, `<span class="mono" style="font-size:26px;line-height:52px">Clarify with the <b class="red" data-k="w1">Socratic Method</b>: at most three questions at a time, <b data-k="w2">MECE</b>.</span>`)}
    ${pane('q', 90, 306, 960, 276, `<b class="b" style="font-size:31px">2. Boundary: what exactly is “the deadline”?</b><div style="font-size:31px;line-height:1.4;margin-top:12px">A speaker opens the form at <b class="b">23:58</b> and clicks save at <b class="b">00:01</b>. […]<br><span data-k="hit" class="b">Which moment counts, and whose clock?</span></div>`)}
    <div data-k="others" class="dim" style="${at(1100, 316, 410)}font-size:27px;line-height:1.35">${de ? '1. In welchem Zustand darf ein Vortrag noch geändert werden?<br><br>3. Wo endet dieses Feature?' : '1. In which states may a talk still be changed?<br><br>3. Where does this feature end?'}</div>
    <div data-k="ans" style="${at(330, 622, 1180, 92)}background:var(--fg);color:#f6faf9;border-radius:6px;padding:0 28px;font-size:29px;line-height:92px" class="nw">2 ok: the server’s clock decides, and a save exactly at the deadline still counts.</div>
    <div data-k="done" class="b" style="${at(90, 740, 1420)}font-size:32px;text-align:right">${de ? '2 Runden, 6 Fragen' : '2 rounds, 6 questions'}</div>`; },
  frame(s, r) { show(r.soc, s.p('soc', 0.4)); r.w2.className = s.on('mece') ? 'red' : ''; show(r.q, s.p('q', 0.5)); show(r.others, s.p('q', 0.5, 1.2)); show(r.ans, s.p('ans', 0.4)); show(r.done, s.p('done', 0.4)); },
  thread(s, r, st) { const h = box(st, r.hit), y = h.y + h.h + 6, a = s.p('hit', 0.7), idle = [[-60, 850], [1660, 850]]; if (a <= 0) return { pts: idle }; const u = [[h.x, y], [h.x + h.w, y]], b = s.p('ans', 0.8); return { pts: b <= 0 ? [[lerp(-60, u[0][0], a), lerp(850, y, a)], [lerp(1660, u[1][0], a), lerp(850, y, a)]] : part([...u, ...curve([[u[1][0], y], [u[1][0] + 60, y + 16], [u[1][0] + 40, 622]], 10)], 0.8 + 0.2 * b), w: 7 }; } });

// ------------------------------------------------------------------ the spec on one page
const gh = 'font-size:23px;line-height:1.45';
scene('uc', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    ${pane('uc', 90, 150, 700, 414, `<b class="x" style="font-size:27px">UC-1: Change the abstract of a talk</b><div style="margin-top:8px"><span class="dim">Primary actor</span> Speaker who submitted the talk</div><ol data-k="main" style="padding-left:1.1em;margin-top:6px"><li>The speaker saves a new abstract.</li><li>The system checks the speaker, the state of the talk and the text (BR-1 to BR-4).</li><li>The system finds that the change is on time (BR-5) and saves it at once (BR-6).</li></ol><div data-k="ext" style="margin-top:6px"><b class="b">3a. The change is late:</b> the system stores a change request (BR-7), mails the committee (BR-8) …</div>`, 24)}
    ${pane('br', 830, 150, 680, 414, `<div class="dim">BR-3 If the new abstract is blank or longer than 2,000 characters, then the system shall refuse the change.</div><div data-k="br5" style="font-size:28px;line-height:1.36;margin:12px 0"><b class="x" data-k="b5">BR-5</b> The system shall treat a change as on time if the server receives it <b class="b">at or before</b> the conference’s deadline, and as late otherwise.</div><div class="dim">BR-6 When a valid change is on time, the system shall save it at once as the talk’s abstract.</div>`, 24)}
    ${pane('gh', 400, 590, 1110, 142, `<div class="mono" style="${gh}"><b>Scenario:</b> <b data-k="g5">BR-5</b>, BR-6 A change exactly at the deadline is saved<br>&nbsp;&nbsp;<b>When</b> the server receives Ada’s change to "New" exactly at the deadline<br>&nbsp;&nbsp;<b>Then</b> the abstract is "New", with no request and no mail</div>`)}
    <div data-k="size" style="${at(90, 588, 290)}"><span class="big" style="font-size:96px">93</span><br><span style="font-size:27px">${de ? 'Zeilen Spec' : 'lines of spec'}</span></div>
    <div data-k="names" class="x red" style="${at(90, 754, 1420)}font-size:44px;letter-spacing:-.02em">Cockburn. EARS. Gherkin.</div>`; },
  frame(s, r) { show(r.uc, s.p('uc', 0.5)); show(r.main, 0.3 + 0.7 * s.p('main', 0.4)); show(r.ext, 0.3 + 0.7 * s.p('ext', 0.4)); show(r.br, s.p('br', 0.5)); r.br5.className = s.on('br5') ? '' : 'dim'; r.g5.className = s.p('gh', 0.1, 1.1) > 0 ? 'red' : ''; show(r.gh, s.p('gh', 0.5)); show(r.size, s.p('size', 0.4)); show(r.names, s.p('names', 0.4)); },
  thread(s, r, st) {                       // from the rule to the example that proves it
    const a = box(st, r.b5), b = box(st, r.g5), k = s.p('br5', 0.6), g = s.p('gh', 0.9, 0.3), idle = [[-60, 850], [1660, 850]], y = a.y + a.h + 1; if (k <= 0) return { pts: idle };
    if (g <= 0) return { pts: [[lerp(-60, a.x, k), lerp(850, y, k)], [lerp(1660, a.x + a.w, k), lerp(850, y, k)]], w: 7 };
    return { pts: part([...line(a.x + a.w, y, a.x, y), ...curve([[a.x, y], [a.x - 40, y + 60], [806, 500], [760, 574], [b.x + b.w / 2 + 40, 577], [b.x + b.w / 2, b.y - 3]], 14)], 0.12 + 0.88 * g), w: 7 };
  } });

// ------------------------------------------------------------------ the minus that found the bug
const CY = 640;
scene('adr', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', row = (t, v, k = '') => `<tr><td style="padding:9px 16px 9px 0">${t}</td><td class="c mono" style="color:var(--dim)">0</td><td class="c mono" style="font-weight:700"${k}>${v}</td></tr>`; return `
    ${pane('adr', 90, 166, 1420, 316, `<b class="x" style="font-size:30px">ADR 1: Store the change request before mailing the committee</b> <span class="dim">Accepted</span>
      <table data-k="pugh" style="width:100%;margin-top:14px;border-collapse:collapse;font-size:27px;line-height:1.25"><tr class="dim" style="font-size:22px;border-bottom:2px solid var(--line)"><td style="padding-bottom:8px">Criterion</td><td class="c" style="width:200px">Mail first</td><td class="c" style="width:200px">Store first</td></tr>${row('The request survives a mail failure', '+1')}${row('The committee is never mailed about a request that was not stored', '+1')}${row('No request is stored without the committee being mailed', '<span data-k="m">−1</span>')}</table>`)}
    <div data-k="s1" class="b c" style="${at(230, CY - 34, 280, 68)}border:4px solid var(--fg);border-radius:6px;font-size:31px;line-height:60px;background:var(--bg)">${de ? 'speichern' : 'store'}</div><div data-k="s2" class="b c" style="${at(1090, CY - 34, 280, 68)}border:4px solid var(--fg);border-radius:6px;font-size:31px;line-height:60px;background:var(--bg)">${de ? 'Mail senden' : 'send mail'}</div>
    <div data-k="cr" class="b c" style="${at(600, CY + 44, 400)}font-size:30px">${de ? 'Absturz' : 'crash'}</div>
    <div data-k="mark" class="c" style="${at(170, CY + 48, 400)}font-size:28px;line-height:1.2"><b class="red x">${de ? 'noch nicht gemeldet' : 'not yet notified'}</b></div>
    <div data-k="early" class="b" style="${at(1010, CY + 80, 500)}font-size:30px;text-align:right">${de ? '0 Zeilen Code bis hierher' : '0 lines of code so far'}</div>`; },
  frame(s, r) { show(r.adr, s.p('adr', 0.4)); show(r.pugh, s.p('pugh', 0.4)); show(r.s1, s.p('h', 0.4, 1.6)); show(r.s2, s.p('h', 0.4, 2.4)); show(r.cr, s.p('crash', 0.3, 2.2)); show(r.mark, s.p('fix', 0.4)); show(r.early, s.p('early', 0.4)); },
  thread(s, r, st) {                       // it ties both steps together, and is cut between them
    const m = box(st, r.m), a = s.p('h', 0.8, 1.9), c = s.p('crash', 0.35, 2.2), d = c * 46, L0 = line(510, CY, 1090, CY), k = s.p('minus', 0.7), more = [], cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    if (k > 0) more.push({ pts: part(Array.from({ length: 40 }, (_, i) => { const w = -2.2 + (i / 39) * 6.7; return [cx + Math.cos(w) * (46 + i * 0.12), cy + Math.sin(w) * 27]; }), Math.max(0.03, k)), w: 6 });
    if (c > 0) more.push({ pts: curve([[800 + d, CY + d * 0.5], [860 + d * 0.5, CY + d * 0.1], [1000, CY], [1090, CY]]), w: 9 }); return { pts: a < 1 ? part(L0, Math.max(0.02, a)) : c > 0 ? curve([[510, CY], [600, CY], [740 - d * 0.5, CY + d * 0.1], [800 - d, CY + d * 0.5]]) : L0, w: 9, a: s.p('h', 0.2, 1.8), more };
  } });

// ------------------------------------------------------------------ the same question again, with a spec
const pearl = (l) => `<i data-l="${l}" class="abs" style="left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:var(--fg);border:3px solid var(--fg)"></i>`;
scene('again', { theme: 'day',
  html: (L) => { const de = L === 'de', nine = (l) => [...Array(9)].map(() => pearl(l)).join(''); return `
    <div data-k="a" style="${at(90, 236, 560)}font-size:34px;line-height:1.28"><b class="b">${de ? 'Genau zur Frist' : 'Exactly at the deadline'}</b><br><span class="dim">${de ? 'ohne Spec' : 'without a spec'}: 11 / 16</span></div>${nine('p')}<div data-k="ar" class="b" style="${at(1130, 352, 380)}font-size:30px;text-align:right">${de ? '9 von 9: rechtzeitig' : '9 of 9: on time'}</div>
    <div data-k="b" style="${at(90, 446, 560)}font-size:34px;line-height:1.28"><b class="b">${de ? 'Nur wer eingereicht hat' : 'Only who submitted it'}</b><br><span class="dim">${de ? 'nur Anker, ohne Spec' : 'anchor only, no spec'}: 3 / 9</span></div>${nine('q')}<div data-k="brr" class="b" style="${at(1130, 562, 380)}font-size:30px;text-align:right">${de ? '9 von 9: geprüft' : '9 of 9: checked'}</div>
    <div data-k="m1" class="x" style="${at(90, 664, 1400)}font-size:50px;letter-spacing:-.02em">${de ? 'Der Anker lenkt das Wie.' : 'The anchor steers the how.'} <span data-k="m2" class="red">${de ? 'Die Spec legt das Was fest.' : 'The spec settles the what.'}</span></div>`; },
  frame(s, r) { show(r.a, s.p('d1', 0.4)); show(r.b, s.p('d2', 0.4)); show(r.ar, s.p('d1', 0.4, 1.9)); show(r.brr, s.p('d2', 0.4, 1.9)); show(r.m1, s.p('m', 0.4)); show(r.m2, s.p('m2', 0.4)); for (const [l, c, y] of [['p', 'd1', 296], ['q', 'd2', 506]]) r[l].forEach((d, i) => { const k = s.p(c, 0.5, 0.5 + i * 0.13); d.style.transform = `translate(${lerp(1660, 700 + i * 92, out(k))}px, ${y}px)`; show2(d, k > 0 ? 1 : 0); }); },
  thread(s) { const b = s.p('d2', 0.8), way = [[640, 296], [1660, 296]]; return { pts: way, w: 8, more: b > 0 ? [{ pts: part([[1660, 506], [640, 506]], Math.max(0.02, b)), w: 8 }] : [] }; } });

// ------------------------------------------------------------------ the project file: names in red
const FILE = [['h', '# Call for Papers – how we work'], ['', ''], ['h', '## Requirements'], ['', 'Clarify with the *Socratic Method*: at most three questions at a time, *MECE*.'], ['', 'Ask me for decisions. Look up facts yourself.'], ['h', '## Spec (docs/spec.adoc)'], ['', '- Use cases: *fully dressed, according to Cockburn*'], ['', '- Business rules: *EARS* syntax, one numbered list (BR-1, BR-2, …)'], ['', '- Acceptance criteria: *Gherkin*. Each scenario names the rule it proves.'], ['h', '## Architecture (docs/adr/)'], ['', '- *ADRs according to Nygard*, with a three-point *Pugh matrix*'], ['h', '## Implementation'], ['', '- *TDD, London School*. Each test names the rule it proves.'], ['', '- *Conventional Commits*'], ['h', '## Review, in a fresh session'], ['', '- *Fagan Inspection*'], ['', '- *OWASP Top 10*'], ['d', '## Done means'], ['d', '1. All tests are green.'], ['d', '2. Every review finding is fixed or answered.'], ['d', '3. Spec and ADRs say what the code does.']];
scene('file', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="file" class="panel" style="${at(90, 150, 1090, 688)}padding:22px 26px"><div class="mono" style="font-size:22px;line-height:30.6px">${FILE.map(([k, t]) => `<div data-l="ln" style="white-space:pre;${k === 'h' ? 'font-weight:700' : ''}${t.includes('## Done') ? 'font-weight:700' : ''}" data-d="${k}">${t ? esc(t).replace(/\*([^*]+)\*/g, '<b data-l="word">$1</b>') : ' '}</div>`).join('')}</div></div>
    <div data-k="nm" class="mono dim" style="${at(1214, 168, 300)}font-size:27px">CLAUDE.md<br>AGENTS.md</div>
    <div data-k="share" style="${at(1214, 286, 300)}font-size:30px;line-height:1.3">${de ? 'liegt im Repository, wie der Code' : 'lives in the repository, like the code'}</div>
    <div data-k="study" style="${at(1214, 450, 300)}font-size:30px;line-height:1.3"><span class="big nw" style="font-size:76px">&gt; 20 %</span><br>${de ? 'mehr Kosten im Schnitt, aber nicht mehr gelöste Aufgaben' : 'more cost on average, but not more tasks solved'}<br><span class="dim" style="font-size:22px">arXiv 2602.11988</span></div>`; },
  frame(s, r) { show(r.file, s.p('file', 0.5)); show(r.nm, s.p('file', 0.4, 0.5)); const n = s.l('names', 1.6), d = s.p('done', 0.4); r.word.forEach((el, i) => { el.style.color = n * 12 > i ? 'var(--thread)' : ''; el.style.fontWeight = n * 12 > i ? 700 : 400; }); r.ln.forEach((el) => { el.style.opacity = d > 0 && !s.on('share') && el.dataset.d !== 'd' ? 1 - 0.62 * d : 1; }); show(r.share, s.p('share', 0.4)); show(r.study, s.p('short', 0.4, 1)); },
  thread(s) { return { pts: [[90, 152], [90, lerp(153, 836, s.p('file', 0.9))]], w: 9, a: s.p('file', 0.2) }; } });

// ------------------------------------------------------------------ red, green, and the way back
const RUNS = [['BR-1', 1], ['BR-2', 4], ['BR-3', 8], ['BR-4', 1], ['BR-5, BR-6', 1], ['BR-5, BR-7', 1], ['BR-7', 1], ['BR-8, BR-10, BR-11', 1], ['BR-9, BR-10', 1], ['BR-10', 1], ['BR-7', 1]];
const TESTS = RUNS.flatMap(([n, k]) => Array(k).fill(n)), T5 = TESTS.indexOf('BR-5, BR-6'), GX = (i) => 700 + (i % 7) * 117, GY = (i) => 190 + Math.floor(i / 7) * 88;
scene('run', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', st = (k, x, w, a, b) => `<div data-k="${k}" style="${at(x, 560, w)}"><span class="dim" style="font-size:24px">${a}</span><div style="font-size:29px;line-height:1.25;margin-top:4px" class="b">${b}</div></div>`; return `
    <div data-k="term" style="${at(90, 184, 540, 264)}background:var(--fg);color:#e6f1ef;border-radius:6px;padding:24px 28px" class="mono"><span style="color:#ff6a4d">&gt;</span> <span data-k="cmd" style="font-size:31px"></span><div style="font-size:24px;line-height:1.5;margin-top:18px"><div data-k="o1">64 s&nbsp;&nbsp;&nbsp;<b style="color:#ff8f78">21 tests, 21 failed</b></div><div data-k="o2">75 s&nbsp;&nbsp;&nbsp;<b style="color:#7fdcb8">21 tests, 21 passed</b></div></div></div>
    ${TESTS.map((n, i) => `<div data-l="t" class="mono c" style="${at(GX(i), GY(i), 107, 78)}border-radius:5px;color:#fff;font-size:17px;line-height:1.2;display:grid;place-content:center;font-weight:700"><span data-l="tn">${n.replace(/, /g, '<br>')}</span></div>`).join('')}
    ${st('c1', 90, 350, 'Test', '“a change exactly at the deadline is saved”')}${st('c2', 470, 330, de ? 'Regel' : 'Rule', 'BR-5 … at or before the conference’s deadline')}${st('c3', 850, 310, de ? 'Frage' : 'Question', '“Which moment counts, and whose clock?”')}${st('c4', 1210, 300, de ? 'Absicht' : 'Intent', de ? 'Kein Abstract geht um Mitternacht verloren.' : 'No abstract gets lost at midnight.')}`; },
  frame(s, r) {
    const cmd = 'Implement UC-1.'; show(r.term, s.p('go', 0.3)); r.cmd.textContent = cmd.slice(0, Math.floor(s.l('go', 1.1, 1.2) * cmd.length)); show(r.o1, s.p('red', 0.2)); show(r.o2, s.p('green', 0.2)); const id = s.p('id', 0.4), tr = s.p('t1', 0.4);
    r.t.forEach((d, i) => { show(d, s.p('red', 0.2, 0.3 + i * 0.045)); const g = s.e('green') > 0.2 + i * 0.04; d.style.background = g ? '#17705a' : '#c42a17'; if (tr > 0 && i !== T5) d.style.opacity = 1 - 0.7 * tr; }); r.tn.forEach((n) => { n.style.opacity = id; });
    show(r.c1, s.p('t1', 0.4)); show(r.c2, s.p('t2', 0.4)); show(r.c3, s.p('t3', 0.4)); show(r.c4, s.p('t3', 0.4, 1.3));
  },
  thread(s) {                              // from the green square down to the test, then to the right
    const k = 0.24 * s.p('t1', 0.7) + 0.24 * s.p('t2', 0.6) + 0.24 * s.p('t3', 0.6) + 0.28 * s.p('t3', 0.8, 1.2), x = GX(T5) + 53, y = GY(T5) + 78, P = [...curve([[x, y], [x - 24, 484], [560, 505], [150, 507], [72, 526], [140, 544]], 16), [440, 544], [470, 544], [820, 544], [850, 544], [1180, 544], [1210, 544], [1510, 544]]; return k <= 0 ? { pts: [[-60, 850], [1660, 850]] } : { pts: part(P, Math.max(0.02, k + 0.26 * clamp(k * 4))), w: 8 };
  } });
