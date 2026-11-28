// Act 4 — the third dimension. The hero steps out of the dungeon into one
// landscape that is rendered by four generations of technology. Each jump
// is triggered by the hero and spreads as a wave through the world itself.
// The act ends with a time-lapse sunset and the dot's return among the stars.
import * as THREE from 'three';
import { T, LOOKS, mixLook } from '../../film.js';
import { rng, clamp, lerp, seg, smooth, easeOut, keys, spline } from '../../lib/util.js';
import { Land, SIZE, N, CLIFF, TOWER, DOOR, LEDGE, trailAt, TRAIL_LENGTH, heightAt } from './terrain.js';
import * as G from './glsl.js';
import * as P from './props.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WAVES = [{ t: T.w01, a: 'w96', b: 'w01' }, { t: T.w07, a: 'w01', b: 'w07' }, { t: T.w20, a: 'w07', b: 'w20' }];
const WAVE_LEN = 2.6;
const SUN_AZ = [-0.995, -0.10];
const F_END = (() => { const l = Math.hypot(-0.94, -0.34); return [-0.94 / l, -0.34 / l]; })();
const SUN96 = V3(0.5, 0.75, 0.43).normalize(), SUN01 = V3(-0.25, 0.86, 0.44).normalize();

// ---------------------------------------------------------------- choreography
const LD = (() => { const a = trailAt(TRAIL_LENGTH - 1), b = trailAt(TRAIL_LENGTH); const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; })();
const LEAP0 = 131.0, GLIDE0 = 132.0, TOUCH = 158.5, WALK0 = 160.2, WALK1 = 164.5;
const G0 = [LEDGE.x + LD[0] * 9, LEDGE.h + 0.3, LEDGE.z + LD[1] * 9];
const GLIDE = [
  { t: 132.0, v: G0 }, { t: 135, v: [1222, 217, 438] }, { t: 139, v: [1118, 208, 388] }, { t: 143, v: [1008, 199, 334] }, { t: 146, v: [925, 193, 296] },
  { t: 150, v: [815, 185, 250] }, { t: 154, v: [705, 174, 205] }, { t: 157, v: [628, 161, 170] }, { t: TOUCH, v: [597, heightAt(597, 154), 154] },
];
const P1 = [574, heightAt(574, 146), 146], P2 = [503.5, heightAt(503.5, 141), 141];
const trailS = (t) => { const u = seg(t, T.w96, LEAP0); return TRAIL_LENGTH * (u < 0.08 ? (u / 0.08) ** 2 * 0.04 : 0.04 + ((u - 0.08) / 0.92) * 0.96); };

export function heroPos(t, out = []) {
  if (t < LEAP0) { const p = trailAt(trailS(t)); out[0] = p[0]; out[1] = heightAt(p[0], p[1]); out[2] = p[1]; }
  else if (t < GLIDE0) { const k = t - LEAP0; out[0] = LEDGE.x + LD[0] * 9 * k; out[1] = LEDGE.h + 5.2 * k - 4.9 * k * k; out[2] = LEDGE.z + LD[1] * 9 * k; }
  else if (t < TOUCH) spline(GLIDE, t, out);
  else if (t < WALK0) { const k = easeOut(seg(t, TOUCH, WALK0)); const g = GLIDE[GLIDE.length - 1].v; out[0] = lerp(g[0], P1[0], k); out[2] = lerp(g[2], P1[2], k); out[1] = heightAt(out[0], out[2]); }
  else { const k = smooth(seg(t, WALK0, WALK1)); out[0] = lerp(P1[0], P2[0], k); out[2] = lerp(P1[2], P2[2], k); out[1] = heightAt(out[0], out[2]); }
  return out;
}

const COIN_SPANS = [[109.5, 111.5], [113, 115], [116.5, 118.5], [122.5, 124.5], [126, 128], [129, 130.5]];
const CODA_BALL = [[188.5, 0], [190, 0.2], [192, -0.2], [194, 0.2], [195.5, 0]];
let PLAN = null;
export function worldPlan() {
  if (PLAN) return PLAN;
  const ev = [], coins = [];
  for (const [a, b] of COIN_SPANS) for (let t = a; t <= b + 1e-6; t += 0.25) { const p = heroPos(t); coins.push({ t, p: [p[0], p[1] + 1.0, p[2]] }); ev.push({ t, type: 'coin' }); }
  for (const w of WAVES) ev.push({ t: w.t, type: 'chip' });
  for (let t = 108; t < LEAP0; t += 0.5) ev.push({ t, type: 'foot' });
  ev.push({ t: LEAP0, type: 'leap' }, { t: GLIDE0, type: 'glider' }, { t: TOUCH, type: 'touch' }, { t: 190, type: 'codaBeep' }, { t: 192, type: 'codaBeep' }, { t: 194, type: 'codaBeep' });
  ev.sort((a, b) => a.t - b.t);
  PLAN = { coins, events: ev };
  return PLAN;
}

