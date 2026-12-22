// 1985 and 1991: a side-scroller built like a stage set. Parallax is real here: the hills
// stand behind the ground, the mountains behind the hills. Jumps sit on the beat.
import { T, BEAT, BAR, bar, PX, ORIGIN } from '../time.js';
import { clamp, lerp, sat, smooth, smoother, backOut, hash, noise2, quat, v3, mod } from '../math.js';
import { Morph, Dyn } from '../gfx/cubes.js';
import { digits } from './glyphs.js';
import { heroField, voxelise } from './hero.js';

const V = 50, XB = V * BEAT;                              // speed in cubes per second, cubes per beat
export const beatOf = (t) => (t - T.level) / BEAT, heroX = (t) => (t - T.level) * V;
// jumps: first beat, change of ground level, and what is jumped over
const JUMPS = [[4, 0, 'gap'], [8, 8, ''], [11, 0, 'coins'], [14, -8, 'gap'], [18, 0, 'foe'], [21, 8, ''], [23, 8, ''], [26, 0, 'coins'], [29, -16, 'gap'],
  [34, 0, 'gap'], [38, 8, ''], [41, 0, 'coins'], [44, 0, 'gap'], [48, 8, ''], [51, -16, 'gap']].map(([b, dh, k]) => ({ b, dh, k }));
{ let h = 16; for (const j of JUMPS) { j.h0 = h; h += j.dh; j.h1 = h; } }
export const JUMP_TIMES = JUMPS.map((j) => T.level + j.b * BEAT), LEN = 1.5;
export function ground(x) {                                // height of the ground, or 0 in a gap
  let h = 16; for (const j of JUMPS) { const xm = (j.b + LEN / 2) * XB; if (j.k === 'gap' && x > xm - 11 && x < xm + 11) return 0; if (x > xm - (j.k === 'gap' ? 11 : 0)) h = j.h1; } return h;
}
export function heroY(t) {
  const b = beatOf(t); for (const j of JUMPS) { const k = (b - j.b) / LEN; if (k > 0 && k < 1) return lerp(j.h0, j.h1, smooth(0, 1, k)) + 17 * 4 * k * (1 - k); }
  let h = 16; for (const j of JUMPS) if (b >= j.b + LEN) h = j.h1; return h;
}
const jumping = (t) => { const b = beatOf(t); return JUMPS.some((j) => b > j.b && b < j.b + LEN); };

// coins hang on the jump arcs and in rows; the second world writes the year with them
export const COINS = [];
for (const j of JUMPS) for (let i = 0; i < 5; i++) { const k = 0.1 + i * 0.2, b = j.b + k * LEN; COINS.push({ x: b * XB, y: lerp(j.h0, j.h1, smooth(0, 1, k)) + 17 * 4 * k * (1 - k) + 7, t: T.level + b * BEAT }); }
export const COIN_TIMES = COINS.map((c) => c.t);
const COINS_1991 = digits('1991').map(([x, y]) => ({ x: 40.2 * XB + x * 5, y: 82 - y * 5 }));

// ---------- colours ----------
const mix = v3.mix, C = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const K8 = { g1: C(0x4fd13a), g2: C(0x2c9c2a), s1: C(0xd97f3c), s2: C(0x9a4a1e), s3: C(0xf0b070), h1: C(0x37b24a), h2: C(0x7ddc5a), m1: C(0x6a78d8), m2: C(0xf4f6ff), cl: C(0xffffff), cl2: C(0xbfdcff), t1: C(0x8a4b22), t2: C(0x1f8f3c), t3: C(0x43c659) };

