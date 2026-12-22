// What people have built on the island, put together from boxes, prisms and rings.
import { clamp, lerp, rng, v3 } from '../math.js';

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.o = [0, 0, 0]; this.yaw = 0; }
  at(o, yaw = 0) { this.o = o; this.yaw = yaw; return this; }
  p([x, y, z]) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.o[0] + x * c - z * s, this.o[1] + y, this.o[2] + x * s + z * c]; }
  quad(a, b, c, d, col, e = 0, n) { const P = [a, b, c, d].map((q) => this.p(q)); let m = n ? v3.sub(this.p(n), this.p([0, 0, 0])) : v3.norm(v3.cross(v3.sub(P[1], P[0]), v3.sub(P[3], P[0]))); const i = this.pos.length / 3; P.forEach((q) => { this.pos.push(...q); this.nor.push(...m); this.col.push(col[0] * 255, col[1] * 255, col[2] * 255, e * 255); }); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  box(x0, y0, z0, x1, y1, z1, c, e = 0) { const q = (a, b, d, f) => this.quad(a, b, d, f, c, e); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); return q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); }
  // surface of revolution: rows of [radius, y, colour, emission]
  lathe(rows, n = 20) { for (let k = 0; k + 1 < rows.length; k++) { const [r0, y0, c, e = 0] = rows[k], [r1, y1] = rows[k + 1]; for (let i = 0; i < n; i++) { const a = i / n * 6.2831853, b = (i + 1) / n * 6.2831853, f = (r, y, t) => [Math.cos(t) * r, y, -Math.sin(t) * r]; if (r0 < 1e-3) this.quad(f(r0, y0, a), f(r1, y1, b), f(r1, y1, a), f(r0, y0, a), c, e); else this.quad(f(r0, y0, a), f(r0, y0, b), f(r1, y1, b), f(r1, y1, a), c, e); } } return this; }
  rod(a, b, r, c, n = 6) { const d = v3.norm(v3.sub(b, a)), u = v3.norm(v3.cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = v3.cross(d, u); for (let i = 0; i < n; i++) { const f = (t, p) => v3.add(p, v3.add(v3.mul(u, Math.cos(t) * r), v3.mul(w, Math.sin(t) * r))), s = i / n * 6.2831853, t = (i + 1) / n * 6.2831853; this.quad(f(s, a), f(s, b), f(t, b), f(t, a), c); } return this; }
}

const WALL = [hex(0xe9dcc3), hex(0xd8c3a0), hex(0xe4d2c0), hex(0xc9b79c)], ROOF = [hex(0xa5482f), hex(0x8f3f30), hex(0x6d5a58), hex(0xb2603a)], BEAM = hex(0x5a3c28), STONE = hex(0xa89a88), GLASS = hex(0xffb45a), DOOR = hex(0x3d5a5c);
function house(B, o, yaw, w, d, h, r, k, lamps) {
  const wall = WALL[k % 4], roof = ROOF[(k * 7 + 1) % 4]; B.at(o, yaw); B.box(-w, -4, -d, w, 0.7, d, STONE); B.box(-w + 0.08, 0.7, -d + 0.08, w - 0.08, h, d - 0.08, wall); const e = 0.55, W = w + 0.35, t = 0.22;
  for (const s of [-1, 1]) { B.quad(...(s > 0 ? [[-W, h - e * r / d, d + e], [W, h - e * r / d, d + e], [W, h + r, 0], [-W, h + r, 0]] : [[W, h - e * r / d, -d - e], [-W, h - e * r / d, -d - e], [-W, h + r, 0], [W, h + r, 0]]), roof); B.quad(...(s > 0 ? [[-W, h + r - t, 0], [W, h + r - t, 0], [W, h - e * r / d - t, d + e], [-W, h - e * r / d - t, d + e]] : [[W, h + r - t, 0], [-W, h + r - t, 0], [-W, h - e * r / d - t, -d - e], [W, h - e * r / d - t, -d - e]]), BEAM);
    const x = s * (w - 0.08); B.quad(...(s > 0 ? [[x, h, d - 0.08], [x, h, -d + 0.08], [x, h + r - 0.1, 0], [x, h + r - 0.1, 0]] : [[x, h, -d + 0.08], [x, h, d - 0.08], [x, h + r - 0.1, 0], [x, h + r - 0.1, 0]]), wall, 0, [s, 0, 0]); for (const f of [-1, 1]) B.rod([s * W, h - e * r / d, f * (d + e)], [s * W, h + r, 0], 0.13, BEAM, 4); }
  for (const s of [-1, 1]) for (let x = -w + 1.3; x < w - 0.6; x += 2.1) for (let y = 1.6; y < h - 1; y += 2.7) { if ((k * 13 + Math.round(x * 3) + s) % 5 === 0) continue; const z = s * (d - 0.06), a = [x - 0.42, y, z + s * 0.05], b = [x + 0.42, y + 1.15, z + s * 0.05]; B.box(a[0] - 0.12, a[1] - 0.12, Math.min(z, z + s * 0.06), b[0] + 0.12, b[1] + 0.12, Math.max(z, z + s * 0.06), BEAM); B.box(a[0], a[1], Math.min(z, z + s * 0.09), b[0], b[1], Math.max(z, z + s * 0.09), GLASS, (k + Math.round(x)) % 3 ? 1 : 0.15); }
  B.box(-0.55, 0.3, d - 0.1, 0.55, 2.5, d + 0.02, DOOR); B.box(w * 0.45, h, -0.4, w * 0.45 + 0.8, h + r + 0.9, 0.4, STONE); for (let x = -w; x <= w; x += w) for (const s of [-1, 1]) B.box(x - 0.12, 0.7, s * d - 0.12, x + 0.12, h, s * d + 0.12, BEAM); lamps.push({ p: B.p([0.9, 2.6, d + 0.5]), c: [1.0, 0.55, 0.20], s: 1 });
}

