// The planet from outside: sea, land, weather, city lights and the thin blue line, all computed per ray.
// Lengths in km, the origin is the centre of the planet, the island sits on top of the y axis.
import { HEAD, ATMO } from '../gfx/chunks.js';
import { STARS } from '../gfx/passes.js';

export const SPACE = HEAD + ATMO + STARS + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_land, t_hmap, t_nrm; uniform vec3 u_ro, u_ax, u_ay, u_az, u_sun, u_sunI; uniform float u_space, u_height, u_time, u_white, u_glow, u_star; uniform vec2 u_res;
float oct(vec3 p, float px, float lac, int n){ float a = 0.5, s = 0.0, w = 0.0, f = 1.0; for (int i = 0; i < n; i++){ float k = sat(2.0 - px * f * 2.5); if (k <= 0.0) break; s += a * k * (vnoise3(p * f) - 0.5); w += a; a *= 0.58; f *= lac; p = p.yzx + 3.7; } return s / w + 0.5; }
void main(){
  vec2 q = (uv * 2.0 - 1.0); vec3 rd = normalize(u_az + u_ax * q.x + u_ay * q.y), C = vec3(0.0), Tr = vec3(1.0); float R = RG, rl = R + u_height, b = dot(u_ro, rd), c = u_height * (2.0 * R + u_height), disc = b * b - c;
  float tt = b < 0.0 && disc > 0.0 ? c / (-b + sqrt(disc)) : -1.0; float ca = dot(u_ro, u_ro) - RA * RA, da = b * b - ca, ta0 = 0.0, ta1 = -1.0; if (da > 0.0){ float s = sqrt(da); ta0 = max(0.0, -b - s); ta1 = -b + s; }
  vec3 L = vec3(0.0); if (ta1 > ta0){ float e = tt > 0.0 ? tt : ta1; march(u_ro + rd * ta0, rd, u_sun, e - ta0, 18, 1.0, L, Tr); L *= u_sunI; }
  if (tt > 0.0){
    vec3 P = u_ro + rd * tt, n = normalize(P); float mu = dot(n, u_sun), px = tt * 2.0 * length(u_ay) / u_res.y / max(0.15, -dot(n, rd)); vec3 E = sunAt(RG + 0.02, mu) * u_sunI, amb = multi(RG + 0.1, mu) * u_sunI * 0.9 + vec3(0.0070, 0.0120, 0.0240);
    float far = length(P.xz), home = smoothstep(40.0, 260.0, far); vec3 w = P / 2300.0 + 4.6; w += 0.35 * (vec3(vnoise3(w * 1.3), vnoise3(w * 1.3 + 9.0), vnoise3(w * 1.3 + 17.0)) - 0.5); float h = oct(w, px / 2300.0, 2.07, 11) - 0.525 - (1.0 - home) * 0.4; float lat = abs(dot(n, normalize(vec3(0.35, -0.25, 0.9))));
    float land = smoothstep(0.0, 0.006, h), dry = oct(w * 2.3 + 5.0, px / 1000.0, 2.1, 6); vec3 sea = mix(vec3(0.010, 0.040, 0.075), vec3(0.020, 0.120, 0.140), smoothstep(-0.03, 0.0, h)), gr = mix(mix(vec3(0.026, 0.070, 0.018), vec3(0.090, 0.110, 0.035), smoothstep(0.42, 0.54, dry)), vec3(0.260, 0.175, 0.090), smoothstep(0.52, 0.64, dry) * smoothstep(0.75, 0.3, lat)); gr = mix(gr, vec3(0.20, 0.17, 0.15), smoothstep(0.08, 0.18, h)); vec3 alb = mix(sea, gr, land); alb = mix(alb, vec3(0.72, 0.78, 0.84), smoothstep(0.80, 0.90, lat + (dry - 0.5) * 0.3)); vec3 N = n;
    vec2 l = P.xz * 1000.0 / 4096.0 + 0.5; if (P.y > 0.0 && all(greaterThan(l, vec2(0.0))) && all(lessThan(l, vec2(1.0)))){ float lod = max(0.0, log2(px * 1000.0 / 4.0)), hh = textureLod(t_hmap, l, lod).r, isl = smoothstep(-1.0, 1.5, hh); vec4 nt = textureLod(t_nrm, l, lod); alb = mix(mix(sea, vec3(0.03, 0.15, 0.15), smoothstep(-26.0, 0.0, hh)), textureLod(t_land, l, lod).rgb, isl); N = normalize(vec3(nt.x, 1.0, nt.y)); land = max(land, isl); }
    vec3 hv = normalize(u_sun - rd); float sp = pow(sat(dot(n, hv)), 420.0) * 1.2 + pow(sat(dot(n, hv)), 40.0) * 0.07; vec3 S = alb / PI * E * max(dot(N, u_sun), 0.0) + alb * amb + E * sp * (1.0 - land) * 0.35;
    float dark = smoothstep(0.06, -0.06, mu), town = smoothstep(0.56, 0.72, oct(w * 9.0, px / 255.0, 2.2, 6)), grain = pow(vnoise3(P / 5.3), 3.0) * 2.4 + pow(vnoise3(P / 23.0 + 5.0), 3.0) * 1.6; S += vec3(1.0, 0.56, 0.22) * town * mix(grain, 0.8, sat(px / 9.0)) * land * home * 1.3 * dark;
    vec2 ce = P.xz / 9.0, ci = floor(ce), cf = ce - ci - 0.2 - 0.6 * h22(ci); float r1 = max(px / 9.0, 0.02); S += vec3(1.0, 0.80, 0.55) * step(0.86, h12(ci + 3.0)) * exp(-dot(cf, cf) / (r1 * r1)) * min(1.0, sq(0.05 / r1) + 0.12) * 3.0 * dark * smoothstep(3.2, 5.0, far) * smoothstep(8.0, 1.5, px) * (1.0 - smoothstep(0.0, 0.02, land * 0.02) * 0.3);
    // weather: bands and whirls, with a shadow on the ground
    vec3 cw = P / 1500.0 + vec3(u_time * 0.0006, 0.0, 0.0); vec3 wr = vec3(vnoise3(cw * 1.7 + 3.0), vnoise3(cw * 1.7 + 11.0), vnoise3(cw * 1.7 + 23.0)) - 0.5; cw += wr * 0.75; vec3 cv = cw * 4.7 + wr.zxy * 3.4; float cd = oct(cw, px / 1500.0, 2.13, 9) * 0.6 + oct(cv, px / 320.0, 2.13, 8) * 0.4, cs = oct(cw + u_sun * 0.012 * smoothstep(0.0, 0.3, mu), px / 1500.0, 2.13, 7) * 0.6 + oct(cv + u_sun * 0.05, px / 320.0, 2.13, 5) * 0.4; float cov = smoothstep(0.50, 0.60, cd) * mix(0.25, 1.0, smoothstep(2.5, 30.0, far)); S *= 1.0 - 0.55 * smoothstep(0.50, 0.62, cs) * smoothstep(-0.05, 0.1, mu);
    vec3 Ec = sunAt(RG + 9.0, mu) * u_sunI; vec3 cl = Ec * (max(mu, 0.0) * 0.75 + 0.10 * smoothstep(-0.12, 0.1, mu)) * 0.30 * (0.72 + 0.6 * (cd - cs + 0.25)) + amb * 0.45; S = mix(S, cl, cov); C = S * Tr;
  }
  C += L; float edge = tt > 0.0 ? 0.0 : 1.0; C += stars(rd) * edge * u_star * luma(Tr); float sd = dot(rd, u_sun); if (tt < 0.0) C += Tr * u_sunI * smoothstep(0.99994, 0.99998, sd) * 300.0;
  // the lantern: the centre of the picture from the ground up to here
  vec2 g = q * vec2(u_res.x / u_res.y, 1.0); float gd = dot(g, g) * u_res.y * u_res.y; C += vec3(1.0, 0.72, 0.42) * u_glow * (exp(-gd / 5.0) * 2.4 + exp(-gd / 60.0) * 0.18); C = u_white >= 1.0 ? vec3(1.35) * step(0.5, tt) : mix(C, vec3(1.35) * step(0.5, tt), u_white); o = vec4(max(C, 0.0), u_space);
}`;
