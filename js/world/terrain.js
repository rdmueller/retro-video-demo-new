// The world: an analytic height function (river valley, road, lake, castle
// hill, snowy peaks). Every era renders this same world with its own tech.
import * as THREE from 'three';
import { clamp, fbm, ridged, smooth, lerp, mulberry32, makeCanvas } from '../util.js';

export const WORLD = 3200;          // metres, square
export const HALF = WORLD / 2;
export const LAKE = { x: -60, z: -850, r: 300 };
export const CASTLE = { x: 150, z: -640 };

export function valleyX(z) { return 160 * Math.sin(z / 380) + 70 * Math.sin(z / 150 + 1.3); }
export function valleyDX(z) { return (160 / 380) * Math.cos(z / 380) + (70 / 150) * Math.cos(z / 150 + 1.3); }
export function roadX(z) { return valleyX(z) + 34; }

const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Returns height in metres.
export function heightAt(x, z) {
  const cx = valleyX(z);
  const sf = 1 / Math.sqrt(1 + valleyDX(z) ** 2);
  const widen = 1 + 1.4 * Math.exp(-(((z - LAKE.z) / 260) ** 2));
  const d = Math.abs(x - cx) * sf / widen;
  let m = 30 + ridged(x / 760 + 3.1, z / 760 - 1.7, 5, 11) * 360 + fbm(x / 230, z / 230, 4, 5) * 70;
  m += 760 * Math.exp(-(((x + 640) ** 2 + (z + 1360) ** 2) / (2 * 290 ** 2)));
  m += 560 * Math.exp(-(((x - 520) ** 2 + (z + 1480) ** 2) / (2 * 250 ** 2)));
  m += 300 * Math.exp(-(((x + 900) ** 2 + (z + 300) ** 2) / (2 * 260 ** 2)));
  m += 260 * Math.exp(-(((x - 760) ** 2 + (z - 200) ** 2) / (2 * 240 ** 2)));
  const inValley = sstep(-1250, -1050, z);
  const floor = 4 + fbm(x / 120, z / 120, 3, 9) * 5;
  let vm = sstep(40, 320, d);
  vm = 1 - (1 - vm) * inValley;
  let h = lerp(floor, m, Math.pow(vm, 1.25));
  // river channel
  const river = (1 - sstep(7, 17, Math.abs(x - cx) * sf)) * inValley;
  h = lerp(h, -2.5, river);
  // road embankment (flat strip)
  const rd = Math.abs(x - (cx + 34)) * sf;
  const lakeD = Math.hypot((x - LAKE.x) / 1.15, z - LAKE.z);
  const lakeMask = 1 - sstep(LAKE.r - 130, LAKE.r + 20, lakeD);
  const roadMask = (1 - sstep(5, 13, rd)) * inValley * (1 - sstep(-640, -560, -z) * 0) * sstep(-600, -520, z);
  h = lerp(h, floor + 0.6, roadMask);
  // lake basin
  h = lerp(h, -12, lakeMask);
  // castle hill with a flat plateau for the walls
  const cr2 = (x - CASTLE.x) ** 2 + (z - CASTLE.z) ** 2;
  h += 58 * Math.exp(-(cr2 / (2 * 48 ** 2)));
  if (castleTop !== null) h = lerp(h, castleTop, 1 - sstep(36, 54, Math.sqrt(cr2)));
  return h;
}
let castleTop = null;
castleTop = heightAt(CASTLE.x, CASTLE.z);
export const CASTLE_TOP = castleTop;

export function roadMaskAt(x, z) {
  const sf = 1 / Math.sqrt(1 + valleyDX(z) ** 2);
  const rd = Math.abs(x - roadX(z)) * sf;
  return (1 - sstep(4, 6, rd)) * sstep(-600, -520, z) * sstep(-1250, -1050, z);
}