export function village(I) {
  const B = new Builder(), lamps = [], R = rng(21), spots = [[288, 214, 0.3], [303, 232, 1.8], [318, 206, 0.1], [334, 222, 1.7], [350, 208, 0.4], [366, 224, 1.2], [296, 272, -0.2], [314, 284, 1.4], [331, 272, 0.0], [350, 286, 0.3], [368, 270, 1.6], [384, 246, 0.9], [270, 284, 0.6], [386, 292, 0.1], [262, 208, 1.3]];
  spots.forEach(([x, z, yaw], i) => { const y = I.at(x, z); if (y < 3) return; house(B, [x, y, z], yaw + (R() - 0.5) * 0.3, 3.6 + R() * 1.8, 2.7 + R() * 0.8, 3.2 + (i % 3 === 0 ? 2.7 : 0.3), 2.5 + R() * 0.7, i, lamps); });
  for (let i = 0; i < 9; i++) { const x = 276 + i * 13.5, z = 246 + 6 * Math.sin(i * 1.3), y = I.at(x, z); if (y < 3) continue; B.at([x, y, z]); B.rod([0, -0.5, 0], [0, 3.1, 0], 0.07, BEAM, 5); B.box(-0.18, 3.05, -0.18, 0.18, 3.5, 0.18, GLASS, 1); lamps.push({ p: [x, y + 3.3, z], c: [1.0, 0.62, 0.26], s: 1.2 }); }
  // a landing stage
  { const x0 = 276, z0 = 160; B.at([x0, 0, z0]); for (let i = 0; i < 9; i++) { B.rod([-1.2, -6, -i * 3], [-1.2, 1.9, -i * 3], 0.14, BEAM, 5); B.rod([1.2, -6, -i * 3], [1.2, 1.9, -i * 3], 0.14, BEAM, 5); } B.box(-1.3, 1.15, -25, 1.3, 1.3, 6, hex(0x8a7358)); }
  return { mesh: B, lamps };
}
export function windmill(I) {                              // tower and, separately, the turning sails
  const x = 206, z = 196, y = I.at(x, z), B = new Builder().at([x, y, z]); B.lathe([[3.4, -3, STONE], [3.2, 1.2, WALL[0]], [2.3, 11.6, BEAM], [2.7, 11.7, ROOF[2]], [2.5, 12.6, ROOF[2]], [0, 15.2, ROOF[2]]], 18); for (const a of [0, 1.7, 3.6]) { B.at([x, y, z], a); B.box(2.6, 3.0 + a, -0.4, 3.05 - a * 0.12, 4.2 + a, 0.4, GLASS, 1); }
  const S = new Builder(); S.rod([0, 0, -0.6], [0, 0, 1.6], 0.24, BEAM, 8); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = (r, w, d = 0) => [c * r - s * w, s * r + c * w, d]; S.rod(q(0.2, 0), q(8.6, 0), 0.12, BEAM, 5); S.quad(q(1.8, 0.1, 0.05), q(8.5, 0.1, 0.05), q(8.5, 1.55, 0.42), q(1.8, 1.55, 0.42), hex(0xe8dcc6)); S.quad(q(1.8, 1.55, 0.40), q(8.5, 1.55, 0.40), q(8.5, 0.1, 0.03), q(1.8, 0.1, 0.03), hex(0xd8c8ae)); for (let r = 2; r < 8.6; r += 1.3) S.rod(q(r, 0, 0.02), q(r, 1.6, 0.44), 0.05, BEAM, 4); }
  const yaw = 2.35, d = [Math.cos(yaw + Math.PI / 2), 0, Math.sin(yaw + Math.PI / 2)]; return { tower: B, sails: S, hub: [x + d[0] * 3.0, y + 11.9, z + d[2] * 3.0], yaw };
}
export function lighthouse(I) {
  const x = 938, z = 252, y = I.at(x, z), W = hex(0xf0ebe0), R = hex(0xb23a2c), D = hex(0x4a4a50), B = new Builder().at([x, y, z]); B.lathe([[4.4, -8, STONE], [4.2, 0.8, STONE], [3.5, 1.0, W], [3.2, 6.5, R], [2.95, 11, W], [2.7, 15.5, R], [2.5, 19.4, W], [2.4, 20.6, D], [3.4, 20.9, D], [3.4, 21.2, D], [1.7, 21.25, GLASS, 1], [1.7, 23.9, D], [2.2, 24.0, R], [0, 26.2, R]], 28);
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2831853, p = (r, h) => [Math.cos(a) * r, h, Math.sin(a) * r]; B.rod(p(3.25, 21.2), p(3.25, 22.2), 0.04, D, 4); const b = (i + 1) / 14 * 6.2831853; B.rod(p(3.25, 22.2), [Math.cos(b) * 3.25, 22.2, Math.sin(b) * 3.25], 0.04, D, 4); } for (const [a, h] of [[2.6, 5], [3.4, 9.5], [2.4, 14], [3.6, 17.8]]) { B.at([x, y, z], a); B.box(2.3, h, -0.35, 3.42 - h * 0.035, h + 1.1, 0.35, GLASS, 1); }
  house(B, [x - 6, I.at(x - 6, z + 9), z + 9], 0.35, 3.2, 2.6, 2.9, 2.2, 3, []); return { mesh: B, lamp: [x, y + 22.6, z] };
}
// a bridge for water, older than the village; part of it has fallen
export function aqueduct(I) {
  const B = new Builder().at([-52, 0, -5]), S = 23, pw = 2.3, dep = 2.6, top = 27, c = STONE, c2 = hex(0x988a78), rad = (S - 2 * pw) / 2, spring = top - 3.2 - rad, n0 = -9, n1 = 8;
  const arch = (zc, r, y0, y1, d, col, a0 = 0, a1 = Math.PI) => { const N = 14; for (let i = 0; i < N; i++) { const a = lerp(a0, a1, i / N), b = lerp(a0, a1, (i + 1) / N), p = (t, x) => [x, y0 + Math.sin(t) * r, zc - Math.cos(t) * r], q = (t, x) => [x, y1, zc - Math.cos(t) * r]; B.quad(p(a, d), q(a, d), q(b, d), p(b, d), col, 0, [1, 0, 0]); B.quad(p(b, -d), q(b, -d), q(a, -d), p(a, -d), col, 0, [-1, 0, 0]); B.quad(p(a, d), p(b, d), p(b, -d), p(a, -d), c2); } };
  for (let k = n0; k <= n1 + 1; k++) { const z = (k - 0.5) * S, gone = k === -4, g = I.at(-52, z - 5); if (g > top - 4) continue; const h = gone ? 11 : spring; B.box(-dep - 0.5, Math.min(g, 0) - 6, z - pw - 0.5, dep + 0.5, Math.max(1.6, g + 1), z + pw + 0.5, c2); B.box(-dep, 0, z - pw, dep, h, z + pw, c); if (!gone) { B.box(-dep - 0.25, spring - 0.45, z - pw - 0.25, dep + 0.25, spring, z + pw + 0.25, c2); B.box(-dep, spring, z - pw, dep, top - 3, z + pw, c); } }
  for (let k = n0; k <= n1; k++) { const z = k * S; if (k === -5 || k === -4) { if (k === -5) arch(z, rad, spring, top - 3, dep, c, 0, 0.75); else arch(z, rad, spring, top - 3, dep, c, 2.2, Math.PI); continue; } arch(z, rad, spring, top - 3, dep, c); B.box(-dep - 0.35, top - 3, z - S / 2, dep + 0.35, top - 2.3, z + S / 2, c2); for (let i = 0; i < 5; i++) { const zz = z - S / 2 + (i + 0.5) * S / 5; B.box(-dep + 0.3, top - 2.3, zz - S / 10, dep - 0.3, top + 0.4, zz - S / 10 + 0.9, c); arch(zz + 0.45, S / 10 - 0.45, top + 0.4, top + 3.2, dep - 0.3, c); } B.box(-dep, top + 3.2, z - S / 2, dep, top + 3.8, z + S / 2, c2); B.box(-dep, top + 3.8, z - S / 2, -dep + 0.5, top + 4.8, z + S / 2, c); B.box(dep - 0.5, top + 3.8, z - S / 2, dep, top + 4.8, z + S / 2, c); }
  return B;
}

