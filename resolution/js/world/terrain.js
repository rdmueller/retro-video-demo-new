// The ground. 1996: columns that rise from the water and tilt into slopes. From then on the same
// surface in ever finer steps, chosen by distance (a quadtree whose levels blend into each other).
import { HEAD, GOUT, ATMO, SKYLOOK } from '../gfx/chunks.js';
import { vao, buffer, target } from '../gfx/gl.js';
import { LANDH, GROUND, landTexture } from './ground.js';
import { SIZE, N, CELL } from './island.js';
import { clamp, sat } from '../math.js';

const M = 16, REACH = 128, TOP = 6;                       // cells per tile edge, reach of a level in cells, coarsest level (64 m)
export const BLOCK = 32;

const FRAG = HEAD + GOUT + GROUND + /* glsl */`
in vec3 v_p; flat in vec2 v_blk; uniform vec3 u_cam; uniform float u_facet, u_retro;
void main(){
  vec3 g = normalize(cross(dFdx(v_p), dFdy(v_p))); if (dot(g, u_cam - v_p) < 0.0) g = -g; vec3 P = v_p;
  if (u_retro > 0.0){ // the look of a 90s texture: few texels, few colours
    float tx = 2.0; vec3 q = P; if (abs(g.y) > 0.5) q.xz = (floor(P.xz * tx) + 0.5) / tx; else { q.y = (floor(P.y * tx) + 0.5) / tx; if (abs(g.x) > abs(g.z)) q.z = (floor(P.z * tx) + 0.5) / tx; else q.x = (floor(P.x * tx) + 0.5) / tx; }
    float r = h13(floor(q * tx) + 0.5), r2 = h13(floor(q * 0.5) + 7.0); vec3 top = mix(vec3(0.085, 0.235, 0.040), vec3(0.150, 0.330, 0.050), r) * (0.9 + 0.2 * r2), side = mix(vec3(0.210, 0.125, 0.070), vec3(0.310, 0.195, 0.110), r) * (0.75 + 0.45 * step(0.5, fract(q.y * 0.125 + r2 * 0.2))); vec3 snow = vec3(0.75, 0.80, 0.90) * (0.9 + 0.1 * r), sand = vec3(0.50, 0.40, 0.22) * (0.85 + 0.2 * r);
    vec3 c = mix(side, top, smoothstep(0.62, 0.72, g.y)); c = mix(c, sand, step(P.y + r * 2.0, 5.0) * step(0.6, g.y)); float way = abs(P.z + 0.35 * sin(floor(P.x) * 0.7)) - 1.5 - r * 0.5; c = mix(c, vec3(0.42, 0.29, 0.16) * (0.8 + 0.4 * r), step(way, 0.0) * step(231.0, P.y) * step(0.8, g.y) * step(P.x, -893.0)); c = mix(c, snow, step(620.0 + r2 * 90.0, P.y) * step(0.4, g.y)); if (g.y < 0.5) c = mix(c, top, step(v_blk.x - 1.0 - r2 * 1.5, P.y) * v_blk.y);
    if (u_retro >= 1.0){ gout(c, 0.0, g, 0.95, 0.0); return; }
    Ground m = ground(P, 0.0); gout(mix(m.alb, c, u_retro), m.trans * (1.0 - u_retro), mix(m.n, g, u_facet), mix(m.rough, 0.95, u_retro), 0.0); return; }
  Ground m = ground(P, 0.0); gout(m.alb, m.trans, normalize(mix(m.n, g, u_facet)), m.rough, 0.0); }`;

// tiles of the quadtree: a0 grid position, a1 = x, z, cell size, 1 if this is the finest level
const VERT = HEAD + LANDH + /* glsl */`
in vec2 a0; in vec4 a1; uniform mat4 u_VP, u_pVP, u_jVP; uniform vec3 u_cam; uniform float u_step; out vec3 v_p; flat out vec2 v_blk; out vec4 v_c1, v_c0;
void main(){ vec2 p = a1.xy + a0 * a1.z; float h = landH(p), k = smoothstep(0.62, 0.94, distance(vec3(p.x, h, p.y), u_cam) / (a1.z * ${REACH}.0)); k = max(k, a1.w * u_step); vec2 q = a1.xy + (a0 - fract(a0 * 0.5) * 2.0 * k) * a1.z; vec4 w = vec4(q.x, landH(q), q.y, 1.0);
  v_p = w.xyz; v_blk = vec2(0.0); v_c1 = u_VP * w; v_c0 = u_pVP * w; gl_Position = u_jVP * w; }`;

