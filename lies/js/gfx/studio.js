// The studio: a room that is black while a game runs and bright as soon as its trick is shown.
// Everything in it is made of boxes (a screen is a very thin one) and of a few meshes. One lamp
// with soft shadows, a floor without end, light from the pictures themselves when it is dark.
import { texture, target, buffer, vao } from '../../../resolution/js/gfx/gl.js';
import { m4, v3, lerp } from '../../../resolution/js/math.js';

export const W = 1920, H = 1080;                       // the stage, in units of the lettering
const FLOATS = 28, ROOM = 60000;

const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
#define sat(x) clamp(x, 0.0, 1.0)
uniform mat4 u_vp, u_sm, u_am; uniform vec3 u_eye, u_sun, u_glowP, u_glowC; uniform vec2 u_glowS; uniform float u_lamp, u_floor, u_time;
vec3 lin(vec3 c){ return c * c; }`;
const LIGHT = /* glsl */`
uniform sampler2DShadow t_sm, t_am;
float pcf(sampler2DShadow t, mat4 m, vec3 p, float r, float bias){
  vec3 q = (m * vec4(p, 1.0)).xyz * 0.5 + 0.5; if (any(greaterThan(abs(q.xy - 0.5), vec2(0.5)))) return 1.0; float s = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) s += texture(t, vec3(q.xy + vec2(i, j) * r, q.z - bias)); vec2 e = smoothstep(0.5, 0.42, abs(q.xy - 0.5)); return mix(1.0, s / 25.0, e.x * e.y);
}
// what the lamp, the bright room and the glowing picture add up to on a white surface
vec3 lit(vec3 p, vec3 n, float soft){
  float d = sat(dot(n, u_sun)), sh = d > 0.0 ? pcf(t_sm, u_sm, p + n * 0.012, 0.0009 * soft, 0.0012) : 0.0, ao = pcf(t_am, u_am, p + n * 0.02 + vec3(0.0, 0.01, 0.0), 0.0055, 0.002);
  vec3 sky = mix(vec3(0.60, 0.62, 0.66), vec3(0.66, 0.70, 0.78), n.y * 0.5 + 0.5) * mix(0.62, 1.0, ao); vec3 l = (sky * 0.74 + vec3(1.0, 0.965, 0.91) * d * sh * 0.66) * u_lamp;
  vec3 g = u_glowP - p; float r2 = dot(g, g); return l + u_glowC * (u_glowS.x * u_glowS.y) * (0.25 + 0.75 * sat(dot(n, g) / sqrt(r2))) / (r2 + 0.8 * u_glowS.y);
}`;

const BOX_V = COMMON + /* glsl */`
in vec4 a0, a1, a2, a3, a4, a5, a6, a7; out vec3 v_p, v_n, v_q; out vec2 v_uv; out vec4 v_c, v_x, v_y; flat out float v_f; uniform float u_mirror; uniform int u_pass;
void main(){
  int f = int(a0.w); vec3 n = f == 0 ? vec3(0,0,1) : f == 1 ? vec3(0,0,-1) : f == 2 ? vec3(1,0,0) : f == 3 ? vec3(-1,0,0) : f == 4 ? vec3(0,1,0) : vec3(0,-1,0);
  mat3 M = mat3(a1.xyz, a2.xyz, a3.xyz); vec3 s = vec3(length(a1.xyz), length(a2.xyz), length(a3.xyz)); v_p = M * a0.xyz + a4.xyz; if (u_mirror > 0.0) v_p.y = 2.0 * u_floor - v_p.y;
  v_n = normalize(M * (n / max(s * s, vec3(1e-9)))); v_q = a0.xyz * 2.0; v_f = a0.w; v_c = a5; v_x = vec4(a1.w, a2.w, a3.w, a4.w); v_y = vec4(s, a7.x);
  vec2 q = f < 2 ? vec2(f == 0 ? a0.x : -a0.x, a0.y) : f < 4 ? vec2(f == 2 ? -a0.z : a0.z, a0.y) : vec2(a0.x, -a0.z); v_uv = mix(a6.xy, a6.zw, vec2(q.x + 0.5, 0.5 - q.y));
  gl_Position = (u_pass == 1 ? u_sm : u_pass == 2 ? u_am : u_vp) * vec4(v_p, 1.0);
}`;
// v_x: own light, alpha, rounded edge, which faces carry the picture (0 none, 1 front, 2 front and back, 3 all, 4 a cut-out: front and back, no edge, 5 the front alone)
const BOX_F = COMMON + LIGHT + /* glsl */`
in vec3 v_p, v_n, v_q; in vec2 v_uv; in vec4 v_c, v_x, v_y; flat in float v_f; out vec4 o; uniform sampler2D t_pic; uniform vec2 u_src; uniform float u_scan, u_mirror, u_smooth; uniform int u_pass; uniform vec3 u_back;
vec4 pic(vec2 uv){ vec4 c; if (u_mirror > 0.0) return textureLod(t_pic, uv, 3.2); if (u_smooth > 0.5) return texture(t_pic, uv);
  vec2 p = uv * u_src, w = max(fwidth(p), vec2(1e-4)), i = floor(p), f = p - i; if (max(w.x, w.y) > 1.6) return texture(t_pic, uv); f = sat((f - 0.5) / w + 0.5); return textureLod(t_pic, (i + f) / u_src, 0.0); }
