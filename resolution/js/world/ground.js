// GLSL shared by everything that touches the island: height, small-scale noise, and what the ground is made of.
import { HEAD } from '../gfx/chunks.js';
import { target, texture } from '../gfx/gl.js';

export const LANDH = /* glsl */`
uniform sampler2D t_h32;
float hRaw(ivec2 i){ return texelFetch(t_h32, clamp(i, ivec2(0), ivec2(1023)), 0).r; }
vec4 cub(float f){ return vec4(((-0.5 * f + 1.0) * f - 0.5) * f, (1.5 * f - 2.5) * f * f + 1.0, ((-1.5 * f + 2.0) * f + 0.5) * f, (0.5 * f - 0.5) * f * f); }
float landH(vec2 p){ vec2 q = (p + 2048.0) * 0.25 - 0.5, fl = floor(q), f = q - fl; ivec2 i = ivec2(fl); vec4 a = cub(f.x), b = cub(f.y); float h = 0.0;
  for (int k = 0; k < 4; k++) h += b[k] * (hRaw(i + ivec2(-1, k - 1)) * a.x + hRaw(i + ivec2(0, k - 1)) * a.y + hRaw(i + ivec2(1, k - 1)) * a.z + hRaw(i + ivec2(2, k - 1)) * a.w); return h; }
float landH1(vec2 p){ vec2 q = (p + 2048.0) * 0.25 - 0.5, fl = floor(q), f = q - fl; ivec2 i = ivec2(fl); return mix(mix(hRaw(i), hRaw(i + ivec2(1, 0)), f.x), mix(hRaw(i + ivec2(0, 1)), hRaw(i + ivec2(1, 1)), f.x), f.y); }
`;

// albedo, roughness and fine relief of the ground at a point
export const GROUND = /* glsl */`
uniform sampler2D t_nrm, t_nz, t_nn; uniform float u_detail;
struct Ground { vec3 alb; vec3 n; float rough; float trans; };
Ground ground(vec3 P, float bias){
  Ground g; vec4 nt = texture(t_nrm, P.xz / 4096.0 + 0.5, bias); vec3 n = normalize(vec3(nt.x, max(0.02, sqrt(max(0.0, 1.0 - dot(nt.xy, nt.xy)))), nt.y)); float wear = nt.z, wood = nt.w;
  vec4 a = texture(t_nz, P.xz / 5.3), b = texture(t_nz, P.xz / 47.0 + 0.3), c = texture(t_nz, P.zx / 390.0 + 0.7); float mac = c.r - 0.5, mid = b.r - 0.5;
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec4 rx = texture(t_nz, P.zy / vec2(17.0, 23.0)), rz = texture(t_nz, P.xy / vec2(17.0, 23.0)), ry = texture(t_nz, P.xz / 19.0), rk = rx * w.x + ry * w.y + rz * w.z;
  vec4 sx = texture(t_nn, P.zy / 17.0) - 0.5, sz = texture(t_nn, P.xy / 17.0) - 0.5, sy = texture(t_nn, P.xz / 19.0) - 0.5, sg = texture(t_nn, P.xz / 3.1) - 0.5;
  float rock = smoothstep(0.80, 0.66, n.y + mid * 0.22 + mac * 0.10), high = P.y + mid * 90.0 + mac * 160.0;
  // meadow and heath
  vec3 lush = mix(vec3(0.050, 0.098, 0.018), vec3(0.120, 0.160, 0.030), a.r), dry = mix(vec3(0.165, 0.150, 0.050), vec3(0.105, 0.085, 0.034), b.a); vec3 grass = mix(lush, dry, sat(0.28 + mac * 1.5 + mid * 0.7 + (P.y - 120.0) / 700.0)) * (0.72 + 0.56 * a.b); grass = mix(grass, vec3(0.030, 0.034, 0.014), wood * 0.75);
  // stone with layers, brighter where water has washed it
  float lay = 0.5 + 0.5 * sin(P.y * 0.42 + c.a * 9.0 + rk.r * 3.0); vec3 stone = mix(vec3(0.115, 0.105, 0.098), vec3(0.270, 0.245, 0.215), sat(rk.r * 0.9 + lay * 0.35 - 0.12)) * mix(0.55, 1.12, smoothstep(0.02, 0.30, rk.g)); stone = mix(stone, vec3(0.09, 0.10, 0.045), smoothstep(0.55, 0.85, rk.b + n.y * 0.35) * 0.55 * smoothstep(620.0, 380.0, P.y));
  vec3 gravel = mix(vec3(0.17, 0.155, 0.135), vec3(0.30, 0.275, 0.24), a.b); grass = mix(grass, gravel, sat(wear * 1.1 - 0.25 + mid * 0.8) * 0.65);
  g.alb = mix(grass, stone, rock); g.rough = mix(0.95, 0.82, rock); g.trans = 0.25 * (1.0 - rock);
  vec2 sl = sg.xy * mix(0.9, 0.0, rock); vec3 rn = vec3(0.0, sx.w, sx.z) * w.x + vec3(sy.z, 0.0, sy.w) * w.y + vec3(sz.z, sz.w, 0.0) * w.z;
  float snow = smoothstep(560.0, 690.0, high) * smoothstep(0.50, 0.70, n.y + mid * 0.25 + (P.y - 700.0) * 0.0004); g.alb = mix(g.alb, vec3(0.80, 0.84, 0.90), snow); g.rough = mix(g.rough, 0.55, snow); g.trans *= 1.0 - snow;
  float shore = smoothstep(5.0, 1.6, P.y + mid * 3.0) * (1.0 - rock); vec3 sand = mix(vec3(0.34, 0.28, 0.185), vec3(0.24, 0.20, 0.14), a.r); g.alb = mix(g.alb, sand, shore); float wet = smoothstep(1.5, 0.1, P.y); g.alb *= mix(1.0, 0.42, wet); g.rough = mix(g.rough, 0.35, wet); g.trans *= 1.0 - shore;
  g.n = normalize(n - vec3(sl.x, 0.0, sl.y) * u_detail * (1.0 - snow * 0.7) - rn * 2.1 * rock * u_detail); return g;
}
`;

