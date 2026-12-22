// The open world of today: the island of RESOLUTION, with a court mown into the meadow above the fjord
// and two people on it. Court and match use the coordinates of 1972; one pixel is six centimetres.
import { Island, N, CELL, SIZE } from '../../resolution/js/world/island.js';
import { World } from '../../resolution/js/world/world.js';
import { Terrain } from '../../resolution/js/world/terrain.js';
import { Forest } from '../../resolution/js/world/forest.js';
import { Meshes } from '../../resolution/js/gfx/mesh.js';
import { village, lighthouse, windmill } from '../../resolution/js/world/build.js';
import { m4, v3, lerp, sat, smooth, smoother, backOut } from '../../resolution/js/math.js';
import { people, pose, bar1, at as apply } from './figure.js';
import { STROKES, LAST } from './scenes/tennis.js';
import { bar, BAR, BEAT, B } from './time.js';

export const CENTRE = [-922, 232, 0], M = 0.06, HIGH = 1.16;
export const court = (x, y, h = 0) => [CENTRE[0] - (y - 120) * M, CENTRE[1] + h, CENTRE[2] + (x - 160) * M];

// ---------- light laid into the grass: net and score, the same rectangles as in 1972 ----------
function stones() {
  const list = [], add = (rects, t) => { const p = { pos: [], nor: [], col: [], idx: [] }; for (const [x, y, w, h] of rects) for (let v = 0; v < h; v += 4) for (let u = 0; u < w; u += 4) { const a = Math.min(4, w - u), b = Math.min(4, h - v), g = 0.012, [x1, , z0] = court(x + u, y + v), [x0, , z1] = court(x + u + a, y + v + b), box = [[x0 + g, z0 + g], [x1 - g, z0 + g], [x1 - g, z1 - g], [x0 + g, z1 - g]], top = CENTRE[1] + 0.10, low = CENTRE[1] - 0.15, o = p.pos.length / 3, W = [240, 244, 250, 255]; for (const [q, r] of box) { p.pos.push(q, top, r); p.nor.push(0, 1, 0); p.col.push(...W); } p.idx.push(o, o + 2, o + 1, o, o + 3, o + 2); for (let i = 0; i < 4; i++) { const c = box[i], d = box[(i + 1) % 4], k = p.pos.length / 3, n = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][i]; for (const [e, f] of [[c, low], [d, low], [d, top], [c, top]]) { p.pos.push(e[0], f, e[1]); p.nor.push(...n); p.col.push(W[0], W[1], W[2], 110); } p.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } } list.push({ mesh: p, t, c: rects }); };
  for (let k = 0; k < 10; k++) add([[159, 4 + 12 * (9 - k), 2, 6], [159, 4 + 12 * (10 + k), 2, 6]], bar(68.25) + k * BEAT / 4);
  add([...STROKES(1, 94, 18), ...STROKES(0, 118, 18)], bar(69)); add([...STROKES(1, 186, 18), ...STROKES(0, 210, 18)], bar(69, 2)); return list;
}

// ---------- where the two are ----------
// waypoints: bar, x (towards the sunset), z, where they look (a point) or null for "where I walk"
const WAY = {
  him: [[60, 1.1, -0.85], [67.5, 1.1, -0.85], [69.6, 0, -8.5]],
  her: [[60, -5.4, 5.0], [61.9, -5.4, 5.0], [64.3, 0.75, 0.75], [67.3, 0.75, 0.75], [69.5, 0, 8.5]],
};
const FACE = {                                              // bar, yaw; 0 looks into the sunset, +90° at him, -90° at her
  him: [[60, 0.05], [63.6, 0.05], [64.3, -1.45], [67.3, -1.5], [67.7, 1.35], [69.2, 1.35], [69.8, -1.5708]],
  her: [[60, 0.6], [63.9, 0.75], [64.5, 1.35], [67.1, 1.45], [67.5, -1.4], [69.1, -1.4], [69.7, 1.5708]],
};
const along = (K, b, f = smooth) => { let i = 0; while (i + 2 < K.length && b >= K[i + 1][0]) i++; const a = K[i], c = K[i + 1], k = f(a[0], c[0], b); return a.slice(1).map((v, j) => lerp(v, c[j + 1], k)); };
const soft = (a, z, x) => { const u = sat((x - a) / (z - a)), r = 0.18; return u < r ? u * u / (2 * r) / (1 - r) : u > 1 - r ? 1 - (1 - u) * (1 - u) / (2 * r) / (1 - r) : (u - r / 2) / (1 - r); };
const walked = (K, b) => { let d = 0; for (let i = 0; i + 1 < K.length; i++) { const a = K[i], c = K[i + 1]; if (b <= a[0]) break; d += Math.hypot(c[1] - a[1], c[2] - a[2]) * soft(a[0], c[0], b); } return d; };

