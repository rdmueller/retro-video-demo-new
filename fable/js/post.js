// Display pipeline: takes the picture of an era (a pixel canvas or an HDR
// render target) and shows it on the screen of that era: an RF-fed TV, an
// arcade tube, a VGA monitor, an HD panel. All parameters are continuous.
import * as THREE from 'three';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = /* glsl */`
precision highp float;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
`;

const BRIGHT = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform float aspect, outAsp, tonemap, exposure, thresh, mono;
void main(){
  vec2 r = (vUv-0.5)*2.0; r.x *= outAsp/aspect;
  vec3 c = vec3(0.0);
  if (abs(r.x) < 1.0 && abs(r.y) < 1.0){
    c = texture2D(tSrc, r*0.5+0.5).rgb * exposure;
    c = mix(min(c, vec3(1.0)), aces(c), tonemap);
    c = mix(c, vec3(dot(c, vec3(0.3,0.59,0.11))), mono);
  }
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(thresh, thresh+0.35, l), 1.0);
}`;

const BLUR = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 dir;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
  c += (texture2D(tSrc, vUv + dir*1.384615).rgb + texture2D(tSrc, vUv - dir*1.384615).rgb) * 0.316216;
  c += (texture2D(tSrc, vUv + dir*3.230769).rgb + texture2D(tSrc, vUv - dir*3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;

const COPY = COMMON + /* glsl */`uniform sampler2D tSrc; void main(){ gl_FragColor = texture2D(tSrc, vUv); }`;

const FINAL = COMMON + /* glsl */`
uniform sampler2D tSrc, tBloomA, tBloomB, tBloomC, tPrev;
uniform vec2 srcRes, outRes;
uniform float aspect, outAsp, pixel, curve, scan, mask, chroma, wobble, ghost, mono, flicker;
uniform float bloom, glowK, tonemap, exposure, sat, contrast, lift, dither, vignette, grain, letterbox, ambi, fxaa, time;
uniform vec3 tint;

vec2 contentPx;
vec2 sharpUv(vec2 uv){
  vec2 tx = uv*srcRes;
  vec2 sc = max(vec2(1.0), contentPx/srcRes);
  vec2 fl = floor(tx), cd = fract(tx) - 0.5;
  vec2 region = 0.5 - 0.5/sc;
  vec2 f = (cd - clamp(cd, -region, region))*sc + 0.5;
  return (fl + f)/srcRes;
}
vec3 fetch(vec2 uv){
  vec2 q = pixel > 0.5 ? sharpUv(uv) : uv;
  vec3 c = texture2D(tSrc, q).rgb * exposure;
  return mix(min(c, vec3(1.0)), aces(c), tonemap);
}
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 fetchAA(vec2 uv){
  vec2 px = 1.0/contentPx;
  vec3 m = fetch(uv);
  if (fxaa < 0.5) return m;
  float lNW = luma(fetch(uv + vec2(-1.0,-1.0)*px)), lNE = luma(fetch(uv + vec2(1.0,-1.0)*px));
  float lSW = luma(fetch(uv + vec2(-1.0, 1.0)*px)), lSE = luma(fetch(uv + vec2(1.0, 1.0)*px));
  float lM = luma(m);
  float lMin = min(lM, min(min(lNW,lNE), min(lSW,lSE))), lMax = max(lM, max(max(lNW,lNE), max(lSW,lSE)));
  if (lMax - lMin < max(0.03, lMax*0.1)) return m;
  vec2 d = vec2(-((lNW+lNE)-(lSW+lSE)), (lNW+lSW)-(lNE+lSE));
  float rmin = 1.0/(min(abs(d.x), abs(d.y)) + max((lNW+lNE+lSW+lSE)*0.03, 0.008));
  d = clamp(d*rmin, vec2(-6.0), vec2(6.0))*px;
  vec3 a = 0.5*(fetch(uv + d*(1.0/3.0-0.5)) + fetch(uv + d*(2.0/3.0-0.5)));
  vec3 b = a*0.5 + 0.25*(fetch(uv - d*0.5) + fetch(uv + d*0.5));
  float lb = luma(b);
  return (lb < lMin || lb > lMax) ? a : b;
}
vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
float bayer2(vec2 a){ a = floor(a); return fract(a.x/2.0 + a.y*a.y*0.75); }
float bayer(vec2 a){ return bayer2(0.5*a)*0.25 + bayer2(a); }

