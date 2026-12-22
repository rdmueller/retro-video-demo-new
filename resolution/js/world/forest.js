// Two kinds of trees, grown by rules. Near ones are geometry, far ones are pictures of that
// geometry, taken once from 64 directions. In 1996 the same pictures are sprites with few pixels.
import { HEAD, GOUT } from '../gfx/chunks.js';
import { vao, buffer, target, texture } from '../gfx/gl.js';
import { LANDH, landTexture } from './ground.js';
import { planes, visible } from './terrain.js';
import { MEADOW, PLATEAU, CAPE, plateauDist, SIZE, N } from './island.js';
import { rng, noise2, fbm2, smooth, sat, lerp, hash, m4, v3 } from '../math.js';
import { heroAt } from '../acts/flight.js';
import { bar } from '../time.js';

const F = 8, NEAR = 62, TILE = 128;

function leafPicture(gl) {                                 // left half: a spruce branch, right half: a bunch of leaves, corner: bark
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), r = rng(3); g.clearRect(0, 0, 1024, 512); g.lineCap = 'round';
  const twig = (x0, y0, a, len, w, col) => { const n = Math.floor(len / 2.6); g.strokeStyle = '#4a3a26'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + Math.cos(a) * len * t, y = y0 + Math.sin(a) * len * t; for (const s of [-1, 1]) { const b = a + s * (0.75 + r() * 0.35), l = (15 + r() * 8) * (1 - t * 0.45), k = 0.7 + r() * 0.5; g.strokeStyle = `rgb(${col[0] * k},${col[1] * k},${col[2] * k})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); } } };
  for (let i = 0; i < 17; i++) { const t = i / 17, x = 14 + t * 440, l = 205 * Math.pow(1 - t, 0.75) * (0.8 + r() * 0.3) + 24; for (const s of [-1, 1]) twig(x, 256, s * (0.95 - t * 0.35 + r() * 0.12), l, 3, [70, 98, 62]); } twig(10, 256, 0, 470, 7, [82, 112, 66]);
  for (let i = 0; i < 175; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 200, x = 768 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, k = 0.62 + r() * 0.6, s = 15 + r() * 14; g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = `rgb(${104 * k},${134 * k},${58 * k})`; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.72, s, 0); g.quadraticCurveTo(0, s * 0.72, -s, 0); g.fill(); g.restore(); }
  for (let i = 0; i < 260; i++) { const k = 0.6 + r() * 0.7; g.fillStyle = `rgb(${96 * k},${80 * k},${64 * k})`; g.fillRect(960 + r() * 58, r() * 60, 6, 26); } g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#5b4a3a'; g.fillRect(960, 0, 64, 70);
  const px = g.getImageData(0, 0, 1024, 512).data, d = new Uint8Array(px.buffer); for (let i = 0; i < d.length; i += 4) if (!d[i + 3]) { const R = (i / 4) % 1024 > 512; d[i] = R ? 92 : 66; d[i + 1] = R ? 118 : 90; d[i + 2] = R ? 52 : 56; }
  return texture(gl, 1024, 512, 'rgba8', { data: d, gen: true });
}
const mesh = () => ({ p: [], n: [], u: [], i: [] });
function trunk(m, pts, sides) { let base = m.p.length / 3; pts.forEach(([x, y, z, r], k) => { for (let s = 0; s <= sides; s++) { const a = s / sides * 6.2831853; m.p.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); m.n.push(Math.cos(a), 0.1, Math.sin(a)); m.u.push(0.945 + 0.045 * s / sides, 0.01 + 0.10 * (k % 2), 0.75, 0); } if (k) for (let s = 0; s < sides; s++) { const a = base + (k - 1) * (sides + 1) + s, b = a + sides + 1; m.i.push(a, b, a + 1, a + 1, b, b + 1); } }); }
function conifer() {
  const m = mesh(), r = rng(11); trunk(m, [[0, 0, 0, 0.022], [0, 0.35, 0, 0.015], [0, 0.95, 0, 0.003]], 6);
  for (let w = 0; w < 17; w++) { const y = 0.09 + 0.88 * Math.pow(w / 17, 0.92), L = 0.215 * Math.pow(1 - y, 0.8) + 0.018, n = y > 0.8 ? 5 : 7; for (let b = 0; b < n; b++) { const a = (b + (w % 2) * 0.5 + r() * 0.35) / n * 6.2831853, l = L * (0.82 + r() * 0.34), ca = Math.cos(a), sa = Math.sin(a), up = 0.10 - 0.42 * (1 - y); for (const roll of [-0.62, 0.62]) { const base = m.p.length / 3; for (let k = 0; k < 3; k++) { const t = k / 2, d = l * t + 0.004, dy = l * (up * t - 0.20 * t * t), hw = l * 0.52; for (const s of [-1, 1]) { const o = s * hw, x = ca * d - sa * o * Math.cos(roll), z = sa * d + ca * o * Math.cos(roll), yy = y + dy + o * Math.sin(roll) * 0.8; m.p.push(x, yy, z); const q = v3.norm([x + ca * 0.05, 0.10 + 0.05 * t, z + sa * 0.05]); m.n.push(...q); m.u.push(0.012 + 0.45 * t, 0.5 + s * 0.44, 0.34 + 0.66 * t, 1); } } for (let k = 0; k < 2; k++) { const q = base + k * 2; m.i.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } } }
  return m;
}
function broadleaf() {
  const m = mesh(), r = rng(5), blobs = [[0, 0.70, 0, 0.26], [0.20, 0.58, 0.06, 0.20], [-0.19, 0.60, -0.08, 0.20], [0.03, 0.55, 0.21, 0.19], [-0.02, 0.56, -0.21, 0.19], [0.10, 0.80, -0.06, 0.16]];
  trunk(m, [[0, 0, 0, 0.032], [0.008, 0.2, 0, 0.024], [0, 0.45, 0, 0.018], [0, 0.7, 0, 0.006]], 6); for (const b of blobs.slice(1, 5)) trunk(m, [[0, 0.26, 0, 0.014], [b[0] * 0.8, b[1], b[2] * 0.8, 0.004]], 4);
  for (let i = 0; i < 250; i++) { const b = blobs[i % 6], a = r() * 6.283, c = r() * 2 - 1, s = Math.sqrt(1 - c * c), d = [s * Math.cos(a), c, s * Math.sin(a)], R = b[3] * (0.55 + 0.45 * Math.cbrt(r())), p = [b[0] + d[0] * R, b[1] + d[1] * R * 0.85, b[2] + d[2] * R]; const o = v3.norm([d[0] + p[0] * 1.6, d[1] * 0.9 + (p[1] - 0.6) * 1.6 + 0.15, d[2] + p[2] * 1.6]); let t = v3.norm([r() - 0.5, r() - 0.5, r() - 0.5]); const nn = v3.norm(v3.mix(o, t, 0.6)); t = v3.norm(v3.cross(nn, [0.3, 1, 0.1])); const bt = v3.cross(nn, t), h = 0.075 + r() * 0.04, base = m.p.length / 3, dep = sat((Math.hypot(p[0], (p[1] - 0.62) * 1.1, p[2]) - 0.08) / 0.30); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { m.p.push(p[0] + (t[0] * x + bt[0] * y) * h, p[1] + (t[1] * x + bt[1] * y) * h, p[2] + (t[2] * x + bt[2] * y) * h); m.n.push(...o); m.u.push(0.75 + x * 0.21, 0.5 + y * 0.43, 0.30 + 0.70 * dep * (0.7 + 0.3 * sat(p[1] * 1.2)), 1); } m.i.push(base, base + 1, base + 2, base + 2, base + 1, base + 3); }
  return m;
}

const LEAF = /* glsl */`uniform sampler2D t_leaf; vec4 leaf(vec2 q){ vec4 c = texture(t_leaf, q); vec2 w = fwidth(q * vec2(1024.0, 512.0)); float l = max(0.0, log2(max(w.x, w.y))); c.a = c.a * (1.0 + l * 0.35); return c; }`;
const TVERT = HEAD + LANDH + /* glsl */`
in vec3 a0, a1; in vec4 a2, a3, a4; uniform mat4 u_VP, u_pVP, u_jVP; uniform float u_time, u_ptime, u_wind; uniform vec3 u_cam; out vec3 v_n; out vec4 v_u; flat out vec3 v_t; out vec4 v_c1, v_c0;
vec3 sway(vec3 p, float t){ float k = p.y * p.y * u_wind; return p + k * vec3(sin(t * 1.3 + a3.x * 0.05 + a4.x) * 0.014 + sin(t * 4.1 + p.x * 9.0 + a3.z) * 0.003, sin(t * 5.3 + p.z * 11.0) * 0.002, cos(t * 1.1 + a3.z * 0.05) * 0.010); }
void main(){ mat2 R = rot2(a4.x); vec3 p = sway(a0, u_time), q = sway(a0, u_ptime); p.xz = R * p.xz; q.xz = R * q.xz; vec3 w = a3.xyz + p * a3.w, w0 = a3.xyz + q * a3.w; v_n = a1; v_n.xz = R * v_n.xz; v_u = a2; v_t = vec3(a4.y, distance(a3.xyz, u_cam), a4.z); v_c1 = u_VP * vec4(w, 1.0); v_c0 = u_pVP * vec4(w0, 1.0); gl_Position = u_jVP * vec4(w, 1.0); }`;
const TINT = /* glsl */`vec3 tint(vec3 c, float t, float kind){ vec3 k = kind < 0.5 ? mix(vec3(0.50, 0.68, 0.56), vec3(0.85, 0.92, 0.62), t) : mix(vec3(0.42, 0.62, 0.36), vec3(1.05, 0.86, 0.30), t * t * t); return c * k; }`;
const TFRAG = HEAD + GOUT + LEAF + TINT + /* glsl */`
in vec3 v_n; in vec4 v_u; flat in vec3 v_t; uniform float u_frame;
void main(){ vec4 c = leaf(v_u.xy); if (c.a < 0.5) discard; if (ign(gl_FragCoord.xy, u_frame) < smoothstep(${NEAR - 14}.0, ${NEAR}.0, v_t.y)) discard; vec3 a = c.rgb * c.rgb; if (v_u.w > 0.5) a = tint(a, v_t.x, v_t.z); gout(a * v_u.z, 0.75 * v_u.w, v_n, 0.85, 0.0); }`;
const TSHAD = HEAD + LEAF + /* glsl */`in vec4 v_u; void main(){ if (leaf(v_u.xy).a < 0.5) discard; }`;

const DIRS = /* glsl */`
vec3 dirOf(vec2 e){ vec2 p = e * 2.0 - 1.0; vec3 d = vec3((p.x + p.y) * 0.5, 0.0, (p.x - p.y) * 0.5); d.y = 1.0 - abs(d.x) - abs(d.z); return normalize(d); }
vec2 gridOf(vec3 d){ d.y = max(d.y, 0.0); d /= abs(d.x) + abs(d.y) + abs(d.z); return vec2(d.x + d.z, d.x - d.z) * 0.5 + 0.5; }
void frameOf(vec3 d, out vec3 r, out vec3 u){ r = abs(d.x) + abs(d.z) < 1e-3 ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), d)); u = cross(d, r); }`;
const BAKEV = HEAD + DIRS + /* glsl */`in vec3 a0, a1; in vec4 a2; uniform vec2 u_cell; uniform float u_kind; out vec3 v_n; out vec4 v_u; void main(){ vec3 d = dirOf(u_cell / ${F - 1}.0), r, u; frameOf(d, r, u); vec3 p = (a0 - vec3(0, 0.5, 0)) / 0.56; v_n = a1; v_u = a2; vec2 q = (vec2(dot(p, r), dot(p, u)) * 0.5 + 0.5 + u_cell) / ${F}.0; gl_Position = vec4((q.x + u_kind) - 1.0, q.y * 2.0 - 1.0, -dot(p, d) * 0.5, 1.0); }`;
const BAKEF = HEAD + LEAF + /* glsl */`in vec3 v_n; in vec4 v_u; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; void main(){ vec4 c = leaf(v_u.xy); if (c.a < 0.4) discard; o0 = vec4(c.rgb * sqrt(v_u.z), 1.0); o1 = vec4(octE(normalize(v_n)) * 0.5 + 0.5, v_u.w, 1.0); }`;

const IVERT = HEAD + DIRS + /* glsl */`
in vec2 a0; in vec4 a3, a4; uniform mat4 u_VP, u_pVP, u_jVP; uniform vec3 u_cam; uniform float u_amount, u_retro; out vec2 v_q, v_l; flat out vec4 v_t; flat out float v_yaw; out vec4 v_c1, v_c0;
void main(){ vec3 c = a3.xyz + vec3(0, 0.5 * a3.w, 0), d = u_cam - c; float dist = length(d); d /= dist; mat2 R = rot2(a4.x); vec3 l = vec3(0, d.y, 0); l.xz = transpose(R) * d.xz; if (u_retro > 0.5){ l = normalize(vec3(0.7, 0.05, 0.7)); }
  vec2 g = clamp(floor(gridOf(l) * ${F - 1}.0 + 0.5 + (h22(a3.xz) - 0.5) * 0.5), 0.0, ${F - 1}.0); vec3 fd = dirOf(g / ${F - 1}.0), r, u; frameOf(fd, r, u); r.xz = R * r.xz; u.xz = R * u.xz; if (u_retro > 0.5){ r = normalize(vec3(d.z, 0, -d.x)); u = vec3(0, 1, 0); }
  float keep = step(a4.w, u_amount) * step(${NEAR - 14}.0 * (1.0 - step(0.5, u_retro)), dist), s = a3.w * 0.56 * keep; vec3 w = c + (r * a0.x + u * a0.y) * s; v_q = (g + a0 * 0.5 + 0.5) / ${F}.0; v_q.x = (v_q.x + a4.z) * 0.5; v_l = a0; v_t = vec4(a4.y, dist, a4.z, a4.w); v_yaw = a4.x; v_c1 = u_VP * vec4(w, 1.0); v_c0 = u_pVP * vec4(w, 1.0); gl_Position = u_jVP * vec4(w, 1.0); }`;
const IFRAG = HEAD + GOUT + TINT + /* glsl */`
in vec2 v_q, v_l; flat in vec4 v_t; flat in float v_yaw; uniform sampler2D t_i0, t_i1; uniform float u_retro, u_frame;
void main(){ vec2 q = v_q; if (u_retro > 0.5){ vec2 g = vec2(2.0, 1.0) * ${F}.0 * 32.0; vec2 k = (floor(q * g) + 0.5) / g; vec4 c = textureLod(t_i0, k, 2.0); if (c.a < 0.42) discard; vec3 a = c.rgb / c.a; a = floor(a * 14.0 + 0.5) / 14.0; gout(tint(a * a, v_t.x, v_t.z) * vec3(1.7, 2.3, 1.4), 0.3, normalize(vec3(0.2, 0.9, 0.2)), 1.0, 0.0); return; }
  float px = max(length(dFdx(q)) * 2048.0, length(dFdy(q)) * 1024.0), lod = clamp(log2(max(px, 1e-3)) - 0.3, 0.0, 4.0); vec4 c = textureLod(t_i0, q, lod); float n = ign(gl_FragCoord.xy, u_frame); if (c.a * (1.0 + 0.25 * lod) < 0.35 + 0.3 * n) discard; if (n >= smoothstep(${NEAR - 14}.0, ${NEAR}.0, v_t.y)) discard;
  vec3 a = c.rgb / max(c.a, 0.02); a *= a; vec4 m = textureLod(t_i1, q, lod); vec3 N = octD(m.xy / max(m.a, 0.02) * 2.0 - 1.0); N.xz = rot2(v_yaw) * N.xz; float lf = m.z / max(m.a, 0.02); gout(mix(a, tint(a, v_t.x, v_t.z), lf), 0.75 * lf, N, 0.85, 0.0); }`;

export class Forest {
  constructor(gl, P, island) {
    this.gl = gl; this.P = P; this.kinds = [conifer(), broadleaf()]; this.pT = P.make('tree', TFRAG, TVERT); this.pS = P.make('tree-sh', TSHAD, TVERT); this.pB = P.make('tree-bake', BAKEF, BAKEV); this.pI = P.make('impostor', IFRAG, IVERT);
    this.plant(island); const D = new Float32Array(this.trees.length * 8); this.trees.forEach((t, i) => D.set(t, i * 8)); this.buf = buffer(gl, D); this.all = D;
    this.near = [0, 1].map((k) => { const m = this.kinds[k], b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, 700 * 32, gl.DYNAMIC_DRAW); const mk = [buffer(gl, new Float32Array(m.p)), buffer(gl, new Float32Array(m.n)), buffer(gl, new Float32Array(m.u))], ix = buffer(gl, new Uint32Array(m.i), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); return { b, n: m.i.length, count: 0, data: new Float32Array(700 * 8), vao: vao(gl, [[0, mk[0], 3], [1, mk[1], 3], [2, mk[2], 4], [3, b, 4, gl.FLOAT, false, 32, 0, 1], [4, b, 4, gl.FLOAT, false, 32, 16, 1]], ix) }; });
    this.quad = buffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); this.ivao = vao(gl, [[0, this.quad, 2], [3, this.buf, 4, gl.FLOAT, false, 32, 0, 1], [4, this.buf, 4, gl.FLOAT, false, 32, 16, 1]]);
    this.atlas = target(gl, 2048, 1024, ['rgba8', 'rgba8'], { mips: 5, depth: 'd24' });
  }
  plant(I) {
    const L = [], step = 5.2, n = Math.floor(SIZE / step), way = []; for (let b = 52; b < 74; b += 0.06) way.push(heroAt(bar(b))); const cells = new Map(); way.forEach((p) => { const k = Math.floor(p[0] / 16) + ',' + Math.floor(p[2] / 16); (cells.get(k) || cells.set(k, []).get(k)).push(p); });
    const blocked = (x, z, top) => { const a = Math.floor(x / 16), b = Math.floor(z / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cells.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(p[0] - x, p[2] - z) < 13 && p[1] < top + 4) return true; return false; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -SIZE / 2 + (i + 0.2 + 0.6 * hash(i, j, 1)) * step, z = -SIZE / 2 + (j + 0.2 + 0.6 * hash(i, j, 2)) * step, q = Math.floor((x + SIZE / 2) / 4) + Math.floor((z + SIZE / 2) / 4) * N, h0 = I.H[q]; if (h0 < 4 || h0 > 560) continue;
      const sl = Math.hypot(I.H[q + 1] - I.H[q - 1], I.H[q + N] - I.H[q - N]) / 8; if (sl > 1.05) continue; const pd = plateauDist(x, z), onTop = pd < -6; if (!onTop && pd < 10) continue;
      let d = smooth(-0.12, 0.42, fbm2(x / 260, z / 260, 3, 51) + 0.35 * noise2(x / 60, z / 60, 52) + 0.10) * smooth(1.05, 0.62, sl) * smooth(560, 380, h0 + 60 * noise2(x / 90, z / 90, 53)) * smooth(4, 12, h0);
      const me = Math.hypot((x - MEADOW.x) / MEADOW.rx, (z - MEADOW.z) / MEADOW.rz); if (me < 1.25) d *= smooth(0.95, 1.25, me) + (hash(i, j, 7) < 0.012 ? 1 : 0); if (onTop) d = Math.abs(z) > 9 && hash(i, j, 8) < 0.055 ? 1 : 0; if (Math.hypot(x - CAPE.x, z - CAPE.z) < CAPE.r) d *= Math.abs(z - 268) < 26 ? 0 : 0.12; if (hash(i, j, 3) > d) continue;
      const leafy = hash(i, j, 4) < smooth(170, 40, h0 + 50 * noise2(x / 120, z / 120, 54)) * 0.85, H = leafy ? 8 + 7 * hash(i, j, 5) : 11 + 13 * Math.pow(hash(i, j, 5), 1.3) * smooth(520, 260, h0) ; if (blocked(x, z, h0 + H)) continue;
      L.push([x, I.at(x, z) - 0.25, z, H, hash(i, j, 6) * 6.283, sat(0.35 + 0.5 * noise2(x / 45, z / 45, 55) + (hash(i, j, 9) - 0.5) * 0.7), leafy ? 1 : 0, onTop ? hash(i, j, 10) * 0.12 : hash(i, j, 10)]);
    }
    // sorted into tiles, so that whole tiles can be skipped
    const T = SIZE / TILE, key = (t) => Math.floor((t[0] + SIZE / 2) / TILE) + Math.floor((t[2] + SIZE / 2) / TILE) * T; L.sort((a, b) => key(a) - key(b)); this.trees = L; this.tiles = []; for (let a = 0; a < L.length;) { const k = key(L[a]); let b = a, lo = 1e9, hi = -1e9; while (b < L.length && key(L[b]) === k) { lo = Math.min(lo, L[b][1]); hi = Math.max(hi, L[b][1] + L[b][3]); b++; } const x = (k % T) * TILE - SIZE / 2, z = Math.floor(k / T) * TILE - SIZE / 2; this.tiles.push({ a, n: b - a, box: [x - 8, lo, z - 8, x + TILE + 8, hi, z + TILE + 8] }); a = b; }
    // how densely the ground is covered
    const w = this.wood = new Float32Array(N * N); for (const t of L) { const x = Math.floor((t[0] + SIZE / 2) / 4), z = Math.floor((t[2] + SIZE / 2) / 4); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = x + a + (z + b) * N; if (q >= 0 && q < w.length) w[q] = Math.min(1, w[q] + (a || b ? 0.16 : 0.45)); } }
    const c = new Float32Array(512 * 512 * 2); for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const q = i * 2 + j * 2 * N, o = i + j * 512; c[o * 2] = (w[q] + w[q + 1] + w[q + N] + w[q + N + 1]) / 4; c[o * 2 + 1] = I.H[q] / 1100; } this.P.shared.t_canopy = landTexture(this.gl, 512, 512, 'rg16f', c);
  }
  init() {
    const gl = this.gl, A = this.atlas; this.P.shared.t_leaf = leafPicture(gl); A.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST);
    for (let k = 0; k < 2; k++) for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { gl.scissor(k * 1024 + i * 128, j * 128, 128, 128); this.pB.use({ u_cell: [i, j], u_kind: k }); gl.bindVertexArray(this.near[k].vao); gl.drawElements(gl.TRIANGLES, this.near[k].n, gl.UNSIGNED_INT, 0); } gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST);
    for (const t of A.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } this.P.shared.t_i0 = A.tex[0]; this.P.shared.t_i1 = A.tex[1];
  }
  // copy the trees around the camera into the two small buffers that are drawn as geometry
  gather(cam, retro, focus) {
    const gl = this.gl; this.near.forEach((n) => { n.count = 0; }); if (retro > 0.5) return; const D = this.all;
    for (const t of this.tiles) { const b = t.box, dx = Math.max(b[0] - cam[0], 0, cam[0] - b[3]), dy = Math.max(b[1] - cam[1], 0, cam[1] - b[4]), dz = Math.max(b[2] - cam[2], 0, cam[2] - b[5]); if (dx * dx + dy * dy + dz * dz > NEAR * NEAR) continue; for (let i = t.a; i < t.a + t.n; i++) { const o = i * 8, x = D[o] - cam[0], y = D[o + 1] - cam[1], z = D[o + 2] - cam[2]; if (x * x + y * y + z * z > NEAR * NEAR) continue; const n = this.near[D[o + 6]]; if (n.count < 700) { for (let k = 0; k < 8; k++) n.data[n.count * 8 + k] = D[o + k]; n.count++; } } }
    for (const n of this.near) { gl.bindBuffer(gl.ARRAY_BUFFER, n.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, n.data, 0, n.count * 8); }
  }
  drawNear(p, u) { const gl = this.gl; let t = 0; for (const n of this.near) if (n.count) { p.use(u); gl.bindVertexArray(n.vao); gl.drawElementsInstanced(gl.TRIANGLES, n.n, gl.UNSIGNED_INT, 0, n.count); t += n.count * n.n / 3; } return t; }
  shadow(M) { if (this.near.some((n) => n.count)) this.drawNear(this.pS, { u_jVP: M, u_wind: 1 }); }
  draw(cam, VP, L) {
    const gl = this.gl; let tris = this.drawNear(this.pT, { u_wind: 1 }); const pl = planes(VP), B = this.buf, r = L.retro > 0.5 ? 1 : 0; this.pI.use({ u_amount: L.trees, u_retro: r }); gl.bindVertexArray(this.ivao); gl.bindBuffer(gl.ARRAY_BUFFER, B);
    for (const t of this.tiles) { if (!visible(pl, t.box)) continue; gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, t.a * 32); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, t.a * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.n); tris += t.n * 2 * Math.min(1, L.trees); } return Math.round(tris);
  }
}
