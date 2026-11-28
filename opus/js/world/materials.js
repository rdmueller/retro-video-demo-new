// Era-specific materials.
import * as THREE from 'three';

// ---------------- 1996: PS1-style ----------------
// Vertex snapping to a low-res grid, affine (non perspective-correct)
// texture mapping, per-vertex (Gouraud) lighting and per-vertex fog.
const PS1_VERT = /* glsl */`
uniform vec2 snapRes;
uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 ambient;
uniform float fogNear; uniform float fogFar;
uniform vec2 uvScale; uniform vec2 uvScroll; uniform float time;
uniform float rise;
varying vec3 vUvW; varying vec3 vLight; varying float vFog; varying vec3 vCol;
void main(){
  vec4 lp = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    lp = instanceMatrix * lp;
    n = mat3(instanceMatrix) * n;
  #endif
  vec4 wp = modelMatrix * lp;
  vec3 wn = normalize(mat3(modelMatrix) * n);
  vec4 vp = viewMatrix * wp;
  vec4 cp = projectionMatrix * vp;
  vec2 s = snapRes * 0.5;
  cp.xy = floor(cp.xy / cp.w * s + 0.5) / s * cp.w;
  gl_Position = cp;
  float ndl = max(dot(wn, sunDir), 0.0);
  vLight = ambient + sunColor * ndl;
  vec2 uvv = uv * uvScale + uvScroll * time;
  vUvW = vec3(uvv * cp.w, cp.w);
  vFog = smoothstep(fogNear, fogFar, length(vp.xyz));
  #ifdef USE_COLOR
    vCol = color;
  #else
    vCol = vec3(1.0);
  #endif
}`;
const PS1_FRAG = /* glsl */`
uniform sampler2D map; uniform float useMap; uniform vec3 tint; uniform vec3 fogColor; uniform float alphaTest;
varying vec3 vUvW; varying vec3 vLight; varying float vFog; varying vec3 vCol;
void main(){
  vec2 uv = vUvW.xy / vUvW.z;
  vec4 tx = useMap > 0.5 ? texture2D(map, uv) : vec4(1.0);
  if (tx.a < alphaTest) discard;
  vec3 c = tx.rgb * vCol * tint * vLight;
  c = mix(c, fogColor, vFog);
  gl_FragColor = vec4(c, 1.0);
}`;

export function ps1Material({ map = null, vertexColors = false, uvScale = [1, 1], uvScroll = [0, 0], tint = [1, 1, 1], alphaTest = 0.5, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: PS1_VERT, fragmentShader: PS1_FRAG, vertexColors, side,
    uniforms: {
      snapRes: { value: new THREE.Vector2(160, 120) },
      sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
      sunColor: { value: new THREE.Color(1.0, 0.95, 0.85) },
      ambient: { value: new THREE.Color(0.38, 0.42, 0.52) },
      fogNear: { value: 120 }, fogFar: { value: 420 },
      fogColor: { value: new THREE.Color(0.55, 0.65, 0.85) },
      uvScale: { value: new THREE.Vector2(...uvScale) }, uvScroll: { value: new THREE.Vector2(...uvScroll) },
      time: { value: 0 }, rise: { value: 1 },
      map: { value: map }, useMap: { value: map ? 1 : 0 }, tint: { value: new THREE.Color(...tint) }, alphaTest: { value: alphaTest },
    },
  });
}

// ---------------- 1993: rising flat-shaded terrain ----------------
// Patches a Lambert material so geometry can grow out of a flat plane.
export function risePatch(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRise = uniforms.uRise;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uRise;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y *= uRise;');
  };
  return material;
}

// ---------------- today: wind-swept grass ----------------
const GRASS_VERT = /* glsl */`
uniform float time; uniform vec3 camPos;
varying float vH; varying vec3 vWorld; varying float vVar; varying float vDist;
void main(){
  vec3 p = position;
  vec4 wp = instanceMatrix * vec4(p, 1.0);
  wp = modelMatrix * wp;
  vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float h = clamp(position.y / 1.0, 0.0, 1.0);
  float gust = sin(base.x * 0.05 + time * 1.3) * 0.5 + sin(base.z * 0.08 - time * 2.1) * 0.35 + sin((base.x + base.z) * 0.6 + time * 4.0) * 0.12;
  vec2 bend = vec2(0.7, 0.35) * (0.35 + gust) * h * h * 0.9;
  wp.xz += bend;
  wp.y -= dot(bend, bend) * 0.3;
  vH = h; vWorld = wp.xyz;
  vVar = fract(sin(dot(base.xz, vec2(12.9898, 78.233))) * 43758.5453);
  vec4 vp = viewMatrix * wp;
  vDist = length(vp.xyz);
  gl_Position = projectionMatrix * vp;
}`;
const GRASS_FRAG = /* glsl */`
uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 skyColor; uniform vec3 fogColor; uniform float fogDensity; uniform vec3 camPos;
varying float vH; varying vec3 vWorld; varying float vVar; varying float vDist;
void main(){
  vec3 root = vec3(0.05, 0.11, 0.03);
  vec3 tipA = vec3(0.17, 0.38, 0.07), tipB = vec3(0.40, 0.46, 0.11);
  vec3 tip = mix(tipA, tipB, vVar);
  vec3 c = mix(root, tip, smoothstep(0.0, 1.0, vH));
  vec3 V = normalize(camPos - vWorld);
  float back = pow(max(dot(-V, sunDir), 0.0), 4.0);
  vec3 light = skyColor * 0.55 + sunColor * (0.55 + 1.6 * back * vH) * (0.4 + 0.6 * vH);
  c *= light;
  float f = 1.0 - exp(-fogDensity * fogDensity * vDist * vDist);
  c = mix(c, fogColor, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;
export function grassMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE.DoubleSide,
    uniforms: {
      time: { value: 0 }, camPos: { value: new THREE.Vector3() },
      sunDir: { value: new THREE.Vector3(-0.9, 0.12, -0.3).normalize() },
      sunColor: { value: new THREE.Color(2.2, 1.5, 0.9) },
      skyColor: { value: new THREE.Color(0.45, 0.55, 0.75) },
      fogColor: { value: new THREE.Color(0.8, 0.7, 0.6) }, fogDensity: { value: 0.0012 },
    },
  });
}

export function grassBladeGeometry() {
  // tapered blade: 3 segments, 7 vertices
  const w = 0.07, h = 1.0;
  const pos = [
    -w, 0, 0, w, 0, 0,
    -w * 0.8, h * 0.35, 0, w * 0.8, h * 0.35, 0,
    -w * 0.5, h * 0.7, 0, w * 0.5, h * 0.7, 0,
    0, h, 0,
  ];
  const idx = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------- wind sway for modern trees ----------------
export function swayPatch(material, uniforms) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.(shader, r);
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        float hh = max(position.y - 2.5, 0.0);
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
        #else
          vec2 ip = vec2(0.0);
        #endif
        float ph = ip.x * 0.11 + ip.y * 0.07;
        transformed.x += sin(uTime * 1.4 + ph) * 0.035 * hh;
        transformed.z += cos(uTime * 1.1 + ph) * 0.025 * hh;
      }`);
  };
  return material;
}
