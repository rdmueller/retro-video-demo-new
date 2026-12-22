// Blades of grass around the camera, in three rings: the farther, the wider and the simpler.
// Every blade is computed from its number, nothing is stored.
import { HEAD, GOUT } from '../gfx/chunks.js';
import { vao, buffer } from '../gfx/gl.js';
import { LANDH } from './ground.js';

const RINGS = [{ cell: 0.34, n: 96, seg: 3, w: 0.016, r0: 0, r1: 15 }, { cell: 0.95, n: 104, seg: 2, w: 0.042, r0: 12, r1: 46 }, { cell: 2.7, n: 108, seg: 1, w: 0.115, r0: 38, r1: 136 }], BLADES = 11;
const VERT = HEAD + LANDH + /* glsl */`
uniform sampler2D t_nrm, t_nz; in vec4 a0; uniform mat4 u_VP, u_pVP, u_jVP; uniform vec3 u_cam; uniform vec4 u_ring; uniform vec2 u_far; uniform float u_time, u_ptime, u_grass; uniform int u_side; out vec3 v_col, v_n; out float v_h; out vec4 v_c1, v_c0;
float gust(vec2 p, float t){ return textureLod(t_nz, p / 95.0 - t * vec2(0.055, 0.02), 0.0).r - 0.35; }
void main(){
  vec2 id = vec2(gl_InstanceID % u_side, gl_InstanceID / u_side) - float(u_side) * 0.5 + floor(u_cam.xz / u_ring.x); vec2 r = h22(id + 0.5), r2 = h22(id * 1.7 + a0.w * 7.3); vec2 b = (id + r) * u_ring.x + (r2 - 0.5) * u_ring.x * 1.7;
  float d = distance(vec3(b.x, u_cam.y, b.y), u_cam), y = landH1(b); vec4 nt = textureLod(t_nrm, b / 4096.0 + 0.5, 0.0); float ny = sqrt(max(0.0, 1.0 - dot(nt.xy, nt.xy))), patchy = textureLod(t_nz, b / 47.0 + 0.3, 0.0).r;
  float on = smoothstep(u_ring.z * 1.18, u_ring.z, d) * smoothstep(u_ring.w * 0.8, u_ring.w, d + 0.001) * smoothstep(2.4, 4.5, y) * smoothstep(0.84, 0.92, ny + (r2.x - 0.5) * 0.08) * smoothstep(0.75, 0.3, nt.w) * step(y, 260.0) * u_grass; if (u_ring.w <= 0.0) on = smoothstep(u_ring.z * 1.18, u_ring.z, d) * smoothstep(2.4, 4.5, y) * smoothstep(0.84, 0.92, ny) * smoothstep(0.75, 0.3, nt.w) * u_grass;
  float h = (0.26 + 0.50 * r2.y * r2.y + 0.34 * sat(patchy * 1.6 - 0.4)) * on, a = (r2.x + r.y) * 6.2831853, t = a0.y; vec2 dir = vec2(cos(a), sin(a)), side = vec2(-dir.y, dir.x); bool flower = r2.x * 7.13 - floor(r2.x * 7.13) > 0.93 && a0.w < 2.0; if (flower) h *= 1.18;
  float g1 = gust(b, u_time), g0 = gust(b, u_ptime); vec2 wind = vec2(0.85, 0.35); float bend = 0.30 + 0.35 * r.x; float wd = u_ring.y * (flower ? (t > 0.99 ? 2.6 : 0.35) : 1.0 - t * t * 0.92) * (0.7 + 0.6 * r.x);
  vec2 o1 = dir * bend * h * t * t + wind * (g1 * 1.1 + 0.05 * sin(u_time * 7.0 + a * 3.0)) * h * t * t, o0 = dir * bend * h * t * t + wind * (g0 * 1.1 + 0.05 * sin(u_ptime * 7.0 + a * 3.0)) * h * t * t; vec3 s = vec3(side.x, 0.0, side.y) * a0.x * wd * step(1e-3, h); vec3 vd = normalize(u_cam - vec3(b.x, y, b.y));
  vec3 p = vec3(b.x + o1.x, y + h * t * (1.0 - 0.35 * bend * t) - 0.04, b.y + o1.y) + s, q = vec3(b.x + o0.x, y + h * t * (1.0 - 0.35 * bend * t) - 0.04, b.y + o0.y) + s; v_h = t; v_n = normalize(vec3(nt.x, ny, nt.y) + vec3(dir.x, 0.0, dir.y) * 0.45 + vec3(side.x, 0.0, side.y) * a0.x * 0.35);
  vec3 lo = vec3(0.030, 0.062, 0.012), hi = mix(vec3(0.120, 0.200, 0.036), vec3(0.260, 0.240, 0.075), sat(patchy * 1.3 - 0.25 + (r.y - 0.5) * 0.7)); v_col = mix(lo, hi, t * 0.95 + 0.05) * (0.8 + 0.4 * r2.y); if (flower && t > 0.6) v_col = r.x < 0.35 ? vec3(0.85, 0.84, 0.78) : r.x < 0.62 ? vec3(0.90, 0.56, 0.04) : r.x < 0.85 ? vec3(0.72, 0.09, 0.06) : vec3(0.36, 0.20, 0.72);
  v_c1 = u_VP * vec4(p, 1.0); v_c0 = u_pVP * vec4(q, 1.0); gl_Position = h > 1e-3 ? u_jVP * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const FRAG = HEAD + GOUT + /* glsl */`in vec3 v_col, v_n; in float v_h; void main(){ gout(v_col, 0.85 * v_h, v_n, 0.6, 0.0); }`;

export class Grass {
  constructor(gl, P) {
    this.gl = gl; this.p = P.make('grass', FRAG, VERT);
    this.rings = RINGS.map((r) => { const v = [], ix = []; for (let b = 0; b < BLADES; b++) { const o = v.length / 4; for (let k = 0; k < r.seg; k++) v.push(-1, k / r.seg, 0, b, 1, k / r.seg, 0, b); v.push(0, 1, 0, b); for (let k = 0; k < r.seg - 1; k++) { const q = o + k * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } const q = o + (r.seg - 1) * 2; ix.push(q, q + 1, q + 2); } return { ...r, count: ix.length, vao: vao(gl, [[0, buffer(gl, new Float32Array(v)), 4]], buffer(gl, new Uint16Array(ix), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)) }; });
  }
  draw(cam, above, amount) {                               // above: height of the camera over the ground
    const gl = this.gl; let t = 0; if (amount <= 0) return 0; for (const r of this.rings) { if (above > r.r1 * 1.1) continue; this.p.use({ u_ring: [r.cell, r.w, r.r1, r.r0], u_side: r.n, u_grass: amount }); gl.bindVertexArray(r.vao); gl.drawElementsInstanced(gl.TRIANGLES, r.count, gl.UNSIGNED_SHORT, 0, r.n * r.n); t += r.count / 3 * r.n * r.n; } return Math.round(t * 0.4);
  }
}