export class Players {
  constructor(gl, P, island) { this.gl = gl; this.M = new Meshes(gl, P); this.I = island; }
  init() {
    const M_ = this.M, I = this.I, v = village(I), w = windmill(I), l = lighthouse(I); this.parts = {}; for (const who of ['him', 'her']) this.parts[who] = Object.fromEntries(Object.entries(people(who, 24)).map(([k, p]) => [k, M_.build(p)]));
    this.cube = M_.build(bar1()); this.stones = stones().map((s) => ({ ...s, m: M_.build(s.mesh) })); this.village = M_.build(v.mesh); this.mill = { tower: M_.build(w.tower), sails: M_.build(w.sails), hub: w.hub, yaw: w.yaw }; this.light = M_.build(l.mesh); this.lamps = v.lamps; this.beacon = l.lamp; this.ident = m4.ident();
  }
  ground(x, z) { return this.I.at(x, z); }
  // one of them at time t: before the rally on foot, in the rally behind the bar of light
  body(who, t) {
    const b = t / BAR, him = who === 'him', s = him ? -1 : 1, K = WAY[who], play = smooth(69.6, 70, b);
    const [wx, wz] = along(K, b, soft), h = 0.05, v0 = (walked(K, b + h) - walked(K, b - h)) / (2 * h * BAR), dist = walked(K, b), [yaw] = along(FACE[who], b); let q;
    if (play <= 0) q = { yaw, hips: yaw, step: dist * 4.3 + (him ? 0 : 1), go: 0.62 * sat(v0 / 1.1), x: CENTRE[0] + wx, z: CENTRE[2] + wz };
    else {
      const y = (tt) => LAST.paddle(s, tt, 0.25), p = court(him ? 26 : 294, y(t)), vel = -(y(t + 0.04) - y(t - 0.04)) * M / 0.08, go = sat(Math.abs(vel) / 3.2), dir = Math.sign(vel) * (him ? 1 : -1); q = { yaw, hips: yaw + dir * 1.15 * smooth(0.05, 0.7, go), step: Math.sign(vel) * p[0] * 3.3, go: go * play, x: p[0], z: p[2] + s * 0.46 };
    }
    const n = LAST.index(Math.max(t, LAST.start)); let d = 9; for (let k = n; k <= n + 1; k++) if (k > 0 && LAST.side(k) === s) { const e = t - LAST.time(k); if (Math.abs(e) < Math.abs(d)) d = e; }
    const swing = d < 0 ? -0.45 * smooth(-0.42, -0.10, d) * (1 - smooth(-0.10, 0, d)) + smooth(-0.10, 0.02, d) : 1 - smooth(0.02, 0.40, d);
    const talk = (a, z) => smooth(a, a + 0.12, b) * (1 - smooth(z - 0.12, z, b)); let look = 0, nod = 0; if (him) { look = -0.9 * smooth(63.1, 63.5, b) * (1 - smooth(63.7, 64.2, b)); nod = -0.10 * talk(64.5, 65.6) + 0.07 * Math.sin(b * 9) * talk(66.1, 67.2); } else nod = 0.08 * Math.sin(b * 8) * talk(67.6, 69) - 0.06 * talk(64.4, 65.7);
    const o = { p: [q.x, this.ground(q.x, q.z), q.z], yaw: q.yaw, hips: q.hips, step: q.step, go: q.go, t, look, nod, stoop: him ? 0.10 * (1 - 0.6 * play) : 0.02, crouch: 0.22 * play * (1 - 0.6 * q.go), hands: play > 0 ? 'bar' : 'free', reach: play * (0.10 + 0.55 * swing), give: him ? smooth(65.9, 66.3, b) * (1 - smooth(67.1, 67.6, b)) : 0, hold: him ? 1 - smooth(67.1, 67.6, b) : 0 };
    const P = pose(who, o); if (play > 0) { const G = this.grip(who, t), dx = G[0] - P.grip[0], dz = G[2] - P.grip[2], o2 = { ...o, p: [o.p[0] + dx * play, o.p[1], o.p[2] + dz * play] }; return pose(who, o2); } return P;
  }
  // centre of the bar of light; the ball touches its front exactly on the beat
  grip(who, t) { const s = who === 'him' ? -1 : 1; return court(who === 'him' ? 26 : 294, LAST.paddle(s, t, 0.25), HIGH); }
  // the ball: in his hand, then over the centre of the court, then in play
  ball(t) {
    const b = t / BAR; if (b >= B.rally) { const q = LAST.ball(t), arc = 1 - smooth(75, 77.5, b); return court(q.x, q.y, HIGH + arc * 0.55 * 4 * q.f * (1 - q.f) * (q.n ? 1 : 0.2)); }
    const P = this.body('him', t), hands = P.parts.filter(([n]) => n === 'hand').map(([, m]) => apply(m, [0.05, -0.17, 0])), h = v3.add(v3.mix(hands[0], hands[1], 0.5), [0, 0.12, 0]), k = smoother(66.5, 67.7, b), c = court(160, 120, HIGH + 0.04 * Math.sin(t * 2.2) * (1 - smooth(69.4, 70, b))); return v3.add(v3.mix(h, c, k), [0, 0.9 * 4 * k * (1 - k), 0]);
  }
  bars(t) { return backOut(sat((t - bar(69.6)) / 0.5), 1.4); }
  lit(s, t) { const k = sat((t - s.t) / 0.25); return t < s.t ? 0 : lerp(1, 2.6, Math.exp(-(t - s.t) * 3)) * k; }
  draw(kind, s, p, L) {
    const t = s.t, D = this.M, night = L.glow; let n = 0; const e = { u_M: this.ident, u_rough: 0.85, u_emis: night };
    for (const who of ['him', 'her']) { const A = this.body(who, t).parts, A0 = this.body(who, p.t).parts, G = this.parts[who]; A.forEach(([k, X], i) => { n += D.draw(kind, G[k], { u_M: X, u_pM: A0[i][1], u_rough: 0.75, u_trans: 0.12 }); }); const w = this.bars(t); if (w > 0.01 && kind === 'g') { const X = (tt) => { const g = this.grip(who, tt), k = this.bars(tt); return [0.96 * k, 0, 0, 0, 0, 0.075, 0, 0, 0, 0, 0.22, 0, ...g, 1]; }; n += D.draw(kind, this.cube, { u_M: X(t), u_pM: X(p.t), u_emis: 0.55, u_rough: 0.4 }); } }
    if (kind === 'g') { const C = (tt) => [0.24, 0, 0, 0, 0, 0.24, 0, 0, 0, 0, 0.24, 0, ...this.ball(tt), 1]; n += D.draw(kind, this.cube, { u_M: C(t), u_pM: C(p.t), u_emis: 1.6, u_rough: 0.4 }); for (const q of this.stones) n += D.draw(kind, q.m, { u_M: this.ident, u_emis: 0.30 * this.lit(q, t), u_rough: 0.5 });
      n += D.draw(kind, this.village, { ...e, u_mason: 0.6 }); n += D.draw(kind, this.mill.tower, { ...e, u_mason: 0.6 }); n += D.draw(kind, this.light, { ...e, u_mason: 0.5 }); const y = this.mill.yaw, sp = (tt) => { const a = tt * 0.7, c = Math.cos(a), d = Math.sin(a), cy = Math.cos(y), sy = Math.sin(y); return m4.basis([c * cy, d, c * sy], [-d * cy, c, -d * sy], [-sy, 0, cy], this.mill.hub); }; n += D.draw(kind, this.mill.sails, { ...e, u_M: sp(t), u_pM: sp(p.t), u_trans: 0.3 }); }
    return n;
  }
}