// camera: [t, back, up, side, look-ahead, look height]
const CAM = [
  [106.0, -0.25, 1.62, 0, 30, 1.6], [107.4, -0.25, 1.62, 0, 30, 1.6], [109.6, 6.2, 2.7, 0.6, 14, 1.5], [114, 5.8, 2.3, 2.6, 14, 1.4],
  [118.5, 7.0, 3.2, -2.4, 16, 1.4], [121.5, 9.5, 5.0, -3.5, 40, 2.0], [126, 7.5, 2.8, 3.2, 22, 1.5], [130.3, 5.2, 2.3, 1.0, 16, 1.4],
  [131.8, 6.5, 4.2, 2.0, 14, 0.5], [134.5, 11, 3.6, -4.0, 60, 2], [139.5, 14, 5.2, 5.0, 90, 0], [144, 10, 2.6, -2.5, 120, 2],
  [147.5, 12, 4.0, 0.5, 160, 4], [151.5, 4, 1.0, -17, 5, 1.2], [155, 13, 6.5, -3.5, 120, -4], [158.5, 9.5, 3.2, 4.5, 40, 1],
  [161, 7.6, 2.6, 3.6, 80, 0], [165, 6.4, 3.0, 2.8, 320, -30], [172, 5.6, 3.3, 2.4, 320, -36], [180, 5.2, 3.4, 2.2, 320, -34],
  [186, 5.0, 3.4, 2.0, 320, -30], [190.5, 4.6, 3.0, 1.2, 400, 520], [200, 4.6, 3.0, 1.2, 400, 560],
].map((k) => ({ t: k[0], v: k.slice(1) }));
const FOV = [[106, 62], [121, 62], [133, 58], [147, 54], [165, 46], [186, 44], [191, 52]];
const SUN_EL = [[132, 24], [146, 15.5], [158, 10.5], [166, 7.5], [174, 2], [178, -2.5], [184, -10], [190, -19], [200, -24]];
const WIND = [[0, 0], [166, 166], [172, 232], [180, 430], [186, 570], [200, 650]];
const EXPO = [[146, 0.9], [166, 0.92], [172, 1.1], [176, 1.6], [180, 2.7], [184, 4.6], [190, 7], [200, 7]];

const GEN = {
  w96: { w: 320, h: 240, asp: 4 / 3, nearest: true, fps: 20, grade: [1, 1.1, 0, 5], tint: [1, 1, 1], far: 175 },
  w01: { w: 640, h: 480, asp: 4 / 3, grade: [1, 1.06, 0, 0], tint: [1, 1, 1], far: 1750 },
  w07: { w: 1280, h: 720, asp: 16 / 9, grade: [1.05, 0.62, 1, 0], tint: [1.12, 0.98, 0.80], far: 14000 },
  w20: { w: 1600, h: 900, asp: 16 / 9, grade: [1, 1.2, 1, 0], tint: [1, 1, 1], far: 14000, samples: 4 },
};

export class WorldStage {
  constructor(post) {
    this.post = post; this.r = post.renderer;
    this.rts = {};
    post.onResize = () => { for (const k of ['w07', 'w20', 'out']) { this.rts[k]?.dispose(); delete this.rts[k]; } };
    this.cam = new THREE.PerspectiveCamera(60, 4 / 3, 0.3, 14000);
    this.tmp = { a: [], b: [], c: [] };
  }

  async build(progress, yieldFn) {
    const land = this.land = new Land();
    await land.bake((f) => progress(f * 0.45), yieldFn);
    const r = this.r;
    // ---- data textures
    let tH;
    if (r.extensions.get('OES_texture_float_linear')) tH = new THREE.DataTexture(land.h, N, N, THREE.RedFormat, THREE.FloatType);
    else { const hf = new Uint16Array(N * N); for (let i = 0; i < hf.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(land.h[i]); tH = new THREE.DataTexture(hf, N, N, THREE.RedFormat, THREE.HalfFloatType); }
    tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
    const tAux = new THREE.DataTexture(land.aux, N, N, THREE.RGBAFormat);
    tAux.minFilter = tAux.magFilter = THREE.LinearFilter; tAux.needsUpdate = true;
    const U = this.U = G.sharedUniforms(tH, tAux, P.noiseTexture());
    U.uCenter.value.set(CLIFF.x, CLIFF.z);
    this.plan = worldPlan();
    progress(0.5); await yieldFn?.();
    this.buildModern(); progress(0.72); await yieldFn?.();
    this.build01(); progress(0.86); await yieldFn?.();
    this.build96(); progress(0.95); await yieldFn?.();
    this.lens = G.lensMaterial();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens); this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    progress(1);
  }

