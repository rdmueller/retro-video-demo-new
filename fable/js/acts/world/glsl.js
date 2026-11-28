// Shaders of the 3D world. Every material writes the distance to the camera
// into alpha: a tiny G-buffer that drives the upgrade wave and the light
// shafts without needing depth textures.
import * as THREE from 'three';

// ---------------------------------------------------------------- shared chunks
export const HEAD = /* glsl */`
uniform vec3 uSun;
uniform float uTime, uWind, uFogA, uFogB, uDetail, uShadowK, uCloudCov, uCloudShadow, uReflect, uSunInt, uLocalSun;
uniform vec2 uCenter;
uniform sampler2D tH, tAux, tNoise;
const float HALF = 4096.0;
const float SIZE = 8192.0;
float H(vec2 xz){ return texture2D(tH, (xz + HALF)/SIZE).r; }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return texture2D(tNoise, (i + f + 0.5)/256.0).r; }
float fbm2(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*n2(p); p = mat2(1.6, -1.2, 1.2, 1.6)*p; a *= 0.5; } return s; }
`;

export const ATMOS = /* glsl */`
// direct sunlight after its way through the air
vec3 sunColor(){
  float e = uSun.y;
  vec3 c = mix(vec3(1.0, 0.30, 0.06), vec3(1.0, 0.70, 0.40), smoothstep(-0.02, 0.16, e));
  c = mix(c, vec3(1.0, 0.96, 0.90), smoothstep(0.12, 0.5, e));
  return c*smoothstep(-0.09, 0.02, e);
}
// the sky without clouds: day, golden hour, dusk and night in one function
vec3 skyBase(vec3 rd){
  float e = uSun.y;
  float day = smoothstep(-0.16, 0.10, e);
  float dusk = 1.0 - smoothstep(0.02, 0.40, e);
  float mu = dot(rd, uSun);
  float toward = pow(clamp(mu*0.5 + 0.5, 0.0, 1.0), 3.0);
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 zen = mix(vec3(0.07, 0.22, 0.60), vec3(0.09, 0.11, 0.30), dusk);
  vec3 horA = mix(vec3(0.50, 0.68, 0.90), vec3(0.40, 0.36, 0.52), dusk);
  vec3 horS = mix(vec3(0.62, 0.76, 0.92), vec3(1.10, 0.50, 0.16), dusk);
  vec3 col = mix(mix(horA, horS, toward), zen, pow(h, mix(0.5, 0.38, dusk)));
  vec3 night = mix(vec3(0.010, 0.016, 0.036), vec3(0.003, 0.005, 0.016), pow(h, 0.5));
  col = mix(night, col, day);
  float tw = smoothstep(-0.40, -0.03, e)*(1.0 - smoothstep(0.0, 0.12, e));
  col += vec3(0.70, 0.22, 0.06)*tw*toward*exp(-h*5.0)*0.8;
  float m = max(mu, 0.0);
  col += sunColor()*(0.18*pow(m, 5.0) + 0.5*pow(m, 40.0));
  return col;
}
// height fog with the colour of the sky behind it: aerial perspective
vec3 applyFog(vec3 col, vec3 ro, vec3 rd, float dist){
  float ry = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
  float fa = (uFogA/uFogB)*exp(-max(ro.y, 0.0)*uFogB)*(1.0 - exp(-dist*ry*uFogB))/ry;
  fa = clamp(1.0 - exp(-fa), 0.0, 1.0);
  vec3 fc = skyBase(normalize(vec3(rd.x, max(rd.y, 0.0)*0.3 + 0.03, rd.z)));
  return mix(col, fc, fa);
}
`;

export const CLOUDS = /* glsl */`
float cloudDensity(vec2 p){
  p = p*0.00022 + vec2(uWind*0.011, uWind*0.004);
  float n = fbm2(p*4.0)*0.72 + fbm2(p*13.0 + 7.0)*0.28;
  return smoothstep(uCloudCov, uCloudCov + 0.2, n);
}
// shadow of the cloud layer on the ground
float cloudShadow(vec3 p){
  if (uCloudShadow < 0.01 || uSun.y < 0.04) return 1.0;
  vec2 q = p.xz + uSun.xz*(2600.0 - p.y)/uSun.y;
  return 1.0 - uCloudShadow*cloudDensity(q)*smoothstep(0.04, 0.14, uSun.y);
}
`;

