// A tileable water surface: the sum of many small waves, stored as slope (xy) and height (z).
import { texture } from './gl.js';
import { rng } from '../math.js';

export function waveTexture(gl, n = 256) {
  const r = rng(7), W = [], d = new Float32Array(n * n * 4);
  for (let i = 0; i < 46; i++) { const a = r() * 6.2831853, k = 2 + 22 * Math.pow(r(), 1.7), kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), kk = Math.hypot(kx, ky); if (!kk) continue; W.push([kx * 6.2831853 / n, ky * 6.2831853 / n, r() * 6.2831853, 0.36 / Math.pow(kk, 0.35), kx / kk, ky / kk]); }
  const s = 1 / Math.sqrt(W.length) * 1.9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let gx = 0, gy = 0, h = 0; for (const w of W) { const p = w[0] * x + w[1] * y + w[2], c = Math.cos(p); gx += c * w[3] * w[4]; gy += c * w[3] * w[5]; h += Math.sin(p) * w[3]; } const o = (y * n + x) * 4; d[o] = gx * s; d[o + 1] = gy * s; d[o + 2] = h * s; d[o + 3] = 1; }
  return texture(gl, n, n, 'rgba16f', { data: d, type: 'float', gen: true, wrap: 'repeat' });
}