function soil(x, y, h, fine, p) {
  const d = h - y, i = Math.floor(x / p), j = Math.floor(y / p);
  if (!fine) {
    const jag = (i % 4 === 0 || i % 7 === 3) ? 4 : 3; if (d <= 1) return i % 5 === 2 ? K8.g2 : K8.g1; if (d <= jag) return K8.g2;
    const bx = mod(x + (Math.floor(y / 4) % 2) * 4, 8), by = mod(y, 4); return bx < 1 || by < 1 ? K8.s2 : by > 3 && hash(Math.floor(x / 8), Math.floor(y / 4)) > 0.55 ? K8.s3 : K8.s1;
  }
  const n = noise2(x * 0.16, y * 0.16, 4), g = 3.4 + 1.6 * noise2(x * 0.35, 1.5, 9) + (i % 3 === 0 ? 1 : 0); if (d <= 0.6) return mix(C(0xb8ee52), C(0x7fd63c), hash(i, 3)); if (d <= g) return mix(C(0x5fbf32), C(0x1f7a34), sat(d / g + hash(i, j) * 0.3 - 0.1));
  const st = mod(y + 2.2 * noise2(x * 0.05, 3.3, 2), 5) / 5, stone = noise2(x * 0.22 + 40, y * 0.3, 6) > 0.42; if (stone) return mix(C(0x9a8f9e), C(0x5e5468), sat(st + hash(i, j) * 0.4)); return mix(mix(C(0xc9793f), C(0x7a3c2a), st), C(0x4a2230), sat(d / 34 + n * 0.25 + (hash(i, j) > 0.85 ? 0.25 : 0)));
}
const hillH = (x) => 22 + 11 * Math.sin(x * 0.021) + 9 * Math.sin(x * 0.047 + 2) + 4 * Math.sin(x * 0.11 + 1);
const peakH = (x) => { let h = 24; for (let i = Math.floor(x / 60) - 2; i <= Math.floor(x / 60) + 2; i++) { const c = i * 60 + hash(i, 2) * 40, H = 46 + hash(i, 1) * 48; h = Math.max(h, H - Math.abs(x - c) * (0.9 + hash(i, 3) * 0.5)); } return h; };
const puffs = (seed, x0, x1, step, y0, dy, r) => { const o = []; for (let i = Math.floor(x0 / step); i <= x1 / step; i++) { if (hash(i, seed) < 0.3) continue; const cx = i * step + hash(i, seed, 1) * step * 0.5, cy = y0 + hash(i, seed, 2) * dy, s = r * (0.7 + hash(i, seed, 3) * 0.7); for (let k = -2; k <= 2; k++) o.push([cx + k * s * 0.75, cy + (hash(i, k + 9, seed) - 0.3) * s * 0.35, s * (1 - Math.abs(k) * 0.23)]); } return o; };

