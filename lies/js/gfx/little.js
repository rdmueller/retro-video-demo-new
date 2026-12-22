// A small machine for the pictures of 1996 and 2001: corners with colour, one texture, one sun, fog.
// Its meshes have the same twelve numbers per corner as those of the studio, so whatever a game
// shows can also be put on the table as a model.
import { target, texture } from '../../../resolution/js/gfx/gl.js';
import { m4, v3 } from '../../../resolution/js/math.js';

const VERT = /* glsl */`
precision highp float; in vec3 a0, a1; in vec2 a2; in vec4 a3; uniform mat4 u_vp, u_m; uniform vec3 u_eye, u_sun, u_amb, u_dir; uniform vec4 u_col; uniform vec2 u_fogR; out vec2 v_uv; out vec4 v_c; out float v_f;
void main(){ vec4 p = u_m * vec4(a0, 1.0); vec3 n = normalize(mat3(u_m) * a1); float own = a3.a > 1.5 ? 1.0 : 0.0; v_uv = a2; v_c = vec4(a3.rgb * u_col.rgb * mix(u_amb * (0.8 + 0.2 * n.y) + u_dir * max(dot(n, u_sun), 0.0), vec3(1.0), own), min(a3.a, 1.0) * u_col.a); v_f = clamp((distance(p.xyz, u_eye) - u_fogR.x) / (u_fogR.y - u_fogR.x), 0.0, 1.0); gl_Position = u_vp * p; }`;
const FRAG = /* glsl */`
precision highp float; in vec2 v_uv; in vec4 v_c; in float v_f; out vec4 o; uniform sampler2D t_pic; uniform float u_tex, u_bits, u_gloss; uniform vec3 u_fog;
float bayer(ivec2 p){ int x = p.x & 3, y = p.y & 3, a = x ^ y; return float(((a & 1) << 3 | (y & 1) << 2 | (a & 2) | (y & 2) >> 1)) / 16.0 - 0.47; }
void main(){ vec4 c = v_c; if (u_tex > 0.0) c *= texture(t_pic, v_uv); if (c.a < 0.5 && u_gloss <= 0.0) discard; c.rgb = mix(c.rgb, u_fog, v_f * v_f); if (u_bits > 0.0) c.rgb = floor(c.rgb * 31.0 + 0.5 + bayer(ivec2(gl_FragCoord.xy)) * u_bits) / 31.0; o = vec4(c.rgb, u_gloss > 0.0 ? c.a : 1.0); }`;
const SKY = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform mat4 u_ivp; uniform vec3 u_eye, u_top, u_low, u_fog; uniform float u_clouds, u_bits;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float bayer(ivec2 p){ int x = p.x & 3, y = p.y & 3, a = x ^ y; return float(((a & 1) << 3 | (y & 1) << 2 | (a & 2) | (y & 2) >> 1)) / 16.0 - 0.47; }
void main(){ vec4 a = u_ivp * vec4(uv.x * 2.0 - 1.0, uv.y * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(a.xyz / a.w - u_eye); float y = max(d.y, 0.0); vec3 c = mix(u_low, u_top, pow(y, 0.6)); c = mix(u_fog, c, smoothstep(0.0, 0.10, d.y)); if (u_clouds > 0.0 && d.y > 0.01){ vec2 q = vec2(atan(d.x, d.z) * 2.6, d.y * 5.0); float k = n(q * 2.2) * 0.6 + n(q * 5.0) * 0.3 + n(q * 11.0) * 0.1; c = mix(c, vec3(1.0), smoothstep(0.52, 0.66, k) * smoothstep(0.02, 0.16, d.y) * smoothstep(0.75, 0.3, d.y) * u_clouds); }
  if (u_bits > 0.0) c = floor(c * 31.0 + 0.5 + bayer(ivec2(gl_FragCoord.xy)) * u_bits) / 31.0; o = vec4(c, 1.0); }`;

export class Little {
  constructor(gl, P) { this.gl = gl; if (!P.little) P.little = [P.make('little', FRAG, VERT), P.make('little sky', SKY)]; [this.p, this.s] = P.little; this.out = new Map(); this.white = texture(gl, 1, 1, 'rgba8', { data: new Uint8Array([255, 255, 255, 255]) }); }
  // a picture of w x h; its first row is the upper one, as in the pictures of the CPU
  begin(name, w, h, cam, o) {
    let T = this.out.get(name); if (!T) { T = target(this.gl, w, h, ['rgba8'], { depth: 'd24', mips: Math.floor(Math.log2(Math.max(w, h))) + 1 }); T[0].src = [w, h]; T[0].soft = 0; this.out.set(name, T); }
    const pr = m4.persp(cam.fov * Math.PI / 180, cam.aspect || w / h, cam.near || 0.2, cam.far || 400); pr[5] *= -1; const vp = m4.mul(pr, m4.look(cam.eye, cam.at, cam.up || [0, 1, 0])); this.T = T; this.U = { u_vp: vp, u_eye: cam.eye, u_sun: v3.norm(o.sun), u_amb: o.amb, u_dir: o.dir, u_fog: o.fog, u_fogR: o.fogR, u_bits: o.bits || 0, u_tex: 0, u_col: [1, 1, 1, 1], u_gloss: 0 }; this.vp = vp; const gl = this.gl; T.bind(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); this.s.pass({ ...this.U, u_ivp: m4.inv(vp), u_top: o.top, u_low: o.low, u_clouds: o.clouds || 0 }); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); return this;
  }
  mesh(m, M, o = {}) { const gl = this.gl; if (o.gloss) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } gl.bindVertexArray(m.va); const u = { ...this.U, u_m: M, u_gloss: o.gloss ? 1 : 0, t_pic: this.white }; if (o.tex) { u.t_pic = o.tex; u.u_tex = 1; } if (o.c) u.u_col = o.c.length === 4 ? o.c : [...o.c, 1]; this.p.use(u); gl.drawArrays(gl.TRIANGLES, 0, m.n); if (o.gloss) { gl.disable(gl.BLEND); gl.depthMask(true); } }
  // a drawing laid over the picture: centre and half size from -1 to 1
  flat(quad, tex, x, y, w, h) { const gl = this.gl; gl.disable(gl.DEPTH_TEST); const U = this.U; this.U = { ...U, u_vp: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], u_eye: [0, 0, 0], u_fogR: [1e6, 2e6], u_amb: [1, 1, 1], u_dir: [0, 0, 0] }; this.mesh(quad, [w, 0, 0, 0, 0, -h, 0, 0, 0, 0, 1, 0, x, y, 0, 1], { tex, gloss: true, c: [1.25, 1.25, 1.25] }); this.U = U; gl.enable(gl.DEPTH_TEST); }
  end() { const gl = this.gl, t = this.T[0]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.disable(gl.DEPTH_TEST); return t; }
}

// ---------- shapes ----------
export class Shape {
  constructor() { this.v = []; }
  put(p, n, uv, c) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], c[0], c[1], c[2], c[3] ?? 1); }
  tri(a, b, c, col, n, uv = [[0, 0], [0, 0], [0, 0]]) { const m = n || v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); [a, b, c].forEach((p, i) => this.put(p, Array.isArray(m[0]) ? m[i] : m, uv[i], Array.isArray(col[0]) ? col[i] : col)); return this; }
  quad(a, b, c, d, col, n, uv = [[0, 1], [1, 1], [1, 0], [0, 0]]) { const N = n && Array.isArray(n[0]), C = Array.isArray(col[0]), g = (l, i) => l.map((k) => i[k]), A = [0, 1, 2], B = [0, 2, 3]; this.tri(a, b, c, C ? g(A, col) : col, N ? g(A, n) : n, g(A, uv)); return this.tri(a, c, d, C ? g(B, col) : col, N ? g(B, n) : n, g(B, uv)); }
  // uv per side: (width, height) => corners
  box(p, s, col, uv) { const [x, y, z] = p, [a, b, c] = [s[0] / 2, s[1] / 2, s[2] / 2], q = (e, f, g, h, n, w, k) => this.quad(e, f, g, h, col, n, uv ? uv(w, k, n) : undefined); q([x - a, y - b, z + c], [x + a, y - b, z + c], [x + a, y + b, z + c], [x - a, y + b, z + c], [0, 0, 1], s[0], s[1]); q([x + a, y - b, z - c], [x - a, y - b, z - c], [x - a, y + b, z - c], [x + a, y + b, z - c], [0, 0, -1], s[0], s[1]); q([x + a, y - b, z + c], [x + a, y - b, z - c], [x + a, y + b, z - c], [x + a, y + b, z + c], [1, 0, 0], s[2], s[1]); q([x - a, y - b, z - c], [x - a, y - b, z + c], [x - a, y + b, z + c], [x - a, y + b, z - c], [-1, 0, 0], s[2], s[1]); q([x - a, y + b, z + c], [x + a, y + b, z + c], [x + a, y + b, z - c], [x - a, y + b, z - c], [0, 1, 0], s[0], s[2]); q([x - a, y - b, z - c], [x + a, y - b, z - c], [x + a, y - b, z + c], [x - a, y - b, z + c], [0, -1, 0], s[0], s[2]); return this; }
  // an ellipsoid of n x m faces
  blob(p, r, col, n = 8, m = 5) { const P = (i, j) => { const a = i / n * 6.28319, b = (j / m - 0.5) * Math.PI, u = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; return [[p[0] + u[0] * r[0], p[1] + u[1] * r[1], p[2] + u[2] * r[2]], v3.norm([u[0] / r[0], u[1] / r[1], u[2] / r[2]]), typeof col === 'function' ? col(u) : col]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; this.quad(...q.map((k) => k[0]), q.map((k) => k[2]), q.map((k) => k[1]), [[0, 0], [0, 0], [0, 0], [0, 0]]); } return this; }
  // rings [radius, height, colour] around the vertical axis at p
  lathe(p, rows, n = 10, uv) { for (let k = 0; k + 1 < rows.length; k++) { const [r0, y0, c0] = rows[k], [r1, y1] = rows[k + 1], sl = Math.atan2(r0 - r1, y1 - y0); for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, P = (r, y, e) => [p[0] + Math.cos(e) * r, p[1] + y, p[2] + Math.sin(e) * r], N = (e) => [Math.cos(e) * Math.cos(sl), Math.sin(sl), Math.sin(e) * Math.cos(sl)]; this.quad(P(r0, y0, b), P(r0, y0, a), P(r1, y1, a), P(r1, y1, b), c0, [N(b), N(a), N(a), N(b)], uv ? [[(i + 1) * uv[0] / n, y0 * uv[1]], [i * uv[0] / n, y0 * uv[1]], [i * uv[0] / n, y1 * uv[1]], [(i + 1) * uv[0] / n, y1 * uv[1]]] : undefined); } } return this; }
}
export const at = (x, y, z, yaw = 0, s = 1) => { const c = Math.cos(yaw) * s, d = Math.sin(yaw) * s; return [c, 0, -d, 0, 0, s, 0, 0, d, 0, c, 0, x, y, z, 1]; };
