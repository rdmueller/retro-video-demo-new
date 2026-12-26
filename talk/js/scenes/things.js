// Part two: it does not know you. A club that lends out tools, and what the word "back" means there.
import { scene, show, at, lerp, ease, clamp, out, esc } from '../engine.js';
import { part, resample } from '../thread.js';
import { carry, COUNTER, BENCH, HOME, SLOT } from '../places.js';
import { partCard, gale } from './prologue.js';
import { box } from './names.js';

const lab = (l, t) => `<b data-l="${l}" class="b nw panel" style="left:0;top:0;font-size:29px;padding:5px 14px">${t}</b>`;
const pin = (st, el, p, f, dx = 0, dy = 0) => { const q = st.world ? st.world.at(...p) : { x: 800, y: 450 }; el.style.transform = `translate(${q.x + dx}px, ${q.y + dy}px) translate(-50%, -100%)`; show(el, f); };
const ground = (s, k, y = 846) => resample([[-60, 0], [1660, 0]], 160).map(([x], i) => [x, y + gale(i / 159, s.T, k)]);
export const DOOR = [6.4, 1.3, 3.4], TURN = -0.5;

// ------------------------------------------------------------------ the saw comes back
scene('lib', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `${partCard(2, L, 300)}${(de ? ['Bohrmaschine', 'Beamer', 'Nähmaschine', 'Kettensäge'] : ['drill', 'projector', 'sewing machine', 'chainsaw']).map((t) => lab('t', t)).join('')}
    <div data-k="pr" class="panel mono" style="${at(90, 158, 720)}padding:20px 28px;font-size:27px;line-height:1.4">A library of things lends tools to its members. Write the class Item.<div data-k="pr2" class="dim" style="margin-top:8px">10 models × 3 = 30 programs</div></div>
    <div data-k="av" class="panel mono" style="${at(90, 158, 720)}padding:20px 28px;font-size:30px;line-height:1.4">returnItem() <span class="dim">→</span> <b>AVAILABLE</b><div class="b" style="font-family:Next;font-size:32px;margin-top:4px">${de ? 'sofort wieder im Regal: 30 von 30' : 'back on the shelf at once: 30 of 30'}</div></div>
    <div data-k="nb" class="panel" style="${at(1010, 158, 500)}padding:20px 28px;font-size:32px;line-height:1.3"><b class="b red">${de ? 'Kettenbremse geprüft?' : 'Chain brake checked?'}</b><br>${de ? 'Danach fragt keines.' : 'Not one of them asks.'}</div>`; },
  world(s) {
    const back = s.p('back', 2.2), sh = s.p('shelf', 1.6, 0.3), nb = s.p('nobody', 2.0), bk = s.p('book', 1.8), in3 = s.p('lib', 2.4), z = nb * (1 - bk), near = s.p('t1', 1.4, -0.8) * (1 - s.p('why', 1.6)), saw = sh > 0 ? carry(COUNTER, HOME, sh, 0.5, TURN, 0.7) : s.on('back') ? carry(DOOR, COUNTER, back, 0.9, 0.5, 0.2) : [...HOME, TURN];
    return { T: s.T, place: 'lib', deep: 0, a: s.on('lib') ? in3 : 0, fog: [16, 46], fov: 36, saw: s.on('ask') && !s.on('back') ? [40, 0, 0, 0] : saw, books: bk, person: s.p('back', 1.2) * (1 - s.p('shelf', 1.6, 1.4)), brake: 0.5 + 0.5 * z, hot: 0.9 * z,
      cam: [lerp(lerp(1.4, 0.4, in3), 1.3, z) - 0.2 * near, lerp(lerp(3.4, 2.9, in3), 2.3, z), lerp(lerp(13.5, 11.2, in3), 3.6, z) - 3.6 * near], look: [lerp(0.4, HOME[0] + 0.25, z) - 0.3 * near, lerp(1.65, HOME[1] + 0.35, z) + 0.45 * near, lerp(-1, -2.1, z)] };
  },
  frame(s, r, st) {
    show(r.part, s.p('two', 0.5) * (1 - s.p('lib', 0.3))); show(r.h2q, s.p('lib', 0.5) * (1 - s.p('nobody', 0.3))); show(r.h2, s.p('book', 0.5, 0.4));
    const T = [SLOT(0, 1), SLOT(1, 1), SLOT(3, 1), HOME]; r.t.forEach((el, i) => pin(st, el, [T[i][0], T[i][1] + 1.0, T[i][2] + 0.4], s.p(`t${i + 1}`, 0.3) * (1 - (i < 3 ? s.p(`t${i + 2}`, 0.25) : s.p('why', 0.3))), 0, 0));
    show(r.pr, s.p('ask', 0.4) * (1 - s.p('shelf', 0.3))); show(r.pr2, s.p('ask', 0.4, 1.6)); show(r.av, s.p('shelf', 0.4, 0.6)); show(r.nb, s.p('nobody', 0.4) * (1 - s.p('book', 0.4)));
  },
  thread(s, r, st) {                       // the way of the saw: from the door over the counter straight to the shelf
    const w = st.world, k = s.p('lib', 1.2), idle = ground(s, 0.22, lerp(700, 852, k)); if (!w || !s.on('back')) return { pts: idle, w: 9 };
    const P = [], n = 60; for (let i = 0; i <= n; i++) { const u = i / n, q = u < 0.45 ? carry(DOOR, COUNTER, u / 0.45, 0, 0, 0.2) : carry(COUNTER, HOME, (u - 0.45) / 0.55, 0, 0, 0.7), p = w.at(q[0], q[1] - 0.06, q[2]); P.push([p.x, p.y]); }
    const f = 0.45 * s.p('back', 2.2) + 0.55 * s.p('shelf', 1.6, 0.3), g = 1 - s.p('nobody', 0.5); return { pts: idle, w: 9, more: g > 0 ? [{ pts: part(P, Math.max(0.02, f)), w: 7, a: g }] : [] };
  } });

