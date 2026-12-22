// 1980, once more: the mercy of the ghosts is a clock, and the number of the level runs over.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, Sim, place, mix3 } from '../../kit.js';
import { hash } from '../../../../resolution/js/math.js';
import { step, FULL, HOMES, HUE, NX, NY, PW, PH } from '../pacman.js';

// seconds of the first level: corners, chase, corners, chase, corners, chase, corners, and from then on only chase
const PHASE = [7, 20, 7, 20, 5, 20, 5], ENDS = PHASE.map((_, i) => PHASE.slice(0, i + 1).reduce((a, b) => a + b)), ALL = ENDS[6], phase = (c) => { const k = ENDS.findIndex((e) => c < e); return k < 0 ? 7 : k; };
// another moment of the long game, found by a search as well: from here on nobody is caught while one is looking
const PRE = 204, FROM = 3473, SEED = 14329;
const begin = (sim) => { const s = structuredClone(sim.at(FROM)); s.dots = FULL.map((v, i) => (v && ((i * 7919 + SEED * 13) % 97 > 12 + (SEED % 40)) ? 1 : 0)); s.left = s.dots.slice(); s.home = 0; return s; };
const CL = { x: 0, y: 0.20, z: -2.05, r: 0.80 }, SW = { y: -1.22, z: 0.55, d: 0.27 };

