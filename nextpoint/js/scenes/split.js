// 1996: two players on one television. Her half runs down a hill on a sledge. His half waits.
import { Raster, tex } from '../raster.js';
import { ARCADE } from '../pixels.js';
import { bar, BEAT, BAR, B } from '../time.js';
import { hash, clamp, lerp, sat, smooth, noise2 } from '../../../resolution/js/math.js';

const W = 320, H = 240, MID = 119, GO = bar(45), STOP = 49.9;
const N = (x, y, s, k = 32) => noise2(((x % k) + k) % k / 4.1, y / 4.1, s) * 0.5 + hash(x, y, s) * 0.5;
const SNOW = tex(32, 32, (x, y) => { const v = 205 + 34 * N(x, y, 1); return [v - 12, v, v + 14]; }), PISTE = tex(32, 32, (x, y) => { const g = x === 9 || x === 10 || x === 21 || x === 22 ? -46 : 0, v = 178 + 30 * N(x, y, 2) + g; return [v - 26, v - 4, v + 22]; });
const FIR = tex(32, 32, (x, y) => { const v = 0.6 + 0.5 * N(x, y, 3), s = y % 11 < 3 + 2 * hash(x, y >> 3, 4); return s ? [196, 212, 232] : [20 * v, 84 * v, 52 * v]; }), WOOD = tex(16, 16, (x, y) => { const v = 0.75 + 0.3 * hash(x >> 1, 3) - (y % 8 === 0 ? 0.3 : 0); return [150 * v, 88 * v, 44 * v]; });
const WALL = tex(32, 32, (x, y) => { const q = Math.abs(x % 16 - 8) < 4 && y > 8 && y < 20; return q ? (x % 16 === 8 || y === 14 ? [70, 40, 20] : [255, 208, 96]) : [118 + 14 * hash(x, y), 66 + (y % 4 === 0 ? -20 : 0), 44]; }), ROOF = tex(16, 16, (x, y) => (y < 12 ? [222, 230, 244] : [92, 44, 40]));
const flat = (r, g, b) => tex(2, 2, () => [r, g, b]), CYAN = flat(40, 176, 196), SKIN = flat(236, 184, 148), HAIR = flat(110, 62, 34), RED = flat(210, 52, 44), DARK = flat(44, 48, 84), GOLD = flat(255, 200, 80), LAMP = flat(255, 244, 220), GREEN = flat(90, 220, 120);

// the run: a winding way downhill
const way = (z) => 9 * Math.sin(z * 0.021) + 5 * Math.sin(z * 0.047 + 1), fall = (z) => -0.17 * z + 2.4 * Math.sin(z * 0.032) + 1.2 * Math.sin(z * 0.083);
const ground = (x, z) => { const d = x - way(z), a = Math.abs(d); return fall(z) + (a < 4 ? 0.02 * a * a : 0.32 + (a - 4) * 0.30 + 1.6 * noise2(x * 0.09, z * 0.09, 6) * Math.min(1, (a - 4) / 6)); };

