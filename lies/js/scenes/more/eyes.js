// 1996, once more: whose eyes are these? A cameraman on a cloud, a mirror, and doors that are paintings.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, place, mix3, back } from '../../kit.js';
import { Shape } from '../../gfx/little.js';
import { m4, v3 } from '../../../../resolution/js/math.js';
import { HALT, ground, mul } from '../meadow.js';
import { painting, COUNT } from '../worlds.js';

const K = 0.062, TABLE = [0, -1.30, 0.55], HILLTOP = 21.7, WALL = -0.6, DOWN = -1.2, G = 0.36, scale = (k, z = k) => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const HOLD = [0, 0.62, 1.30];                                         // where his camera hangs, seen from the cloud
const MAIN = { x: 4.3, y: -0.25, w: 1.5, h: 1.125 }, MIRROR = { x: 0.2, y: -0.22, w: 1.6, h: 1.7 }, FRAMES = [[2.72, 0], [5.88, 1]], gold = [0.86, 0.62, 0.22], XY = (i) => { const k = i < 7 ? i : i + 1; return [(k % 5 - 2) * 3.75, (1 - Math.floor(k / 5)) * 2.95]; };

// a man in overalls who sits on a cloud and holds a camera on a rod; looks towards +z
function crew(st) {
  const M = (f) => { const s = new Shape(); f(s); return st.makeMesh(s.v); }, WHITE = (u) => mix3([0.80, 0.86, 0.95], [1, 1, 1], clamp(u[1] * 0.7 + 0.6)), GREEN = [0.16, 0.58, 0.36], JEANS = [0.22, 0.30, 0.52], SKIN = [0.94, 0.72, 0.54], INKY = [0.10, 0.11, 0.14];
  return {
    cloud: M((s) => { for (const [x, y, z, r] of [[0, 0, 0, 0.42], [0.38, -0.03, 0.04, 0.32], [-0.38, -0.03, 0.02, 0.33], [0.66, -0.08, 0, 0.21], [-0.66, -0.08, -0.02, 0.22], [0.16, -0.06, 0.30, 0.28], [-0.20, -0.06, 0.30, 0.27], [0.12, -0.04, -0.30, 0.28], [-0.22, -0.05, -0.27, 0.27]]) s.blob([x, y, z], [r, r * 0.72, r * 0.9], WHITE, 14, 9); }),
    man: M((s) => { s.blob([0, 0.46, 0], [0.20, 0.25, 0.17], GREEN, 10, 7).blob([0, 0.34, 0.01], [0.21, 0.18, 0.18], JEANS, 10, 6); for (const q of [-1, 1]) { s.blob([q * 0.12, 0.27, 0.22], [0.085, 0.085, 0.20], JEANS, 8, 6).blob([q * 0.12, 0.15, 0.40], [0.075, 0.15, 0.08], JEANS, 8, 6).blob([q * 0.12, 0.02, 0.44], [0.085, 0.06, 0.13], [0.62, 0.34, 0.16], 8, 5); s.blob([q * 0.20, 0.55, 0.12], [0.07, 0.075, 0.17], GREEN, 8, 6).blob([q * 0.13, 0.57, 0.30], [0.065, 0.065, 0.12], SKIN, 8, 6); s.blob([q * 0.215, 0.86, 0], [0.05, 0.085, 0.085], INKY, 8, 6); } s.blob([0, 0.86, 0], [0.205, 0.20, 0.20], SKIN, 12, 9).blob([0, 0.93, -0.02], [0.215, 0.155, 0.21], [0.90, 0.30, 0.20], 12, 7).blob([0, 0.94, -0.22], [0.13, 0.025, 0.11], [0.74, 0.20, 0.14], 8, 5).blob([0, 0.83, 0.205], [0.045, 0.045, 0.05], [0.90, 0.60, 0.44], 8, 6).blob([0, 0.76, 0.185], [0.085, 0.030, 0.03], [0.36, 0.22, 0.14], 8, 5); for (const q of [-1, 1]) s.blob([q * 0.075, 0.885, 0.185], [0.024, 0.036, 0.02], INKY, 6, 5); }),
    cam: M((s) => { const u = () => [[0, 0], [0, 0], [0, 0], [0, 0]]; s.box([0, 0, 0], [0.24, 0.22, 0.34], [0.15, 0.16, 0.20], u).box([0, 0, 0.21], [0.15, 0.15, 0.12], [0.88, 0.22, 0.16], u); s.blob([0, 0.16, -0.08], [0.03, 0.10, 0.10], [0.24, 0.25, 0.30], 12, 7).blob([0, 0.16, 0.10], [0.03, 0.09, 0.09], [0.24, 0.25, 0.30], 12, 7); }),
  };
}