export class Clock {
  constructor(st, P, game) { this.st = st; this.g = game; this.sim = new Sim(() => begin(new Sim(() => structuredClone(game.sim.keys[0]), step, undefined, 5000)), (s, n) => { const c = (n - PRE) / 60, h = c >= 0 && phase(c) % 2 === 0 ? 1 : 0; if (s.home !== h) { s.home = h; for (const g of s.g) g.d = (g.d + 2) % 4; } step(s); }, undefined, 200); }
  // the time of the level at a moment of the film: it runs, is wound back when the light goes on, and then runs faster and faster
  c(S) {
    const { t } = S, M = S.M, a = M('pac3.back') + 0.6, lie = M('pac3.lie') + 0.4, w = M('pac3.home') - 0.1, ch = M('pac3.chase'), ag = M('pac3.again'), fo = M('pac3.four'), e = M('pac3.end') - 1.0, top = lie - a; if (t < lie) return t - a; if (t < w) return top * (1 - easeInOut((t - lie - 0.5) / Math.min(1.6, w - lie - 0.7))); if (t < ch) return 7 * clamp((t - w) / (ch - w)); if (t < ag) return lerp(7, 27, (t - ch) / (ag - ch)); if (t < e) return lerp(27, ALL, (t - ag) / (e - ag)); return ALL + (t - e);
  }
  game(S) { const n = Math.max(0, Math.floor(PRE + this.c(S) * 60)); return { s: this.sim.at(n), n }; }
  pic(S) { const G = this.game(S); return this.g.paint(G.s, G.n, { broken: 14 }); }
  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, g = this.g, lamp = S.lamp(), end = T('pac3.end'), byte = T('pac3.byte'), over = T('pac3.over'), split = T('pac3.split'), next = T('pac3.next'), up = S.k('pac3.lie', 1.2, 0.5) * (1 - S.k(end, 1.3, -0.5)), c = this.c(S), G = this.game(S), s = G.s, two = S.k(end, 1.0, 0.2) * (1 - S.k(next, 1.0, -0.4));
    const cam = cams(t, HOME, [{ t: T('pac3.lie', 0.4), move: 2.0, at: [0, -0.50, -0.45], yaw: -13, pitch: 31, dist: 9.0 }, { t: T('pac3.home'), move: 9, yaw: 9, pitch: 29 }, { t: end - 0.5, move: 2.0, at: [0.02, -0.10, 0.1], yaw: -14, pitch: 9, dist: 5.9 }, { t: over - 0.3, move: 5, yaw: 10, pitch: 6 }, { t: next - 0.5, move: 1.4, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: -1.5, focus: [0, -1.2, 0.2], reach: 3.6 });
    // ---------- the picture; in level 256 its right half is rubbish ----------
    const col = Math.floor(14 * clamp((t - split - 0.1) / 1.1)), tex = g.paint(s, G.n, { broken: col }), lift = two; st.glow = { p: [0, 0, 0.1], s: [g.w, 2.4], c: [0.08, 0.09, 0.16] };
    if (lift > 0 && up <= 0) { const k = lerp(1, 0.84, lift), y = lerp(0, 0.22, lift), z = lerp(0, -0.25, lift); st.card(tex, [0, y, z], g.w * k, 2.4 * k, { scan: 1 - 0.4 * lamp }); st.box([0, y, z - 0.09], [g.w * k + 0.12, 2.4 * k + 0.12, 0.14], { c: [0.16, 0.17, 0.21], bev: 0.04, a: lift * lamp });
      // the tiles of the broken half jump out of the picture
      if (col > 0) { const w = 8 / PW * g.w * k, h = 8 / PH * 2.4 * k; for (let x = 0; x < col; x++) for (let j = 0; j < NY; j++) { const u = clamp((t - split - 0.1 - x * 0.075) / 1.4), r = hash(x, j * 5 + 2), v = r < 0.45 ? 0 : (Math.sin(Math.min(1, u * 1.25) * Math.PI) * 0.9 + 0.12 * lift) * (r - 0.45) * lift; if (v < 0.01) continue; const u0 = (14 + x) * 8 / PW, v0 = (24 + j * 8) / PH; st.box([((14 + x) * 8 + 4 - PW / 2) / PW * g.w * k, y + (PH / 2 - 28 - j * 8) / PH * 2.4 * k, z + 0.01 + v], [w * 0.96, h * 0.96, 0.02], { tex, face: 1, uv: [u0, v0, u0 + 8 / PW, v0 + 8 / PH], own: 0.75, c: [1, 1, 1], back: [0.10, 0.11, 0.16] }); } } }
    else { const k = g.maze(s, tex, up); if (k !== null) {
      const R = 0.118 * 0.80 * k; { const p = g.at(s.p.x, s.p.y, R * 0.75), d = [[0, -1], [-1, 0], [0, 1], [1, 0]][s.p.d]; g.eater(st, p, R, Math.atan2(d[0], d[1]) * 180 / Math.PI, 0.5 + 0.35 * Math.sin(G.n * 0.5)); } s.g.forEach((q, i) => g.ghost(st, g.at(q.x, q.y, 0), R, HUE[i], [[0, -1], [-1, 0], [0, 1], [1, 0]][q.d], t + i));
      // flags in the corners while they are resting
      const rest = S.k('pac3.home', 0.5, -0.3) * (1 - S.k(end, 0.4, -0.7)); HOMES.forEach((h, i) => { const p = g.at(clamp(h[0], -0.6, 27.6), clamp(h[1], -0.6, 30.6), 0), on = s.home ? 1 : 0.35, H = 0.62 * rest; if (H < 0.02) return; st.rod([p[0], p[1] - 0.05, p[2]], [p[0], p[1] + H, p[2]], 0.012, { c: [0.35, 0.37, 0.42] }); st.box([p[0] + (i % 3 ? 0.13 : -0.13), p[1] + H - 0.08, p[2]], [0.26, 0.16, 0.015], { c: mix3([0.72, 0.74, 0.78], HUE[i], on), own: 0.3 * on }); }); this.clock(S, st, ink, c, S.k('pac3.lie', 0.9, 0.7) * (1 - S.k(end, 0.6, -0.8))); } }
    // ---------- eight switches ----------
    if (two > 0.01) {
      const f = clamp((t - end - 0.6) / (over - 0.7 - end - 0.6)), run = t >= over ? 256 : Math.max(1, Math.min(255, Math.floor(1 + 254 * f * f * f))), n = run & 255, a = two, x = (i) => (i - 3.5) * SW.d, sh = S.k(byte, 0.8, -0.6) * a, hot = S.win(over, next - 0.4, 0.05, 0.4);
      st.box([0, SW.y - 0.16, SW.z], [8 * SW.d + 0.16, 0.14, 0.50], { c: [0.16, 0.17, 0.21], bev: 0.03, a: sh }); for (let i = 0; i < 8; i++) { const on = (n >> (7 - i)) & 1, C = on ? COL.gold : hot ? COL.red : [0.42, 0.44, 0.50]; st.box(place([x(i), SW.y - 0.03, SW.z + 0.06], 0, on ? -28 : 28), [0.13, 0.17, 0.07], { c: on ? COL.gold : [0.80, 0.81, 0.84], bev: 0.012, a: sh }); st.box([x(i), SW.y + 0.02, SW.z - 0.15], [0.11, 0.11, 0.11], { c: C, own: on ? 0.9 : hot * 0.5, bev: 0.03, a: sh }); }
      ink.label(`Level ${run}`, 84, 600, { big: true, size: 96, alpha: a * lamp, color: t >= over ? INK.red : INK.text }); ink.label(t >= over ? L('and the counter\nsays 0', 'und der Zähler\nsagt 0') : S.on(byte) ? L('8 switches:\n255 at most', '8 Schalter:\nhöchstens 255') : '', 84, 672, { size: 46, alpha: a * lamp * (t >= over ? 1 : S.k(byte, 0.4)), color: t >= over ? INK.red : INK.text });
    }
  }
  clock(S, st, ink, c, k) {
    if (k <= 0.01) return; const { L } = S, now = phase(c), r = CL.r, P = (a, q, z = 0) => [CL.x + Math.sin(a) * q, CL.y + Math.cos(a) * q + (1 - k) * 0.5, CL.z + z]; st.box([CL.x, (CL.y - 1.5) / 2 - 0.4, CL.z - 0.06], [0.16, CL.y + 1.0, 0.12], { c: [0.20, 0.21, 0.25], a: k }); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI, w = 2 * (r + 0.09) * Math.tan(Math.PI / 56) * 1.0; st.box(place([CL.x, CL.y + (1 - k) * 0.5, CL.z - 0.06], 0, 0, a * 180 / Math.PI), [w, 2 * (r + 0.09), 0.08], { c: [0.97, 0.97, 0.96], a: k, shade: i % 4 === 0 }); }
    for (let i = 0; i < ALL; i++) { const p = phase(i + 0.5), a = (i + 0.5) / ALL * 6.2832, rest = p % 2 === 0, past = c >= ALL ? 1 : 0, lit = p === now || past, C = past ? COL.red : rest ? COL.blue : COL.red; st.box(place(P(a, r * 0.86), 0, 0, -a * 180 / Math.PI), [r * 0.0635, r * 0.24, 0.05], { c: mix3(C, [0.88, 0.89, 0.91], lit ? 0 : 0.55), own: lit ? 0.35 : 0, a: k }); }
    const h = Math.min(c, ALL) / ALL * 6.2832; st.rod(P(h + Math.PI, 0.10, 0.05), P(h, r * 0.72, 0.05), 0.020, { c: [0.10, 0.11, 0.14], a: k }); st.box(P(0, 0, 0.06), [0.10, 0.10, 0.06], { c: [0.10, 0.11, 0.14], bev: 0.03, a: k });
    PHASE.forEach((s, i) => { const a = (ENDS[i] - s / 2) / ALL * 6.2832, p = st.at(P(a, r * 1.24)); ink.label(String(s), p[0], p[1], { size: 40, align: 'center', base: 'middle', color: i % 2 ? INK.red : INK.blue, alpha: k * (i <= now || S.on('pac3.four') ? 1 : 0.25) }); });
    const a = k * S.k('pac3.home', 0.4), rest = now % 2 === 0 && now < 7; ink.label(now >= 7 ? L('no more rest', 'keine Pause mehr') : rest ? L('Corners', 'Ecken') : L('Hunt', 'Jagd'), 84, 600, { size: now >= 7 ? 60 : 84, big: true, color: rest ? INK.blue : INK.red, alpha: a }); if (now < 7) ink.label(L(`${PHASE[now]} seconds`, `${PHASE[now]} Sekunden`), 84, 664, { size: 46, alpha: a });
  }
}