export const SHADOW = /* glsl */`
// soft shadows by marching the height map towards the sun
float terrainShadow(vec3 p){
  if (uSun.y < -0.06) return 0.0;
  float res = 1.0, t = 5.0;
  for (int i = 0; i < 26; i++){
    vec3 q = p + uSun*t;
    float d = q.y - H(q.xz);
    res = min(res, uShadowK*(d + 1.2)/t);
    if (res < 0.01 || q.y > 1750.0) break;
    t *= 1.25;
  }
  return clamp(res, 0.0, 1.0);
}
`;

// bump mapping from a scalar height, using screen-space derivatives (fragment shaders only)
export const BUMP = /* glsl */`
vec3 perturb(vec3 N, vec3 p, float h, float scale){
  vec3 dpdx = dFdx(p), dpdy = dFdy(p);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  return normalize(abs(det)*N - scale*sign(det)*(dhx*r1 + dhy*r2));
}
`;

const AMB_VERT = /* glsl */`
// ambient light colours, evaluated per vertex because they barely vary
varying vec3 vAmb; varying vec3 vSunC;
void ambient(){
  vAmb = skyBase(vec3(0.0, 1.0, 0.0))*0.75 + skyBase(normalize(vec3(-uSun.x, 0.25, -uSun.z)))*0.35 + vec3(0.010, 0.014, 0.026);
  vSunC = sunColor()*uSunInt;
}`;

// ---------------------------------------------------------------- terrain
const TERRAIN_VERT = HEAD + ATMOS + AMB_VERT + /* glsl */`
varying vec3 vPos; varying vec3 vN;
void main(){
  vPos = position; vN = normal;
  ambient();
  gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0);
}`;
const TERRAIN_FRAG = HEAD + ATMOS + CLOUDS + SHADOW + BUMP + /* glsl */`
varying vec3 vPos; varying vec3 vN; varying vec3 vAmb; varying vec3 vSunC;
void main(){
  vec3 V = vPos - cameraPosition; float dist = length(V); vec3 rd = V/dist;
  vec4 aux = texture2D(tAux, (vPos.xz + HALF)/SIZE);
  vec3 nT = vec3(aux.x*2.0 - 1.0, 0.0, aux.y*2.0 - 1.0); nT.y = sqrt(max(0.02, 1.0 - dot(nT.xz, nT.xz)));
  vec3 N = normalize(mix(normalize(vN), nT, smoothstep(220.0, 560.0, length(vPos.xz - uCenter))));
  float ao = aux.z, forest = aux.w;
  float slope = 1.0 - N.y, h = vPos.y;
  float d1 = fbm2(vPos.xz*0.021), d2 = fbm2(vPos.xz*0.17 + 17.0);
  float near = 1.0 - smoothstep(40.0, 300.0, dist);
  float d3 = near > 0.0 ? fbm2(vPos.xz*1.9) : 0.5;
  // materials by slope, height and noise
  vec3 grass = mix(vec3(0.085, 0.19, 0.04), vec3(0.22, 0.29, 0.065), d1);
  grass = mix(grass, vec3(0.30, 0.27, 0.09), smoothstep(0.52, 0.8, d2)*0.55);
  grass *= 0.8 + 0.4*d3;
  vec3 forestC = vec3(0.028, 0.07, 0.026)*(0.65 + 0.7*d2);
  vec3 rock = mix(vec3(0.17, 0.155, 0.14), vec3(0.40, 0.36, 0.31), d1);
  rock *= 0.72 + 0.56*n2(vec2(h*0.21 + d2*3.0, d1*5.0));
  rock = mix(rock, rock*vec3(0.75, 0.85, 0.6), smoothstep(0.55, 0.75, d2)*0.5);
  float rockW = smoothstep(0.20, 0.40, slope + (d2 - 0.5)*0.14);
  vec3 alb = mix(grass, forestC, forest*(1.0 - rockW)*0.92);
  alb = mix(alb, rock, rockW);
  float snowW = smoothstep(500.0, 620.0, h + (d1 - 0.5)*200.0)*(1.0 - smoothstep(0.42, 0.68, slope));
  alb = mix(alb, vec3(0.84, 0.88, 0.95), snowW);
  float shore = (1.0 - smoothstep(0.8, 4.5, h))*(1.0 - rockW*0.7);
  alb = mix(alb, vec3(0.50, 0.43, 0.29)*(0.8 + 0.4*d3), shore);
  alb *= mix(0.5, 1.0, smoothstep(-0.4, 0.7, h));
  // fine relief from noise
  float bh = d2*1.6 + d3*0.5*near;
  N = perturb(N, vPos, bh, uDetail*mix(0.5, 2.0, rockW)*(1.0 - snowW*0.7));
  // light
  float sh = terrainShadow(vPos + vec3(0.0, 0.8, 0.0));
  float cs = cloudShadow(vPos);
  float ndl = max(dot(N, uSun), 0.0);
  float canopy = 1.0 - forest*0.35*(1.0 - rockW);
  vec3 light = vSunC*ndl*sh*cs*canopy + vAmb*ao*(0.5 + 0.5*N.y);
  light += vSunC*0.06*max(dot(N, normalize(vec3(-uSun.x, 0.3, -uSun.z))), 0.0)*ao;     // bounce
  vec3 col = alb*light;
  // snow glints against the sun
  col += vSunC*snowW*sh*pow(max(dot(reflect(rd, N), uSun), 0.0), 24.0)*0.25;
  col = applyFog(col, cameraPosition, rd, dist);
  gl_FragColor = vec4(col, dist);
}`;

