// Deep dives for the stage. They have no narration: the speaker is the narration.
import { scene, show, at, lerp, clamp, esc, handle } from '../engine.js';
import { line, curve, part } from '../thread.js';
import { clockHtml } from '../stage-clock.js';
import { RUN, clockAt } from '../crash-log.js';
import { carry, BENCH, COUNTER, HOME } from '../places.js';
const show2 = (el, f) => { el.style.opacity = f; el.style.visibility = f < 0.004 ? 'hidden' : ''; };

// ------------------------------------------------------------------ the whole workflow
const PH = { de: ['Anforderungen', 'Architektur', 'Backlog', 'Umsetzung', 'Prüfung'], en: ['Requirements', 'Architecture', 'Backlog', 'Implementation', 'Checks'] };
const AN = [['Socratic Method', 'MECE', 'PRD', 'Use Cases, Cockburn', 'EARS', 'Gherkin'], ['arc42', 'C4', 'ADR, Nygard', 'Pugh Matrix', 'ATAM'], ['INVEST', 'MoSCoW'], ['TDD, London School', 'SOLID', 'DRY', 'Conventional Commits'], ['Fagan Inspection', 'OWASP Top 10', 'Exploratory Testing']];
scene('map', { theme: 'day', over: true,
  html: (L) => PH[L].map((n, i) => `<div data-l="c" style="${at(90 + i * 290, 226, 276)}"><b class="x" style="font-size:33px;letter-spacing:-.02em">${n}</b><div style="margin-top:62px;font-size:27.5px;line-height:1.75;letter-spacing:-.01em">${AN[i].map((a) => `<div>${a}</div>`).join('')}</div></div>`).join('') + `<div data-k="back" class="b" style="${at(90, 728, 1420)}font-size:32px">${L === 'de' ? 'Was dabei auffällt, geht zurück in die Spec.' : 'What turns up on the way goes back into the spec.'}</div><div data-k="cnt" class="x" style="${at(90, 722, 1420)}font-size:46px;letter-spacing:-.02em">${L === 'de' ? '20 Namen, kein Framework' : '20 names, no framework'}</div><div data-k="big" style="${at(90, 716, 1420)}font-size:32px;line-height:1.3"><b class="x" style="font-size:42px;letter-spacing:-.02em">Bausteinsicht</b><br>${L === 'de' ? '8 Use Cases, 12 ADRs, 34.000 Zeilen Go, alles offen auf GitHub' : '8 use cases, 12 ADRs, 34,000 lines of Go, all of it open on GitHub'}</div>`,
  frame(s, r) { r.c.forEach((el, i) => show(el, s.p(`p${i + 1}`, 0.5))); show(r.back, s.p('back', 0.5) * (1 - s.p('cnt', 0.3))); show(r.cnt, s.p('cnt', 0.4, 0.2) * (1 - s.p('big', 0.3))); show(r.big, s.p('big', 0.4, 0.3)); },
  thread(s) { let k = 0.03; for (let i = 1; i <= 5; i++) k += s.p(`p${i}`, 0.7) * 0.194; const b = s.p('back', 1.2), P = part(line(-60, 296, 1500, 296), k); return { pts: b > 0 ? [...P.slice(0, 159), ...part(curve([[1500, 296], [1545, 340], [1552, 420], [1552, 570], [1545, 650], [1500, 694], [1100, 694], [90, 694]], 20), Math.max(0.03, b))] : P, w: 10 }; } });