export class Split {
  constructor() { this.aspect = 4 / 3; this.r = new Raster(W, H); this.screen = { w: W, h: H }; }
  // how far down the hill she is
  far(t) { const q = Math.max(0, t - GO), z = bar(STOP) - GO, V = 21; const a = 1.6, d = 2.0; if (q <= a) return V * q * q / (2 * a); const c = z - d; if (q <= c) return V * (q - a / 2); const k = Math.min(d, q - c); return V * (c - a / 2) + V * k - V * k * k / (2 * d); }
  draw(t) {
    const R = this.r, b = t / BAR, z = this.far(t), on = b > 44.62, x = way(z) + 1.6 * Math.sin(z * 0.06), y = ground(x, z); R.rect(0, 0, W, H, [0, 0, 0]);
    if (on) {
      const cz = z - 6.4, cx = lerp(x, way(cz), 0.4), yaw = Math.atan2(way(z + 9) - cx, 15.4), cy = Math.max(ground(cx, cz), y) + 2.9; R.camera([cx, cy, cz], yaw, 0.27, 168, [0, MID + 2, W, H]); const fog = [26, 62, 44, 52, 104];
      R.sky([10, 12, 40], [44, 52, 104], MID + 2, MID + 26); for (let i = 0; i < 40; i++) { const u = Math.floor(((hash(i, 1) * 640 - yaw * 168) % 640 + 640) % 640), v = MID + 4 + Math.floor(16 * hash(i, 2)); if (u < W) R.rect(u, v, 1, 1, i % 3 ? [150, 160, 200] : [240, 240, 255]); }
      { const u = Math.round(212 - yaw * 168 % 640); for (let j = -6; j <= 6; j++) { const w = Math.floor(Math.sqrt(36 - j * j)); R.rect(u - w, MID + 11 + j, 2 * w, 1, [240, 236, 214]); } }
      // the hill, in rows of four metres
      const z0 = Math.floor((cz - 1) / 4) * 4; for (let k = 0; k < 16; k++) { const a = z0 + k * 4, X = [-34, -22, -14, -8, -4, 0, 4, 8, 14, 22, 34]; for (let i = 0; i + 1 < X.length; i++) { const P = [[X[i], a + 4], [X[i + 1], a + 4], [X[i + 1], a], [X[i], a]].map(([u, v]) => [way(v) + u, ground(way(v) + u, v), v]), mid = Math.abs(X[i] + X[i + 1]) < 9, dy = P[1][1] - P[0][1], sh = clamp(0.62 + dy * 0.10 + (P[3][1] - P[0][1]) * 0.05, 0.30, 0.95); R.poly(P, mid ? [[X[i] * 4 + 16, 0], [X[i + 1] * 4 + 16, 0], [X[i + 1] * 4 + 16, 32], [X[i] * 4 + 16, 32]] : [[0, 0], [31, 0], [31, 31], [0, 31]], mid ? PISTE : SNOW, [sh], { bias: -1.5 }); } }
      for (let k = 0; k < 34; k++) { const s = Math.floor(cz / 3.4) + k, tz = s * 3.4, side = hash(s, 7) < 0.5 ? -1 : 1, off = 7.5 + 15 * hash(s, 8), tx = way(tz) + side * off; if (hash(s, 12) < 0.18) this.hut(R, tx + side * 3, ground(tx + side * 3, tz), tz, side); else this.fir(R, tx, ground(tx, tz) - 0.3, tz, 3.4 + 2.6 * hash(s, 9)); }
      for (let g = Math.ceil((cz) / 42) * 42; g < cz + 64; g += 42) this.gate(R, g, t); this.sledge(R, x, y, z, t); R.flush(fog);
      // her display
      const tm = Math.max(0, Math.min(t, bar(STOP)) - GO); R.text('2P', 14, MID + 9, ARCADE, [120, 240, 250], [30, 140, 190]); R.text(`${Math.floor(tm / 60)}'${String(Math.floor(tm % 60)).padStart(2, '0')}`, 268, MID + 9, ARCADE, [255, 255, 255], [160, 170, 210]); R.text(`${Math.round(b < 45 ? 0 : (this.far(t + 0.05) - this.far(t)) * 20 * 3.6)} KM/H`, 236, 224, ARCADE, [255, 240, 120], [240, 130, 30]);
      if (b < 45.35) { const s = b < 45 ? String(Math.max(1, Math.ceil((GO - t) / (BEAT * 0.5)))) : 'GO!'; R.text(s, 160 - ARCADE.width(s) * 1.5, 150, ARCADE, [255, 250, 160], [250, 110, 30], 3); } if (b > 50.1) R.text('PAUSE', 160 - 39, 158, ARCADE, [255, 255, 255], [150, 160, 210], 2);
    } else if (Math.floor(t / BEAT * 2) & 1 || b < 44.3) { R.text('PLAYER 2', 128, 158, ARCADE, [140, 240, 250], [40, 150, 200]); R.text('PRESS START', 116, 178, ARCADE, [255, 255, 255], [170, 180, 210]); }
    if (Math.floor(t / BEAT) % 2 === 0 || b < 44.3) R.text('PRESS START', 116, 21, ARCADE, [255, 255, 255], [170, 180, 210]); R.text('PLAYER 1', 128, 9, ARCADE, [255, 214, 110], [240, 140, 30]);
    R.rect(0, MID, W, 2, [70, 74, 96]); const [bx, by] = this.at(t); R.rect(bx - 2, by - 2, 4, 4, [255, 255, 255]);
  }
  fir(R, x, y, z, h) { const n = 5, tip = [x, y + h, z], P = Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283) * h * 0.30, y + 0.5, z + Math.sin(i / n * 6.283) * h * 0.30]); for (let i = 0; i < n; i++) { const a = P[i], c = P[(i + 1) % n], s = 0.55 + 0.35 * Math.cos((i + 0.5) / n * 6.283 - 0.8); R.poly([tip, a, c], [[16, 0], [0, 31], [31, 31]], FIR, [s], { both: true }); } }
  hut(R, x, y, z, side) { const w = 2.2, d = 2.6, h = 2.3, f = -side, P = (u, v, q) => [x + u, y + v - 0.4, z + q]; R.poly([P(f * w, h, -d), P(f * w, h, d), P(f * w, 0, d), P(f * w, 0, -d)], [[0, 0], [31, 0], [31, 31], [0, 31]], WALL, [0.95], { both: true }); R.poly([P(-w, h, -d), P(0, h + 1.8, -d), P(w, h, -d), P(w, 0, -d), P(-w, 0, -d)], [[0, 6], [16, 0], [31, 6], [31, 31], [0, 31]], WALL, [0.7], { both: true }); for (const s of [-1, 1]) R.poly([P(0, h + 1.9, -d - 0.4), P(0, h + 1.9, d + 0.4), P(s * (w + 0.5), h - 0.3, d + 0.4), P(s * (w + 0.5), h - 0.3, -d - 0.4)], [[0, 0], [15, 0], [15, 15], [0, 15]], ROOF, [s === f ? 0.9 : 0.6], { both: true, bias: 0.6 }); }
  gate(R, z, t) { const x = way(z), y = fall(z); for (const s of [-1, 1]) { const u = x + s * 5; R.poly([[u - 0.18, y + 4, z], [u + 0.18, y + 4, z], [u + 0.18, y, z], [u - 0.18, y, z]], [[0, 0], [4, 0], [4, 15], [0, 15]], WOOD, [0.8], { both: true }); } for (let i = 0; i < 12; i++) { const f = i / 11, u = x - 5 + 10 * f, v = y + 4 - 1.1 * 4 * f * (1 - f); R.poly([[u - 0.13, v, z], [u + 0.13, v, z], [u + 0.13, v - 0.28, z], [u - 0.13, v - 0.28, z]], [[0, 0], [1, 0], [1, 1], [0, 1]], [RED, GOLD, GREEN, CYAN][(i + Math.floor(t * 2)) % 4], [1], { both: true, glow: 1 }); } }
  box(R, c, sz, T, yaw, lean = 0) { const cs = Math.cos(yaw), sn = Math.sin(yaw), P = []; for (let i = 0; i < 8; i++) { let u = (i & 1 ? 1 : -1) * sz[0], v = (i & 2 ? 1 : -1) * sz[1], w = (i & 4 ? 1 : -1) * sz[2]; u += lean * v; P.push([c[0] + u * cs + w * sn, c[1] + v, c[2] - u * sn + w * cs]); } for (const [q, s] of [[[2, 3, 1, 0], 0.72], [[7, 6, 4, 5], 0.6], [[6, 2, 0, 4], 0.55], [[3, 7, 5, 1], 0.85], [[6, 7, 3, 2], 1.0]]) R.poly(q.map((i) => P[i]), [[0, 0], [15, 0], [15, 15], [0, 15]], T, [s], { bias: 0.8 }); }
  sledge(R, x, y, z, t) {
    const yaw = Math.atan2(way(z + 2) - way(z - 2), 4) + 0.25 * Math.sin(z * 0.06), l = 0.22 * Math.sin(z * 0.06), B_ = (o, s, T) => { const c = Math.cos(yaw), n = Math.sin(yaw); this.box(R, [x + o[0] * c + o[2] * n + l * o[1], y + o[1], z - o[0] * n + o[2] * c], s, T, yaw, l); };
    B_([0, 0.42, 0], [0.42, 0.06, 0.95], WOOD); B_([-0.34, 0.18, 0], [0.05, 0.16, 1.05], RED); B_([0.34, 0.18, 0], [0.05, 0.16, 1.05], RED); B_([0, 0.62, 0.35], [0.30, 0.14, 0.50], DARK); B_([0, 1.05, -0.25], [0.34, 0.40, 0.24], CYAN); B_([-0.42, 1.05, 0.10], [0.10, 0.10, 0.36], CYAN); B_([0.42, 1.05, 0.10], [0.10, 0.10, 0.36], CYAN); B_([0, 1.72, -0.22], [0.25, 0.26, 0.24], HAIR); B_([0, 1.66, 0.05], [0.20, 0.20, 0.06], SKIN); B_([0.02, 1.42, -0.52], [0.10, 0.28, 0.07], HAIR); this.seat = this.r.screen(this.r.eye([x + 0.75, y + 0.95, z - 0.3]));
  }
  // the ball rides beside her; when she stops, it rolls over the line into his half and stays there
  at(t) { const b = t / BAR, p = this.seat && b > 44.62 ? this.seat : [160, 210], k = smooth(50.15, 51.0, b), q = [lerp(p[0], 160, k), lerp(p[1], 78, k)]; return b < 44.62 ? [lerp(160, 172, sat((b - 44) / 0.6)), 210] : q; }
  ball(t) { if (t < bar(44.7)) { const [x, y] = this.at(t); return [x / W, y / H]; } const s = this.at(t); return [s[0] / W, s[1] / H]; }
  show() { return this.r.rgba; }
}
