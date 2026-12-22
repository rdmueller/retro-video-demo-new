// 1984. A table of two hundred cells. Nothing falls: a piece is wiped out and written again one row lower.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, back, print, place, mix3 } from '../kit.js';
import { rng } from '../../../resolution/js/math.js';

const NX = 10, NY = 20;
export const SHAPE = { I: [[0, 0], [1, 0], [2, 0], [3, 0]], O: [[0, 0], [1, 0], [0, 1], [1, 1]], T: [[0, 0], [1, 0], [2, 0], [1, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], L: [[0, 0], [1, 0], [2, 0], [0, 1]], J: [[0, 0], [1, 0], [2, 0], [2, 1]] };
export const KEYS = Object.keys(SHAPE), HUE = { I: [0.18, 0.78, 0.92], O: [0.98, 0.80, 0.16], T: [0.68, 0.30, 0.88], S: [0.30, 0.80, 0.32], Z: [0.93, 0.24, 0.20], L: [0.98, 0.56, 0.12], J: [0.20, 0.40, 0.95] };
const turn = (c, r) => { let q = c; for (let i = 0; i < r; i++) { const m = Math.max(...q.map((p) => p[1])); q = q.map(([x, y]) => [m - y, x]); } const a = Math.min(...q.map((p) => p[0])), b = Math.min(...q.map((p) => p[1])); return q.map(([x, y]) => [x - a, y - b]); };
const free = (B, c, x, y) => c.every(([a, b]) => x + a >= 0 && x + a < NX && y + b < NY && (y + b < 0 || !B[x + a + (y + b) * NX]));

// A game played in advance: a list of pieces with the place they come to rest. Row by row it is only looked up.
function game(n, seed) {
  const r = rng(seed), B = new Array(NX * NY).fill(0), out = []; let bag = [], t = 0; { const holes = [3, 8, 0, 6]; for (let j = 0; j < 4; j++) for (let i = 0; i < NX; i++) if (i !== holes[j] && !(j > 1 && r() < 0.35)) B[i + (NY - 1 - j) * NX] = KEYS[(r() * 7) | 0]; }
  for (let k = 0; k < n; k++) {
    if (!bag.length) { bag = [...KEYS]; for (let i = 6; i > 0; i--) { const j = (r() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } } const id = bag.pop(); let best = null, m = -1e9;
    for (let q = 0; q < 4; q++) { const c = turn(SHAPE[id], q); for (let x = 0; x < NX; x++) { if (!free(B, c, x, 0)) continue; let y = 0; while (free(B, c, x, y + 1)) y++; const C = B.slice(); c.forEach(([a, b]) => { C[x + a + (y + b) * NX] = id; }); let rows = 0, hole = 0, high = 0, rough = 0, last = -1; for (let j = 0; j < NY; j++) if (C.slice(j * NX, j * NX + NX).every(Boolean)) rows++; for (let i = 0; i < NX; i++) { let top = NY; for (let j = 0; j < NY; j++) if (C[i + j * NX]) { if (top === NY) top = j; } else if (top < NY) hole++; const h = NY - top; high += h; if (last >= 0) rough += Math.abs(h - last); last = h; } const v = rows * 9 - hole * 7 - high * 0.5 - rough * 0.35; if (v > m) { m = v; best = { id, q, c, x, y }; } } }
    if (!best) break; const x0 = 4 - (Math.max(...best.c.map((p) => p[0])) >> 1), fall = best.y * 0.075 + 0.25; out.push({ ...best, t0: t, t1: t + fall, before: B.slice(), x0 }); best.c.forEach(([a, b]) => { B[best.x + a + (best.y + b) * NX] = best.id; }); const full = []; for (let j = 0; j < NY; j++) if (B.slice(j * NX, j * NX + NX).every(Boolean)) full.push(j); out[k].locked = B.slice(); out[k].full = full; for (const j of full) { B.splice(j * NX, NX); B.unshift(...new Array(NX).fill(0)); } t += fall + (full.length ? 0.55 : 0.12); out[k].end = t;
  } return out;
}
const GAME = game(150, 1984);
export function board(t) { const T = GAME[GAME.length - 1].end; t = ((t % T) + T) % T; let k = 0; while (k + 1 < GAME.length && t >= GAME[k].end) k++; const g = GAME[k]; if (t >= g.t1) return { B: g.locked, full: g.full, flash: g.full.length ? (t - g.t1) / (g.end - g.t1) : 0, lines: k }; const u = (t - g.t0) / (g.t1 - g.t0), y = Math.min(g.y, Math.floor(u * (g.y + 1))), x = Math.round(lerp(g.x0, g.x, smooth(u * 1.8))); return { B: g.before, piece: { id: g.id, c: free(g.before, g.c, x, y) ? g.c : g.c, x: free(g.before, g.c, x, y) ? x : g.x, y }, full: [], flash: 0, lines: k }; }

// the scene on the table: an L piece that comes down into the only gap of a row
const SET = new Array(NX * NY).fill(0); { const R = ['..........', '.JJ....ZZ.', 'OOJ..SSTZZ', 'OOJL.LSTTT', 'ZTT.LLLJJS']; R.forEach((q, j) => [...q].forEach((c, i) => { if (c !== '.') SET[i + (NY - 5 + j) * NX] = c; })); }
const DROP = { id: 'J', c: [[0, 0], [1, 0], [1, 1], [1, 2]], x: 3 };          // rests with its foot in row 18
const REST = (() => { let y = 5; while (free(SET, DROP.c, DROP.x, y + 1)) y++; return y; })();

// the puzzle on the desk: all twelve pieces of five squares, laid into a box of six by ten
const BOX = ['FVVVTNNNUU', 'FFFVTTTNNU', 'YFXVTWZZUU', 'YXXXWWZPPP', 'YYXWWZZPPL', 'YIIIIILLLL'], FIVE = [...new Set(BOX.join(''))].map((id) => { const c = []; BOX.forEach((q, j) => [...q].forEach((v, i) => { if (v === id) c.push([i, j]); })); return { id, c, m: [c.reduce((a, p) => a + p[0], 0) / 5, c.reduce((a, p) => a + p[1], 0) / 5] }; });

export class Tetris {
  constructor(st) { this.st = st; this.w = 3.2; this.scan = 0.6; }
  // the game as everybody remembers it
  colour(t) {
    const s = board(t); return print(this.st, 'tetris', 640, 480, (c, w, h) => {
      c.fillStyle = '#0a0c18'; c.fillRect(0, 0, w, h); const q = 22, X = 210, Y = 20; for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) { c.fillStyle = (i + j) % 2 ? '#0e1226' : '#101632'; c.fillRect(i * 40, j * 40, 40, 40); } c.fillStyle = '#05060c'; c.fillRect(X - 6, Y - 6, NX * q + 12, NY * q + 12); c.strokeStyle = '#8c97c8'; c.lineWidth = 3; c.strokeRect(X - 6, Y - 6, NX * q + 12, NY * q + 12);
      const cell = (i, j, id, a = 1) => { const [r, g, b] = HUE[id].map((v) => Math.round(v * 255)), x = X + i * q, y = Y + j * q; c.globalAlpha = a; c.fillStyle = `rgb(${r},${g},${b})`; c.fillRect(x + 1, y + 1, q - 2, q - 2); c.fillStyle = 'rgba(255,255,255,.38)'; c.fillRect(x + 1, y + 1, q - 2, 3); c.fillRect(x + 1, y + 1, 3, q - 2); c.fillStyle = 'rgba(0,0,0,.32)'; c.fillRect(x + 1, y + q - 4, q - 2, 3); c.fillRect(x + q - 4, y + 1, 3, q - 2); c.globalAlpha = 1; };
      s.B.forEach((id, i) => { if (id) { const j = (i / NX) | 0; if (s.full.includes(j) && Math.floor(s.flash * 6) % 2) { c.fillStyle = '#fff'; c.fillRect(X + (i % NX) * q, Y + j * q, q, q); } else cell(i % NX, j, id); } }); if (s.piece) s.piece.c.forEach(([a, b]) => cell(s.piece.x + a, s.piece.y + b, s.piece.id));
      c.font = '600 20px "Plex Mono"'; c.fillStyle = '#b8c2ea'; c.fillText('LINES', 480, 60); c.fillText('NEXT', 480, 150); c.fillStyle = '#fff'; c.fillText(String(40 + s.lines).padStart(3, '0'), 480, 86); const nx = GAME[(s.lines + 1) % GAME.length]; SHAPE[nx.id].forEach(([a, b]) => cell(a + 12.6, b + 6.8, nx.id));
    }, { live: true, soft: false });
  }
  // the same board on a terminal that knows nothing but characters
  text(t, S, zoomed) {
    const s = board(t), type = S ? clamp((S.t - S.M('tet1.brack') - 1.2) / 2.4) : 0; return print(this.st, 'terminal', 960, 720, (c, w, h) => {
      c.fillStyle = '#03110a'; c.fillRect(0, 0, w, h); c.font = '600 30px "Plex Mono"'; c.textBaseline = 'top'; const cw = 18, lh = 31, X = 312, Y = 28, put = (str, x, y, a = 1) => { c.globalAlpha = a; c.fillStyle = '#5dff9a'; c.shadowColor = '#22c55e'; c.shadowBlur = 8; c.fillText(str, x, y); c.globalAlpha = 1; c.shadowBlur = 0; };
      for (let j = 0; j < NY; j++) { put('|', X - cw - 2, Y + j * lh); put('|', X + NX * 2 * cw + 2, Y + j * lh); for (let i = 0; i < NX; i++) { let on = s.B[i + j * NX] && !(s.full.includes(j) && Math.floor(s.flash * 6) % 2); if (s.piece && s.piece.c.some(([a, b]) => s.piece.x + a === i && s.piece.y + b === j)) on = 1; put(on ? '[]' : ' .', X + i * 2 * cw, Y + j * lh, on ? 1 : 0.42); } } put('='.repeat(NX * 2), X, Y + NY * lh - 4);
      put('LINES:', 60, 60, 0.8); put(String(40 + s.lines), 60, 92, 0.8); put('LEVEL:', 60, 150, 0.8); put('7', 60, 182, 0.8);
      if (type > 0) { const L = S.L(['', '', '[][][] = 6', 'LETTERS'], ['', '', '[][][] = 6', 'ZEICHEN']); put(L.slice(2).join('\n').slice(0, Math.ceil(type * 18)).split('\n')[0] || '', 706, 60); const q = L.slice(2).join('\n').slice(0, Math.ceil(type * 18)).split('\n')[1]; if (q) put(q, 706, 92); }
    }, { live: true, soft: false });
  }
  pic(t, S) { return this.colour(S ? Math.max(0, t - S.M('ch.tet')) : t); }

  // twelve pieces come out of their box, are too many, and seven smaller ones take their place
  desk(S, st, ink) {
    const { t, L } = S, a = S.k('tet1.puzzle', 0.6, 0.1), z = 0.42, D = 0.215, sev = S.M('tet1.seven'), lie = S.M('tet1.lie'); if (a <= 0 || t > lie + 1.2) return;
    FIVE.forEach((p, k) => { const e = easeInOut(S.lin('tet1.puzzle', 0.9, 0.2 + k * 0.07)), f = Math.max(0, t - sev - 0.2 - k * 0.05), g = f * f * 3.2, wob = Math.sin(t * 1.3 + k * 1.7) * 0.012, C = mix3([0.80, 0.56, 0.30], [0.52, 0.32, 0.17], (k * 5 % 12) / 11), spin = f * 60 * (k % 2 ? 1 : -1), rad = spin * Math.PI / 180; if (e <= 0 || g > 3.4) return; const cx = (p.m[0] - 4.5) * D * 1.05, cy = 0.1 - (p.m[1] - 2.5) * D * 1.05 + (1 - e) * 0.5 - g + wob; for (const [i, j] of p.c) { const x = (i - p.m[0]) * D, y = -(j - p.m[1]) * D; st.box(place([cx + x * Math.cos(rad) - y * Math.sin(rad), cy + x * Math.sin(rad) + y * Math.cos(rad), z + (k % 3) * 0.015], 0, 0, spin), [D * 1.001, D * 1.001, 0.10], { c: C, own: 0.55, a: e, bev: 0.004 }); } });
    KEYS.forEach((id, k) => { const e = back(S.lin('tet1.seven', 0.5, 1.0 + k * 0.16)), f = clamp((t - lie - k * 0.06) / 0.5); if (e <= 0 || f >= 1) return; const c = SHAPE[id], w = Math.max(...c.map((q) => q[0])) + 1, col = k < 4 ? k : k - 4, x0 = k < 4 ? -1.14 + col * 0.76 : -0.76 + col * 0.76, y0 = k < 4 ? 0.42 : -0.32; for (const [i, j] of c) st.box([x0 + (i - (w - 1) / 2) * 0.17, y0 - (j - 0.5) * 0.17 - f * f * 1.6, z], [0.166 * e, 0.166 * e, 0.10], { c: HUE[id], own: 0.7, a: 1 - f, bev: 0.008 }); });
    const n1 = S.win('tet1.puzzle', 'tet1.seven', 0.5, 0.3), n2 = S.win(sev + 0.9, lie, 0.4, 0.3); ink.label(L('12 pieces\nof 5 squares', '12 Teile aus\n5 Quadraten'), 84, 620, { size: 50, color: INK.white, alpha: n1 }); ink.label(L('7 pieces\nof 4 squares', '7 Teile aus\n4 Quadraten'), 84, 620, { size: 50, color: INK.white, alpha: n2 });
  }

  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, table = T('tet2.table'), lamp = S.k('tet2.table', 0.9, -0.4) * S.out * (1 - S.k('tet2.you', 0.8, -0.2)), up = S.k('tet2.table', 1.4, -0.2) * (1 - S.k('tet2.you', 1.0, -0.2)) * S.out, term = S.on('tet1.term', -0.1) && t < T('tet2.you');
    const cam = cams(t, HOME, [{ t: T('tet1.lie'), move: 1.4, dist: 4.7 }, { t: T('tet1.brack', -0.3), move: 2.0, at: [0.12, -0.68, 0], dist: 2.1, yaw: -8 }, { t: table - 0.5, move: 1.7, at: [0, -0.08, 0.1], yaw: -20, pitch: 9, dist: 5.6 }, { t: T('tet2.step', -0.3), move: 1.8, at: [0.05, -0.30, 0.1], yaw: 14, pitch: 8, dist: 5.4 }, { t: T('tet2.ask', -0.2), move: 1.6, at: [0.05, -0.72, 0.1], yaw: -10, pitch: 8, dist: 4.0 }, { t: T('tet2.all', -0.3), move: 1.7, at: [0, -0.05, 0.1], yaw: 16, pitch: 8, dist: 5.6 }, { t: T('tet2.you', -0.4), move: 1.2, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: -1.62, focus: [0, -0.2, 0.3], reach: 3.6 });
    // ---------- as we know it, then as it was ----------
    const flip = t < T('tet2.you') ? S.k('tet1.term', 0.35, -0.2) : 0, cut = T('tet1.lie', 0.9), tt = t < T('tet2.you') ? Math.min(t, cut) + Math.max(0, t - T('tet1.term')) * 0.8 : t, tex = term ? this.text(tt - S.ch.t, S) : this.colour(tt - S.ch.t), q = S.on('tet1.lie') && !term ? S.k('tet1.lie', 0.4, 0.9) : 0; st.glow = { p: [0, 0, 0.1], s: [3.2, 2.4], c: term ? [0.03, 0.14, 0.07] : [0.09, 0.10, 0.16] };
    const dim = S.win('tet1.puzzle', T('tet1.lie', 0.3), 0.8, 0.7), g = flip > 0 && flip < 1 ? 0.25 + 0.75 * Math.abs(2 * flip - 1) : 1; if (up < 0.99) st.card(tex, [0, 0, -up * 0.6], 3.2, 2.4, { scan: term ? 0.8 : 0.4, a: 1 - smooth(up * 1.4), c: [1, 1, 1].map(() => g * (1 - 0.35 * q) * (1 - 0.86 * dim)) }); if (up < 0.01) { this.desk(S, st, ink); return; }

    // ---------- the table: every cell is a tile that says 0 or 1 ----------
    const D = 0.128, X = (i) => (i - 4.5) * D * 1.04, Y = (j) => 1.18 - j * D * 1.04, digits = print(st, 'digits', 256, 128, (c) => { c.fillStyle = '#f4f3ee'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.fillRect(128, 0, 128, 128); c.font = '600 92px "Plex Mono"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#a9b0bd'; c.fillText('0', 64, 70); c.fillStyle = '#10131a'; c.fillText('1', 192, 70); });
    // the piece: comes down in clear steps, wipe, write, wipe, write
    const s0 = T('tet2.step', 0.2), y0 = REST - 5, ask = T('tet2.ask'), no = T('tet2.no'), full = T('tet2.full'), PER = 1.12, hops = Math.min(4, Math.max(0, (t - s0) / PER)); let y = y0 + Math.floor(hops), phase = hops % 1, gone = false; const asked = t > ask + 0.6; if (t > s0 + 4 * PER || hops >= 4) { y = y0 + 4; phase = 0; } if (t > ask + 1.9) y = REST;
    if (t > s0 && hops < 4) { gone = phase > 0.55 && phase < 0.8; if (phase >= 0.8) y += 1; } if (t < s0) { y = y0; }
    const P = DROP.c.map(([a, b]) => [DROP.x + a, y + b]), locked = t > no + 0.6, B = SET.slice(); let F = 0; P.forEach(([a, b]) => { if (!gone) B[a + b * NX] = DROP.id; });
    const rows = []; for (let j = 0; j < NY; j++) if (B.slice(j * NX, j * NX + NX).every(Boolean)) rows.push(j); const wipe = locked && rows.length ? S.lin(full, 0.9, 0.5) : 0, drop = locked && rows.length ? easeInOut(S.lin(full, 0.7, 1.7)) : 0, lit = locked && rows.length ? S.k(full, 0.3) : 0, ghost = asked && t < no + 1.2 ? DROP.c.map(([a, b]) => [DROP.x + a, (t > no - 0.2 ? REST + 1 : t > ask + 1.9 ? REST : y + 1) + b]).filter(([a, b]) => !P.some((p) => p[0] === a && p[1] === b)) : [], bad = t > no - 0.2;
    const all = S.k('tet2.all', 0.7) * up; if (up > 0) st.box([0, Y(9.5), -0.09], [NX * D * 1.04 + 0.12, NY * D * 1.04 + 0.12, 0.08], { c: [0.18, 0.19, 0.24], bev: 0.02, a: smooth(up * 2 - 1) });
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = back(clamp(up * 2.2 - (i + j) * 0.04)), r = rows.includes(j); let id = B[i + j * NX]; if (k <= 0) continue; let dy = 0, out = 0; if (r && wipe > 0) { const w = clamp(wipe * 1.6 - i * 0.06); out = w; if (w >= 1) id = 0; } if (drop > 0) { const up1 = rows.filter((x) => x >= j).length; if (r) { if (out >= 1 && j > 0) { id = drop > 0.5 ? B[i + (j - 1) * NX] : 0; } } else if (up1) id = drop > 0.5 ? (j - up1 >= 0 ? B[i + (j - up1) * NX] : 0) : id; }
      const on = id ? 1 : 0, wave = all > 0 ? 0.05 * Math.max(0, Math.sin((i + j) * 0.45 - (t - T('tet2.all')) * 5)) * all : 0, white = r && lit && !drop ? 0.6 + 0.4 * Math.sin(t * 14) : 0, c = on ? mix3(HUE[id], [1, 1, 1], 0.10 + white * 0.7) : [1, 1, 1], h = on ? 0.13 : 0.03; st.box([X(i), Y(j) + dy, h / 2 - 0.04 + wave], [D * k, D * k, h], { tex: digits, uv: on ? [0.5, 0, 1, 1] : [0, 0, 0.5, 1], c, back: on ? c : [0.86, 0.86, 0.85], bev: 0.008, own: on ? 0.12 : 0 });
    }
    for (const [i, j] of ghost) { const hit = bad && (j >= NY || SET[i + j * NX]), C = bad ? (hit ? COL.red : [0.6, 0.62, 0.66]) : COL.green, k = S.k(ask, 0.4, 0.5) * (1 - S.k(no, 0.3, 1.0)); for (const [dx, dy, w, h] of [[0, -0.5, 1, 0.14], [0, 0.5, 1, 0.14], [-0.5, 0, 0.14, 1], [0.5, 0, 0.14, 1]]) st.box([X(i) + dx * D * 0.95, Y(j) + dy * D * 0.95, 0.12], [w * D * 1.05 * k, h * D * 1.05 * k, 0.05], { c: C, own: 0.7 }); }
    if (t > s0 && t < ask && up > 0.5) { const p = st.at([X(9.9), Y(y0 + 2), 0.1]), str = phase < 0.55 || hops >= 4 ? '' : gone ? L('erase', 'löschen') : L('write again', 'neu schreiben'); if (str) ink.label(str, p[0] + 40, p[1], { size: 56, color: gone ? INK.red : INK.green }); }
    const a1 = S.win('tet2.ask', 'tet2.no', 0.4, 0.3), a2 = S.k('tet2.no', 0.35) * (1 - S.k('tet2.full', 0.3, -0.2)), a3 = S.k('tet2.full', 0.4) * (1 - S.k('tet2.all', 0.3, -0.2)), side = st.at([X(9.9), Y(14.6), 0.1]), lab = (str, a, c) => ink.label(str, side[0] + 40, side[1], { size: 54, color: c, alpha: a });
    lab(L('All four free?\nYes.', 'Alle vier frei?\nJa.'), a1, INK.green); lab(L('Not free.\nIt stays.', 'Nicht frei.\nEr bleibt.'), a2, INK.red); lab(L('Row full:\ndelete it', 'Zeile voll:\nlöschen'), a3, INK.blue); if (all > 0) { const p = st.at([X(9.9), Y(4), 0.1]); ink.label('10 × 20', p[0] + 44, p[1], { size: 84, big: true, alpha: all }); ink.label(L('200 cells', '200 Felder'), p[0] + 44, p[1] + 66, { size: 50, alpha: all }); }
    const tb = S.win('tet2.table', 'tet2.step', 0.5, 0.3); if (tb > 0) { const p = st.at([X(9.9), Y(4), 0.1]); ink.label(L('0 = empty\n1 = taken', '0 = leer\n1 = belegt'), p[0] + 44, p[1], { size: 54, alpha: tb * S.k('tet2.table', 0.4, 1.5) }); }
  }
}