const NOISE = HEAD + /* glsl */`
in vec2 uv; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
float gr(vec2 i, float per, vec2 d){ i = mod(i, per); float a = h12(i + per * 7.0) * 6.2831853; return dot(vec2(cos(a), sin(a)), d); }
float pn(vec2 p, float per){ vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return 1.5 * mix(mix(gr(i, per, f), gr(i + vec2(1, 0), per, f - vec2(1, 0)), u.x), mix(gr(i + vec2(0, 1), per, f - vec2(0, 1)), gr(i + vec2(1, 1), per, f - vec2(1, 1)), u.x), u.y); }
float fb(vec2 p, float per, int n, bool rid){ float a = 1.0, s = 0.0, w = 0.0; for (int i = 0; i < n; i++){ float v = pn(p * per, per); s += a * (rid ? 1.0 - 2.0 * abs(v) : v); w += a; a *= 0.55; per *= 2.0; } return s / w; }
vec2 cell(vec2 p, float per){ p *= per; vec2 i = floor(p), f = p - i; float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), r = g + h22(mod(i + g, per) + 3.7) - f; float d = dot(r, r); if (d < a){ b = a; a = d; } else if (d < b) b = d; } return vec2(sqrt(a), sqrt(b) - sqrt(a)); }
float soft(vec2 p){ return fb(p, 14.0, 5, false); }
float hard(vec2 p){ vec2 c = cell(p, 9.0), e = cell(p, 23.0); return fb(p, 6.0, 6, true) * 0.55 + sat(c.y * 2.4) * 0.35 + sat(e.y * 2.6) * 0.16; }
void main(){ vec2 c = cell(uv, 9.0); float e = 1.0 / 512.0; o0 = vec4(0.5 + 0.75 * fb(uv, 6.0, 6, false), sat(c.y * 0.9), 0.5 + 0.8 * fb(uv, 48.0, 4, false), 0.5 + 0.5 * fb(uv, 5.0, 6, true));
  vec2 s = vec2(soft(uv + vec2(e, 0)) - soft(uv - vec2(e, 0)), soft(uv + vec2(0, e)) - soft(uv - vec2(0, e))), h = vec2(hard(uv + vec2(e, 0)) - hard(uv - vec2(e, 0)), hard(uv + vec2(0, e)) - hard(uv - vec2(0, e))); o1 = vec4(0.5 + s * 1.6, 0.5 + h * 1.6); }`;

export class GroundNoise {
  constructor(gl, P) { this.gl = gl; this.p = P.make('noise', NOISE); this.t = target(gl, 512, 512, ['rgba8', 'rgba8'], { mips: 10, wrap: 'repeat' }); Object.assign(P.shared, { t_nz: this.t.tex[0], t_nn: this.t.tex[1] }); }
  init() { const gl = this.gl, ext = gl.getExtension('EXT_texture_filter_anisotropic'); this.t.bind(); this.p.pass(); for (const t of this.t.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 6); } }
}
export const landTexture = (gl, w, h, fmt, data, o = {}) => texture(gl, w, h, fmt, { data, type: 'float', ...o });