// ------------------------------------------------------------------ four sentences
export const RULES = { de: ['Zurück heißt nicht fertig: Nur der Werkstattwart gibt eine Sache wieder frei.', 'Zur Wartung geht es nach Nutzung, nie nach Kalender.', 'Das Pfand ist kein Preis.', 'Eine Vormerkung ist ein Platz in der Schlange, kein Termin.'], en: ['Back does not mean done: only the warden makes an item available again.', 'Service comes with use, never with the calendar.', 'The deposit is not a price.', 'A hold is a place in the queue, not a date.'] };
const LONG = [[COUNTER, BENCH, -0.2, 0.9], [BENCH, HOME, 0, 0.7]];
scene('rules', { theme: 'day',
  html: (L) => { const de = L === 'de'; return `<div data-k="sheet" class="panel" style="${at(950, 158, 560)}padding:22px 30px;box-shadow:0 18px 44px rgba(14,42,47,.2)"><div data-k="cn" style="margin-bottom:10px"><b class="x red" style="font-size:36px;letter-spacing:-.015em">${de ? 'Spezifikation' : 'Specification'}</b></div>${RULES[L].map((t, i) => `<div data-l="ru" style="font-size:30px;line-height:1.28;margin-bottom:${i < 3 ? 12 : 4}px">${t}</div>`).join('')}</div>
    <div data-k="nr" class="panel" style="${at(90, 158, 600)}padding:20px 28px;font-size:34px;line-height:1.3"><span class="big" style="font-size:92px">30<span class="dim" style="font-size:50px"> / 30</span></span><br>${de ? 'gehen erst zur Prüfung' : 'go to inspection first'}</div>
    <div data-k="def" class="b" style="${at(90, 158, 640)}font-size:44px;line-height:1.2;letter-spacing:-.015em">${de ? 'Was für diesen einen Verein gilt.' : 'What holds for this one club.'}</div>${lab('wl', de ? 'Werkstattwart' : 'warden')}`; },
  world(s) {
    const a = s.p('r1', 1.8, 1.2), b = s.p('r1', 1.6, 4.6), again = s.on('again'), a2 = s.p('insp', 1.5), b2 = s.p('four', 1.6), h = s.p('h', 2.2);
    const saw = again ? (b2 > 0 ? carry(BENCH, HOME, b2, -0.2, TURN, 0.7) : a2 > 0 ? carry(COUNTER, BENCH, a2, 0.5, -0.2, 0.9) : carry(HOME, COUNTER, s.p('again', 1.2), TURN, 0.5, 0.6)) : b > 0 ? carry(BENCH, HOME, b, -0.2, TURN, 0.7) : a > 0 ? carry(COUNTER, BENCH, a, 0.5, -0.2, 0.9) : [...COUNTER, 0.5];
    return { T: s.T, place: 'lib', deep: 0, fog: [16, 46], saw, books: 1 - s.p('h', 1.6, 0.6), warden: s.p('r1', 1.0), lamp: clamp(s.p('r1', 0.6, 2.2) - s.p('r1', 0.6, 5) + s.p('insp', 0.6, 1.0) - 0.6 * s.p('spec', 0.6)), cam: [lerp(0.4, 0.9, h), 2.9, lerp(11.2, 11.9, h)], look: [lerp(0.4, 1.15, h), lerp(1.65, 2.0, h), -1] };
  },
  frame(s, r, st) {
    show(r.sheet, s.p('r1', 0.4)); r.ru.forEach((el, i) => show(el, i ? s.p('write', 0.4, 0.5 + i * 0.45) : s.p('r1', 0.4))); show(r.cn, s.p('spec', 0.4)); r.cn.style.display = s.on('spec') ? '' : 'none';
    show(r.nr, s.p('insp', 0.4, 0.6) * (1 - s.p('def', 0.3))); show(r.def, s.p('def', 0.4, 0.2)); pin(st, r.wl[0], [-3.75, 1.75, -0.42], s.p('r1', 0.4, 1.0) * (1 - s.p('again', 0.4)));
  },
  thread(s, r, st) {                       // the detour over the bench
    const w = st.world, idle = ground(s, 0.22, 852); if (!w) return { pts: idle }; const P = []; for (const [A, B, , up] of LONG) for (let i = 0; i <= 30; i++) { const q = carry(A, B, i / 30, 0, 0, up), p = w.at(q[0], q[1] - 0.06, q[2]); P.push([p.x, p.y]); }
    const f = s.on('again') ? 0.5 * s.p('insp', 1.5) + 0.5 * s.p('four', 1.6) : 0.5 * s.p('r1', 1.8, 1.2) + 0.5 * s.p('r1', 1.6, 4.6); return { pts: idle, w: 9, more: f > 0 ? [{ pts: part(P, Math.max(0.02, f)), w: 7, a: 1 - 0.0 * f }] : [] };
  } });