// ---------------------------------------------------------------- water
const WATER_VERT = HEAD + ATMOS + AMB_VERT + /* glsl */`
varying vec3 vPos;
void main(){ vPos = (modelMatrix*vec4(position, 1.0)).xyz; ambient(); gl_Position = projectionMatrix*viewMatrix*vec4(vPos, 1.0); }`;
const WATER_FRAG = HEAD + ATMOS + CLOUDS + SHADOW + /* glsl */`
varying vec3 vPos; varying vec3 vAmb; varying vec3 vSunC;
float waves(vec2 p){ return n2(p*0.33 + vec2(uTime*0.35, uTime*0.22)) + 0.5*n2(p*0.9 - vec2(uTime*0.5, -uTime*0.3)) + 0.22*n2(p*2.7 + uTime*0.8); }
void main(){
  vec3 V = vPos - cameraPosition; float dist = length(V); vec3 rd = V/dist;
  float depth = -H(vPos.xz);
  if (depth < -0.15) discard;
  float e = 0.3 + dist*0.003;
  float amp = 0.5/(1.0 + dist*0.004);
  float w0 = waves(vPos.xz), wx = waves(vPos.xz + vec2(e, 0.0)), wz = waves(vPos.xz + vec2(0.0, e));
  vec3 N = normalize(vec3(-(wx - w0)/e*amp, 1.0, -(wz - w0)/e*amp));
  vec3 R = reflect(rd, N); R.y = abs(R.y) + 0.002; R = normalize(R);
  // reflection: sky, clouds, then the mountains by marching the height map
  vec3 refl = skyBase(R);
  if (R.y > 0.012){
    float t = (2600.0 - vPos.y)/R.y;
    float cd = cloudDensity(vPos.xz + R.xz*t);
    refl = mix(refl, vAmb*0.9 + vSunC*0.5, cd*0.9*exp(-t*0.00006)*smoothstep(0.012, 0.09, R.y));
  }
  if (uReflect > 0.5){
    float t = 18.0;
    for (int i = 0; i < 16; i++){
      vec3 q = vPos + R*t;
      float th = H(q.xz);
      if (q.y < th){
        vec4 ax = texture2D(tAux, (q.xz + HALF)/SIZE);
        vec3 nq = vec3(ax.x*2.0 - 1.0, 0.0, ax.y*2.0 - 1.0); nq.y = sqrt(max(0.02, 1.0 - dot(nq.xz, nq.xz)));
        vec3 a = mix(mix(vec3(0.12, 0.2, 0.05), vec3(0.03, 0.07, 0.03), ax.w), vec3(0.28, 0.25, 0.22), smoothstep(0.2, 0.4, 1.0 - nq.y));
        a = mix(a, vec3(0.84, 0.88, 0.95), smoothstep(520.0, 640.0, th));
        vec3 c = a*(vSunC*max(dot(nq, uSun), 0.0) + vAmb*ax.z);
        refl = applyFog(c, vPos, R, t);
        break;
      }
      t *= 1.5;
    }
  }
  float fres = 0.02 + 0.98*pow(1.0 - max(dot(-rd, N), 0.0), 5.0);
  float sh = terrainShadow(vPos + vec3(0.0, 1.0, 0.0));
  vec3 body = mix(vec3(0.03, 0.20, 0.17), vec3(0.004, 0.035, 0.05), smoothstep(0.0, 10.0, depth));
  body *= vAmb*1.6 + vSunC*0.35*sh*max(uSun.y, 0.0);
  // the lake bed shows through in shallow water
  body = mix(vec3(0.42, 0.37, 0.26)*(vAmb + vSunC*0.4*sh), body, smoothstep(0.0, 2.2, depth));
  vec3 col = mix(body, refl, fres);
  col += vSunC*sh*pow(max(dot(R, uSun), 0.0), 380.0)*9.0*cloudShadow(vPos);       // glitter
  float foam = (1.0 - smoothstep(0.0, 0.7, depth))*smoothstep(0.35, 0.7, n2(vPos.xz*1.7 + uTime*0.4));
  col = mix(col, (vAmb + vSunC*0.6*sh)*0.8, foam*0.7);
  col = applyFog(col, cameraPosition, rd, dist);
  gl_FragColor = vec4(col, dist);
}`;

