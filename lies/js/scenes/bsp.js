// The dungeon of 1993: a flat plan of lines, cut in two again and again until every piece is convex,
// and a painter that walks through the pieces from near to far and stops when every column is full.
import { hash, clamp } from '../../../resolution/js/math.js';

// sectors: floor, ceiling (null: open sky), light, texture of wall, floor, ceiling
export const SECT = [
  { f: 0, c: 160, l: 0.82, w: 0, a: 4, b: 5 }, { f: 16, c: 176, l: 0.78, w: 1, a: 4, b: 5 }, { f: 32, c: 176, l: 0.78, w: 1, a: 4, b: 5 }, { f: 48, c: 176, l: 0.78, w: 1, a: 4, b: 5 },
  { f: 64, c: 224, l: 0.90, w: 2, a: 6, b: 5 }, { f: -40, c: 224, l: 1.0, w: 0, a: 7, b: 5 }, { f: 64, c: 144, l: 0.46, w: 1, a: 4, b: 5 }, { f: 48, c: 192, l: 0.36, w: 0, a: 4, b: 5 }, { f: 72, c: 136, l: 1.0, w: 3, a: 6, b: 5 }, { f: 48, c: 144, l: 0.62, w: 1, a: 4, b: 5 }, { f: 32, c: 272, l: 1.0, w: 0, a: 8, b: null }, { f: 16, c: 144, l: 0.66, w: 1, a: 4, b: 5 },
];
// every loop has its sector on the right-hand side
const R = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]], flip = (p) => p.slice().reverse();
const LOOPS = [
  [0, [[0, 0], [0, 320], [128, 320], [192, 320], [320, 320], [320, 224], [320, 96], [320, 0]]], [0, flip(R(100, 76, 140, 116))], [0, flip(R(100, 204, 140, 244))],
  [1, R(320, 96, 352, 224)], [2, R(352, 96, 384, 224)], [3, R(384, 96, 416, 224)],
  [4, [[416, 32], [416, 96], [416, 224], [416, 352], [544, 352], [608, 352], [736, 352], [736, 32]]], [4, flip(R(512, 96, 672, 224))], [5, R(512, 96, 672, 224)],
  [6, R(544, 352, 608, 544)], [7, [[416, 544], [416, 608], [416, 736], [416, 800], [800, 800], [800, 704], [800, 640], [800, 544], [608, 544], [544, 544]]], [7, flip(R(620, 640, 660, 680))], [8, R(800, 640, 864, 704)],
  [9, R(288, 608, 416, 736)], [10, [[0, 480], [0, 800], [288, 800], [288, 736], [288, 608], [288, 480], [192, 480], [128, 480]]], [11, R(128, 320, 192, 480)],
];
export const BOX = [0, 0, 864, 800];
export const LINES = []; { const seen = new Map(); for (const [s, p] of LOOPS) p.forEach((a, i) => { const b = p[(i + 1) % p.length], other = seen.get(`${b}|${a}`); if (other) { other.back = s; return; } const l = { a, b, front: s, back: -1 }; seen.set(`${a}|${b}`, l); LINES.push(l); }); }