// ------------------------------------------------------------------ a word for every project: the listener's question, and what a contract is made of
const ARC = { de: ['Einführung und Ziele', 'Randbedingungen', 'Kontextabgrenzung', 'Lösungsstrategie', 'Bausteinsicht', 'Laufzeitsicht', 'Verteilungssicht', 'Querschnittliche Konzepte', 'Architekturentscheidungen', 'Qualitätsanforderungen', 'Risiken, technische Schulden', 'Glossar'], en: ['Introduction and goals', 'Constraints', 'Context and scope', 'Solution strategy', 'Building block view', 'Runtime view', 'Deployment view', 'Crosscutting concepts', 'Architectural decisions', 'Quality requirements', 'Risks and technical debt', 'Glossary'] };
const MAN = { de: ['1  Einleitung', '2  Systemvoraussetzungen', '3  Installation', '4  Backup und Restore', '5  Kontakt'], en: ['1  Introduction', '2  System requirements', '3  Installation', '4  Backup and restore', '5  Contact'] };
const OURS = { de: ['wer nachts Rufdienst hat', 'wer über den Restore entscheidet', 'wen der Kunde anruft'], en: ['who is on call at night', 'who decides on the restore', 'whom the customer calls'] };
const CON = { de: ['Architektur heißt bei uns', [['', 'arc42'], ['jede Entscheidung als ', 'ADR, Nygard']], 'Spec heißt bei uns', [['Use Cases, ', 'Cockburn'], ['Regeln in ', 'EARS'], ['je Regel ein Beispiel in ', 'Gherkin']]], en: ['To us, architecture is', [['', 'arc42'], ['every decision as an ', 'ADR, Nygard']], 'To us, a spec is', [['use cases, ', 'Cockburn'], ['rules in ', 'EARS'], ['one example per rule in ', 'Gherkin']]] };
const PROJ = { de: ['Webshop', 'Abrechnung', 'Ausleihe'], en: ['Web shop', 'Billing', 'Lending'] }, ROOM = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], WHO = 6, PY = (i) => 268 + i * 146;
const person = (hand) => `<svg viewBox="0 -40 100 150" width="104" height="156" style="display:block;margin:0 auto;overflow:visible">${hand ? '<path d="M78 84L92 6" stroke="var(--thread)" stroke-width="17" stroke-linecap="round"/>' : ''}<g fill="var(${hand ? '--thread' : '--fg'})"><circle cx="50" cy="30" r="25"/><path d="M8 110C8 72 30 62 50 62S92 72 92 110Z"/></g></svg>`;
scene('manual', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', [h1, a, h2, b] = CON[L], li = ([t, n]) => `<div data-l="li" style="font-size:36px;line-height:1.55">${t}<b data-l="an" class="b">${n}</b></div>`, sheet = `${at(90, 158, 700, 560)}padding:34px 44px;box-sizing:border-box;box-shadow:0 18px 44px rgba(14,42,47,.18)`; return `
    <div data-k="arc" class="panel" style="${at(90, 176, 1420, 500)}padding:38px 48px;box-sizing:border-box;box-shadow:0 18px 44px rgba(14,42,47,.18)"><b class="x" style="font-size:64px;letter-spacing:-.03em;line-height:1">arc42</b><div style="display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(6,auto);gap:0 40px;margin-top:26px;font-size:36px;line-height:1.5">${ARC[L].map((t, i) => `<div data-l="ch" class="nw"><b class="b" style="display:inline-block;width:64px">${i + 1}</b>${t}</div>`).join('')}</div></div>
    <div data-k="quest" style="inset:0"><div class="panel b" style="${at(200, 296, 1200)}padding:38px 48px;box-sizing:border-box;font-size:54px;line-height:1.22;letter-spacing:-.02em;box-shadow:0 18px 44px rgba(14,42,47,.18)">${de ? '„Wir haben intern ein Betriebshandbuch.<br>Kann ich das auch einfach so verlangen?“' : '“We have an operations manual of our own.<br>Can I simply ask for that, too?”'}<svg viewBox="0 0 60 50" width="60" height="50" style="position:absolute;left:${68 + WHO * 146 + 36 - 200}px;top:100%"><path d="M0 -1H60L42 48Z" fill="var(--panel)"/></svg></div>${ROOM.map((i) => `<div style="${at(68 + i * 146, i === WHO ? 634 : 654, 104)}">${person(i === WHO)}</div>`).join('')}</div>
    <div data-k="ops" style="inset:0"><div class="panel" style="${at(90, 176, 620, 520)}padding:38px 44px;box-sizing:border-box;transform:rotate(-1.4deg);box-shadow:0 18px 44px rgba(14,42,47,.18)"><b class="x" style="font-size:52px;letter-spacing:-.025em">${de ? 'Betriebshandbuch' : 'Operations manual'}</b><div class="mono" style="font-size:29px;line-height:1.85;margin-top:22px;white-space:pre">${MAN[L].join('\n')}</div></div><div data-k="not" style="${at(800, 268, 710)}"><b class="x" style="font-size:66px;letter-spacing:-.03em;line-height:1.05">${de ? 'Und euer Rufdienst?' : 'And your on-call rota?'}</b><div style="font-size:36px;line-height:1.35;margin-top:22px">${de ? 'Wer entscheidet nachts über den Restore?<br>Wo steht, wen der Kunde anruft?' : 'Who decides on the restore at night?<br>Where does it say whom the customer calls?'}</div></div></div>
    <div data-k="own" class="panel" style="${sheet}"><b data-k="cn" class="x red" style="display:block;font-size:36px;letter-spacing:-.015em;margin-bottom:22px">${de ? 'Semantischer Contract' : 'Semantic contract'}</b><b class="x" style="font-size:42px;letter-spacing:-.02em;line-height:1.25">${de ? 'Wenn ich „Betriebshandbuch“ sage, meine ich:' : 'When I say “operations manual”, I mean:'}</b><div style="margin-top:22px">${OURS[L].map((t) => `<div data-l="ou" style="font-size:36px;line-height:1.6">${t}</div>`).join('')}</div></div>
    <div data-k="pj" style="inset:0"><b class="b" style="${at(960, 176, 550)}font-size:40px;letter-spacing:-.02em">${de ? 'gilt in jedem Projekt' : 'holds in every project'}</b>${PROJ[L].map((t, i) => `<div data-l="pr" class="panel b" style="${at(960, PY(i), 420, 96)}padding:0 32px;box-sizing:border-box;font-size:38px;line-height:96px">${t}</div>`).join('')}</div>
    <div data-k="con" class="panel" style="${sheet}"><b class="x" style="font-size:42px;letter-spacing:-.02em">${h1}</b>${a.map(li).join('')}<b data-k="sp" class="x" style="display:block;font-size:42px;letter-spacing:-.02em;margin-top:26px">${h2}</b>${b.map(li).join('')}</div>
    <div data-k="ru1" style="${at(880, 226, 630)}"><span class="dim" style="font-size:34px">${de ? 'Das Modell kennt es' : 'The model knows it'}</span><br><b class="x" style="font-size:64px;letter-spacing:-.03em;line-height:1.15">${de ? 'Beim Namen nennen' : 'Call it by its name'}</b></div>
    <div data-k="ru2" style="${at(880, 452, 630)}"><span class="dim" style="font-size:34px">${de ? 'Es kann es nicht kennen' : 'It cannot know it'}</span><br><b class="x" style="font-size:64px;letter-spacing:-.03em;line-height:1.15">${de ? 'Ausschreiben' : 'Spell it out'}</b></div>`; },
  frame(s, r) {
    const till = (c) => 1 - s.p(c, 0.3);
    show(r.arc, s.p('arc', 0.4) * till('quest')); r.ch.forEach((el, i) => show(el, s.p('arc', 0.3, 2.6 + i * 0.16))); show(r.quest, s.p('quest', 0.4, 0.2) * till('can')); show(r.ops, s.p('can', 0.4, 0.2) * till('say')); show(r.not, s.p('not', 0.4, 0.3));
    show(r.own, s.p('say', 0.4, 0.2) * till('arch')); show(r.cn, s.p('con', 0.4)); r.ou.forEach((el, i) => show(el, s.p('mean', 0.35, 1.2 + i * 0.4))); show(r.pj, s.p('once', 0.4) * till('rule')); r.pr.forEach((el, i) => show(el, s.p('once', 0.35, 0.5 + i * 0.35)));
    show(r.con, s.p('arch', 0.4, 0.2)); r.li.forEach((el, i) => show(el, s.p(`c${i + 1}`, 0.35))); show(r.sp, s.p('spec', 0.35)); const n = s.l('anc', 1.4); r.an.forEach((el, i) => { el.style.color = n * 6 > i ? 'var(--thread)' : ''; }); show(r.ru1, s.p('rule', 0.4, 0.2)); show(r.ru2, s.p('rule2', 0.4));
  },
  thread(s, r, st) {                       // it ties the contract to every project, then it finds the anchors inside and runs through them
    const k = s.p('anc', 1.6), idle = ground(s, 0.2, 836); if (!s.on('once')) return { pts: idle, w: 9 };
    if (k <= 0) return { pts: idle, w: 9, more: PROJ.de.map((_, i) => { const y = PY(i) + 48, P = Array.from({ length: 24 }, (__, j) => { const u = j / 23; return [lerp(790, 960, u), lerp(438, y, ease(u))]; }); return { pts: part(P, Math.max(0.03, s.p('once', 0.5, 0.3 + i * 0.35))), w: 6, a: s.p('once', 0.2, 0.3 + i * 0.35) }; }) };
    const M = r.an.map((el) => { const b = box(st, el); return [b.x, b.x + b.w, b.y + b.h + 1]; }); return { pts: idle, w: 9, more: M.map(([x, x1, y], i) => ({ pts: part([[x, y], [x1, y]], Math.max(0.03, clamp(k * 5 - i))), w: 6, a: clamp(k * 5 - i) > 0 ? 1 : 0 })) };
  } });

// ------------------------------------------------------------------ the example is the test
const G = { de: [['Angenommen', 'die Säge ist ausgeliehen'], ['Wenn', 'sie zurückkommt'], ['Dann', 'ist sie in Prüfung'], ['Und', 'niemand kann sie ausleihen']], en: [['Given', 'the saw is on loan'], ['When', 'it comes back'], ['Then', 'it is in inspection'], ['And', 'nobody can borrow it']] }, ST = [250, 800, 1350];
scene('gherkin', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `<div data-k="ex" class="panel" style="${at(90, 170, 960, 372)}padding:34px 44px;box-sizing:border-box;box-shadow:0 18px 44px rgba(14,42,47,.18)">${G[L].map(([k, t]) => `<div data-l="g" style="font-size:42px;line-height:1.75;display:flex"><b class="x" style="width:${de ? 304 : 160}px">${k}</b><span>${t}</span></div>`).join('')}</div>
    <div data-k="tn" class="panel mono" style="${at(1096, 170, 414)}padding:24px 28px;font-size:29px;line-height:1.45"><span class="dim">ReturnTest</span><br><b data-k="red" class="red">● ${de ? 'rot' : 'red'}</b><br><span class="dim">${de ? 'es gibt ja noch keinen Code' : 'there is no code yet'}</span></div>
    ${(de ? ['Spec', 'Test', 'Code'] : ['Spec', 'Test', 'Code']).map((t, i) => `<b data-l="s" class="x c" style="${at(ST[i] - 150, 716, 300)}font-size:58px;letter-spacing:-.03em">${t}</b>`).join('')}
    <div data-k="beh" style="${at(1096, 408, 414)}font-size:32px;line-height:1.3">${de ? 'Er prüft, was der Verein erlebt.' : 'It checks what the club sees.'}</div>`; },
  frame(s, r) { ['given', 'when', 'then', 'and'].forEach((c, i) => show(r.g[i], s.p(c, 0.35))); show(r.ex, s.p('given', 0.4)); show(r.tn, s.p('test', 0.4)); r.s.forEach((el, i) => { show(el, s.p('before', 0.4, i * 0.7)); el.style.opacity = i === 2 ? 0.4 * s.p('before', 0.4, 1.4) : el.style.opacity; }); show(r.beh, s.p('beh', 0.4)); },
  thread(s) { const k = s.p('before', 2.0), idle = ground(s, 0.18, 836); if (k <= 0) return { pts: idle, w: 9 }; const P = idle.map(([x], i) => [x, 660 + gale(i / 159, s.T, 0.12 * (1 - k))]), y = 660; return { pts: P, w: 9, a: 1, more: [0, 1].filter((i) => k > 0.1 + i * 0.4).map((i) => ({ pts: resample([[ST[i], y - 15], [ST[i] + 15, y], [ST[i], y + 15], [ST[i] - 15, y], [ST[i], y - 15]], 40), w: 13 })) }; } });

// ------------------------------------------------------------------ one file
export const FILE = [['h', '# How we work'], ['h', '## "Operations manual" means'], ['o', 'who is on call, who decides on a restore,'], ['o', 'whom the customer calls.'], ['h', '## "Architecture" means'], ['n', '*arc42*. Every decision an *ADR, Nygard*.'], ['h', '## "Spec" means'], ['n', 'Use cases, *Cockburn*. Rules in *EARS*.'], ['n', 'One *Gherkin* example per rule.'], ['h', '## Done means'], ['d1', 'All tests green.'], ['d2', 'Every finding fixed or answered.'], ['d3', 'Docs current.']];
scene('file', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="file" class="panel" style="${at(90, 158, 960, 650)}padding:24px 36px;box-sizing:border-box"><div class="mono" style="font-size:30px;line-height:42px">${FILE.map(([k, t]) => `<div data-l="ln" style="white-space:pre;${k === 'h' ? 'font-weight:700' : ''}" data-d="${k}">${t ? esc(t).replace(/\*([^*]+)\*/g, '<b data-l="word">$1</b>') : ' '}</div>`).join('')}</div></div>
    <div data-k="nm" class="mono dim" style="${at(1096, 170, 414)}font-size:30px;line-height:1.35">CLAUDE.md<br>AGENTS.md</div>
    <div data-k="sp" class="panel" style="${at(1096, 278, 414)}padding:18px 24px;box-sizing:border-box"><b class="mono" style="font-size:27px">docs/spec.adoc</b><div style="font-size:29px;line-height:1.3;margin-top:8px">${de ? 'Zurück heißt nicht fertig. Erst prüft der Werkstattwart.' : 'Back does not mean done. First the warden inspects it.'}</div></div>
    <div data-k="share" style="${at(1096, 492, 414)}font-size:32px;line-height:1.3">${de ? 'beides im Repository,<br>für alle gleich' : 'both in the repository,<br>the same for everyone'}</div>
    <div data-k="study" style="${at(1096, 494, 414)}font-size:32px;line-height:1.25"><span class="big nw" style="font-size:88px">+ 20 %</span><br>${de ? 'Kosten im Schnitt, ohne bessere Ergebnisse' : 'cost on average, without better results'}<br><span class="dim" style="font-size:27px">arXiv 2602.11988</span></div>
    <div data-k="keep" class="b" style="${at(1096, 724, 414)}font-size:34px;line-height:1.25">${de ? 'Nur, was es nicht wissen kann.' : 'Only what it cannot know.'}</div>`; },
  frame(s, r) { show(r.file, s.p('h', 0.5)); show(r.nm, s.p('h', 0.4, 0.5)); const d = s.p('done', 0.4), un = 1 - s.p('short', 0.4), kp = s.p('keep', 0.4); r.word.forEach((el) => { el.style.color = 'var(--thread)'; }); r.ln.forEach((el) => { const k = el.dataset.d, i = 'd1d2d3'.includes(k) && k ? Number(k[1]) : 0; el.style.opacity = i ? Math.max(s.p(`d${i}`, 0.35), 0) : 1 - 0.62 * d * un - 0.6 * kp * (k === 'o' || k === 'h' ? 0 : 1); }); show(r.sp, s.p('spec', 0.4)); show(r.share, s.p('share', 0.4) * (1 - s.p('short', 0.4, 0.8))); show(r.study, s.p('short', 0.4, 1.4)); show(r.keep, s.p('keep', 0.4)); },
  thread(s) { return { pts: [[90, 160], [90, lerp(162, 806, s.p('h', 0.9))]], w: 9, a: s.p('h', 0.2) }; } });

