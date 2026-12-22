// Two people as jointed figures: rigid parts on a skeleton, posed by a few angles.
// The same skeleton serves 2004 (few corners) and today (many).
import { lerp, sat, smooth, clamp } from '../../resolution/js/math.js';

// ---------- 4 × 4 matrices, column-major ----------
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const move = (m, x, y, z) => mul(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const rx = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const ry = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const rz = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
export const at = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

// ---------- parts ----------
// rings from bottom to top or top to bottom: [y, half width in x, half width in z, x, colour]; ends are closed
class Part {
  constructor(n) { this.n = n; this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  loft(rows, o = {}) {
    const n = o.n || this.n, b = this.pos.length / 3, R = rows.map((r) => r.slice()), sg = Math.sign(R[R.length - 1][0] - R[0][0]) || 1;
    R.forEach(([y, a, c, x0 = 0, k], j) => {
      const p = R[Math.max(0, j - 1)], q = R[Math.min(R.length - 1, j + 1)], dy = (q[0] - p[0]) || 1e-3, sx = (q[1] - p[1]) / dy, sz = (q[2] - p[2]) / dy;
      for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, u = Math.cos(t), v = Math.sin(t); let e = [u * c + 1e-6, 0, v * a], l = Math.hypot(e[0], e[2]) || 1; e = [e[0] / l, -(u * u * sx + v * v * sz), e[2] / l]; l = Math.hypot(...e); const cut = o.cut ? o.cut(u, v, j) : 1; this.pos.push(x0 + u * a * cut, y, (o.z || 0) + v * c * cut); this.nor.push(e[0] / l, e[1] / l, e[2] / l); this.col.push(k[0] * 255, k[1] * 255, k[2] * 255, (o.glow || 0) * 255); }
    });
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const p = b + j * n + i, q = b + j * n + (i + 1) % n; if (sg > 0) this.idx.push(p, p + n, q, q, p + n, q + n); else this.idx.push(p, q, p + n, q, q + n, p + n); }
    for (const j of [0, R.length - 1]) { const c = this.pos.length / 3, r = R[j], up = (j ? 1 : -1) * sg; this.pos.push(r[3] || 0, r[0], o.z || 0); this.nor.push(0, up, 0); this.col.push(r[4][0] * 255, r[4][1] * 255, r[4][2] * 255, (o.glow || 0) * 255); for (let i = 0; i < n; i++) { const p = b + j * n + i, q = b + j * n + (i + 1) % n; if (up > 0) this.idx.push(c, q, p); else this.idx.push(c, p, q); } }
    return this;
  }
  // a rounded limb hanging down from the joint
  limb(L, a, b, k, k2 = k) { const cap = (r, y, s) => [0.35, 0.72, 0.94].map((f) => [y + s * r * Math.sqrt(1 - f * f), r * f, r * f, 0, s > 0 ? k : k2]); return this.loft([...cap(a, 0, 1), [0, a, a, 0, k], [-L * 0.5, lerp(a, b, 0.42), lerp(a, b, 0.42), 0, k], [-L, b, b, 0, k2], ...cap(b, -L, -1).reverse()]); }
  ball(c, r, k, o = {}) { const N = 7, rows = []; for (let j = 0; j <= N; j++) { const a = -Math.PI / 2 + Math.PI * (j + 0.15) / (N + 0.3); rows.push([c[1] + r[1] * Math.sin(a), r[0] * Math.cos(a), r[2] * Math.cos(a), c[0], k]); } return this.loft(rows, { z: c[2], ...o }); }
}

const SKIN = [0.80, 0.55, 0.42], SKIN2 = [0.78, 0.56, 0.46], AMBER = [0.86, 0.48, 0.09], AMB2 = [0.70, 0.36, 0.06], TEAL = [0.07, 0.42, 0.48], TEA2 = [0.05, 0.33, 0.39], NAVY = [0.09, 0.11, 0.18], GREY = [0.22, 0.22, 0.25], SHOE = [0.13, 0.08, 0.06], WHITE = [0.86, 0.86, 0.84], SILVER = [0.52, 0.48, 0.44], RED = [0.72, 0.10, 0.08], CREAM = [0.88, 0.80, 0.66], DARK = [0.05, 0.05, 0.07];

