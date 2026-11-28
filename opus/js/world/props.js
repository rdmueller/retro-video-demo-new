// Props shared by all 3D eras: the hover-glider, the castle, trees,
// clouds and the pixel sprites of the Mode 7 era.
import * as THREE from 'three';
import { makeCanvas, mulberry32, clamp, lerp } from '../util.js';
import { srgbToLinear } from './terrain.js';

// ---------- geometry helpers ----------
export function colorize(geo, rgb, linear = true) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  const v = linear ? rgb.map(srgbToLinear) : rgb;
  for (let i = 0; i < n; i++) { c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

export function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const p of parts) total += p.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'uv']) {
    const size = name === 'uv' ? 2 : 3;
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const p of parts) {
      const a = p.attributes[name];
      if (a) arr.set(a.array.subarray(0, a.count * size), o);
      else if (name === 'color') arr.fill(1, o, o + p.attributes.position.count * size);
      o += p.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

// ---------- hover-glider ----------
// detail: 0 = 1993 flat polygons, 1 = 1996, 2 = modern
export function craftGeometry(detail = 2) {
  const parts = [];
  const seg = detail === 0 ? 4 : detail === 1 ? 6 : 16;
  const white = [0.92, 0.93, 0.95], red = [0.85, 0.12, 0.10], dark = [0.12, 0.13, 0.16], blue = [0.15, 0.35, 0.85], glass = [0.25, 0.65, 0.95];
  // fuselage: stretched cone (nose forward = -z)
  const body = new THREE.ConeGeometry(0.9, 6, seg, 1);
  body.rotateX(-Math.PI / 2); body.scale(1, 0.55, 1);
  parts.push(colorize(body, white));
  const tail = new THREE.CylinderGeometry(0.9, 0.6, 1.6, seg, 1);
  tail.rotateX(Math.PI / 2); tail.scale(1, 0.55, 1); tail.translate(0, 0, 3.8);
  parts.push(colorize(tail, dark));
  // cockpit canopy
  const canopy = new THREE.SphereGeometry(0.62, seg, Math.max(2, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2);
  canopy.scale(1, 0.75, 2.0); canopy.translate(0, 0.32, -0.6);
  parts.push(colorize(canopy, glass));
  // swept wings (triangular prisms)
  const wing = (side) => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.6); s.lineTo(side * 4.6, 2.4); s.lineTo(side * 4.6, 3.1); s.lineTo(0, 2.6); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false });
    g.rotateX(Math.PI / 2); g.translate(0, 0.05, 0);
    return g;
  };
  parts.push(colorize(wing(1), white), colorize(wing(-1), white));
  // wing tips
  for (const side of [1, -1]) {
    const fin = new THREE.BoxGeometry(0.12, 0.9, 1.2);
    fin.translate(side * 4.6, 0.35, 2.8);
    parts.push(colorize(fin, red));
  }
  // stripes
  const stripe = new THREE.BoxGeometry(0.5, 0.06, 3.0); stripe.translate(0, 0.48, 1.0);
  parts.push(colorize(stripe, red));
  // engines
  for (const side of [1, -1]) {
    const eng = new THREE.CylinderGeometry(0.42, 0.5, 2.6, seg, 1);
    eng.rotateX(Math.PI / 2); eng.translate(side * 1.5, -0.05, 2.6);
    parts.push(colorize(eng, blue));
    const noz = new THREE.CylinderGeometry(0.32, 0.32, 0.1, seg, 1);
    noz.rotateX(Math.PI / 2); noz.translate(side * 1.5, -0.05, 3.95);
    parts.push(colorize(noz, [1.0, 0.75, 0.3]));
  }
  // tail fin
  const tf = new THREE.Shape(); tf.moveTo(0, 0); tf.lineTo(1.8, 0); tf.lineTo(2.2, 1.5); tf.lineTo(1.5, 1.5); tf.closePath();
  const tfg = new THREE.ExtrudeGeometry(tf, { depth: 0.1, bevelEnabled: false });
  tfg.rotateY(-Math.PI / 2); tfg.translate(0.05, 0.3, 2.4);
  parts.push(colorize(tfg, red));
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}

