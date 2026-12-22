// Full-screen passes: ambient occlusion, lighting, water/floor + air, anti-aliasing, lens and film.
import { HEAD, ATMO, SKYLOOK, BRDF } from './chunks.js';

const POS = /* glsl */`
uniform sampler2D t_d; uniform mat4 u_ijVP, u_VP, u_pVP; uniform vec3 u_cam; uniform vec2 u_res; uniform float u_frame;
vec3 worldAt(vec2 q, float d){ vec4 w = u_ijVP * vec4(vec3(q, d) * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
`;

export const AO = HEAD + POS + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_g1; uniform vec2 u_aoR;     // world radius at 1 m distance, maximum
void main(){
  float d = textureLod(t_d, uv, 0.0).r; if (d >= 1.0){ o = vec4(1.0, 1.0, 0.0, 0.0); return; }
  vec3 P = worldAt(uv, d), N = octD(textureLod(t_g1, uv, 0.0).xy); float dist = distance(P, u_cam), R = clamp(dist * u_aoR.x, 0.02, u_aoR.y), n = ign(gl_FragCoord.xy, u_frame), occ = 0.0;
  P += N * dist * 0.0012; vec4 c0 = u_VP * vec4(P, 1.0), c1 = u_VP * vec4(P + vec3(R, 0, 0), 1.0), c2 = u_VP * vec4(P + vec3(0, R, 0), 1.0), c3 = u_VP * vec4(P + vec3(0, 0, R), 1.0);
  vec2 s0 = c0.xy / c0.w; float rs = max(length(c1.xy / c1.w - s0), max(length(c2.xy / c2.w - s0), length(c3.xy / c3.w - s0))) * 0.5; rs = min(rs, 0.12);
  for (int i = 0; i < 12; i++){ float a = (float(i) + n) * 2.399963, r = sqrt((float(i) + 0.5) / 12.0) * rs; vec2 q = uv + vec2(cos(a), sin(a) * u_res.x / u_res.y) * r; vec3 v = worldAt(q, textureLod(t_d, q, 0.0).r) - P; float l2 = dot(v, v);
    occ += max(0.0, dot(v, N) / sqrt(l2 + 1e-6) - 0.06) * sat(1.0 - l2 / (R * R * 1.6)); }
  o = vec4(sat(1.0 - occ * 0.19), dist / 400.0, 0.0, 0.0);
}`;

export const AOBLUR = HEAD + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_ao0; uniform vec2 u_px;
void main(){ vec2 c = textureLod(t_ao0, uv, 0.0).rg; float s = 0.0, w = 0.0; for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++){ vec2 q = textureLod(t_ao0, uv + (vec2(x, y) + 0.5) * u_px, 0.0).rg; float k = 1.0 / (0.02 + abs(q.g - c.g) / max(c.g, 1e-4)); s += q.r * k; w += k; } o = vec4(s / w, c.g, 0.0, 0.0); }`;

// smooth lookup in a coarse mip level
const BICUBIC = /* glsl */`
vec4 cubicLod(sampler2D t, vec2 q, float l, vec2 size){ vec2 s = max(size / exp2(l), 1.0), p = q * s - 0.5, f = fract(p), i = p - f; vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (w1 / g0 - 0.5 + i) / s, h1 = (w3 / g1 + 1.5 + i) / s;
  return (textureLod(t, vec2(h0.x, h0.y), l) * g0.x + textureLod(t, vec2(h1.x, h0.y), l) * g1.x) * g0.y + (textureLod(t, vec2(h0.x, h1.y), l) * g0.x + textureLod(t, vec2(h1.x, h1.y), l) * g1.x) * g1.y; }
`;
const LIGHTS = /* glsl */`
uniform vec4 u_lf, u_pl[12]; uniform vec3 u_plc[12]; uniform int u_npl; uniform float u_lfOn, u_studio; uniform sampler2D t_lf;
vec3 glow(vec3 p, vec3 n){ if (u_lfOn <= 0.0) return vec3(0.0); float h = abs(p.y - u_lf.w) + 0.06; vec2 q = (p.xz + n.xz * (0.12 + h * 0.6) - u_lf.xy) / u_lf.z + 0.5; vec2 bq = abs(q - 0.5); float edge = smoothstep(0.5, 0.28, length(bq)); if (edge <= 0.0) return vec3(0.0);
  float l = log2(1.0 + h * 256.0 / u_lf.z); vec3 s = cubicLod(t_lf, q, min(l + 0.6, 7.0), vec2(256.0)).rgb * 0.45 + cubicLod(t_lf, q, min(l + 1.8, 7.0), vec2(256.0)).rgb * 0.35 + cubicLod(t_lf, q, min(l + 3.2, 7.0), vec2(256.0)).rgb * 0.3; return s * u_lfOn * edge; }
// two soft boxes and a rim strip hang over the studio floor
float box(vec3 d, vec3 c, vec2 s, float soft){ vec3 r = normalize(cross(vec3(0, 1, 0), c)), u = cross(c, r); vec2 q = abs(vec2(dot(d, r), dot(d, u))) - s; return dot(d, c) > 0.0 ? smoothstep(soft, -soft, max(q.x, q.y)) : 0.0; }
vec3 studioEnv(vec3 d, float rough){ float s = 0.03 + rough * 0.45; return vec3(0.80, 0.88, 1.0) * box(d, normalize(vec3(-0.5, 0.75, -0.45)), vec2(0.42, 0.16), s) * 1.1 + vec3(1.0, 0.86, 0.70) * box(d, normalize(vec3(0.75, 0.35, 0.3)), vec2(0.10, 0.42), s) * 0.7 + vec3(0.010, 0.012, 0.018) * (1.0 + d.y); }
`;