void main(){
  if (v_x.w > 3.5 && v_f > (v_x.w > 4.5 ? 0.5 : 1.5)) discard; if (v_x.w > 0.5 && u_pass == 0 && u_mirror == 0.0 && dot(v_n, u_eye - v_p) < 0.0) discard;  // the far side must not shine through a picture that fades
  bool has = (v_x.w > 2.5 && v_x.w < 3.5) || (v_x.w > 0.5 && v_f < 0.5) || (v_x.w > 1.5 && v_f < 1.5); vec4 c = vec4(lin(v_c.rgb), v_c.a); if (has){ vec4 t = pic(v_uv); c = vec4(lin(t.rgb) * lin(v_c.rgb), t.a * v_c.a); } else if (v_x.w > 0.5) c.rgb = u_back;
  float a = c.a * v_x.y; if (a < 0.02) discard; if (u_pass > 0) { if (a < 0.5) discard; o = vec4(1.0); return; }
  vec3 e = c.rgb; if (has && u_scan > 0.0){ float y = v_uv.y * u_src.y, rows = 1.0 / max(fwidth(y), 1e-4), k = u_scan * smoothstep(1.9, 3.4, rows) * v_x.x, d = abs(fract(y) - 0.5) * 2.0, m = max(e.r, max(e.g, e.b)); e *= mix(1.0, 1.30 * exp(-pow(d / mix(0.62, 1.05, sqrt(m)), 3.2) * 1.4), k); }
  if (u_mirror > 0.0){ float h = u_floor - v_p.y; o = vec4(e * v_x.x, a * u_mirror * exp(-h * 1.1)); return; }
  vec3 n = gl_FrontFacing ? v_n : v_n, l = lit(v_p, n, 1.0); float bev = v_x.z; if (bev > 0.0){ vec3 dq = (1.0 - abs(v_q)) * v_y.xyz * 0.5; float g = 1e3; if (v_f < 1.5) g = min(dq.x, dq.y); else if (v_f < 3.5) g = min(dq.y, dq.z); else g = min(dq.x, dq.z); l *= 1.0 + 0.30 * smoothstep(bev, 0.0, g); }
  vec3 h = normalize(u_sun + normalize(u_eye - v_p)); float sp = pow(sat(dot(n, h)), 60.0) * 0.05 * u_lamp; o = vec4(mix(c.rgb * l + sp, e, v_x.x), a);
}`;

const MESH_V = COMMON + /* glsl */`
in vec3 a0, a1; in vec2 a2; in vec4 a3; out vec3 v_p, v_n; out vec2 v_uv; out vec4 v_c; uniform mat4 u_m; uniform int u_pass; uniform vec2 u_scroll;
void main(){ v_p = (u_m * vec4(a0, 1.0)).xyz; v_n = normalize(mat3(u_m) * a1); v_uv = a2 + u_scroll; v_c = a3; gl_Position = (u_pass == 1 ? u_sm : u_pass == 2 ? u_am : u_vp) * vec4(v_p, 1.0); }`;
const MESH_F = COMMON + LIGHT + /* glsl */`
in vec3 v_p, v_n; in vec2 v_uv; in vec4 v_c; out vec4 o; uniform sampler2D t_pic; uniform vec2 u_src; uniform vec4 u_col; uniform vec3 u_inside; uniform float u_own, u_tex, u_smooth, u_cut; uniform int u_pass;
void main(){
  vec4 c = vec4(lin(v_c.rgb * u_col.rgb), v_c.a * u_col.a); if (u_tex > 0.0){ vec4 t; if (u_smooth > 0.5) t = texture(t_pic, v_uv); else { vec2 p = v_uv * u_src, w = max(fwidth(p), vec2(1e-4)), i = floor(p), f = p - i; f = sat((f - 0.5) / w + 0.5); t = max(w.x, w.y) > 1.6 ? texture(t_pic, v_uv) : textureLod(t_pic, (i + f) / u_src, 0.0); } c *= vec4(lin(t.rgb), t.a); }
  if (c.a < u_cut) discard; if (u_pass > 0){ o = vec4(1.0); return; } vec3 n = normalize(v_n); if (!gl_FrontFacing){ n = -n; if (u_inside.r >= 0.0) c.rgb = lin(u_inside); } o = vec4(mix(c.rgb * lit(v_p, n, 1.0), c.rgb, u_own), c.a);
}`;

const ROOM_F = COMMON + LIGHT + /* glsl */`
in vec2 uv; out vec4 o; uniform mat4 u_ivp; uniform vec3 u_low, u_high; uniform float u_far;
void main(){
  vec4 a = u_ivp * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(a.xyz / a.w - u_eye); vec3 wall = mix(lin(u_low), lin(u_high), smoothstep(-0.05, 0.75, d.y)); vec3 c = wall * u_lamp;
  if (d.y < -1e-4){ float s = (u_floor - u_eye.y) / d.y; vec3 p = u_eye + d * s; float k = exp(-pow(length(p.xz) / u_far, 2.0)); vec3 l = lit(p, vec3(0.0, 1.0, 0.0), 2.6); c = mix(c, lin(vec3(0.905, 0.915, 0.93)) * l * 0.90, k); }
  else { vec3 g = u_glowP + vec3(0.0, 0.0, -2.2); float s = (g.z - u_eye.z) / min(d.z, -1e-3); vec3 p = u_eye + d * s, q = p - g; q.xy = max(abs(q.xy) - u_glowS * 0.5, 0.0); c += u_glowC * 0.040 * exp(-dot(q.xy, q.xy) * 0.55) * (1.0 - u_lamp) * step(0.0, s); }
  c += lin(vec3(0.052, 0.055, 0.066)) * (1.0 - u_lamp); o = vec4(c, 1.0);
}`;
const DOWN = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t_c; uniform vec2 u_px; uniform float u_knee;
void main(){ vec3 c = texture(t_c, uv).rgb * 4.0; c += texture(t_c, uv + u_px).rgb + texture(t_c, uv - u_px).rgb + texture(t_c, uv + vec2(u_px.x, -u_px.y)).rgb + texture(t_c, uv - vec2(u_px.x, -u_px.y)).rgb; o = vec4(min(c / 8.0, vec3(4.0)), 1.0); }`;
const UP = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t_c, t_d; uniform vec2 u_px;
void main(){ vec3 c = vec3(0.0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(t_c, uv + vec2(i, j) * u_px).rgb * (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); o = vec4(mix(texture(t_d, uv).rgb, c / 16.0, 0.62), 1.0); }`;
const FINAL = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t_c, t_b; uniform float u_bloom, u_vig, u_time, u_fade; uniform vec2 u_res;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec3 c = texture(t_c, uv).rgb; c += texture(t_b, uv).rgb * u_bloom; vec2 q = (uv - 0.5) * vec2(u_res.x / u_res.y, 1.0); c *= 1.0 - u_vig * dot(q, q); vec3 x = max(c, 0.0); x = mix(x, 1.0 - exp(-(x - 0.8) * 1.6) * 0.2, step(0.8, x)); x = min(x, 1.0);
  o = vec4(sqrt(x) * u_fade + (h12(gl_FragCoord.xy + fract(u_time) * 61.0) - 0.5) / 255.0, 1.0); }`;

export class Studio {
  constructor(gl, P) {
    this.gl = gl; this.w = this.h = 0; this.tex = new Map(); this.data = new Float32Array(ROOM * FLOATS); this.scale = 1;
    this.box_ = P.make('studio box', BOX_F, BOX_V); this.mesh_ = P.make('studio mesh', MESH_F, MESH_V); this.room_ = P.make('studio room', ROOM_F); this.down = P.make('studio down', DOWN); this.up = P.make('studio up', UP); this.final = P.make('studio final', FINAL);
    const v = [], F = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]]; F.forEach(([a, b, c, s], f) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = x / 2; p[b] = y / 2; p[c] = s / 2; v.push(...p, f); } });
    // every triangle counter-clockwise from outside
    for (let i = 0; i < v.length; i += 12) { const p = (k) => v.slice(i + k * 4, i + k * 4 + 3), n = v3.cross(v3.sub(p(1), p(0)), v3.sub(p(2), p(0))), f = v[i + 3], out = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]][f]; if (v3.dot(n, out) < 0) for (let k = 0; k < 4; k++) { const q = v[i + 4 + k]; v[i + 4 + k] = v[i + 8 + k]; v[i + 8 + k] = q; } }
    this.cube = buffer(gl, new Float32Array(v)); this.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); const st = FLOATS * 4;
    this.va = gl.createVertexArray(); this.st = st; this.sun = target(gl, 2048, 2048, [], { depth: 'd32f', compare: true }); this.over = target(gl, 1024, 1024, [], { depth: 'd32f', compare: true });
    this.white = texture(gl, 1, 1, 'rgba8', { data: new Uint8Array([255, 255, 255, 255]) }); this.white.src = [1, 1];
  }
  // the attributes start at the first instance of a batch (WebGL has no base instance)
  bindAt(first) {
    const gl = this.gl, st = this.st, o = first * st; gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.cube); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); for (let i = 1; i <= 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, st, o + (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
  }
  resize(w, h) {
    if (w === this.w && h === this.h) return; const gl = this.gl; this.w = w; this.h = h; this.free?.(); const old = [];
    const max = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, max, f, w, h); old.push(() => gl.deleteRenderbuffer(r)); return r; };
    const c = rb(gl.RGBA16F), d = rb(gl.DEPTH_COMPONENT24); this.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    this.res = target(gl, w, h, ['rgba16f']); this.chain = []; let a = w, b = h; for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); this.chain.push([target(gl, a, b, ['r11']), target(gl, a, b, ['r11'])]); }
    this.free = () => { old.forEach((f) => f()); gl.deleteFramebuffer(this.ms); this.res.free(); this.chain.flat().forEach((t) => t.free()); };
  }
  // a picture of the CPU as a texture; made once, then only refilled
  image(name, w, h, rgba, o = {}) {
    const gl = this.gl; let t = this.tex.get(name); if (!t || t.w !== w || t.h !== h) { if (t) gl.deleteTexture(t); t = texture(gl, w, h, 'rgba8', { mips: Math.floor(Math.log2(Math.max(w, h))) + 1, wrap: o.wrap }); t.src = [w, h]; t.soft = o.soft ? 1 : 0; gl.bindTexture(gl.TEXTURE_2D, t); if (o.soft && gl.getExtension('EXT_texture_filter_anisotropic')) gl.texParameterf(gl.TEXTURE_2D, 0x84fe, 8); this.tex.set(name, t); }
    if (rgba) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (rgba instanceof Uint8Array || rgba instanceof Uint8ClampedArray) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer)); else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba); if (!o.flat) gl.generateMipmap(gl.TEXTURE_2D); }
    return t;
  }
  has(name) { return this.tex.get(name); }

  // ---------- one picture ----------
  // cam: { eye, at, up, fov }; the fov belongs to the 16:9 stage, other windows see more of the room
  begin(cam, o = {}) {
    const { w, h } = this, A = w / h, S = 16 / 9; this.k = A > S ? h / H : w / W; this.ox = (w / this.k - W) / 2; this.oy = (h / this.k - H) / 2; const half = Math.tan((cam.fov * Math.PI) / 360) * (A > S ? 1 : S / A), eye = cam.eye, view = m4.look(eye, cam.at, cam.up || [0, 1, 0]);
    this.cam = cam; this.view = view; this.vp = m4.mul(m4.persp(2 * Math.atan(half), A, o.near || 0.05, o.far || 200), view); this.lamp = o.lamp ?? 1; this.o = { floor: -1.45, reach: 4.5, focus: [0, 0, 0], far: 16, bloom: 1, ...o }; this.glow = null;
    this.n = 0; this.solid = []; this.glass = []; this.mirror = []; this.meshes = []; return this;
  }
  // stage coordinates of a point in the room; z < 0 means behind the camera
  at(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w; return [(x * 0.5 + 0.5) * (W + 2 * this.ox) - this.ox, (0.5 - y * 0.5) * (H + 2 * this.oy) - this.oy, w]; }

  // zp: the place that decides what is in front, for parts of one thing
  // M: 3 axes and origin as a 4x4 matrix or a position; s: size. o: c colour, own light, a alpha, bev edge, uv, face, tex
  box(M, s, o = {}) {
    if (this.n >= ROOM) return; const a = o.a ?? 1; if (a <= 0.004) return; const d = this.data, i = this.n * FLOATS, c = o.c || WHITE, u = o.uv || UNIT, m = M.length === 16 ? M : null, f = o.tex ? (o.face ?? 1) : 0;
    if (m) { d[i] = m[0] * s[0]; d[i + 1] = m[1] * s[0]; d[i + 2] = m[2] * s[0]; d[i + 4] = m[4] * s[1]; d[i + 5] = m[5] * s[1]; d[i + 6] = m[6] * s[1]; d[i + 8] = m[8] * s[2]; d[i + 9] = m[9] * s[2]; d[i + 10] = m[10] * s[2]; d[i + 12] = m[12]; d[i + 13] = m[13]; d[i + 14] = m[14]; }
    else { d[i] = s[0]; d[i + 1] = d[i + 2] = d[i + 4] = 0; d[i + 5] = s[1]; d[i + 6] = d[i + 8] = d[i + 9] = 0; d[i + 10] = s[2]; d[i + 12] = M[0]; d[i + 13] = M[1]; d[i + 14] = M[2]; }
    d[i + 3] = o.own || 0; d[i + 7] = a; d[i + 11] = o.bev || 0; d[i + 15] = f; d[i + 16] = c[0]; d[i + 17] = c[1]; d[i + 18] = c[2]; d[i + 19] = 1; d[i + 20] = u[0]; d[i + 21] = u[1]; d[i + 22] = u[2]; d[i + 23] = u[3]; d[i + 24] = 0;
    const L = a < 0.995 || o.blend ? this.glass : this.solid, t = o.tex || this.white, q = L[L.length - 1], scan = o.scan || 0, back = o.back || BACK;
    if (L === this.solid && q && q.t === t && q.scan === scan && q.back === back && q.a + q.n === this.n) q.n++; else { const p = o.zp || [d[i + 12], d[i + 13], d[i + 14]]; L.push({ t, a: this.n, n: 1, scan, back, shade: o.shade !== false, z: -(this.view[2] * p[0] + this.view[6] * p[1] + this.view[10] * p[2] + this.view[14]) }); }
    if (o.mirror && this.lamp < 0.98) this.mirror.push({ t, a: this.n, n: 1, scan: 0, back, k: o.mirror * (1 - this.lamp) }); this.n++;
  }
  // a screen or a print: thickness in the room, light of its own as long as it is dark
  card(tex, M, w, h, o = {}) { this.box(M, [w, h, o.thick ?? 0.03], { tex, own: 1 - this.lamp * 0.72, scan: 0, mirror: 0.16, ...o }); }
  // a rod from a to b
  rod(a, b, r, o = {}) { const d = v3.sub(b, a), l = v3.len(d); if (l < 1e-5) return; const z = v3.mul(d, 1 / l), x = v3.norm(v3.cross(Math.abs(z[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], z)), y = v3.cross(z, x); this.box(m4.basis(x, y, z, v3.mix(a, b, 0.5)), [r, r, l], { own: 0.55, ...o }); }
  mesh(m, M, o = {}) { this.meshes.push({ m, M, o }); }
  // triangles from an array with 12 numbers per corner: place, normal, texture, colour
  makeMesh(list, dyn) { const gl = this.gl, d = list instanceof Float32Array ? list : new Float32Array(list), b = buffer(gl, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW), s = 48; return { n: d.length / 12, b, va: vao(gl, [[0, b, 3, gl.FLOAT, false, s, 0], [1, b, 3, gl.FLOAT, false, s, 12], [2, b, 2, gl.FLOAT, false, s, 24], [3, b, 4, gl.FLOAT, false, s, 32]]) }; }
  fill(m, d) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); m.n = d.length / 12; }

  boxes(L, U, pass, mirror = 0) {
    const gl = this.gl; for (const q of L) { if (pass && !q.shade) continue; this.bindAt(q.a); this.box_.use({ ...U, u_pass: pass, t_pic: q.t, u_src: q.t.src, u_smooth: q.t.soft || 0, u_scan: q.scan, u_mirror: mirror ? q.k : 0, u_back: q.back }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, q.n); }
  }
  // Neighbours that look alike go in one call. What one can see through is drawn from back to front.
  arrange() {
    const d = this.data, pack = (L) => { if (this.n + L.reduce((k, g) => k + g.n, 0) > ROOM) return L; const out = []; let q = null; for (const g of L) { if (q && q.t === g.t && q.scan === g.scan && q.back === g.back && q.shade === g.shade) q.n += g.n; else out.push((q = { ...g, a: this.n })); d.copyWithin(this.n * FLOATS, g.a * FLOATS, (g.a + g.n) * FLOATS); this.n += g.n; } return out; };
    this.glass = pack(this.glass.sort((a, b) => b.z - a.z)); if (this.solid.length > 60) this.solid = pack(this.solid);
  }
  bodies(U, pass, glass) {
    const gl = this.gl; for (const { m, M, o } of this.meshes) { if (!!o.glass !== glass || (pass && o.shade === false)) continue; if (o.cull) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } else gl.disable(gl.CULL_FACE); const t = o.tex || this.white; gl.bindVertexArray(m.va); this.mesh_.use({ ...U, u_pass: pass, u_m: M, t_pic: t, u_src: t.src, u_smooth: t.soft || 0, u_tex: o.tex ? 1 : 0, u_col: o.c || [1, 1, 1, 1], u_own: o.own || 0, u_cut: o.cut ?? 0.02, u_inside: o.inside || [-1, 0, 0], u_scroll: o.scroll || [0, 0] }); gl.drawArrays(gl.TRIANGLES, o.first || 0, o.count ?? m.n); }
    gl.disable(gl.CULL_FACE);
  }
  // time: for the grain; out: a framebuffer other than the canvas
  end(time, fade = 1) {
    const gl = this.gl, { lamp, o, cam } = this, sun = v3.norm(o.sun || [-0.42, 0.86, 0.62]), f = o.focus, r = o.reach, look = (d, k, up) => m4.mul(m4.ortho(r, r, 0.1, r * 6), m4.look(v3.mad(f, d, r * k), f, up)), sm = look(sun, 3, [0, 1, 0]), am = look([0.02, 1, 0.03], 3, [0, 0, -1]);
    this.arrange(); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * FLOATS);
    const g = this.glow || { p: [0, 0, 0], s: [0, 0], c: [0, 0, 0] }, U = { u_vp: this.vp, u_sm: sm, u_am: am, u_eye: cam.eye, u_sun: sun, u_glowP: g.p, u_glowS: g.s, u_glowC: v3.mul(g.c, 1 - lamp * 0.9), u_lamp: lamp, u_floor: o.floor, u_time: time, u_ivp: m4.inv(this.vp), u_low: o.low || [0.93, 0.94, 0.95], u_high: o.high || [0.80, 0.83, 0.87], u_far: o.far };
    // the shadow maps still have to be bound to something while they are being drawn
    const S = { t_sm: this.over.depth, t_am: this.over.depth }, S2 = { t_sm: this.sun.depth, t_am: this.sun.depth }, S3 = { t_sm: this.sun.depth, t_am: this.over.depth };
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    for (const [T, pass, s] of [[this.sun, 1, S], [this.over, 2, S2]]) { T.bind(); gl.clear(gl.DEPTH_BUFFER_BIT); if (lamp > 0.01) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.boxes(this.solid, { ...U, ...s }, pass); this.bodies({ ...U, ...s }, pass, false); gl.disable(gl.POLYGON_OFFSET_FILL); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); this.room_.pass({ ...U, ...S3 });
    if (this.mirror.length) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); this.boxes(this.mirror, { ...U, ...S3 }, 0, 1); gl.disable(gl.BLEND); }
    gl.enable(gl.DEPTH_TEST); this.boxes(this.solid, { ...U, ...S3 }, 0); this.bodies({ ...U, ...S3 }, 0, false);
    if (this.glass.length || this.meshes.some((m) => m.o.glass)) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.bodies({ ...U, ...S3 }, 0, true); this.boxes(this.glass, { ...U, ...S3 }, 0); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.res.fb); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer?.(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    // glow: down in halves, up again
    let s = this.res[0]; for (const [d] of this.chain) { d.bind(); this.down.pass({ t_c: s, u_px: [1 / s.w, 1 / s.h] }); s = d[0]; } for (let i = this.chain.length - 2; i >= 0; i--) { const [d, u] = this.chain[i]; u.bind(); this.up.pass({ t_c: s, t_d: d[0], u_px: [1 / s.w, 1 / s.h] }); s = u[0]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); this.final.pass({ t_c: this.res[0], t_b: s, u_bloom: lerp(0.34, 0.02, lamp) * o.bloom, u_vig: lerp(0.10, 0.05, lamp), u_time: time, u_fade: fade, u_res: [this.w, this.h] });
  }
}
const WHITE = [1, 1, 1], UNIT = [0, 0, 1, 1], BACK = [0.62, 0.60, 0.56];

// matrices for things that stand, lie and turn: position, then turns around y, x, z in degrees
export function place(p, ry = 0, rx = 0, rz = 0) {
  const a = (ry * Math.PI) / 180, b = (rx * Math.PI) / 180, c = (rz * Math.PI) / 180, [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  // Ry * Rx * Rz
  return [ca * cc + sa * sb * sc, cb * sc, -sa * cc + ca * sb * sc, 0, -ca * sc + sa * sb * cc, cb * cc, sa * sc + ca * sb * cc, 0, sa * cb, -sb, ca * cb, 0, p[0], p[1], p[2], 1];
}
