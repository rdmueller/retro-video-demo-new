// 1972. The picture is a question asked of two counters: is it white here, now?
import { INK, COL, cams, HOME, clamp, lerp, smooth, print, place, mix3 } from '../kit.js';
import { rng } from '../../../resolution/js/math.js';

const PW = 320, PH = 240, LINE = 400, ROWS = 262, FRAME = LINE * ROWS;       // 80 clocks of every line and 22 lines are blank
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const RECT = { a: [0, 0, 16, 4], b: [12, 0, 4, 16], c: [12, 14, 4, 16], d: [0, 26, 16, 4], e: [0, 14, 4, 16], f: [0, 0, 4, 16], g: [0, 13, 16, 4] };
const digit = (n, x, y, h, v) => [...SEG[n]].some((s) => { const r = RECT[s]; return h >= x + r[0] && h < x + r[0] + r[2] && v >= y + r[1] && v < y + r[1] + r[3]; });

// a rally without end: legs from paddle to paddle, the angle changes with every hit
const X0 = 30, X1 = 286, SPEED = 168, LEG = (X1 - X0) / SPEED, fold = (y) => { const h = 232, m = ((y % (2 * h)) + 2 * h) % (2 * h); return m > h ? 2 * h - m : m; };
const LEGS = (() => { const r = rng(1972), l = []; let y = 60; for (let i = 0; i < 600; i++) { const v = (40 + r() * 90) * (r() < 0.5 ? -1 : 1); l.push([y, v]); y = fold(y + v * LEG); } l.push([y, 60]); return l; })();
export function rally(t) {
  const n = Math.min(598, Math.max(0, Math.floor(t / LEG))), u = t - n * LEG, right = n % 2 === 0, [y0, v] = LEGS[n], y = fold(y0 + v * u), end = LEGS[n + 1][0], after = LEGS[n + 2][0], k = smooth(u / LEG * 1.15 - 0.1);
  const goal = end - 6, home = lerp(LEGS[n][0] - 6, after - 6, k), prev = n ? LEGS[n - 1][0] - 6 : 100;
  return { x: right ? X0 + SPEED * u : X1 - SPEED * u, y, left: right ? lerp(LEGS[n][0] - 6, after - 6, k) : lerp(prev < 0 ? 0 : LEGS[n - 1][0] - 6, goal, k), right: right ? lerp(prev, goal, k) : home, s: [Math.floor(n / 9) % 10, Math.floor(n / 13) % 10], hit: u };
}
// the circuit: white or not at this place of the picture
const net = (h, v) => h >= 159 && h < 161 && v % 8 < 4, paddle = (h, v, g) => (h >= 26 && h < 30 && v >= g.left && v < g.left + 16) || (h >= 290 && h < 294 && v >= g.right && v < g.right + 16), ball = (h, v, g) => h >= g.x && h < g.x + 4 && v >= g.y && v < g.y + 4;
const white = (h, v, g) => net(h, v) || paddle(h, v, g) || ball(h, v, g) || (v >= 14 && v < 44 && (digit(g.s[0], 96, 14, h, v) || digit(g.s[1], 204, 14, h, v)));

const BOARD = 1.75, CHIPS = [];
{ const r = rng(66); for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) CHIPS.push([(i - 4.5) * 0.50 + (r() - 0.5) * 0.03, (j - 3) * 0.40, r() < 0.8 ? 0.30 : 0.37, r()]); }

export class Pong {
  constructor(st) { this.st = st; this.px = new Uint8Array(PW * PH * 4); this.w = 3.2; }
  // b: beam position in clocks since the top of the picture, null: a picture as we know it
  paint(g, b, only) {
    const p = this.px, e = b === null ? 0 : b; let i = 0;
    for (let v = 0; v < PH; v++) for (let h = 0; h < PW; h++, i += 4) {
      const on = only > 0 && !ball(h, v, g) ? 1 - only : 1, w = white(h, v, g); let k = w ? 238 * on : 9;
      if (b !== null) { let age = e - (v * LINE + h); const old = age < 0; if (old) age += FRAME; const f = this.tau ? Math.exp(-age / this.tau) : 1; k = w ? k * Math.max(0.16, f) : 9 + (age < 60 && !old ? 90 * (1 - age / 60) : 0); }
      p[i] = k * 0.94; p[i + 1] = k * 0.98; p[i + 2] = k; p[i + 3] = 255;
    }
    return this.st.image('pong', PW, PH, p, { wrap: 'repeat' });
  }
  pic(t) { return this.paint(rally(t), null, 0); }

