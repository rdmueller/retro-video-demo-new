// The land of act 4. One analytic height function describes everything: a
// lake basin, an eroded mountain range in the west (where the sun will set),
// a hillside with the dungeon exit, a ledge to leap from, a cliff to land
// on and a hill for the far tower. Like the levels of acts 1 and 2, the land
// is shaped around the hero's journey.
import { clamp, lerp, sstep, erodedFbm, fbm, rng } from '../../lib/util.js';

export const SIZE = 8192, HALF = SIZE / 2, N = 1024;
export const CLIFF = { x: 560, z: 140, h: 150 };
export const TOWER = { x: -720, z: -260, h: 96 };
export const DOOR = { x: 1425, z: 555, h: 244 };
export const LEDGE = { x: 1300, z: 480, h: 224 };
export const TRAIL = [[DOOR.x, DOOR.z], [1388, 546], [1342, 512], [LEDGE.x, LEDGE.z]];
const TRAIL_LEN = [];
let TRAIL_TOTAL = 0;
for (let i = 0; i < TRAIL.length - 1; i++) { const l = Math.hypot(TRAIL[i + 1][0] - TRAIL[i][0], TRAIL[i + 1][1] - TRAIL[i][1]); TRAIL_LEN.push(l); TRAIL_TOTAL += l; }
export const TRAIL_LENGTH = TRAIL_TOTAL;