// ---------- the cuts ----------
const side = (p, d, q) => d[0] * (q[1] - p[1]) - d[1] * (q[0] - p[0]);            // > 0: left of the line
let count = 0; export const NODES = [], LEAVES = [];
const clipPoly = (P, p, d, sgn) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = side(p, d, a) * sgn, y = side(p, d, b) * sgn; if (x >= -1e-6) o.push(a); if ((x > 1e-6 && y < -1e-6) || (x < -1e-6 && y > 1e-6)) { const k = x / (x - y); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return o; };
function split(segs, p, d) { const r = [], l = []; let cuts = 0; for (const s of segs) { const x = side(p, d, s.a), y = side(p, d, s.b), e = 0.01 * Math.hypot(...d); if (Math.abs(x) < e && Math.abs(y) < e) ((s.b[0] - s.a[0]) * d[0] + (s.b[1] - s.a[1]) * d[1] > 0 ? r : l).push(s); else if (x <= e && y <= e) r.push(s); else if (x >= -e && y >= -e) l.push(s); else { cuts++; const k = x / (x - y), m = [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k], A = { ...s, b: m }, B = { ...s, a: m, u: s.u + Math.hypot(m[0] - s.a[0], m[1] - s.a[1]) }; if (x < 0) { r.push(A); l.push(B); } else { l.push(A); r.push(B); } } } return [r, l, cuts]; }
function build(segs, poly, depth, path) {
  let best = null, m = 1e9; for (const s of segs) { const d = [s.b[0] - s.a[0], s.b[1] - s.a[1]], [r, l, c] = split(segs, s.a, d); if (!l.length || !r.length) continue; const v = Math.abs(r.length - l.length) + c * 5; if (v < m) { m = v; best = { p: s.a, d, r, l }; } }
  if (!best) { let P = poly; for (const s of segs) P = clipPoly(P, s.a, [s.b[0] - s.a[0], s.b[1] - s.a[1]], -1); const leaf = { leaf: true, id: LEAVES.length, segs, sector: segs[0].front, poly: P, path }; LEAVES.push(leaf); return leaf; }
  const n = { id: count++, p: best.p, d: best.d, depth, path, poly }; NODES.push(n); const h = Math.hypot(...best.d), nx = best.d[1] / h, ny = -best.d[0] / h; n.n = [nx, ny]; n.right = build(best.r, clipPoly(poly, best.p, best.d, -1), depth + 1, [...path, [nx, ny, 1]]); n.left = build(best.l, clipPoly(poly, best.p, best.d, 1), depth + 1, [...path, [nx, ny, -1]]); return n;
}
const SEGS = []; for (const l of LINES) { const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]); SEGS.push({ a: l.a, b: l.b, front: l.front, back: l.back, u: 0, len }); if (l.back >= 0) SEGS.push({ a: l.b, b: l.a, front: l.back, back: l.front, u: 0, len }); }
export const ROOT = build(SEGS, [[-40, -40], [-40, 840], [904, 840], [904, -40]], 0, []); export const sectorAt = (x, y) => { let n = ROOT; while (!n.leaf) n = side(n.p, n.d, [x, y]) <= 0 ? n.right : n.left; return n.sector; };