// ---------------------------------------------------------------- sky
const SKY_VERT = HEAD + ATMOS + AMB_VERT + /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; ambient(); vec4 p = projectionMatrix*viewMatrix*vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAG = HEAD + ATMOS + CLOUDS + /* glsl */`
varying vec3 vDir; varying vec3 vAmb; varying vec3 vSunC;
vec3 stars(vec3 rd){
  float night = 1.0 - smoothstep(-0.2, -0.02, uSun.y);
  if (night < 0.01 || rd.y < 0.0) return vec3(0.0);
  vec2 uv = rd.xz/(rd.y + 0.55);
  vec3 col = vec3(0.0);
  for (int k = 0; k < 2; k++){
    vec2 g = uv*(k == 0 ? 60.0 : 150.0);
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec4 r = texture2D(tNoise, (id + 0.5)/256.0);
    float d = length(f - (r.xy - 0.5)*0.7);
    float on = step(k == 0 ? 0.90 : 0.80, r.z);
    float tw = 0.7 + 0.3*sin(uTime*(2.0 + r.w*5.0) + r.x*40.0);
    col += on*tw*smoothstep(k == 0 ? 0.10 : 0.07, 0.0, d)*mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.9, 0.75), r.w)*(k == 0 ? 3.5 : 1.3);
  }
  float band = exp(-pow(dot(rd, normalize(vec3(0.55, 0.30, -0.78)))*3.0, 2.0));
  col += vec3(0.11, 0.12, 0.18)*band*(0.3 + 1.5*fbm2(uv*2.6 + 5.0))*smoothstep(0.0, 0.3, rd.y);
  return col*night;
}
void main(){
  vec3 rd = normalize(vDir);
  vec3 col = skyBase(rd);
  col += stars(rd)*0.06;
  float mu = dot(rd, uSun);
  col += sunColor()*smoothstep(0.99972, 0.99990, mu)*35.0;
  if (rd.y > 0.012){
    float t = (2600.0 - cameraPosition.y)/rd.y;
    vec2 p = cameraPosition.xz + rd.xz*t;
    float d = cloudDensity(p);
    if (d > 0.002){
      float d2 = cloudDensity(p + uSun.xz*560.0);
      float lit = exp(-d2*1.7);
      vec3 cc = vAmb*0.85 + vSunC*lit*0.75;
      cc += sunColor()*pow(max(mu, 0.0), 10.0)*(1.0 - d)*1.6;                 // silver lining
      float fade = exp(-t*0.00006)*smoothstep(0.012, 0.09, rd.y);
      col = mix(col, cc, d*fade*0.96);
    }
  }
  gl_FragColor = vec4(col, 60000.0);
}`;