export const LIT = HEAD + ATMO + SKYLOOK + BRDF + POS + BICUBIC + LIGHTS + /* glsl */`
in vec2 uv; out vec4 o;
uniform sampler2D t_g0, t_g1, t_ao, t_amb, t_tsh, t_canopy; uniform sampler2DShadow t_sh; uniform mat4 u_shM; uniform float u_sunOn, u_flat, u_land, u_cloudShade, u_time, u_shR; uniform vec3 u_ambFlat;
float shadowMap(vec3 P, vec3 N){ vec4 s = u_shM * vec4(P + N * u_shR * 0.0016, 1.0); vec3 q = s.xyz * 0.5 + 0.5; vec2 e = abs(q.xy - 0.5); if (max(e.x, e.y) > 0.49 || q.z > 1.0) return 1.0; float a0 = ign(gl_FragCoord.xy, u_frame) * 6.2831853, r = 0.0;
  for (int i = 0; i < 9; i++){ float a = a0 + float(i) * 2.399963; r += texture(t_sh, vec3(q.xy + vec2(cos(a), sin(a)) * sqrt(float(i) + 0.4) * 0.00062, q.z - 0.0009)); } return mix(r / 9.0, 1.0, smoothstep(0.42, 0.49, max(e.x, e.y))); }
vec2 landUV(vec2 p){ return p / 4096.0 + 0.5; }
float landShadow(vec3 P){ float h = textureLod(t_tsh, landUV(P.xz), 0.0).r; return smoothstep(-6.0, 5.0, P.y - h); }
float canopy(vec3 P){ vec2 k = u_sun.xz / max(u_sun.y, 0.12); float s = 0.0; for (int i = 0; i < 3; i++){ float h = 3.0 + float(i) * 4.0; s += textureLod(t_canopy, landUV(P.xz + k * h), 0.0).r * smoothstep(h + 4.0, h - 2.0, P.y - textureLod(t_canopy, landUV(P.xz + k * h), 0.0).g * 1100.0); } return 1.0 - 0.8 * sat(s * 0.55); }
float clouds2(vec2 p){ p = p * 0.0011 + u_time * vec2(0.012, 0.004); float n = vnoise(p) * 0.55 + vnoise(p * 2.1 + 5.0) * 0.3 + vnoise(p * 4.3) * 0.15; return smoothstep(0.52, 0.68, n); }
vec3 ambient(vec3 n){ vec3 w = n * n; vec3 a = texelFetch(t_amb, ivec2(n.x > 0.0 ? 0 : 1, 0), 0).rgb * w.x + texelFetch(t_amb, ivec2(n.y > 0.0 ? 2 : 3, 0), 0).rgb * w.y + texelFetch(t_amb, ivec2(n.z > 0.0 ? 4 : 5, 0), 0).rgb * w.z; return a; }
void main(){
  float d = textureLod(t_d, uv, 0.0).r; if (d >= 1.0){ o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec4 g0 = textureLod(t_g0, uv, 0.0), g1 = textureLod(t_g1, uv, 0.0); vec3 alb = g0.rgb * g0.rgb, N = octD(g1.xy), P = worldAt(uv, d), V = normalize(u_cam - P); float rough = clamp(g1.z, 0.05, 1.0), trans = g0.a, ao = textureLod(t_ao, uv, 0.0).r;
  vec3 c = alb * g1.w;
  if (u_sunOn > 0.0){
    float r = RG + max(P.y, 1.0) * 0.001, sh = shadowMap(P, N), nl = dot(N, u_sun); if (u_land > 0.0) sh *= mix(1.0, landShadow(P) * canopy(P) * (1.0 - u_cloudShade * clouds2(P.xz + u_sun.xz / max(u_sun.y, 0.15) * 1500.0)), u_land);
    vec3 E = sunAt(r, u_sun.y) * u_sunI, amb = mix(ambient(N), u_ambFlat, u_flat) ; float aod = mix(ao, 1.0, u_flat * 0.6);
    vec3 lit = alb / PI * E * max(nl, 0.0) * sh + alb * amb * aod;
    if (trans > 0.0){ float back = pow(sat(dot(-V, u_sun)), 5.0) * 0.9 + 0.35, th = sat(-nl * 0.7 + 0.35); lit += alb * vec3(1.05, 1.15, 0.55) * E / PI * trans * th * back * sh; }
    vec3 R = reflect(-V, N); float f = 0.04 + 0.96 * pow(1.0 - sat(dot(N, V)), 5.0); vec3 env = mix(ambient(R), skyLut(normalize(vec3(R.x, abs(R.y) + 0.02, R.z))), sq(1.0 - rough));
    lit += (E * ggx(N, V, u_sun, rough, 0.04) * sh + env * f * (1.0 - rough * 0.85) * aod * (1.0 - trans)) * (1.0 - u_flat);
    vec3 bounce = alb * E * max(u_sun.y, 0.0) * 0.045 * sat(0.55 - 0.45 * N.y) * aod; c += (lit + bounce) * u_sunOn;
  }
  c += alb * glow(P, N) * ao * 1.1;
  for (int i = 0; i < u_npl; i++){ vec3 L = u_pl[i].xyz - P; float d2 = dot(L, L), fall = sq(sat(1.0 - sq(d2 / sq(u_pl[i].w)))) / (d2 + 0.03); if (fall <= 0.0) continue; L /= sqrt(d2); c += u_plc[i] * fall * (alb / PI * max(dot(N, L), 0.0) + ggx(N, V, L, max(rough, 0.2), 0.04)) * ao; }
  if (u_studio > 0.0){ vec3 R = reflect(-V, N); float f = 0.05 + 0.95 * pow(1.0 - sat(dot(N, V)), 5.0); c += u_studio * (studioEnv(R, rough) * f * (0.4 + 0.6 * ao) + alb * (studioEnv(N, 1.0) * 0.16) * ao); }
  o = vec4(c, 1.0);
}`;

