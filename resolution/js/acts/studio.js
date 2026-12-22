// The first eight years, on a black mirror floor: one cube, a rally, a swarm, a maze.
import { T, BEAT, BAR, bar, ORIGIN, PX } from '../time.js';
import { clamp, lerp, sat, smooth, smoother, easeOut, easeIn, backOut, rng, hash, quat, v3 } from '../math.js';
import { Dyn, Morph } from '../gfx/cubes.js';
import { digits, dots, SWARM, TURRET } from './glyphs.js';
import { plan, walls, cellPos, PITCH } from './maze.js';

const WHITE = [1, 1, 1], G = 62;                       // gravity in cubes per second squared
const PADX = 27, WALL = 17;

// ---------- 1972: the rally, planned hit by hit -------------------------------------------------
const HITS = (() => {                                  // [time, x, z]
  const zs = [9, -11, 13, -4, 8, -14, 2, 12, -9, 5, -12, 10, -6, 14, -3, -10, 7, 0], out = [[T.rally, 0, 0]]; let t = T.rally + BEAT, x = 1, i = 0;
  while (t < T.smash - BEAT * 1.5) { out.push([t, x * (PADX - 1), zs[i % zs.length]]); t += i < 6 ? BEAT * 2 : i < 7 ? BEAT * 2 : BEAT * (i % 4 === 3 ? 1 : i % 2 ? 1 : 2); x = -x; i++; }
  return out;
})();
export const PADDLE_HITS = HITS.slice(1).map((h) => h[0]);
export const WALL_HITS = [];
const LEGS = HITS.slice(0, -1).map((a, i) => {         // every other flight touches the side wall
  const b = HITS[i + 1]; if (i % 2 === 0 || i < 2) return [a, b]; const s = b[2] + a[2] > 0 ? 1 : -1, d0 = WALL - s * a[2], d1 = WALL - s * b[2], f = d0 / (d0 + d1);
  const m = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), s * WALL]; WALL_HITS.push(m[0]); return [a, m, b];
});
const LAST = HITS[HITS.length - 1];
export function ball(t) {
  if (t < T.rally) return [0, 0.5, 0];
  if (t >= LAST[0]) {                                  // the smash: off the floor, up into the third axis
    const k = sat((t - LAST[0]) / (T.smash - LAST[0])), e = easeOut(k, 2.2); return [lerp(LAST[1], 0, e), 0.5 + 43.5 * e, lerp(LAST[2], 0, e)];
  }
  for (const L of LEGS) for (let i = 0; i + 1 < L.length; i++) if (t <= L[i + 1][0]) { const a = L[i], b = L[i + 1], k = (t - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], k), 0.5, lerp(a[2], b[2], k)]; }
  return [LAST[1], 0.5, LAST[2]];
}
// the camera follows a calmer ball
export function ballSoft(t, w = 0.75) { let s = [0, 0, 0], n = 0; for (let i = -8; i <= 8; i++) { const k = Math.exp(-i * i / 22); s = v3.mad(s, ball(Math.max(0, t + i / 8 * w)), k); n += k; } return v3.mul(s, 1 / n); }
function paddle(side, t) {
  const h = HITS.filter((q) => Math.sign(q[1]) === side && q[0] > 0 && q !== HITS[0]); if (t <= h[0][0]) return lerp(0, h[0][2], smooth(h[0][0] - 0.9, h[0][0] - 0.05, t));
  for (let i = 0; i + 1 < h.length; i++) if (t < h[i + 1][0]) return lerp(h[i][2], h[i + 1][2], smooth(h[i][0] + 0.18, h[i + 1][0] - 0.04, t)); return h[h.length - 1][2];
}

// ---------- 1978: twelve doublings, then a swarm ------------------------------------------------
export const DOUBLE = Array.from({ length: 12 }, (_, n) => (n < 8 ? T.smash + n * BEAT : T.smash + 8 * BEAT + (n - 8) * BEAT / 2));
const COUNT = 4096, CORE = [0, 44, 0];
const bits = (i) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 4; k++) { x |= ((i >> (k * 3)) & 1) << (3 - k); y |= ((i >> (k * 3 + 1)) & 1) << (3 - k); z |= ((i >> (k * 3 + 2)) & 1) << (3 - k); } return [x, y, z]; };
const lattice = (i, n, S, B) => { const o = [0, 0, 0]; for (let a = 0; a < 3; a++) { const m = Math.floor((n + 2 - a) / 3), v = B[a] >> (4 - m); o[a] = (v - (Math.pow(2, m) - 1) / 2) * S; } return o; };

