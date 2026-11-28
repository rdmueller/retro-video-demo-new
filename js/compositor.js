// Compositor: mixes two scene textures with era-specific transitions, then
// applies the "display" of the era: CRT curvature, scanlines, shadow mask,
// bloom, tone mapping, colour grading and dithering.
import * as THREE from 'three';

export const TRANSITIONS = { cut: 0, fade: 0, mosaic: 1, spin: 2, wipe: 3, flash: 4, dissolve: 5, white: 6, scan: 7, black: 8 };

export const FX_DEFAULT = {
  aspect: 4 / 3, curvature: 0, scan: 0, mask: 0, vignette: 0.25,
  bloom: 0, bloomThreshold: 0.8, bloomRadius: 1,
  exposure: 1, aces: 0, dither: 0, grain: 0.02, chroma: 0,
  saturation: 1, contrast: 1, tint: [1, 1, 1], lift: [0, 0, 0],
  persistence: 0, srcH: 240, srcW: 320, brightness: 1, letterbox: 0,
};

const VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const MIX_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tA, tB;
uniform float aspA, aspB, outAsp, frameAsp;
uniform float p; uniform int mode;
uniform float expA, expB, acesA, acesB;
uniform vec2 resA, resB;
uniform float time;

vec3 aces(vec3 x){
  const float a=2.51; const float b=0.03; const float c=2.43; const float d=0.59; const float e=0.14;
  return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

vec3 sampleTex(sampler2D t, vec2 uv, float asp, float ex, float ac){
  // map output uv -> texture uv, respecting the texture aspect (pillarbox)
  vec2 q = vec2((uv.x-0.5)*outAsp/asp+0.5, uv.y);
  // frame mask (animated frame aspect)
  float fx = abs(uv.x-0.5)*outAsp;
  if (q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0|| fx>frameAsp*0.5+0.0005) return vec3(0.0);
  vec3 c = texture2D(t, q).rgb * ex;
  c = mix(clamp(c,0.0,1.0), aces(c), ac);
  return c;
}
vec3 A(vec2 uv){ return sampleTex(tA, uv, aspA, expA, acesA); }
vec3 B(vec2 uv){ return sampleTex(tB, uv, aspB, expB, acesB); }

void main(){
  vec2 uv = vUv;
  vec3 col;
  if (mode==0){
    col = mix(A(uv), B(uv), smoothstep(0.0,1.0,p));
  } else if (mode==1){ // mosaic: pixelate out, swap, pixelate in
    float k = 1.0 - abs(p*2.0-1.0);
    float cells = mix(400.0, 12.0, pow(k, 0.6));
    vec2 cell = vec2(cells*outAsp, cells);
    vec2 q = (floor(uv*cell)+0.5)/cell;
    col = p<0.5 ? A(q) : B(q);
    col *= 1.0 - 0.25*k;
  } else if (mode==2){ // SNES-style rotate & zoom through black
    float k = p<0.5 ? p*2.0 : (1.0-p)*2.0;
    float ang = (p<0.5? 1.0:-1.0) * k*k*6.2831;
    float z = 1.0 + k*k*6.0;
    vec2 c = uv-0.5; c.x*=outAsp;
    float s=sin(ang), co=cos(ang);
    c = mat2(co,-s,s,co)*c / z;
    c.x/=outAsp; c+=0.5;
    vec3 a = (c.x<0.0||c.x>1.0||c.y<0.0||c.y>1.0)? vec3(0.0) : (p<0.5? A(c):B(c));
    col = a * (1.0 - smoothstep(0.55,1.0,k));
  } else if (mode==3){ // horizontal wipe with glowing seam
    float e = mix(-0.1, 1.1, p);
    float d = uv.x - e;
    col = d<0.0 ? B(uv) : A(uv);
    col += vec3(1.0,0.95,0.7) * exp(-abs(d)*80.0) * 1.5;
  } else if (mode==4){ // quick flash
    float w = 1.0 - abs(p*2.0-1.0);
    col = mix(A(uv), B(uv), step(0.5,p));
    col = mix(col, vec3(1.0), pow(w,2.0));
  } else if (mode==5){ // blocky noise dissolve
    vec2 cell = floor(uv*vec2(64.0*outAsp,64.0));
    float n = hash(cell);
    col = n < p ? B(uv) : A(uv);
  } else if (mode==6){ // through white
    float w = 1.0 - abs(p*2.0-1.0);
    col = mix(A(uv), B(uv), smoothstep(0.3,0.7,p));
    col = mix(col, vec3(1.0), smoothstep(0.0,1.0,w));
  } else if (mode==7){ // top-down scan wipe
    float e = mix(-0.05, 1.05, p);
    float d = (1.0-uv.y) - e;
    col = d<0.0 ? B(uv) : A(uv);
    col += vec3(0.6,0.9,1.0) * exp(-abs(d)*120.0) * 2.0;
  } else { // through black
    float w = 1.0 - abs(p*2.0-1.0);
    col = mix(A(uv), B(uv), step(0.5,p)) * (1.0 - smoothstep(0.0,1.0,w));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const BRIGHT_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv; uniform sampler2D tSrc; uniform float threshold; uniform vec2 texel;
void main(){
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + texel*vec2(-1.0,-1.0)).rgb;
  c += texture2D(tSrc, vUv + texel*vec2( 1.0,-1.0)).rgb;
  c += texture2D(tSrc, vUv + texel*vec2(-1.0, 1.0)).rgb;
  c += texture2D(tSrc, vUv + texel*vec2( 1.0, 1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold, threshold+0.25, l);
  gl_FragColor = vec4(c*k, 1.0);
}`;

const BLUR_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 dir;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;
  c += texture2D(tSrc, vUv + dir*1.3846153846).rgb * 0.3162162162;
  c += texture2D(tSrc, vUv - dir*1.3846153846).rgb * 0.3162162162;
  c += texture2D(tSrc, vUv + dir*3.2307692308).rgb * 0.0702702703;
  c += texture2D(tSrc, vUv - dir*3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tMix, tBloom1, tBloom2, tPrev;
uniform vec2 outRes; uniform float outAsp, frameAsp;
uniform float curvature, scan, mask, vignette, bloom, grain, chroma, saturation, contrast, dither, persistence, brightness, letterbox;
uniform vec3 tint, lift;
uniform vec2 srcRes;
uniform float time;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 toSRGB(vec3 c){
  c = max(c, 0.0);
  return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c));
}
float bayer4(vec2 p){
  int x = int(mod(p.x,4.0)), y = int(mod(p.y,4.0));
  int i = x + y*4;
  float m[16];
  m[0]=0.0; m[1]=8.0; m[2]=2.0; m[3]=10.0; m[4]=12.0; m[5]=4.0; m[6]=14.0; m[7]=6.0;
  m[8]=3.0; m[9]=11.0; m[10]=1.0; m[11]=9.0; m[12]=15.0; m[13]=7.0; m[14]=13.0; m[15]=5.0;
  for (int k=0;k<16;k++){ if (k==i) return m[k]/16.0; }
  return 0.0;
}

void main(){
  // Frame-local coordinates (-1..1 inside the visible picture area)
  vec2 r = (vUv-0.5)*2.0;
  r.x *= outAsp/frameAsp;
  // CRT barrel distortion
  vec2 rd = r * (1.0 + curvature*dot(r,r)*0.5);
  rd *= 1.0 - curvature*0.12;
  vec2 uv = vec2(rd.x*frameAsp/outAsp, rd.y)*0.5+0.5;
  float inside = step(abs(rd.x),1.0)*step(abs(rd.y),1.0);
  // soft rounded edge for curved screens
  vec2 e = smoothstep(vec2(1.0), vec2(1.0 - 0.02*curvature*8.0 - 0.0001), abs(rd));
  float edge = mix(1.0, e.x*e.y, step(0.001, curvature));

  vec3 col;
  if (chroma > 0.0){
    vec2 off = (uv-0.5)*chroma*0.006;
    col.r = texture2D(tMix, uv+off).r;
    col.g = texture2D(tMix, uv).g;
    col.b = texture2D(tMix, uv-off).b;
  } else col = texture2D(tMix, uv).rgb;

  vec3 bl = texture2D(tBloom1, uv).rgb*0.6 + texture2D(tBloom2, uv).rgb*0.8;
  col += bl * bloom;

  // phosphor persistence (frame feedback)
  vec3 prev = texture2D(tPrev, vUv).rgb;

  // colour grading in linear light
  col = col * tint * brightness + lift;
  float l = dot(col, vec3(0.2126,0.7152,0.0722));
  col = mix(vec3(l), col, saturation);
  col = (col-0.18)*contrast+0.18;

  // scanlines and shadow mask (applied in linear space)
  if (scan > 0.0){
    float y = uv.y*srcRes.y;
    float s = 0.5+0.5*cos(6.2831853*y);
    float lum = clamp(dot(col, vec3(0.33)),0.0,1.0);
    float w = mix(1.0, mix(0.35, 1.0, s), scan*(1.0-lum*0.5));
    col *= w * (1.0+scan*0.35);
  }
  if (mask > 0.0){
    float m = mod(gl_FragCoord.x, 3.0);
    vec3 mk = m<1.0 ? vec3(1.0,0.55,0.55) : (m<2.0 ? vec3(0.55,1.0,0.55) : vec3(0.55,0.55,1.0));
    col *= mix(vec3(1.0), mk*1.25, mask);
  }

  vec3 outc = toSRGB(col);
  if (dither > 0.0){
    vec2 sp = floor(uv*srcRes);
    float b = bayer4(sp) - 0.5;
    float levels = pow(2.0, dither) - 1.0;
    outc = floor(outc*levels + 0.5 + b) / levels;
  }
  outc = max(outc, prev*persistence);
  // vignette
  float v = 1.0 - vignette*dot(r*0.75, r*0.75);
  outc *= clamp(v, 0.0, 1.0);
  outc += (hash(vUv*outRes + fract(time*13.0)*100.0)-0.5)*grain;
  outc *= inside*edge;
  outc *= step(abs(r.y), 1.0 - letterbox*2.0);
  gl_FragColor = vec4(clamp(outc,0.0,1.0), 1.0);
}`;

const COPY_FRAG = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tSrc;
void main(){ gl_FragColor = texture2D(tSrc, vUv); }`;

function makeRT(w, h, type = THREE.HalfFloatType) {
  return new THREE.WebGLRenderTarget(w, h, {
    type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false,
  });
}

export class Compositor {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.autoClear = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.outAsp = 16 / 9;
    const geo = new THREE.PlaneGeometry(2, 2);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(geo, null);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    black.needsUpdate = true;
    this.black = black;

    this.mixMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: MIX_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tA: { value: black }, tB: { value: black }, aspA: { value: 4 / 3 }, aspB: { value: 4 / 3 },
        outAsp: { value: 16 / 9 }, frameAsp: { value: 16 / 9 }, p: { value: 0 }, mode: { value: 0 },
        expA: { value: 1 }, expB: { value: 1 }, acesA: { value: 0 }, acesB: { value: 0 },
        resA: { value: new THREE.Vector2() }, resB: { value: new THREE.Vector2() }, time: { value: 0 },
      },
    });
    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BRIGHT_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, threshold: { value: 0.8 }, texel: { value: new THREE.Vector2() } },
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BLUR_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, dir: { value: new THREE.Vector2() } },
    });
    this.copyMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: COPY_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null } },
    });
    this.finalMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FINAL_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tMix: { value: null }, tBloom1: { value: null }, tBloom2: { value: null }, tPrev: { value: black },
        outRes: { value: new THREE.Vector2() }, outAsp: { value: 16 / 9 }, frameAsp: { value: 4 / 3 },
        curvature: { value: 0 }, scan: { value: 0 }, mask: { value: 0 }, vignette: { value: 0 },
        bloom: { value: 0 }, grain: { value: 0 }, chroma: { value: 0 }, saturation: { value: 1 },
        contrast: { value: 1 }, dither: { value: 0 }, persistence: { value: 0 }, brightness: { value: 1 }, letterbox: { value: 0 },
        tint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() },
        srcRes: { value: new THREE.Vector2(320, 240) }, time: { value: 0 },
      },
    });
    // A finalMat variant is drawn into an RT to keep the previous frame for persistence.
    this.targets = {};
    this.resize(1280, 720, 1);
  }

  resize(w, h, dpr) {
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const W = Math.max(2, Math.floor(w * dpr)), H = Math.max(2, Math.floor(h * dpr));
    this.W = W; this.H = H;
    for (const k of ['mixRT', 'b1', 'b2', 'b3', 'b4', 'prevA', 'prevB']) this[k]?.dispose();
    if (this.targets) { for (const rt of Object.values(this.targets)) rt.dispose(); this.targets = {}; }
    this.mixRT = makeRT(W, H);
    const bw = Math.max(2, W >> 2), bh = Math.max(2, H >> 2);
    this.b1 = makeRT(bw, bh); this.b2 = makeRT(bw, bh);
    this.b3 = makeRT(Math.max(2, bw >> 2), Math.max(2, bh >> 2)); this.b4 = makeRT(Math.max(2, bw >> 2), Math.max(2, bh >> 2));
    this.prevA = makeRT(W, H, THREE.UnsignedByteType); this.prevB = makeRT(W, H, THREE.UnsignedByteType);
  }

  // Cached render targets for 3D scenes, keyed by slot+size.
  getTarget(slot, w, h, opts = {}) {
    const key = `${slot}:${w}x${h}:${opts.nearest ? 'n' : 'l'}`;
    let rt = this.targets[key];
    if (!rt) {
      rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        minFilter: opts.nearest ? THREE.NearestFilter : THREE.LinearFilter,
        magFilter: opts.nearest ? THREE.NearestFilter : THREE.LinearFilter,
        depthBuffer: true, samples: opts.samples || 0,
      });
      this.targets[key] = rt;
    }
    return rt;
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  // A, B: {tex, fx}; p: 0..1; mode: transition id
  draw(A, B, p, mode, t) {
    const fx = blendFx(A.fx, B ? B.fx : A.fx, B ? smoothP(p) : 0, mode);
    const mu = this.mixMat.uniforms;
    mu.tA.value = A.tex; mu.tB.value = B ? B.tex : this.black;
    mu.aspA.value = A.fx.aspect; mu.aspB.value = B ? B.fx.aspect : A.fx.aspect;
    mu.expA.value = A.fx.exposure; mu.expB.value = B ? B.fx.exposure : 1;
    mu.acesA.value = A.fx.aces; mu.acesB.value = B ? B.fx.aces : 0;
    mu.frameAsp.value = Math.max(fx.aspect, B ? 0 : 0);
    mu.p.value = B ? p : 0; mu.mode.value = B ? mode : 0;
    mu.time.value = t;
    this.pass(this.mixMat, this.mixRT);

    // bloom chain
    if (fx.bloom > 0.001) {
      this.brightMat.uniforms.tSrc.value = this.mixRT.texture;
      this.brightMat.uniforms.threshold.value = fx.bloomThreshold;
      this.brightMat.uniforms.texel.value.set(1 / this.W, 1 / this.H);
      this.pass(this.brightMat, this.b1);
      const r = fx.bloomRadius;
      this.blurMat.uniforms.tSrc.value = this.b1.texture; this.blurMat.uniforms.dir.value.set(r / this.b1.width, 0); this.pass(this.blurMat, this.b2);
      this.blurMat.uniforms.tSrc.value = this.b2.texture; this.blurMat.uniforms.dir.value.set(0, r / this.b1.height); this.pass(this.blurMat, this.b1);
      this.copyMat.uniforms.tSrc.value = this.b1.texture; this.pass(this.copyMat, this.b3);
      this.blurMat.uniforms.tSrc.value = this.b3.texture; this.blurMat.uniforms.dir.value.set(r * 1.5 / this.b3.width, 0); this.pass(this.blurMat, this.b4);
      this.blurMat.uniforms.tSrc.value = this.b4.texture; this.blurMat.uniforms.dir.value.set(0, r * 1.5 / this.b3.height); this.pass(this.blurMat, this.b3);
    }

    const u = this.finalMat.uniforms;
    u.tMix.value = this.mixRT.texture;
    u.tBloom1.value = fx.bloom > 0.001 ? this.b1.texture : this.black;
    u.tBloom2.value = fx.bloom > 0.001 ? this.b3.texture : this.black;
    u.outRes.value.set(this.W, this.H);
    u.frameAsp.value = fx.aspect;
    for (const k of ['curvature', 'scan', 'mask', 'vignette', 'bloom', 'grain', 'chroma', 'saturation', 'contrast', 'dither', 'persistence', 'brightness', 'letterbox']) u[k].value = fx[k];
    u.tint.value.set(...fx.tint); u.lift.value.set(...fx.lift);
    u.srcRes.value.set(fx.srcW, fx.srcH);
    u.time.value = t;

    if (fx.persistence > 0.001) {
      // render into ping-pong target, then copy to screen
      u.tPrev.value = this.prevA.texture;
      this.pass(this.finalMat, this.prevB);
      this.copyMat.uniforms.tSrc.value = this.prevB.texture;
      this.pass(this.copyMat, null);
      [this.prevA, this.prevB] = [this.prevB, this.prevA];
    } else {
      u.tPrev.value = this.black;
      this.pass(this.finalMat, null);
    }
  }
}

function smoothP(p) { return p * p * (3 - 2 * p); }

function blendFx(a, b, k, mode) {
  const o = {};
  // For hard-swap transitions, switch display parameters at the midpoint.
  const hard = mode === TRANSITIONS.mosaic || mode === TRANSITIONS.spin || mode === TRANSITIONS.flash || mode === TRANSITIONS.black;
  const kk = hard ? (k < 0.5 ? 0 : 1) : k;
  for (const key in FX_DEFAULT) {
    const va = a[key], vb = b[key];
    if (Array.isArray(va)) o[key] = va.map((x, i) => x + (vb[i] - x) * kk);
    else o[key] = va + (vb - va) * (key === 'aspect' ? k : kk);
  }
  return o;
}
