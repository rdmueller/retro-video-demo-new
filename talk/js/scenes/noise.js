// Act 3: the channel is noisy, so correct the errors.
import { scene, show, at, lerp, ease, clamp, out, esc, rand, handle } from '../engine.js';
import { line, curve, part } from '../thread.js';

const show2 = (el, f) => { el.style.opacity = f; el.style.visibility = f < 0.004 ? 'hidden' : ''; };
const jag = rand(1948), J = Array.from({ length: 400 }, () => jag() * 2 - 1);
const noise = (u, t) => { const x = u * 90 + t * 6, i = Math.floor(x), f = x - i; return lerp(J[((i % 400) + 400) % 400], J[((i + 1) % 400 + 400) % 400], f); };

// ------------------------------------------------------------------ Shannon's figure 1, redrawn
const BY = 430, BX = [90, 386, 730, 996, 1282], BW = [228, 228, 150, 228, 228];
scene('shannon', { theme: 'deep',
  html: (L) => { const de = L === 'de', old = ['INFORMATION<br>SOURCE', 'TRANSMITTER', '', 'RECEIVER', 'DESTINATION'], neu = de ? ['Du', 'Spec', 'Sprach-<br>modell', 'Prüfungen', 'Software'] : ['You', 'Spec', 'Language<br>model', 'Checks', 'Software'], b = (i, x, y, w, h) => `<div data-l="bx" class="c" style="${at(x, y, w, h)}border:3px solid var(--fg);background:var(--bg);display:grid;place-items:center"><span data-l="ol" class="abs mono" style="font-size:22px;line-height:1.25">${old[i]}</span><b data-l="nw" class="abs x" style="font-size:${i === 2 ? 30 : 36}px;line-height:1.1;letter-spacing:-.01em">${neu[i]}</b></div>`; return `
    ${BX.map((x, i) => b(i, x, BY - 58, BW[i], 116)).join('')}
    <div data-k="ns" class="c" style="${at(691, BY + 134, 228, 96)}border:3px solid var(--fg);background:var(--bg);display:grid;place-items:center"><span class="mono" data-k="n0" style="font-size:22px;line-height:1.25">NOISE<br>SOURCE</span></div><i data-k="na" class="abs" style="left:803px;top:${BY + 58}px;width:4px;height:76px;background:var(--fg)"></i>
    <div data-k="ask" style="inset:0"><div class="mono" style="${at(90, 358, 560)}font-size:28px">${de ? 'Was gilt genau zur Frist?' : 'Exactly at the deadline?'}</div><b data-k="yes" class="x" style="${at(1120, 300, 420)}font-size:40px">${de ? 'noch rechtzeitig' : 'still on time'}</b><b data-k="late" class="x" style="${at(1120, 510, 420)}font-size:40px">${de ? 'zu spät' : 'too late'}</b><div class="dim" style="${at(90, 462, 560)}font-size:28px;line-height:1.3">${de ? 'dasselbe Modell, derselbe Prompt' : 'same model, same prompt'}</div></div>
    <div data-k="cap" class="dim" style="${at(90, 196, 1400)}font-size:27px">C. E. Shannon, A Mathematical Theory of Communication, 1948, Fig. 1</div>
    <div data-k="ingo" class="dim" style="${at(90, 196, 1400)}font-size:27px">${de ? 'Ingo Eichhorst, JavaLand 2026' : 'Ingo Eichhorst, JavaLand 2026'}</div>
    <div data-k="princ" class="x" style="${at(90, 694, 1420)}font-size:46px;letter-spacing:-.02em;line-height:1.12">${de ? 'Verlässlicher Code kommt aus der <span class="red">Fehlerkorrektur</span>.' : 'Reliable code comes from <span class="red">error correction</span>.'}</div>`; },
  frame(s, r) { show(r.ask, s.p('two', 0.4) * (1 - s.p('fig', 0.4))); show(r.yes, s.p('two', 0.4, 4.2)); show(r.late, s.p('two', 0.4, 4.6)); const f = s.p('fig', 0.6), k = (i) => s.p('ingo', 0.5, 0.6 + i * 0.3) * (i === 2 ? s.p('llm', 0.5) : 1); r.bx.forEach((b, i) => { show2(b, i === 2 ? Math.max(f * 0.999, 0) : s.p('fig', 0.4, 0.3 * i)); show2(r.ol[i], 1 - k(i)); show2(r.nw[i], k(i)); }); show(r.ns, s.p('fig', 0.4, 1.7)); show(r.na, s.p('fig', 0.4, 1.9)); show(r.cap, s.p('fig', 0.4, 0.6) * (1 - s.p('ingo', 0.4))); show(r.ingo, s.p('ingo', 0.4, 0.4)); show(r.princ, s.p('princ', 0.5, 1)); r.bx[2].style.borderColor = s.on('llm') ? 'var(--thread)' : ''; },
  thread(s) { const f = s.p('fig', 2.0, 0.3), c = s.p('proof', 1.2, 1.5), P = []; for (let i = 0; i <= 199; i++) { const x = lerp(60, 1540, (i / 199) * Math.max(0.02, f)), n = x < 805 ? 0 : x < 1110 ? clamp((x - 805) / 60) : 1 - c; P.push([x, BY + n * 30 * noise(x / 260, s.T * 0.8)]); }
    // one prompt, two answers: the fork from the measurement comes back before the drawing that explains it
    const g = s.p('two', 2.2, 0.2), a = 1 - s.p('fig', 0.5), arm = (y) => part([[90, BY], [640, BY], ...Array.from({ length: 30 }, (_, i) => { const u = (i + 1) / 30; return [640 + u * 450, BY + (y - BY) * u * u * (3 - 2 * u)]; })], Math.max(0.02, s.p('two', 0.9, 0.2) * 0.54 + 0.46 * s.p('two', 1.1, 3.2)));
    return { pts: P, w: 9, a: s.p('fig', 0.2), more: g > 0 && a > 0 ? [{ pts: arm(326), w: 9, a }, { pts: arm(536), w: 9, a }] : [] }; } });