// ------------------------------------------------------------------ find your own anchors: the live demo
// Type a term, press Enter: claude.ai opens with the question filled in. Sending it and the voice mode are one click each over there.
export const question = (L, term) => (L === 'de' ? `Was verbindest du mit „${term}“? Antworte in höchstens fünf kurzen Sätzen, so wie man spricht.` : `What do you associate with “${term}”? Answer in at most five short sentences, the way people talk.`);
const ASKED = [['Working Backwards', [18, { de: 'Amazon und die Pressemitteilung', en: 'Amazon and the press release' }]], ['CERC', [9, { de: 'Krisenkommunikation', en: 'crisis communication' }], [8, { de: 'Strombehörde, Indien', en: 'electricity regulator, India' }], [1, { de: 'Cambridge', en: 'Cambridge' }]]];   // 18 runs per term, see data/demo.txt
const TICK = ['background:var(--thread)', 'background:var(--fg)', 'box-shadow:inset 0 0 0 3px var(--dim)'];
scene('own', { theme: 'deep', title: { de: 'So prüfst du deinen eigenen Anker', en: 'How to test your own anchor' },
  html: (L) => { const de = L === 'de', [head, tail] = question(L, '\n').split('\n'); return `<label for="term" style="${at(90, 168)}font-size:42px">${head.slice(0, -1)}</label>
    <input data-k="term" id="term" maxlength="44" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="${de ? 'Begriff aus dem Saal' : 'a term from the room'}" style="${at(90, 222, 1420, 132)}">
    <div style="${at(90, 390, 1060)}font-size:30px" class="dim">${tail.slice(2)}</div>
    <a data-k="go" class="b red nw" target="_blank" rel="noopener" style="${at(1190, 384, 320)}text-align:right;font-size:36px;text-decoration:none">${de ? 'Claude fragen' : 'Ask Claude'} ↵</a>
    ${ASKED.map(([name, ...hits], i) => `<div data-l="row" style="${at(90, 486 + i * 82, 1420)}"><b class="b nw" style="${at(0, 0, 400)}font-size:36px">${name}</b><div style="${at(420, 12)}display:flex;gap:7px">${hits.map(([n], j) => `<i style="width:16px;height:30px;border-radius:3px;${TICK[j]}"></i>`.repeat(n)).join('')}</div><div class="nw" style="${at(870, 4)}font-size:27px;line-height:1.3">${hits.map(([n, t], j) => `<span${j ? '' : ' class="red"'}>${n} × ${t[L]}</span>`).join(hits.length > 1 ? '<br>' : '')}</div></div>`).join('')}
    <div data-k="c" style="${at(90, 712, 740)}font-size:32px;line-height:1.3">${de ? 'Dann eine kleine Aufgabe lösen lassen, mit dem Namen und ohne.' : 'Then have it do a small task, with the name and without.'}</div>
    <div data-k="d" class="x red" style="${at(870, 710, 640)}font-size:38px;line-height:1.12;letter-spacing:-.02em">${de ? 'Was nur mit dem Namen auftaucht, hat der Name gebracht.' : 'What appears only with the name is what the name brought.'}</div>`; },
  build(r, L) {
    const { term, go } = r; let asked = null; const v = () => term.value.trim();
    const sync = () => { go.href = `https://claude.ai/new?q=${encodeURIComponent(question(L, v()))}`; go.style.visibility = v() ? '' : 'hidden'; term.style.fontSize = `${Math.min(112, 2500 / Math.max(1, term.value.length))}px`; }; sync();
    term.addEventListener('input', sync); for (const el of [term, go]) el.addEventListener('click', (e) => e.stopPropagation());
    go.addEventListener('click', () => {           // a new tab ends full screen: the first key after coming back restores it
      asked = v(); term.select(); if (document.fullscreenElement) window.addEventListener('focus', () => window.addEventListener('keydown', () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); }, { once: true, capture: true }), { once: true });
    });
    term.addEventListener('keydown', (e) => {      // letters go into the field; the keys that move the talk keep moving it while the field is empty or the question has been asked
      const k = e.key, idle = !v() || v() === asked; if (k === 'Escape') term.blur(); else if (k === 'Enter' && v() && navigator.onLine) { e.preventDefault(); go.click(); } else if (/^(Page|F\d)/.test(k) || (idle && /^(Arrow|Home|End|Enter| $)/.test(k)) || (k === 'Enter' && v())) return; e.stopPropagation();
    });
  },
  frame(s, r) { const fresh = s.mode === 'stage' && s.now < 1; if (fresh && !r.met) r.term.focus({ preventScroll: true }); r.met = fresh; r.row.forEach((el, i) => show(el, s.p('b', 0.5, i * 0.35))); for (const k of ['c', 'd']) show(r[k], s.p(k, 0.5)); }, thread() { return { pts: [[-60, 366], [1660, 366]], w: 9 }; } });

