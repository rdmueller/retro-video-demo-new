// Shared maths: deterministic randomness, easing and noise.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));           // 0..1 progress of t inside [a, b]
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const sstep = (a, b, x) => smooth((x - a) / (b - a));
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (t) => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mod = (a, n) => ((a % n) + n) % n;

// Integer lattice hash -> [0, 1)
export function hash2(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, oct = 4, s = 0) {
  let amp = 0.5, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(x, y, s + i * 19);
    norm += amp; amp *= 0.5;
    const nx = 1.6 * x - 1.2 * y, ny = 1.2 * x + 1.6 * y; x = nx; y = ny;
  }
  return sum / norm;
}

// Value noise with analytic derivatives: returns [value, d/dx, d/dy]
const ND = [0, 0, 0];
export function noised(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const dux = 30 * fx * fx * (fx * (fx - 2) + 1), duy = 30 * fy * fy * (fy * (fy - 2) + 1);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  const k = a - b - c + d;
  ND[0] = a + (b - a) * ux + (c - a) * uy + k * ux * uy;
  ND[1] = dux * ((b - a) + k * uy);
  ND[2] = duy * ((c - a) + k * ux);
  return ND;
}

// "Eroded" fractal terrain: each octave is damped where the slope is already
// steep, which carves ridges and valleys without simulating erosion.
export function erodedFbm(x, y, oct = 9, s = 0) {
  let a = 0, b = 1, dx = 0, dy = 0;
  for (let i = 0; i < oct; i++) {
    const n = noised(x, y, s + i);
    dx += n[1]; dy += n[2];
    a += (b * n[0]) / (1 + dx * dx + dy * dy);
    b *= 0.5;
    const nx = 1.6 * x - 1.2 * y, ny = 1.2 * x + 1.6 * y; x = nx; y = ny;
  }
  return a;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Smooth interpolation through keyframes [[t, v], ...]; v is a number or array.
export function keys(k, t, ease = smooth) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    if (t <= k[i + 1][0]) {
      const p = ease((t - k[i][0]) / (k[i + 1][0] - k[i][0]));
      const a = k[i][1], b = k[i + 1][1];
      return Array.isArray(a) ? a.map((v, j) => v + (b[j] - v) * p) : a + (b - a) * p;
    }
  }
  return k[k.length - 1][1];
}

// Catmull-Rom style Hermite spline through timed keys [{t, v:[...]}] (C1 continuous).
export function spline(k, t, out = []) {
  const n = k.length;
  if (t <= k[0].t) { for (let d = 0; d < k[0].v.length; d++) out[d] = k[0].v[d]; return out; }
  if (t >= k[n - 1].t) { for (let d = 0; d < k[n - 1].v.length; d++) out[d] = k[n - 1].v[d]; return out; }
  let i = 0;
  while (i < n - 2 && t > k[i + 1].t) i++;
  const k0 = k[Math.max(0, i - 1)], k1 = k[i], k2 = k[i + 1], k3 = k[Math.min(n - 1, i + 2)];
  const dt = k2.t - k1.t, u = (t - k1.t) / dt, u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  for (let d = 0; d < k1.v.length; d++) {
    const m1 = ((k2.v[d] - k0.v[d]) / Math.max(1e-4, k2.t - k0.t)) * dt;
    const m2 = ((k3.v[d] - k1.v[d]) / Math.max(1e-4, k3.t - k1.t)) * dt;
    out[d] = h00 * k1.v[d] + h10 * m1 + h01 * k2.v[d] + h11 * m2;
  }
  return out;
}
