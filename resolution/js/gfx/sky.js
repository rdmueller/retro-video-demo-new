// The atmosphere: four small tables that make a physically based sky cheap.
import { HEAD, ATMO, SKYLOOK } from './chunks.js';
import { target } from './gl.js';

const TRANS = HEAD + ATMO + /* glsl */`
in vec2 uv; out vec4 o;
void main(){
  float H = sqrt(RA * RA - RG * RG), rho = H * uv.y, r = sqrt(rho * rho + RG * RG), dmin = RA - r, dmax = rho + H, d = dmin + uv.x * (dmax - dmin);
  float mu = d <= 0.0 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0); vec3 od = vec3(0.0);
  for (int i = 0; i < 48; i++){ float t = (float(i) + 0.5) / 48.0 * d, h = sqrt(r * r + t * t + 2.0 * r * mu * t) - RG; vec3 a, e; float m; medium(h, 1.0, a, m, e); od += e * d / 48.0; }
  o = vec4(exp(-od), 1.0);
}`;

const MULTI = HEAD + ATMO + /* glsl */`
in vec2 uv; out vec4 o;
void main(){
  float mus = uv.x * 2.0 - 1.0, r = RG + max(uv.y, 0.001) * (RA - RG); vec3 sun = vec3(sqrt(max(0.0, 1.0 - mus * mus)), mus, 0.0), ro = vec3(0.0, r, 0.0), Ls = vec3(0.0), F = vec3(0.0);
  for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++){
    float ct = 1.0 - 2.0 * (float(i) + 0.5) / 8.0, st = sqrt(1.0 - ct * ct), ph = 2.0 * PI * (float(j) + 0.5) / 8.0; vec3 rd = vec3(cos(ph) * st, ct, sin(ph) * st);
    float g = hitSphere(r, ct, RG, false), tmax = g > 0.0 ? g : hitSphere(r, ct, RA, true); vec3 T = vec3(1.0), L = vec3(0.0), f = vec3(0.0);
    for (int k = 0; k < 20; k++){ float dt = tmax / 20.0, t = (float(k) + 0.3) * dt; vec3 p = ro + rd * t; float pr = length(p), m = dot(p, sun) / pr; vec3 sR, e; float sM; medium(pr - RG, 1.0, sR, sM, e);
      vec3 sc = sR + sM, Ts = exp(-e * dt), S = sc / (4.0 * PI) * sunAt(pr, m); L += T * (S - S * Ts) / e; f += T * (sc - sc * Ts) / e; T *= Ts; }
    if (g > 0.0){ vec3 p = ro + rd * g; float m = dot(p, sun) / RG; L += T * sunAt(RG, m) * max(m, 0.0) * 0.3 / PI; }
    Ls += L / 64.0; F += f / 64.0;
  }
  o = vec4(Ls / (1.0 - F), 1.0);
}`;

const SKYVIEW = HEAD + ATMO + /* glsl */`
in vec2 uv; out vec4 o; uniform vec3 u_sun; uniform float u_alt, u_haze;
void main(){
  vec2 q = clamp((uv * vec2(192.0, 128.0) - 0.5) / vec2(191.0, 127.0), 0.0, 1.0); float r = RG + max(u_alt, 0.002);
  float hor = acos(clamp(sqrt(max(0.0, r * r - RG * RG)) / r, -1.0, 1.0)), h = PI - hor, zen;
  if (q.y < 0.5) zen = h * (1.0 - sq(1.0 - 2.0 * q.y)); else zen = h + hor * sq(2.0 * q.y - 1.0);
  float az = q.x * q.x * PI, se = clamp(u_sun.y, -1.0, 1.0); vec3 sun = vec3(sqrt(1.0 - se * se), se, 0.0), rd = vec3(sin(zen) * cos(az), cos(zen), sin(zen) * sin(az)), L, T;
  float g = hitSphere(r, rd.y, RG, false), tmax = g > 0.0 ? g : hitSphere(r, rd.y, RA, true); march(vec3(0.0, r, 0.0), rd, sun, max(tmax, 0.0), 26, u_haze, L, T); o = vec4(L, 1.0);
}`;

const AERIAL = HEAD + ATMO + /* glsl */`
in vec2 uv; out vec4 o; uniform vec3 u_sun, u_cam; uniform mat4 u_iVP; uniform float u_alt, u_haze;
void main(){
  vec2 px = floor(uv * vec2(1024.0, 32.0)); float s = floor(px.x / 32.0); vec2 q = vec2(mod(px.x, 32.0), px.y) / 31.0;
  vec4 w = u_iVP * vec4(q * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(w.xyz / w.w - u_cam), L, T; float d = sq((s + 0.5) / 32.0) * 24.0;
  march(vec3(0.0, RG + max(u_alt, 0.002), 0.0), rd, u_sun, d, 4 + int(s) / 3, u_haze, L, T); o = vec4(L, luma(T));
}`;

// irradiance / PI from six directions, for diffuse ambient light
const AMBIENT = HEAD + ATMO + SKYLOOK + /* glsl */`
in vec2 uv; out vec4 o; uniform vec3 u_ground;
void main(){
  int f = int(uv.x * 6.0), ax = f >> 1; vec3 n = vec3(0.0); n[ax] = (f & 1) == 0 ? 1.0 : -1.0; vec3 t = n.yzx, b = cross(n, t), s = vec3(0.0);
  vec3 grd = u_ground * (sunAt(RG + 0.01, u_sun.y) * u_sunI * max(u_sun.y, 0.0) / PI + skyLut(vec3(0.0, 1.0, 0.0)));
  for (int i = 0; i < 48; i++){ float u = (float(i) + 0.5) / 48.0, ph = float(i) * 2.399963, r = sqrt(u); vec3 d = normalize(t * (r * cos(ph)) + b * (r * sin(ph)) + n * sqrt(1.0 - u)); s += d.y > 0.0 ? skyLut(d) : grd; }
  o = vec4(s / 48.0, 1.0);
}`;

export class Sky {
  constructor(gl, P) {
    this.gl = gl;
    this.pT = P.make('trans', TRANS); this.pM = P.make('multi', MULTI); this.pS = P.make('skyview', SKYVIEW); this.pA = P.make('aerial', AERIAL); this.pE = P.make('ambient', AMBIENT);
    this.trans = target(gl, 256, 64, ['rgba16f']); this.ms = target(gl, 32, 32, ['rgba16f']); this.sky = target(gl, 192, 128, ['rgba16f']); this.ap = target(gl, 1024, 32, ['rgba16f']); this.amb = target(gl, 6, 1, ['rgba16f'], { filter: 'nearest' });
    Object.assign(P.shared, { t_trans: this.trans[0], t_ms: this.ms[0], t_sky: this.sky[0], t_ap: this.ap[0], t_amb: this.amb[0] });
  }
  init() { this.trans.bind(); this.pT.pass(); this.ms.bind(); this.pM.pass(); }
  // expects u_sun, u_alt, u_haze, u_iVP and u_cam in the shared uniforms
  update() { this.sky.bind(); this.pS.pass(); this.ap.bind(); this.pA.pass(); this.amb.bind(); this.pE.pass(); }
}