// Sampled heightmap for fast lookups.
export class HeightField {
  constructor(n = 512) {
    this.n = n;
    this.data = new Float32Array((n + 1) * (n + 1));
  }
  async build(onProgress, yieldFn) {
    const n = this.n;
    for (let j = 0; j <= n; j++) {
      const z = -HALF + (j / n) * WORLD;
      for (let i = 0; i <= n; i++) {
        const x = -HALF + (i / n) * WORLD;
        this.data[j * (n + 1) + i] = heightAt(x, z);
      }
      if (j % 64 === 0) { onProgress?.(j / n); await yieldFn?.(); }
    }
  }
  at(x, z) {
    const n = this.n;
    const fx = clamp((x + HALF) / WORLD * n, 0, n - 0.001), fz = clamp((z + HALF) / WORLD * n, 0, n - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const d = this.data, w = n + 1;
    const a = d[j * w + i], b = d[j * w + i + 1], c = d[(j + 1) * w + i], e = d[(j + 1) * w + i + 1];
    return lerp(lerp(a, b, u), lerp(c, e, u), v);
  }
  slope(x, z) {
    const e = 6;
    const dx = this.at(x + e, z) - this.at(x - e, z), dz = this.at(x, z + e) - this.at(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }
}

// Base colour of the ground for a given place (sRGB 0..1).
export function groundColor(hf, x, z, h, opts = {}) {
  const s = hf.slope(x, z);
  const n = fbm(x / 40, z / 40, 3, 21);
  const n2 = fbm(x / 9, z / 9, 2, 33);
  let c;
  const grassA = [0.30, 0.48, 0.16], grassB = [0.45, 0.58, 0.20], dry = [0.58, 0.55, 0.30];
  c = mix3(grassA, grassB, n);
  c = mix3(c, [0.13, 0.25, 0.10], forestAt(x, z, h) * 0.85);    // forest floor
  c = mix3(c, dry, sstep(240, 360, h) * 0.5);
  const macro = fbm(x / 70 + 3, z / 70 - 5, 3, 71) + Math.sin(h / 6.5 + n * 4) * 0.12;
  const rock = mix3(mix3([0.30, 0.27, 0.24], [0.60, 0.54, 0.46], macro), [0.47, 0.42, 0.36], n2 * 0.4);
  const nearCastle = 1 - sstep(60, 110, Math.hypot(x - CASTLE.x, z - CASTLE.z));
  c = mix3(c, rock, clamp(sstep(1.15, 1.6, s + n * 0.3) * (1 - nearCastle * 0.8) + sstep(340, 440, h + n * 60) * 0.7));
  // scattered vegetation clinging to steep faces
  c = mix3(c, [0.16, 0.28, 0.11], sstep(0.62, 0.72, fbm(x / 45, z / 45, 3, 83)) * (1 - sstep(330, 400, h)) * 0.8);
  const snowLine = 430 - n * 70;
  c = mix3(c, [0.93, 0.95, 0.98], sstep(snowLine, snowLine + 40, h) * (1 - sstep(1.1, 1.5, s)));
  c = mix3(c, [0.76, 0.70, 0.52], 1 - sstep(0.5, 3.5, h));       // sand banks
  c = mix3(c, [0.36, 0.32, 0.25], 1 - sstep(-2, 0.4, h));        // mud
  if (opts.road !== false) c = mix3(c, [0.40, 0.40, 0.42], roadMaskAt(x, z));
  return c;
}
// Coherent forest patches (shared by ground colour and tree density).
export function forestAt(x, z, h) {
  const f = fbm(x / 160 + 7.3, z / 160 - 2.1, 4, 61);
  return sstep(0.44, 0.56, f) * (1 - sstep(300, 380, h)) * sstep(3, 12, h);
}
function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

// Terrain geometry with given resolution over a square region.
export function terrainGeometry(hf, segs, { size = WORLD, cx = 0, cz = 0, colors = true, colorFn = null, nonIndexed = false } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, 0, cz);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const base = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = hf.at(x, z);
    pos.setY(i, h);
    base[i] = h;
    if (colors) {
      const c = colorFn ? colorFn(x, z, h) : groundColor(hf, x, z, h);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
  }
  if (colors) {
    const ca = new THREE.BufferAttribute(col, 3);
    geo.setAttribute('color', ca);
  }
  geo.setAttribute('baseY', new THREE.BufferAttribute(base, 1));
  let g = geo;
  if (nonIndexed) g = geo.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

// Colour attribute values are sRGB; convert to linear for lit materials.
export function linearizeColors(geo) {
  const c = geo.attributes.color;
  for (let i = 0; i < c.array.length; i++) c.array[i] = srgbToLinear(c.array[i]);
  c.needsUpdate = true;
}
export function srgbToLinear(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }

// Scatter points (trees) with rules; deterministic.
export function scatter(hf, count, { seed = 1, region = null, minH = 4, maxH = 330, maxSlope = 0.55, avoidWater = 6, avoidRoad = true, density = null } = {}) {
  const rnd = mulberry32(seed);
  const out = [];
  let tries = 0;
  while (out.length < count && tries < count * 40) {
    tries++;
    let x, z;
    if (region) { x = region.x + (rnd() * 2 - 1) * region.r; z = region.z + (rnd() * 2 - 1) * region.r; }
    else { x = (rnd() * 2 - 1) * HALF * 0.95; z = (rnd() * 2 - 1) * HALF * 0.95; }
    const h = hf.at(x, z);
    if (h < minH || h > maxH) continue;
    if (hf.slope(x, z) > maxSlope) continue;
    if (avoidRoad && roadMaskAt(x, z) > 0.01) continue;
    if (Math.abs(x - valleyX(z)) < avoidWater + 12 && z > -1100) continue;
    if (Math.hypot(x - CASTLE.x, z - CASTLE.z) < 70) continue;
    const dens = density ? density(x, z, h) : (0.06 + forestAt(x, z, h) * 0.94);
    if (rnd() > dens) continue;
    out.push({ x, z, h, s: 0.7 + rnd() * 0.6, r: rnd() * Math.PI * 2, k: rnd() });
  }
  return out;
}

// ---------- procedural textures ----------
export function noiseTexture(size, fn, { nearest = false, repeat = true, srgb = true } = {}) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, gg, b, a = 1] = fn(x, y, size);
    const i = (y * size + x) * 4;
    img.data[i] = clamp(r) * 255; img.data[i + 1] = clamp(gg) * 255; img.data[i + 2] = clamp(b) * 255; img.data[i + 3] = clamp(a) * 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (nearest) { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
  else { tex.anisotropy = 8; }
  return tex;
}

// Tileable fbm (wrap by sampling on a torus-like domain via periodic blend)
export function tileFbm(x, y, size, scale, oct, seed) {
  const fx = x / size, fy = y / size;
  const a = fbm(x / scale, y / scale, oct, seed);
  const b = fbm((x - size) / scale, y / scale, oct, seed);
  const c = fbm(x / scale, (y - size) / scale, oct, seed);
  const d = fbm((x - size) / scale, (y - size) / scale, oct, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
