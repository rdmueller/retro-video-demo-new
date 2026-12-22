// 1972, once more: a paddle that is eight paddles, a gap at the top, and a coin box that is full.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, place, mix3 } from '../../kit.js';
import { Shape } from '../../gfx/little.js';
import { m4, hash } from '../../../../resolution/js/math.js';
import { rally } from '../pong.js';

const ANGLE = [48, 32, 16, 0, 0, -16, -32, -48], X = 1.25, Z = 0.9, PART = 0.27, MIDY = -0.12, R = (d) => d * Math.PI / 180, partY = (i) => MIDY + (3.5 - i) * PART;
const ORDER = [0, 6, 2, 7, 1, 5], FLY = 0.52, FAR = 2.9;                      // seconds to the paddle and back at normal speed, length of the way
const FLOOR = -1.62, CAB = { x: 0.15, w: 1.55, d: 1.05, h: 3.02 }, TRAY = [CAB.x, -1.08, CAB.d / 2 + 0.30];

// where every coin comes to rest: first the box fills up, then they roll over the edge
const COINS = Array.from({ length: 96 }, (_, k) => {
  const a = hash(k, 1) * 6.283, tilt = [(hash(k, 2) - 0.5) * 24, (hash(k, 3) - 0.5) * 24];
  if (k < 46) return { p: [TRAY[0] + (hash(k, 4) - 0.5) * 0.50, TRAY[1] - 0.09 + Math.floor(k / 7) * 0.036, TRAY[2] + (hash(k, 5) - 0.5) * 0.36], tilt, a, over: false };
  const r = 0.42 + 0.75 * Math.sqrt(hash(k, 6)), b = -0.35 + (hash(k, 7)) * 3.84; return { p: [TRAY[0] + Math.cos(b) * r, FLOOR + 0.012 + 0.016 * (k % 3), TRAY[2] + 0.06 + Math.abs(Math.sin(b)) * r * 0.8], tilt: [0, 0], a, over: true };
});