export class Eyes {
  constructor(st, P, game) { this.st = st; this.g = game; this.c = crew(st); this.canvas = st.makeMesh([], true); }
  // the man, his cloud and the camera: E is the place of the lens, everything else follows from it
  crew(B, E, yaw, pitch, s, k, t, mirror) {
    const st = this.st, bob = 0.05 * Math.sin(t * 2.1), O = mul(B, mul(place(E, yaw), scale(s))), D = mul(O, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -HOLD[0], -HOLD[1] + bob, -HOLD[2], 1]), p = (x, y, z) => m4.point(D, [x, y, z]); st.mesh(this.c.cam, mul(O, place([0, 0, 0], 0, pitch)), {}); if (k <= 0) return; const kk = mul(D, scale(k)); st.mesh(this.c.cloud, kk, {}); st.mesh(this.c.man, kk, {}); const r = v3.len([B[0], B[1], B[2]]) * s, a = p(0, 0.50, 0.18), b = p(0, 0.50 + 0.72 * k, 0.18 + 1.12 * k), n = 5; for (let i = 0; i < n; i++) { const q = (u) => { const m = v3.mix(a, b, u); m[1] += Math.sin(u * Math.PI) * 0.09 * r; return m; }; st.rod(q(i / n), q((i + 1) / n), (0.034 - 0.004 * i) * r, { c: [0.52, 0.34, 0.18], own: 0.15 }); } st.rod(b, m4.point(O, [0, 0.24, 0]), 0.012 * r, { c: COL.dark, own: 0.2 });
  }
  // the clock of the game: it goes on, waits on the hill, and goes on again
  n(S) { const a = HALT + 0.8, t0 = S.t0, t1 = S.M('sm643.above') - 0.3, x = clamp((S.t - t0) / (t1 - t0)), q = clamp((x - 0.85) / 0.15), y = Math.min(x, 0.85) / 0.925 + 0.15 / 0.925 * (q - q * q / 2); return lerp(a, HILLTOP, y) + Math.max(0, S.t - S.M('sm643.man') + 0.2); }
  still(S) { return smooth((S.t - S.M('sm643.above') + 0.8) / 0.6) * (1 - smooth((S.t - S.M('sm643.man') + 0.2) / 0.4)); }
  // where the camera of the game is; while it is explained, somebody tries out other places
  eye(S) {
    const { t } = S, n = this.n(S), f = this.g.eye(n), h = this.g.hero(n), p = h.p, T = (c, o = 0) => S.M(`sm643.${c}`) + o, at = [p[0], p[1] + 1.3, p[2]], fw = [Math.sin(h.yaw), Math.cos(h.yaw)], u = v3.norm([-11 - p[0], 0, -11 - p[2]]);
    const keys = [[T('above', -0.7), 1.3, [p[0] - fw[0] * 1.2, p[1] + 17, p[2] - fw[1] * 1.2], at], [T('front', -0.5), 1.3, [p[0] + fw[0] * 4.6, p[1] + 1.9, p[2] + fw[1] * 4.6], at], [T('hill', -0.4), 1.7, [-11 + u[0] * 5.4, 4.6, -11 + u[2] * 5.4], at], [T('man', -0.6), 1.7, f.eye, f.at]];
    let e = f.eye, a = f.at; for (const [t0, d, E, A] of keys) { if (t <= t0) break; const k = easeInOut(clamp((t - t0) / d)); e = v3.mix(e, E, k); a = v3.mix(a, A, k); if (k > 0 && k < 1) e = [e[0], Math.max(e[1], ground(e[0], e[2]) + 1.6), e[2]]; } return { eye: e, at: a, fov: 50 };
  }
  pic(S) { return this.g.shot(this.n(S), this.eye(S), 'meadow', this.still(S)); }
  // a canvas on which waves run outwards from the place where somebody has jumped in
  wave(tex, x, y, z, w, h, k, age) {
    const V = this.v ||= new Float32Array(28 * 21 * 6 * 12), P = (i, j) => { const u = i / 28, v = j / 21, dx = (u - 0.5) * w, dy = (0.5 - v) * h, r = Math.hypot(dx, dy + 0.12), f = 15, e = k * Math.exp(-r * 1.1) * Math.sin(r * f - age * 9) * smooth((age * 1.1 - r) * 5 + 1), s = k * Math.exp(-r * 1.1) * Math.cos(r * f - age * 9) * f * 0.13 * smooth((age * 1.1 - r) * 5 + 1), l = r || 1; return [x + dx, y + dy, z + 0.045 * e, ...v3.norm([-dx / l * s, -dy / l * s, 1]), u, v]; }; let o = 0; for (let j = 0; j < 21; j++) for (let i = 0; i < 28; i++) { const q = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)]; for (const n of [0, 1, 2, 0, 2, 3]) { V.set(q[n], o); V.set([1, 1, 1, 1], o + 8); o += 12; } } this.st.fill(this.canvas, V); this.st.mesh(this.canvas, place([0, 0, 0]), { tex, own: 0.55 });
  }
  frame(x, y, z, w, h, a = 1, own = 0.05) { const st = this.st, b = 0.055 * w ** 0.5; for (const [dx, dy, u, v] of [[0, h / 2 + b / 2, w + 2 * b, b], [0, -h / 2 - b / 2, w + 2 * b, b], [-w / 2 - b / 2, 0, b, h], [w / 2 + b / 2, 0, b, h]]) st.box([x + dx, y + dy, z + 0.02], [u, v, 0.08], { c: gold, bev: 0.02, a, own }); }

  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(`sm643.${n}`) + o, lie = T('lie'), above = T('above'), front = T('front'), hill = T('hill'), man = T('man'), mir = T('mirror'), door = T('door'), inn = T('in'), next = T('next'), city = T('city'), dive = inn + 2.75, n = this.n(S), e = this.eye(S), h = this.g.hero(n), lamp = S.lamp();
    const dio = S.k(lie, 1.1, 0) * (1 - S.k(mir, 0.7, -0.7)), room = S.k(mir, 1.0, -0.6), D = mul(place([TABLE[0], TABLE[1] - (1 - dio) * 0.6, TABLE[2]]), scale(K * Math.max(dio, 1e-4))), w = (p) => m4.point(D, p), hp = w([h.p[0], h.p[1] + 1.2, h.p[2]]), ce = w(e.eye), near = [lerp(hp[0], ce[0], 0.62), Math.max(ce[1], hp[1]) - 0.05, lerp(hp[2], ce[2], 0.62)], side = (Math.atan2(ce[0] - hp[0], ce[2] - hp[2])) * 57.29578, wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180, s0 = (() => { const c = this.g.hero(HILLTOP + 3), q = this.g.eye(HILLTOP + 3).eye, y = Math.atan2(q[0] - c.p[0], q[2] - c.p[2]) * 57.29578; return [wrap(y + 80), wrap(y - 80)].sort((a, b) => Math.abs(a) - Math.abs(b))[0]; })();
    const back_ = t < dive ? HOME : { ...HOME, at: [0, 0, 0], dist: 17, shift: 0 };
    let cam = cams(t, HOME, [{ t: lie, move: 1.6, at: [0, -0.28, 0.1], dist: 7.4, yaw: 0, pitch: 20 }, { t: above - 0.5, move: 1.6, at: [0.12, -0.36, 0.1], yaw: -10, pitch: 17, dist: 6.8 }, { t: front - 0.4, move: 5, yaw: 10 }, { t: man - 0.3, move: 1.6, at: near, dist: 1.22, yaw: s0, pitch: 12, shift: 0.10 }, { t: mir - 0.9, move: 1.5, at: [0.05, -0.28, 0.2], yaw: 38, pitch: 4, dist: 5.4, shift: 0.09 }, { t: mir + 0.8, move: 3.4, yaw: 30, dist: 4.5, at: [0.0, -0.28, 0.1] }, { t: door - 0.3, move: 2.6, at: [3.95, -0.30, 0.1], yaw: -14, pitch: 5, dist: 5.6 }, { t: inn + 0.75, move: 1.7, at: [MAIN.x, MAIN.y, WALL + 0.03], yaw: 0, pitch: 0, dist: HOME.dist * MAIN.w / 3.2, shift: HOME.shift }]);
    if (t >= dive) cam = cams(t, HOME, [{ t: next - 0.4, move: 1.7, ...back_ }, { t: city + 0.5, move: 1.9, ...HOME }]); st.begin(S.cam(cam), { lamp, floor: room > 0 && t < dive ? DOWN - 0.03 : -1.5, focus: [room > 0 ? cam.at[0] : 0, -0.6, 0.4], reach: 4.4 }); st.glow = { p: [0, 0, 0.1], s: [3.2, 2.4], c: [0.12, 0.20, 0.20] };
    if (t >= dive) { this.others(S, st, next, city); st.card(this.pic(S), [0, 0, 0], 3.2, 2.4, { scan: 1 }); return; }
    // ---------- the picture: full, then small behind the model ----------
    const live = S.k(lie, 1.1, 0), pa = 1 - S.k(mir, 0.5, -0.8); if (pa > 0) { const sc = 2.4 * lerp(1, 0.62, live), y = lerp(0, 0.58, live), z = lerp(0, -1.75, live); st.card(this.pic(S), [0, y, z], sc * 4 / 3, sc, { scan: 1 - live, a: pa }); if (live > 0) st.box([0, y, z - 0.05], [sc * 4 / 3 + 0.1, sc + 0.1, 0.05], { c: [0.16, 0.17, 0.21], a: live * pa, bev: 0.02 }); }
    // ---------- the meadow on the table, the camera above it, later the man who holds it ----------
    if (dio > 0) {
      this.g.model(D, n, h, e.eye, dio, this.still(S)); const d = v3.norm(v3.sub(e.at, e.eye)), yaw = Math.atan2(d[0], d[2]) * 57.29578, pitch = -Math.asin(d[1]) * 57.29578, who = back(clamp((t - man + 0.1) / 0.6)), O = place(ce, yaw, pitch), c = (x, y, z) => m4.point(O, [x, y, z]), sight = S.win(lie + 0.6, man + 0.6, 0.5, 0.6);
      this.crew(D, e.eye, yaw, pitch, 1.75, who, t); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) st.rod(c(0, 0, 0.04), c(u * 0.40, v * 0.30, 0.95), 0.006, { c: COL.red, own: 0.7, a: sight * 0.7 });
      const q = S.win(lie + 1.0, above - 0.1, 0.4, 0.3); if (q > 0) { const p = st.at([ce[0], ce[1] + 0.2, ce[2]]); ink.label('?', p[0], p[1] - 8, { size: 130, big: true, align: 'center', color: INK.red, alpha: q }); }
    }
    // ---------- a hall in the castle ----------
    if (room > 0) this.hall(S, st, ink, { room, mir, door, inn, n });
    const say = (s, a, k = INK.text, z = 50, plate = false) => ink.label(s, 84, 560, { size: z, alpha: a, color: k, big: z > 60, plate }); say(L('somebody has to\nhold the camera', 'jemand muss die\nKamera halten'), S.win(lie + 3.2, above, 0.4, 0.3)); say(L('from above:\nno hill', 'von oben:\nkein Hügel'), S.win(above, front, 0.4, 0.3), INK.red); say(L('from the front:\nwhere to?', 'von vorn:\nwohin?'), S.win(front, hill, 0.4, 0.3), INK.red); say(L('tower in\nthe way', 'Turm im\nWeg'), S.win(hill, man - 0.2, 0.4, 0.3), INK.red); say(L('the\ncamera-\nman', 'der\nKamera-\nmann'), S.win(man + 0.5, mir - 0.4, 0.4, 0.3), INK.blue, 90, true); say(L('he is in\nthe mirror', 'er ist im\nSpiegel'), S.win(mir + 1.4, door - 0.2, 0.4, 0.3)); say(L('a painting\nis a door', 'das Gemälde\nist die Tür'), S.win(door + 0.6, inn + 0.7, 0.4, 0.3), INK.blue, 50, true);
  }
  others(S, st, next, city) { const a = S.k(next, 1.0, -0.3), go = S.k(city, 1.3, 0.3); if (a <= 0 || go >= 1) return; for (let i = 0; i < COUNT; i++) { const [x, y] = XY(i), k = smooth(a * 1.8 - (Math.abs(x) + Math.abs(y)) * 0.07), q = lerp(1, 0.05, go); if (k <= 0) continue; const p = [x * lerp(1, 0.0, go), y * lerp(1, 0.0, go), -0.1 - 0.02 * i - go]; st.card(painting(st, i), p, 3.2 * q, 2.4 * q, { c: [k, k, k], own: 0.85, mirror: 0 }); this.frame(p[0], p[1], p[2], 3.2 * q, 2.4 * q, k, 0.45); } this.frame(0, 0, 0, 3.2, 2.4, a * (1 - go), 0.45); }
  hall(S, st, ink, { room, mir, door, inn, n }) {
    const { t } = S, a = room, W0 = -2.6, W1 = 7.4, top = 1.55, wall = { c: [0.90, 0.84, 0.72], own: 0.12 * st.lamp, a, shade: false }, M = MIRROR, y0 = M.y - M.h / 2, y1 = M.y + M.h / 2, x0 = M.x - M.w / 2, x1 = M.x + M.w / 2, slab = (xa, ya, xb, yb, o = wall) => st.box([(xa + xb) / 2, (ya + yb) / 2, WALL - 0.05], [xb - xa, yb - ya, 0.1], o);
    // the wall leaves the mirror open; behind it stands the same hall the other way round
    slab(W0, DOWN, x0, top); slab(x1, DOWN, W1, top); slab(x0, y1, x1, top); slab(x0, DOWN, x1, y0); const flip = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 2 * WALL, 1];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) { const x = W0 + 0.5 + i, z = WALL + 0.5 + j, o = { c: (i + j) % 2 ? [0.72, 0.20, 0.17] : [0.92, 0.86, 0.74], a }; st.box([x, DOWN - 0.02, z], [1, 0.04, 1], o); if (Math.abs(x - M.x) < 1.8) st.box([x, DOWN - 0.02, 2 * WALL - z], [1, 0.04, 1], { ...o, own: 0.15, shade: false }); }
    st.box([M.x, 0.4, 2 * WALL - 3.6], [14, 6, 0.05], { c: [0.60, 0.68, 0.80], own: 0.45, a, shade: false }); st.box([M.x, M.y, WALL + 0.01], [M.w, M.h, 0.004], { c: [0.70, 0.84, 1.0], a: 0.12 * a, own: 0.6, shade: false }); this.frame(M.x, M.y, WALL, M.w, M.h, a);
    // the girl looks into the mirror, walks to a painting and jumps
    const run = clamp((t - door - 0.4) / (inn - door - 0.5)), jump = clamp((t - inn + 0.1) / 0.95), X = lerp(M.x, MAIN.x, run), walk = run > 0 && run < 1, z0 = 0.55 + 0.5 * Math.sin(Math.PI * run) + 0.55 * run, z = lerp(z0, WALL - 0.55, jump), y = jump > 0 ? 0.62 * Math.sin(Math.min(jump * 1.25, 1.1) * Math.PI / 2) : 0, yaw = run <= 0 || run >= 1 ? Math.PI : Math.PI - (Math.PI / 2 + 0.25) * smooth(run * 6) * smooth((1 - run) * 6), look = 0.10 * Math.sin(t * 1.4) * (run > 0 ? 0 : 1);
    const hero = { p: [0, 0, 0], yaw: yaw + look, ph: t * 11, air: jump > 0 ? 1 : 0 }, B = mul(place([X, DOWN + y, z]), scale(G)), parts = jump >= 1 ? [] : this.g.limbs(hero, walk || jump > 0 ? 0 : 1); for (const [m, Q] of parts) { st.mesh(m, mul(B, Q), {}); if (run <= 0.4) st.mesh(m, mul(flip, mul(B, Q)), { own: 0.12, shade: false }); }
    // the man follows her everywhere
    const late = clamp((t - door - 0.7) / (inn - door - 0.3)), cx = lerp(M.x - 0.12, MAIN.x + 0.75, easeInOut(late)), E = [cx, -0.02, 1.35], dx = X - cx, dz = z - E[2], cy = Math.atan2(dx, dz) * 57.29578, I = place([0, 0, 0]); this.crew(I, E, cy, 12, 0.40, 1, t); if (run <= 0.4) this.crew(flip, E, cy, 12, 0.40, 1, t, true);
    // the paintings
    for (const [x, i] of FRAMES) { st.box([x, -0.18, WALL + 0.012], [0.9, 0.675, 0.02], { tex: painting(st, i), face: 1, own: 0.45, a }); this.frame(x, -0.18, WALL + 0.01, 0.9, 0.675, a); }
    this.frame(MAIN.x, MAIN.y, WALL + 0.01, MAIN.w, MAIN.h, a); const age = t - inn - 0.42, tex = t > inn + 1.6 ? this.pic(S) : this.g.shot(n, this.g.eye(n), 'meadow', null); if (age > 0 && age < 2.0) this.wave(tex, MAIN.x, MAIN.y, WALL + 0.055, MAIN.w, MAIN.h, smooth(age / 0.15) * (1 - smooth((age - 0.7) / 1.2)), age); else st.box([MAIN.x, MAIN.y, WALL + 0.012], [MAIN.w, MAIN.h, 0.02], { tex, face: 1, own: lerp(0.45, 1, S.k(inn, 0.8, 1.6)), a });
  }
}