// point on the trail at arc length s -> [x, z, height]
export function trailAt(s) {
  s = clamp(s, 0, TRAIL_TOTAL);
  const hgt = lerp(DOOR.h, LEDGE.h, sstep(0, TRAIL_TOTAL, s));
  let acc = s;
  for (let i = 0; i < TRAIL_LEN.length; i++) {
    if (acc <= TRAIL_LEN[i] || i === TRAIL_LEN.length - 1) { const f = acc / TRAIL_LEN[i]; return [lerp(TRAIL[i][0], TRAIL[i + 1][0], f), lerp(TRAIL[i][1], TRAIL[i + 1][1], f), hgt]; }
    acc -= TRAIL_LEN[i];
  }
  return [LEDGE.x, LEDGE.z, LEDGE.h];
}
// distance to the trail and arc length of the nearest point
const TD = [0, 0];
function trailDist(x, z) {
  let best = 1e9, bs = 0, acc = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const ax = TRAIL[i][0], az = TRAIL[i][1], bx = TRAIL[i + 1][0] - ax, bz = TRAIL[i + 1][1] - az;
    const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    const d = Math.hypot(x - ax - bx * t, z - az - bz * t);
    if (d < best) { best = d; bs = acc + t * TRAIL_LEN[i]; }
    acc += TRAIL_LEN[i];
  }
  TD[0] = best; TD[1] = bs;
  return TD;
}
const LD = (() => { const n = TRAIL.length; const dx = TRAIL[n - 1][0] - TRAIL[n - 2][0], dz = TRAIL[n - 1][1] - TRAIL[n - 2][1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();

export function heightAt(x, z) {
  // --- eroded base relief, growing into a mountain range in the west and north
  const b = erodedFbm(x / 1900 + 3.71, z / 1900 - 1.23, 9, 7);
  const r = Math.hypot(x, z);
  const far = sstep(700, 3000, r);
  const dir = Math.max(sstep(200, -2600, x), sstep(400, -2800, z) * 0.6);
  let h = (b - 0.4) * (240 + 1550 * far * (0.28 + 0.72 * dir)) + 30 * far + 52;
  h += (fbm(x / 260, z / 260, 4, 31) - 0.5) * 36;
  // --- the lake basin
  const lw = Math.hypot(x * 0.9, z * 1.1) + (fbm(x / 300 + 5, z / 300, 3, 41) - 0.5) * 170;
  h = lerp(h, -28 - 26 * sstep(320, 0, lw), sstep(700, 230, lw) * 0.96);
  // --- the hill of the far tower
  const dt = Math.hypot(x - TOWER.x, z - TOWER.z);
  h = lerp(h, TOWER.h + (fbm(x / 50, z / 50, 3, 45) - 0.5) * 8, sstep(230, 50, dt));
  // --- the hillside where the journey through 3D begins
  const ds = Math.hypot(x - 1372, z - 522);
  h = lerp(h, 232 + (fbm(x / 90, z / 90, 3, 51) - 0.5) * 18, sstep(400, 120, ds) * 0.9);
  // a rock face behind the dungeon door
  h += 38 * Math.exp(-((x - DOOR.x - 19) ** 2 + (z - DOOR.z - 6) ** 2) / (2 * 15 * 15));
  // the trail: a graded path from the door to the ledge (nothing is flattened behind the door)
  const td = trailDist(x, z);
  const front = sstep(-1, 5, (x - DOOR.x) * -0.972 + (z - DOOR.z) * -0.236);
  if (td[0] < 30) h = lerp(h, lerp(DOOR.h, LEDGE.h, sstep(0, TRAIL_TOTAL, td[1])), sstep(28, 5, td[0]) * front);
  // the land falls away beyond the ledge
  const px = (x - LEDGE.x) * LD[0] + (z - LEDGE.z) * LD[1], lat = Math.abs((x - LEDGE.x) * LD[1] - (z - LEDGE.z) * LD[0]);
  h -= 75 * sstep(1.5, 46, px) * sstep(170, 50, lat);
  // --- the cliff above the lake: flat on top, sheer towards the water
  const cx = x - CLIFF.x, cz = z - CLIFF.z, cr = Math.hypot(cx, cz * 0.82);
  if (cr < 180) {
    const west = clamp(-cx / (cr + 1e-3), 0, 1);
    const edge = lerp(96, 60, west), fall = lerp(72, 9, west * west);
    h = lerp(h, CLIFF.h + (fbm(x / 40, z / 40, 3, 61) - 0.5) * 3, sstep(edge + fall, edge, cr));
  }
  return h;
}

export function forestAt(x, z, h, slope) {
  let f = sstep(0.34, 0.5, fbm(x / 420 + 9, z / 420 - 4, 4, 71));
  f = Math.max(f, 0.8 * sstep(0.46, 0.6, fbm(x / 130, z / 130, 3, 73)));
  f *= sstep(3, 14, h) * (1 - sstep(360, 500, h)) * (1 - sstep(0.75, 1.15, slope));
  const td = trailDist(x, z);
  f *= sstep(9, 22, td[0]);
  f *= sstep(105, 135, Math.hypot(x - CLIFF.x, z - CLIFF.z));
  f *= sstep(34, 70, Math.hypot(x - TOWER.x, z - TOWER.z));
  return f;
}

// Bakes the land into arrays the GPU can sample.
export class Land {
  constructor() {
    this.h = new Float32Array(N * N);
    this.aux = new Uint8Array(N * N * 4);       // normal.x, normal.z, ambient occlusion, forest
  }
  async bake(onProgress, yieldFn) {
    const h = this.h;
    for (let j = 0; j < N; j++) {
      const z = (j + 0.5) / N * SIZE - HALF;
      for (let i = 0; i < N; i++) h[j * N + i] = heightAt((i + 0.5) / N * SIZE - HALF, z);
      if (j % 48 === 47) { onProgress?.(j / N * 0.8); await yieldFn?.(); }
    }
    // occlusion from a blurred copy of the heights: valleys are darker than ridges
    const R = 5, tmp = new Float32Array(N * N), blur = new Float32Array(N * N);
    for (let j = 0; j < N; j++) { let s = 0; for (let i = -R; i <= R; i++) s += h[j * N + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { tmp[j * N + i] = s / (2 * R + 1); s += h[j * N + Math.min(N - 1, i + R + 1)] - h[j * N + Math.max(0, i - R)]; } }
    for (let i = 0; i < N; i++) { let s = 0; for (let j = -R; j <= R; j++) s += tmp[clamp(j, 0, N - 1) * N + i]; for (let j = 0; j < N; j++) { blur[j * N + i] = s / (2 * R + 1); s += tmp[Math.min(N - 1, j + R + 1) * N + i] - tmp[Math.max(0, j - R) * N + i]; } }
    onProgress?.(0.86); await yieldFn?.();
    const cell = SIZE / N, a = this.aux;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const hx = (h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)]) / (2 * cell);
      const hz = (h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i]) / (2 * cell);
      const l = Math.hypot(hx, 1, hz);
      a[k * 4] = clamp(Math.round((-hx / l) * 127.5 + 127.5), 0, 255);
      a[k * 4 + 1] = clamp(Math.round((-hz / l) * 127.5 + 127.5), 0, 255);
      a[k * 4 + 2] = clamp(Math.round((1 - clamp((blur[k] - h[k]) / 70, 0, 0.75)) * 255), 0, 255);
      const x = (i + 0.5) * cell - HALF, z = (j + 0.5) * cell - HALF;
      a[k * 4 + 3] = Math.round(forestAt(x, z, h[k], Math.hypot(hx, hz)) * 255);
    }
    onProgress?.(1);
  }
  // bilinear height lookup
  at(x, z) {
    const fx = clamp((x + HALF) / SIZE * N - 0.5, 0, N - 1.001), fz = clamp((z + HALF) / SIZE * N - 0.5, 0, N - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = this.h;
    return lerp(lerp(h[j * N + i], h[j * N + i + 1], u), lerp(h[(j + 1) * N + i], h[(j + 1) * N + i + 1], u), v);
  }
  auxAt(x, z, c) {
    const i = clamp(Math.floor((x + HALF) / SIZE * N), 0, N - 1), j = clamp(Math.floor((z + HALF) / SIZE * N), 0, N - 1);
    return this.aux[(j * N + i) * 4 + c] / 255;
  }
  slopeAt(x, z) { const e = 6; return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }

  // Tree positions: a jittered grid thinned by the forest mask. Sorted by
  // distance to the action, so earlier eras can simply draw fewer of them.
  trees(maxCount = 52000) {
    const R = rng(2020), out = [];
    const cx = 900, cz = 320;
    const add = (x0, x1, z0, z1, step, skip) => {
      for (let z = z0; z < z1; z += step) for (let x = x0; x < x1; x += step) {
        const px = x + (R() - 0.5) * step * 0.9, pz = z + (R() - 0.5) * step * 0.9;
        if (skip && skip(px, pz)) { R(); R(); R(); continue; }
        const f = this.auxAt(px, pz, 3), k = R(), s = R(), v = R();
        if (k > f * 0.92 + (f > 0.02 ? 0.012 : 0)) continue;
        const y = this.at(px, pz);
        if (y < 1.5) continue;
        out.push({ x: px, y, z: pz, s: 0.75 + s * 0.6, v, d: Math.hypot(px - cx, pz - cz) });
      }
    };
    const near = (x, z) => Math.abs(x - cx) < 1300 && Math.abs(z - cz) < 1100;
    add(cx - 1300, cx + 1300, cz - 1100, cz + 1100, 11, null);
    add(-3600, 3200, -3400, 3000, 26, near);
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, maxCount);
  }
}
