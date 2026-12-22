// The screen the old games are seen on: a tube with its lines and its glow. When it is dark,
// the glass shows who is sitting in front of it.
import { texture } from '../../resolution/js/gfx/gl.js';

const FRAG = /* glsl */`
precision highp float; precision highp int;
#define sat(x) clamp(x, 0.0, 1.0)
in vec2 uv; out vec4 o;
uniform sampler2D t_pic; uniform vec2 u_out, u_src; uniform vec4 u_rect, u_open, u_ball, u_him, u_her, u_glass; uniform vec2 u_style;
uniform float u_scan, u_curve, u_soft, u_halo, u_round, u_room, u_lamp, u_noise, u_time, u_gain;

float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 lin(vec3 c){ return c * c; }

// one lookup with hard pixels whose edges are smoothed over one pixel of the display
vec3 pixel(vec2 p, vec2 w){ vec2 i = floor(p), f = p - i; f = sat((f - 0.5) / max(w, vec2(1e-3)) + 0.5); return lin(texture(t_pic, (i + f) / u_src).rgb); }

// ---------- the room, mirrored in the glass ----------
float ell(vec2 p, vec2 r){ float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * sat(dot(q, d) / dot(d, d))) - r; }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float un(float a, float b, float k){ float h = sat(0.5 + 0.5 * (b - a) / k); return mix(b, a, h) - k * h * (1.0 - h); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// style: 0 man (5: grey), 1 girl with pigtails, 2 young woman, 3 old man, 4 woman of sixty. Returns body, skin, hair
const vec2 HEAD0 = vec2(0.0, 0.31);
vec3 person(vec2 p, vec4 a, float st){
  if (st > 4.5) st = 0.0;
  p = (p - a.xy) / a.z; float big = st > 0.5 && st < 1.5 ? 1.22 : 1.0, old = step(2.5, st) * step(st, 3.5); vec2 n = vec2(0.0, 0.02), q = (rot(a.w) * (p - n) + n - HEAD0) / big;
  float wide = st < 0.5 ? 0.45 : old > 0.5 ? 0.39 : 0.34, slope = 0.045 + 0.05 * old;
  float sh = un(cap(p, vec2(-wide + 0.13, -0.17 - slope), vec2(0.0, -0.13), 0.13), cap(p, vec2(wide - 0.13, -0.17 - slope), vec2(0.0, -0.13), 0.13), 0.05); sh = un(sh, box(p - vec2(0.0, -0.80), vec2(wide - 0.02, 0.62), 0.20), 0.10);
  vec2 h = q + HEAD0 / big; float neck = cap(q, vec2(0.0, -0.10), vec2(0.0, -0.30), 0.082); float face = un(ell(q, vec2(0.150, 0.195)), ell(q - vec2(0.0, -0.09), vec2(0.115, 0.125)), 0.05), hair;
  if (st < 0.5) hair = max(ell(q - vec2(0.0, 0.035), vec2(0.172, 0.200)), -(q.y - 0.055 + 0.22 * q.x));
  else if (st < 1.5) { hair = max(ell(q - vec2(0.0, 0.025), vec2(0.180, 0.205)), 0.03 - q.y - 1.6 * max(0.0, abs(q.x) - 0.10)); hair = un(hair, min(cap(q, vec2(-0.19, 0.0), vec2(-0.245, -0.15), 0.055), cap(q, vec2(0.19, 0.0), vec2(0.245, -0.15), 0.055)), 0.02); }
  else if (st < 2.5) hair = max(un(ell(q - vec2(0.0, 0.025), vec2(0.188, 0.215)), box(q - vec2(0.0, -0.18), vec2(0.195, 0.20), 0.10), 0.05), -min(1.0, max(ell(q - vec2(0.02, -0.045), vec2(0.125, 0.170)), -1.0)));
  else if (old > 0.5) hair = max(min(ell(q - vec2(-0.150, 0.01), vec2(0.040, 0.085)), ell(q - vec2(0.150, 0.01), vec2(0.040, 0.085))), -1.0);
  else hair = min(max(ell(q - vec2(0.0, 0.025), vec2(0.182, 0.205)), 0.02 - q.y - 1.8 * max(0.0, abs(q.x) - 0.09)), ell(q - vec2(0.02, 0.235), vec2(0.085, 0.070)));
  return vec3(sh, min(face, neck) * big, hair * big) * a.z;
}
vec3 room(vec2 p){
  vec2 L = vec2(-1.02, 0.62); float d = length((p - L) * vec2(1.0, 0.9)); vec3 warm = vec3(1.0, 0.62, 0.30), cold = vec3(0.55, 0.68, 0.85);
  vec3 c = warm * (0.085 / (1.0 + 7.0 * d * d)) * u_lamp; c *= 0.86 + 0.14 * smoothstep(0.0, 0.01, abs(fract(p.x * 3.2) - 0.5) - 0.02);
  float stand = box(p - vec2(L.x, -0.35), vec2(0.012, 0.80), 0.01); c = mix(c, warm * 0.05 * u_lamp, smoothstep(0.012, -0.012, stand));
  vec2 s = p - L - vec2(0.0, 0.02); float shade = max(abs(s.y) - 0.13, abs(s.x) - 0.15 + s.y * 0.38); c = mix(c, warm * (0.42 + 0.4 * exp(-30.0 * s.y * s.y)) * u_lamp, smoothstep(0.014, -0.014, shade));
  float sofa = min(box(p - vec2(0.05, -0.92), vec2(0.98, 0.50), 0.14), min(box(p - vec2(-0.93, -0.90), vec2(0.13, 0.38), 0.10), box(p - vec2(1.03, -0.90), vec2(0.13, 0.38), 0.10)));
  float seam = smoothstep(0.0, 0.03, abs(p.x - 0.05)); c = mix(c, (vec3(0.30, 0.12, 0.07) * (0.36 * u_lamp / (1.0 + 1.6 * d * d)) + cold * 0.008) * (0.6 + 0.4 * seam) * (0.75 + 0.4 * smoothstep(-0.55, -0.40, p.y)), smoothstep(0.014, -0.014, sofa));
  // lamplight from the left on the edges, a little cold light from the front; the rest is guesswork, as in any reflection
  for (int k = 0; k < 2; k++){
    vec4 a = k == 0 ? u_him : u_her; float st = k == 0 ? u_style.x : u_style.y; if (a.z <= 0.0) continue; vec3 v = person(p, a, st), vl = person(p + vec2(-0.05, 0.030) * a.z, a, st); float near = 0.35 + 0.65 / (1.0 + 1.2 * dot(p - L, p - L));
    vec3 grey = st > 4.5 ? vec3(0.34, 0.31, 0.29) : st > 2.5 ? vec3(0.50, 0.48, 0.46) : k == 0 ? vec3(0.10, 0.07, 0.05) : vec3(0.22, 0.12, 0.06), cloth = k == 0 ? vec3(0.46, 0.27, 0.09) : vec3(0.10, 0.30, 0.36);
    for (int j = 0; j < 3; j++){ float s0 = v[j]; vec3 m = j == 0 ? cloth : j == 1 ? vec3(0.60, 0.40, 0.30) : grey; float whole = min(min(vl.x, vl.y), vl.z), rim = smoothstep(-0.050, 0.012, whole), side = sat(0.5 - 1.6 * (p.x - a.x) / a.z);
      vec3 l = m * (warm * u_lamp * near * (0.020 + 0.055 * side + 0.62 * rim) + cold * u_glass.w * 0.040 * smoothstep(-1.1, 0.3, (p.y - a.y) / a.z)); c = mix(c, l, smoothstep(0.016, -0.014, s0)); }
  }
  return c;
}

void main(){
  vec2 fc = vec2(gl_FragCoord.x, u_out.y - gl_FragCoord.y), q = (fc - u_rect.xy) / u_rect.zw, c = q * 2.0 - 1.0; float asp = u_rect.z / u_rect.w;
  vec2 cc = c * (1.0 + u_curve * c.yx * c.yx); vec2 b = abs(cc) * vec2(asp, 1.0) - vec2(asp, 1.0) + u_round; float edge = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - u_round, px = 2.0 / u_rect.w, in_ = smoothstep(px, -px, edge); vec3 col = vec3(0.0);
  float lum = u_open.x * u_open.y;
  if (in_ > 0.0){
    vec2 g = vec2(cc.x * asp, -cc.y); q = cc * 0.5 + 0.5;
    // the beam draws the picture inside a window that closes on the ball when the set is switched off
    vec2 z = (q - u_open.zw * (1.0 - u_open.xy)) / max(u_open.xy, vec2(1e-3));
    if (lum > 0.0 && all(greaterThanEqual(z, vec2(0.0))) && all(lessThanEqual(z, vec2(1.0)))){
      vec2 p = z * u_src, w = fwidth(cc * 0.5 * u_src) * (1.0 + vec2(u_soft * 3.0, 0.0)); vec3 e = pixel(p, w); float rows = u_rect.w / u_src.y;
      if (u_scan > 0.0){ float k = u_scan * smoothstep(1.9, 3.4, rows), d = abs(fract(p.y) - 0.5) * 2.0, m = max(e.r, max(e.g, e.b)), wd = mix(0.62, 1.05, sqrt(m)); e *= mix(1.0, 1.28 * exp(-pow(d / wd, 3.2) * 1.4), k); }
      if (u_noise > 0.0) e += u_noise * (h12(floor(p * vec2(1.0, 1.0)) + fract(u_time * 7.13) * 91.7) - 0.5) * 0.008 + u_noise * 0.002;
      col = max(e, 0.0) * u_gain;
      col += u_halo * (textureLod(t_pic, z, 4.0).rgb * textureLod(t_pic, z, 4.0).rgb + 0.6 * lin(textureLod(t_pic, z, 5.5).rgb));
    }
    if (u_glass.x > 0.0) { vec2 r = u_glass.z > 0.0 ? vec2(g.x, g.y - 0.55) : g; float only = u_glass.z > 0.0 ? smoothstep(0.012, 0.016, g.y) : 1.0; col += only > 0.0 ? room(r) * u_glass.x * only : vec3(0.0); }
    col += vec3(0.0055, 0.0062, 0.0075) * (1.0 - 0.5 * length(c)) * u_glass.y;                                     // the grey of the glass itself
  }
  // the light of the picture on the wall behind the set
  if (u_room > 0.0){ vec2 n = clamp(q, 0.04, 0.96); vec2 d = (q - clamp(q, 0.0, 1.0)) * vec2(asp, 1.0); vec3 g = lin(textureLod(t_pic, n, 6.5).rgb) * 0.6 + lin(textureLod(t_pic, vec2(0.5), 9.0).rgb) * 0.7; float r = length(d); col += (1.0 - in_) * g * lum * u_room * (0.085 * exp(-r * 3.4) + 0.03 * exp(-r * 24.0)) * smoothstep(0.0, 0.035, edge); }
  // the ball: it stays when everything else is switched off
  if (u_ball.w > 0.0){ vec2 bp = fc - (u_rect.xy + u_ball.xy * u_rect.zw), hb = vec2(u_ball.z * u_rect.w * 0.5); vec2 a = sat(hb - abs(bp) + 0.5); float r = length(bp) / u_rect.w; col = mix(col, vec3(0.93, 0.96, 1.0), a.x * a.y * min(1.0, u_ball.w)); col += u_ball.w * vec3(0.75, 0.85, 1.0) * (0.10 * exp(-r * 38.0) + 0.012 * exp(-r * 7.0)) * in_; }
  col += (h12(fc + fract(u_time) * 61.0) - 0.5) / 700.0;
  o = vec4(sqrt(max(col, 0.0)), 1.0);
}`;

export class Tube {
  constructor(gl, P) { this.gl = gl; this.P = P; this.p = P.make('tube', FRAG); this.tex = {}; }
  // the texture for a picture of this size
  upload(key, w, h, rgba) {
    const gl = this.gl; let t = this.tex[key]; if (!t) { t = this.tex[key] = texture(gl, w, h, 'rgba8', { mips: Math.floor(Math.log2(Math.max(w, h))) + 1 }); }
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
  }
  draw(tex, w, h, u) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.p.pass({ t_pic: tex, u_src: [w, h], u_out: [gl.canvas.width, gl.canvas.height], ...u }); }
}