// columns: a0 = corner of a unit box. The top starts flat and tilts until neighbours meet.
const BLOCKS = HEAD + LANDH + /* glsl */`
in vec3 a0; uniform mat4 u_VP, u_pVP, u_jVP; uniform float u_time, u_ptime; uniform vec4 u_rise, u_tilt; uniform vec2 u_mid; out vec3 v_p; flat out vec2 v_blk; out vec4 v_c1, v_c0;
float spring(float x){ x = sat(x); return 1.0 - exp(-5.5 * x) * cos(9.0 * x) * (1.0 - x); }
void main(){ float S = ${BLOCK}.0; vec2 c = vec2(gl_InstanceID % 64, gl_InstanceID / 64) * S - vec2(2048.0, 1024.0), m = c + S * 0.5, r = h22(c * 0.31); float d = distance(m, u_mid), hc = (landH(m) * 2.0 + landH(c) + landH(c + S) + landH(c + vec2(S, 0)) + landH(c + vec2(0, S))) / 6.0; hc = floor(hc / 4.0 + 0.5) * 4.0;
  vec2 p = c + a0.xz * S; float h = landH(p), e1 = spring((u_time - u_rise.x - d * u_rise.y - r.x * u_rise.w) / u_rise.z), e0 = spring((u_ptime - u_rise.x - d * u_rise.y - r.x * u_rise.w) / u_rise.z), k = smoothstep(0.0, 1.0, (u_time - u_tilt.x - d * u_tilt.y - r.y * u_tilt.w) / u_tilt.z);
  float low = -90.0, top = mix(hc, h, k); vec3 w1 = vec3(p.x, a0.y > 0.5 ? mix(low, top, e1) : low - 10.0, p.y), w0 = vec3(p.x, a0.y > 0.5 ? mix(low, top, e0) : low - 10.0, p.y); v_p = w1; v_blk = vec2(mix(low, top, e1), 1.0); v_c1 = u_VP * vec4(w1, 1.0); v_c0 = u_pVP * vec4(w0, 1.0); gl_Position = u_jVP * vec4(w1, 1.0); }`;

// height that a point must reach to see the sun, found by doubling the search distance
const SUNH = HEAD + /* glsl */`in vec2 uv; out vec4 o; uniform sampler2D t_in; uniform vec3 u_sun; uniform float u_stepM; void main(){ vec2 a = normalize(u_sun.xz + 1e-5) * u_stepM; float h = textureLod(t_in, uv, 0.0).r, s = textureLod(t_in, uv + a / 4096.0, 0.0).r - u_stepM * max(u_sun.y, 0.004) / max(length(u_sun.xz), 1e-3); o = vec4(max(h, s)); }`;
const OVER = HEAD + GROUND + /* glsl */`in vec2 uv; out vec4 o; uniform sampler2D t_hmap; void main(){ vec3 P = vec3((uv.x - 0.5) * 4096.0, textureLod(t_hmap, uv, 0.0).r, (uv.y - 0.5) * 4096.0); Ground g = ground(P, 1.0); float w = texture(t_nrm, uv).w; o = vec4(mix(g.alb, vec3(0.022, 0.040, 0.014), sat(w * 1.1)), 1.0); }`;

