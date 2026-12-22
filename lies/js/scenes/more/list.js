// 1985, once more: the kingdom is a list of byte pairs, and some of the lists are used twice.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, easeOut, back, print, place, mix3 } from '../../kit.js';
import { Screen } from '../../../../nextpoint/js/pixels.js';
import { hash } from '../../../../resolution/js/math.js';
import { PW, PH, PAL, CLOUD, BUSH, puff } from '../runner.js';

// the level: column, kind, size. In the list the first byte says where, the second one what and how big.
const LV = [[6, 'pipe', 2], [10, 'stair', 4], [15, 'hole', 2], [20, 'brick', 4], [26, 'pipe', 3], [30, 'coin', 3], [35, 'hole', 3], [40, 'stair', 5], [47, 'pipe', 2], [51, 'brick', 5], [58, 'hole', 2], [62, 'pipe', 3], [67, 'stair', 3], [72, 'coin', 4], [78, 'pipe', 2], [83, 'hole', 3], [88, 'brick', 4]];
const TYPE = { pipe: [2, 11], stair: [5, 12], hole: [1, 13], brick: [3, 8], coin: [4, 8] }, hex = (n) => n.toString(16).toUpperCase().padStart(2, '0'), PAIR = LV.map(([c, k, n]) => [hex(((c % 16) << 4) | TYPE[k][1]), hex((TYPE[k][0] << 4) | n)]);
const NC = 19, D = 0.158, SX = -0.72, PAPER = { x: -1.42, y: 0.02, w: 0.62, h: 2.2, rows: 14 }, PACE = 3.1;
const DAY = { sky: [0.50, 0.74, 0.97], ground: [0.80, 0.44, 0.24], top: [0.96, 0.70, 0.50], stone: [0.72, 0.38, 0.20], brick: [0.86, 0.42, 0.20], pipe: [0.22, 0.66, 0.26] }, CAVE = { sky: [0.13, 0.15, 0.24], ground: [0.13, 0.52, 0.62], top: [0.45, 0.85, 0.90], stone: [0.16, 0.46, 0.60], brick: [0.12, 0.58, 0.70], pipe: [0.30, 0.70, 0.40] };

