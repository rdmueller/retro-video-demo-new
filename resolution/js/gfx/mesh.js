// Ordinary triangle meshes with vertex colours: the hero after 1996, buildings, the glider.
import { HEAD, GOUT } from './chunks.js';
import { vao, buffer } from './gl.js';

const VERT = HEAD + /* glsl */`
in vec3 a0, a1; in vec4 a2; uniform mat4 u_VP, u_pVP, u_jVP, u_M, u_pM; uniform float u_time, u_ptime, u_wind; out vec3 v_n, v_w, v_l; out vec4 v_col, v_c1, v_c0;
vec3 sway(vec3 p, float t){ return u_wind > 0.0 ? p + a1 * sin(t * 9.0 + p.x * 3.1 + p.z * 2.3) * 0.03 * u_wind * a2.w : p; }
void main(){ vec4 w = u_M * vec4(sway(a0, u_time), 1.0); v_l = a0; v_w = w.xyz; v_n = mat3(u_M) * a1; v_col = a2; gl_Position = u_jVP * w; v_c1 = u_VP * w; v_c0 = u_pVP * u_pM * vec4(sway(a0, u_ptime), 1.0); }`;
const FRAG = HEAD + GOUT + /* glsl */`
in vec3 v_n, v_w, v_l; in vec4 v_col; uniform float u_facet, u_rough, u_trans, u_emis, u_retro; uniform vec3 u_cam;
void main(){ vec3 g = normalize(cross(dFdx(v_w), dFdy(v_w))), n = normalize(v_n); if (dot(g, u_cam - v_w) < 0.0) g = -g; if (dot(n, u_cam - v_w) < 0.0 && u_trans > 0.0) n = -n; n = normalize(mix(n, g, u_facet)); vec3 c = v_col.rgb * v_col.rgb;
  if (u_retro > 0.0){ vec2 q = floor((abs(n.y) > 0.6 ? v_l.xz : abs(n.x) > abs(n.z) ? v_l.zy : v_l.xy) * 9.0); c *= mix(1.0, 0.82 + 0.3 * h12(q), u_retro); }
  gout(c, u_trans * (1.0 - v_col.a * u_emis), n, u_rough, u_emis * v_col.a * 9.0); }`;

export class Meshes {
  constructor(gl, P) { this.gl = gl; this.g = P.make('mesh', FRAG, VERT); this.s = P.make('mesh-sh', 'precision highp float; void main(){}', VERT); }
  // data: { pos, nor, col: Float32Array/Uint8Array (rgba), idx }
  build(d) { const gl = this.gl, m = { n: d.idx.length }; m.vao = vao(gl, [[0, buffer(gl, new Float32Array(d.pos)), 3], [1, buffer(gl, new Float32Array(d.nor)), 3], [2, buffer(gl, new Uint8Array(d.col)), 4, gl.UNSIGNED_BYTE, true]], buffer(gl, new Uint32Array(d.idx), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)); return m; }
  draw(kind, m, u) { const gl = this.gl; this[kind].use({ u_facet: 0, u_rough: 0.6, u_trans: 0, u_emis: 0, u_retro: 0, u_wind: 0, u_pM: u.u_M, ...u }); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); return m.n / 3; }
}

// surface nets: turns a distance function into triangles. field(x, y, z) -> [distance, r, g, b, emission]
export function surfaceNet(field, lo, hi, h, smoothN = true) {
  const n = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)[0];
  const V = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; let m = 0; for (let q = 0; q < 8; q++) { const d = D[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; c.push(d); if (d < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, s = 0; for (const [a, b] of E) { if ((c[a] < 0) === (c[b] < 0)) continue; const t = c[a] / (c[a] - c[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); s++; }
    const p = [lo[0] + (i + x / s) * h, lo[1] + (j + y / s) * h, lo[2] + (k + z / s) * h], e = h * 0.35, f = (a, b, c2) => field(p[0] + a, p[1] + b, p[2] + c2)[0]; let g = [f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)]; const l = Math.hypot(...g) || 1; g = g.map((v) => v / l);
    V[id(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(...g); const q = field(p[0] - g[0] * h * 0.12, p[1] - g[1] * h * 0.12, p[2] - g[2] * h * 0.12); col.push(q[1] * 255, q[2] * 255, q[3] * 255, q[4] * 255);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const d = D[id(i, j, k)] < 0;
    if (d !== D[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !d);
    if (d !== D[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !d);
    if (d !== D[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !d);
  }
  return { pos, nor, col, idx };
}
