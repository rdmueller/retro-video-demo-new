// One world, six generations of rendering technology. A single camera flight
// runs from a Mode 7 race (1992) to a golden-hour open world (today); every
// era renders the same landscape with the tech of its time.
import * as THREE from 'three';
import { Sky } from '../../../vendor/addons/Sky.js';
import { Water } from '../../../vendor/addons/Water.js';
import { Lensflare, LensflareElement } from '../../../vendor/addons/Lensflare.js';
import { clamp, lerp, smooth, mulberry32, makeCanvas, fbm, valueNoise } from '../util.js';
import {
  HeightField, terrainGeometry, linearizeColors, scatter, noiseTexture, tileFbm, srgbToLinear,
  valleyX, valleyDX, roadX, roadMaskAt, LAKE, CASTLE, CASTLE_TOP, WORLD, groundColor,
} from './terrain.js';
import {
  craftGeometry, castleGeometry, treeGeometry, jitterGeometry, instancedTrees, pixelSprite,
  KART, KART_PAL, TREE_SPRITE, TREE_PAL, cloudTexture, glowTexture, ringTexture, hermiteKeys,
} from './props.js';
import { ps1Material, risePatch, grassMaterial, grassBladeGeometry, swayPatch } from './materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lin = (r, g, b) => new THREE.Color(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b));

const SUN_OPEN = V(-0.25, 0.16, 0.955).normalize();
const SUN_HD = V(0.45, 0.6, 0.66).normalize();
const SUN_PS2 = V(-0.5, 0.31, -0.81).normalize();
const SUN_OLD = V(0.35, 0.8, 0.45).normalize();

export class WorldScene {
  constructor(renderer) {
    this.r = renderer;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cache = new Map();
    this.tmp = { a: V(0, 0, 0), b: V(0, 0, 0), c: V(0, 0, 0) };
  }

  async build(progress, yieldFn) {
    this.hf = new HeightField(512);
    await this.hf.build((f) => progress(f * 0.35), yieldFn);
    this.buildPaths();
    const steps = [
      ['mode7', () => this.buildMode7()],
      ['flat', () => this.buildFlat()],
      ['ps1', () => this.buildPS1()],
      ['ps2', () => this.buildPS2()],
      ['hd', () => this.buildHD()],
      ['open', () => this.buildOpen()],
    ];
    this.stages = {};
    for (let i = 0; i < steps.length; i++) {
      this.stages[steps[i][0]] = steps[i][1]();
      progress(0.35 + ((i + 1) / steps.length) * 0.65);
      await yieldFn?.();
    }
  }

  // ------------------------------------------------------------------
  // Camera choreography
  // ------------------------------------------------------------------
  safeY(x, z, clear) {
    let m = -1e9;
    for (let k = 0; k < 9; k++) {
      const a = (k / 8) * Math.PI * 2, r = k === 0 ? 0 : 55;
      m = Math.max(m, this.hf.at(x + Math.cos(a) * r, z + Math.sin(a) * r));
    }
    return Math.max(m, 0) + clear;
  }
  zAt(t) { return 1400 - 34 * (t - 86); }
  rise(t) { return smooth((t - 98.3) / 2.4); }
  formulaPos(t, rise, out) {
    const z = this.zAt(t);
    const b = smooth((t - 100.5) / 4);
    const sway = 45 * Math.sin((t - 104) * 0.33) * smooth((t - 104) / 3);
    const x = lerp(roadX(z), valleyX(z) + sway, b);
    const yLow = this.hf.at(roadX(z), z) * rise + 3.2;
    const yHigh = this.safeY(x, z, 36 + 10 * Math.sin(t * 0.45));
    out.set(x, lerp(yLow, yHigh, b), z);
    return out;
  }
  buildPaths() {
    const p = V(0, 0, 0), q = V(0, 0, 0);
    this.k1 = []; this.l1 = [];
    // 104-124: the formula flight (road -> lift-off -> valley)
    for (let t = 104; t <= 124.01; t += 1) {
      this.formulaPos(t, 1, p); this.formulaPos(t + 1.6, 1, q);
      this.k1.push({ t, v: [p.x, p.y, p.z] });
      this.l1.push({ t, v: [q.x, q.y - 6, q.z] });
    }
    // 125-135: faster valley run towards the lake
    const valley = (t, o) => {
      const z = 108 - 45 * (t - 124);
      const x = valleyX(z) + 35 * Math.sin((t - 104) * 0.33);
      o.set(x, this.safeY(x, z, 34 + 8 * Math.sin(t * 0.45)), z);
      return o;
    };
    for (let t = 125; t <= 135.01; t += 1) {
      valley(t, p); valley(t + 1.6, q);
      this.k1.push({ t, v: [p.x, p.y, p.z] });
      this.l1.push({ t, v: [q.x, q.y - 6, q.z] });
    }
    // 136-149: across the lake, past the castle, up into the clouds
    const C = CASTLE, top = this.hf.at(C.x, C.z);
    const hand = [
      [136.8, [-150, 55, -560], [C.x, top + 6, C.z]],
      [139.2, [-20, 60, -640], [C.x, top + 8, C.z]],
      [141.6, [80, 96, -722], [C.x, top + 10, C.z]],
      [143.6, [190, 150, -790], [-200, 320, -1200]],
      [145.5, [60, 270, -960], [-500, 450, -1300]],
      [147.2, [-80, 350, -1060], [-640, 520, -1360]],
      [149, [-200, 410, -1140], [-640, 540, -1360]],
    ];
    for (const [t, v, l] of hand) { this.k1.push({ t, v }); this.l1.push({ t, v: l }); }
    for (const k of this.k1) k.v[1] = Math.max(k.v[1], this.safeY(k.v[0], k.v[2], 18));
    // the open world: meadow -> crane up over the lake -> turn into the sunset
    const g = (x, z, up) => this.hf.at(x, z) + up;
    this.k2 = [
      { t: 147, v: [-126, g(-126, -395, 2.0), -395] },
      { t: 149, v: [-120, g(-120, -420, 1.9), -420] },
      { t: 152, v: [-109, g(-109, -468, 2.0), -468] },
      { t: 155, v: [-99, g(-99, -512, 2.6), -512] },
      { t: 158, v: [-88, 14, -565] },
      { t: 161, v: [-74, 50, -620] },
      { t: 164, v: [-62, 100, -720] },
      { t: 167, v: [-80, 140, -860] },
      { t: 170, v: [-80, 165, -960] },
      { t: 173, v: [-52, 180, -1030] },
      { t: 176, v: [-40, 190, -1060] },
      { t: 178, v: [-38, 195, -1070] },
    ];
    this.l2 = [
      { t: 147, v: [-90, 2.5, -540] },
      { t: 149, v: [-86, 3.0, -560] },
      { t: 152, v: [-72, 4.5, -620] },
      { t: 155, v: [-60, 8, -690] },
      { t: 158, v: [-20, 40, -780] },
      { t: 161, v: [150, 105, -650] },
      { t: 164, v: [150, 110, -650] },
      { t: 167, v: [60, 80, -560] },
      { t: 170, v: [-150, 90, -560] },
      { t: 173, v: [-120, 110, -450] },
      { t: 176, v: [-150, 210, -400] },
      { t: 178, v: [-160, 330, -300] },
    ];
    this.ck2a = [
      { t: 149.0, v: [-175, 46, -270] }, { t: 150.6, v: [-128, 11, -440] }, { t: 152.0, v: [-92, 12, -580] },
      { t: 154.0, v: [-45, 34, -790] }, { t: 157.0, v: [30, 85, -1060] }, { t: 161.0, v: [110, 150, -1380] },
    ];
    this.ck2b = [
      { t: 167.5, v: [-10, 195, -1140] }, { t: 170.5, v: [-70, 172, -905] }, { t: 173.0, v: [-108, 152, -660] },
      { t: 176.0, v: [-150, 142, -310] }, { t: 178.0, v: [-180, 140, -60] },
    ];
  }