// who: 'him' or 'her'; n: corners per ring
export function people(who, n) {
  const him = who === 'him', C = him ? AMBER : TEAL, C2 = him ? AMB2 : TEA2, T = him ? GREY : NAVY, S = him ? SKIN2 : SKIN, k = him ? 1 : 0.93, P = () => new Part(n);
  const body = P().loft([[-0.30, 0.175 * k, 0.225 * k, -0.01, C2], [-0.27, 0.180 * k, 0.232 * k, -0.01, C2], [-0.10, 0.160 * k, 0.205 * k, 0, C], [0.05, 0.142 * k, 0.185 * k, 0, C], [0.10, 0.146 * k, 0.188 * k, 0, him ? C : C2], [0.24, 0.152 * k, 0.200 * k, 0.005, C], [0.38, 0.150 * k, 0.215 * k, 0.005, C], [0.46, 0.120 * k, 0.190 * k, 0, C], [0.515, 0.075, 0.105, 0, C], [0.53, 0.062, 0.075, 0, C2]]);
  // scarf for her, collar for him
  if (him) body.loft([[0.49, 0.092, 0.110, 0.01, C2], [0.53, 0.094, 0.108, 0.01, C2], [0.57, 0.082, 0.092, 0.005, C]]); else body.loft([[0.47, 0.100, 0.118, 0.01, RED], [0.50, 0.112, 0.126, 0.01, RED], [0.545, 0.104, 0.112, 0.01, RED], [0.57, 0.080, 0.086, 0.01, RED]]);
  const head = P(); head.loft([[-0.02, 0.052, 0.050, -0.005, S], [0.06, 0.050, 0.048, 0, S], [0.08, 0.055, 0.052, 0.005, S]]); head.loft([[0.045, 0.030, 0.034, 0.045, S], [0.062, 0.062, 0.055, 0.026, S], [0.095, 0.082, 0.068, 0.012, S], [0.14, 0.094, 0.076, 0.004, S], [0.19, 0.098, 0.079, 0, S], [0.235, 0.092, 0.075, -0.003, S], [0.27, 0.068, 0.056, -0.006, S], [0.285, 0.030, 0.026, -0.008, S]]); head.ball([0.103, 0.142, 0], [0.018, 0.022, 0.014], S); for (const s of [-1, 1]) { head.ball([0.088, 0.170, s * 0.032], [0.010, 0.011, 0.012], DARK); head.ball([-0.004, 0.150, s * 0.080], [0.018, 0.028, 0.010], S); }
  if (him) { head.ball([0.093, 0.112, 0], [0.018, 0.014, 0.036], WHITE); head.loft([[0.13, 0.055, 0.082, -0.050, WHITE], [0.17, 0.060, 0.086, -0.045, WHITE], [0.205, 0.062, 0.084, -0.040, WHITE]]);   // flat cap over white hair
    head.loft([[0.205, 0.108, 0.090, 0, GREY], [0.225, 0.114, 0.096, 0.004, GREY], [0.262, 0.112, 0.094, 0.002, GREY], [0.290, 0.082, 0.070, -0.004, GREY], [0.300, 0.030, 0.028, -0.006, GREY]]); head.loft([[0.205, 0.060, 0.070, 0.088, GREY], [0.220, 0.058, 0.068, 0.086, GREY]]); }
  else { head.loft([[0.075, 0.050, 0.074, -0.062, SILVER], [0.12, 0.068, 0.088, -0.044, SILVER], [0.17, 0.082, 0.092, -0.028, SILVER], [0.215, 0.098, 0.092, -0.014, SILVER], [0.255, 0.096, 0.086, -0.010, SILVER], [0.288, 0.066, 0.060, -0.010, SILVER], [0.302, 0.026, 0.024, -0.010, SILVER]]); head.ball([-0.118, 0.235, 0], [0.050, 0.050, 0.050], SILVER); }
  const arm = P().limb(0.29 * k, 0.062 * k, 0.048 * k, C), fore = P().limb(0.25 * k, 0.048 * k, 0.036 * k, C, C2), hand = P().ball([0, -0.045, 0], [0.038, 0.055, 0.026], S), thigh = P().limb(0.42 * k, 0.088 * k, 0.062 * k, T), shin = P().limb(0.41 * k, 0.060 * k, 0.045 * k, T);
  const foot = P().loft([[-0.085, 0.128, 0.044, 0.055, SHOE], [-0.050, 0.130, 0.046, 0.055, SHOE], [-0.015, 0.085, 0.044, 0.020, SHOE], [0.02, 0.050, 0.044, 0, SHOE]]);
  return { body, head, arm, fore, hand, thigh, shin, foot };
}
// the bar of light each of them plays with, and the square ball; one metre long, to be scaled
export const bar1 = () => { const p = new Part(4), W = [1, 0.97, 0.92]; const q = (x0, x1, h, d) => { const c = [[x0, -h, -d], [x1, -h, -d], [x1, h, -d], [x0, h, -d], [x0, -h, d], [x1, -h, d], [x1, h, d], [x0, h, d]]; for (const [f, nn] of [[[0, 3, 2, 1], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]], [[0, 1, 5, 4], [0, -1, 0]], [[3, 7, 6, 2], [0, 1, 0]], [[1, 2, 6, 5], [1, 0, 0]], [[0, 4, 7, 3], [-1, 0, 0]]]) { const b = p.pos.length / 3; for (const i of f) { p.pos.push(...c[i]); p.nor.push(...nn); p.col.push(W[0] * 255, W[1] * 255, W[2] * 255, 255); } p.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } }; q(-0.5, 0.5, 0.5, 0.5); return p; };