// ---------- textures, 64 x 64 ----------
const TEX = (() => {
  const mk = (f) => { const t = new Uint8Array(64 * 64 * 3); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = f(x, y); for (let k = 0; k < 3; k++) t[(x + y * 64) * 3 + k] = clamp(Math.round(c[k]), 0, 255); } return t; }, n = (x, y, s = 0) => hash(x, y, s) - 0.5, m = (c, k, a = 0) => [c[0] * k + a, c[1] * k + a, c[2] * k + a];
  return [
    mk((x, y) => { const r = y >> 4, u = (x + (r & 1) * 16) & 31, e = u === 0 || (y & 15) === 0, h = 0.86 + 0.22 * hash((x + (r & 1) * 16) >> 5, r, 3), hi = u === 1 || (y & 15) === 1 ? 1.16 : 1; return m([142, 116, 88], e ? 0.45 : h * hi, n(x >> 1, y >> 1) * 22); }),
    mk((x, y) => { const e = x % 32 < 2 || y % 64 < 3, b = (x % 32 === 6 || x % 32 === 27) && (y % 16 === 6), g = 0.9 + 0.1 * Math.sin(x % 32 / 32 * 3.14); return m([112, 118, 128], e ? 0.5 : b ? 1.5 : g, n(x, y >> 3) * 14); }),
    mk((x, y) => { const band = y > 20 && y < 30, e = x % 32 < 2 || y < 3 || y === 20 || y === 30; return band ? (x % 16 < 11 ? [205, 120, 40].map((v) => v + n(x, y) * 20) : [40, 32, 30]) : m([96, 100, 92], e ? 0.5 : 1, n(x >> 1, y >> 1, 4) * 18); }),
    mk((x, y) => (x % 16 < 2 || y % 16 < 2 ? [70, 74, 86] : (x >> 4) + (y >> 4) & 1 ? [250, 214, 120] : [255, 160, 60])),
    mk((x, y) => { const e = x % 32 === 0 || y % 32 === 0; return m([106, 92, 78], e ? 0.55 : 0.9 + 0.12 * (((x >> 5) + (y >> 5)) & 1), n(x >> 1, y >> 1, 7) * 26); }),
    mk((x, y) => { const e = x % 64 < 2 || y % 64 < 2, l = x > 24 && x < 40 && y > 10 && y < 54; return l ? [212, 206, 180] : m([84, 82, 88], e ? 0.5 : 1, n(x, y, 8) * 14); }),
    mk((x, y) => { const e = (x + y) % 16 === 0 || (x - y + 64) % 16 === 0; return m([110, 116, 126], e ? 1.25 : 0.86, n(x >> 1, y >> 1, 9) * 14); }),
    mk((x, y) => { const v = Math.sin(x * 0.196 + 2 * Math.sin(y * 0.098)) + Math.sin(y * 0.196 + 2 * Math.sin(x * 0.098 + 1)); return v > 0.9 ? [190, 255, 90] : v > 0 ? [98, 206, 44] : [52, 140, 30]; }),
    mk((x, y) => m([96, 124, 70], 0.86 + 0.2 * hash(x >> 2, y >> 2, 11), n(x, y, 12) * 34)),
  ];
})();
// things that stand about: a lamp, a can of poison, a guard. Always turned to the viewer
const thing = (w, h, f) => { const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f((x + 0.5) / w * 2 - 1, 1 - (y + 0.5) / h, x, y); if (c) { d.set(c, (x + y * w) * 4); d[(x + y * w) * 4 + 3] = 255; } } return { w, h, d }; };
const LAMP = thing(16, 56, (u, v) => { const r = Math.abs(u); return v > 0.80 ? ((u / 0.95) ** 2 + ((v - 0.89) / 0.11) ** 2 < 1 ? [255, 244, 190] : null) : v < 0.07 ? (r < 0.8 ? [70, 66, 60] : null) : r < 0.22 ? [120 - u * 200, 112 - u * 190, 98 - u * 160] : null; });
const CAN = thing(24, 32, (u, v) => (Math.abs(u) > 0.95 || (v > 0.93 && Math.abs(u) > 0.8) ? null : v > 0.86 ? [130, 236, 60] : (v > 0.60 && v < 0.66) || (v > 0.24 && v < 0.30) ? [60, 60, 66] : [Math.max(40, 128 - 90 * (u + 0.2) ** 2 - 40 * u), Math.max(40, 128 - 90 * (u + 0.2) ** 2 - 40 * u), Math.max(46, 140 - 90 * (u + 0.2) ** 2 - 40 * u)]));
const GUARD = thing(40, 56, (u, v, x, y) => { const E = (a, b, p, q) => ((u - a) / p) ** 2 + ((v - b) / q) ** 2, horn = Math.abs(Math.abs(u) - 0.34 - (v - 0.86) * 1.2) < 0.10 - (v - 0.86) * 0.5 && v > 0.84 && v < 0.99; if (horn) return [232, 222, 196]; let k = 0, c = null; const add = (e, col) => { if (e < 1) { c = col; k = 1 - e; } }; add(E(-0.30, 0.16, 0.20, 0.19), [122, 58, 40]); add(E(0.30, 0.16, 0.20, 0.19), [122, 58, 40]); add(E(-0.70, 0.46, 0.17, 0.24), [146, 70, 46]); add(E(0.70, 0.46, 0.17, 0.24), [146, 70, 46]); add(E(0, 0.48, 0.56, 0.28), [160, 78, 50]); add(E(0, 0.80, 0.36, 0.15), [170, 86, 54]); if (!c) return null; if (E(-0.14, 0.82, 0.08, 0.028) < 1 || E(0.14, 0.82, 0.08, 0.028) < 1) return [255, 236, 80]; if (v > 0.70 && v < 0.735 && Math.abs(u) < 0.17) return x % 2 ? [250, 240, 220] : [60, 16, 14]; const s = 0.62 + 0.5 * Math.sqrt(k) - u * 0.18 + (hash(x, y, 5) - 0.5) * 0.12; return c.map((q) => clamp(q * s, 0, 255)); });
export const THINGS = [[40, 40, LAMP], [40, 280, LAMP], [448, 320, LAMP], [704, 64, LAMP], [700, 320, CAN], [672, 326, CAN], [450, 66, CAN], [690, 164, GUARD], [740, 740, GUARD], [470, 760, GUARD], [832, 672, LAMP], [60, 740, LAMP], [230, 520, CAN]];

