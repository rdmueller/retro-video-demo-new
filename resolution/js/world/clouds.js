// Clouds: a noise volume, baked once, and a ray that collects light on its way through it.
import { HEAD, ATMO, SKYLOOK } from '../gfx/chunks.js';
import { texture } from '../gfx/gl.js';

const NV = 64;
const BAKE = HEAD + /* glsl */`
in vec2 uv; out vec4 o; uniform float u_z;
vec3 gd(vec3 i, float per){ return normalize(h33(mod(i, per) + per * 3.1) * 2.0 - 1.0); }
float pn(vec3 p, float per){ p *= per; vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float v[8]; for (int k = 0; k < 8; k++){ vec3 g = vec3(k & 1, (k >> 1) & 1, k >> 2); v[k] = dot(gd(i + g, per), f - g); } return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y), mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z); }
float wo(vec3 p, float per){ p *= per; vec3 i = floor(p), f = p - i; float m = 1.0; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec3 g = vec3(x, y, z), r = g + h33(mod(i + g, per) + 1.3) - f; m = min(m, dot(r, r)); } return 1.0 - sqrt(m); }
void main(){ vec3 p = vec3(uv, u_z); float pf = 0.0, a = 1.0, w = 0.0, f = 4.0; for (int i = 0; i < 4; i++){ pf += pn(p, f) * a; w += a; a *= 0.55; f *= 2.0; } pf = sat(pf / w * 0.9 + 0.5);
  float w1 = wo(p, 4.0) * 0.625 + wo(p, 8.0) * 0.25 + wo(p, 16.0) * 0.125, w2 = wo(p, 8.0) * 0.625 + wo(p, 16.0) * 0.25 + wo(p, 32.0) * 0.125; o = vec4(remap(pf, -(1.0 - w1), 1.0, 0.0, 1.0), w1, w2, pf); }`;

const MARCH = HEAD + ATMO + SKYLOOK + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler3D t_vol; uniform sampler2D t_d, t_nz; uniform mat4 u_ijVP; uniform vec3 u_cam; uniform float u_time, u_frame, u_cover, u_space; uniform vec2 u_slab;
float dens(vec3 p, bool fine){ float h = (p.y - u_slab.x) / (u_slab.y - u_slab.x); if (h < 0.0 || h > 1.0) return 0.0; vec3 q = p; q.xz += u_time * vec2(7.0, 2.5); vec4 w = textureLod(t_nz, q.xz / 9200.0 + 0.13, 0.0); float cov = sat((w.r - 0.5) * 1.9 + 0.42 + (textureLod(t_nz, q.xz / 31000.0, 0.0).r - 0.5) * 1.1 + u_cover); 
  float shape = smoothstep(0.0, 0.10, h) * smoothstep(1.0, mix(0.35, 0.75, cov), h); vec4 n = textureLod(t_vol, q / 1750.0, 0.0); float d = sat(remap(n.r * shape, 1.0 - cov * 0.86, 1.0, 0.0, 1.0)); if (d <= 0.0) return 0.0; if (fine){ vec4 e = textureLod(t_vol, q / 310.0 + vec3(0.0, u_time * 0.004, 0.0), 0.0); float er = mix(e.b, 1.0 - e.b, sat(h * 3.0)); d = sat(remap(d, er * 0.34, 1.0, 0.0, 1.0)); } return d * mix(0.55, 1.25, h); }
float hg(float c, float g){ return (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
void main(){
  float d = textureLod(t_d, uv, 0.0).r; vec4 w = u_ijVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0), wd = u_ijVP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); vec3 rd = normalize(w.xyz / w.w - u_cam); float tm = d >= 1.0 ? 38000.0 : distance(wd.xyz / wd.w, u_cam); if (d >= 1.0 && rd.y < -0.002) tm = min(tm, -u_cam.y / rd.y);
  float ta = (u_slab.x - u_cam.y) / rd.y, tb = (u_slab.y - u_cam.y) / rd.y, t0 = max(min(ta, tb), 0.0), t1 = min(max(ta, tb), tm); if (abs(rd.y) < 1e-4){ t0 = 0.0; t1 = u_cam.y > u_slab.x && u_cam.y < u_slab.y ? tm : -1.0; } t1 = min(t1, 34000.0); if (t1 <= t0){ o = vec4(0, 0, 0, 1); return; }
  float n = ign(gl_FragCoord.xy, u_frame), len = t1 - t0; int S = 40; float st = min(len / float(S), 260.0 + t0 * 0.02), c = dot(rd, u_sun), T = 1.0, t = t0 + st * n, tc = 0.0, ws = 0.0; vec3 L = vec3(0.0), E = sunAt(RG + 1.3, u_sun.y) * u_sunI, up = skyLut(vec3(0, 1, 0)), side = skyLut(normalize(vec3(-u_sun.x, 0.25, -u_sun.z))); float zero = 0.0;
  for (int i = 0; i < S; i++){ if (t > t1 || T < 0.02) break; vec3 p = u_cam + rd * t; float s = dens(p, true);
    if (s > 0.0){ float od = 0.0, ls = 42.0; vec3 q = p; for (int k = 0; k < 4; k++){ q += u_sun * ls * 0.5; od += dens(q, k < 1) * ls; q += u_sun * ls * 0.5; ls *= 2.1; } float ex = s * 0.030, lt = od * 0.030; vec3 Ls = vec3(0.0); float a = 1.0, b = 1.0, g = 1.0; for (int m = 0; m < 3; m++){ Ls += E * a * exp(-lt * b) * mix(hg(c, 0.78 * g), hg(c, -0.25 * g), 0.32); a *= 0.56; b *= 0.36; g *= 0.55; } float h = (p.y - u_slab.x) / (u_slab.y - u_slab.x); Ls = Ls * 3.0 + mix(side * 0.55, up * 1.1, 0.25 + 0.75 * h) * 0.55;
      float dT = exp(-ex * st); L += T * Ls * (1.0 - dT); ws += T * (1.0 - dT); tc += t * T * (1.0 - dT); T *= dT; } t += st; }
  if (ws > 0.0){ vec4 a = aerial(uv, min(tc / ws, 23000.0) * 0.001); L = L * a.a + a.rgb * (1.0 - T); float f = smoothstep(33000.0, 15000.0, tc / ws); L *= f; T = mix(1.0, T, f); } o = vec4(L, T); }`;

export class Clouds {
  constructor(gl, P) { this.gl = gl; this.P = P; this.bake = P.make('cloud-bake', BAKE); this.p = P.make('clouds', MARCH); this.vol = texture(gl, NV, NV, 'rgba8', { d: NV, wrap: 'repeat' }); P.shared.t_vol = this.vol; P.shared.u_slab = [820, 1560]; P.shared.u_cover = 0; }
  init() { const gl = this.gl, fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, NV, NV); for (let z = 0; z < NV; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.vol, 0, z); this.bake.pass({ u_z: (z + 0.5) / NV }); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); }
  draw(out) { out.bind(); this.p.pass(); this.P.shared.t_cloud = out[0]; }
}