export const STARS = /* glsl */`
vec3 stars(vec3 d){ vec3 a = abs(d); vec2 p; float f; if (a.x > a.y && a.x > a.z){ p = d.yz / a.x; f = d.x > 0.0 ? 1.0 : 2.0; } else if (a.y > a.z){ p = d.xz / a.y; f = d.y > 0.0 ? 3.0 : 4.0; } else { p = d.xy / a.z; f = d.z > 0.0 ? 5.0 : 6.0; }
  vec3 s = vec3(0.0); for (int k = 0; k < 2; k++){ float n = k == 0 ? 90.0 : 210.0; vec2 q = p * n, i = floor(q); vec2 r = h22(i + f * 71.0 + float(k) * 13.0); float m = h12(i * 1.7 + f * 31.0); vec2 e = q - i - 0.2 - 0.6 * r; float b = pow(m, 60.0) * (k == 0 ? 9.0 : 3.0); s += b * exp(-dot(e, e) * (k == 0 ? 90.0 : 40.0)) * mix(vec3(1.0, 0.8, 0.62), vec3(0.7, 0.84, 1.0), r.x); } return s; }
`;

// everything the light meets between surface and lens: mirror floor or water, air, sky, clouds
export const COMP = HEAD + ATMO + SKYLOOK + BRDF + POS + BICUBIC + LIGHTS + STARS + /* glsl */`
in vec2 uv; out vec4 o;
uniform sampler2D t_lit, t_refl, t_cloud, t_waves, t_tsh, t_land, t_hmap; uniform float u_waterY, u_plane, u_floor, u_time, u_sunOn, u_apMix, u_skyFlat, u_bands, u_hazeL, u_cloudOn, u_waterStyle, u_land, u_star, u_exposure, u_haze, u_rippleAmp, u_sunDisc; uniform vec3 u_skyA, u_skyB, u_fogC, u_waterC; uniform vec2 u_fog;
vec3 flatSky(vec3 d){ float y = sat(d.y * 1.6 + 0.03); y = u_bands > 0.0 ? (floor(y * u_bands) + 0.5) / u_bands : y; return mix(u_skyB, u_skyA, y); }
vec3 skyAt(vec3 d, bool disc){ vec3 s = vec3(0.0);
  if (u_sunOn > 0.0){ s = skyLut(d); if (disc){ float c = dot(d, u_sun); vec3 T = transmittance(RG + max(u_alt, 0.002), d.y) * step(0.0, d.y + 0.004); s += T * u_sunI * u_sunDisc * (smoothstep(0.99992, 0.99996, c) * 900.0 + pow(sat(c), 2600.0) * 3.2 + pow(sat(c), 420.0) * 0.55 + pow(sat(c), 60.0) * 0.10); } s *= u_sunOn; }
  if (u_star > 0.0) s += stars(d) * u_star * smoothstep(-0.02, 0.2, d.y + u_alt * 0.02);
  return mix(s, flatSky(d), u_skyFlat); }
vec3 waveN(vec2 p, float dist){ vec2 q = p * 0.021, t = u_time * vec2(0.013, 0.009); float fade = 1.0 / (1.0 + dist * 0.004); vec2 g = texture(t_waves, q + t).xy * 0.55 + texture(t_waves, q.yx * 2.7 - t * 1.9 + 0.3).yx * 0.45 + texture(t_waves, q * 7.1 + t.yx * 4.0).xy * 0.42 + texture(t_waves, q.yx * 0.23 + t * 0.4).yx * 0.35; g *= u_rippleAmp * (0.35 + 0.65 * fade); return normalize(vec3(-g.x, 1.0, -g.y)); }
vec4 ssr(vec3 P, vec3 R, float dist, float n){ float t = 0.04 + dist * 0.012 * (0.6 + n), st = 1.23 + 0.05 * n; vec3 prev = P;
  for (int i = 0; i < 30; i++){ vec3 q = P + R * t; vec4 c = u_VP * vec4(q, 1.0); if (c.w <= 0.0) break; vec2 s = c.xy / c.w * 0.5 + 0.5; if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) break; float d = textureLod(t_d, s, 0.0).r;
    if (d < 1.0){ float ds = distance(worldAt(s, d), u_cam), dr = distance(q, u_cam); if (ds < dr && dr - ds < t * 0.35 + 0.4){ vec3 a = prev, b = q; for (int j = 0; j < 4; j++){ vec3 m = (a + b) * 0.5; vec4 cm = u_VP * vec4(m, 1.0); vec2 sm = cm.xy / cm.w * 0.5 + 0.5; if (distance(worldAt(sm, textureLod(t_d, sm, 0.0).r), u_cam) < distance(m, u_cam)) b = m; else a = m; s = sm; }
      vec2 e = smoothstep(vec2(0.0), vec2(0.06), s) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - s); return vec4(textureLod(t_lit, s, 0.0).rgb, e.x * e.y); } } prev = q; t *= st; } return vec4(0.0); }
vec4 landRay(vec3 P, vec3 R, float n){ float t = 8.0 + 10.0 * n; for (int i = 0; i < 20; i++){ vec3 q = P + R * t; vec2 l = q.xz / 4096.0 + 0.5; if (abs(l.x - 0.5) > 0.5 || abs(l.y - 0.5) > 0.5 || q.y > 1100.0) break; float h = textureLod(t_hmap, l, 1.0).r; if (q.y < h){ float s = smoothstep(-8.0, 8.0, h - textureLod(t_tsh, l, 0.0).r); vec3 a = textureLod(t_land, l, 1.0).rgb; return vec4(a * (sunAt(RG + h * 0.001, u_sun.y) * u_sunI / PI * s * 0.45 + skyLut(vec3(0, 1, 0)) * 0.7), t); } t += max(14.0, (q.y - h) * 0.55 + t * 0.05); } return vec4(0.0, 0.0, 0.0, -1.0); }
vec3 air(vec3 c, float dist, vec3 rd, vec2 q){ if (u_apMix > 0.0){ vec4 a = aerial(q, dist * 0.001); c = mix(c, c * a.a + a.rgb * u_sunOn, u_apMix); } if (u_fog.y > 0.0) c = mix(c, u_fogC, smoothstep(u_fog.x, u_fog.y, dist)); return c; }
vec3 lampHaze(vec3 rd, float tmax){ vec3 s = vec3(0.0); for (int i = 0; i < u_npl; i++){ vec3 q = u_cam - u_pl[i].xyz; float b = dot(q, rd), k = 1.0 / sqrt(max(dot(q, q) - b * b, 0.0) + 0.012); s += u_plc[i] * k * (atan((tmax + b) * k) - atan(b * k)); } return s * u_hazeL; }
void main(){
  float d = textureLod(t_d, uv, 0.0).r; vec4 w = u_ijVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(w.xyz / w.w - u_cam); bool sky = d >= 1.0; float t = sky ? 1e6 : distance(worldAt(uv, d), u_cam), n = ign(gl_FragCoord.xy, u_frame);
  vec3 c = textureLod(t_lit, uv, 0.0).rgb; float tw = u_plane > 0.0 && abs(rd.y) > 1e-5 ? (u_waterY - u_cam.y) / rd.y : -1.0; bool wet = tw > 0.0 && tw < t && rd.y < 0.0;
  if (wet){
    vec3 P = u_cam + rd * tw; float depthM = sky ? 60.0 : max(0.0, u_waterY - worldAt(uv, d).y), cosv = -rd.y; vec3 res = vec3(0.0);
    if (u_floor > 0.0){ // black lacquer
      float grain = vnoise(P.xz * 60.0) * 0.5 + vnoise(P.xz * 9.0) * 0.5; float h = cubicLod(t_refl, uv, 3.0, vec2(textureSize(t_refl, 0))).a, lod = clamp(0.4 + 2.0 * log2(1.0 + h * 1.5) + grain * 0.8, 0.0, 6.0); vec2 jt = (vec2(n, fract(n * 7.31)) - 0.5) * exp2(lod) / vec2(textureSize(t_refl, 0));
      float F = 0.075 + 0.925 * pow(1.0 - cosv, 4.0); vec3 rf = cubicLod(t_refl, uv + jt * 0.6, lod, vec2(textureSize(t_refl, 0))).rgb; vec3 R = reflect(rd, vec3(0, 1, 0)); res = rf * F * 0.85 + vec3(0.010, 0.013, 0.020) * F * u_studio + glow(P, vec3(0, 1, 0)) * (0.022 + 0.012 * grain); 
      for (int i = 0; i < u_npl; i++){ vec3 L = u_pl[i].xyz - P; float d2 = dot(L, L); res += u_plc[i] / (d2 + 0.05) * L.y / sqrt(d2) * (0.030 + 0.022 * grain); } res *= u_floor * exp(-tw * 0.035); }
    if (u_floor < 1.0){
      vec3 N = waveN(P.xz, tw), R = reflect(rd, N); R.y = abs(R.y) + 0.004; R = normalize(R); float F = 0.02 + 0.98 * pow(1.0 - sat(dot(-rd, N)), 5.0); vec3 rc;
      vec3 sk = skyAt(R, false); vec4 cs = u_VP * vec4(R, 0.0); vec2 cq = cs.xy / cs.w * 0.5 + 0.5; if (u_cloudOn > 0.0 && cs.w > 0.0 && all(greaterThan(cq, vec2(0.0))) && all(lessThan(cq, vec2(1.0)))){ vec4 k = textureLod(t_cloud, cq, 1.0); vec2 e = smoothstep(0.0, 0.1, cq) * smoothstep(0.0, 0.1, 1.0 - cq); sk = mix(sk, sk * k.a + k.rgb, e.x * e.y * u_cloudOn); } rc = sk;
      if (u_land > 0.5){ vec4 lr = landRay(P, R, n); if (lr.w > 0.0){ vec4 a = aerial(uv, (tw + lr.w) * 0.001); rc = lr.rgb * a.a + a.rgb; } vec4 s = ssr(P, R, tw, n); rc = mix(rc, s.rgb, s.a); }
      else { vec2 off = N.xz * vec2(0.10, 0.10); vec4 r = textureLod(t_refl, uv + off, 1.0); vec4 r2 = textureLod(t_refl, uv + off * 1.6, 2.5); rc = mix(rc, mix(r.rgb, r2.rgb, 0.35), sat(max(r.a, r2.a) * 6.0)); }
      vec3 E = sunAt(RG + 0.002, u_sun.y) * u_sunI * u_sunOn; float path = depthM * (1.0 + 1.0 / max(cosv, 0.15)); vec3 absorb = exp(-path * vec3(0.32, 0.085, 0.07)), body = u_waterC * (E * max(u_sun.y, 0.0) / PI + skyLut(vec3(0, 1, 0)) * u_sunOn); vec3 under = sky ? body : mix(body, c, absorb);
      float g = sat(dot(R, u_sun)); vec3 sp = E * (pow(g, 700.0) * 9.0 + pow(g, 90.0) * 0.32) * u_sunDisc; float foam = u_land > 0.5 && !sky ? smoothstep(0.9, 0.0, depthM + (texture(t_waves, P.xz * 0.05 + u_time * 0.02).x) * 0.7 - 0.15 + 0.35 * sin(depthM * 5.0 - u_time * 1.6)) * 0.55 : 0.0; under = mix(under, (E / PI + body * 3.0) * 0.5, foam * 0.6);
      vec3 wc = mix(under, rc, F) + sp * F * 3.0; vec3 flatW = mix(u_waterC, flatSky(vec3(0.0, 0.25, 1.0)), 0.25 + 0.5 * F) * (0.9 + 0.2 * step(0.55, vnoise(floor(P.xz * 2.0 + vec2(u_time, 0.0)) * 0.5))); res += mix(wc, flatW, u_waterStyle) * (1.0 - u_floor); }
    c = air(res, tw, rd, uv); t = tw;
  } else if (sky){ c = skyAt(rd, true); if (u_cloudOn > 0.0){ vec4 k = textureLod(t_cloud, uv, 0.0); c = mix(c, c * k.a + k.rgb, u_cloudOn); } }
  else c = air(c, t, rd, uv);
  if (!sky || wet){ if (u_cloudOn > 0.0 && u_alt > 0.9){ vec4 k = textureLod(t_cloud, uv, 0.0); c = c * k.a + k.rgb; } }
  if (u_hazeL > 0.0) c += lampHaze(rd, min(t, 400.0));
  o = vec4(max(c, 0.0), wet ? min(tw, 3e4) : (sky ? 0.0 : -1.0));
}`;