// ------------------------------------------------------------------ the recorded run, for the day the network fails
const LOG = [[3, 'Read', 'CLAUDE.md, docs/spec.adoc, docs/adr/'], [42, '', '“The spec covers UC-1 well enough to start. …”'], [73.3, 'Write', 'StageClockTest.java'], [79.1, 'Write', 'StageClock.java (stub)'], [84.6, 'gradle test', '36 tests, 31 failed', 'bad'], [94.1, 'Write', 'StageClock.java'], [102, 'gradle test', '36 tests, 36 passed', 'good'], [156.1, 'gradle test', '69 tests, 21 failed', 'bad'], [192, 'gradle test', '69 tests, 69 passed', 'good'], [216.1, '', '“… all tests pass. It isn’t done by your definition yet”']], PACE = 10;
scene('replay', { theme: 'day', title: { de: 'Der ganze Lauf in dreieinhalb Minuten', en: 'The whole run in three and a half minutes' },
  html: (L) => `<div style="${at(90, 156, 1420, 608)}background:#0e2a2f;color:#e6f1ef;border-radius:6px;padding:22px 32px" class="mono"><div style="font-size:34px"><span style="color:#ff6a4d">&gt;</span> Implement UC-1.</div><div style="margin-top:8px;font-size:30px;line-height:1.3">${LOG.map(([t, a, b, c]) => `<div data-l="ln" style="display:flex;gap:24px;margin-top:11px"><span style="color:#9abab9;width:94px;text-align:right;flex:none" class="nw">${t.toFixed(0)} s</span><span style="${c === 'bad' ? 'color:#ff8f78;font-weight:700' : c === 'good' ? 'color:#7fdcb8;font-weight:700' : ''}">${a ? `<b style="margin-right:18px">${a}</b>` : ''}${esc(b)}</span></div>`).join('')}</div></div>`,
  frame(s, r) { const t = s.e('go') * PACE; r.ln.forEach((el, i) => show2(el, t > LOG[i][0] ? 1 : 0)); },
  thread(s) { return { pts: [[90, 776], [lerp(91, 1510, clamp((s.e('go') * PACE) / 216)), 776]], w: 10 }; } });

// ------------------------------------------------------------------ two clocks, one crash: the recording of the demo in talk/crash
const PAIR = [['WithoutSpec', 90], ['WithSpec', 820]], moment = (s) => (s.on('up') ? Math.min(RUN.end, RUN.launched + s.e('up')) : s.on('go') ? Math.min(RUN.launched - 0.01, RUN.start + s.e('go')) : RUN.start);
scene('crash', { theme: 'day', title: { de: 'Nur eine Uhr weiß noch, wann es losging', en: 'Only one clock still knows when the talk began' }, first: { at: 'up', de: 'Was zeigen die Uhren nach einem Absturz?', en: 'What do the clocks show after a crash?' },
  html: (L) => { const de = L === 'de', name = de ? ['ohne Spec', 'mit Spec'] : ['without a spec', 'with the spec']; return `${PAIR.map(([, x], i) => `
    <div class="b" style="${at(x, 176, 690)}font-size:42px">${name[i]}</div>${clockHtml(`c${i}`, at(x, 240, 690, 300), 210)}
    <div data-k="p${i}" class="mono" style="${at(x, 584, 690)}font-size:31px;line-height:1.35"></div>`).join('')}
    <div style="${at(90, 734, 1000)}font-size:34px">${de ? 'Dasselbe Modell, derselbe Auftrag. Nur die Spec kam dazu.' : 'The same model, the same job. Only the spec was added.'}</div><div data-k="rec" class="dim" style="${at(1110, 738, 400)}font-size:28px;text-align:right">${de ? 'Aufzeichnung' : 'recording'}</div>`; },
  frame(s, r) {
    const de = s.lang === 'de', t = moment(s); show(r.rec, s.p('go', 0.3));
    PAIR.forEach(([clock], i) => { const c = clockAt(clock, t), dead = c.exit !== null, text = c.digits || '', el = r[`c${i}`], p = r[`p${i}`], say = dead ? `<b class="red">kill -9 ${c.pid}</b><br><span class="red">${de ? 'tot, Exit-Code' : 'dead, exit code'} ${c.exit}</span>` : `<span class="dim">${de ? 'Prozess' : 'process'} ${c.pid}</span>`;
      if (el.textContent !== text) el.textContent = text; el.dataset.color = c.digits ? 'green' : 'off'; if (p.dataset.is !== say) { p.innerHTML = say; p.dataset.is = say; } });
  },
  thread(s) {                                      // how long the talk has been running, as far as each clock knows: on the right it outlives the process
    const t = moment(s), [a, b] = PAIR.map(([clock, x]) => { const c = clockAt(clock, t), k = clock === 'WithoutSpec' && !c.digits ? 0 : clamp(c.known / 45); return { pts: line(x, 562, x + 690 * Math.max(0.012, k), 562), w: 9, a: k ? 1 : 0 }; });
    return { ...b, more: a.a ? [a] : [] };
  } });