export class List {
  constructor(st, P, game) { this.st = st; this.g = game; }
  // how far the stage has moved, in columns: it stands still, runs while the list is read, and comes to rest
  scroll(S) { const a = S.M('smb3.build') + 0.3, b = S.M('smb3.again') - 0.2, u = clamp((S.t - a) / 0.8), len = b - a, x = Math.max(0, S.t - a); return PACE * (x < 0.8 ? 0.8 * u * u / 2 : x < len ? x - 0.4 : len - 0.4 + 0.5 * (1 - Math.exp(-(x - len) * 2))); }
  tile(p, str, s, o = {}) { const n = `byte ${str}`, tex = print(this.st, n, 128, 128, (c) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#15181f'; c.font = '600 76px "Plex Mono"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, 64, 68); }); this.st.box(place(p, o.yaw || 0, o.pitch || 0), [s, s, s * 0.28], { tex, face: 1, c: o.c || [1, 1, 1], back: [0.90, 0.88, 0.80], bev: s * 0.04, a: o.a ?? 1, own: o.own || 0 }); }
  // one stage: made(i) says how much of thing i is built already
  stage(S, y0, x0, T, k, made, o = {}) {
    const { st } = this, a = k, X = (c) => SX + (c - x0 + 0.5) * D, Y = (r) => y0 + (r + 0.5) * D, seen = (c) => clamp((c - x0) * 1.6 + 0.8) * clamp((NC - (c - x0)) * 1.6 - 0.8), Z = 1 - (o.flat || 0) * 0.94, B = (c, r, w, h, C, s, dz = 1) => { if (s > 0.01) st.box([X(c) + (w - 1) * D / 2, Y(r) + (h - 1) * D / 2, 0], [w * D * s - 0.004, h * D * s - 0.004, D * dz * Z], { c: C, bev: 0.007 * Z, a }); };
    st.box([SX + NC * D / 2, y0 + 4.1 * D, -0.30 * Z], [NC * D + 0.04, 8.6 * D, 0.03], { c: T.sky, a, own: 0.12 }); st.box([SX + NC * D / 2, y0 - 0.035, -0.10 * Z], [NC * D + 0.04, 0.06, 0.62 * Z], { c: [0.20, 0.21, 0.25], a, bev: 0.01 * Z });
    const holes = new Map(); LV.forEach(([c, kind, n], i) => { if (kind === 'hole') for (let q = 0; q < n; q++) holes.set(c + q, made(i, q)); }); const c0 = Math.floor(x0); for (let c = c0; c <= c0 + NC; c++) { const s = seen(c); if (s <= 0) continue; const g = 1 - (holes.get(c) || 0), dy = (1 - g) * 0.9; if (g > 0.02) for (let r = 0; r < 2; r++) st.box([X(c), Y(r) - dy, 0], [D * s - 0.004, D - 0.004, D * 1.9 * Z], { c: r ? T.top : T.ground, bev: 0.007 * Z, a: a * g }); }
    LV.forEach(([c, kind, n], i) => {
      if (c - x0 > NC || c - x0 < -6) return; const m = (q) => made(i, q), s = (q) => seen(c + q); if (kind === 'pipe') { const h = n * m(0), v = Math.min(s(0), s(1)); if (h > 0.02 && v > 0) { B(c, 2, 2, h, T.pipe, v, 1.6); st.box([X(c) + D / 2, Y(2) + (h - 1) * D + D * 0.18, 0], [2.3 * D * v, D * 0.62, D * 1.9 * Z], { c: mix3(T.pipe, [1, 1, 1], 0.18), bev: 0.008 * Z, a }); } }
      if (kind === 'stair') for (let q = 0; q < n; q++) for (let r = 0; r <= q; r++) B(c + q, 2 + r, 1, 1, T.stone, s(q) * back(clamp(m(q) * 1.4 - r * 0.08)), 1.4);
      if (kind === 'brick' || kind === 'coin') { const w = o.hard && kind === 'brick' ? lerp(n, Math.ceil(n / 2), o.hard) : n; for (let q = 0; q < n; q++) { const e = clamp(w - q) * s(q) * back(m(q)); B(c + q, 5.4, 1, 1, kind === 'coin' ? COL.gold : T.brick, e, 1.2); } }
      // a little harder: somebody stands in the way
      if (o.hard && (kind === 'stair' || kind === 'pipe')) { const q = kind === 'stair' ? -1.6 : 2.7, e = s(q) * o.hard, h = Math.abs(Math.sin(S.t * 6 + i)) * 0.05; if (e > 0.01) { st.box([X(c + q), Y(2) - 0.01 + h, 0.03 * Z], [D * 0.95 * e, D * 0.75 * e, D * Z], { c: COL.red, bev: 0.02 * Z, a }); for (const v of [-1, 1]) st.box([X(c + q) + v * 0.032, Y(2) + 0.02 + h, 0.03 * Z + D * 0.5 * Z], [0.028, 0.040, 0.012], { c: [1, 1, 1], a, own: 0.3 }); } }
    });
    // clouds and bushes out of cardboard, one drawing for both
    const cut = (name, c) => { if (st.has(name)) return st.has(name); const s = new Screen(70, 24, PAL); s.clear(0); puff((x, y, q) => s.put(x, y, q), 0, 0, 2, c); const p = s.show(); for (let i = 0; i < s.px.length; i++) if (!s.px[i]) p[i * 4 + 3] = 0; return st.image(name, 70, 24, p); }; if (T === DAY) for (let q = Math.floor(x0 * 0.5 / 7) - 1; q < x0 * 0.5 / 7 + 4; q++) { const x = SX + 0.3 + (q * 7 - x0 * 0.5 + hash(q, 3) * 3) * D; if (x > SX + 0.35 && x < SX + NC * D - 0.35) st.box([x, y0 + (6.6 + hash(q, 4)) * D, -0.24 * Z], [0.56, 0.19, 0.004], { tex: cut('puff cloud', CLOUD), face: 4, own: 0.45, a }); }
  }
  // the runner jumps over everything that is in the way
  hop(x) { let y = 0; for (const [c, k, n] of LV) { const w = { pipe: 2, stair: n, hole: n }[k]; if (!w) continue; const h = k === 'hole' ? 1.4 : n, m = c + w / 2 + (k === 'stair' ? 0.4 : 0), r = w / 2 + 2.1 + h * 0.16, d = (x - m) / r; if (Math.abs(d) < 1) y = Math.max(y, (h + 1.5) * (1 - d * d) * 1.25); } return y; }

  pic(S) { return this.g.paint(this.g.at(S.first), false); }
  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, lamp = S.lamp(), lie = T('smb3.lie'), pair = T('smb3.pair'), where = T('smb3.where'), what = T('smb3.what'), pipe = T('smb3.pipe'), stair = T('smb3.stair'), hole = T('smb3.hole'), build = T('smb3.build'), again = T('smb3.again'), twice = T('smb3.twice'), hard = T('smb3.hard'), next = T('smb3.next');
    const cam = cams(t, HOME, [{ t: lie - 0.1, move: 2.0, at: [0.30, 0.0, 0], yaw: -12, pitch: 7, dist: 6.1, shift: 0.125 }, { t: pair - 0.2, move: 1.6, at: [0.05, 0.0, 0.2], yaw: 5, pitch: 5, dist: 5.3 }, { t: pipe - 0.4, move: 1.6, at: [0.32, -0.12, 0], yaw: 13, pitch: 8, dist: 5.5 }, { t: build, move: 2.2, yaw: -14, pitch: 9, at: [0.30, -0.10, 0], dist: 5.9 }, { t: again - 0.2, move: 2.0, at: [0.32, 0.05, 0], yaw: 8, pitch: 6, dist: 6.6 }, { t: hard, move: 5, yaw: -6 }, { t: next, move: 2.6, yaw: -24, pitch: 5, dist: 6.2 }, { t: S.t1 - 0.95, move: 0.9, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: -1.5, focus: [0.4, -0.5, 0], reach: 3.8 }); st.glow = { p: [0, 0, 0.1], s: [3.2, 2.4], c: [0.10, 0.17, 0.26] };
    const k = S.k(lie, 0.9, 0) * S.out, cx = this.g.at(S.first); if (k < 1) st.card(this.g.paint(cx, false), [0, 0, -k * 1.6], 3.2, 2.4, { scan: 1 - 0.4 * lamp, a: 1 - k }); if (k <= 0) return;

    const x0 = this.scroll(S), low = lerp(-1.08, -1.38, S.k(again, 1.0, -0.2)), two = S.k(again, 1.1, 0) * S.out, cave = t >= twice - 0.15, theme = cave ? CAVE : DAY, flip = clamp((t - twice + 0.35) / 0.4), sq = flip > 0 && flip < 1 ? Math.abs(2 * flip - 1) : 1, hd = S.k(hard, 0.7, 0.1), flat = S.k(next, 1.2, 0.2);
    // when a thing is built: the first three on their cues, the others as they come in from the right
    const enter = (i) => { const c = LV[i][0]; if (i < 3) return [pipe, stair, hole][i] - 0.05; const a = build + 0.3; return a + 0.4 + (c - NC + 1.2) / PACE; }, made = (i, q = 0) => smooth((t - enter(i) - q * 0.10) / 0.35);
    this.stage(S, low, x0, theme, k, made, { flat }); if (two > 0.01) this.stage(S, lerp(low, 0.14, two), x0, theme, two, made, { flat, hard: hd });
    // ---------- the runner ----------
    { const run = S.k(build, 0.5, -0.4), px = x0 + 4.2, h = this.hop(px) * (1 - S.k(again, 0.6, -0.4)), moving = t > build + 0.3 && t < again, fr = !moving ? 1 : h > 0.05 ? 0 : Math.floor(t * 9) % 3; for (const [y0, a] of two > 0.5 ? [[low, 1], [0.14, two * 2 - 1]] : [[low, 1]]) if (run > 0) st.box([SX + 4.7 * D, y0 + (2 + h) * D + 0.115, D * (1.2 - flat)], [0.20, 0.23, 0.004], { tex: this.g.cut(st, fr), face: 4, own: 0.45, a: run * k * a }); }

    // ---------- the list, a strip of paper ----------
    const P = PAPER, RH = P.h / P.rows, pos = Math.max(0, ...LV.map((_, i) => (i < 3 ? 0 : i - 3 + smooth((Math.min(t, again + 0.3) - enter(i) + 1.1) / 0.3))).filter((_, i) => i < 3 || Math.min(t, again + 0.3) > enter(i) - 1.1)), ALLR = 24, sheet = print(st, 'level list', 256, 64 * ALLR, (c, w, h) => { c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, w, h); for (let i = 0; i < ALLR; i++) { if (i % 2) { c.fillStyle = '#e6efdf'; c.fillRect(0, i * 64, w, 64); } c.fillStyle = '#15181f'; c.font = '600 42px "Plex Mono"'; c.textAlign = 'center'; c.textBaseline = 'middle'; const p = PAIR[(i + PAIR.length) % PAIR.length]; c.fillText(p[0], 82, i * 64 + 34); c.fillText(p[1], 174, i * 64 + 34); c.fillStyle = '#c9ccd2'; for (const x of [14, w - 14]) { c.beginPath(); c.arc(x, i * 64 + 32, 6, 0, 7); c.fill(); } } });
    const px = P.x - (1 - k) * 0.9, rowY = (i) => P.y + P.h / 2 - (i - pos + 0.5) * RH; st.box([px, P.y, 0.12], [P.w, P.h, 0.02], { tex: sheet, face: 1, uv: [0, pos / ALLR, 1, (pos + P.rows) / ALLR], c: [1, 1, 1], back: [0.92, 0.90, 0.84], a: k }); st.box([px, P.y + P.h / 2 + 0.05, 0.06], [P.w + 0.10, 0.13, 0.20], { c: [0.20, 0.21, 0.25], bev: 0.03, a: k }); st.box([px, P.y - P.h / 2 - 0.03, 0.06], [P.w + 0.10, 0.08, 0.16], { c: [0.20, 0.21, 0.25], bev: 0.02, a: k });
    // from the paper to both levels
    if (two > 0) for (const y0 of [low, 0.14]) st.rod([px + P.w / 2, P.y - 0.1, 0.14], [lerp(px + P.w / 2, SX - 0.02, two), lerp(P.y - 0.1, y0 + 0.55, two), 0.10], 0.018, { c: COL.red, own: 0.7 });

    // ---------- one pair, large ----------
    const G = S.k(pair, 0.7, 0) * S.out, fl = S.k(pipe, 0.45, -0.4), s = lerp(0.12, 0.42, G) * (1 - 0.75 * fl), X = (c) => SX + (c + 0.5) * D, goal = [X(6.5), low + 3 * D, 0.2]; if (G > 0 && fl < 1) { const A = [px - 0.11, rowY(0), 0.16], put = (i) => { const big = [-0.05 + i * 0.52, 0.62, 0.55]; return big.map((v, q) => lerp(lerp(A[q] + (q === 0 ? i * 0.22 : 0), v, G), goal[q], fl)); }, w1 = S.k(where, 0.3) * (1 - S.k(what, 0.3)), w2 = S.k(what, 0.3); [0, 1].forEach((i) => this.tile(put(i), PAIR[0][i], s * (1 + 0.12 * (i ? w2 : w1)), { c: mix3([1, 1, 1], i ? COL.gold : [0.55, 0.78, 1], i ? w2 : w1), own: 0.15, a: 1 - fl * 0.6 })); const a = (1 - fl) * G, l = (str, i, on, c) => { const p = st.at([put(i)[0], put(i)[1] + 0.32, 0.55]); ink.label(str, p[0], p[1], { size: 50, align: 'center', color: c, alpha: on * a }); }; l(L('where', 'wo'), 0, S.k(where, 0.3), INK.blue); l(L('what', 'was'), 1, w2, '#b06a00'); }
    // the place it names: a column and a row
    const ch = S.win(where + 0.3, pipe + 0.5, 0.5, 0.5); if (ch > 0) { st.box([X(6.5), low + 4.2 * D, 0.02], [2 * D, 8 * D * ch, 0.34], { c: COL.blue, a: 0.30 * ch, own: 0.5, shade: false, blend: true }); st.box([SX + 6 * D * 0.5 * ch, low + 3 * D, 0.10], [6 * D * ch, 0.018, 0.018], { c: COL.blue, own: 0.7 }); }
    ink.label(L('2 bytes\nfor each thing', '2 Byte\nfür jedes Ding'), 84, 620, { size: 50, alpha: S.win(pair + 0.3, build - 0.3, 0.4, 0.3), color: INK.text });
    // the other pairs fly from the paper to where they are needed
    LV.forEach((q, i) => { if (!i) return; const e = enter(i), u = clamp((t - e + 0.75) / 0.75); if (u <= 0 || u >= 1 || t > again + 0.5) return; const w = easeInOut(u), B = [SX + (q[0] - x0 + 1) * D, low + 3 * D, 0.2], A = [px + 0.2, rowY(i), 0.2]; for (const j of [0, 1]) this.tile([lerp(A[0], B[0], w) + j * 0.19, lerp(A[1], B[1], w) + 1.1 * w * (1 - w), lerp(A[2], B[2], w) + 0.5 * w * (1 - w)], PAIR[i][j], 0.17, { own: 0.2, a: Math.min(1, (1 - u) * 6) }); });
    const nm = (str, a, b, i) => { const v = S.win(a + 0.25, b, 0.3, 0.3); if (v > 0) { const p = st.at([X(LV[i][0] + 1), low + (2 + 1.6 + (i === 2 ? 0 : LV[i][2])) * D, 0.1]); ink.label(str, p[0], p[1], { size: 50, align: 'center', alpha: v, plate: true }); } }; nm(L('pipe', 'Rohr'), pipe, build, 0); nm(L('staircase', 'Treppe'), stair, build, 1); nm(L('gap', 'Loch'), hole, build, 2);
    // ---------- two levels, one list ----------
    if (two > 0) { const g = S.k(T('smb3.same'), 0.4) * (1 - S.k(next, 0.5)), n = cave ? ['7-2', '2-2'] : ['5-3', '1-3']; [[0.14, n[0]], [low, n[1]]].forEach(([y0, str], i) => { const p = st.at([SX + NC * D + 0.05, y0 + 4 * D, 0]); ink.label(str, p[0] + 26, p[1] + 24, { size: 84, big: true, alpha: g * sq, color: i ? INK.text : INK.red }); }); ink.label(L('one list,\ntwo levels', 'eine Liste,\nzwei Level'), 84, 620, { size: 50, alpha: g * (1 - hd) }); ink.label(L('just a little\nharder', 'nur etwas\nschwerer'), 84, 620, { size: 50, alpha: hd * (1 - S.k(next, 0.4)), color: INK.red }); }
  }
}