// temporal anti-aliasing with variance clipping
export const TAA = HEAD + POS + /* glsl */`
in vec2 uv; layout(location = 0) out vec4 o; layout(location = 1) out vec2 ov; uniform sampler2D t_cur, t_hist, t_vel; uniform float u_reset, u_blend, u_space; uniform vec2 u_jit;
vec3 ycc(vec3 c){ c = c / (1.0 + luma(c)); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 rgb(vec3 y){ vec3 c = max(vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z), 0.0); return c / max(1.0 - luma(c), 1e-3); }
vec3 hist(vec2 q){ vec2 s = u_res, p = q * s, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2, t0 = (c - 1.0) / s, t3 = (c + 2.0) / s, t12 = (c + w2 / w12) / s;
  vec3 r = textureLod(t_hist, vec2(t12.x, t0.y), 0.0).rgb * w12.x * w0.y + textureLod(t_hist, vec2(t0.x, t12.y), 0.0).rgb * w0.x * w12.y + textureLod(t_hist, t12, 0.0).rgb * w12.x * w12.y + textureLod(t_hist, vec2(t3.x, t12.y), 0.0).rgb * w3.x * w12.y + textureLod(t_hist, vec2(t12.x, t3.y), 0.0).rgb * w12.x * w3.y;
  return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0); }
void main(){
  vec2 px = 1.0 / u_res; vec4 cur = textureLod(t_cur, uv, 0.0); vec3 m = vec3(0.0), m2 = vec3(0.0); float dmin = 1.0; vec2 dq = uv;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 q = uv + vec2(x, y) * px; vec3 c = ycc(textureLod(t_cur, q, 0.0).rgb); m += c; m2 += c * c; float d = textureLod(t_d, q, 0.0).r; if (d < dmin){ dmin = d; dq = q; } }
  m /= 9.0; vec3 sg = sqrt(max(m2 / 9.0 - m * m, 0.0)); vec2 v;
  if (cur.a >= 0.0){ vec4 w = u_ijVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(w.xyz / w.w - u_cam), P = u_cam + rd * (cur.a > 0.0 ? cur.a : 1e5); vec4 a = u_VP * vec4(P, 1.0), b = u_pVP * vec4(P, 1.0); v = (a.xy / a.w - b.xy / b.w) * 0.5; } else v = textureLod(t_vel, dq, 0.0).xy; if (u_space >= 1.0) v = vec2(0.0);
  vec2 q = uv - v; vec3 h = ycc(hist(q)), e = sg * 1.2 + 1e-4, dl = h - m, a = abs(dl / e); float k = max(a.x, max(a.y, a.z)); if (k > 1.0) h = m + dl / k;
  float bl = (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || u_reset > 0.0) ? 1.0 : mix(u_blend, 0.3, sat(length(v * u_res) / 60.0));
  o = vec4(rgb(mix(h, ycc(cur.rgb), bl)), 1.0); ov = v;
}`;

