// The stuff the film is made of. Every cube is one instance; only the three faces that can
// be seen are emitted. Two kinds: "Morph" cubes travel between two stored places on the GPU,
// "Dyn" cubes are written by JavaScript every frame.
import { HEAD, GOUT } from './chunks.js';
import { vao, buffer } from './gl.js';

const CORE = /* glsl */`
uniform mat4 u_VP, u_pVP, u_jVP; uniform vec4 u_eye, u_model, u_pmodel;   // model: origin and scale
out vec3 v_q, v_n, v_w; out vec4 v_c1, v_c0; flat out vec4 v_col; flat out float v_rough;
void emitCube(vec3 c, vec3 s, vec4 q, vec3 pc, vec3 ps, vec4 pq){
  int ax = gl_VertexID / 6, k = gl_VertexID % 6; vec2 e = vec2(k == 1 || k == 2 || k == 4 ? 1.0 : -1.0, k == 2 || k == 4 || k == 5 ? 1.0 : -1.0);
  vec4 iq = vec4(-q.xyz, q.w); vec3 view = qrot(iq, u_eye.xyz - c * u_eye.w); float sg = view[ax] >= 0.0 ? 1.0 : -1.0;
  vec3 l, n = vec3(0.0); l[ax] = sg; l[(ax + 1) % 3] = e.x; l[(ax + 2) % 3] = e.y * sg; n[ax] = sg;
  v_q = l; v_n = n; v_w = c + qrot(q, l * s); gl_Position = u_jVP * vec4(v_w, 1.0); v_c1 = u_VP * vec4(v_w, 1.0); v_c0 = u_pVP * vec4(pc + qrot(pq, l * ps), 1.0);
  if (s.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const MORPH = HEAD + /* glsl */`