// ------------------------------------------------------------------ a live channel: bits flip, the majority decides
const MSG = { de: 'GENAU ZUR FRIST GILT NOCH.', en: 'AT THE DEADLINE IS ON TIME' }, COPIES = 7, SEED = 7;
const U = (() => { const r = rand(SEED); return Array.from({ length: 26 * 8 * COPIES }, () => r()); })();
export function transmit(msg, p, code) {       // binary symmetric channel; code: every bit seven times, majority wins
  let bad = 0, text = '', flips = 0; const cells = [];
  for (let i = 0; i < msg.length; i++) { const c = msg.charCodeAt(i); let v = 0; for (let b = 0; b < 8; b++) { const bit = (c >> (7 - b)) & 1; let sum = 0; const n = code ? COPIES : 1; for (let k = 0; k < n; k++) { const f = U[k * 208 + i * 8 + b] < p; if (f) flips++; cells.push(f); sum += f ? 1 - bit : bit; } v = (v << 1) | (sum * 2 > n ? 1 : 0); } const ok = v === c; if (!ok) bad++; text += ok ? msg[i] : (v > 32 && v < 127) || (v > 161 && v < 255 && v !== 173) ? String.fromCharCode(v) : '▯'; }
  return { text, bad, flips, cells };
}
scene('chan', { theme: 'deep',
  html: (L) => { const de = L === 'de', lab = (y, t) => `<div class="dim" style="${at(90, y, 300)}font-size:24px">${t}</div>`, row = (l, y) => [...MSG[L]].map((c, i) => `<b data-l="${l}" class="mono c" style="${at(90 + i * 54.6, y, 54)}font-size:46px;line-height:58px;font-weight:700">${c === ' ' ? '' : c}</b>`).join(''); return `
    ${lab(168, de ? 'gesendet' : 'sent')}${row('a', 200)}<canvas data-k="cv" width="1420" height="230" style="${at(90, 284, 1420, 230)}"></canvas>${lab(536, de ? 'angekommen' : 'received')}${row('z', 568)}
    <div data-k="sl" style="inset:0"><div class="dim" style="${at(90, 688, 300)}font-size:24px">${de ? 'Rauschen' : 'Noise'}</div><i class="abs" style="left:330px;top:738px;width:900px;height:4px;background:var(--line)"></i><div data-k="grip" style="${at(0, 714)}width:52px;height:52px;margin-left:-26px;border-radius:50%;background:var(--bg);border:5px solid var(--fg)"></div><b data-k="pc" class="big" style="${at(90, 718, 230)}font-size:62px"></b></div>
    <div data-k="rep" class="b" style="${at(1270, 688, 240)}font-size:26px;line-height:1.25;text-align:right">${de ? 'jedes Bit 7-mal, die Mehrheit gilt' : 'every bit 7 times, majority wins'}</div>
    <div data-k="less" class="x" style="${at(90, 800, 1420)}font-size:42px;letter-spacing:-.02em;line-height:1.1">${de ? 'Dann hilft nur noch eine <span class="red">kleinere Aufgabe</span>.' : 'Then only a <span class="red">smaller task</span> helps.'}</div>`; },
  build(r, L, st) { handle(st, r.grip, 330, 1230, 'noise', L === 'de' ? 'Rauschen' : 'noise'); },
  frame(s, r, st) {
    show(r.less, s.p('small', 0.4));
    const p = st.user.noise !== undefined ? st.user.noise * 0.3 : lerp(0.05 * s.p('n1', 0.8), 0.24, s.p('more', 3.2, 0.4)), code = s.on('code'), msg = MSG[s.lang], t = transmit(msg, p, code), sent = s.l('send', 2.6, 0.5), x = 330 + (p / 0.3) * 900;
    r.grip.style.transform = `translateX(${x}px)`; if (st.user.noise === undefined) r.grip.setAttribute('aria-valuenow', Math.round((p / 0.3) * 100)); r.pc.textContent = `${Math.round(p * 100)} %`; show(r.sl, s.p('n1', 0.4)); show(r.rep, s.p('code', 0.4)); r.a.forEach((el, i) => show2(el, clamp(sent * 30 - i)));
    r.z.forEach((el, i) => { const c = t.text[i], ok = c === msg[i]; if (el.textContent !== (c === ' ' ? '' : c)) el.textContent = c === ' ' ? '' : c; el.style.color = ok ? '' : 'var(--thread)'; show2(el, clamp(sent * 30 - i - 2)); });
    const key = `${p.toFixed(4)}${code}${sent.toFixed(2)}${s.p('code', 1).toFixed(2)}`; if (key === this.key) return; this.key = key; const g = r.cv.getContext('2d'); g.clearRect(0, 0, 1420, 230); const n = code ? COPIES : 1, open = code ? s.p('code', 0.8) : 0;
    for (let i = 0, q = 0; i < msg.length; i++) for (let b = 0; b < 8; b++) for (let k = 0; k < n; k++, q++) { if (clamp(sent * 30 - i - 1) <= 0) continue; const bit = (msg.charCodeAt(i) >> (7 - b)) & 1, f = t.cells[q], X = i * 54.6 + 4 + b * 6, Y = 101 + (k - (n - 1) / 2) * 30 * open; g.fillStyle = f ? '#ff6a4d' : bit !== 0 ? '#e6f1ef' : '#3d6a73'; g.fillRect(X, Y - (f ? 3 : 0), 4.6, f ? 34 : 26); }
  }, key: '',
  thread(s) { return { pts: [[-60, 850], [1660, 850]], w: 9, a: 0.0 }; } });

