// GLSL shared by several passes.

export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;
#define PI 3.14159265359
#define sat(x) clamp(x, 0.0, 1.0)
float sq(float x){ return x * x; }
float remap(float x, float a, float b, float c, float d){ return c + (x - a) * (d - c) / (b - a); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm3(vec3 p, int n){ float a = 0.5, s = 0.0, w = 0.0; for (int i = 0; i < n; i++){ s += a * vnoise3(p); w += a; a *= 0.5; p = p * 2.03 + vec3(7.1, 3.3, 5.7); } return s / w; }
// interleaved gradient noise, animated for temporal accumulation
float ign(vec2 p, float f){ p += 5.588238 * mod(f, 64.0); return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 octE(vec3 n){ n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 e = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return e; }
vec3 octD(vec2 e){ vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0); n.x += n.x >= 0.0 ? -t : t; n.y += n.y >= 0.0 ? -t : t; return normalize(n); }
vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 qaxis(vec3 a, float r){ return vec4(a * sin(r * 0.5), cos(r * 0.5)); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

// writing the G-buffer: albedo + translucency, normal + roughness + emission, screen velocity
export const GOUT = /* glsl */`
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec2 o2;
in vec4 v_c1, v_c0;
vec2 velocity(){ return (v_c1.xy / v_c1.w - v_c0.xy / v_c0.w) * 0.5; }
void gout(vec3 alb, float trans, vec3 n, float rough, float emis){ o0 = vec4(sqrt(clamp(alb, 0.0, 1.0)), trans); o1 = vec4(octE(normalize(n)), rough, emis); o2 = velocity(); }
`;

// Rayleigh, Mie and ozone; distances in km. Tables after Hillaire 2020.
export const ATMO = /* glsl */`
const float RG = 6360.0, RA = 6460.0;
const vec3 bR = vec3(5.802e-3, 13.558e-3, 33.1e-3); const float bMs = 3.996e-3, bMa = 4.4e-3; const vec3 bO = vec3(0.650e-3, 1.881e-3, 0.085e-3);
uniform sampler2D t_trans, t_ms;
void medium(float h, float haze, out vec3 sR, out float sM, out vec3 ext){
  h = max(h, 0.0); float dR = exp(-h / 8.0), dM = exp(-h / 1.2) * haze, dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  sR = bR * dR; sM = bMs * dM; ext = sR + (bMs + bMa) * dM + bO * dO;
}
float hitSphere(float r, float mu, float R, bool far){ float d = r * r * (mu * mu - 1.0) + R * R; if (d < 0.0) return -1.0; d = sqrt(d); return far ? -r * mu + d : -r * mu - d; }
vec2 transUV(float r, float mu){ float H = sqrt(RA * RA - RG * RG), rho = sqrt(max(0.0, r * r - RG * RG)); float d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + RA * RA)));
  float dmin = RA - r, dmax = rho + H; return vec2((d - dmin) / (dmax - dmin), rho / H); }
vec3 transmittance(float r, float mu){ return textureLod(t_trans, transUV(clamp(r, RG + 1e-3, RA), mu), 0.0).rgb; }
// sunlight arriving at a point, with the planet's soft shadow
vec3 sunAt(float r, float mus){ float hor = -sqrt(max(0.0, 1.0 - sq(RG / max(r, RG)))); return transmittance(r, max(mus, hor)) * smoothstep(hor - 0.0066, hor + 0.0066, mus); }
vec3 multi(float r, float mus){ return textureLod(t_ms, vec2(mus * 0.5 + 0.5, sat((r - RG) / (RA - RG))), 0.0).rgb; }
float phR(float c){ return 3.0 / (16.0 * PI) * (1.0 + c * c); }
float phM(float c, float g){ return 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + c * c) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
// single scattering plus the multiple-scattering table, along a ray in planet coordinates
void march(vec3 ro, vec3 rd, vec3 sun, float tmax, int n, float haze, out vec3 L, out vec3 T){
  L = vec3(0.0); T = vec3(1.0); float c = dot(rd, sun), pR = phR(c), pM = phM(c, 0.8), t0 = 0.0;
  for (int i = 0; i < n; i++){
    float f = float(i + 1) / float(n), t1 = tmax * f * f, dt = t1 - t0, t = t0 + dt * 0.4; t0 = t1;
    vec3 p = ro + rd * t; float r = length(p), mus = dot(p, sun) / r; vec3 sR, ext; float sM; medium(r - RG, haze, sR, sM, ext);
    vec3 S = sunAt(r, mus) * (sR * pR + sM * pM) + multi(r, mus) * (sR + sM), Ts = exp(-ext * dt);
    L += T * (S - S * Ts) / max(ext, vec3(1e-7)); T *= Ts;
  }
}
`;

// lookups into the per-frame tables
export const SKYLOOK = /* glsl */`
uniform sampler2D t_sky, t_ap; uniform vec3 u_sun, u_sunI; uniform float u_alt;
vec2 skyUV(vec3 d, float r){
  float hor = acos(clamp(sqrt(max(0.0, r * r - RG * RG)) / r, -1.0, 1.0)), zen = acos(clamp(d.y, -1.0, 1.0)), h = PI - hor; float v;
  if (zen < h) v = 0.5 * (1.0 - sqrt(max(0.0, 1.0 - zen / h))); else v = 0.5 + 0.5 * sqrt(sat((zen - h) / (PI - h)));
  vec2 a = normalize(d.xz + vec2(1e-6, 0.0)), s = normalize(u_sun.xz + vec2(1e-6, 0.0)); float az = acos(clamp(dot(a, s), -1.0, 1.0)) / PI;
  return vec2(sqrt(az), v);
}
vec3 skyLut(vec3 d){ vec2 uv = skyUV(d, RG + max(u_alt, 0.002)); return textureLod(t_sky, (uv * vec2(191.0, 127.0) + 0.5) / vec2(192.0, 128.0), 0.0).rgb * u_sunI; }
#define AP_FAR 24.0
vec4 aerial(vec2 suv, float km){ float s = sqrt(sat(km / AP_FAR)) * 32.0 - 0.5, s0 = clamp(floor(s), 0.0, 31.0), s1 = min(s0 + 1.0, 31.0); vec2 q = clamp(suv, 0.0, 1.0) * 31.0 + 0.5;
  vec4 a = textureLod(t_ap, vec2((q.x + s0 * 32.0) / 1024.0, q.y / 32.0), 0.0), b = textureLod(t_ap, vec2((q.x + s1 * 32.0) / 1024.0, q.y / 32.0), 0.0);
  vec4 r = s < 0.0 ? mix(vec4(0, 0, 0, 1), a, sat((s + 0.5) * 2.0)) : mix(a, b, s - s0); return vec4(r.rgb * u_sunI, r.a); }
`;

export const BRDF = /* glsl */`
float ggx(vec3 n, vec3 v, vec3 l, float rough, float f0){ vec3 h = normalize(v + l); float a = max(rough * rough, 0.002), a2 = a * a, nh = sat(dot(n, h)), nv = abs(dot(n, v)) + 1e-4, nl = sat(dot(n, l));
  float d = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (PI * d * d), k = (rough + 1.0) * (rough + 1.0) / 8.0, G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k) * 4.0), F = f0 + (1.0 - f0) * pow(1.0 - sat(dot(v, h)), 5.0); return D * G * F * nl; }
`;