export class Paddle {
  constructor(st, P, game) { this.st = st; this.g = game; this.coin = st.makeMesh(new Shape().lathe([0, 0, 0], [[0.001, -0.010, [0.72, 0.73, 0.76]], [0.060, -0.010, [0.72, 0.73, 0.76]], [0.062, 0.010, [0.86, 0.87, 0.90]], [0.050, 0.010, [0.86, 0.87, 0.90]], [0.048, 0.007, [0.74, 0.75, 0.78]], [0.001, 0.007]], 18).v); }
  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, lamp = S.lamp(), out = S.out, mid = T('pong3.mid'), edge = T('pong3.edge'), quick = T('pong3.quick'), top = T('pong3.top'), bar = T('pong3.bar'), coins = T('pong3.coins');
    const cam = cams(t, HOME, [{ t: T('pong3.flat', -0.2), move: 1.8, at: [0.75, 0, 0], dist: 3.6 }, { t: T('pong3.lie', -0.1), move: 1.5, at: [0.03, -0.05, 0.6], yaw: -20, pitch: 8, dist: 6.6 }, { t: edge, move: 5, yaw: 8, pitch: 5 }, { t: top - 0.3, move: 1.4, at: [0.1, 0, 0], yaw: 0, pitch: 2, dist: 5.7 }, { t: T('pong3.keep', -0.2), move: 4.0, at: [0.12, 0.12, 0], dist: 5.45, yaw: -3 }, { t: bar - 0.3, move: 1.7, at: [0.1, -0.05, 0.3], yaw: -26, pitch: 6, dist: 6.8 }, { t: coins - 0.9, move: 1.6, at: [0.1, -0.85, 0.7], yaw: -14, pitch: 16, dist: 4.5 }, { t: T('pong3.next', -0.4), move: 4.5, at: [0.12, 0.35, 0.3], yaw: 4, pitch: 3, dist: 5.4 }, { t: S.t1 - 0.95, move: 0.9, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: FLOOR, focus: [0, -0.6, 0.5], reach: 4.2 });

    // ---------- the television: in the dark, behind, in front again, in its cabinet ----------
    const kb = S.k('pong3.lie', 1.0, -0.1), kc = S.k(top, 1.0, -0.4), kd = S.k(bar, 1.2, -0.2), at = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)); let q = at([0, 0, 0, 1], [-0.12, 0.62, -3.3, 0.86], kb); q = at(q, [0, 0.02, 0, 1], kc); q = at(q, [CAB.x, 0.66, CAB.d / 2 + 0.03, 0.36], kd); q = at([0, 0, 0, 1], q, out); const [px, py, pz, k] = q;
    let g = rally(t); const own = S.win(top - 0.3, bar, 0.01, 0.01) > 0 && out === 1; if (own) { const u = t - top, up = easeInOut(clamp((u - 0.2) / 1.1)), ph = (Math.max(0, t - T('pong3.keep')) % 1.7) / 1.25, s = clamp(ph); g = { x: 40 + 278 * s, y: lerp(150, 6, s), left: 96, right: lerp(130, 25 + 2.5 * Math.abs(Math.sin(u * 9)), up), s: [3, 4], hit: 1 }; if (t < T('pong3.keep')) { g.x = 120; g.y = 108; } }
    const tex = this.g.paint(g, null, 0); st.card(tex, [px, py, pz], 3.2 * k, 2.4 * k, { scan: 1 - lamp * 0.4, bev: 0 }); st.glow = { p: [px, py, pz + 0.1], s: [3.2 * k, 2.4 * k], c: [0.10, 0.105, 0.115] }; if (lamp > 0.02 && kd < 1) { const a = lamp * (1 - kd); st.box([px, py, pz - 0.12], [3.42 * k, 2.62 * k, 0.18], { c: [0.16, 0.17, 0.20], bev: 0.05, a }); st.box([px, (py - 1.31 * k + FLOOR) / 2, pz - 0.16], [0.24, Math.max(0.02, py - 1.31 * k - FLOOR), 0.2], { c: [0.2, 0.21, 0.24], a }); }

    // ---------- the paddle, as large as a person ----------
    const big = S.k('pong3.lie', 0.9, 0) * (1 - S.k(top, 0.6, -0.5)) * out; if (big > 0.01) {
      const gap = 0.05 * S.k('pong3.lie', 0.8, 0.7), hits = [], P = [], phase = (x) => { const a = Math.max(0, x - mid + 0.55), b = Math.max(0, x - quick); return (a + b * b * 0.30) / (2 * FLY); }, ph = phase(t), n = Math.floor(ph), u = ph - n, seg = (i) => { const ts = mid - 0.55 + i * 2 * FLY; return ts < edge - 0.5 ? 3 + (i % 2) : ORDER[(i * 1) % 6]; }; let flash = -1, fk = 0;
      if (t > mid - 0.55) { const s = seg(n), y = partY(s) + (3.5 - s) * gap, c = R(ANGLE[s]), go = (v) => (v < 0.5 ? [X - 0.22 - (0.5 - v) * 2 * FAR, y, Z] : [X - 0.22 - (v - 0.5) * 2 * FAR * Math.cos(c), y + (v - 0.5) * 2 * FAR * Math.sin(c), Z]); if (u >= 0.5) { flash = s; fk = 1 - smooth((u - 0.5) / 0.3); } const a = Math.min(1, smooth(u * 6), smooth((1 - u) * 6)); st.box(go(u), [0.15, 0.15, 0.15], { c: [1, 1, 1], own: 0.6, a: big * a }); const tail = clamp((t - quick) / 1.5); for (let i = 1; i < 7; i++) { const v = u - i * 0.022 * (1 + 2 * tail); if (v > 0) st.box(go(v), [0.13, 0.13, 0.13], { c: COL.red, own: 0.5, a: big * a * (0.12 + 0.30 * tail) * (1 - i / 7), shade: false }); } }
      for (let i = 0; i < 8; i++) {
        const heat = Math.abs(ANGLE[i]) / 48, C = mix3([0.95, 0.955, 0.965], mix3(COL.blue, COL.red, heat), S.k('pong3.lie', 0.7, 0.5 + i * 0.06)), y = partY(i) + (3.5 - i) * gap, z = Z + (flash === i ? -0 : 0); st.box([X + (flash === i ? 0.05 * fk : 0) + (1 - big) * 1.6, y, z], [0.40, PART - 0.004, 0.40], { c: C, own: 0.08 + (flash === i ? 0.6 * fk : 0), bev: 0.016, a: big });
        // the way back from this part
        const r = (i === 3 || i === 4 ? S.k(mid, 0.5, 0.1 + (i - 3) * 0.9) : S.k(edge, 0.5, 0.2 + (3.5 - Math.abs(3.5 - i)) * 0.16)) * big; if (r > 0) { const c = R(ANGLE[i]), a = [X - 0.24, y, Z], len = 1.55 * r, b = [a[0] - Math.cos(c) * len, a[1] + Math.sin(c) * len, Z]; st.rod(a, b, 0.020, { c: C, own: 0.7, a: 0.85 }); for (const s of [-1, 1]) st.rod(b, [b[0] + Math.cos(c + s * 0.5) * 0.14, b[1] - Math.sin(c + s * 0.5) * 0.14, Z], 0.020, { c: C, own: 0.7, a: 0.85 }); }
      }
      const e = S.win('pong3.lie', mid, 0.4, 0.3), p = st.at([X + 0.32, MIDY + 0.55, Z]); ink.label(L('8 parts', '8 Teile'), p[0] + 30, p[1] + 16, { size: 60, big: true, alpha: e * big });
      const say = (str, a, c) => ink.label(str, 84, 640, { size: 50, alpha: a * big, color: c }); say(L('middle:\nstraight back', 'Mitte: gerade\nzurück'), S.win(mid, edge, 0.4, 0.2), INK.blue); say(L('edge:\nat an angle', 'Rand:\nschräg weg'), S.win(edge, quick, 0.4, 0.2), INK.red); say(L('and faster\nand faster', 'und immer\nschneller'), S.win(quick, top - 0.4, 0.4, 0.2), INK.text);
    }
    // ---------- the gap at the top ----------
    const gp = S.win(T('pong3.top', 1.4), bar - 0.2, 0.5, 0.3) * out; if (gp > 0) { const yy = (v) => py + 1.2 - v / 240 * 2.4, h = 24 / 240 * 2.4, x = 292 / 320 * 3.2 - 1.6; st.box([x, yy(12), 0.05], [0.30, h, 0.02], { c: COL.red, own: 0.6, a: 0.55 * gp, shade: false }); ink.label(L('no way up:\na gap remains', 'höher geht es\nnicht: ein Spalt\nbleibt frei'), 84, 620, { size: 50, color: INK.red, alpha: gp }); }

    // ---------- the machine in the bar ----------
    const cb = kd * out; if (cb > 0.01) {
      const wood = [0.50, 0.33, 0.20], dark = [0.15, 0.13, 0.13], a = cb, y0 = FLOOR, f = CAB.d / 2, B = (p, s, o) => st.box([CAB.x + p[0], y0 + p[1], p[2]], s, { a, bev: 0.012, ...o }), door = S.k(coins, 0.8, -0.9);
      for (const s of [-1, 1]) B([s * (CAB.w / 2 - 0.03), CAB.h / 2, 0], [0.06, CAB.h, CAB.d + 0.16], { c: wood }); B([0, CAB.h / 2, -f + 0.03], [CAB.w - 0.1, CAB.h, 0.05], { c: wood }); B([0, CAB.h - 0.04, 0], [CAB.w - 0.1, 0.08, CAB.d], { c: wood }); B([0, 2.28, f - 0.03], [CAB.w - 0.12, 1.10, 0.06], { c: dark }); B([0, 2.88, f - 0.0], [CAB.w - 0.12, 0.16, 0.10], { c: [0.95, 0.62, 0.12], own: 0.25 });
      // two knobs, the front, the hole where the coin box sits
      st.box(place([CAB.x, y0 + 1.60, f + 0.09], 0, -58), [CAB.w - 0.12, 0.34, 0.05], { c: [0.82, 0.80, 0.76], a, bev: 0.01 }); for (const s of [-1, 1]) st.box(place([CAB.x + s * 0.42, y0 + 1.65, f + 0.12], 20 * Math.sin(t * 2 + s), -58), [0.13, 0.13, 0.10], { c: dark, a, bev: 0.03 }); const front = [0.93, 0.70, 0.22]; B([0, 1.20, f - 0.03], [CAB.w - 0.12, 0.62, 0.06], { c: front }); B([0, 0.14, f - 0.03], [CAB.w - 0.12, 0.28, 0.06], { c: front }); for (const s of [-1, 1]) B([s * 0.55, 0.58, f - 0.03], [0.33, 0.62, 0.06], { c: front }); B([0, 0.58, f - 0.25], [0.74, 0.62, 0.02], { c: [0.06, 0.06, 0.07] }); B([0, 1.02, f + 0.005], [0.05, 0.14, 0.02], { c: dark });
      st.box(place([CAB.x - 0.38 - 0.36 * Math.sin(door * 1.9) * 0 + 0, y0 + 0.58, f + 0.01], -door * 118), [0.02, 0.02, 0.02], { c: dark, a }); { const w = 0.74, an = R(-door * 118), cx = CAB.x - w / 2 + Math.cos(an) * w / 2, cz = f + 0.012 - Math.sin(an) * w / 2; st.box(place([cx, y0 + 0.58, cz], door * -118), [w, 0.60, 0.03], { c: [0.78, 0.56, 0.16], a, bev: 0.008 }); }
      // the coin box, pulled out, and what pours into it
      if (door > 0.02) { const z = lerp(f - 0.2, TRAY[2], door), y = TRAY[1], m = [0.32, 0.34, 0.39], W = (dx, dz, w, d) => st.box([CAB.x + dx, y, z + dz], [w, 0.24, d], { c: m, a, bev: 0.005 }); st.box([CAB.x, y - 0.12, z], [0.62, 0.02, 0.46], { c: m, a }); W(-0.31, 0, 0.02, 0.46); W(0.31, 0, 0.02, 0.46); W(0, -0.23, 0.62, 0.02); W(0, 0.23, 0.62, 0.02); }
      COINS.forEach((c, i) => { const t0 = c.over ? coins - 0.1 + (i - 46) * 0.055 : coins - 0.6 + i * 0.012, u = (t - t0) / 0.34; if (u <= 0) return; const p = c.p.slice(); let tilt = c.tilt, sp = 0; if (c.over) { const v = clamp((t - t0) / 0.75), a = [TRAY[0] + (c.p[0] - TRAY[0]) * 0.55, TRAY[1] + 0.20, TRAY[2] + 0.18]; p[0] = lerp(a[0], c.p[0], v); p[2] = lerp(a[2], c.p[2], v); p[1] = lerp(a[1], c.p[1], v) + 0.5 * v * (1 - v) * (1 - v); sp = (1 - v) * 700; tilt = [sp * 0.3, sp]; } else p[1] += (1 - clamp(u) ** 2) * 0.24; st.mesh(this.coin, m4.mul(place(p, c.a * 57, tilt[0], tilt[1]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), { c: [1, 1, 1, a], glass: a < 0.99 }); });
      const fl = S.k(coins, 0.4) * out; ink.label(L('Out of order:\nthe box is full.', 'Kaputt? Nein:\nvoll.'), 84, 640, { size: 50, alpha: fl * (1 - S.k('pong3.next', 0.5, -0.2)), color: INK.red });
    }
  }
}