// ---------- castle ----------
export function castleGeometry(detail = 2) {
  const seg = detail === 0 ? 6 : detail === 1 ? 8 : 20;
  const stone = [0.62, 0.60, 0.56], stoneD = [0.48, 0.46, 0.43], roof = [0.55, 0.16, 0.12], roof2 = [0.20, 0.30, 0.58];
  const parts = [];
  const R = 22;
  // curtain walls
  for (let i = 0; i < 4; i++) {
    const w = new THREE.BoxGeometry(2 * R, 9, 2.4);
    w.translate(0, 4.5, R); w.rotateY((i * Math.PI) / 2);
    parts.push(colorize(w, stone));
    // battlements
    const n = detail === 0 ? 0 : detail === 1 ? 6 : 12;
    for (let k = 0; k < n; k++) {
      const b = new THREE.BoxGeometry(1.4, 1.4, 2.6);
      b.translate(-R + (k + 0.5) * (2 * R / n), 9.7, R); b.rotateY((i * Math.PI) / 2);
      parts.push(colorize(b, stone));
    }
  }
  // corner towers
  for (const [x, z] of [[R, R], [-R, R], [R, -R], [-R, -R]]) {
    const t = new THREE.CylinderGeometry(4, 4.4, 15, seg); t.translate(x, 7.5, z);
    parts.push(colorize(t, stoneD));
    const r = new THREE.ConeGeometry(5, 8, seg); r.translate(x, 19, z);
    parts.push(colorize(r, roof));
  }
  // keep
  const k = new THREE.BoxGeometry(16, 26, 16); k.translate(-3, 13, -3);
  parts.push(colorize(k, stone));
  const kr = new THREE.ConeGeometry(12, 12, 4); kr.rotateY(Math.PI / 4); kr.translate(-3, 32, -3);
  parts.push(colorize(kr, roof2));
  const spire = new THREE.CylinderGeometry(2.4, 2.6, 36, seg); spire.translate(8, 18, 8);
  parts.push(colorize(spire, stoneD));
  const sr = new THREE.ConeGeometry(3.4, 10, seg); sr.translate(8, 41, 8);
  parts.push(colorize(sr, roof));
  // gate
  const gate = new THREE.BoxGeometry(6, 7, 1.0); gate.translate(0, 3.5, R + 1.4);
  parts.push(colorize(gate, [0.25, 0.17, 0.10]));
  // foundation skirt down into the hill
  const base = new THREE.CylinderGeometry(R * 1.42, R * 1.6, 10, seg); base.translate(0, -4.6, 0);
  parts.push(colorize(base, stoneD));
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}

// ---------- trees ----------
export function treeGeometry(kind = 'pine', detail = 2) {
  const seg = detail === 0 ? 4 : detail === 1 ? 5 : 8;
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.25, 0.4, 3, Math.max(3, seg - 2)); trunk.translate(0, 1.5, 0);
  parts.push(colorize(trunk, [0.35, 0.24, 0.15]));
  if (kind === 'pine') {
    const layers = detail === 0 ? 1 : 3;
    for (let i = 0; i < layers; i++) {
      const r = 3.0 - i * 0.7, h = layers === 1 ? 9 : 5;
      const c = new THREE.ConeGeometry(r, h, seg); c.translate(0, 3 + i * 2.6 + h / 2 - (layers === 1 ? 1 : 0), 0);
      parts.push(colorize(c, [0.09 + i * 0.03, 0.24 + i * 0.04, 0.12]));
    }
  } else {
    const det = detail === 0 ? 0 : detail === 1 ? 0 : 1;
    const crown = new THREE.IcosahedronGeometry(3.2, det); crown.scale(1, 0.9, 1); crown.translate(0, 5.5, 0);
    parts.push(colorize(crown, [0.19, 0.36, 0.12]));
    if (detail >= 1) {
      const c2 = new THREE.IcosahedronGeometry(2.2, det); c2.translate(1.4, 6.8, 0.6);
      parts.push(colorize(c2, [0.24, 0.42, 0.14]));
    }
  }
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}

// Per-vertex wobble so leafy crowns look less like perfect primitives.
export function jitterGeometry(geo, amount, seed = 3) {
  const rnd = mulberry32(seed);
  const p = geo.attributes.position;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 3.2) continue;
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let d = map.get(key);
    if (!d) { d = [(rnd() - 0.5) * amount, (rnd() - 0.5) * amount, (rnd() - 0.5) * amount]; map.set(key, d); }
    p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