const ROWSN = 4, COLSN = 8;
export const heat = (u) => { const a = [1.0, 0.16, 0.42], b = [1.0, 0.42, 0.12], c = [1.0, 0.78, 0.25]; return u < 0.5 ? v3.mix(a, b, u * 2) : v3.mix(b, c, u * 2 - 1); };
const march = (t) => { const k = Math.max(0, (t - T.swarm) / BEAT), s = Math.floor(k), f = smooth(0, 0.3, k - s), pos = (n) => { const p = ((n % 12) + 12) % 12; return (p < 3 ? p : p < 9 ? 6 - p : p - 12) * 2.6; }; return [lerp(pos(s), pos(s + 1), f), s + (f > 0.5 ? 1 : 0), Math.sin(Math.PI * f) * (f > 0 && f < 1 ? 1 : 0)]; };

export class Studio {
  constructor(gl) {
    this.gl = gl; this.small = new Dyn(gl, 1200); this.mass = new Dyn(gl, 9000); const R = rng(42);
    // who becomes what: aliens first, the rest are the stars behind them
    this.aliens = []; const slots = [];
    for (let r = 0; r < ROWSN; r++) for (let c = 0; c < COLSN; c++) {
      const sp = dots(SWARM[(r + 1) % 3]), al = { r, c, i: this.aliens.length, p: [(c - 3.5) * 16, 24 + r * 11.5, -r * 9], cubes: [], col: heat(r / (ROWSN - 1)) };
      for (const [x, y] of sp) for (let z = 0; z < 2; z++) { al.cubes.push(slots.length); slots.push({ al, o: [x - 5, 3.5 - y, z - 0.5], leg: y >= 6 ? (x < 5 ? -1 : x > 5 ? 1 : 0) : 0 }); } this.aliens.push(al);
    }
    for (const [x, y] of digits('1978')) for (let z = 0; z < 2; z++) slots.push({ sign: true, p: [(x - 7) * 2, 82 - y * 2, -34 - z * 2], s: 1.9 });
    while (slots.length < COUNT) { const a = R() * 6.283, e = R() * 1.1 + 0.05, d = 190 + R() * 160; slots.push({ star: true, p: [Math.cos(a) * d, Math.sin(e) * d * 0.7 + 6, Math.sin(a) * d], s: 0.5 + R() * 0.7, c: v3.mix([1, 0.8, 0.6], [0.6, 0.8, 1], R()) }); }
    slots.length = COUNT; const order = Array.from({ length: COUNT }, (_, i) => i).sort((a, b) => hash(a, 5) - hash(b, 5)); this.slots = slots;
    this.cube = Array.from({ length: COUNT }, (_, i) => ({ B: bits(i), s: slots[order[i]], h: hash(i, 9), q: [hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5], w: 3 + hash(i, 4) * 9, v: [hash(i, 6) - 0.5, hash(i, 7), hash(i, 8) - 0.5] }));
    // the shots: one per beat, then a chain reaction
    const seq = [27, 4, 13, 22, 9, 30, 1, 18, 11, 20, 6, 25, 15, 3]; this.shots = seq.map((a, i) => ({ a: this.aliens[a], t0: T.fire + i * BEAT, t1: T.fire + i * BEAT + BEAT * 0.75 }));
    this.shots.forEach((s) => { s.a.dead = s.t1; }); const rest = this.aliens.filter((a) => !a.dead).sort((a, b) => hash(a.i, 3) - hash(b.i, 3)); rest.forEach((a, i) => { a.dead = T.chain + (i / rest.length) * BAR * 0.9; });
    this.shots = this.shots.filter((s) => s.t0 < T.chain); this.buildMaze();
  }

