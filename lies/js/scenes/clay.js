// The monster of the dungeon: a figure made of clay, in two poses, and the pictures taken of it from eight sides.
import { Shape } from '../gfx/little.js';
import { hash } from '../../../resolution/js/math.js';

const CLAY = [0.74, 0.40, 0.25], DARK = [0.54, 0.28, 0.18], BONE = [0.93, 0.87, 0.72], EYE = [1.0, 0.82, 0.12], MOUTH = [0.22, 0.05, 0.05];
// feet at the origin, one unit high, looks towards +z; pose 0 and 1 are the two halves of a step
export function figure(pose) {
  const s = new Shape(), w = pose ? -1 : 1; let n = 0; const clay = (c, k = 0.10) => (u) => { const q = 1 - k + 2 * k * hash(Math.round(u[0] * 6), Math.round(u[1] * 6), Math.round(u[2] * 6) + n); return c.map((v) => v * q); }, blob = (p, r, c = CLAY, a = 12, b = 9) => { n++; s.blob(p, r, clay(c), a, b); };
  for (const q of [-1, 1]) {
    const f = q * w * 0.10; blob([q * 0.17, 0.065, 0.06 + f], [0.115, 0.07, 0.17], DARK); blob([q * 0.17, 0.23, f * 0.6], [0.115, 0.18, 0.13]); for (const e of [-1, 0, 1]) blob([q * 0.17 + e * 0.06, 0.045, 0.22 + f], [0.022, 0.026, 0.05], BONE, 6, 5);
    const g = -q * w * 0.10; blob([q * 0.35, 0.66, 0.0], [0.15, 0.15, 0.14]); blob([q * 0.43, 0.48, 0.06 + g * 0.6], [0.10, 0.17, 0.11]); blob([q * 0.44, 0.32, 0.15 + g], [0.10, 0.10, 0.11], DARK); for (const e of [-1, 0, 1]) blob([q * 0.44 + e * 0.05, 0.25, 0.23 + g], [0.018, 0.055, 0.022], BONE, 6, 5);
    // horns, bent outwards and up
    for (let i = 0; i < 10; i++) { const u = i / 9; blob([q * (0.15 + 0.20 * u - 0.05 * u * u), 0.93 + 0.17 * u * u, 0.04 - 0.05 * u], [0.055 * (1 - u * 0.75), 0.055 * (1 - u * 0.6), 0.055 * (1 - u * 0.75)], BONE, 8, 6); }
    blob([q * 0.095, 0.845, 0.255], [0.050, 0.040, 0.035], EYE, 8, 6); blob([q * 0.090, 0.845, 0.288], [0.016, 0.026, 0.010], [0.08, 0.03, 0.03], 6, 5); blob([q * 0.10, 0.892, 0.235], [0.085, 0.026, 0.05], DARK, 8, 6);
  }
  blob([0, 0.46, 0.02], [0.29, 0.25, 0.24], [0.82, 0.50, 0.32], 16, 11); blob([0, 0.63, -0.03], [0.34, 0.20, 0.23], CLAY, 16, 11); blob([0, 0.82, 0.08], [0.225, 0.165, 0.20], CLAY, 16, 11); blob([0, 0.715, 0.15], [0.19, 0.085, 0.16], CLAY, 14, 9); blob([0, 0.752, 0.235], [0.145, 0.030, 0.085], MOUTH, 12, 7); for (let i = -3; i <= 3; i++) if (i) blob([i * 0.038, 0.752 + (i % 2 ? 0.016 : -0.012), 0.315 - Math.abs(i) * 0.012], [0.014, 0.024, 0.012], BONE, 6, 5);
  for (let i = 0; i < 4; i++) blob([0, 0.90 - i * 0.15, -0.16 - 0.05 * Math.sin(i)], [0.035, 0.065, 0.055], BONE, 7, 6); for (let k = 0; k < 10; k++) { const i = k * 0.56; blob([0.05 * i * (1 + 0.15 * i) + 0.02 * w, 0.36 - i * 0.055 + 0.006 * i * i, -0.20 - i * 0.065], [0.10 - i * 0.013, 0.095 - i * 0.012, 0.085 - i * 0.006], k % 2 ? DARK : CLAY, 8, 6); }
  return s;
}
// ---------- the photographs: turned by 45 degrees each time, small and with few colours ----------
export const SW = 62, SH = 62, SCALE = 52;
function photo(v, turn) {
  const d = new Uint8Array(SW * SH * 4), z = new Float32Array(SW * SH).fill(-1e9), c = Math.cos(turn), s = Math.sin(turn), pc = Math.cos(0.12), ps = Math.sin(0.12), P = (i) => { const x = v[i] * c + v[i + 2] * s, e = -v[i] * s + v[i + 2] * c; return [SW / 2 + x * SCALE, SH - 4 - (v[i + 1] * pc - e * ps) * SCALE, e * pc + v[i + 1] * ps]; };
  for (let i = 0; i < v.length; i += 36) {
    const a = P(i), b = P(i + 12), q = P(i + 24), A = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); if (Math.abs(A) < 1e-6) continue; const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], q[0]))), x1 = Math.min(SW - 1, Math.ceil(Math.max(a[0], b[0], q[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], q[1]))), y1 = Math.min(SH - 1, Math.ceil(Math.max(a[1], b[1], q[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5, Y = y + 0.5, w1 = ((X - a[0]) * (q[1] - a[1]) - (Y - a[1]) * (q[0] - a[0])) / A, w2 = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / A, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const e = w0 * a[2] + w1 * b[2] + w2 * q[2], o = x + y * SW; if (e <= z[o]) continue; z[o] = e; const m = (k) => w0 * v[i + k] + w1 * v[i + 12 + k] + w2 * v[i + 24 + k], nx = m(3), ny = m(4), nz = m(5), rx = nx * c + nz * s, rz = -nx * s + nz * c, l = 0.46 + 0.72 * Math.max(0, rx * -0.42 + ny * 0.62 + rz * 0.66); for (let k = 0; k < 3; k++) d[o * 4 + k] = Math.min(255, Math.round(m(8 + k) * l * 255 / 20) * 20); d[o * 4 + 3] = 255; }
  }
  return { w: SW, h: SH, d };
}
let memo = null;
// views[pose][side]: side 0 shows the front, every further one has been turned by 45 degrees
export const pictures = () => (memo ||= [0, 1].map((p) => { const v = figure(p).v; return Array.from({ length: 8 }, (_, i) => photo(v, i * Math.PI / 4)); }));