// ------------------------------------------------------------------ legacy code: ask the code, then the people
scene('legacy', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', q = de ? ['Problem und Nutzer', 'Spezifikation', 'Architektur', 'Qualitätsziele', 'Risiken'] : ['Problem and users', 'Specification', 'Architecture', 'Quality goals', 'Risks']; return `
    <div data-k="fl" class="x nw" style="${at(90, 330, 1420)}font-size:${de ? 130 : 112}px;letter-spacing:-.04em;line-height:1">Code <span class="red">→</span> ${de ? 'Fragen' : 'Questions'} <span class="red">→</span> Spec</div>
    <div data-k="qs" style="${at(90, 190, 560)}font-size:38px;line-height:1.75">${q.map((x, i) => `<div data-l="q"><b class="x mono" style="font-size:32px;margin-right:18px">Q${i + 1}</b>${x}</div>`).join('')}</div>
    <div data-k="yes" style="${at(720, 196, 750)}"><b class="mono" style="font-size:32px">[ANSWERED]</b><div style="font-size:32px;line-height:1.3;margin-top:6px">${de ? 'steht im Code, mit Datei und Zeile' : 'is in the code, with file and line'}</div></div>
    <div data-k="no" style="${at(720, 346, 750)}"><b class="mono red" style="font-size:32px">[OPEN]</b><div style="font-size:32px;line-height:1.3;margin-top:6px">${de ? 'steht nicht im Code. Wen fragst du?' : 'is not in the code. Whom do you ask?'}</div></div>
    <div data-k="n" style="${at(90, 570, 780)}"><span class="big" style="font-size:150px">11</span><div style="${at(230, 6, 620)}font-size:32px;line-height:1.3">${de ? 'gezielte Fragen reichten in einem Experiment mit Bausteinsicht, damals 13.000 Zeilen Go, um die Lücke zur Originaldoku zu schließen.' : 'targeted questions were enough in an experiment with Bausteinsicht, then 13,000 lines of Go, to close the gap to the original documentation.'}</div></div>
    <div data-k="ct" style="${at(90, 574, 900)}"><b class="x" style="font-size:58px;letter-spacing:-.03em;line-height:1.05">Characterization Tests,<br>Feathers</b><div style="font-size:34px;line-height:1.3;margin-top:14px">${de ? 'Vor der Änderung festhalten, was der Code heute tut.' : 'Before the change, pin down what the code does today.'}</div></div>`; },
  world(s) {                               // the shelf is there and works, but the reason for it is in somebody's head: the warden's
    const no = s.p('no', 1.2), ask = s.on('no'); return { T: s.T, place: 'lib', deep: 0, a: ask ? no : 1 - s.p('flip', 0.6), fog: [16, 46], saw: ask ? carry(COUNTER, BENCH, 1, 0.5, -0.2, 0) : carry(COUNTER, HOME, s.p('h', 1.6, 1.2), 0.5, -0.5, 0.7), warden: ask ? s.p('no', 1.2, 0.4) : 0, lamp: s.p('no', 0.8, 1.0), cam: ask ? [-6.9, 3.0, 11.2] : [0.6, 2.9, 12.4], look: ask ? [-7.4, 2.6, -1] : [0.6, 2.2, -1] };
  },
  frame(s, r) { show(r.fl, s.p('flip', 0.4) * (1 - s.p('five', 0.3))); r.q.forEach((el, i) => show(el, s.p('five', 0.3, 0.2 + i * 0.16))); show(r.yes, s.p('yes', 0.5)); show(r.no, s.p('no', 0.5)); show(r.n, s.p('n', 0.5) * (1 - s.p('small', 0.3))); show(r.ct, s.p('small', 0.4, 0.3)); },
  thread(s) { const a = s.p('yes', 0.8), b = s.p('no', 0.8); return { pts: part(curve([[530, 226], [604, 226], [652, 216], [702, 216]]), Math.max(0.02, a)), w: 8, a: a > 0 ? 1 : 0, more: b > 0 ? [{ pts: part(curve([[530, 226], [604, 236], [642, 360], [702, 366]]), Math.max(0.02, b)), w: 8 }] : [] }; } });

// ------------------------------------------------------------------ the correction radius
scene('radius', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de'; return `<i data-k="ring" class="abs" style="left:620px;top:260px;width:360px;height:360px;border-radius:50%;border:4px dashed var(--dim)"></i><i data-k="goal" class="abs" style="left:784px;top:424px;width:32px;height:32px;border-radius:50%;background:var(--fg)"></i>
    <div data-k="in" style="${at(90, 300, 380)}font-size:33px;line-height:1.3"><b class="b">${de ? 'Innen' : 'Inside'}</b><br>${de ? 'Der Agent findet mit Tests und Review selbst zurück.' : 'With tests and review, the agent finds its own way back.'}</div>
    <div data-k="ex" style="${at(1130, 300, 380)}font-size:33px;line-height:1.3"><b class="b red">${de ? 'Außen' : 'Outside'}</b><br>${de ? 'Jede Runde verschlimmert es. Ein Mensch muss neu zielen.' : 'Every round makes it worse. A human has to aim again.'}<div data-k="sg" style="margin-top:26px"><b class="b">${de ? 'Zeichen dafür' : 'The sign'}</b><br>${de ? 'Er repariert seine eigene Reparatur.' : 'It repairs its own repair.'}</div></div>
    <div data-k="grip" style="${at(0, 414)}width:52px;height:52px;margin-left:-26px;border-radius:50%;background:var(--bg);border:5px solid var(--thread)"></div>
    <div data-k="sm" class="x" style="${at(90, 752, 1420)}font-size:36px;text-align:center">${de ? 'Je kleiner die Aufgabe, desto mehr Freiheit für den Agenten.' : 'The smaller the task, the more freedom for the agent.'}</div>`; },
  build(r, L, st) { handle(st, r.grip, 800, 1074, 'start', L === 'de' ? 'Startfehler' : 'initial error'); },
  frame(s, r, st) { const f = st.user.start ?? lerp(0.5, 0.74, s.p('ex', 1.2)); r.grip.style.transform = `translateX(${800 + f * 290}px)`; show(r.in, s.p('in', 0.5)); show(r.ex, s.p('ex', 0.5)); show(r.sg, s.p('sign', 0.4)); show(r.sm, s.p('sm', 0.5)); },
  thread(s, r, st) { const f = st.user.start ?? lerp(0.5, 0.74, s.p('ex', 1.2)), R0 = f * 290, g = R0 < 180 ? -1 : 1, P = []; for (let i = 0; i <= 260; i++) { const u = i / 260, a = u * Math.PI * 2 * 3.2, R = g < 0 ? R0 * (1 - u) ** 1.2 : R0 + (298 - R0) * (1 - (1 - u) ** 1.6) + 9 * Math.sin(u * 47); P.push([800 + Math.cos(a) * R, 440 + Math.sin(a) * R]); } return { pts: P, w: 8, a: s.p(0, 0.8, 0.4) }; } });

// ------------------------------------------------------------------ what the tool brings along, before anybody adds a framework
// Read in the documentation and the public source of the tools on 26 December 2026; every cell has its source in sources.js. 1 has it, 0.5 partly or switched off at first, 0 no or nothing found.
export const TOOLS = ['Claude Code', 'Codex', 'Antigravity', 'Gemini CLI', 'Vibe', 'OpenCode', 'Kiro'];
export const FEATURES = [['Subagents', 'Subagents', [1, 1, 1, 1, 1, 1, 1]], ['Projektdatei', 'project file', [1, 1, 1, 1, 1, 1, 1]], ['Skills', 'skills', [1, 1, 1, 1, 1, 1, 1]], ['Hooks', 'hooks', [1, 1, 1, 1, 1, 0.5, 1]], ['Plan Mode', 'plan mode', [1, 1, 1, 1, 0, 1, 1]], ['Code-Review', 'code review', [1, 1, 0, 0.5, 0, 1, 0.5]], ['Security-Review', 'security review', [1, 0.5, 0, 0.5, 0, 0, 0]], ['Sandbox', 'sandbox', [0.5, 1, 1, 0.5, 0, 0, 0.5]], ['andere Anbieter', 'other vendors', [0, 0.5, 1, 0, 1, 1, 1]], ['System Prompt offen', 'public system prompt', [0, 1, 0, 1, 1, 1, 0]]];
const FY = (i) => 226 + i * 50 + (i > 4 ? 14 : 0) + (i > 6 ? 14 : 0), FX2 = (j) => 520 + j * 150;
scene('motor', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', dot = (v) => `<svg width="30" height="30" viewBox="-15 -15 30 30" style="position:static;display:block"><circle r="12" fill="${v === 1 ? 'var(--fg)' : 'none'}" stroke="var(--fg)" stroke-width="3"/>${v === 0.5 ? '<path d="M0-12A12 12 0 0 0 0 12Z" fill="var(--fg)"/>' : ''}</svg>`; return `<div data-k="hl" class="panel abs" style="left:${FX2(0) - 72}px;top:160px;width:144px;height:602px"></div>
    ${TOOLS.map((t, j) => `<b class="b c nw" style="${at(FX2(j) - 75, 174, 150)}font-size:23px">${t}</b>`).join('')}
    ${FEATURES.map(([d, e, v], i) => `<div data-l="ro" style="inset:0"><span class="nw" style="${at(90, FY(i), 360)}font-size:29px">${de ? d : e}</span>${v.map((x, j) => `<div class="abs" style="left:${FX2(j) - 15}px;top:${FY(i) + 4}px">${dot(x)}</div>`).join('')}</div>`).join('')}
    <div data-k="less" class="panel" style="${at(510, 210, 1000)}padding:30px 40px;font-size:36px;line-height:1.36"><b class="x" style="font-size:44px">${de ? 'Und schon fliegt wieder etwas über Bord' : 'And things are going overboard again'}</b><div style="margin-top:16px">${de ? 'Claude Code: 80 % der Anleitung gestrichen (Juli)<br>Claude Code, Codex, OpenCode: Todo-Liste ab Werk aus<br>Mistral Vibe: Plan Mode entfernt (Oktober)' : 'Claude Code: 80% of the instructions deleted (July)<br>Claude Code, Codex, OpenCode: to-do list off by default<br>Mistral Vibe: plan mode removed (October)'}</div></div>
    <div data-k="ev" class="b" style="${at(90, 784, 1420)}font-size:36px;line-height:1.15">${de ? 'Was gestern ein Framework tat, tut heute das Werkzeug und morgen das Modell.' : 'What a framework did yesterday, the tool does today, and the model tomorrow.'}</div>`; },
  frame(s, r) { const G = (i) => (i < 5 ? s.p(['sub', 'pf', 'sk', 'sk', 'sk'][i], 0.35, i > 2 ? 1.2 + (i - 3) * 0.3 : 0) : i < 7 ? s.p('rev', 0.35, (i - 5) * 0.15) : s.p('miss', 0.35, (i - 7) * 0.12)); r.ro.forEach((el, i) => show(el, G(i) * (1 - 0.86 * s.p('less', 0.4)))); show(r.hl, s.p('rev', 0.4)); show(r.less, s.p('less', 0.4)); show(r.ev, s.p('ev', 0.4)); },
  thread(s) { return { pts: line(90, 836, 1510, 836), w: 9, a: s.p('ev', 0.5) }; } });