// no tree where they play and where the camera goes
class Wood extends Forest { plant(I) { super.plant(I); for (const t of this.trees) if (Math.abs(t[0] - CENTRE[0]) < 34 && Math.abs(t[2] - CENTRE[2]) < 24) t[3] = 1e-3; } }

export class Valley extends World {
  static make(gl, P, tick) {
    return new Promise((ok, no) => { const w = new Worker(new URL('./island-worker.js', import.meta.url), { type: 'module' }); w.onerror = (e) => no(new Error(e.message || 'island worker')); w.onmessage = ({ data: d }) => { if (d.p !== undefined) return tick(d.p); w.terminate(); if (d.error) return no(new Error(d.error)); try { const W = new Valley(gl, P); W.island = new Island(d.H, d.wear); W.terrain = new Terrain(gl, P, W.island); W.forest = new Wood(gl, P, W.island); W.mow(); W.actors = new Players(gl, P, W.island); ok(W); } catch (e) { no(e); } }; });
  }
  // short grass where they play, and a trodden way to it
  mow() { const w = this.forest.wood; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const a = Math.floor((CENTRE[0] + SIZE / 2) / CELL) + i, b = Math.floor((CENTRE[2] + SIZE / 2) / CELL) + j, x = (a + 0.5) * CELL - SIZE / 2 - CENTRE[0], z = (b + 0.5) * CELL - SIZE / 2 - CENTRE[2]; if (Math.abs(x) < 8.6 && Math.abs(z) < 11) w[a + b * N] = 0.80; } }
  lamps(t, g) {
    const A = this.actors, b = t / BAR, l = [], W = [0.92, 0.96, 1.0], q = A.ball(t); l.push({ p: q, c: v3.mul(W, 1.5 + 1.5 * g), s: 0.55, light: v3.mul(W, 0.9 + 1.6 * g), r: 7 });
    const w = A.bars(t); if (w > 0.01) for (const who of ['him', 'her']) l.push({ p: v3.add(A.grip(who, t), [0, 0.1, who === 'him' ? 0.3 : -0.3]), c: [0, 0, 0], s: 0.1, light: v3.mul(W, (0.5 + 1.0 * g) * sat(w)), r: 5 });
    for (const [x, y, k] of [[160, 40, 2], [160, 120, 0], [160, 200, 2], [115, 34, 10], [207, 34, 11]]) { const f = Math.min(1.6, A.lit(A.stones[k], t)); if (f > 0) l.push({ p: court(x, y, 0.8), c: [0, 0, 0], s: 0.1, light: v3.mul(W, (0.16 + 0.55 * g) * f), r: 5 }); }
    if (g > 0) { const f = Math.pow(0.5 + 0.5 * Math.cos(t * 1.7), 24); l.push({ p: A.beacon, c: v3.mul([1, 0.92, 0.74], (0.8 + 9 * f) * g), s: 2.6 + 4 * f, light: [0, 0, 0], r: 1 }); for (const q2 of A.lamps) l.push({ p: q2.p, c: v3.mul(q2.c, 2.6 * g), s: 0.75 * q2.s, light: [0, 0, 0], r: 1 }); } return l;
  }
}
