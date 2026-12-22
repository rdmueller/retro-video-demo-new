// One figure, defined once as a distance function. Every era samples it at its own resolution:
// coarse cubes, fine cubes, a handful of polygons, a smooth surface.
// Units: cubes of 1985. Feet at the origin, facing +x, 16 high.
import { lerp } from '../math.js';

const YEL = [1.0, 0.76, 0.10], YEL2 = [0.86, 0.55, 0.05], SKIN = [0.96, 0.74, 0.58], NAVY = [0.16, 0.22, 0.42], BOOT = [0.36, 0.18, 0.10], PACK = [0.62, 0.22, 0.12], RED = [0.90, 0.16, 0.12], DARK = [0.06, 0.05, 0.08], LAMP = [1, 1, 1];
const cap = (x, y, z, a, b, r) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1))); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - r; };
const cone = (x, y, z, a, b, ra, rb) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h); };
const ell = (x, y, z, c, r) => { const k = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return (k - 1) * Math.min(r[0], r[1], r[2]); };
const rbox = (x, y, z, c, b, r) => { const qx = Math.abs(x - c[0]) - b[0], qy = Math.abs(y - c[1]) - b[1], qz = Math.abs(z - c[2]) - b[2]; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };

// joints of one pose; phase: 0..1 through the run
function pose(phase, mode) {
  const a = phase * 6.2831853, legs = [], arms = [];
  for (const s of [-1, 1]) {
    const q = a + (s > 0 ? Math.PI : 0); let foot, knee, hand, elbow; const hip = [0, 5.4, s * 1.2], sh = [0.1, 10.2, s * 2.1];
    if (mode === 'run') { foot = [3.5 * Math.cos(q) - 0.2, 0.8 + 2.4 * Math.max(0, -Math.sin(q)), s * 1.3]; knee = [foot[0] * 0.5 + 1.3, 3.4 + foot[1] * 0.25, s * 1.35]; hand = [-3.0 * Math.cos(q) + 0.8, 7.4 + 0.9 * Math.abs(Math.cos(q)), s * 2.9]; elbow = [-1.7 * Math.cos(q) - 0.3, 7.9, s * 3.0]; }
    else if (mode === 'jump') { foot = s > 0 ? [3.2, 2.2, 1.3] : [-3.4, 1.2, -1.3]; knee = s > 0 ? [2.8, 4.6, 1.4] : [-1.2, 3.4, -1.4]; hand = s > 0 ? [2.2, 13.6, 3.0] : [-2.4, 9.0, -3.6]; elbow = s > 0 ? [1.6, 11.4, 3.2] : [-1.4, 8.6, -3.3]; }
    else if (mode === 'glide') { const w = Math.sin(a + s) * 0.25; foot = [-5.6 + w, 2.6 + w, s * 1.1]; knee = [-2.8, 3.8, s * 1.3]; hand = [2.2, 15.8, s * 3.0]; elbow = [1.6, 13.0, s * 3.2]; }
    else { foot = [0.3, 0.8, s * 1.4]; knee = [0.5, 3.1, s * 1.4]; hand = [0.5, 6.2, s * 3.0]; elbow = [-0.3, 8.0, s * 2.9]; }
    legs.push([hip, knee, foot]); arms.push([sh, elbow, hand]);
  } return { legs, arms, lean: { run: 0.09, jump: 0.05, glide: 0.30, stand: 0.02 }[mode], wind: { run: -0.05, jump: 0.25, glide: 0.12, stand: -0.35 }[mode] };
}
// the figure in a pose, or part of the way (k) to a second pose
export function heroField(phase, mode = 'run', mode2, k = 0) {
  const a = phase * 6.2831853, A = pose(phase, mode), sc = []; if (mode2) { const B = pose(phase, mode2), mx = (p, q) => p.map((l, i) => l.map((v, j) => v.map((x, m) => lerp(x, q[i][j][m], k)))); A.legs = mx(A.legs, B.legs); A.arms = mx(A.arms, B.arms); A.lean = lerp(A.lean, B.lean, k); A.wind = lerp(A.wind, B.wind, k); }
  const { legs, arms, lean } = A; let p = [-1.0, 11.2, 0.4];
  for (let i = 0; i < 5; i++) { const n = [p[0] - 1.35 * (A.wind < -0.1 ? 0.7 : 1), p[1] + 0.35 * Math.sin(a - i * 1.1) + A.wind, p[2] + 0.30 * Math.cos(a - i * 0.9)]; sc.push([p, n]); p = n; }
  return (x, y, z) => {
    let d = 1e9, c = YEL, e = 0; const put = (v, k, em = 0) => { if (v < d) { d = v; c = k; e = em; } };
    for (const [h, k, f] of legs) { put(cap(x, y, z, h, k, 0.95), NAVY); put(cap(x, y, z, k, f, 0.8), NAVY); put(ell(x, y, z, [f[0] + 0.4, f[1], f[2]], [1.45, 0.85, 0.95]), BOOT); }
    const lx = x - lean * (y - 5);
    put(cone(lx, y, z, [-0.1, 5.0, 0], [0.1, 10.2, 0], 2.55, 1.85), y < 4.6 ? YEL2 : YEL); for (const [s, l, h] of arms) { put(cap(x, y, z, [s[0] + lean * 5, s[1], s[2]], l, 0.86), YEL); put(cap(x, y, z, l, h, 0.74), YEL); put(ell(x, y, z, h, [0.8, 0.8, 0.8]), SKIN); }
    put(rbox(lx, y, z, [-2.7, 8.4, 0], [0.8, 1.6, 1.2], 0.5), PACK); put(cap(lx, y, z, [-0.2, 10.9, -0.9], [0.0, 10.9, 0.9], 1.35), RED); for (const [q, r] of sc) put(cap(lx, y, z, q, r, 0.5), RED);
    const hd = ell(lx, y, z, [0.2, 13.0, 0], [2.45, 2.55, 2.35]), face = ell(lx, y, z, [1.0, 12.8, 0], [1.95, 1.75, 1.7]); put(Math.max(hd, -(ell(lx, y, z, [2.4, 12.8, 0], [1.4, 1.75, 1.6]))), YEL); put(ell(lx, y, z, [-1.6, 14.2, 0], [1.3, 1.0, 1.0]), YEL); put(face, Math.abs(Math.abs(z) - 0.8) < 0.42 && y > 12.3 && y < 13.5 && lx > 1.8 ? DARK : SKIN);
    put(rbox(lx, y, z, [-3.1, 12.1, 0], [0.75, 0.75, 0.75], 0.08), LAMP, 1);
    return [d, c[0], c[1], c[2], e];
  };
}

// surface cubes of the figure at cube size h: [[x, y, z, r, g, b, emission], ...]
export function voxelise(f, h) {
  const out = [], X = Math.ceil(9 / h), Y = Math.ceil(17 / h), Z = Math.ceil(5 / h), W = 2 * X, D = 2 * Z, G = new Float32Array(W * Y * D), C = []; let i = 0;
  for (let z = 0; z < D; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < W; x++, i++) { const q = f((x + 0.5 - X) * h, (y + 0.5) * h, (z + 0.5 - Z) * h); G[i] = q[0]; C.push(q); }
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= Y || z >= D ? 1 : G[x + W * (y + Y * z)]); i = 0;
  for (let z = 0; z < D; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < W; x++, i++) { if (G[i] > h * 0.12) continue; const s = h * 0.12; if (at(x + 1, y, z) <= s && at(x - 1, y, z) <= s && at(x, y + 1, z) <= s && at(x, y - 1, z) <= s && at(x, y, z + 1) <= s && at(x, y, z - 1) <= s) continue; const q = C[i]; out.push([(x + 0.5 - X) * h, (y + 0.5) * h, (z + 0.5 - Z) * h, q[1], q[2], q[3], q[4]]); }
  return out;
}