// ------------------------------------------------------------------ three gates, three kinds of noise
const GX = [430, 800, 1170], TY = 470;
const wave = (x, t, k) => 16 * Math.sin(x * 0.15 + t * 7) * k[0] + 34 * Math.sin(x * 0.043 - t * 2.1 + 1) * k[1] + 58 * Math.sin(x * 0.0105 + t * 0.9 + 2.2) * k[2];
scene('layers', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de', g = (i, n, w) => `<div data-l="g" style="${at(GX[i] - 170, 206, 340)}text-align:center"><b class="x" style="font-size:50px;letter-spacing:-.02em">${n}</b></div><i data-l="bar" class="abs" style="left:${GX[i] - 4}px;top:290px;width:8px;height:356px;background:var(--fg)"></i><div data-l="w" class="dim" style="${at(GX[i] - 170, 662, 340)}text-align:center;font-size:27px;line-height:1.25">${w}</div>`; return `
    ${g(0, 'Compiler', de ? 'was kein Java ist' : 'what is not Java')}${g(1, 'Test', de ? 'was die Regel verletzt' : 'what breaks the rule')}${g(2, 'Review', de ? 'woran keiner gedacht hat' : 'what nobody thought of')}
    <div data-k="fresh" class="b" style="${at(1290, 312, 230)}font-size:27px;line-height:1.25">${de ? 'frische Session, anderes Modell' : 'fresh session, different model'}</div><div data-k="p" class="mono" style="${at(90, 752, 700)}font-size:30px"><span class="red">&gt;</span> Review UC-1.</div><div data-k="meth" class="x red" style="${at(800, 748, 710)}font-size:34px;text-align:right">Fagan Inspection. OWASP Top 10.</div>`; },
  frame(s, r) { ['l1', 'l2', 'l3'].forEach((c, i) => { show(r.g[i], s.p(c, 0.4)); show(r.w[i], s.p(c, 0.4, 0.8)); const k = s.p(c, 0.6); r.bar[i].style.transform = `scaleY(${k})`; r.bar[i].style.opacity = k; }); show(r.fresh, s.p('fresh', 0.4)); show(r.p, s.p('p', 0.4)); show(r.meth, s.p('meth', 0.4)); },
  thread(s) { const k = ['l1', 'l2', 'l3'].map((c) => s.p(c, 1.2, 0.3)), P = []; for (let i = 0; i < 400; i++) { const x = -60 + i * 4.31, on = k.map((q, j) => 1 - q * clamp((x - GX[j]) / 26 + 0.5)); P.push([x, TY + wave(x, s.T, on)]); } return { pts: P, w: 9, a: 1 }; } });

// ------------------------------------------------------------------ three rounds
const LX = [90, 580, 1070], LY = 300;
const loops = (() => { const P = [[-60, LY + 62]]; for (const x of LX) { const cx = x + 120; for (let i = 0; i <= 48; i++) { const a = Math.PI / 2 - (i / 48) * Math.PI * 2; P.push([cx + 64 * Math.cos(a) + (i / 48 - 0.5) * 34, LY + 62 * Math.sin(a)]); } } P.push([1660, LY + 62]); return P; })();
export const ROUNDS = [{ t: 21, major: 2, minor: 7 }, { t: 80, major: 3, minor: 6 }, { t: 111, major: 2, minor: 5 }];
scene('found', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de', T = de ? ['Der Vortrag wird zurückgezogen, während jemand speichert: Die Änderung geht trotzdem durch.', 'Wer es sich anders überlegt, kommt nicht mehr zum alten Text zurück.', '<span data-k="dp">Die beiden schweren stecken in den <b class="b red">Regeln</b>, nicht im Code.</span>'] : ['The talk is withdrawn while someone saves: the change goes through anyway.', 'Someone who has second thoughts cannot get back to the old text.', '<span data-k="dp">The two major ones are in the <b class="b red">rules</b>, not in the code.</span>']; return ROUNDS.map((R, i) => `<div data-l="c" style="${at(LX[i], 400, 430)}"><div class="b" style="font-size:31px">${de ? `${i + 1}. Review` : `Review ${i + 1}`} <span class="dim" style="font-weight:400">${R.t} ${de ? 'Tests grün' : 'tests green'}</span></div><div style="display:flex;gap:9px;margin:18px 0 22px">${[...Array(R.major)].map(() => '<i class="abs2" style="width:32px;height:32px;border-radius:50%;background:var(--thread)"></i>').join('')}${[...Array(R.minor)].map(() => '<i style="width:32px;height:32px;border-radius:50%;border:3px solid var(--fg)"></i>').join('')}</div><div style="font-size:29px;line-height:1.3">${T[i]}</div></div>`).join('') + `<div data-k="rule" class="x" style="${at(90, 724, 1420)}font-size:42px;letter-spacing:-.02em">${de ? 'Fertig heißt: jeder Befund <span class="red">behoben oder beantwortet</span>.' : 'Done means: every finding <span class="red">fixed or answered</span>.'}</div>`; },
  frame(s, r) { r.c.forEach((el, i) => show(el, s.p(`r${i + 1}`, 0.5, 0.5))); show(r.dp, s.p('deep', 0.5)); show(r.rule, s.p('rule', 0.5)); },
  thread(s) { const k = 0.06 + 0.3 * s.p('r1', 1.1) + 0.3 * s.p('r2', 1.1) + 0.34 * s.p('r3', 1.3); return { pts: part(loops, k), w: 9 }; } });

// ------------------------------------------------------------------ the straight line that misses
scene('wrong', { theme: 'deep', over: true,
  html: (L) => { const de = L === 'de'; return `
    <div data-k="rule" class="panel" style="${at(90, 156, 860)}padding:20px 28px;font-size:28px;line-height:1.38"><b class="x">BR-4</b> When a change passes BR-1 to BR-3 but <b class="b">equals the current abstract</b>, the system shall accept it without storing a request or sending a mail.</div>
    ${[[90, 'Abstract', '237'], [270, de ? 'Antrag nach der Frist' : 'request after the deadline', '280'], [600, de ? 'doch lieber wie vorher' : 'back to the old text', `237 <span class="red">${de ? 'gilt als unverändert' : 'counts as unchanged'}</span>`]].map(([x, a, b]) => `<div data-l="st" style="${at(x, 346, 520)}"><span class="dim nw" style="font-size:24px">${a}</span><br><b class="x nw" style="font-size:34px;line-height:1.2">${b}</b></div>`).join('')}
    <div data-k="ask" style="${at(90, 456, 780)}font-size:31px;line-height:1.35"><span class="dim">${de ? 'Das Review fragt' : 'The review asks'}:</span><br><b class="b">“What should happen when a speaker submits the original text while a late request is pending?”</b></div>
    ${[96, 60, 24].map((q, i) => `<i data-l="ring" class="abs" style="left:${1330 - q}px;top:${330 - q}px;width:${q * 2}px;height:${q * 2}px;border-radius:50%;border:5px solid var(--fg);${i === 2 ? 'background:var(--fg)' : ''}"></i>`).join('')}<div data-k="tg" class="b c" style="${at(1130, 446, 400)}font-size:30px">${de ? 'was wir wollten' : 'what we wanted'}</div>
    <div data-k="purp" class="x" style="${at(90, 690, 1420)}font-size:56px;letter-spacing:-.025em;line-height:1.08">${de ? 'Aufgaben kannst du abgeben. <span class="red">Das Warum nicht.</span>' : 'You can delegate the task. <span class="red">Not the purpose.</span>'}</div>`; },
  frame(s, r) { show(r.rule, s.p('rule', 0.5)); r.st.forEach((x, i) => show(x, s.p('ada', 0.4, [0.3, 4.4, 6.4][i]))); show(r.ask, s.p('ask', 0.5)); r.ring.forEach((x) => show2(x, s.p('h', 0.5, 0.6))); show(r.tg, s.p('h', 0.5, 0.9)); show(r.purp, s.p('purp', 0.5)); },
  thread(s) { const k = s.p('h', 1.6, 0.6), a = s.p('ask', 1.6, 1.0), y = lerp(616, 330, a); return { pts: part([...curve([[-60, 640], [500, 640], [1000, lerp(638, 570, a)], [1330, y]], 30), ...(a > 0.98 ? [] : [[lerp(1660, 1331, a), lerp(588, 330, a)]])], Math.max(0.05, k)), w: 9 }; } });