export class Level {
  constructor(gl, from) {
    this.gl = gl; this.hero = {}; this.dyn = new Dyn(gl, 9000);
    this.coarse = this.make(false, -170, 1130, from); this.fine = this.make(true, 690, 2120, null);
    this.frames8 = [0, 1, 2, 3, 4, 5].map((i) => voxelise(heroField(i / 6), 1)); this.jump8 = voxelise(heroField(0, 'jump'), 1); this.frames16 = Array.from({ length: 10 }, (_, i) => voxelise(heroField(i / 10), 0.5)); this.jump16 = voxelise(heroField(0, 'jump'), 0.5);
  }
  make(fine, X0, X1, from) {
    const p = fine ? 0.5 : 1, list = [], put = (x, y, z, s, c, d = 0) => list.push([x, y, z, s, c, d]);
    // ground: front, top, and the sides of steps and gaps
    const zf = 5, zb = -7, n = Math.round((X1 - X0) / p), hs = Array.from({ length: n + 2 }, (_, i) => { const x = X0 + (i - 0.5) * p; return ground(x); });
    for (let i = 1; i <= n; i++) {
      const x = X0 + (i - 0.5) * p, h = hs[i]; if (!h) continue; const rows = Math.round(h / p), l = hs[i - 1], r = hs[i + 1];
      for (let j = 0; j < rows; j++) { const y = (j + 0.5) * p, c = soil(x, y, h, fine, p); put(x, y, zf - p / 2, p, c); if (j === rows - 1) for (let z = zf - 1.5 * p; z > zb; z -= p) put(x, y, z, p, soil(x + z * 0.7, y, h, fine, p)); else if (y > l || y > r) for (let z = zf - 1.5 * p; z > zb; z -= p) put(x, y, z, p, soil(x + z, y, h, fine, p)); }
      if (hash(i, 77) > (fine ? 0.90 : 0.93) && h) { const th = fine ? 1 + Math.floor(hash(i, 7) * 5) : 1 + Math.floor(hash(i, 7) * 3), z = zf - 1 - hash(i, 8) * 3; for (let j = 0; j < th; j++) put(x, h + (j + 0.5) * p, z, p, j === th - 1 && hash(i, 9) > 0.5 ? mix(C(0xff5a7a), C(0xffe04a), hash(i, 10)) : K8.g1); }
    }
    const sheet = (px, z, y1, f, depth = 1, y0 = 0) => { const q = Math.round((X1 - X0) / px) + 80, m = Math.round((y1 - y0) / px), g = new Array(q * m); for (let i = 0; i < q; i++) for (let j = 0; j < m; j++) g[i + j * q] = f(X0 - 40 * px + (i + 0.5) * px, y0 + (j + 0.5) * px, i, j); for (let i = 0; i < q; i++) for (let j = 0; j < m; j++) { const c = g[i + j * q]; if (!c) continue; const x = X0 - 40 * px + (i + 0.5) * px, y = y0 + (j + 0.5) * px; put(x, y, z, px, c); if (i && i < q - 1 && j < m - 1 && (!g[i + 1 + j * q] || !g[i - 1 + j * q] || !g[i + (j + 1) * q] || !g[i + (j - 1) * q])) for (let k = 1; k < depth; k++) put(x, y, z - k * px, px, c); } };
    const far = fine ? 0.5 : 1;
    // trees
    const trees = []; for (let i = Math.floor(X0 / 46); i <= X1 / 46; i++) { const x = i * 46 + hash(i, 21) * 24, h = ground(x); if (!h || !ground(x + 9) || !ground(x - 9)) continue; trees.push([Math.round(x), h, 20 + Math.floor(hash(i, 22) * 16), 7 + Math.floor(hash(i, 23) * 4), -12 - Math.floor(hash(i, 24) * 5), i]); }
    for (const [tx, th, tH, tr, tz, ti] of trees) {
      const R = tr * 1.05; for (let x = -R - 1; x <= R + 1; x += p) for (let y = 0; y < tH + R; y += p) {
        const X = x + p / 2, Y = y + p / 2; let c = null; const lob = (cx, cy, r) => Math.hypot(X - cx, (Y - cy) * 1.15) - r + (fine ? 0.9 * noise2((tx + X) * 0.6, Y * 0.6, 3) : 0), dl = Math.min(lob(0, tH, R * 0.86), lob(-R * 0.5, tH - R * 0.35, R * 0.6), lob(R * 0.5, tH - R * 0.3, R * 0.62));
        if (dl < 0) { const l = sat(0.5 + (Y - tH) / R * 0.5 - X / R * 0.25); c = fine ? mix(mix(C(0x12503a), C(0x2f9a3e), sat(l * 1.6)), C(0xb6e657), sat(l * 2.2 - 1.25 + (hash(X * 2, Y * 2, ti) - 0.5) * 0.5)) : l > 0.62 ? K8.t3 : K8.t2; }
        else if (Math.abs(X) < 1.6 && Y < tH) c = fine ? mix(C(0x6b3f2a), C(0x3a1f22), sat(X / 3 + 0.5 + (hash(X * 2, Y * 2) - 0.5) * 0.4)) : K8.t1; if (!c) continue;
        const dep = dl < 0 ? Math.max(1, Math.round(Math.sqrt(Math.max(0, -dl)) * 1.5)) : 1; put(tx + X, th + Y, tz + dep * p * 0.9, p, c); if (dl < 0 && dl > -1.6 * p) for (let k = -2; k < dep; k++) put(tx + X, th + Y, tz + k * p, p, c);
      }
    }
    // hills, mountains, clouds
    sheet(2 * far, -36, 60, (x, y, i, j) => { const h = hillH(x), d = h - y; if (d < 0) return null; if (!fine) return d < 2.5 ? K8.h2 : (mod(x + y * 2, 16) < 3 ? K8.h2 : K8.h1); const s = sat(0.5 + 0.030 * (hillH(x - 6) - hillH(x + 6))), b = d < 1.5 ? 1 : 0; const n2 = noise2(x * 0.12, y * 0.2, 8); return mix(mix(C(0x184a4e), C(0x3f9a58), sat(s + n2 * 0.35 - d * 0.012)), C(0xc8e86a), b * 0.75 + (hash(i, j, 4) > 0.93 ? 0.18 : 0)); }, 2);
    if (fine) sheet(2 * far, -58, 84, (x, y, i, j) => { const h = 34 + 15 * Math.sin(x * 0.016 + 1) + 8 * Math.sin(x * 0.041) + 7 * Math.abs(noise2(x * 0.16, 2.2, 5)), d = h - y; return d < 0 ? null : mix(C(0x5a4a86), C(0x2d3a72), sat(d / 34 + (hash(i, j, 6) - 0.5) * 0.16)); }, 1);
    sheet(4 * far, -88, 128, (x, y, i, j) => { const h = peakH(x), d = h - y; if (d < 0) return null; if (!fine) return y > 66 - (i % 3) * 4 ? K8.m2 : K8.m1; const l = peakH(x + 6) > peakH(x - 6) ? 1 : 0, n2 = noise2(x * 0.09, y * 0.09, 3); const rock = mix(C(0x4a3f7c), C(0xb06a8e), sat(l * 0.75 + n2 * 0.3)); return y > 58 + n2 * 14 ? mix(C(0x9a86c8), C(0xffe6d8), sat(l * 0.9 + n2 * 0.2)) : mix(rock, C(0xe89a86), sat(1 - y / 46) * 0.55); }, 2);
    const cl = puffs(5, X0 - 100, X1 + 100, 78, 74, 34, 11); sheet(3 * far, -56, 126, (x, y) => { let d = 1e9, cy = 0; for (const [a, b, r] of cl) { const v = Math.hypot(x - a, (y - b) * 1.35) - r; if (v < d) { d = v; cy = (y - b) / r; } } if (d > 0) return null; return fine ? mix(C(0xc07aa8), C(0xfff0dc), sat(0.55 + cy * 0.8)) : cy < -0.3 ? K8.cl2 : K8.cl; }, 3, 60);
    if (!fine) digits('1985').forEach(([x, y]) => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let k = 0; k < 2; k++) put(2 * XB + 8 + x * 6 + a * 3, 118 - y * 6 - b * 3, -34 - k * 3, 3, y >= 4 && b ? K8.cl2 : K8.cl); });
    // floating blocks above the coin jumps
    for (const j of JUMPS) if (j.k === 'coins') { const cx = Math.round((j.b + 0.75) * XB), y0 = j.h1 + 34; for (let b = -1; b <= 1; b++) for (let x = 0; x < 8; x += p) for (let y = 0; y < 8; y += p) for (let z = 0; z < 8; z += p) { if (x > 0 && x < 8 - p && y > 0 && y < 8 - p && z > 0 && z < 8 - p) continue; const e = [x, y, z].filter((q) => q < 1 || q >= 7).length, X = x + p / 2 - 4, Y = y + p / 2 - 4; const dia = Math.abs(X) + Math.abs(Y) < 2.6; put(cx + b * 9 + x + p / 2 - 4, y0 + y + p / 2, z + p / 2 - 4, p, e >= 2 ? C(0x15707e) : dia ? C(0xeaffff) : fine ? mix(C(0x35c6c8), C(0x1a8f9e), sat(0.5 - Y / 8 + (hash(X * 2, Y * 2) - 0.5) * 0.2)) : C(0x2fb9bd)); } }
    // GPU form. The first world is built from the cubes of the maze, the second from the first.
    const cubes = list.map(([x, y, z, s, c], i) => {
      const o = { b: [x, y, z, s], cb: [...c, 0], spin: 0, d: hash(i, 1) * 0.35, arc: hash(i, 2), seed: hash(i, 3) };
      if (from) { if (x < 215 && x > -160) { const m = from[(i * 7919) % from.length]; o.a = [m.a[0], m.a[1], m.a[2], z < -30 ? 1 : 1]; o.ca = m.c; o.d = sat(0.18 + 0.45 * sat(-z / 90) + 0.3 * hash(i, 5) + 0.12 * sat(x / 200)); o.spin = 0.4 + hash(i, 6) * 0.5; } else { o.a = [x, y, z, s]; o.d = 0; } }
      else { const q = s * 2, sn = (v) => (Math.floor(v / q) + 0.5) * q, g = [sn(x), sn(y), sn(z)]; o.a = [x, y, z, s]; o.ca = z > -9 && ground(x) && y < ground(x) ? [...soil(g[0], g[1], ground(g[0]) || ground(x), false, 1), 0] : [...mix(c, [luma(c), luma(c), luma(c)], -0.25).map((v) => Math.round(sat(v) * 4) / 4), 0]; o.spin = 0.35 + hash(i, 6) * 0.3; }
      return o;
    });
    return new Morph(this.gl, cubes, true);
  }

  // dynamic things: hero, coins, visitors from the maze
  update(t, tp, mode) {                                    // mode: 'cubes' while the hero is made of cubes
    const D = this.dyn.begin(), sets = [], lights = [], x = heroX(t), y = heroY(t), x0 = heroX(tp), y0 = heroY(tp), fineOn = t >= T.split, end = T.swing + BAR * 2.5;
    if (t >= T.lift + BAR * 1.1 && t < T.split + BAR * 0.5) { const c = this.coarse; Object.assign(c.u, { u_ease: [T.lift + BAR * 1.2, 0.95, 1.1], u_arc: 16, u_pop: 12, u_flash: 0.4 }); c.range(x - 260, x + 330); if (!fineOn) sets.push(c); }
    if (fineOn && t < T.poly + BAR * 0.6) { const f = this.fine; const low = (q) => [ORIGIN[0], ORIGIN[1] - 22 * smoother(bar(45.4), bar(47.1), q), ORIGIN[2], PX]; Object.assign(f.u, { u_model: low(t), u_pmodel: low(tp), u_ease: [T.split, 0.8, 0.35], u_wave: [heroX(T.split) - 110, 1 / 260, 0, 1], u_arc: 1.2, u_pop: 3.4, u_flash: 0.10 }); f.range(x - 230, x + lerp(230, 900, smooth(T.swing - BAR * 0.6, T.swing + BAR * 0.6, t))); sets.push(f); }
    if (mode === 'cubes' && t > T.lift + BAR * 1.6) {
      const grow = smooth(T.lift + BAR * 1.6, T.level, t), fine = fineOn, jmp = jumping(t), fr = fine ? (jmp ? this.jump16 : this.frames16[Math.floor(mod(t * 2.6, 1) * 10)]) : jmp ? this.jump8 : this.frames8[Math.floor(mod(t * 2.6, 1) * 6)], s = (fine ? 0.5 : 1) * 0.99, pop = fine ? Math.exp(-(t - T.split) * 3.5) : 0, X = t < T.level ? 0 : x, X0 = t < T.level ? 0 : x0, run = t >= T.level - 0.05 ? fr : this.frames8[1];
      run.forEach((q, i) => { const g = sat(grow * 1.6 - hash(i, 2) * 0.6); if (g <= 0) return; const o = pop * 9 * hash(i, 4), a = hash(i, 5) * 6.28, e = 1 - g; D.add(X + q[0] + Math.cos(a) * (o + e * 24), y + q[1] + o * 0.8 + e * 20 * hash(i, 6), q[2] + Math.sin(a) * (o + e * 24), s * g, q[3], q[4], q[5], q[6] * 7, X0 + q[0] + Math.cos(a) * (o + e * 24), y0 + q[1] + o * 0.8 + e * 20 * hash(i, 6), q[2] + Math.sin(a) * (o + e * 24)); });
    }
    const sp = quat.axis(0, 1, 0, t * 4), coin = (c, i, sz, on) => { const dt = t - (c.t ?? 1e9); if (dt > 0.35) return; const k = dt > 0 ? dt / 0.35 : 0, u = on * (1 - k); D.add(c.x, c.y + k * 9, 0, [sz * u, sz * u, sz * 0.35 * u], 1, 0.80, 0.18, 0.25 + k * 6, c.x, c.y + k * 9, 0, sp, 0.18); D.add(c.x, c.y + k * 9, 0, [sz * 0.45 * u, sz * 0.45 * u, sz * 0.5 * u], 1, 0.95, 0.6, 0.6 + k * 6, c.x, c.y + k * 9, 0, sp, 0.18); };
    if (t < end) { const on = smooth(T.level - 0.8, T.level, t); COINS.forEach((c, i) => { if (Math.abs(c.x - x) < 260) coin(c, i, 4, on); }); if (t > T.split) COINS_1991.forEach((c, i) => { if (Math.abs(c.x - x) < 300) { const u = backOut(sat((t - T.split - 0.5) * 1.5 - i * 0.02)); coin(c, i, 4.6, u); } }); }
    if (D.count) sets.push(D.end()); return { sets, lights, hero: [t < T.level ? 0 : x, y, 0] };
  }
}
const luma = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