// depth of field: one gathering spiral at half resolution
export const COC = HEAD + POS + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_col; uniform vec2 u_lens; uniform float u_waterY, u_plane;    // focus distance, aperture
void main(){ float d = textureLod(t_d, uv, 0.0).r; vec4 w = u_ijVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(w.xyz / w.w - u_cam); float t = d >= 1.0 ? 1e5 : distance(worldAt(uv, d), u_cam); if (u_plane > 0.0 && rd.y < 0.0) t = min(t, (u_waterY - u_cam.y) / rd.y); o = vec4(textureLod(t_col, uv, 0.0).rgb, clamp((1.0 - u_lens.x / t) * u_lens.y, -1.0, 1.0)); }`;
export const DOF = HEAD + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_coc; uniform vec2 u_px; uniform float u_maxR, u_frame;
void main(){ vec4 c = textureLod(t_coc, uv, 0.0); float cs = abs(c.a) * u_maxR, tot = 1.0, rad = 0.9, a = ign(gl_FragCoord.xy, u_frame) * 6.2831853; vec3 s = c.rgb; float far = cs;
  for (int i = 0; i < 90; i++){ if (rad > u_maxR) break; a += 2.399963; vec4 q = textureLod(t_coc, uv + vec2(cos(a), sin(a)) * u_px * rad, 0.0); float ss = abs(q.a) * u_maxR; if (q.a > c.a) ss = clamp(ss, 0.0, cs * 2.0); float m = smoothstep(rad - 0.6, rad + 0.6, ss); s += mix(s / tot, min(q.rgb, vec3(30.0)), m); tot += 1.0; far = max(far, ss * m); rad += 0.95 / rad * 1.6; }
  o = vec4(s / tot, far / u_maxR); }`;