// 1996: gates over the last stretch of the plateau, and the plank at its edge
export function gates(I) {
  const B = new Builder(), A = hex(0xb0a48e), C = hex(0x968a74), P = hex(0x9a7448); for (const [x, h, w] of [[-968, 6.5, 3.6], [-946, 7.5, 3.9], [-924, 8.5, 4.2]]) { const y = I.at(x, 0); B.at([x, y, 0]); for (const s of [-1, 1]) { B.box(-1.1, -1, s * w - 1.1, 1.1, 0.8, s * w + 1.1, C); B.box(-0.8, 0.8, s * w - 0.8, 0.8, h, s * w + 0.8, A); B.box(-1.1, h, s * w - 1.1, 1.1, h + 0.6, s * w + 1.1, C); } B.box(-0.95, h + 0.6, -w - 1.9, 0.95, h + 1.8, w + 1.9, A); B.box(-1.2, h + 1.8, -w - 2.3, 1.2, h + 2.3, w + 2.3, C); }
  B.at([-897, 231.95, 0]); for (let i = 0; i < 6; i++) B.box(-4 + i * 1.3, -0.12, -1.1, -4 + i * 1.3 + 1.22, 0.04, 1.1, i % 2 ? P : hex(0x86623a)); B.box(-4, -0.5, -0.9, 3.8, -0.12, -0.6, BEAM); B.box(-4, -0.5, 0.6, 3.8, -0.12, 0.9, BEAM); return B;
}