// ---------------------------------------------------------------- tree impostors
const TREE_VERT = HEAD + ATMOS + CLOUDS + SHADOW + AMB_VERT + /* glsl */`
attribute vec3 iPos; attribute vec2 iSV;      // scale, variation
varying vec2 vUv; varying vec3 vRight; varying vec3 vTo; varying float vSh; varying float vVar; varying vec3 vWp;
void main(){
  vec3 to = normalize(vec3(cameraPosition.x - iPos.x, 0.0, cameraPosition.z - iPos.z));
  vec3 right = vec3(to.z, 0.0, -to.x);
  float broad = step(0.72, iSV.y);
  float hgt = iSV.x*mix(17.0, 12.0, broad), wid = hgt*mix(0.46, 0.8, broad);
  vec3 wp = iPos + right*position.x*wid + vec3(0.0, position.y*hgt, 0.0);
  float sway = sin(uTime*1.3 + iPos.x*0.07 + iPos.z*0.05)*0.25 + sin(uTime*2.7 + iPos.z*0.13)*0.1;
  wp.xz += vec2(0.8, 0.3)*sway*position.y*position.y;
  vUv = vec2((position.x + 0.5)*0.5 + broad*0.5, position.y);
  vRight = right; vTo = to; vVar = iSV.y; vWp = wp;
  vSh = terrainShadow(iPos + vec3(0.0, hgt*0.6, 0.0))*cloudShadow(iPos);
  ambient();
  gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.0);
}`;
const TREE_FRAG = HEAD + ATMOS + /* glsl */`
uniform sampler2D tTree;
varying vec2 vUv; varying vec3 vRight; varying vec3 vTo; varying float vSh; varying float vVar; varying vec3 vAmb; varying vec3 vSunC; varying vec3 vWp;
void main(){
  vec4 t = texture2D(tTree, vUv);
  if (t.a < 0.42) discard;
  vec3 V = vWp - cameraPosition; float dist = length(V); vec3 rd = V/dist;
  float lx = fract(vUv.x*2.0)*2.0 - 1.0;
  vec3 n = normalize(vRight*lx*0.9 + vec3(0.0, 0.35 + (vUv.y - 0.5)*0.5, 0.0) + vTo*0.75);
  float ndl = max(dot(n, uSun), 0.0)*0.85 + 0.15;
  float back = pow(max(dot(rd, uSun), 0.0), 4.0)*(0.4 + 0.6*abs(lx));        // light through the needles
  vec3 alb = t.rgb*mix(vec3(0.85, 1.0, 0.8), vec3(1.15, 1.05, 0.8), fract(vVar*7.3));
  vec3 col = alb*(vSunC*(ndl + back*0.9)*vSh + vAmb*(0.45 + 0.55*vUv.y));
  col = applyFog(col, cameraPosition, rd, dist);
  gl_FragColor = vec4(col, dist);
}`;