void main(){
  contentPx = vec2(outRes.y*aspect, outRes.y);
  vec2 r = (vUv-0.5)*2.0; r.x *= outAsp/aspect;                 // content-local, -1..1
  vec2 rc = r*(1.0 + curve*dot(r,r)*0.5)*(1.0 - curve*0.14);     // barrel distortion
  vec2 cuv = rc*0.5 + 0.5;
  // analogue signal problems of the 70s: line jitter, hum bar
  float line = floor(cuv.y*srcRes.y);
  cuv.x += wobble*(0.0012*(hash12(vec2(line, floor(time*50.0)))-0.5) + 0.0009*sin(cuv.y*31.0 + time*5.3));
  float corner = 0.035 + curve*0.25;
  vec2 q = abs(rc) - (1.0 - corner);
  float inside = smoothstep(corner, corner - 0.008, length(max(q, 0.0))) * step(abs(rc.x), 1.0) * step(abs(rc.y), 1.0);

  vec3 col;
  if (chroma > 0.001){
    vec2 o = vec2(chroma*0.0011, 0.0);
    col = vec3(fetch(cuv + o).r, fetch(cuv).g, fetch(cuv - o).b);
  } else col = fetchAA(cuv);
  if (ghost > 0.001) col += fetch(cuv - vec2(0.014, 0.0))*ghost*0.5 + fetch(cuv - vec2(0.034, 0.0))*ghost*0.2;
  col = mix(col, vec3(luma(col))*vec3(0.92, 0.97, 1.08), mono);

  float l = clamp(luma(col), 0.0, 1.0);
  float scaleY = contentPx.y/srcRes.y;
  float sAmt = scan*smoothstep(2.0, 3.5, scaleY);
  if (sAmt > 0.001){
    float d = abs(fract(cuv.y*srcRes.y) - 0.5);
    float beam = exp(-pow(d/(0.24 + 0.24*l), 2.0));
    col *= (1.0 - sAmt*(1.0 - beam))*(1.0 + sAmt*0.5);
  }
  if (mask > 0.001){
    float p = max(3.0, floor(outRes.y/360.0));
    float m = mod(gl_FragCoord.x, p)/p;
    vec3 mk = vec3(step(m, 0.3334), step(0.3334, m)*step(m, 0.6667), step(0.6667, m));
    col *= mix(vec3(1.0), mk*1.55 + 0.28, mask);
  }
  col *= 1.0 + flicker*(0.04*(hash12(vec2(floor(time*60.0), 3.0))-0.5) - 0.07*smoothstep(0.12, 0.0, abs(fract(cuv.y*0.5 - time*0.21) - 0.5)));

  vec3 bl = texture2D(tBloomA, vUv).rgb*0.5 + texture2D(tBloomB, vUv).rgb*0.7 + texture2D(tBloomC, vUv).rgb*0.9;
  col = col*inside + bl*bloom*mix(ambi, 1.0, inside);

  // grade
  col *= tint;
  col = mix(vec3(luma(col)), col, sat);
  col = (col - 0.18)*contrast + 0.18 + lift;
  col *= clamp(1.0 - vignette*dot(r*0.72, r*0.72), 0.0, 1.0);

  vec3 o = toSRGB(col);
  if (dither > 0.5){
    float lv = pow(2.0, dither) - 1.0;
    o = floor(o*lv + bayer(floor(cuv*srcRes)) ) / lv;
  }
  o += (hash12(vUv*outRes + fract(time*7.13)*91.0) - 0.5)*grain;
  if (glowK > 0.001) o = max(o, texture2D(tPrev, vUv).rgb*glowK);
  o *= step(abs(vUv.y - 0.5), 0.5 - letterbox);
  gl_FragColor = vec4(clamp(o, 0.0, 1.0), 1.0);
}`;

const rt = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), {
  type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
});

export class Post {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    const u = (v) => ({ value: v });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.mBright = mat(BRIGHT, { tSrc: u(null), aspect: u(4 / 3), outAsp: u(16 / 9), tonemap: u(0), exposure: u(1), thresh: u(0.6), mono: u(0) });
    this.mBlur = mat(BLUR, { tSrc: u(null), dir: u(new THREE.Vector2()) });
    this.mCopy = mat(COPY, { tSrc: u(null) });
    const fu = { tSrc: u(null), tBloomA: u(null), tBloomB: u(null), tBloomC: u(null), tPrev: u(this.black), srcRes: u(new THREE.Vector2()), outRes: u(new THREE.Vector2()), outAsp: u(16 / 9), glowK: u(0), time: u(0), tint: u(new THREE.Vector3(1, 1, 1)) };
    for (const k of ['aspect', 'pixel', 'curve', 'scan', 'mask', 'chroma', 'wobble', 'ghost', 'mono', 'flicker', 'bloom', 'tonemap', 'exposure', 'sat', 'contrast', 'lift', 'dither', 'vignette', 'grain', 'letterbox', 'ambi', 'fxaa']) fu[k] = u(0);
    this.mFinal = mat(FINAL, fu);
    this.lastT = -1;
    this.resize(1280, 720, 1);
  }

  resize(w, h, dpr) {
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const W = Math.max(2, Math.floor(w * dpr)), H = Math.max(2, Math.floor(h * dpr));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H;
    for (const t of this.targets || []) t.dispose();
    const mk = (d) => [rt(W >> d, H >> d), rt(W >> d, H >> d)];
    this.bA = mk(2); this.bB = mk(3); this.bC = mk(4);
    this.prev = [rt(W, H, THREE.UnsignedByteType), rt(W, H, THREE.UnsignedByteType)];
    this.targets = [...this.bA, ...this.bB, ...this.bC, ...this.prev];
    this.onResize?.(W, H);
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  blur(src, pair) {
    const [tmp, out] = pair;
    this.mBlur.uniforms.tSrc.value = src;
    this.mBlur.uniforms.dir.value.set(1 / tmp.width, 0);
    this.pass(this.mBlur, tmp);
    this.mBlur.uniforms.tSrc.value = tmp.texture;
    this.mBlur.uniforms.dir.value.set(0, 1 / tmp.height);
    this.pass(this.mBlur, out);
    return out.texture;
  }

  // src: THREE.Texture; look: see film.js; t: film time (s)
  render(tex, look, t) {
    const outAsp = this.W / this.H;
    const dt = Math.abs(t - this.lastT);
    this.lastT = t;
    let A = this.black, B = this.black, C = this.black;
    if (look.bloom > 0.001) {
      const b = this.mBright.uniforms;
      b.tSrc.value = tex; b.aspect.value = look.aspect; b.outAsp.value = outAsp; b.tonemap.value = look.tonemap;
      b.exposure.value = look.exposure; b.thresh.value = look.bloomT; b.mono.value = look.mono;
      this.pass(this.mBright, this.bA[1]);
      A = this.blur(this.bA[1].texture, this.bA);
      B = this.blur(A, this.bB);
      C = this.blur(B, this.bC);
    }
    const u = this.mFinal.uniforms;
    u.tSrc.value = tex; u.tBloomA.value = A; u.tBloomB.value = B; u.tBloomC.value = C;
    u.srcRes.value.set(look.srcW, look.srcH); u.outRes.value.set(this.W, this.H); u.outAsp.value = outAsp;
    u.time.value = t;
    u.tint.value.set(look.tintR, look.tintG, look.tintB);
    for (const k of ['aspect', 'pixel', 'curve', 'scan', 'mask', 'chroma', 'wobble', 'ghost', 'mono', 'flicker', 'bloom', 'tonemap', 'exposure', 'sat', 'contrast', 'lift', 'dither', 'vignette', 'grain', 'letterbox', 'ambi', 'fxaa']) u[k].value = look[k];
    if (look.glow > 0.001) {
      // phosphor persistence: time-based decay; a seek clears the trail
      u.glowK.value = dt < 0.2 ? Math.exp(-Math.max(dt, 1 / 240) / look.glow) : 0;
      u.tPrev.value = this.prev[0].texture;
      this.pass(this.mFinal, this.prev[1]);
      this.mCopy.uniforms.tSrc.value = this.prev[1].texture;
      this.pass(this.mCopy, null);
      this.prev.reverse();
    } else {
      u.glowK.value = 0; u.tPrev.value = this.black;
      this.pass(this.mFinal, null);
    }
  }
}