// ---------- poses ----------
// q: { p: feet, yaw: where the chest looks, hips: where the hips look, step: phase, go: 0 standing .. 1 running, stoop, look, nod, hands: 'free' | 'bar', reach, lift }
export function pose(who, q) {
  const him = who === 'him', k = him ? 1 : 0.93, a = q.step || 0, go = q.go || 0, H = 0.93 * k, out = [], put = (name, m) => out.push([name, m]);
  // legs first: the lower foot decides how high the hips are
  const legs = [-1, 1].map((s) => { const f = a + (s > 0 ? Math.PI : 0), swing = go * (0.62 * Math.sin(f)) + (1 - go) * s * 0.035, knee = go * (0.35 + 0.75 * Math.max(0, Math.cos(f)) ** 2) + (1 - go) * 0.10 + (q.crouch || 0) * 0.9; return { s, hip: swing + knee * 0.42, knee }; });
  const drop = Math.min(...legs.map((l) => { const y = Math.cos(l.hip) * 0.42 * k + Math.cos(l.hip - l.knee) * 0.41 * k + 0.085 * 1; return H - y; })), hy = H - drop - 0.005 + go * 0.03 * Math.abs(Math.sin(a)), I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const root = move(I, q.p[0], q.p[1] + hy, q.p[2]), hips = ry(root, q.hips ?? q.yaw), lean = -(0.05 + 0.10 * go + (q.stoop || 0) + (q.crouch || 0) * 0.35);
  for (const l of legs) { const t = rz(move(hips, 0, -0.02, l.s * 0.095 * k), l.hip), sh = rz(move(t, 0, -0.42 * k, 0), -l.knee); put('thigh', t); put('shin', sh); put('foot', rz(move(sh, 0, -0.41 * k, 0), l.knee - l.hip * (1 - 0.5 * go))); }
  const chest = rz(ry(move(root, 0, 0.04, 0), q.yaw), lean + 0.012 * Math.sin((q.t || 0) * 1.6 + (him ? 0 : 2))), sc = him ? 1 : 0.94; put('body', move(chest, 0, 0.20 * sc, 0));
  const top = move(chest, 0, 0.73 * sc, 0); put('head', rz(ry(move(top, 0.01, 0, 0), q.look || 0), -lean * 0.8 + (q.nod || 0)));
  let grip = null; for (const s of [-1, 1]) {
    const sh = move(chest, 0, 0.62 * sc, s * 0.215 * k), bar = q.hands === 'bar' ? 1 : 0, f = a + (s > 0 ? 0 : Math.PI), sw = lerp(0.10 + go * 0.55 * Math.sin(f), 0.62 + 0.55 * (q.reach || 0) + (q.lift || 0), bar), el = lerp(0.20 + go * 0.95, 1.15 - 0.85 * (q.reach || 0), bar);
    const w = q.wave && s === 1 ? q.wave : 0, u = rz(rx(sh, -s * lerp(0.10, 0.06, bar) - s * w * 2.5), lerp(sw, 0.1, w)), fo = rz(rx(move(u, 0, -0.29 * k, 0), s * w * 0.35 * Math.sin((q.t || 0) * 7)), lerp(el, 0.25, w)), h = move(fo, 0, -0.25 * k, 0); put('arm', u); put('fore', fo); put('hand', h); const g = at(h, [0, -0.06, 0]); grip = grip ? grip.map((v, i) => (v + g[i]) / 2) : g;
  }
  return { parts: out, grip, head: at(top, [0, 0.15, 0]), top: at(top, [0, 0.32, 0]) };
}
// a box of light along the player's shoulders (or any direction yaw)
export const barAt = (g, yaw, len, th) => { const m = ry(move([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], ...g), yaw); return mul(m, [len, 0, 0, 0, 0, th, 0, 0, 0, 0, th, 0, 0, 0, 0, 1]); };