// ---------------------------------------------------------------- grass
const GRASS_VERT = HEAD + ATMOS + AMB_VERT + /* glsl */`
varying float vH; varying float vVar; varying vec3 vWp;
void main(){
  vec4 wp = instanceMatrix*vec4(position, 1.0);
  vec3 base = instanceMatrix[3].xyz;
  float h = position.y;
  float gust = sin(base.x*0.06 + uTime*1.4)*0.5 + sin(base.z*0.09 - uTime*2.2)*0.35 + sin((base.x + base.z)*0.7 + uTime*4.2)*0.12;
  vec2 bend = vec2(-0.75, -0.3)*(0.3 + gust)*h*h*0.8;
  wp.xz += bend; wp.y -= dot(bend, bend)*0.3;
  vH = h; vWp = wp.xyz;
  vVar = fract(sin(dot(base.xz, vec2(12.9898, 78.233)))*43758.5453);
  ambient();
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const GRASS_FRAG = HEAD + ATMOS + /* glsl */`
varying float vH; varying float vVar; varying vec3 vWp; varying vec3 vAmb; varying vec3 vSunC;
void main(){
  vec3 V = vWp - cameraPosition; float dist = length(V); vec3 rd = V/dist;
  vec3 c = mix(vec3(0.02, 0.045, 0.015), mix(vec3(0.07, 0.15, 0.035), vec3(0.15, 0.18, 0.055), vVar), smoothstep(0.0, 1.0, vH));
  float back = pow(max(dot(rd, uSun), 0.0), 3.0);
  vec3 col = c*(vSunC*uLocalSun*(0.3 + 0.8*back*vH)*(0.35 + 0.65*vH) + vAmb*0.9);
  col = applyFog(col, cameraPosition, rd, dist);
  gl_FragColor = vec4(col, dist);
}`;

// ---------------------------------------------------------------- lit props (hero, tower, door)
const LIT_VERT = HEAD + ATMOS + AMB_VERT + /* glsl */`
attribute vec3 color;
varying vec3 vN; varying vec3 vWp; varying vec3 vC;
uniform float uFlutter;
void main(){
  vec3 p = position;
  if (uFlutter > 0.0){ float k = uv.y; p.z += sin(uTime*7.0 + uv.y*5.0 + uv.x*2.0)*0.16*k*uFlutter; p.x += sin(uTime*5.3 + uv.y*4.0)*0.07*k*uFlutter; }
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vWp = wp.xyz; vN = normalize(mat3(modelMatrix)*normal); vC = color;
  ambient();
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const LIT_FRAG = HEAD + ATMOS + /* glsl */`
uniform float uEmissive, uShade;
varying vec3 vN; varying vec3 vWp; varying vec3 vC; varying vec3 vAmb; varying vec3 vSunC;
void main(){
  vec3 V = vWp - cameraPosition; float dist = length(V); vec3 rd = V/dist;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  float ndl = max(dot(N, uSun), 0.0);
  float rim = pow(1.0 - max(dot(N, -rd), 0.0), 3.0)*max(dot(rd, uSun)*0.5 + 0.5, 0.0);
  vec3 col = vC*(vSunC*uLocalSun*(ndl*0.9 + rim*0.9)*uShade + vAmb*(0.6 + 0.4*N.y)) + vC*uEmissive;
  col = applyFog(col, cameraPosition, rd, dist);
  gl_FragColor = vec4(col, dist);
}`;

// additive glow sprites keep the distance stored in alpha untouched
const GLOW_VERT = /* glsl */`
uniform float uSize; attribute float aSize; attribute vec3 aColor; varying vec3 vC; varying vec2 vUv;
void main(){
  vUv = uv; vC = aColor;
  vec4 mv = viewMatrix*modelMatrix*vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    mv = viewMatrix*modelMatrix*instanceMatrix*vec4(0.0, 0.0, 0.0, 1.0);
  #endif
  mv.xy += position.xy*uSize*aSize;
  gl_Position = projectionMatrix*mv;
}`;
const GLOW_FRAG = /* glsl */`
uniform float uGain; varying vec3 vC; varying vec2 vUv;
void main(){ float d = length(vUv - 0.5)*2.0; float a = pow(max(1.0 - d, 0.0), 2.2); gl_FragColor = vec4(vC*a*uGain, 0.0); }`;

// ---------------------------------------------------------------- 1996 / 2001
// Per-vertex light, vertex snapping, affine texture warping and linear fog.
const RETRO_VERT = /* glsl */`
uniform vec2 uSnap; uniform float uAffine, uFogNear, uFogFar, uDyn; uniform vec3 uSun, uAmbient; uniform vec2 uUvScroll; uniform float uTime;
attribute vec3 color;
varying vec3 vUvW; varying vec3 vC; varying float vFog; varying float vDist;
void main(){
  vec4 wp = modelMatrix*vec4(position, 1.0);
  #ifdef USE_INSTANCING
    wp = modelMatrix*instanceMatrix*vec4(position, 1.0);
  #endif
  vec4 vp = viewMatrix*wp;
  vec4 cp = projectionMatrix*vp;
  if (uSnap.x > 0.0){ vec2 s = uSnap*0.5; cp.xy = floor(cp.xy/cp.w*s + 0.5)/s*cp.w; }
  gl_Position = cp;
  vec3 c = color;
  if (uDyn > 0.5){ vec3 n = normalize(mat3(modelMatrix)*normal); c *= uAmbient + vec3(1.0, 0.96, 0.88)*max(dot(n, uSun), 0.0); }
  vC = c;
  vDist = length(vp.xyz);
  vFog = smoothstep(uFogNear, uFogFar, vDist);
  float w = mix(1.0, cp.w, uAffine);
  vUvW = vec3((uv + uUvScroll*uTime)*w, w);
}`;
const RETRO_FRAG = /* glsl */`
uniform sampler2D map; uniform float uUseMap, uAlphaTest; uniform vec3 uFogColor;
varying vec3 vUvW; varying vec3 vC; varying float vFog; varying float vDist;
void main(){
  vec4 t = uUseMap > 0.5 ? texture2D(map, vUvW.xy/vUvW.z) : vec4(1.0);
  if (t.a < uAlphaTest) discard;
  gl_FragColor = vec4(mix(t.rgb*vC, uFogColor, vFog), vDist);
}`;

// ---------------------------------------------------------------- the lens: wave + grade + light shafts
const LENS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const LENS_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tA, tB;
uniform float uWave, uR, uAspA, uAspB, uRays, uTime, uWhite;
uniform vec3 uHero, uCam, uRayColor;
uniform mat4 uInvVP;
uniform vec2 uSunUV, uResA, uResB;
uniform vec4 uGA, uGB;          // exposure, saturation, tonemap, dither bits
uniform vec3 uTintA, uTintB;
vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
float bayer2(vec2 a){ a = floor(a); return fract(a.x/2.0 + a.y*a.y*0.75); }
float bayer(vec2 a){ return bayer2(0.5*a)*0.25 + bayer2(a); }
vec3 grade(vec3 c, vec4 g, vec3 tint, vec2 px){
  c *= g.x;
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, g.y)*tint;
  c = mix(min(c, vec3(1.0)), aces(c), g.z);
  if (g.w > 0.5){ float lv = pow(2.0, g.w) - 1.0; vec3 s = sqrt(max(c, 0.0)); s = floor(s*lv + bayer(px))/lv; c = s*s; }
  return c;
}
void main(){
  vec4 b = texture2D(tB, vUv);
  vec3 col = grade(b.rgb, uGB, uTintB, vUv*uResB);
  // light shafts: gather the bright sky along the way to the sun
  if (uRays > 0.001){
    vec2 d = (uSunUV - vUv);
    float len = length(d*vec2(uAspB, 1.0));
    vec2 st = d/22.0*min(1.0, 0.7/max(len, 1e-3));
    vec2 p = vUv; float acc = 0.0, wgt = 1.0;
    for (int i = 0; i < 22; i++){
      p += st;
      vec4 s = texture2D(tB, p);
      acc += step(50000.0, s.a)*min(dot(s.rgb, vec3(0.33)), 4.0)*wgt;
      wgt *= 0.955;
    }
    col += uRayColor*acc*uRays*0.02*smoothstep(1.3, 0.0, len);
  }
  if (uWave > 0.5){
    // world-space position of this pixel in the new era decides which era it shows
    vec4 ndc = vec4(vUv*2.0 - 1.0, 1.0, 1.0);
    vec4 wp = uInvVP*ndc; vec3 rd = normalize(wp.xyz/wp.w - uCam);
    vec3 pos = uCam + rd*b.a;
    float dist = distance(pos, uHero);
    vec2 ua = vec2((vUv.x - 0.5)*uAspB/uAspA + 0.5, vUv.y);
    vec3 ca = col;                         // beside an older 4:3 picture the new world is already there
    if (ua.x >= 0.0 && ua.x <= 1.0) ca = grade(texture2D(tA, ua).rgb, uGA, uTintA, ua*uResA);
    float w = max(0.6, uR*0.035);
    float k = smoothstep(uR, uR - w*0.4, dist);
    col = mix(ca, col, k);
    float ring = exp(-pow((dist - uR)/w, 2.0)*2.0);
    col += vec3(0.55, 0.95, 1.0)*ring*1.4 + vec3(1.0)*ring*ring*0.8;
    float grid = smoothstep(0.92, 1.0, max(abs(fract(pos.x*0.25) - 0.5), abs(fract(pos.z*0.25) - 0.5))*2.0);
    col += vec3(0.3, 0.9, 1.0)*grid*exp(-max(uR - dist, 0.0)/(w*3.0))*step(dist, uR)*0.6;
  }
  col = mix(col, vec3(1.0), uWhite);
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------- factories
export function sharedUniforms(tH, tAux, tNoise) {
  const u = (v) => ({ value: v });
  return {
    uSun: u(new THREE.Vector3(0, 1, 0)), uTime: u(0), uWind: u(0), uFogA: u(0.0004), uFogB: u(0.004), uDetail: u(1), uShadowK: u(8),
    uCloudCov: u(0.5), uCloudShadow: u(0.6), uReflect: u(1), uSunInt: u(3.2), uLocalSun: u(1), uCenter: u(new THREE.Vector2()), tH: u(tH), tAux: u(tAux), tNoise: u(tNoise),
  };
}
const mat = (U, vs, fs, extra = {}, opts = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...extra }, vertexShader: vs, fragmentShader: fs, ...opts });
export const terrainMaterial = (U) => mat(U, TERRAIN_VERT, TERRAIN_FRAG);
export const waterMaterial = (U) => mat(U, WATER_VERT, WATER_FRAG);
export const skyMaterial = (U) => mat(U, SKY_VERT, SKY_FRAG, {}, { side: THREE.BackSide, depthWrite: false, depthTest: true });
export const treeMaterial = (U, tex) => mat(U, TREE_VERT, TREE_FRAG, { tTree: { value: tex } }, { side: THREE.DoubleSide, alphaToCoverage: true });
export const grassMaterial = (U) => mat(U, GRASS_VERT, GRASS_FRAG, {}, { side: THREE.DoubleSide });
export const litMaterial = (U, { emissive = 0, flutter = 0, shade = 1, side = THREE.FrontSide } = {}) =>
  mat(U, LIT_VERT, LIT_FRAG, { uEmissive: { value: emissive }, uFlutter: { value: flutter }, uShade: { value: shade } }, { side });