  camAt(t, stage, pos, look) {
    if (t < 104) {
      const rise = stage === 'mode7' ? 0 : this.rise(t);
      this.formulaPos(t, rise, pos);
      this.formulaPos(t + 1.5, rise, look);
      const b = smooth((t - 100.5) / 4);
      look.y -= lerp(2.2, 6, b);
    } else if (t < 148) {
      hermiteKeys(this.k1, t, pos); hermiteKeys(this.l1, t, look);
    } else {
      hermiteKeys(this.k2, t, pos); hermiteKeys(this.l2, t, look);
      const clear = this.hf.at(pos.x, pos.z) + 1.6;
      if (pos.y < clear) pos.y = clear;
    }
  }

  craftAt(t, stage, pos, fwd) {
    const a = this.tmp.a, b = this.tmp.b;
    if (t < 148) {
      const f = (tt, o) => {
        if (tt < 104) { this.formulaPos(tt, stage === 'mode7' ? 0 : this.rise(tt), o); }
        else hermiteKeys(this.k1, tt, o);
        return o;
      };
      f(t + 0.7, pos);
      const lift = smooth((t - 100.5) / 3.5);
      pos.y -= lerp(2.3, 3.2, lift);
      f(t + 0.78, a);
      a.y -= lerp(2.3, 3.2, lift);
      fwd.subVectors(a, pos).normalize();
      return true;
    }
    let keys = null;
    if (t >= 148.5 && t < 161) keys = this.ck2a;
    else if (t >= 167.5 && t < 178) keys = this.ck2b;
    if (!keys) return false;
    hermiteKeys(keys, t, pos);
    hermiteKeys(keys, t + 0.05, b);
    fwd.subVectors(b, pos).normalize();
    return true;
  }

  placeCraft(obj, t, stage) {
    const pos = this.tmp.b.clone(), fwd = V(0, 0, -1);
    const vis = this.craftAt(t, stage, pos, fwd);
    obj.visible = vis;
    if (!vis) return;
    obj.position.copy(pos);
    // bank from turn rate
    const f2 = V(0, 0, -1), p2 = V(0, 0, 0);
    this.craftAt(t + 0.15, stage, p2, f2);
    const yaw1 = Math.atan2(fwd.x, fwd.z), yaw2 = Math.atan2(f2.x, f2.z);
    let dy = yaw2 - yaw1; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    const roll = clamp(dy * 5, -0.9, 0.9);
    obj.lookAt(pos.x - fwd.x, pos.y - fwd.y, pos.z - fwd.z);
    obj.rotateZ(roll);
    obj.position.y += Math.sin(t * 2.3) * 0.15;
  }

  setCamera(cam, t, stage) {
    const p = V(0, 0, 0), l = V(0, 0, 0);
    this.camAt(t, stage, p, l);
    cam.position.copy(p);
    cam.lookAt(l);
  }

