// The island: drawn with a few lines, then shaped by rain. 4096 m across, one sample every 4 m.
import { clamp, lerp, sat, smooth, rng, hash, noise2, fbm2 } from '../math.js';

export const SIZE = 4096, N = 1024, CELL = SIZE / N;
const NORTH = [[-1800, -420, 430], [-1420, -760, 740], [-820, -900, 1060], [-160, -1010, 900], [460, -960, 760], [960, -860, 430], [1420, -640, 90]];
const SOUTH = [[-1800, 480, 380], [-1300, 740, 560], [-620, 880, 700], [40, 960, 520], [560, 900, 300], [960, 760, 90]];
const WEST = [[-1800, -420, 430], [-1760, 40, 470], [-1800, 480, 380]];
export const FJORD = [[-800, 10, 78, 95], [-560, -50, 44, 105], [-330, 10, 17, 130], [-90, -20, -7, 175], [300, -20, -30, 215], [800, 10, -46, 280], [1300, 0, -60, 390], [2050, 0, -90, 640]];
export const PLATEAU = { x: -1080, z: 0, hx: 191, hz: 58, y: 232 }, MEADOW = { x: 150, z: 232, rx: 260, rz: 92, y: 9 }, CAPE = { x: 905, z: 262, r: 150, h: 74 };

function polyline(P, x, z) {               // distance to a polyline and the interpolated remaining values
  let best = 1e9, out = null; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; out = [d, lerp(a[2], b[2], t), a[3] === undefined ? 0 : lerp(a[3], b[3], t)]; } } return out;
}
const ridged = (x, z, s) => { let a = 1, v = 0, n = 0, w = 1; for (let o = 0; o < 4; o++) { let r = 1 - Math.abs(noise2(x, z, s + o * 13)); r *= r * w; w = sat(r * 1.6); v += r * a; n += a; a *= 0.5; x = x * 2.07 + 3.1; z = z * 2.07 - 1.7; } return v / n; };

export function plateauDist(x, z) { const p = PLATEAU, r = 26, qx = Math.abs(x - p.x) - p.hx + r, qz = Math.abs(z - p.z) - p.hz + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; }

function sketch(x, z) {
  const wx = x + 70 * noise2(x / 420, z / 420, 31), wz = z + 70 * noise2(x / 420, z / 420, 32), r = Math.hypot(x / 1920, z / 1700) + 0.13 * fbm2(x / 640, z / 640, 4, 3), land = smooth(1.02, 0.70, r); let h = lerp(-80, 40, land) + 26 * fbm2(x / 300, z / 300, 4, 5) * land;
  const rn = ridged(x / 520, z / 520, 40), rd = ridged(x / 210, z / 210, 60); let m = 0;
  for (const [L, w] of [[NORTH, 620], [SOUTH, 560], [WEST, 430]]) { const [d, H] = polyline(L, wx, wz), k = sat(1 - d / w), v = H * (0.62 * Math.pow(k, 1.35) + 0.38 * Math.pow(k, 3)) * (0.62 + 0.46 * rn + 0.20 * rd); m = Math.max(m, v) + Math.min(m, v) * 0.18; } h += m * sat(land * 1.4);
  const [dv, fl, fw] = polyline(FJORD, x + 26 * noise2(x / 170, z / 170, 8), z + 26 * noise2(x / 170, z / 170, 9)); h = lerp(h, Math.min(h, fl) , smooth(fw * 2.0, fw * 0.62, dv)); if (fl > 0) h = lerp(h, fl + 4 * noise2(x / 60, z / 60, 12), smooth(fw * 0.9, fw * 0.4, dv));
  const c = Math.hypot(x - CAPE.x, (z - CAPE.z) * 1.15) / CAPE.r + 0.16 * noise2(x / 60, z / 60, 21); h = Math.max(h, lerp(-50, CAPE.h, smooth(1.12, 0.32, c)));
  const q = Math.hypot((x - MEADOW.x) / MEADOW.rx, (z - MEADOW.z) / MEADOW.rz) + 0.12 * noise2(x / 80, z / 80, 14); h = lerp(h, MEADOW.y + 5 * noise2(x / 90, z / 90, 15) + 3, smooth(1.25, 0.8, q));
  const pd = plateauDist(x, z) + 9 * noise2(x / 34, z / 34, 18); return lerp(h, PLATEAU.y, smooth(34, 2, pd));
}