export const DOWN = HEAD + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_col; uniform vec2 u_px; uniform float u_first;
vec3 s(float x, float y){ vec3 c = textureLod(t_col, uv + vec2(x, y) * u_px, 0.0).rgb; return u_first > 0.0 ? c / (1.0 + luma(c) * 0.12) : c; }
void main(){ vec3 a = s(-1., 1.) + s(1., 1.) + s(-1., -1.) + s(1., -1.), b = s(-2., 2.) + s(2., 2.) + s(-2., -2.) + s(2., -2.), c = s(0., 2.) + s(-2., 0.) + s(2., 0.) + s(0., -2.), e = s(0., 0.); o = vec4(max(a * 0.125 + b * 0.03125 + c * 0.0625 + e * 0.125, 0.0), 1.0); }`;
export const UP = HEAD + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_col, t_base; uniform vec2 u_px; uniform float u_mix;
vec3 s(float x, float y){ return textureLod(t_col, uv + vec2(x, y) * u_px, 0.0).rgb; }
void main(){ vec3 b = (s(-1., 1.) + s(1., 1.) + s(-1., -1.) + s(1., -1.) + 2.0 * (s(0., 1.) + s(-1., 0.) + s(1., 0.) + s(0., -1.)) + 4.0 * s(0., 0.)) / 16.0; o = vec4(mix(textureLod(t_base, uv, 0.0).rgb, b, u_mix), 1.0); }`;