in vec4 a0, a1, a2, a3, a4; uniform float u_time, u_ptime, u_flash, u_arc, u_pop, u_gap; uniform vec3 u_ease; uniform vec4 u_wave, u_turn, u_pturn, u_pivot; flat out vec4 v_quat;
vec4 qmul(vec4 a, vec4 b){ return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
` + CORE + /* glsl */`
// u_turn: rotates the whole set around u_pivot. u_ease: start, duration, spread of delays. u_wave: a front that runs along x.
float phase(float t){ float d = a4.x * u_ease.z + (u_wave.w > 0.0 ? (a1.x - u_wave.x) * u_wave.y : 0.0); return sat((t - u_ease.x - d) / u_ease.y); }
void place(float t, vec4 model, vec4 turn, out vec3 c, out float s, out vec4 q, out float k){
  float p = phase(t), e = p * p * p * (p * (p * 6.0 - 15.0) + 10.0), hump = 4.0 * p * (1.0 - p); k = p;
  vec3 A = a0.xyz, B = a1.xyz, dir = normalize(h33(a1.xyz * 0.37 + a4.w * 91.0) - 0.5);
  c = mix(A, B, e) + dir * hump * u_pop * (0.3 + a4.w) + vec3(0.0, hump * u_arc * (0.4 + a4.z), 0.0); s = mix(a0.w, a1.w, a0.w == 0.0 ? sat(p * 1.6) : e) * (1.0 + 0.18 * hump);
  q = qaxis(dir, 2.0 * PI * floor(a4.y * 3.0 + 0.5) * e); if (u_pivot.w > 0.0){ c = u_pivot.xyz + qrot(turn, c - u_pivot.xyz); q = qmul(turn, q); } c = model.xyz + c * model.w; s *= model.w * 0.5 * u_gap;
}
void main(){ vec3 c, pc; float s, ps, k, pk; vec4 q, pq; place(u_time, u_model, u_turn, c, s, q, k); place(u_ptime, u_pmodel, u_pturn, pc, ps, pq, pk);
  float e = smoothstep(0.35, 0.65, k), em = mix(a2.w * a2.w, a3.w * a3.w, e) * 32.0; v_col = vec4(mix(a2.rgb * a2.rgb, a3.rgb * a3.rgb, e), em + u_flash * 4.0 * k * (1.0 - k)); v_rough = 0.35; v_quat = q; emitCube(c, vec3(s), q, pc, vec3(ps), pq); }`;

const DYN = HEAD + /* glsl */`
in vec4 a0, a1, a2, a3, a4; flat out vec4 v_quat;
` + CORE + /* glsl */`
void main(){ v_col = a3; v_rough = a1.w; v_quat = a2; emitCube(u_model.xyz + a0.xyz * u_model.w, a1.xyz * u_model.w * 0.5, a2, u_pmodel.xyz + a4.xyz * u_pmodel.w, a1.xyz * u_pmodel.w * 0.5, a2); }`;

// rounded edges, faked in the normal: this is what catches the light
const EDGE = /* glsl */`
in vec3 v_q, v_n, v_w; flat in vec4 v_col, v_quat; flat in float v_rough; uniform float u_bevel;
vec3 cubeNormal(out float edge){ vec3 a = abs(v_q), fw = fwidth(v_q), w = vec3(max(u_bevel, 0.0001)), m = (1.0 - abs(v_n)); float px = max(fw.x, max(fw.y, fw.z));
  float keep = 1.0 - smoothstep(0.10, 0.5, px); vec3 b = smoothstep(1.0 - w, vec3(1.0), a) * m; edge = max(b.x, max(b.y, b.z)) * keep; return normalize(qrot(v_quat, v_n + sign(v_q) * b * b * 0.8 * keep)); }
`;
const FRAG = HEAD + GOUT + EDGE + /* glsl */`
void main(){ float ed; vec3 n = cubeNormal(ed); vec2 f = v_q.xy * v_q.xy * (1.0 - abs(v_n.xy)); float core = 1.0 - 0.45 * max(max(abs(v_q.x) * (1.0 - abs(v_n.x)), abs(v_q.y) * (1.0 - abs(v_n.y))), abs(v_q.z) * (1.0 - abs(v_n.z)));
  gout(v_col.rgb * (1.0 - 0.25 * ed), 0.0, n, mix(v_rough, 0.55, ed), v_col.a * core * (1.0 - 0.75 * ed)); }`;

// simple forward shading for the mirror image in the floor; alpha = height above the mirror
const MIRROR = HEAD + EDGE + /* glsl */`
out vec4 o; uniform float u_waterY; uniform vec3 u_sun, u_sunC, u_ambC;
void main(){ if (v_w.y < u_waterY - 0.002) discard; float ed; vec3 n = cubeNormal(ed); o = vec4(v_col.rgb * (v_col.a + u_ambC * (0.6 + 0.4 * n.y) + u_sunC * max(dot(n, u_sun), 0.0)), max(v_w.y - u_waterY, 0.0)); }`;

const DEPTH = `precision highp float; void main(){}`;

// top-down map of emitted light, blurred later: colour bleeding from thousands of lamps
const SPLAT = (dyn) => HEAD + /* glsl */`
in vec4 a0, a1, a2, a3, a4; uniform vec4 u_model, u_lf; uniform float u_time, u_lfPx; uniform vec3 u_ease; uniform vec4 u_wave; out vec4 v_c;
void main(){ ${dyn ? 'vec3 p = a0.xyz; float s = a1.x * a1.z * 0.5 + a1.x * a1.y * 0.5; vec4 c = a3;' : `float k = sat((u_time - u_ease.x - a4.x * u_ease.z - (u_wave.w > 0.0 ? (a1.x - u_wave.x) * u_wave.y : 0.0)) / u_ease.y), e = smoothstep(0.0, 1.0, k); vec3 p = mix(a0.xyz, a1.xyz, e); float s = mix(a0.w, a1.w, e); s *= s; vec4 c = mix(vec4(a2.rgb * a2.rgb, a2.w * a2.w * 32.0), vec4(a3.rgb * a3.rgb, a3.w * a3.w * 32.0), e);`}
  vec3 w = u_model.xyz + p * u_model.w; v_c = vec4(c.rgb * c.a * s * sq(u_model.w) / sq(u_lf.z / u_lfPx) / 4.0, 1.0); gl_Position = c.a > 0.0 && s > 0.0 ? vec4((w.x - u_lf.x) / u_lf.z * 2.0, (w.z - u_lf.y) / u_lf.z * 2.0, 0.0, 1.0) : vec4(3.0); gl_PointSize = 2.0; }`;
const SPLATF = HEAD + `in vec4 v_c; out vec4 o; void main(){ o = v_c; }`;

export const REST = { u_ease: [-1e6, 1, 0], u_wave: [0, 0, 0, 0], u_flash: 0, u_arc: 0, u_pop: 0, u_gap: 1.001, u_turn: [0, 0, 0, 1], u_pturn: [0, 0, 0, 1], u_pivot: [0, 0, 0, 0] };

export class Cubes {
  constructor(gl, P) {
    this.gl = gl; this.P = P;
    this.prog = {};
    for (const [k, vs, dyn] of [['m', MORPH, false], ['d', DYN, true]]) this.prog[k] = { g: P.make('cube-' + k, FRAG, vs), s: P.make('cube-sh-' + k, DEPTH, vs), r: P.make('cube-mir-' + k, MIRROR, vs), l: P.make('cube-lf-' + k, SPLATF, SPLAT(dyn)) };
  }
  draw(kind, set, u) {                     // kind: g, s, r or l
    if (!set || !set.count) return;
    const gl = this.gl, p = this.prog[set.kind][kind]; p.use({ ...REST, ...set.u, ...u }); gl.bindVertexArray(set.vao);
    const first = set.first || 0, n = set.count;
    if (first !== set.bound) { set.bind(first); set.bound = first; }
    if (kind === 'l') gl.drawArraysInstanced(gl.POINTS, 0, 1, n); else gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, n);
  }
}

// cubes = [{ a:[x,y,z,size], b:[...], ca:[r,g,b,e], cb:[...], d:delay, spin, arc }]
// colours are 0..1 as seen on screen; e is emission, 0..32
export class Morph {
  constructor(gl, list, sortX = false) {
    this.gl = gl; this.kind = 'm'; this.u = {}; this.total = this.count = list.length; this.first = 0;
    if (sortX) list.sort((p, q) => p.b[0] - q.b[0]);
    this.xs = sortX ? Float32Array.from(list, (c) => c.b[0]) : null;
    const n = list.length, f = new Float32Array(n * 8), c = new Uint8Array(n * 12), F = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
    list.forEach((q, i) => {
      f.set(q.a, i * 8); f.set(q.b, i * 8 + 4);
      const ca = q.ca || q.cb, cb = q.cb; for (let k = 0; k < 3; k++) { c[i * 12 + k] = F(ca[k]); c[i * 12 + 4 + k] = F(cb[k]); }
      c[i * 12 + 3] = F(Math.sqrt((ca[3] || 0) / 32)); c[i * 12 + 7] = F(Math.sqrt((cb[3] || 0) / 32));
      c[i * 12 + 8] = F(q.d || 0); c[i * 12 + 9] = F(q.spin || 0); c[i * 12 + 10] = F(q.arc || 0); c[i * 12 + 11] = F(q.seed ?? ((i * 0.618034) % 1));
    });
    this.fb = buffer(gl, f); this.cb = buffer(gl, c); this.vao = gl.createVertexArray(); this.bound = -1;
  }
  bind(first) {
    const gl = this.gl; gl.bindVertexArray(this.vao);
    const at = (s, b, n, t, nrm, st, off) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(s); gl.vertexAttribPointer(s, n, t, nrm, st, off + first * st); gl.vertexAttribDivisor(s, 1); };
    at(0, this.fb, 4, gl.FLOAT, false, 32, 0); at(1, this.fb, 4, gl.FLOAT, false, 32, 16); at(2, this.cb, 4, gl.UNSIGNED_BYTE, true, 12, 0); at(3, this.cb, 4, gl.UNSIGNED_BYTE, true, 12, 4); at(4, this.cb, 4, gl.UNSIGNED_BYTE, true, 12, 8);
  }
  range(x0, x1) {                          // only the part of a sorted set that can be in view
    const find = (x) => { let lo = 0, hi = this.total; while (lo < hi) { const m = (lo + hi) >> 1; if (this.xs[m] < x) lo = m + 1; else hi = m; } return lo; };
    this.first = find(x0); this.count = find(x1) - this.first;
  }
}

export class Dyn {
  constructor(gl, max) { this.gl = gl; this.kind = 'd'; this.u = {}; this.max = max; this.count = 0; this.data = new Float32Array(max * 20); this.buf = buffer(gl, this.data.byteLength, gl.DYNAMIC_DRAW); this.vao = vao(gl, [0, 1, 2, 3, 4].map((s) => [s, this.buf, 4, gl.FLOAT, false, 80, s * 16, 1])); this.bound = 0; }
  bind() {}
  begin() { this.count = 0; return this; }
  // position, size (number or vec3), colour, emission, previous position, rotation, roughness
  add(x, y, z, s, r, g, b, e = 0, px = x, py = y, pz = z, q = null, rough = 0.35) {
    if (this.count >= this.max) return; const d = this.data, o = this.count++ * 20;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0;
    if (typeof s === 'number') { d[o + 4] = d[o + 5] = d[o + 6] = s; } else { d[o + 4] = s[0]; d[o + 5] = s[1]; d[o + 6] = s[2]; } d[o + 7] = rough;
    if (q) { d[o + 8] = q[0]; d[o + 9] = q[1]; d[o + 10] = q[2]; d[o + 11] = q[3]; } else { d[o + 8] = d[o + 9] = d[o + 10] = 0; d[o + 11] = 1; }
    d[o + 12] = r * r; d[o + 13] = g * g; d[o + 14] = b * b; d[o + 15] = e; d[o + 16] = px; d[o + 17] = py; d[o + 18] = pz; d[o + 19] = 0;
  }
  end() { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * 20); return this; }
}