// rain: every droplet runs downhill, takes soil on the steep parts and leaves it on the flat ones
function erode(H, n, drops, seed, o, wear) {
  const R = rng(seed), rad = o.radius, br = []; let ws = 0; for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const w = Math.max(0, rad - Math.hypot(x, y) + 0.3); if (w > 0) { br.push([x + y * n, w]); ws += w; } } br.forEach((b) => { b[1] /= ws; }); const bo = Int32Array.from(br, (b) => b[0]), bw = Float32Array.from(br, (b) => b[1]), m = bo.length;
  return (count) => {
    for (let c = 0; c < count && drops > 0; c++, drops--) {
      let x = rad + 1 + R() * (n - 2 * rad - 3), y = rad + 1 + R() * (n - 2 * rad - 3), dx = 0, dy = 0, v = 1, w = 1, s = 0;
      for (let k = 0; k < o.life; k++) {
        const i = x | 0, j = y | 0, u = x - i, t = y - j, q = i + j * n, a = H[q], b = H[q + 1], e = H[q + n], f = H[q + n + 1], gx = (b - a) * (1 - t) + (f - e) * t, gy = (e - a) * (1 - u) + (f - b) * u, h = a * (1 - u) * (1 - t) + b * u * (1 - t) + e * (1 - u) * t + f * u * t;
        dx = dx * o.inertia - gx * (1 - o.inertia); dy = dy * o.inertia - gy * (1 - o.inertia); const l = Math.sqrt(dx * dx + dy * dy); if (l < 1e-6) break; dx /= l; dy /= l; x += dx; y += dy; if (x < rad + 1 || y < rad + 1 || x > n - rad - 3 || y > n - rad - 3) break;
        const i2 = x | 0, j2 = y | 0, u2 = x - i2, t2 = y - j2, q2 = i2 + j2 * n, h2 = H[q2] * (1 - u2) * (1 - t2) + H[q2 + 1] * u2 * (1 - t2) + H[q2 + n] * (1 - u2) * t2 + H[q2 + n + 1] * u2 * t2, dh = h2 - h, cap = Math.max(-dh * o.scale, 0.01) * v * w * o.capacity; if (wear) wear[q] += w;
        if (s > cap || dh > 0) { const g = dh > 0 ? Math.min(dh, s) : (s - cap) * o.deposit; s -= g; H[q] += g * (1 - u) * (1 - t); H[q + 1] += g * u * (1 - t); H[q + n] += g * (1 - u) * t; H[q + n + 1] += g * u * t; }
        else { const g = Math.min((cap - s) * o.erode, -dh); for (let z = 0; z < m; z++) H[q + bo[z]] -= g * bw[z]; s += g; }
        v = Math.sqrt(Math.max(0, v * v - dh * o.scale * 4)); w *= 0.985; if (h2 < -4) break;
      }
    } return drops > 0;
  };
}

export async function makeIsland(tick) {
  const n0 = 512, c0 = SIZE / n0, A = new Float32Array(n0 * n0); let last = performance.now(); const pause = async (p) => { if (performance.now() - last > 60) { tick(p); await new Promise((r) => setTimeout(r, 0)); last = performance.now(); } };
  for (let j = 0; j < n0; j++) { for (let i = 0; i < n0; i++) A[i + j * n0] = sketch((i + 0.5) * c0 - SIZE / 2, (j + 0.5) * c0 - SIZE / 2); if (j % 16 === 0) await pause(0.35 * j / n0); }
  const o = { radius: 2, life: 60, inertia: 0.06, capacity: 5, deposit: 0.28, erode: 0.32, scale: 1 / c0 }; let step = erode(A, n0, 60000, 5, o, null), k = 0; while (step(3000)) { k++; await pause(0.35 + 0.15 * k / 20); }
  const H = new Float32Array(N * N), W = new Float32Array(N * N);        // twice as fine, with new small shapes for the rain to work on
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = clamp(i / 2 - 0.25, 0, n0 - 1.001), y = clamp(j / 2 - 0.25, 0, n0 - 1.001), a = x | 0, b = y | 0, u = x - a, t = y - b, q = a + b * n0; const h = (A[q] * (1 - u) + A[q + 1] * u) * (1 - t) + (A[q + n0] * (1 - u) + A[q + n0 + 1] * u) * t, sl = Math.abs(A[q + 1] - A[q]) + Math.abs(A[q + n0] - A[q]); H[i + j * N] = h + noise2(i / 9, j / 9, 71) * Math.min(6, 0.5 + sl * 0.5) + noise2(i / 3.7, j / 3.7, 72) * Math.min(3, 0.15 + sl * 0.22); } await pause(0.55);
  step = erode(H, N, 150000, 9, { ...o, scale: 1 / CELL, life: 52, erode: 0.26 }, W); k = 0; while (step(3000)) { k++; await pause(0.55 + 0.35 * k / 50); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) * CELL - SIZE / 2, z = (j + 0.5) * CELL - SIZE / 2; if (Math.abs(x - PLATEAU.x) < 260 && Math.abs(z) < 130) { const d = plateauDist(x, z); H[i + j * N] = lerp(H[i + j * N], PLATEAU.y, smooth(1, -7, d)); } }
  // B-spline smoothing at the sample points: the GPU interpolates the same surface
  const S = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(N - 1, j + 1); S[i + j * N] = (H[a + c * N] + H[b + c * N] + H[a + d * N] + H[b + d * N] + 4 * (H[i + c * N] + H[i + d * N] + H[a + j * N] + H[b + j * N]) + 16 * H[i + j * N]) / 36; }
  tick(0.93); await new Promise((r) => setTimeout(r, 0)); return new Island(S, W);
}

const cubic = (f) => [((-0.5 * f + 1) * f - 0.5) * f, (1.5 * f - 2.5) * f * f + 1, ((-1.5 * f + 2) * f + 0.5) * f, (0.5 * f - 0.5) * f * f];

export class Island {
  constructor(H, W) { this.H = H; this.wear = W; }
  // the same cubic interpolation as in the vertex shader, so that things stand on the ground
  at(x, z) {
    const u = clamp((x + SIZE / 2) / CELL - 0.5, 1, N - 3), v = clamp((z + SIZE / 2) / CELL - 0.5, 1, N - 3), i = u | 0, j = v | 0, a = cubic(u - i), b = cubic(v - j); let h = 0;
    for (let k = 0; k < 4; k++) { const q = i - 1 + (j - 1 + k) * N, H = this.H; h += b[k] * (H[q] * a[0] + H[q + 1] * a[1] + H[q + 2] * a[2] + H[q + 3] * a[3]); } return h;
  }
  normal(x, z, e = 4) { const a = this.at(x - e, z) - this.at(x + e, z), b = this.at(x, z - e) - this.at(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; }
}