// lens, film and the display: motion blur, bloom, tone curve, pixel size, grain
export const FINAL = HEAD + /* glsl */`
in vec2 uv; out vec4 o; uniform sampler2D t_col, t_dof, t_coc, t_bloom, t_vel, t_d; uniform vec2 u_res, u_out, u_sunS; uniform float u_exposure, u_bloom, u_dofOn, u_time, u_pix, u_levels, u_grain, u_vig, u_blurK, u_fade, u_sat, u_contrast, u_rays, u_ca, u_scan; uniform vec3 u_tint, u_raysC;
vec3 agx(vec3 c){ c = mat3(0.842479, 0.0423283, 0.0423756, 0.0784336, 0.878469, 0.0784336, 0.0792237, 0.0791661, 0.879143) * c; c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0); vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  float l = luma(c); c = pow(max(c, 0.0), vec3(u_contrast)); l = luma(c); c = l + (c - l) * u_sat; c = mat3(1.19688, -0.0528969, -0.0529716, -0.0980209, 1.1519, -0.0980435, -0.0990297, -0.0989612, 1.15107) * c; return clamp(c, 0.0, 1.0); }
vec3 fetch(vec2 q){ vec3 c = textureLod(t_col, q, 0.0).rgb; if (u_dofOn > 0.0){ vec4 b = textureLod(t_dof, q, 0.0); float k = max(abs(textureLod(t_coc, q, 0.0).a), b.a); c = mix(c, b.rgb, smoothstep(0.02, 0.14, k)); } return c; }
void main(){
  vec2 q = uv; if (u_pix > 0.0){ vec2 g = vec2(u_pix * u_out.x / u_out.y, u_pix); g = floor(g + 0.5); if (u_pix < 100.0) g = 2.0 * floor(g * 0.5) + 1.0; q = (floor(uv * g) + 0.5) / g; }
  vec3 c; float n = ign(gl_FragCoord.xy, floor(u_time * 60.0)); vec2 v = clamp(textureLod(t_vel, q, 0.0).xy, -0.05, 0.05) * u_blurK;
  if (u_pix <= 0.0 && dot(v * u_res, v * u_res) > 1.0){ c = vec3(0.0); for (int i = 0; i < 9; i++) c += fetch(q + v * ((float(i) + n) / 9.0 - 0.5)); c /= 9.0; }
  else if (u_ca > 0.0 && u_pix <= 0.0){ vec2 e = (q - 0.5) * u_ca * dot(q - 0.5, q - 0.5); c = vec3(fetch(q + e).r, fetch(q).g, fetch(q - e).b); } else c = fetch(q);
  c = mix(c, textureLod(t_bloom, q, 0.0).rgb, u_bloom);
  if (u_rays > 0.0){ vec2 dl = (u_sunS - q) / 28.0, s = q + dl * n; float a = 0.0, w = 1.0; for (int i = 0; i < 28; i++){ a += step(1.0, textureLod(t_d, s, 0.0).r) * w; w *= 0.965; s += dl; } vec2 e = (u_sunS - q) * vec2(u_out.x / u_out.y, 1.0); c += u_raysC * a / 18.0 * u_rays * (exp(-dot(e, e) * 14.0) + 0.45 * exp(-dot(e, e) * 3.0)); }
  c *= u_exposure * u_tint; vec2 vq = (uv - 0.5) * vec2(u_out.x / u_out.y, 1.0) * 0.75; c *= mix(1.0, 1.0 / sq(1.0 + dot(vq, vq)), u_vig);
  c = agx(c); if (u_levels > 0.0){ vec2 g = u_pix > 0.0 ? floor(uv * vec2(u_pix * u_out.x / u_out.y, u_pix)) : gl_FragCoord.xy; ivec2 b = ivec2(g) & 3; float m = float(((b.x ^ b.y) & 1) * 8 + (b.x & 1) * 4 + (((b.x ^ b.y) >> 1) & 1) * 2 + ((b.x >> 1) & 1)) / 16.0 - 0.47; c = floor(c * u_levels + 0.5 + m) / u_levels; }
  c += (h12(gl_FragCoord.xy + fract(u_time * 7.13) * 911.0) - 0.5) * u_grain * (0.4 + 0.6 * (1.0 - luma(c))); o = vec4(c * u_fade, 1.0);
}`;