export const VW = 320, VH = 168;
export class Dungeon {
  constructor() { this.px = new Uint8Array(VW * VH * 4); this.z = new Float32Array(VW * VH); this.top = new Int16Array(VW); this.bot = new Int16Array(VW); }
  // e: { x, y, a, h }; max: stop after so many walls. Gives the walls in the order of the painter
  render(e, t, max = 1e9) {
    const { px, z, top, bot } = this, F = 160, cx = VW / 2, cy = VH / 2, ca = Math.cos(e.a), sa = Math.sin(e.a), order = []; px.fill(0); for (let i = 3; i < px.length; i += 4) px[i] = 255; z.fill(1e9); top.fill(0); bot.fill(VH); let left = VW, n = 0;
    const shade = (l, d) => Math.max(0.06, Math.min(1.12, Math.floor((l * 1.25 - Math.max(0, d - 60) * 0.00085) * 20) / 20)), flick = 0.75 + 0.25 * (hash(Math.floor(t * 9), 3) > 0.25 ? 1 : 0), light = (s) => (s === 7 ? SECT[7].l * flick : SECT[s].l);
    const put = (i, T, u, v, k, d) => { const q = ((u & 63) + (v & 63) * 64) * 3, o = i * 4; px[o] = Math.min(255, T[q] * k); px[o + 1] = Math.min(255, T[q + 1] * k); px[o + 2] = Math.min(255, T[q + 2] * k); z[i] = d; };
    const flat = (x, y0, y1, h, T, l) => { const kx = (x + 0.5 - cx) / F; for (let y = y0; y < y1; y++) { const d = (h - e.h) * F / (cy - y - 0.5), X = e.x + d * (ca + kx * sa), Y = e.y + d * (sa - kx * ca); put(x + y * VW, T, Math.floor(X + (T === TEX[7] ? t * 14 : 0)), Math.floor(Y), shade(l, d), d); } }, sky = (x, y0, y1) => { for (let y = y0; y < y1; y++) { const i = (x + y * VW) * 4, u = Math.floor(x * 0.6 - e.a * 200), m = y > 58 - 16 * Math.abs(Math.sin(u * 0.031)) - 9 * Math.abs(Math.sin(u * 0.083 + 1)); const k = y / 84; px[i] = m ? 62 : 190 - 40 * k + 40 * hash(u >> 3, y >> 2) * k; px[i + 1] = m ? 44 : 84 + 30 * k; px[i + 2] = m ? 52 : 70; z[x + y * VW] = 1e8; } };
    const wall = (x, y0, y1, T, u, vt, h, d, k) => { const s = d / F; for (let y = y0; y < y1; y++) put(x + y * VW, T, u, Math.floor(vt - (e.h + (cy - y - 0.5) * s)), k, d); };
    const seg = (s) => {
      const ax = s.a[0] - e.x, ay = s.a[1] - e.y, bx = s.b[0] - e.x, by = s.b[1] - e.y; if (ax * by - ay * bx >= 0) return; let z0 = ax * ca + ay * sa, x0 = ax * sa - ay * ca, z1 = bx * ca + by * sa, x1 = bx * sa - by * ca, u0 = s.u, u1 = s.u + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (z0 < 1 && z1 < 1) return; if (z0 < 1) { const k = (1 - z0) / (z1 - z0); x0 += (x1 - x0) * k; u0 += (u1 - u0) * k; z0 = 1; } if (z1 < 1) { const k = (1 - z1) / (z0 - z1); x1 += (x0 - x1) * k; u1 += (u0 - u1) * k; z1 = 1; }
      const X0 = cx + x0 / z0 * F, X1 = cx + x1 / z1 * F, a = Math.max(0, Math.ceil(X0 - 0.5)), b = Math.min(VW, Math.ceil(X1 - 0.5)); if (a >= b) return; const S = SECT[s.front], B = s.back >= 0 ? SECT[s.back] : null, dirL = Math.abs(s.b[0] - s.a[0]) < 1 ? 0.92 : 1.06, L = light(s.front); let seen = 0;
      for (let x = a; x < b; x++) {
        if (top[x] >= bot[x]) continue; const k = (x + 0.5 - X0) / (X1 - X0), iz = 1 / z0 + (1 / z1 - 1 / z0) * k, d = 1 / iz, u = Math.floor((u0 / z0 + (u1 / z1 - u0 / z0) * k) * d), y = (h) => clamp(Math.round(cy - (h - e.h) * F * iz), top[x], bot[x]), yc = y(S.c), yf = y(S.f), q = shade(L * dirL, d); seen++;
        if (S.b === null) sky(x, top[x], yc); else if (S.c > e.h) flat(x, top[x], yc, S.c, TEX[S.b], L); if (S.f < e.h) flat(x, yf, bot[x], S.f, TEX[S.a], L);
        if (!B) { wall(x, yc, yf, TEX[S.w], u, S.c, 0, d, q); top[x] = bot[x]; left--; continue; }
        const lo = Math.max(yc, B.c < S.c ? y(B.c) : yc), hi = Math.min(yf, B.f > S.f ? y(B.f) : yf); if (B.c < S.c) { if (S.b === null && B.b === null) sky(x, yc, lo); else wall(x, yc, lo, TEX[S.w], u, B.c, 0, d, q); } if (B.f > S.f) wall(x, hi, yf, TEX[1], u, B.f, 0, d, q); top[x] = lo; bot[x] = Math.max(lo, hi); if (top[x] >= bot[x]) left--;
      } if (seen) order.push(s);
    };
    const walk = (nd) => { if (left <= 0 || n >= max) return; if (nd.leaf) { for (const s of nd.segs) { if (left <= 0 || order.length >= max) return; seg(s); } return; } const r = side(nd.p, nd.d, [e.x, e.y]) <= 0; walk(r ? nd.right : nd.left); walk(r ? nd.left : nd.right); }; walk(ROOT);
    // the things, from far to near, against the depth of every pixel
    if (max > 1e6) { const L = THINGS.map(([x, y, s]) => ({ x, y, s, d: (x - e.x) * ca + (y - e.y) * sa, r: (x - e.x) * sa - (y - e.y) * ca })).filter((q) => q.d > 12).sort((a, b) => b.d - a.d); for (const q of L) { const sc = F / q.d, se = sectorAt(q.x, q.y), fl = SECT[se].f, bob = q.s === GUARD ? 1.5 * Math.abs(Math.sin(t * 3 + q.x)) : 0, x0 = cx + (q.r - q.s.w / 2) * sc, y1 = cy - (fl + bob - e.h) * sc, y0 = y1 - q.s.h * sc, k = q.s === LAMP ? 1 : shade(light(se), q.d); for (let y = Math.max(0, Math.ceil(y0)); y < Math.min(VH, y1); y++) for (let x = Math.max(0, Math.ceil(x0)); x < Math.min(VW, x0 + q.s.w * sc); x++) { const o = (((x - x0) / sc) | 0) + (((y - y0) / sc) | 0) * q.s.w, i = x + y * VW; if (!q.s.d[o * 4 + 3] || z[i] < q.d) continue; const g = q.s === GUARD && q.s.d[o * 4] === 255 && q.s.d[o * 4 + 1] === 236 ? 1 : k; px[i * 4] = q.s.d[o * 4] * g; px[i * 4 + 1] = q.s.d[o * 4 + 1] * g; px[i * 4 + 2] = q.s.d[o * 4 + 2] * g; z[i] = q.d; } } }
    return order;
  }
}