export function instancedTrees(geo, material, pts, { scale = 1, shadows = false } = {}) {
  const m = new THREE.InstancedMesh(geo, material, pts.length);
  const d = new THREE.Object3D();
  pts.forEach((p, i) => {
    d.position.set(p.x, p.h - 0.3, p.z);
    d.rotation.set(0, p.r, 0);
    const s = p.s * scale;
    d.scale.set(s, s * (0.9 + p.k * 0.3), s);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  });
  m.castShadow = shadows; m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

// ---------- canvas sprites ----------
export function pixelSprite(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = rows[y][x]; if (pal[k]) { g.fillStyle = pal[k]; g.fillRect(x, y, 1, 1); } }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

// Hover racer seen from behind (Mode 7 kart), 32x20
export const KART = [
  '...........kkkkkkkkkk...........',
  '.........kkwwwwwwwwwwkk.........',
  '........kwwccccccccccwwk........',
  '.......kwwccbbccccbbccwwk.......',
  '......kwwwwwwwwwwwwwwwwwwk......',
  '.....krrwwwwwwwwwwwwwwwwrrk.....',
  'kkkkkrrrrwwwwwwwwwwwwwwrrrrkkkkk',
  'kwwwwwwwwwwwrrrrrrrrwwwwwwwwwwwk',
  'kwwwwwwwwwwrrrrrrrrrrwwwwwwwwwwk',
  'kdddddwwwwwwwwwwwwwwwwwwwwdddddk',
  '.kkkkkdddddddddddddddddddkkkkkk.',
  '....kbbbbbkdddddddddddkbbbbbk...',
  '....kbooobkkkkkkkkkkkkkbooobk...',
  '....kbOOObk...........kbOOObk...',
  '....kbooobk...........kbooobk...',
  '.....kkkkk.............kkkkk....',
  '................................',
  '.....yy..................yy.....',
  '......y..................y......',
  '................................',
];
export const KART_PAL = (main) => ({ k: '#101018', w: main[0], d: main[1], r: main[2], c: '#40d8ff', b: '#3050a0', o: '#ff9a30', O: '#fff2a0', y: '#ffe060' });

export const TREE_SPRITE = [
  '.......kk.......', '......kggk......', '.....kgGggk.....', '....kgGGgggk....', '.....kgggggk....', '....kgGgggggk...',
  '...kgGGggggggk..', '....kggggggggk..', '...kgGgggggggggk', '..kgGGggggggggk.', '...kggggggggggk.', '..kgggggggggggk.',
  '...kkkkkbbkkkkk.', '.......kbbk.....', '.......kbbk.....', '......kkkkkk....',
];
export const TREE_PAL = { k: '#0a2a14', g: '#2a8a3a', G: '#7ad85a', b: '#6a3a1a' };

// Soft cloud texture
export function cloudTexture(seed = 1) {
  const S = 256;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  const rnd = mulberry32(seed);
  for (let i = 0; i < 26; i++) {
    const x = S / 2 + (rnd() - 0.5) * S * 0.55, y = S / 2 + (rnd() - 0.5) * S * 0.25 + 10;
    const r = 30 + rnd() * 50;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner); grd.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.5)')); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function ringTexture(size = 128, width = 0.08) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, size * (0.5 - width * 2), size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Smooth Hermite interpolation through non-uniform keyframes [{t, v:[x,y,z]}]
export function hermiteKeys(keys, t, out) {
  if (t <= keys[0].t) { out.set(...keys[0].v); return out; }
  const n = keys.length;
  if (t >= keys[n - 1].t) { out.set(...keys[n - 1].v); return out; }
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const dt = k2.t - k1.t;
  const u = (t - k1.t) / dt;
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const r = [0, 0, 0];
  for (let d = 0; d < 3; d++) {
    const m1 = (k2.v[d] - k0.v[d]) / Math.max(1e-3, k2.t - k0.t) * dt;
    const m2 = (k3.v[d] - k1.v[d]) / Math.max(1e-3, k3.t - k1.t) * dt;
    r[d] = h00 * k1.v[d] + h10 * m1 + h01 * k2.v[d] + h11 * m2;
  }
  out.set(r[0], r[1], r[2]);
  return out;
}