  // ------------------------------------------------------------------
  // 1992 — Mode 7
  // ------------------------------------------------------------------
  buildMode7() {
    const scene = new THREE.Scene();
    const S = 1024, cx = 100, cz = 1100;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    const img = g.createImageData(S, S);
    const put = (i, hex) => { img.data[i] = (hex >> 16) & 255; img.data[i + 1] = (hex >> 8) & 255; img.data[i + 2] = hex & 255; img.data[i + 3] = 255; };
    for (let j = 0; j < S; j++) {
      const z = cz - S / 2 + j;
      const vx = valleyX(z), rx = roadX(z), sf = 1 / Math.sqrt(1 + valleyDX(z) ** 2);
      for (let i = 0; i < S; i++) {
        const x = cx - S / 2 + i;
        const k = (j * S + i) * 4;
        const dv = Math.abs(x - vx) * sf, dr = Math.abs(x - rx) * sf;
        const n = valueNoise(x / 18, z / 18, 4);
        if (dr < 4.6) put(k, (Math.floor(z / 6) % 3 === 0 && Math.abs(x - rx) < 0.6) ? 0xf8e070 : (n > 0.6 ? 0x606070 : 0x585868));
        else if (dr < 6.2) put(k, Math.floor(z / 4) % 2 ? 0xf83838 : 0xf8f8f8);
        else if (dv < 11) put(k, ((i * 7 + j * 3 + Math.floor(z)) % 23 === 0) ? 0xa8c8ff : (dv < 8 ? 0x2048c8 : 0x3060e0));
        else if (dv < 15) put(k, 0xe8d090);
        else if (dv > 330 + n * 40) put(k, n > 0.55 ? 0x7a6a50 : 0x6a5a44);
        else if (dv > 200 + n * 50) put(k, n > 0.5 ? 0x2a7a32 : 0x30883a);
        else {
          const stripe = (Math.floor((x - rx) / 10) + Math.floor(z / 10)) % 2 === 0;
          put(k, stripe ? (n > 0.7 ? 0x58c058 : 0x48b848) : (n > 0.7 ? 0x48a848 : 0x40a040));
        }
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(S, S, 64, 64), new THREE.MeshBasicMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(cx, 0, cz);
    scene.add(ground);
    // out-of-bounds tiling grass
    const oob = makeCanvas(16, 16), og = oob.getContext('2d');
    og.fillStyle = '#2a7a32'; og.fillRect(0, 0, 16, 16); og.fillStyle = '#30883a'; og.fillRect(0, 0, 8, 8); og.fillRect(8, 8, 8, 8);
    const ot = new THREE.CanvasTexture(oob); ot.colorSpace = THREE.SRGBColorSpace; ot.magFilter = ot.minFilter = THREE.NearestFilter; ot.generateMipmaps = false;
    ot.wrapS = ot.wrapT = THREE.RepeatWrapping; ot.repeat.set(400, 400);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000, 128, 128), new THREE.MeshBasicMaterial({ map: ot }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.05;
    scene.add(floor);
    // tree sprites along the road
    const treeTex = pixelSprite(TREE_SPRITE, TREE_PAL);
    const tmat = new THREE.SpriteMaterial({ map: treeTex, alphaTest: 0.5 });
    const rnd = mulberry32(92);
    for (let z = 560; z < 1620; z += 9) {
      for (const side of [-1, 1]) {
        if (rnd() < 0.45) continue;
        const off = side > 0 ? 12 + rnd() * 50 : -(16 + rnd() * 30);
        const x = roadX(z) + off;
        if (Math.abs(x - valleyX(z)) < 16) continue;
        const s = new THREE.Sprite(tmat);
        s.center.set(0.5, 0); s.position.set(x, 0, z); s.scale.set(7, 7, 1);
        scene.add(s);
      }
    }
    // rival racers
    const rivals = [[['#58e058', '#208838', '#f8f860']], [['#f8d038', '#a87818', '#3848f8']]].map(([pal], i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelSprite(KART, KART_PAL(pal)), alphaTest: 0.5 }));
      s.center.set(0.5, 0.1); s.scale.set(3.6, 2.25, 1);
      scene.add(s);
      return s;
    });
    // backdrop: pixel sky + mountains, scrolled with camera yaw
    const bw = 512, bh = 112;
    const bc = makeCanvas(bw, bh), bg = bc.getContext('2d');
    const bands = ['#2850c8', '#3060d8', '#3870e0', '#4888e8', '#58a0f0', '#70b8f8', '#90d0f8', '#b8e8f8'];
    bands.forEach((col, i) => { bg.fillStyle = col; bg.fillRect(0, i * 9, bw, 10); });
    bg.fillStyle = '#c8f0f8'; bg.fillRect(0, 72, bw, 40);
    const brnd = mulberry32(7);
    for (let i = 0; i < 6; i++) { // clouds
      const x = brnd() * bw, y = 14 + brnd() * 30;
      bg.fillStyle = '#ffffff'; bg.fillRect(x, y, 30, 5); bg.fillRect(x + 6, y - 4, 16, 4); bg.fillStyle = '#a8d0f0'; bg.fillRect(x + 2, y + 5, 26, 2);
    }
    const mtn = (base, amp, col, snow, seed) => {
      for (let x = 0; x < bw; x++) {
        const hgt = amp * (0.5 + 0.5 * Math.sin(x / 30 + seed) * Math.cos(x / 13 + seed * 2)) + amp * 0.4 * fbm(x / 20, seed, 3, seed);
        bg.fillStyle = col; bg.fillRect(x, base - hgt, 1, hgt + 40);
        if (snow && hgt > amp * 0.75) { bg.fillStyle = snow; bg.fillRect(x, base - hgt, 1, 3); }
      }
    };
    mtn(98, 40, '#6858a8', '#f0f0ff', 1);
    mtn(104, 22, '#3a7a5a', null, 4);
    bg.fillStyle = '#2a6a3a'; bg.fillRect(0, 104, bw, 8);
    const btex = new THREE.CanvasTexture(bc);
    btex.colorSpace = THREE.SRGBColorSpace; btex.magFilter = btex.minFilter = THREE.NearestFilter; btex.generateMipmaps = false;
    btex.wrapS = THREE.RepeatWrapping;
    const backScene = new THREE.Scene();
    const backCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const backMat = new THREE.MeshBasicMaterial({ map: btex, depthTest: false, depthWrite: false });
    const backQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backMat);
    backScene.add(backQuad);
    btex.repeat.set(0.5, 1);
    // player kart overlay
    const kartTex = [pixelSprite(KART, KART_PAL(['#f8f8f8', '#a0a0b8', '#e83030'])), pixelSprite(KART.map((r) => r.replace(/O/g, 'o')), KART_PAL(['#f8f8f8', '#a0a0b8', '#e83030']))];
    const overScene = new THREE.Scene();
    const overCam = new THREE.OrthographicCamera(0, 256, 224, 0, -1, 1);
    const kartMat = new THREE.MeshBasicMaterial({ map: kartTex[0], transparent: true, alphaTest: 0.5 });
    const kart = new THREE.Mesh(new THREE.PlaneGeometry(64, 40), kartMat);
    overScene.add(kart);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(52, 6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
    overScene.add(shadow);

    const cam = new THREE.PerspectiveCamera(58, 256 / 224, 0.5, 3000);
    const self = this;
    return {
      scene, cam, size: () => [256, 224], nearest: true, fps: 60,
      update(t) {
        self.setCamera(cam, t, 'mode7');
        const yaw = Math.atan2(-(cam.getWorldDirection(V(0, 0, 0)).x), -(cam.getWorldDirection(V(0, 0, 0)).z));
        btex.offset.x = -yaw / (Math.PI * 2) * 2;
        backQuad.position.y = 0; backQuad.scale.set(1, 0.5, 1); backQuad.position.y = 0.55;
        const cz0 = self.zAt(t);
        rivals.forEach((s, i) => {
          const z = cz0 - 40 - i * 26 - Math.sin(t * 0.7 + i) * 6 + (t - 86) * (i ? 0.9 : -0.3);
          s.position.set(roadX(z) + (i ? -2.2 : 2.0) + Math.sin(t * 1.3 + i * 2) * 1.2, 0.05, z);
        });
        // kart sways with the road's curvature
        const curv = valleyDX(cz0 - 30) - valleyDX(cz0);
        kart.position.set(128 + clamp(curv * 600, -14, 14), 34 + (Math.floor(t * 16) % 2), 0);
        kart.material.map = kartTex[Math.floor(t * 20) % 2];
        shadow.position.set(kart.position.x, 15, 0);
      },
      draw(r) {
        r.render(backScene, backCam);
        r.autoClear = false;
        r.clearDepth();
        r.render(scene, cam);
        r.clearDepth();
        r.render(overScene, overCam);
        r.autoClear = true;
      },
    };
  }

  // ------------------------------------------------------------------
  // 1993 — flat-shaded polygons rising from the plane
  // ------------------------------------------------------------------
  buildFlat() {
    const scene = new THREE.Scene();
    const hf = this.hf;
    const geo = terrainGeometry(hf, 72, { nonIndexed: true });
    // one colour per face, quantised to a small palette
    const col = geo.attributes.color, pos = geo.attributes.position;
    const pal = [[0.24, 0.55, 0.20], [0.36, 0.66, 0.24], [0.55, 0.50, 0.32], [0.45, 0.40, 0.36], [0.62, 0.58, 0.54], [0.95, 0.96, 1.0], [0.78, 0.70, 0.45], [0.40, 0.40, 0.44]];
    for (let i = 0; i < col.count; i += 3) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < 3; k++) { r += col.getX(i + k); g += col.getY(i + k); b += col.getZ(i + k); }
      r /= 3; g /= 3; b /= 3;
      let best = pal[0], bd = 1e9;
      for (const p of pal) { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; best = p; } }
      for (let k = 0; k < 3; k++) col.setXYZ(i + k, srgbToLinear(best[0]), srgbToLinear(best[1]), srgbToLinear(best[2]));
    }
    const uRise = { value: 0 };
    const tmat = risePatch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { uRise });
    const terrain = new THREE.Mesh(geo, tmat);
    scene.add(terrain);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD, WORLD, 64, 64), new THREE.MeshLambertMaterial({ color: lin(0.16, 0.36, 0.78), flatShading: true }));
    water.rotation.x = -Math.PI / 2;
    scene.add(water);
    const group = new THREE.Group();
    scene.add(group);
    const pts = scatter(hf, 420, { seed: 93, density: (x, z) => (Math.abs(x - valleyX(z)) < 420 && z > -900 ? 0.8 : 0.05) });
    group.add(instancedTrees(treeGeometry('pine', 0), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), pts, { scale: 1.6 }));
    const castle = new THREE.Mesh(castleGeometry(0), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    castle.position.set(CASTLE.x, CASTLE_TOP - 0.3, CASTLE.z);
    group.add(castle);
    const craft = new THREE.Mesh(craftGeometry(0), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    scene.add(craft);
    // banded sky
    const sc = makeCanvas(4, 64), sg = sc.getContext('2d');
    const bands = ['#1838a8', '#2048b8', '#2858c8', '#3068d8', '#4080e0', '#5898e8', '#78b0f0', '#a0c8f0'];
    bands.forEach((c, i) => { sg.fillStyle = c; sg.fillRect(0, i * 4, 4, 4); });
    sg.fillStyle = '#c0d8f0'; sg.fillRect(0, 32, 4, 32);
    const sky = new THREE.CanvasTexture(sc); sky.colorSpace = THREE.SRGBColorSpace; sky.magFilter = sky.minFilter = THREE.NearestFilter; sky.generateMipmaps = false;
    scene.background = sky;
    const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.copy(SUN_OLD).multiplyScalar(100);
    scene.add(sun, new THREE.AmbientLight(0xffffff, 0.9));
    const cam = new THREE.PerspectiveCamera(60, 4 / 3, 1, 1300);
    const self = this;
    return {
      scene, cam, size: () => [288, 216], nearest: true, fps: 15,
      update(t) {
        const rise = self.rise(t);
        uRise.value = Math.max(rise, 0.0001);
        group.scale.y = Math.max(rise, 0.0001);
        water.position.y = lerp(-0.6, 0, rise);
        self.setCamera(cam, t, 'flat');
        self.placeCraft(craft, t, 'flat');
        craft.scale.setScalar(0.9);
      },
      draw(r) { r.render(scene, cam); },
    };
  }

  // ------------------------------------------------------------------
  // 1996 — textured, wobbly, foggy
  // ------------------------------------------------------------------
  buildPS1() {
    const scene = new THREE.Scene();
    const hf = this.hf;
    const px = (fn, size = 32) => noiseTexture(size, fn, { nearest: true });
    const grassTex = px((x, y) => { const n = valueNoise(x / 2, y / 2, 5) * 0.6 + valueNoise(x / 5, y / 5, 9) * 0.4; return [0.55 + n * 0.35, 0.68 + n * 0.32, 0.45 + n * 0.25]; });
    const stoneTex = px((x, y) => { const m = (y % 8 === 0) || ((x + (Math.floor(y / 8) % 2) * 8) % 16 === 0); const n = valueNoise(x / 3, y / 3, 2); return m ? [0.35, 0.33, 0.32] : [0.70 + n * 0.25, 0.68 + n * 0.25, 0.64 + n * 0.25]; });
    const waterTex = px((x, y) => { const n = Math.sin(x / 32 * Math.PI * 4 + Math.sin(y / 32 * Math.PI * 2) * 2) * 0.5 + 0.5; return [0.15 + n * 0.25, 0.35 + n * 0.3, 0.75 + n * 0.2]; });
    const treeC = makeCanvas(32, 64), tg = treeC.getContext('2d');
    {
      const rnd = mulberry32(96);
      tg.fillStyle = '#5a3a1a'; tg.fillRect(14, 44, 4, 20);
      for (let i = 0; i < 9; i++) {
        const y = 4 + i * 5, w = 4 + i * 1.6;
        for (let x = Math.round(16 - w); x < 16 + w; x++) for (let yy = y; yy < y + 7; yy++) {
          if (Math.abs(x - 16) > w - (yy - y) * 0.3) continue;
          const n = rnd();
          tg.fillStyle = n < 0.3 ? '#1a5a2a' : n < 0.8 ? '#2a7a32' : '#5aa848';
          tg.fillRect(x, yy, 1, 1);
        }
      }
    }
    const treeTex = new THREE.CanvasTexture(treeC); treeTex.colorSpace = THREE.SRGBColorSpace; treeTex.magFilter = treeTex.minFilter = THREE.NearestFilter; treeTex.generateMipmaps = false;

    const geo = terrainGeometry(hf, 110);
    linearizeColors(geo);
    const mats = [];
    const tm = ps1Material({ map: grassTex, vertexColors: true, uvScale: [110, 110] }); mats.push(tm);
    scene.add(new THREE.Mesh(geo, tm));
    const wm = ps1Material({ map: waterTex, uvScale: [160, 160], uvScroll: [0.05, 0.02] }); mats.push(wm);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD, WORLD, 40, 40), wm);
    water.rotation.x = -Math.PI / 2; water.position.y = -0.2;
    scene.add(water);
    // crossed-quad billboard trees
    const q1 = new THREE.PlaneGeometry(6, 12); q1.translate(0, 6, 0);
    const q2 = q1.clone(); q2.rotateY(Math.PI / 2);
    const quads = new THREE.BufferGeometry();
    {
      const a = q1.toNonIndexed(), b = q2.toNonIndexed();
      for (const n of ['position', 'normal', 'uv']) {
        const s = n === 'uv' ? 2 : 3;
        const arr = new Float32Array(a.attributes[n].array.length * 2);
        arr.set(a.attributes[n].array); arr.set(b.attributes[n].array, a.attributes[n].array.length);
        quads.setAttribute(n, new THREE.BufferAttribute(arr, s));
      }
      // make lighting even
      const nn = quads.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    }
    const trm = ps1Material({ map: treeTex, side: THREE.DoubleSide }); mats.push(trm);
    const pts = scatter(hf, 1300, { seed: 96, maxSlope: 1.2 });
    scene.add(instancedTrees(quads, trm, pts, { scale: 1.3 }));
    const cm = ps1Material({ map: stoneTex, vertexColors: true, uvScale: [3, 3] }); mats.push(cm);
    const castle = new THREE.Mesh(castleGeometry(1), cm);
    castle.position.set(CASTLE.x, CASTLE_TOP - 0.3, CASTLE.z);
    scene.add(castle);
    const crm = ps1Material({ vertexColors: true }); mats.push(crm);
    const craft = new THREE.Mesh(craftGeometry(1), crm);
    scene.add(craft);
    const fogC = lin(0.62, 0.72, 0.9);
    for (const m of mats) {
      m.uniforms.fogColor.value.copy(fogC);
      m.uniforms.fogNear.value = 160; m.uniforms.fogFar.value = 560;
      m.uniforms.sunDir.value.copy(SUN_OLD);
      m.uniforms.snapRes.value.set(160, 120);
    }
    // gradient sky (low-res)
    const sc = makeCanvas(2, 32), sg = sc.getContext('2d');
    for (let i = 0; i < 32; i++) { const k = i / 31; sg.fillStyle = `rgb(${lerp(40, 158, k) | 0},${lerp(80, 184, k) | 0},${lerp(190, 230, k) | 0})`; sg.fillRect(0, i, 2, 1); }
    const sky = new THREE.CanvasTexture(sc); sky.colorSpace = THREE.SRGBColorSpace; sky.magFilter = THREE.LinearFilter; sky.generateMipmaps = false;
    scene.background = sky;
    const cam = new THREE.PerspectiveCamera(62, 4 / 3, 1, 700);
    const self = this;
    return {
      scene, cam, size: () => [320, 240], nearest: true, fps: 30,
      update(t) {
        for (const m of mats) m.uniforms.time.value = t;
        self.setCamera(cam, t, 'ps1');
        self.placeCraft(craft, t, 'ps1');
      },
      draw(r) { r.render(scene, cam); },
    };
  }

  // ------------------------------------------------------------------
  // 2001 — smooth textures, lens flares, the "cinematic" era
  // ------------------------------------------------------------------
  buildPS2() {
    const scene = new THREE.Scene();
    const hf = this.hf;
    const detail = noiseTexture(256, (x, y, s) => { const n = tileFbm(x, y, s, 14, 4, 3); const m = tileFbm(x, y, s, 4, 2, 8); return [0.72 + n * 0.45 + m * 0.1, 0.72 + n * 0.45 + m * 0.1, 0.70 + n * 0.4]; });
    detail.repeat.set(260, 260);
    const geo = terrainGeometry(hf, 170);
    linearizeColors(geo);
    scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: detail })));
    const wn = this.waterNormals();
    const wmat = new THREE.MeshPhongMaterial({ color: lin(0.10, 0.28, 0.45), specular: 0xffffff, shininess: 90, normalMap: wn, normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.9 });
    wn.repeat.set(80, 80);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD, WORLD, 64, 64), wmat);
    water.rotation.x = -Math.PI / 2; water.position.y = -0.1;
    scene.add(water);
    const tmat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const pts = scatter(hf, 2600, { seed: 2001, maxSlope: 1.2 });
    const pines = pts.filter((p) => p.k < 0.6 || p.h > 120), broad = pts.filter((p) => !(p.k < 0.6 || p.h > 120));
    scene.add(instancedTrees(treeGeometry('pine', 1), tmat, pines, { scale: 1.3 }));
    scene.add(instancedTrees(treeGeometry('broad', 1), tmat, broad, { scale: 1.2 }));
    const stone = noiseTexture(128, (x, y, s) => { const n = tileFbm(x, y, s, 8, 4, 12); const m = (y % 32 < 2) || ((x + (Math.floor(y / 32) % 2) * 32) % 64 < 2); return m ? [0.35, 0.34, 0.33] : [0.75 + n * 0.3, 0.73 + n * 0.3, 0.70 + n * 0.3]; });
    stone.repeat.set(3, 3);
    const castle = new THREE.Mesh(castleGeometry(1), new THREE.MeshPhongMaterial({ vertexColors: true, map: stone, shininess: 8 }));
    castle.position.set(CASTLE.x, CASTLE_TOP - 0.3, CASTLE.z);
    scene.add(castle);
    const craft = new THREE.Mesh(craftGeometry(2), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x888888 }));
    scene.add(craft);
    // sky dome with gradient and sun glow
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: SUN_PS2.clone() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 sunDir; varying vec3 vDir;
        void main(){ float h = clamp(vDir.y, -0.1, 1.0);
          vec3 c = mix(vec3(0.62,0.74,0.92), vec3(0.10,0.28,0.70), pow(max(h,0.0),0.55));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          c += vec3(1.0,0.9,0.7) * (pow(s, 600.0)*8.0 + pow(s, 12.0)*0.35);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), skyMat);
    scene.add(skyDome);
    scene.fog = new THREE.Fog(lin(0.66, 0.76, 0.92), 350, 1700);
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.4); sun.position.copy(SUN_PS2).multiplyScalar(100);
    scene.add(sun, new THREE.HemisphereLight(0xbcd4ff, 0x4a5a30, 1.0));
    // lens flare (it was 2001, after all)
    const flareLight = new THREE.PointLight(0xffffff, 0, 1);
    const lf = new Lensflare();
    lf.addElement(new LensflareElement(glowTexture('rgba(255,250,230,1)'), 420, 0, new THREE.Color(1, 0.95, 0.85)));
    const ring = ringTexture();
    lf.addElement(new LensflareElement(ring, 120, 0.35, new THREE.Color(0.6, 0.8, 1)));
    lf.addElement(new LensflareElement(glowTexture('rgba(180,220,255,0.6)'), 60, 0.6, new THREE.Color(0.7, 0.9, 1)));
    lf.addElement(new LensflareElement(ring, 200, 0.9, new THREE.Color(1, 0.7, 0.5)));
    lf.addElement(new LensflareElement(glowTexture('rgba(255,200,150,0.6)'), 90, 1.0, new THREE.Color(1, 0.8, 0.6)));
    flareLight.add(lf);
    scene.add(flareLight);
    const cam = new THREE.PerspectiveCamera(60, 4 / 3, 0.5, 8000);
    const self = this;
    return {
      scene, cam, size: () => [640, 480], nearest: false, fps: 60,
      update(t) {
        self.setCamera(cam, t, 'ps2');
        self.placeCraft(craft, t, 'ps2');
        skyDome.position.copy(cam.position);
        flareLight.position.copy(cam.position).addScaledVector(SUN_PS2, 4000);
        wn.offset.set(t * 0.02, t * 0.013);
      },
      draw(r) { r.render(scene, cam); },
    };
  }

  waterNormals() {
    if (this._wn) return this._wn;
    const S = 256;
    const hgt = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) hgt[y * S + x] = tileFbm(x, y, S, 16, 4, 40) + tileFbm(x, y, S, 5, 2, 41) * 0.3;
    const tex = noiseTexture(S, (x, y) => {
      const hL = hgt[y * S + ((x - 1 + S) % S)], hR = hgt[y * S + ((x + 1) % S)];
      const hD = hgt[((y - 1 + S) % S) * S + x], hU = hgt[((y + 1) % S) * S + x];
      const nx = (hL - hR) * 6, ny = (hD - hU) * 6, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      return [nx / l * 0.5 + 0.5, ny / l * 0.5 + 0.5, nz / l * 0.5 + 0.5];
    }, { srgb: false });
    this._wn = tex;
    return tex;
  }

  modernTerrainMaterial() {
    if (this._mtm) return this._mtm;
    const detail = noiseTexture(512, (x, y, s) => { const n = tileFbm(x, y, s, 24, 5, 3); const m = tileFbm(x, y, s, 5, 3, 8); const v = 0.70 + n * 0.45 + m * 0.18; return [v, v, v * 0.97]; });
    detail.repeat.set(340, 340);
    const S = 512;
    const hgt = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) hgt[y * S + x] = tileFbm(x, y, S, 10, 5, 50);
    const nrm = noiseTexture(S, (x, y) => {
      const hL = hgt[y * S + ((x - 1 + S) % S)], hR = hgt[y * S + ((x + 1) % S)];
      const hD = hgt[((y - 1 + S) % S) * S + x], hU = hgt[((y + 1) % S) * S + x];
      const nx = (hL - hR) * 5, ny = (hD - hU) * 5, l = Math.hypot(nx, ny, 1);
      return [nx / l * 0.5 + 0.5, ny / l * 0.5 + 0.5, 1 / l * 0.5 + 0.5];
    }, { srgb: false });
    nrm.repeat.set(340, 340);
    this._mtm = { detail, nrm };
    return this._mtm;
  }

  // ------------------------------------------------------------------
  // 2007 — HD: shadows, bloom, brown-and-bloom grading, up into the clouds
  // ------------------------------------------------------------------
  buildHD() {
    const scene = new THREE.Scene();
    const hf = this.hf;
    const { detail, nrm } = this.modernTerrainMaterial();
    const geo = terrainGeometry(hf, 256);
    linearizeColors(geo);
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, normalMap: nrm, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, metalness: 0 }));
    terrain.receiveShadow = true;
    scene.add(terrain);
    const water = new Water(new THREE.PlaneGeometry(WORLD, WORLD, 64, 64), {
      textureWidth: 512, textureHeight: 512, waterNormals: this.waterNormals(),
      sunDirection: SUN_HD.clone(), sunColor: 0xfff0d0, waterColor: 0x1a2a28, distortionScale: 2.2, fog: true,
    });
    water.rotation.x = -Math.PI / 2; water.position.y = -0.1;
    water.material.uniforms.size.value = 3;
    scene.add(water);
    const tmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const pts = scatter(hf, 6000, { seed: 2007, maxSlope: 1.35, maxH: 400 });
    const pines = pts.filter((p) => p.k < 0.6 || p.h > 120), broad = pts.filter((p) => !(p.k < 0.6 || p.h > 120));
    scene.add(instancedTrees(treeGeometry('pine', 2), tmat, pines, { scale: 1.3, shadows: true }));
    scene.add(instancedTrees(jitterGeometry(treeGeometry('broad', 2), 0.6, 4), tmat, broad, { scale: 1.2, shadows: true }));
    const stone = noiseTexture(256, (x, y, s) => { const n = tileFbm(x, y, s, 10, 5, 12); const m = (y % 32 < 2) || ((x + (Math.floor(y / 32) % 2) * 32) % 64 < 2); return m ? [0.32, 0.31, 0.30] : [0.72 + n * 0.35, 0.70 + n * 0.35, 0.66 + n * 0.32]; });
    stone.repeat.set(4, 4);
    const castle = new THREE.Mesh(castleGeometry(2), new THREE.MeshStandardMaterial({ vertexColors: true, map: stone, roughness: 0.9 }));
    castle.position.set(CASTLE.x, CASTLE_TOP - 0.3, CASTLE.z);
    castle.castShadow = castle.receiveShadow = true;
    scene.add(castle);
    const craft = this.modernCraft();
    scene.add(craft);
    const sky = new Sky(); sky.scale.setScalar(9000);
    const su = sky.material.uniforms;
    su.turbidity.value = 6; su.rayleigh.value = 1.4; su.mieCoefficient.value = 0.008; su.mieDirectionalG.value = 0.85;
    su.sunPosition.value.copy(SUN_HD);
    scene.add(sky);
    scene.environment = this.envFromSky(su);
    scene.environmentIntensity = 0.35;
    scene.fog = new THREE.FogExp2(lin(0.58, 0.55, 0.50), 0.0003);
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.5);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -240, right: 240, top: 240, bottom: -240, near: 1, far: 1800 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.6; sun.shadow.intensity = 0.8;
    scene.add(sun, sun.target, new THREE.HemisphereLight(0xc8d0e0, 0x504030, 0.45));
    // cloud bank to fly into
    const clouds = this.cloudLayer(scene, { count: 90, seed: 7, center: [-180, 400, -1120], spread: [700, 70, 500], color: 0xf0eee8, opacity: 0.85, size: [200, 360] });
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 15000);
    const self = this;
    return {
      scene, cam, size: (c) => { const w = Math.min(c.W, 1280); return [w, Math.round(w * 9 / 16)]; }, nearest: false, samples: 4,
      update(t) {
        self.setCamera(cam, t, 'hd');
        self.placeCraft(craft, t, 'hd');
        craft.userData.update(t);
        water.material.uniforms.time.value = t * 0.4;
        const focus = V(0, 0, -100).applyQuaternion(cam.quaternion).add(cam.position);
        sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(SUN_HD, 700);
        // thickening haze as we climb into the clouds
        scene.fog.density = lerp(0.0003, 0.004, smooth((t - 146.2) / 1.8));
        clouds.update(t);
      },
      draw(r) { r.render(scene, cam); },
    };
  }

  // Image-based lighting: bake the procedural sky into a PMREM environment.
  envFromSky(uniforms) {
    const sky = new Sky(); sky.scale.setScalar(1000);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) sky.material.uniforms[k].value = uniforms[k].value;
    sky.material.uniforms.sunPosition.value.copy(uniforms.sunPosition.value);
    const sc = new THREE.Scene(); sc.add(sky);
    const pm = new THREE.PMREMGenerator(this.r);
    const env = pm.fromScene(sc, 0.02, 1, 5000).texture;
    pm.dispose();
    return env;
  }

  cloudLayer(scene, { count, seed, center, spread, color, opacity, size }) {
    const rnd = mulberry32(seed);
    const texs = [cloudTexture(seed), cloudTexture(seed + 1), cloudTexture(seed + 2)];
    const sprites = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.SpriteMaterial({ map: texs[i % 3], color, transparent: true, opacity, depthWrite: false, fog: true });
      const s = new THREE.Sprite(m);
      s.position.set(center[0] + (rnd() - 0.5) * spread[0] * 2, center[1] + (rnd() - 0.5) * spread[1] * 2, center[2] + (rnd() - 0.5) * spread[2] * 2);
      const sc = size[0] + rnd() * (size[1] - size[0]);
      s.scale.set(sc, sc * 0.55, 1);
      s.material.rotation = (rnd() - 0.5) * 0.3;
      s.userData.drift = (rnd() - 0.5) * 4;
      s.userData.base = s.position.clone();
      scene.add(s);
      sprites.push(s);
    }
    return { sprites, update(t) { for (const s of sprites) s.position.x = s.userData.base.x + t * s.userData.drift; } };
  }

  modernCraft() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(craftGeometry(2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55 }));
    body.castShadow = true;
    g.add(body);
    const glowTex = glowTexture('rgba(255,190,110,1)');
    const glows = [];
    for (const side of [1, -1]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc080, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.set(side * 1.5, -0.05, 4.2); s.scale.set(3, 3, 1);
      g.add(s); glows.push(s);
    }
    const light = new THREE.PointLight(0xffa860, 30, 18, 2);
    light.position.set(0, 0, 4.5);
    g.add(light);
    g.userData.update = (t) => { for (const s of glows) { const k = 2.6 + Math.sin(t * 40) * 0.25 + Math.sin(t * 23) * 0.2; s.scale.set(k, k, 1); } };
    return g;
  }

  // ------------------------------------------------------------------
  // Today — golden hour, grass, reflections, a world without edges
  // ------------------------------------------------------------------
  buildOpen() {
    const scene = new THREE.Scene();
    const hf = this.hf;
    const { detail, nrm } = this.modernTerrainMaterial();
    const geo = terrainGeometry(hf, 400);
    linearizeColors(geo);
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, normalMap: nrm, normalScale: new THREE.Vector2(1.0, 1.0), roughness: 0.95, metalness: 0 }));
    terrain.receiveShadow = true;
    scene.add(terrain);
    // water with real reflections
    const water = new Water(new THREE.PlaneGeometry(WORLD, WORLD, 64, 64), {
      textureWidth: 1024, textureHeight: 1024, waterNormals: this.waterNormals(),
      sunDirection: SUN_OPEN.clone(), sunColor: 0xffd0a0, waterColor: 0x0c2632, distortionScale: 1.6, fog: true,
    });
    water.rotation.x = -Math.PI / 2; water.position.y = -0.05;
    water.material.uniforms.size.value = 6;
    scene.add(water);
    // trees: near ones cast shadows
    const tmat = swayPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), this.sway = { uTime: { value: 0 } });
    const pts = scatter(hf, 16000, { seed: 2024, maxSlope: 1.35, maxH: 400 }).filter((p) => {
      for (const k of this.k2) if (k.t < 160 && Math.hypot(p.x - k.v[0], p.z - k.v[2]) < 26) return false;
      return true;
    });
    const near = (p) => Math.hypot(p.x + 60, p.z + 640) < 420;
    const isPine = (p) => p.k < 0.55 || p.h > 120;
    const pineG = treeGeometry('pine', 2), broadG = jitterGeometry(treeGeometry('broad', 2), 0.7, 5);
    for (const [filter, geo2, shadows] of [
      [(p) => isPine(p) && near(p), pineG, true], [(p) => !isPine(p) && near(p), broadG, true],
      [(p) => isPine(p) && !near(p), pineG, false], [(p) => !isPine(p) && !near(p), broadG, false],
    ]) {
      const sel = pts.filter(filter);
      if (sel.length) scene.add(instancedTrees(geo2, tmat, sel, { scale: 1.35, shadows }));
    }
    // castle
    const stone = noiseTexture(256, (x, y, s) => { const n = tileFbm(x, y, s, 10, 5, 12); const m = (y % 32 < 2) || ((x + (Math.floor(y / 32) % 2) * 32) % 64 < 2); return m ? [0.32, 0.31, 0.30] : [0.74 + n * 0.35, 0.71 + n * 0.35, 0.66 + n * 0.32]; });
    stone.repeat.set(4, 4);
    const castle = new THREE.Mesh(castleGeometry(2), new THREE.MeshStandardMaterial({ vertexColors: true, map: stone, roughness: 0.88 }));
    castle.position.set(CASTLE.x, CASTLE_TOP - 0.3, CASTLE.z);
    castle.castShadow = castle.receiveShadow = true;
    scene.add(castle);
    // windows glowing at dusk
    const winMat = new THREE.SpriteMaterial({ map: glowTexture('rgba(255,200,120,1)'), color: 0xffb060, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    for (const [x, y, z] of [[-3, 18, 5.2], [3, 22, 5.2], [-11.2, 14, -3], [8, 28, 10.6], [5.2, 12, -6]]) {
      const s = new THREE.Sprite(winMat); s.position.set(CASTLE.x + x, castle.position.y + y, CASTLE.z + z); s.scale.set(4, 4, 1); scene.add(s);
    }
    // grass meadow along the opening shot
    this.buildGrass(scene);
    // craft
    const craft = this.modernCraft();
    scene.add(craft);
    // sky
    const sky = new Sky(); sky.scale.setScalar(9000);
    const su = sky.material.uniforms;
    su.turbidity.value = 4.5; su.rayleigh.value = 2.2; su.mieCoefficient.value = 0.006; su.mieDirectionalG.value = 0.86;
    su.sunPosition.value.copy(SUN_OPEN);
    scene.add(sky);
    scene.environment = this.envFromSky(su);
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.FogExp2(lin(0.70, 0.72, 0.82), 0.00075);
    const sun = new THREE.DirectionalLight(0xffc896, 4.2);
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -340, right: 340, top: 340, bottom: -340, near: 1, far: 3000 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.8; sun.shadow.intensity = 0.7;
    scene.add(sun, sun.target, new THREE.HemisphereLight(0x8fa8d8, 0x3a2e1e, 0.5));
    // distant clouds lit by the low sun
    const clouds = this.cloudLayer(scene, { count: 70, seed: 21, center: [0, 620, -200], spread: [1700, 140, 1500], color: 0xffd6b0, opacity: 0.75, size: [260, 520] });
    // birds
    const birds = this.buildBirds(scene);
    // floating dust motes in the light
    const dust = this.buildDust(scene);
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 15000);
    cam.layers.enable(1);
    const self = this;
    return {
      scene, cam, size: (c) => { const w = Math.min(c.W, 1920); return [w, Math.round(w * 9 / 16)]; }, nearest: false, samples: 4,
      update(t) {
        self.setCamera(cam, t, 'open');
        cam.fov = lerp(50, 42, smooth((t - 164) / 8));
        cam.updateProjectionMatrix();
        self.placeCraft(craft, t, 'open');
        craft.userData.update(t);
        water.material.uniforms.time.value = t * 0.5;
        self.sway.uTime.value = t;
        self.grassMat.uniforms.time.value = t;
        self.grassMat.uniforms.camPos.value.copy(cam.position);
        const focus = V(0, 0, -200).applyQuaternion(cam.quaternion).add(cam.position);
        focus.y = hf.at(focus.x, focus.z);
        sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(SUN_OPEN, 1200);
        clouds.update(t);
        birds.update(t);
        dust.update(t, cam);
      },
      draw(r) { r.render(scene, cam); },
    };
  }

  buildGrass(scene) {
    const hf = this.hf;
    const blade = grassBladeGeometry();
    const N = 150000;
    this.grassMat = grassMaterial();
    const mesh = new THREE.InstancedMesh(blade, this.grassMat, N);
    const rnd = mulberry32(555);
    const d = new THREE.Object3D();
    const path = [[-128, -390], [-120, -420], [-109, -468], [-99, -512], [-88, -560]];
    let n = 0, tries = 0;
    while (n < N && tries < N * 6) {
      tries++;
      const seg = Math.floor(rnd() * (path.length - 1));
      const u = rnd();
      const px = lerp(path[seg][0], path[seg + 1][0], u), pz = lerp(path[seg][1], path[seg + 1][1], u);
      const r = Math.pow(rnd(), 0.8) * 70;
      const a = rnd() * Math.PI * 2;
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r * 1.4;
      const h = hf.at(x, z);
      if (h < 0.8 || roadMaskAt(x, z) > 0.2) continue;
      d.position.set(x, h - 0.05, z);
      d.rotation.set((rnd() - 0.5) * 0.3, rnd() * Math.PI, (rnd() - 0.5) * 0.3);
      const s = 0.55 + rnd() * 0.75;
      d.scale.set(1 + rnd(), s, 1);
      d.updateMatrix();
      mesh.setMatrixAt(n++, d.matrix);
    }
    mesh.count = n;
    mesh.frustumCulled = false;
    mesh.layers.set(1);
    scene.add(mesh);
    this.grassMat.uniforms.sunDir.value.copy(SUN_OPEN);
    this.grassMat.uniforms.fogColor.value.copy(lin(0.70, 0.72, 0.82));
    this.grassMat.uniforms.fogDensity.value = 0.00075;
    // wild flowers
    const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 5, 4), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 5000);
    const cols = [new THREE.Color(1, 0.95, 0.85), new THREE.Color(1, 0.8, 0.15), new THREE.Color(0.65, 0.4, 0.95), new THREE.Color(1, 0.35, 0.3)];
    let m = 0;
    for (let i = 0; i < 20000 && m < 5000; i++) {
      const seg = Math.floor(rnd() * (path.length - 1));
      const u = rnd();
      const x = lerp(path[seg][0], path[seg + 1][0], u) + (rnd() - 0.5) * 90, z = lerp(path[seg][1], path[seg + 1][1], u) + (rnd() - 0.5) * 90;
      const h = hf.at(x, z);
      if (h < 0.8 || roadMaskAt(x, z) > 0.2) continue;
      d.position.set(x, h + 0.35 + rnd() * 0.4, z); d.rotation.set(0, 0, 0); d.scale.setScalar(0.8 + rnd() * 0.8); d.updateMatrix();
      fl.setMatrixAt(m, d.matrix); fl.setColorAt(m, cols[Math.floor(rnd() * cols.length)]); m++;
    }
    fl.count = m; fl.frustumCulled = false;
    fl.layers.set(1);
    scene.add(fl);
  }

  buildBirds(scene) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.4, -1.4, 0, 0.3, 0, 0, 0.2, 0, 0, -0.4, 0, 0, 0.2, 1.4, 0, 0.3], 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0x1a1410, side: THREE.DoubleSide, fog: true });
    const birds = [];
    const rnd = mulberry32(31);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(geo.clone(), mat);
      m.userData = { off: V((rnd() - 0.5) * 60, (rnd() - 0.5) * 16, (rnd() - 0.5) * 40), ph: rnd() * 6, sp: 0.9 + rnd() * 0.3 };
      m.scale.setScalar(1.6);
      scene.add(m); birds.push(m);
    }
    return {
      update(t) {
        const k = (t - 160) / 16;
        const cx = lerp(-20, -380, k), cy = lerp(115, 150, k), cz = lerp(-760, -900, k);
        for (const b of birds) {
          const u = b.userData;
          b.position.set(cx + u.off.x + Math.sin(t * 0.5 + u.ph) * 4, cy + u.off.y + Math.sin(t * 0.8 + u.ph) * 2, cz + u.off.z);
          b.rotation.set(0, -1.2, 0);
          const flap = Math.sin(t * 9 * u.sp + u.ph) * 0.6;
          const p = b.geometry.attributes.position;
          p.setY(1, flap * 1.2); p.setY(5, flap * 1.2); p.needsUpdate = true;
        }
      },
    };
  }

  buildDust(scene) {
    const N = 500;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const rnd = mulberry32(77);
    const base = [];
    for (let i = 0; i < N; i++) base.push([(rnd() - 0.5) * 30, rnd() * 8, (rnd() - 0.5) * 30, rnd() * 6]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 0.06, map: glowTexture('rgba(255,230,180,1)', 'rgba(255,230,180,0)', 32), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd8a0 });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.layers.set(1);
    scene.add(pts);
    return {
      update(t, cam) {
        const vis = 1 - smooth((t - 158) / 2);
        pts.visible = vis > 0.01;
        mat.opacity = vis * 0.9;
        for (let i = 0; i < N; i++) {
          const b = base[i];
          const wrap = (v, c, s) => c + ((((v - c) % s) + s * 1.5) % s) - s / 2;
          pos[i * 3] = wrap(b[0] + Math.sin(t * 0.3 + b[3]) * 2 + t * 0.4, cam.position.x, 30);
          pos[i * 3 + 1] = cam.position.y - 2 + b[1] + Math.sin(t * 0.5 + b[3] * 2) * 0.5;
          pos[i * 3 + 2] = wrap(b[2] + Math.cos(t * 0.25 + b[3]) * 2, cam.position.z, 30);
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  }

  // ------------------------------------------------------------------
  render(ctx) {
    const st = this.stages[ctx.seg.stage];
    const c = ctx.compositor;
    const [w, h] = st.size(c);
    const rt = c.getTarget(`w${ctx.slot}`, w, h, { nearest: st.nearest, samples: st.samples || 0 });
    const tq = st.fps ? Math.floor(ctx.t * st.fps) / st.fps : ctx.t;
    const key = `${ctx.seg.stage}@${tq.toFixed(4)}`;
    if (this.cache.get(rt) === key) return rt.texture;
    this.cache.set(rt, key);
    st.update(tq);
    st.cam.aspect = w / h; st.cam.updateProjectionMatrix();
    this.r.setRenderTarget(rt);
    this.r.setClearColor(0x000000, 1);
    this.r.clear();
    st.draw(this.r);
    return rt.texture;
  }
}