  // ------------------------------------------------------------ today (and 2007)
  buildModern() {
    const U = this.U, land = this.land, s = this.sM = new THREE.Scene();
    const add = (o) => { o.frustumCulled = false; s.add(o); return o; };
    const terrainGeo = P.terrainModern(land, CLIFF.x, CLIFF.z);
    // depth pre-pass: the expensive terrain shader then runs only for visible pixels
    const pre = add(new THREE.Mesh(terrainGeo, new THREE.ShaderMaterial({
      vertexShader: 'void main(){ gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
      colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    })));
    pre.renderOrder = -10;
    add(new THREE.Mesh(terrainGeo, G.terrainMaterial(U)));
    const wg = new THREE.PlaneGeometry(SIZE, SIZE, 48, 48); wg.rotateX(-Math.PI / 2);
    add(new THREE.Mesh(wg, G.waterMaterial(U)));
    add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), G.skyMaterial(U)));
    // forests: camera-facing impostors, lit like volumes
    const trees = this.trees = land.trees();
    const tg = new THREE.InstancedBufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    tg.setIndex([0, 1, 2, 0, 2, 3]);
    const ip = new Float32Array(trees.length * 3), isv = new Float32Array(trees.length * 2);
    trees.forEach((t, i) => { ip[i * 3] = t.x; ip[i * 3 + 1] = t.y - 0.4; ip[i * 3 + 2] = t.z; isv[i * 2] = t.s; isv[i * 2 + 1] = t.v; });
    tg.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 3)); tg.setAttribute('iSV', new THREE.InstancedBufferAttribute(isv, 2));
    this.treeGeo = tg;
    this.atlas = P.treeAtlas(256);
    add(new THREE.Mesh(tg, G.treeMaterial(U, P.canvasTex(this.atlas))));
    // grass on the cliff top
    const R = rng(21), blades = [];
    for (let i = 0; i < 420000 && blades.length < 170000 * 5; i++) {
      const a = R() * Math.PI * 2, rr = Math.pow(R(), 0.7) * 92;
      const x = lerp(P2[0], 560, R() * R() * 1.6) + Math.cos(a) * rr * 0.7, z = lerp(P2[2], 148, R()) + Math.sin(a) * rr * 0.55;
      const h = heightAt(x, z);
      if (h < 146.5) continue;
      blades.push(x, h, z, R(), R());
    }
    const gm = this.grass = new THREE.InstancedMesh(P.bladeGeometry(), G.grassMaterial(U), blades.length / 5);
    const d = new THREE.Object3D();
    for (let i = 0; i < blades.length / 5; i++) {
      d.position.set(blades[i * 5], blades[i * 5 + 1] - 0.03, blades[i * 5 + 2]);
      d.rotation.set((blades[i * 5 + 3] - 0.5) * 0.4, blades[i * 5 + 4] * Math.PI, (blades[i * 5 + 4] - 0.5) * 0.4);
      d.scale.set(0.55 + blades[i * 5 + 3] * 0.6, 0.3 + blades[i * 5 + 3] * 0.5, 1);
      d.updateMatrix(); gm.setMatrixAt(i, d.matrix);
    }
    add(gm);
    // the far tower and its beam: a place to go next
    const tower = add(new THREE.Mesh(P.towerGeometry(20), G.litMaterial(U)));
    tower.position.set(TOWER.x, land.at(TOWER.x, TOWER.z) - 1, TOWER.z);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uGain: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
      fragmentShader: 'uniform float uGain; varying vec2 vUv; void main(){ float a = pow(1.0 - abs(vUv.x - 0.5)*2.0, 2.5)*pow(1.0 - vUv.y, 1.5); gl_FragColor = vec4(vec3(0.5, 0.9, 1.0)*a*uGain, 0.0); }',
    });
    this.beamMat = beamMat;
    for (const ry of [0, Math.PI / 2]) { const b = add(new THREE.Mesh(new THREE.PlaneGeometry(16, 900), beamMat)); b.position.set(TOWER.x, tower.position.y + 125 + 450, TOWER.z); b.rotation.y = ry; }
    this.door = add(new THREE.Mesh(P.doorGeometry(), G.litMaterial(U)));
    // the hero
    const body = G.litMaterial(U), head = G.litMaterial(U, { emissive: 0.12 }), cape = G.litMaterial(U, { flutter: 1, side: THREE.DoubleSide }), wing = G.litMaterial(U, { side: THREE.DoubleSide });
    this.heroM = P.buildHero('smooth', { body, head, cape, wing });
    s.add(this.heroM.root);
    // glow sprites: chip, tower light, fireflies, and the constellation of the coda
    const mkGlow = (count, size, gain) => {
      const g = new THREE.PlaneGeometry(1, 1);
      g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
      g.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3));
      const m = new THREE.InstancedMesh(g, G.glowMaterial(size, gain), count); m.frustumCulled = false;
      for (let i = 0; i < count; i++) m.setMatrixAt(i, new THREE.Matrix4());
      return m;
    };
    this.mkGlow = mkGlow;
    this.chipM = this.makeChip(s, body, mkGlow);
    this.towerLight = add(mkGlow(1, 60, 1)); d.position.set(TOWER.x, tower.position.y + 104, TOWER.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); this.towerLight.setMatrixAt(0, d.matrix);
    this.towerLight.geometry.attributes.aColor.array.set([0.5, 0.9, 1.0]);
    this.flies = add(mkGlow(70, 0.5, 1.2));
    const fr = rng(5); this.flyBase = [];
    for (let i = 0; i < 70; i++) { const x = P2[0] + (fr() - 0.3) * 60, z = P2[2] + (fr() - 0.5) * 50; this.flyBase.push([x, heightAt(x, z) + 0.4 + fr() * 2.2, z, fr() * 6.28]); }
    { const a = this.flies.geometry.attributes.aColor.array; for (let i = 0; i < a.length; i++) a[i] = [1.0, 0.85, 0.35][i % 3]; }
    this.coda = add(mkGlow(40, 1, 1));
  }

  makeChip(scene, mat, mkGlow, retro = false) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(P.paint(new THREE.BoxGeometry(1.1, 1.1, 0.16), retro ? [0.3, 0.9, 1.0] : [0.02, 0.05, 0.1]), mat); core.frustumCulled = false;
    const mid = new THREE.Mesh(P.paint(new THREE.BoxGeometry(0.6, 0.6, 0.22), [0.5, 1.0, 1.0]), mat); mid.frustumCulled = false;
    g.add(core, mid);
    if (mkGlow) { const gl = mkGlow(1, 5, 0.9); gl.geometry.attributes.aColor.array.set([0.3, 0.9, 1.0]); g.add(gl); }
    scene.add(g);
    return g;
  }

  retroCommon(scene, snap) {
    // objects shared by the two retro generations: door, collectible dots, hero
    const mats = [];
    const m = (o) => { const mm = G.retroMaterial({ snap, affine: snap ? 1 : 0, ...o }); mats.push(mm); return mm; };
    const door = new THREE.Mesh(P.doorGeometry(), m({ dyn: 1 })); door.frustumCulled = false; scene.add(door);
    const dotG = P.paint(new THREE.OctahedronGeometry(0.34, 0), [1, 1, 1]);
    const dots = new THREE.InstancedMesh(dotG, m({}), this.plan.coins.length); dots.frustumCulled = false; scene.add(dots);
    const hero = P.buildHero(snap ? 'box' : 'low', { body: m({ dyn: 1 }), cape: m({ dyn: 1, side: THREE.DoubleSide }), wing: m({ dyn: 1, side: THREE.DoubleSide }) });
    scene.add(hero.root);
    return { mats, m, door, dots, hero };
  }

  // ------------------------------------------------------------ 2001
  build01() {
    const land = this.land, s = this.s01 = new THREE.Scene();
    const c = this.r01 = this.retroCommon(s, 0);
    const detail = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const im = g.createImageData(128, 128); const R = rng(3); for (let i = 0; i < 128 * 128; i++) { const v = 150 + R() * 105; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return P.canvasTex(cv, { repeat: true }); })();
    const ter = new THREE.Mesh(P.terrain01(land, 950, 380, 1700, 170, [SUN01.x, SUN01.y, SUN01.z]), c.m({ map: detail })); ter.frustumCulled = false; s.add(ter);
    const wg = new THREE.PlaneGeometry(4200, 4200, 8, 8); wg.rotateX(-Math.PI / 2); wg.translate(600, 0, 300);
    const wm = c.m({ map: detail, scroll: [0.02, 0.012] }); const wuv = wg.attributes.uv; for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) * 300, wuv.getY(i) * 300);
    const water = new THREE.Mesh(P.paint(wg, P.LIN(0.25, 0.5, 0.78)), wm); water.frustumCulled = false; s.add(water);
    // crossed-quad trees
    const q1 = new THREE.PlaneGeometry(7.5, 15); q1.translate(0, 7.5, 0); const q2 = q1.clone(); q2.rotateY(Math.PI / 2);
    for (const q of [q1, q2]) { const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5); }
    const tq = P.paint(P.merge([q1, q2]), [0.95, 1, 0.9]);
    const near = this.trees.filter((t) => Math.hypot(t.x - 1150, t.z - 430) < 1250).slice(0, 7000);
    const tm = c.m({ map: P.canvasTex(P.shrink(this.atlas, 256, 128)), alphaTest: 0.5, side: THREE.DoubleSide });
    const tr = new THREE.InstancedMesh(tq, tm, near.length); tr.frustumCulled = false;
    const d = new THREE.Object3D();
    near.forEach((t, i) => { d.position.set(t.x, t.y - 0.3, t.z); d.rotation.y = t.v * 6.28; d.scale.setScalar(t.s * 1.1); d.updateMatrix(); tr.setMatrixAt(i, d.matrix); });
    s.add(tr);
    this.near01 = near;
    const tower = new THREE.Mesh(P.towerGeometry(8), c.m({ dyn: 1 })); tower.position.set(TOWER.x, land.at(TOWER.x, TOWER.z) - 1, TOWER.z); tower.frustumCulled = false; s.add(tower);
    // gradient sky dome and a sun glow
    const sg = new THREE.SphereGeometry(1600, 24, 12);
    const col = new Float32Array(sg.attributes.position.count * 3);
    for (let i = 0; i < sg.attributes.position.count; i++) { const k = clamp(sg.attributes.position.getY(i) / 1600, 0, 1), q = Math.pow(k, 0.55); col.set([lerp(0.36, 0.03, q), lerp(0.52, 0.12, q), lerp(0.86, 0.5, q)], i * 3); }
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.sky01 = new THREE.Mesh(sg, G.retroMaterial({ side: THREE.BackSide })); this.sky01.material.uniforms.uFogFar.value = 1e9; this.sky01.material.uniforms.uFogNear.value = 1e8; this.sky01.frustumCulled = false; s.add(this.sky01);
    this.sun01 = this.mkGlow(2, 1, 1); this.sun01.geometry.attributes.aColor.array.set([1, 0.95, 0.8, 0.5, 0.45, 0.35]); this.sun01.geometry.attributes.aSize.array.set([260, 900]); s.add(this.sun01);
    this.chip01 = this.makeChip(s, c.m({}), this.mkGlow, true);
    for (const mm of c.mats) { mm.uniforms.uFogNear.value = 260; mm.uniforms.uFogFar.value = 1600; mm.uniforms.uFogColor.value.setRGB(0.36, 0.52, 0.86); mm.uniforms.uSun.value.copy(SUN01); mm.uniforms.uAmbient.value.setRGB(0.42, 0.46, 0.56); }
  }

  // ------------------------------------------------------------ 1996
  build96() {
    const land = this.land, s = this.s96 = new THREE.Scene();
    s.background = new THREE.Color(0.38, 0.52, 0.80);
    const c = this.r96 = this.retroCommon(s, 1);
    const atlas = P.canvasTex(P.tileAtlas96(), { nearest: true });
    const ter = new THREE.Mesh(P.terrain96(land, 1362, 518, 320, 8, [SUN96.x, SUN96.y, SUN96.z]), c.m({ map: atlas })); ter.frustumCulled = false; s.add(ter);
    const q1 = new THREE.PlaneGeometry(7.5, 15); q1.translate(0, 7.5, 0); const q2 = q1.clone(); q2.rotateY(Math.PI / 2);
    for (const q of [q1, q2]) { const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5); }
    const tq = P.paint(P.merge([q1, q2]), [1, 1, 1]);
    const near = this.near01.filter((t) => Math.hypot(t.x - 1362, t.z - 518) < 300);
    const tm = c.m({ map: P.canvasTex(P.shrink(this.atlas, 64, 32), { nearest: true }), alphaTest: 0.5, side: THREE.DoubleSide });
    const tr = new THREE.InstancedMesh(tq, tm, near.length); tr.frustumCulled = false;
    const d = new THREE.Object3D();
    near.forEach((t, i) => { d.position.set(t.x, t.y - 0.3, t.z); d.rotation.y = t.v * 6.28; d.scale.setScalar(t.s * 1.1); d.updateMatrix(); tr.setMatrixAt(i, d.matrix); });
    s.add(tr);
    this.chip96 = this.makeChip(s, c.m({}), null, true);
    for (const mm of c.mats) { mm.uniforms.uFogNear.value = 28; mm.uniforms.uFogFar.value = 150; mm.uniforms.uFogColor.value.setRGB(0.38, 0.52, 0.80); mm.uniforms.uSun.value.copy(SUN96); }
  }

  // ------------------------------------------------------------ state at film time t
  heroState(t) {
    const p = heroPos(t, []), a = heroPos(t - 0.06, this.tmp.a), b = heroPos(t + 0.06, this.tmp.b);
    let fx = b[0] - a[0], fz = b[2] - a[2];
    const sp = Math.hypot(fx, fz) / 0.12;
    const still = smooth(seg(t, 161.5, WALK1));
    if (sp < 0.05) { fx = F_END[0]; fz = F_END[1]; } else { fx /= sp * 0.12; fz /= sp * 0.12; }
    fx = lerp(fx, F_END[0], still); fz = lerp(fz, F_END[1], still);
    const l = Math.hypot(fx, fz); fx /= l; fz /= l;
    const glide = smooth(seg(t, LEAP0 + 0.7, GLIDE0 + 0.5)) * (1 - smooth(seg(t, TOUCH - 0.3, TOUCH + 0.5)));
    const run = t < LEAP0 ? smooth(seg(t, T.w96 + 0.2, 108)) : t < WALK0 ? 1 - 0.55 * seg(t, TOUCH, WALK0) : 0.42 * (1 - smooth(seg(t, WALK1 - 0.6, WALK1)));
    const dist = t < LEAP0 ? trailS(t) : (t - TOUCH) * 3.2;
    const c = heroPos(t - 0.4, this.tmp.c), e = heroPos(t + 0.4, []);
    const yaw0 = Math.atan2(p[0] - c[0], p[2] - c[2]), yaw1 = Math.atan2(e[0] - p[0], e[2] - p[2]);
    let dy = yaw1 - yaw0; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    return { p, fx, fz, glide, run, phase: dist * 2.7, roll: clamp(-dy * 2.2, -0.6, 0.6) * glide, pitch: Math.atan2(b[1] - a[1], Math.max(0.2, sp * 0.12)) * glide };
  }

  camState(t, h) {
    const k = spline(CAM, t, []);
    // the camera frame follows a smoothed heading, so the picture never jerks
    const a = heroPos(t - 0.7, this.tmp.a), b = heroPos(t + 0.7, this.tmp.b);
    let fx = b[0] - a[0], fz = b[2] - a[2];
    const l0 = Math.hypot(fx, fz);
    const still = smooth(seg(t, 160.5, WALK1 + 0.5));
    if (l0 < 0.3) { fx = F_END[0]; fz = F_END[1]; } else { fx /= l0; fz /= l0; }
    fx = lerp(fx, F_END[0], still); fz = lerp(fz, F_END[1], still);
    const l = Math.hypot(fx, fz); fx /= l; fz /= l;
    const rx = -fz, rz = fx;
    const pos = V3(h.p[0] - fx * k[0] + rx * k[2], h.p[1] + k[1], h.p[2] - fz * k[0] + rz * k[2]);
    const ground = this.land.at(pos.x, pos.z) + 0.7;
    if (pos.y < ground) pos.y = ground;
    const look = V3(h.p[0] + fx * k[3], h.p[1] + k[4], h.p[2] + fz * k[3]);
    return { pos, look, back: k[0], fov: keys(FOV, t) };
  }

  placeHero(rig, h, t, visible) {
    rig.root.visible = visible;
    rig.root.position.set(h.p[0], h.p[1], h.p[2]);
    rig.root.rotation.set(0, Math.atan2(h.fx, h.fz), 0);
    rig.root.rotateX(-h.pitch * 0.6); rig.root.rotateZ(h.roll);
    rig.pose(h.phase, h.run, h.glide, t);
  }

  rt(id) {
    if (this.rts[id]) return this.rts[id];
    const g = GEN[id];
    let w = g.w, hh = g.h;
    if (id === 'w07' || id === 'w20') { w = Math.min(this.post.W, g.w); hh = Math.round(w * 9 / 16); }
    const f = g.nearest ? THREE.NearestFilter : THREE.LinearFilter;
    this.rts[id] = new THREE.WebGLRenderTarget(w, hh, { type: THREE.HalfFloatType, minFilter: f, magFilter: f, depthBuffer: true, samples: g.samples || 0 });
    return this.rts[id];
  }

  renderGen(id, t) {
    const g = GEN[id], rt = this.rt(id), r = this.r, cam = this.cam, U = this.U;
    const tq = g.fps ? Math.floor(t * g.fps) / g.fps : t;        // 1996 runs at 20 frames per second
    const h = this.heroState(tq), cs = this.camState(tq, h);
    cam.fov = cs.fov; cam.aspect = g.asp; cam.near = 0.3; cam.far = g.far;
    cam.position.copy(cs.pos); cam.lookAt(cs.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const heroVisible = cs.back > 0.9;
    const d = this.dummy || (this.dummy = new THREE.Object3D());
    const chip = (obj, tc) => { const on = t < tc && t > tc - 7; obj.visible = on; if (on) { const p = heroPos(tc, []); obj.position.set(p[0], p[1] + 1.1, p[2]); obj.rotation.y = t * 2.5; obj.rotation.x = Math.sin(t * 1.7) * 0.3; } };
    let scene;
    if (id === 'w96' || id === 'w01') {
      const c = id === 'w96' ? this.r96 : this.r01;
      scene = id === 'w96' ? this.s96 : this.s01;
      this.placeHero(c.hero, h, tq, heroVisible);
      c.door.position.set(DOOR.x + 1.2, DOOR.h - 0.2, DOOR.z + 0.3); c.door.rotation.y = Math.atan2(-0.972, -0.236);
      this.plan.coins.forEach((co, i) => { const on = tq < co.t; d.position.set(co.p[0], co.p[1] + Math.sin(tq * 3 + i) * 0.12, co.p[2]); d.rotation.set(0, tq * 3 + i, 0); d.scale.setScalar(on ? 1 : 0.0001); d.updateMatrix(); c.dots.setMatrixAt(i, d.matrix); });
      c.dots.instanceMatrix.needsUpdate = true;
      for (const m of c.mats) m.uniforms.uTime.value = tq;
      if (id === 'w96') chip(this.chip96, T.w01);
      else {
        chip(this.chip01, T.w07);
        this.sky01.position.copy(cam.position);
        d.position.copy(cam.position).addScaledVector(SUN01, 1500); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix();
        this.sun01.setMatrixAt(0, d.matrix); this.sun01.setMatrixAt(1, d.matrix); this.sun01.instanceMatrix.needsUpdate = true;
      }
    } else {
      scene = this.sM;
      const hi = id === 'w20';
      const el = keys(SUN_EL, t) * Math.PI / 180;
      U.uSun.value.set(SUN_AZ[0] * Math.cos(el), Math.sin(el), SUN_AZ[1] * Math.cos(el)).normalize();
      U.uTime.value = t; U.uWind.value = keys(WIND, t);
      U.uDetail.value = hi ? 1.0 : 0.5; U.uShadowK.value = hi ? 9 : 24; U.uCloudShadow.value = hi ? 0.62 : 0; U.uCloudCov.value = hi ? 0.53 : 0.57;
      U.uReflect.value = hi ? 1 : 0; U.uFogA.value = hi ? 0.00030 : 0.00062; U.uFogB.value = hi ? 0.0040 : 0.0032; U.uSunInt.value = hi ? 3.2 : 3.8;
      this.grass.visible = hi;
      // is the hero's place in the shadow of the mountains? (same march as the terrain shader, on the CPU)
      let ls = 1;
      if (U.uSun.value.y > -0.06) { const sx = U.uSun.value.x, sy = U.uSun.value.y, sz = U.uSun.value.z; let tt = 8; for (let i = 0; i < 26; i++) { const qy = h.p[1] + 2 + sy * tt; ls = Math.min(ls, 9 * (qy - this.land.at(h.p[0] + sx * tt, h.p[2] + sz * tt) + 1.2) / tt); if (ls < 0.01 || qy > 1750) break; tt *= 1.25; } } else ls = 0;
      U.uLocalSun.value = clamp(ls, 0, 1);
      this.treeGeo.instanceCount = hi ? this.trees.length : Math.floor(this.trees.length * 0.4);
      this.placeHero(this.heroM, h, t, heroVisible);
      this.door.position.set(DOOR.x + 1.2, DOOR.h - 0.2, DOOR.z + 0.3); this.door.rotation.y = Math.atan2(-0.972, -0.236);
      chip(this.chipM, T.w20);
      const dusk = smooth(seg(t, 170, 180));
      this.beamMat.uniforms.uGain.value = 0.25 + 1.6 * dusk;
      this.towerLight.material.uniforms.uGain.value = 0.6 + 3 * dusk;
      // fireflies rise at dusk
      const fl = smooth(seg(t, 173, 180));
      this.flies.visible = hi && fl > 0;
      if (this.flies.visible) {
        this.flyBase.forEach((b, i) => { d.position.set(b[0] + Math.sin(t * 0.5 + b[3]) * 1.5, b[1] + Math.sin(t * 0.8 + b[3] * 2) * 0.5, b[2] + Math.cos(t * 0.4 + b[3]) * 1.5); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); this.flies.setMatrixAt(i, d.matrix); this.flies.geometry.attributes.aSize.array[i] = fl * (0.5 + 0.5 * Math.sin(t * 3 + b[3] * 5)); });
        this.flies.instanceMatrix.needsUpdate = true; this.flies.geometry.attributes.aSize.needsUpdate = true;
      }
      this.updateCoda(t, d);
    }
    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(scene, cam);
    return { rt, h, cs, g };
  }

  // the dot returns: two constellations play the oldest game there is
  updateCoda(t, d) {
    const on = smooth(seg(t, 187.5, 189.5));
    this.coda.visible = on > 0;
    if (!this.coda.visible) return;
    const el = 61 * Math.PI / 180, D = 4000;
    const dir = V3(F_END[0] * Math.cos(el), Math.sin(el), F_END[1] * Math.cos(el));
    const right = V3(-F_END[1], 0, F_END[0]), up = V3().crossVectors(right, dir).normalize();
    const c = V3(P2[0], P2[1], P2[2]).addScaledVector(dir, D);
    const size = this.coda.geometry.attributes.aSize.array, col = this.coda.geometry.attributes.aColor.array;
    const lin = (x) => x;
    const bx = keys(CODA_BALL, t, lin), by = Math.sin((t - 188.5) * 1.1) * 0.035;
    let i = 0;
    const put = (x, y, s, r, g, b) => { d.position.copy(c).addScaledVector(right, x * D).addScaledVector(up, y * D); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); this.coda.setMatrixAt(i, d.matrix); size[i] = s * on; col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; i++; };
    const padY = (tt) => Math.sin((clamp(tt, 189, 194.5) - 188.5) * 1.1) * 0.035;
    for (const side of [-1, 1]) for (let k = -2; k <= 2; k++) put(side * 0.215, padY(side > 0 ? t : t - 0.3) * 0.9 + k * 0.012, 62 + (k === 0 ? 20 : 0), 0.75, 0.85, 1.0);
    put(bx, by, 150, 1, 1, 1);                                    // the dot
    for (let k = 1; k <= 6; k++) { const tt = t - k * 0.07; put(keys(CODA_BALL, tt, lin), Math.sin((tt - 188.5) * 1.1) * 0.035, 80 - k * 10, 0.6, 0.75, 1.0); }
    while (i < 40) put(0, 0, 0, 0, 0, 0);
    this.coda.instanceMatrix.needsUpdate = true;
    this.coda.geometry.attributes.aSize.needsUpdate = true; this.coda.geometry.attributes.aColor.needsUpdate = true;
  }

  frame(t) {
    const wave = WAVES.find((w) => t >= w.t && t < w.t + WAVE_LEN);
    const idB = wave ? wave.b : t < T.w01 ? 'w96' : t < T.w07 ? 'w01' : t < T.w20 ? 'w07' : 'w20';
    const B = this.renderGen(idB, t);
    const u = this.lens.uniforms;
    const gB = GEN[idB];
    u.tB.value = B.rt.texture; u.uAspB.value = gB.asp; u.uResB.value.set(B.rt.width, B.rt.height);
    u.uGB.value.set(gB.grade[0] * (idB === 'w20' ? keys(EXPO, t) : 1), gB.grade[1], gB.grade[2], gB.grade[3]);
    u.uTintB.value.set(...gB.tint);
    u.uTime.value = t;
    u.uWhite.value = 1 - smooth(seg(t, T.w96 - 0.1, T.w96 + 1.3));
    // light shafts need the sun's position on screen
    u.uRays.value = 0;
    if (idB === 'w07' || idB === 'w20') {
      const sp = V3().copy(this.cam.position).addScaledVector(this.U.uSun.value, 1e5).project(this.cam);
      if (sp.z < 1 && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.6) {
        u.uSunUV.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
        const e = this.U.uSun.value.y;
        u.uRays.value = (idB === 'w07' ? 0.9 : 0.35) * smooth(seg(e, -0.06, 0.04));
        u.uRayColor.value.set(1, lerp(0.45, 0.9, smooth(seg(e, 0, 0.3))), lerp(0.15, 0.75, smooth(seg(e, 0, 0.3))));
      }
    }
    let look = this.lookOf(idB);
    u.uWave.value = 0;
    if (wave) {
      // render the older generation with the very same camera, then let the wave decide
      const invVP = new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse).invert();
      const camPos = this.cam.position.clone(), hp = B.h.p;
      const A = this.renderGen(wave.a, t);
      const gA = GEN[wave.a], p = (t - wave.t) / WAVE_LEN;
      u.tA.value = A.rt.texture; u.uAspA.value = gA.asp; u.uResA.value.set(A.rt.width, A.rt.height);
      u.uGA.value.set(gA.grade[0], gA.grade[1], gA.grade[2], gA.grade[3]); u.uTintA.value.set(...gA.tint);
      u.uWave.value = 1; u.uR.value = 3.5 * (Math.exp(7.9 * p) - 1);
      u.uInvVP.value.copy(invVP); u.uCam.value.copy(camPos); u.uHero.value.set(hp[0], hp[1] + 1, hp[2]);
      look = mixLook({ ...this.lookOf(wave.a), aspect: gB.asp, srcW: B.rt.width, srcH: B.rt.height, pixel: 0 }, look, smooth(seg(p, 0.1, 0.8)));
    }
    // lens pass
    let out = this.rts.out;
    if (!out || out.width !== B.rt.width || out.height !== B.rt.height) {
      out?.dispose();
      out = this.rts.out = new THREE.WebGLRenderTarget(B.rt.width, B.rt.height, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    }
    this.r.setRenderTarget(out);
    this.r.render(this.qScene, this.qCam);
    return { tex: out.texture, look };
  }

  lookOf(id) {
    const base = LOOKS[id];
    const rt = this.rt(id);
    return { ...base, tonemap: 0, exposure: 1, dither: 0, sat: 1, tintR: 1, tintG: 1, tintB: 1, contrast: id === 'w07' ? 1.08 : base.contrast, srcW: rt.width, srcH: rt.height };
  }
}