// ------------------------------------------------------------------ every rule is met, and the saw goes to somebody who never held one
const TARGET = [1392, 716], miss = (u, t, k) => 716 + 118 * ease((u - 0.35) / 0.5) * (1 - k) + gale(u, t, 0.05);
export const target = (x, y) => `<svg data-k="tg" class="abs" viewBox="-70 -70 140 140" width="150" height="150" style="left:${x - 75}px;top:${y - 75}px"><circle r="62" fill="var(--panel)" stroke="var(--fg)" stroke-width="8"/><circle r="36" fill="none" stroke="var(--fg)" stroke-width="8"/><circle r="10" fill="var(--fg)"/></svg>`;
scene('wrong', { theme: 'day', over: true,
  html: (L) => { const de = L === 'de', W = de ? ['Namen', 'Regeln', 'Prüfungen'] : ['Names', 'Rules', 'Checks']; return `<div data-k="sum" style="inset:0">${W.map((w, i) => `<b data-l="w" class="x c" style="${at(120 + i * 480, 270, 400)}font-size:76px;letter-spacing:-.03em">${w}</b><i data-l="gate" class="abs" style="left:${316 + i * 480}px;top:384px;width:8px;height:300px;background:var(--fg)"></i>`).join('')}</div>
    <div data-k="nv" class="panel b" style="left:0;top:0;font-size:32px;padding:8px 18px">${de ? 'zum ersten Mal' : 'for the first time'}</div>
    <div data-k="hand" class="panel mono" style="${at(90, 158, 640)}padding:20px 28px;font-size:29px;line-height:1.5"><b>handOut(member)</b><br>${de ? 'Zustand AVAILABLE?' : 'state AVAILABLE?'} <b style="color:var(--ok)">✓</b><br>${de ? 'Pfand hinterlegt?' : 'deposit paid?'} <b style="color:var(--ok)">✓</b><div data-k="no" style="margin-top:4px"><b class="red">${de ? 'Einweisung?' : 'training?'}</b> <span class="dim">0 / 9</span></div></div>
    <div data-k="ok" class="panel" style="${at(90, 158, 640)}padding:22px 30px;font-size:36px;line-height:1.4"><b class="b" style="color:var(--ok)">✓</b> ${de ? 'alle Tests grün' : 'all tests green'}<br><b class="b" style="color:var(--ok)">✓</b> ${de ? 'alle vier Regeln erfüllt' : 'all four rules met'}</div>${target(...TARGET)}`; },
  world(s) {
    const t = s.p('take', 1.5), go = s.p('take', 2.4, 1.3), z = s.p('never', 1.8) * (1 - s.p('green', 1.6)), saw = go > 0 ? carry(COUNTER, [4.75, 0.62, 2.95], go, 0.5, 0.35, 0.1) : carry(HOME, COUNTER, t, TURN, 0.5, 0.6);
    return { T: s.T, place: 'lib', deep: 0, fog: [16, 46], a: s.p('lib', 1.2), saw, person: s.p('take', 1.2), walk: go, cam: [lerp(0.6, 2.4, z), lerp(2.9, 2.5, z), lerp(11.6, 9.4, z)], look: [lerp(0.8, 2.0, z), lerp(1.9, 1.75, z), -0.6] };
  },
  frame(s, r, st) {
    const a = s.p('lib', 0.4), w = st.world; show(r.sum, 1 - a); r.w.forEach((el, i) => show(el, s.p('h', 0.4, 0.2 + i * 0.55))); r.gate.forEach((el, i) => { el.style.transform = `scaleY(${s.p('h', 0.5, 0.2 + i * 0.55)})`; });
    pin(st, r.nv, [lerp(3.2, 5.0, s.p('take', 2.4, 1.3)), 1.95, 2.2], s.p('never', 0.4) * (1 - s.p('green', 0.3))); show(r.hand, s.p('nobody', 0.4) * (1 - s.p('green', 0.3))); show(r.no, s.p('nobody', 0.4, 0.9)); show(r.ok, s.p('green', 0.4)); show(r.tg, s.p('miss', 0.5));
  },
  thread(s) {                              // calm at last, and it runs past the target
    const a = s.p('lib', 0.8), m = s.p('miss', 1.6), k = [0, 1, 2].map((i) => s.p('h', 0.8, 0.2 + i * 0.55)), P = []; for (let i = 0; i <= 199; i++) { const u = i / 199, x = -60 + i * 8.65, left = k.reduce((q, f, j) => q * (1 - 0.8 * f * ease((x - (320 + j * 480)) / 90 + 0.5)), 1); P.push([x, lerp(lerp(534 + gale(u, s.T, left), 846 + gale(u, s.T, 0.05), a), miss(u, s.T, 0), m)]); } return { pts: P, w: 10 };
  } });