// the glider: a striped sail on a light frame, in cubes of 1985 like the hero; q = how finely the cloth is divided
export function glider(q) {
  const S = new Builder(), F = new Builder(), C = [hex(0xf6efe0), hex(0xf08a24), hex(0xd8432e), hex(0xf6efe0), hex(0x2f7f86)], nu = [6, 14, 44][q], nv = [2, 4, 12][q];
  const P = (u, v) => { const a = Math.abs(u), x = 10 - a * 13.5 - v * (13 - a * 8.5), y = 21.5 + 2.4 * (1 - a * a) + Math.sin(Math.PI * v) * 1.7 * (1 - a * 0.5) - v * 0.8, z = u * 25; return [x, y, z]; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = -1 + 2 * i / nu, u1 = -1 + 2 * (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv, m = Math.abs(u0 + u1) / 2, col = C[Math.min(4, Math.floor(m * 5))]; const N = (u, v) => { const e = 0.01, a = P(u, v), b = P(u + e, v), c = P(u, v + e); return v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); }; const k = S.pos.length / 3; for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) { const n = N(u, v), s = n[1] < 0 ? -1 : 1; S.pos.push(...P(u, v)); S.nor.push(n[0] * s, n[1] * s, n[2] * s); S.col.push(col[0] * 255, col[1] * 255, col[2] * 255, 0); } S.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const n = [4, 5, 8][q], rod = hex(0x3a3436); for (let s = -1; s <= 1; s += 2) { for (let i = 0; i < 6; i++) F.rod(P(s * i / 6, 0), P(s * (i + 1) / 6, 0), 0.32, rod, n); F.rod([1.5, 21.3, 0], [2.2, 15.7, s * 4.4], 0.22, rod, n); F.rod(P(s * 0.62, 0.35), [0, 21.4, 0], 0.22, rod, n); } F.rod(P(0, 0), P(0, 1), 0.34, rod, n); F.rod([2.2, 15.7, -4.4], [2.2, 15.7, 4.4], 0.26, rod, n); return { sail: S, frame: F };
}