  draw(S, st, ink) {
    const { t, L } = S, slow = S.M('pong2.slow'), T = (n, o = 0) => S.M(n) + o, open = S.k('pong1.lie', 0.9, -0.1) * S.out;
    const cam = cams(t, HOME, [{ t: T('pong1.lie', -0.2), move: 1.2, at: [0, -0.12, 0], dist: 5.7 }, { t: T('pong1.nocode', 0.2), move: 2.2, at: [-0.1, -0.62, 0.9], yaw: -22, pitch: 27, dist: 8.2 }, { t: T('pong1.beam'), move: 2.2, yaw: 12, pitch: 20, dist: 7.4, at: [0, -0.4, 0.6] }, { t: slow - 0.6, move: 1.6, at: [0.1, -0.12, 0.2], yaw: -6, pitch: 4, dist: 6.4 }, { t: T('pong2.net', 2.0), move: 1.8, yaw: 6, dist: 6.2 }, { t: T('pong2.ball', -0.2), move: 1.6, yaw: 0, pitch: 6, dist: 6.7, at: [0.1, -0.22, 0.2] }, { t: T('pong2.roll', -0.1), move: 1.2, at: [0, 0.05, 0], dist: 5.9, pitch: 2 }, { t: T('pong2.moment', -0.2), move: 1.5, at: [0.12, 0, 0], dist: 5.4, yaw: -4 }, { t: S.t1 - 0.95, move: 0.9, ...HOME }]);
    const lamp = open * (1 - 0.0 * S.k('pong2.moment', 0.8)), rise = 0.42 * S.k(slow, 1.2, -0.7) * (1 - S.k('pong2.moment', 1.0, -0.2)) * S.out;
    st.begin(S.cam(cam), { lamp, floor: -1.62, focus: [0, -0.6, 0.8], reach: 4.4 });

    // ---------- the game stands still when the lie is told; afterwards it moves by single pictures ----------
    const hold = T('pong1.lie', 0.35), back = T('pong2.moment', 2.2), g = { ...rally(Math.min(t, hold)) }, x0 = g.x;
    // the slow beam: where it stands, in clocks; it crawls through one line when the counters are read
    const v0 = 100, line = (v, h) => v * LINE + h, base = { x: 150, y: 128, left: 96, right: 120, s: [1, 3] };
    let b = null; const Q = Object.assign({}, g);
    if (t > T('pong1.beam')) {
      const pre = smooth((t - T('pong1.beam')) / 0.8); Object.assign(Q, { x: lerp(g.x, base.x, pre), y: lerp(g.y, base.y, pre), left: lerp(g.left, base.left, pre), right: lerp(g.right, base.right, pre), s: pre > 0.5 ? base.s : g.s });
      const V = 122, legs = [[T('pong1.beam', 0.3), 0], [slow, line(V - 22, 0)], [T('pong2.net', -0.3), line(V, 40)], [T('pong2.net', 0.5), line(V, 159)], [T('pong2.net', 2.9), line(V, 162)], [T('pong2.paddle', -0.1), line(V, 272)], [T('pong2.paddle', 0.35), line(V, 291)], [T('pong2.ball', -0.6), line(V, 293)], [T('pong2.ball', 0.2), line(V + 7, 20)], [T('pong2.ball', 1.1), line(V + 7, 150)], [T('pong2.ball', 2.6), line(V + 7, 153)], [T('pong2.drift', -0.1), line(V + 60, 0)]];
      b = 0; for (let i = 0; i + 1 < legs.length; i++) if (t >= legs[i][0]) b = lerp(legs[i][1], legs[i + 1][1], clamp((t - legs[i][0]) / (legs[i + 1][0] - legs[i][0])));
      this.tau = t < slow ? 40000 : 26000;
    }
    const drift = T('pong2.drift'); if (t > drift) { b = ((t - drift) * 2.6 * FRAME + line(182, 0)) % FRAME; this.tau = 1.3 * FRAME; Q.x = base.x + 34 * (t - drift) * (1 - 0.0); Q.y = base.y + 6 * (t - drift); }
    if (t > drift && Q.x > 250) { Q.x = 250; Q.y = base.y + 6 * (100 / 34); }
    const solo = S.k('pong2.moment', 0.7) * (1 - S.k(back, 0.6)), roll = S.on('pong2.roll') ? smooth((t - T('pong2.roll')) / 0.4) * (1 - smooth((t - T('pong2.moment', -0.5)) / 0.4)) : 0;
    if (t > T('pong2.moment')) b = null; const after = t > back ? rally(t) : Q, tex = this.paint(t > back ? after : Q, b, solo);
    const u0 = 0, vr = roll > 0 ? -(t - T('pong2.roll')) * 0.62 * roll : 0, M = [0, rise, 0], blink = S.on('pong1.lie') && t < T('pong1.nocode') ? 1 : 0;
    st.card(tex, M, 3.2, 2.4, { scan: 1, uv: [u0, vr, 1, 1 + vr], bev: 0 });
    if (lamp > 0.02) { st.box([0, rise, -0.12], [3.42, 2.62, 0.18], { c: [0.16, 0.17, 0.20], bev: 0.05 }); st.box([0, (rise - 1.31 - 1.62) / 2, -0.16], [0.24, Math.max(0.02, rise - 1.31 + 1.62), 0.2], { c: [0.2, 0.21, 0.24] }); st.box([0, -1.6, -0.1], [1.4, 0.05, 0.8], { c: [0.2, 0.21, 0.24], bev: 0.03 }); }
    st.glow = { p: [0, rise, 0.1], s: [3.2, 2.4], c: [0.10, 0.105, 0.115] };
    const spot = (h, v) => [(h + 2) / PW * 3.2 - 1.6, rise + 1.2 - (v + 2) / PH * 2.4, 0.03];

    // ---------- the lie ----------
    if (blink && lamp > 0) { const p = st.at(spot(Q.x, Q.y)), k = S.k('pong1.lie', 0.5, 0.5) * (1 - S.k('pong1.nocode', 0.3)); ink.circle(p[0], p[1], 40 + 60 * (1 - k), { stroke: INK.red, lw: 6, alpha: k }); }
    const code = S.win('pong1.nocode', 'pong1.chips', 0.3, 0.3); if (code > 0) { const p = st.at([1.72, 0.5, 0]); ink.label(L('Program: none', 'Programm: keines'), p[0] + 26, p[1], { alpha: code, size: 46 }); ink.label(L('Computer: none', 'Computer: keiner'), p[0] + 26, p[1] + 64, { alpha: code, size: 46 }); }

    // ---------- the board: seventy chips and nothing else ----------
    const bk = S.k('pong1.nocode', 0.9, 0.2) * S.out, gone = S.k(slow, 1.2, 0.2);
    if (bk > 0.01 && t < T('pong2.net')) {
      const z = BOARD + gone * 2.4, y = -1.60 - (1 - bk) * 0.4, a = 1 - gone; st.box([0, y, z], [5.4, 0.05, 3.1], { c: [0.16, 0.42, 0.30], bev: 0.02, a });
      CHIPS.forEach(([x, dz, w, r], i) => { const k = smooth((t - T('pong1.chips', -0.7) - i * 0.022) / 0.35); if (k <= 0) return; const yy = y + 0.07 + (1 - k) * 0.9, busy = S.on('pong1.beam') ? Math.pow(0.5 + 0.5 * Math.sin(t * (5 + r * 9) + r * 40), 6) : 0; st.box([x, yy, z + dz], [w, 0.09, 0.16], { c: mix3([0.13, 0.14, 0.17], [1, 0.72, 0.2], busy * 0.9), own: busy * 0.7, bev: 0.012, a: a * k }); for (let q = 0; q < 6; q++) { const dx = (q - 2.5) * w / 6.4; for (const s of [-1, 1]) st.box([x + dx, yy - 0.035, z + dz + s * 0.095], [0.022, 0.06, 0.02], { c: [0.82, 0.84, 0.88], shade: false, a: a * k }); } });
      for (let i = 0; i < 16; i++) { const f = i / 16, f2 = (i + 1) / 16, c = (u) => [0.9 * Math.sin(u * 3.14) * 0.3, lerp(-1.55, -1.3 + rise, u * u), lerp(z - 1.5, -0.1, u)]; st.rod(c(f), c(f2), 0.05, { c: [0.15, 0.16, 0.19], own: 0, a: a * bk }); }
      const lk = S.k('pong1.chips', 0.5) * (1 - S.k(slow, 0.4, -0.4)), p = st.at([0, y, z + 0.9]); ink.label(L('about 70 chips', 'rund 70 Chips'), p[0], Math.min(p[1], 960), { alpha: lk, size: 52, align: 'center', plate: true });
    }

    // ---------- the counters ----------
    const read = (S.k('pong1.beam', 0.5) - S.k('pong2.ball', 0.4, -0.5)) * S.out;
    if (read > 0 && b !== null) { const v = Math.floor(b / LINE) % ROWS, h = Math.floor(b % LINE), near = S.k(slow, 0.6, -0.3), p = st.at([1.72, rise + 0.9, 0.05]); const x = p[0] + 44, box = (y, n, val, c) => { ink.label(n, x, y, { alpha: read, size: 38, color: INK.soft }); ink.label(String(val).padStart(3, '0'), x, y + 72, { alpha: read, size: 80, mono: true, color: c }); }; box(p[1] + 30, L('line', 'Zeile'), v, INK.blue); box(p[1] + 180, L('position', 'Stelle'), h, INK.red); }
    // the beam itself
    if (b !== null && t > slow - 0.6 && t < drift && (b % LINE) < PW) { const q = spot(b % LINE - 2, Math.floor(b / LINE) - 2); st.box([q[0], q[1], 0.05], [0.05, 0.05, 0.02], { c: [1, 0.35, 0.2], own: 1, shade: false }); }
    const say = (x, cue, end, str, h, v) => { const k = S.k(cue, 0.4, 0.35) * (1 - S.k(end, 0.3, -0.35)); if (k <= 0) return; const p = st.at(spot(h, v)), q = st.at([x, rise + 0.45, 0.3]); ink.label(str, q[0], q[1], { alpha: k, size: 48, align: 'center', color: INK.text, plate: true, to: [p[0], p[1]], ly: 22, line: INK.red }); };
    say(-0.55, 'pong2.net', 'pong2.paddle', L('position 160?\nThen white.', 'Stelle 160?\nDann Weiß.'), 159, 121); say(0.75, 'pong2.paddle', 'pong2.ball', L('position 290?\nWhite again.', 'Stelle 290?\nWieder Weiß.'), 291, 121);

    // ---------- two tapes: the count of the television and the count of the ball ----------
    const tk = S.k('pong2.ball', 0.7) * (1 - S.k('pong2.roll', 0.6, 0.1));
    if (tk > 0.01) {
      const tape = (name, bg, fg, mark) => print(st, name, 2048, 128, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = '600 58px "Plex Mono"'; c.textAlign = 'left'; for (let i = 0; i < 320; i += 10) { const x = i / 320 * w; c.fillRect(x, 0, i % 40 ? 3 : 6, i % 40 ? 26 : 52); if (i % 40 === 0 && !(mark && i === 0)) c.fillText(i, x + 14, 100); } if (mark) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 4 / 320 * w + 6, h); } }, { wrap: 'repeat' });
      const tv = tape('tape tv', '#f7f8fa', '#1b1e26'), bt = tape('tape ball', '#d83a22', '#ffffff', true), z = 0.35, y1 = -1.05 - (1 - tk) * 0.8, y2 = y1 - 0.30, off = Q.x / PW;
      st.box([0, y1, z], [3.2, 0.2, 0.04], { tex: tv, own: 0.35, a: tk }); st.box([0, y2, z], [3.2, 0.2, 0.04], { tex: bt, own: 0.35, uv: [-off, 0, 1 - off, 1], a: tk });
      const q = spot(Q.x, Q.y), v = S.k('pong2.ball', 0.6, 0.7) * tk; st.rod([q[0], y2 + 0.1, z + 0.03], [q[0], q[1], z * 0.5 * (1 - v) + 0.05], 0.014, { c: COL.red, own: 0.8, a: v * 0.9 });
      const a1 = st.at([-1.66, y1, z]), a2 = st.at([-1.66, y2, z]); ink.label(L('television counts', 'Fernseher zählt'), a1[0] - 16, a1[1] + 14, { alpha: tk, align: 'right', size: 38 }); ink.label(L('ball counts', 'Ball zählt'), a2[0] - 16, a2[1] + 14, { alpha: tk, align: 'right', size: 38, color: INK.red });
      const d = S.k('pong2.drift', 0.4, 0.5) * tk, a3 = st.at([1.66, y2, z]); ink.label(L('a little out of step', 'etwas aus dem Takt'), a3[0] + 16, a3[1] + 14, { alpha: d, size: 38, color: INK.red });
    }
    if (solo > 0) { const p = st.at(spot(Q.x, Q.y)), us = Math.round((Q.y + 16) * 63.5 / 10) / 100; ink.circle(p[0], p[1], 54, { stroke: INK.red, lw: 6, alpha: solo }); ink.label(L(`${us.toFixed(2)} ms after\nthe picture began`, `${us.toFixed(2).replace('.', ',')} ms nach\nBildanfang`), p[0] - 90, p[1] - 150, { alpha: solo, size: 54, color: INK.white, align: 'right', to: [p[0] - 46, p[1] - 30], lx: 16, ly: 40, line: INK.red }); }
  }
}