export class Terrain {
  constructor(gl, P, island) {
    this.gl = gl; this.P = P; this.island = island; this.g = P.make('terrain', FRAG, VERT); this.b = P.make('blocks', FRAG, BLOCKS); this.pS = P.make('sunheight', SUNH); this.pO = P.make('overview', OVER);
    const q = [], ix = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) q.push(i, j); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = i + j * (M + 1); ix.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    this.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, 4096 * 16, gl.DYNAMIC_DRAW); this.data = new Float32Array(4096 * 4); this.n = ix.length;
    this.vao = vao(gl, [[0, buffer(gl, new Float32Array(q)), 2], [1, this.inst, 4, gl.FLOAT, false, 0, 0, 1]], buffer(gl, new Uint16Array(ix), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER));
    const bx = [], f = (a, b, c, d) => bx.push(...a, ...b, ...c, ...c, ...b, ...d); f([0, 1, 0], [0, 1, 1], [1, 1, 0], [1, 1, 1]); f([0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1]); f([1, 0, 1], [1, 0, 0], [1, 1, 1], [1, 1, 0]); f([0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]); f([1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]); this.bvao = vao(gl, [[0, buffer(gl, new Float32Array(bx)), 3]]);
    // lowest and highest point of every tile, level by level
    let n = SIZE / M, a = new Float32Array(n * n).fill(1e9), b = new Float32Array(n * n).fill(-1e9); const H = island.H, w = M / CELL; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let y = -1; y <= w; y++) for (let x = -1; x <= w; x++) { const h = H[clamp(i * w + x, 0, N - 1) + clamp(j * w + y, 0, N - 1) * N], o = i + j * n; if (h < a[o]) a[o] = h; if (h > b[o]) b[o] = h; }
    this.mm = [[a, b, n]]; while (n > 1) { const m = n / 2, c = new Float32Array(m * m), d = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const o = 2 * i + 2 * j * n; c[i + j * m] = Math.min(a[o], a[o + 1], a[o + n], a[o + n + 1]); d[i + j * m] = Math.max(b[o], b[o + 1], b[o + n], b[o + n + 1]); } a = c; b = d; n = m; this.mm.push([a, b, n]); }
    this.sun = [0, 1].map(() => target(gl, 512, 512, ['r16f'])); this.over = target(gl, 1024, 1024, ['rgba8'], { mips: 11 });
    P.shared.t_h32 = landTexture(gl, N, N, 'r32f', H, { filter: 'nearest' }); this.hmap = landTexture(gl, N, N, 'r16f', H, { gen: true }); P.shared.t_hmap = this.hmap; P.shared.u_detail = 1;
  }
  // wood: how densely trees stand, per height sample
  setNormals(wood) {
    const I = this.island, H = I.H, d = new Float32Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = i + j * N, l = H[i ? o - 1 : o], r = H[i < N - 1 ? o + 1 : o], u = H[j ? o - N : o], e = H[j < N - 1 ? o + N : o], x = (l - r) / (2 * CELL), z = (u - e) / (2 * CELL), k = 1 / Math.sqrt(x * x + 1 + z * z); d[o * 4] = x * k; d[o * 4 + 1] = z * k; d[o * 4 + 2] = Math.min(1, Math.log2(1 + I.wear[o]) / 7); d[o * 4 + 3] = wood[o]; }
    this.P.shared.t_nrm = landTexture(this.gl, N, N, 'rgba16f', d, { gen: true });
  }
  init() { const gl = this.gl; this.over.bind(); this.pO.pass(); gl.bindTexture(gl.TEXTURE_2D, this.over[0]); gl.generateMipmap(gl.TEXTURE_2D); this.P.shared.t_land = this.over[0]; }
  sunHeight(sun) {
    const key = sun.map((v) => v.toFixed(3)).join(); if (key === this.key) return; this.key = key; let src = this.hmap; for (let k = 0; k < 9; k++) { const d = this.sun[k & 1]; d.bind(); this.pS.pass({ t_in: src, u_sun: sun, u_stepM: 8 * (1 << k) }); src = d[0]; } this.P.shared.t_tsh = src;
  }
  // which tiles, at which level; lod 5 means cells of 32 m, 0 means 1 m
  select(cam, VP, lod) {
    const D = this.data, fin = Math.floor(lod), pl = planes(VP); let n = 0;
    const box = (l, i, j) => { const [a, b, m] = this.mm[l], s = M << l, x = -SIZE / 2 + i * s, z = -SIZE / 2 + j * s, o = i + j * m; return [x, a[o], z, x + s, b[o], z + s]; };
    const near = (b, r) => { let d = 0; for (let k = 0; k < 3; k++) { const q = Math.max(b[k] - cam[k], 0, cam[k] - b[k + 3]); d += q * q; } return d < r * r; };
    const emit = (l, i, j) => { const b = box(l, i, j); if (n < 4096 && visible(pl, b)) { D.set([b[0], b[2], 1 << l, l === fin ? 1 : 0], n * 4); n++; } };
    // a node is two by two tiles; it is split where the next finer level reaches
    const node = (l, i, j) => { for (let q = 0; q < 4; q++) { const a = i * 2 + (q & 1), b = j * 2 + (q >> 1), bx = box(l, a, b); if (l > fin && near(bx, REACH * (1 << (l - 1)) )) node(l - 1, a, b); else emit(l, a, b); } };
    const m = this.mm[TOP][2] / 2; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) node(TOP, i, j);
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 4); return n;
  }
  draw(s, cam, L) {
    const gl = this.gl; if (L.blocks) { this.b.use({ u_rise: L.rise, u_tilt: L.tilt, u_mid: L.mid, u_facet: 1, u_retro: L.retro }); gl.bindVertexArray(this.bvao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, 4096); this.blocks = 4096; return 40960; }
    const n = this.select(s.cam.pos, cam.VP, L.lod); this.g.use({ u_step: L.lod % 1, u_facet: L.facet, u_retro: L.retro }); gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0, n); return n * M * M * 2;
  }
}
export function planes(m) { const r = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = r(3), o = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const a = r(i); o.push(w.map((v, k) => v + s * a[k])); } return o; }
export function visible(pl, b) { for (const p of pl) if (p[0] * (p[0] > 0 ? b[3] : b[0]) + p[1] * (p[1] > 0 ? b[4] : b[1]) + p[2] * (p[2] > 0 ? b[5] : b[2]) + p[3] < 0) return false; return true; }