export const glowMaterial = (size = 1, gain = 1) => new THREE.ShaderMaterial({
  uniforms: { uSize: { value: size }, uGain: { value: gain } }, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});
export function retroMaterial({ map = null, snap = 0, affine = 0, alphaTest = 0, dyn = 0, side = THREE.FrontSide, scroll = [0, 0] } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: RETRO_VERT, fragmentShader: RETRO_FRAG, side,
    uniforms: {
      uSnap: { value: new THREE.Vector2(snap ? 160 : 0, snap ? 120 : 0) }, uAffine: { value: affine }, uFogNear: { value: 40 }, uFogFar: { value: 160 },
      uFogColor: { value: new THREE.Color(0.6, 0.72, 0.9) }, uDyn: { value: dyn }, uSun: { value: new THREE.Vector3(0.5, 0.75, 0.43).normalize() },
      uAmbient: { value: new THREE.Color(0.5, 0.52, 0.6) }, map: { value: map }, uUseMap: { value: map ? 1 : 0 }, uAlphaTest: { value: alphaTest },
      uUvScroll: { value: new THREE.Vector2(...scroll) }, uTime: { value: 0 },
    },
  });
}
export function lensMaterial() {
  const u = (v) => ({ value: v });
  return new THREE.ShaderMaterial({
    vertexShader: LENS_VERT, fragmentShader: LENS_FRAG, depthTest: false, depthWrite: false,
    uniforms: {
      tA: u(null), tB: u(null), uWave: u(0), uR: u(0), uAspA: u(4 / 3), uAspB: u(4 / 3), uRays: u(0), uTime: u(0), uWhite: u(0),
      uHero: u(new THREE.Vector3()), uCam: u(new THREE.Vector3()), uRayColor: u(new THREE.Vector3(1, 0.8, 0.5)), uInvVP: u(new THREE.Matrix4()),
      uSunUV: u(new THREE.Vector2(0.5, 0.5)), uResA: u(new THREE.Vector2(320, 240)), uResB: u(new THREE.Vector2(320, 240)),
      uGA: u(new THREE.Vector4(1, 1, 0, 0)), uGB: u(new THREE.Vector4(1, 1, 0, 0)), uTintA: u(new THREE.Vector3(1, 1, 1)), uTintB: u(new THREE.Vector3(1, 1, 1)),
    },
  });
}