  alienPos(al, t) { const m = march(t); return [al.p[0] + m[0], al.p[1] + m[2] * 1.2 + smooth(0, 1, 0) * 0, al.p[2]]; }
  // one cube of the 4096 at time t: position, size, colour, emission, rotation; null while it is still inside another cube
  mote(i, t, out) {
    const c = this.cube[i], s = c.s; let n = 0; while (n < 12 && t >= DOUBLE[n]) n++;
    const q = this.ang || (this.ang = quat.axis(0, 1, 0, 0)), yaw = (t - T.smash) * 0.55, tilt = 0.5 * smooth(T.smash, T.smash + 2, t), tw = smoother(T.swarm - 0.1, T.swarm + BAR * 0.8, t - c.h * 0.6);
    let p, size, col, em;
    if (tw < 1) {
      const f = n > 0 ? backOut(sat((t - DOUBLE[n - 1]) / (n > 8 ? 0.24 : 0.42)), 2.2) : 1, S = 3.4 - 0.12 * n; for (let a = 0; a < 3; a++) { const m = Math.floor((n + 2 - a) / 3); if (c.B[a] & ((1 << (4 - m)) - 1)) return null; }
      const a = lattice(i, Math.max(n - 1, 0), S + 0.12, c.B), b = lattice(i, n, S, c.B); let l = v3.mix(a, b, f); size = 1.75 - 0.045 * n; const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt); l = [l[0] * cy + l[2] * sy, l[1], -l[0] * sy + l[2] * cy]; l = [l[0], l[1] * ct - l[2] * st, l[1] * st + l[2] * ct];
      p = v3.add(CORE, l); if (t < T.smash) p = ball(t); const w = smooth(5, 9, n + (n > 0 ? f : 0) - 1), hc = heat(sat(0.5 + l[1] / 50)); col = v3.mix(WHITE, hc, w); em = lerp(9, 1.7, sat(n / 9)); if (n > 0) em *= 1 + 1.6 * Math.exp(-(t - DOUBLE[n - 1]) * 9); out.lat = true;
    }
    let rot = null;
    if (tw > 0) {
      let tp, ts = 1, tc = s.c, te = 1.2;
      if (s.al) {
        const al = s.al, dt = t - al.dead; tc = al.col; te = 1.7;
        if (dt < 0) { const m = march(t), ap = this.alienPos(al, t); tp = [ap[0] + s.o[0] + s.leg * (m[1] % 2 ? 1 : 0), ap[1] + s.o[1], ap[2] + s.o[2]]; }
        else { const d = this.fall(c, s, al, dt); tp = d.p; te = d.e; rot = d.q; }
      } else { tp = s.p; ts = s.s; if (s.sign) { tc = [1, 0.95, 0.9]; te = 2.2; } }
      if (tw < 1) { const h = Math.sin(Math.PI * tw), sw = c.h * 6.28 + tw * 5; p = v3.mix(p, tp, tw); p = [p[0] + Math.cos(sw) * h * 14 * c.v[1], p[1] + h * 6 * (c.h - 0.2), p[2] + Math.sin(sw) * h * 14 * c.v[1]]; size = lerp(size, ts, tw); col = v3.mix(col, tc, tw); em = lerp(em, te, tw); } else { p = tp; size = ts; col = tc; em = te; }
    }
    out.p = p; out.s = size; out.c = col; out.e = em; out.q = rot; return out;
  }
  // an alien bursts: every cube flies, bounces twice and comes to rest
  fall(c, s, al, dt) {
    const hitAt = this.alienPos(al, al.dead), p0 = v3.add(hitAt, s.o), v = [s.o[0] * 3.2 + c.v[0] * 22, 14 + c.v[1] * 26 + s.o[1] * 2.5, -8 + c.v[2] * 30]; let y = p0[1], vy = v[1], t = 0, hx = 1, x = p0[0], z = p0[2], left = dt;
    for (let b = 0; b < 3; b++) { const tf = (vy + Math.sqrt(vy * vy + 2 * G * (y - 0.5))) / G; if (left < tf) { x += v[0] * hx * left; z += v[2] * hx * left; y += vy * left - 0.5 * G * left * left; left = -1; break; } x += v[0] * hx * tf; z += v[2] * hx * tf; y = 0.5; vy = (G * tf - vy) * 0.36; hx *= 0.5; left -= tf; t += tf; }
    if (left >= 0) y = 0.5; const k = sat(dt / (t || 9)), air = left < 0; return { p: [x, Math.max(y, 0.5), z], e: 2.3 * Math.exp(-dt * 0.9) + 0.35, q: air || t === 0 ? quat.axis(c.q[0], c.q[1], c.q[2], c.w * dt * (hx)) : quat.axis(0, 1, 0, c.h * 6.28), k };
  }

  // ---------- 1980 ------------------------------------------------------------------------------
  buildMaze() {
    this.step = BEAT / 2; const steps = Math.ceil((T.lift + BAR * 1.0 - T.maze) / this.step) + 2, pl = this.pl = plan(steps), list = [], o = {}, rest = [];
    for (let i = 0; i < COUNT; i++) { const m = this.mote(i, T.maze, {}); rest.push(m); }
    const near = rest.filter((m) => m.p[1] < 2).sort((a, b) => hash(Math.round(a.p[0] * 10), 1) - hash(Math.round(b.p[0] * 10), 1)), src = near.length ? near : rest; let k = 0; const neon = (x, z) => { const u = sat((x / 136 + z / 104) * 0.5 + 0.5), a = [0.05, 0.62, 1], b = [0.42, 0.22, 1], c = [1, 0.12, 0.62]; return u < 0.5 ? v3.mix(a, b, u * 2) : v3.mix(b, c, u * 2 - 1); };
    const put = (x, y, z, col, e, s = 1) => { const a = src[k++ % src.length], r = Math.hypot(x, z) / 90; list.push({ a: [...a.p, 1], b: [x, y, z, s], ca: [...a.c, a.e], cb: [...col, e], d: sat(r * 0.75 + hash(k, 3) * 0.25), spin: 0.4 + hash(k, 1) * 0.6, arc: hash(k, 2) }); };
    const H = 4, seen = new Set();
    for (const [x, z, h] of walls(pl.m)) for (let i = -PITCH / 2 - 0.5; i <= PITCH / 2 + 0.5; i++) for (let w = 0; w < 2; w++) { const X = h ? x + i : x + w - 0.5, Z = h ? z + w - 0.5 : z + i, key = X + ',' + Z; if (seen.has(key)) continue; seen.add(key); const c = neon(X, Z); for (let y = 0; y < H; y++) put(X, y + 0.5, Z, y === H - 1 ? c : [0.10 + c[0] * 0.10, 0.12 + c[1] * 0.10, 0.24 + c[2] * 0.12], y === H - 1 ? 3.4 : 0); }
    for (const [x, y] of digits('1980')) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) put((x - 7) * 2 + (i & 1) - 0.0, j + 0.5, (y - 2) * 2 + (i >> 1) - 0.5, [1, 0.85, 0.35], j === 2 ? 4 : 0.6);
    this.board = list.map((q) => ({ a: [q.b[0], 54 - q.b[2], q.b[1]], c: q.cb })); this.mazeSet = new Morph(this.gl, list); Object.assign(this.mazeSet.u, { u_ease: [T.maze, 1.15, 1.15], u_arc: 26, u_pop: 10, u_flash: 1.2 });
    this.pellets = []; const eat = new Map(); pl.run.forEach((c, i) => { const q = c.join(); if (!eat.has(q)) eat.set(q, T.maze + BAR * 0.9 + (i - 0) * this.step); });
    for (let r = 0; r < 13; r++) for (let c = 0; c < 17; c++) if (pl.m.inside(c, r)) this.pellets.push({ p: cellPos(c, r), t: eat.get(c + ',' + r) ?? 1e9, d: hash(c, r) });
    this.runT0 = T.maze + BAR * 0.9;
  }
  // the whole board folds up until it stands like a picture
  fold(t) { return smoother(T.lift - BAR * 0.15, T.lift + BAR * 1.05, t); }
  onBoard(p, t) { const f = this.fold(t); if (f <= 0) return p; const a = f * Math.PI / 2, y = p[1], z = p[2] - 54; return [p[0], y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a) + 54 - 54 * f]; }
  runner(t) { const p = this.pl.at(this.pl.run, Math.max(0, (t - this.runT0) / this.step)); return [p[0], 1.1, p[1]]; }
  runnerSoft(t, w = 0.45) { let s = [0, 0, 0], n = 0; for (let i = -6; i <= 6; i++) { const k = Math.exp(-i * i / 14), p = this.runner(t + i / 6 * w); s = v3.mad(s, p, k); n += k; } return v3.mul(s, 1 / n); }
  hunter(i, t) { const p = this.pl.at(this.pl.hunt[i], Math.max(0, (t - this.runT0) / this.step)); return [p[0], 0, p[1]]; }
  // all collisions of the score with the picture: used by the soundtrack
  eatTimes() { return this.pellets.filter((p) => p.t < 1e8).map((p) => p.t).sort((a, b) => a - b); }

  update(t, tp) {
    const S = this.small.begin(), M = this.mass.begin(), sets = [], lights = [], a = {}, b = {}; let lfY = 0.5;
    if (t < T.smash) {
      const flat = 1 - smooth(bar(3, 1), bar(4, 3), t), on = smooth(0.15, 0.7, t), p = ball(t), q = ball(tp), hit = PADDLE_HITS.concat(WALL_HITS).reduce((m, h) => (t >= h ? Math.max(m, Math.exp(-(t - h) * 9)) : m), 0), e = on * (9 + 14 * hit); const bs = lerp(1.7, 1.25, flat); S.add(p[0], p[1] + bs / 2 - 0.5, p[2], bs, 1, 1, 1, e, q[0], q[1] + bs / 2 - 0.5, q[2]); lights.push([[p[0], p[1] + 0.6, p[2]], 90, v3.mul([1, 0.90, 0.76], on * (4.2 + 6 * hit) * (1 - 0.92 * flat))]);
      for (let k = 1; k < 14 && t > T.rally; k++) { const g = ball(t - k * 0.018); S.add(...g, (0.86 - k * 0.05) * (k < 9 ? 1 : 1 - flat), 1, 1, 1, e * 0.18 * (1 - k / 14), ...ball(tp - k * 0.018)); }
      const pv = smooth(T.paddles, T.paddles + 0.7, t); if (pv > 0) for (const s of [-1, 1]) { const z = paddle(s, t), zq = paddle(s, tp), hh = HITS.reduce((m, h) => (Math.sign(h[1]) === s && t >= h[0] && h !== HITS[0] ? Math.max(m, Math.exp(-(t - h[0]) * 7)) : m), 0); for (let k = -3; k < 3; k++) for (let y = 0; y < 2; y++) S.add(s * PADX + s * hh * 0.6, y + 0.5, z + k + 0.5, 0.98, 0.86, 0.94, 1, pv * (0.42 + 1.3 * flat + 5 * hh), s * PADX + s * hh * 0.6, y + 0.5, zq + k + 0.5); }
      const nv = smooth(T.paddles + 0.2, T.paddles + 1.2, t); if (nv > 0) for (let k = -8; k <= 8; k++) S.add(0, 0.35, k * 2.1, 0.7 * sat(nv * 3 - Math.abs(k) / 8 * 2), 0.86, 0.94, 1, 0.34 + 0.56 * flat);
      const dv = t - bar(2); if (dv > 0) digits('19').concat(digits('72').map(([x, y]) => [x + 13, y])).forEach(([x, y], k) => { const u = backOut(sat(dv * 2.4 - k * 0.03)); if (u > 0) S.add(x - 10 + 0.5, 0.5 * u, y - 15.5, 0.96 * u, 0.86, 0.94, 1, 0.62 + 0.63 * flat); });
    }
    if (t >= T.smash - 0.0 && t < T.maze + 2.4) {
      const n = Math.max(0, DOUBLE.filter((d) => t >= d).length); lfY = lerp(44, 30, smooth(T.swarm, T.fire, t)); lfY = lerp(lfY, 1, smooth(T.chain, T.maze, t));
      const gone = t > T.maze;
      for (let i = 0; i < COUNT; i++) { const m = this.mote(i, t, a); if (!m) continue; if (gone && !(m.p[1] > 2.0 || this.cube[i].s.star || this.cube[i].s.sign)) continue; const w = gone ? 1 - smooth(0, 2.2, t - T.maze) : 1; if (w <= 0) continue; const sc = m.s * w, c = m.c, e = m.e, P = m.p, qq = m.q; const m0 = this.mote(i, tp, b), P0 = m0 ? m0.p : P; M.add(P[0], P[1], P[2], sc, c[0], c[1], c[2], e, P0[0], P0[1], P0[2], qq); }
      const lp = v3.mix(CORE, [0, 34, -8], smooth(T.swarm, T.fire, t)), k = n > 0 && n <= 12 ? Math.exp(-(t - DOUBLE[n - 1]) * 6) : 0, w = 1 - smooth(T.chain, T.maze, t); lights.push([lp, 150, v3.mul(v3.mix(WHITE, [1, 0.42, 0.3], smooth(5, 9, n)), w * (1.2 + n * 0.55 + 6 * k))]);
    }
    if (t > T.swarm && t < T.maze + 0.6) this.turret(t, tp, S, lights);
    if (t > T.maze && t < T.level) {
      const g = 1 - smooth(T.lift + BAR * 0.9, T.lift + BAR * 1.35, t), bd = (p, q) => this.onBoard(p, q), f = this.fold(t), f0 = this.fold(tp), turn = (k) => quat.axis(1, 0, 0, k * Math.PI / 2), md = (k) => [ORIGIN[0], ORIGIN[1], ORIGIN[2] - 54 * k * PX, PX];
      if (t < T.lift + BAR * 1.2) { Object.assign(this.mazeSet.u, { u_turn: turn(f), u_pturn: turn(f0), u_pivot: [0, 0, 54, f > 0 ? 1 : 0], u_model: md(f), u_pmodel: md(f0) }); sets.push(this.mazeSet); }
      const pv = smooth(T.maze + 1.4, T.maze + 2.6, t); for (const q of this.pellets) { const u = pv * sat((q.t - t) * 12 + 0.5) * g; if (u > 0) { const y = 1.1 + 0.2 * Math.sin(t * 3 + q.d * 9); S.add(...bd([q.p[0], y, q.p[1]], t), 0.9 * u, 1, 0.9, 0.62, 2.4, ...bd([q.p[0], y, q.p[1]], tp)); } }
      const on = smooth(this.runT0 - 0.7, this.runT0, t); if (on > 0) {
        const j = smoother(T.lift + BAR * 0.95, T.level - BAR * 0.15, t), j0 = smoother(T.lift + BAR * 0.95, T.level - BAR * 0.15, tp), land = [-3.1, 28.1, 0], hop = (k) => [0, 34 * Math.sin(Math.PI * k) * (1 - k), 40 * Math.sin(Math.PI * k)], p = v3.add(v3.mix(bd(this.runner(t), t), land, j), hop(j)), q = v3.add(v3.mix(bd(this.runner(tp), tp), land, j0), hop(j0)), pulse = 0.5 + 0.5 * Math.cos((t - this.runT0) / this.step * 6.283), sz = lerp(2, 1.5, j);
        S.add(...p, sz * on, 1, 1, 1, 9 + 4 * pulse, ...q); lights.push([[p[0], p[1] + 1.3, p[2]], 42, v3.mul([1, 0.96, 0.88], 0.30 * on)]); if (j <= 0) for (let k = 1; k < 10; k++) S.add(...bd(this.runner(t - k * 0.03), t), 1.5 * (1 - k / 11) * on * g, 1, 0.95, 0.85, 2.4 * (1 - k / 10), ...bd(this.runner(tp - k * 0.03), tp));
        const HC = [[1, 0.13, 0.08], [0.62, 0.2, 1], [0.35, 1, 0.25], [1, 0.55, 0.05]]; if (g > 0) for (let i = 0; i < 4; i++) { const h = this.hunter(i, t), h0 = this.hunter(i, tp), c = HC[i], bob = 0.35 * Math.sin(t * 7 + i * 2), hl = bd([h[0], 3.4, h[2]], t); this.critter(S, h, h0, c, bob, on * g, t, i, this.runner(t), tp); lights.push([hl, 40, v3.mul(c, 0.42 * on * g)]); }
      }
    }
    if (S.count) sets.push(S.end()); if (M.count) sets.push(M.end()); return { sets, lights, lfY };
  }
  critter(S, h, h0, c, bob, on, t, i, target, tp) {
    const B = this, add = (x, y, z, s, r, g, b, e, x0, y0, z0) => S.add(...B.onBoard([x, y, z], t), s, r, g, b, e, ...B.onBoard([x0, y0, z0], tp));
    const w = 1.0 * on, dx = target[0] - h[0], dz = target[2] - h[2], l = Math.hypot(dx, dz) || 1, ex = dx / l, ez = dz / l; for (let x = -2; x <= 2; x++) for (let y = 0; y < 5; y++) for (let z = -2; z <= 2; z++) { const r = Math.abs(x) + Math.abs(z); if ((y === 4 && r > 2) || (r === 4 && y > 2) || (y === 0 && (x + z + (Math.floor(t * 8) & 1) + 8) % 2)) continue; if (Math.max(Math.abs(x), Math.abs(z)) < 2 && y < 4) continue; add(h[0] + x, y + 1 + bob, h[2] + z, 0.97 * w, ...c, 1.5, h0[0] + x, y + 1 + bob, h0[2] + z); }
    for (const s of [-1, 1]) add(h[0] + ex * 2.6 - ez * s, 3.6 + bob, h[2] + ez * 2.6 + ex * s, 1.15 * w, 1, 1, 1, 5, h0[0] + ex * 2.6 - ez * s, 3.6 + bob, h0[2] + ez * 2.6 + ex * s);
  }
  turretX(t) { const s = this.shots; let i = 0; while (i < s.length - 1 && t > s[i].t0) i++; const a = i ? s[i - 1] : { t0: T.swarm, a: null }, x = (q) => (q.a ? this.alienPos(q.a, q.t1)[0] : 0); return lerp(x(a), x(s[i]), smooth(a.t0 + 0.1, s[i].t0 - 0.03, t)); }
  turret(t, tp, S, lights) {
    const up = backOut(sat((t - T.swarm - 0.4) * 1.5)) * (1 - smooth(T.chain + BAR * 0.7, T.maze, t)); if (up <= 0) return; const x = this.turretX(t), x0 = this.turretX(tp), z = 34, last = this.shots.reduce((m, s) => (t >= s.t0 ? Math.max(m, Math.exp(-(t - s.t0) * 10)) : m), 0);
    for (const [cx, cy] of dots(TURRET)) for (let d = 0; d < 3; d++) S.add(x + cx - 4, (4.5 - cy) * up - (1 - up) * 3 - (cy === 0 ? last : 0), z + d - 1 + last * 0.6, 0.97, 0.75, 0.9, 1, cy < 2 ? 1.6 + last * 8 : 0.55, x0 + cx - 4, (4.5 - cy) * up - (1 - up) * 3 - (cy === 0 ? last : 0), z + d - 1 + last * 0.6);
    for (const s of this.shots) { if (t < s.t0 || t > s.t1 + 0.2) continue; const a = [this.turretX(s.t0), 6, z], b = this.alienPos(s.a, s.t1), k = (t - s.t0) / (s.t1 - s.t0), d = v3.norm(v3.sub(b, a)); if (k < 1) { const p = v3.mix(a, b, k), q = v3.mix(a, b, Math.max(0, (tp - s.t0) / (s.t1 - s.t0))); for (let j = 0; j < 6; j++) S.add(...v3.mad(p, d, -j * 1.1), 1.05 - j * 0.09, 0.8, 0.95, 1, 14 - j * 1.8, ...v3.mad(q, d, -j * 1.1)); lights.push([p, 60, [0.55, 0.68, 0.8]]); } else lights.push([b, 70, v3.mul([1, 0.5, 0.25], 3.2 * (1 - (t - s.t1) / 0.2))]); }
  }
}
