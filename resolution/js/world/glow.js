// Lamps as seen by a lens: small discs that never fall below the size of a pixel.
import { HEAD } from '../gfx/chunks.js';
import { vao, buffer } from '../gfx/gl.js';
const VERT = HEAD + /* glsl */`
in vec2 a0; uniform mat4 u_VP; uniform vec4 u_gp[32]; uniform vec3 u_gc[32], u_cam; uniform vec2 u_res; uniform sampler2D t_d; out vec2 v_p; flat out vec3 v_c;
void main(){ vec4 g = u_gp[gl_InstanceID], c = u_VP * vec4(g.xyz, 1.0); vec3 n = c.xyz / max(c.w, 1e-3); vec2 s = n.xy * 0.5 + 0.5; float vis = 0.0; for (int i = 0; i < 5; i++){ vec2 o = vec2(float(i % 3) - 1.0, float(i / 3) * 2.0 - 1.0) * 2.0 / u_res; vis += step(n.z - 2e-5, textureLod(t_d, s + (i == 4 ? vec2(0.0) : o), 0.0).r) * 0.2; }
  float px = g.w / max(c.w, 0.1) * u_res.y, size = max(px, 2.2); v_p = a0; v_c = u_gc[gl_InstanceID] * vis * min(1.0, sq(px / 2.2) * 1.0 + 0.25); gl_Position = c.w > 0.1 ? vec4(n.xy + a0 * size * 2.0 / u_res, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0); }`;
const FRAG = HEAD + /* glsl */`in vec2 v_p; flat in vec3 v_c; out vec4 o; void main(){ float r = dot(v_p, v_p); if (r > 1.0) discard; o = vec4(v_c * (exp(-r * 26.0) * 6.0 + exp(-r * 5.0) * 0.55 * sq(1.0 - r)), 0.0); }`;
export class Glow {
  constructor(gl, P) { this.gl = gl; this.p = P.make('glow', FRAG, VERT); this.vao = vao(gl, [[0, buffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), 2]]); this.a = new Float32Array(128); this.c = new Float32Array(96); }
  draw(list) { const gl = this.gl, n = Math.min(32, list.length); if (!n) return; list.slice(0, n).forEach((l, i) => { this.a.set([...l.p, l.s], i * 4); this.c.set(l.c, i * 3); }); this.p.use({ u_gp: this.a, u_gc: this.c }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); }
}
