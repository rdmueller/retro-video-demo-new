// Things that live in the 3D world: the hero (a jointed figure in three
// levels of detail), the glider, the far tower, tree textures and the
// low-resolution terrain meshes of 1996 and 2001.
import * as THREE from 'three';
import { rng, clamp, lerp, sstep, fbm, vnoise, makeCanvas } from '../../lib/util.js';
import { SIZE, HALF, heightAt, TRAIL, TOWER, DOOR } from './terrain.js';

const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const LIN = (r, g, b) => [lin(r), lin(g), lin(b)];
const C = { white: LIN(0.93, 0.95, 0.98), blue: LIN(0.18, 0.45, 0.87), red: LIN(0.87, 0.23, 0.23), boot: LIN(0.52, 0.28, 0.12), dark: LIN(0.1, 0.1, 0.14), sail: LIN(0.95, 0.93, 0.88), stone: LIN(0.55, 0.53, 0.5), stoneD: LIN(0.38, 0.37, 0.36), roof: LIN(0.2, 0.3, 0.5), glowC: [1, 0.85, 0.5] };

export function paint(geo, rgb) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = rgb[0]; a[i * 3 + 1] = rgb[1]; a[i * 3 + 2] = rgb[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
export function merge(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0; for (const p of parts) total += p.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) {
    const arr = new Float32Array(total * size); let o = 0;
    for (const p of parts) { const a = p.attributes[name]; if (a) arr.set(a.array.subarray(0, a.count * size), o); else if (name === 'color') arr.fill(1, o, o + p.attributes.position.count * size); o += p.attributes.position.count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

// ------------------------------------------------------------------ hero
// style: 'box' (1996), 'low' (2001), 'smooth' (today). Forward is +Z.
export function buildHero(style, mats) {
  const limb = (len, r, col) => {
    let g;
    if (style === 'box') g = new THREE.BoxGeometry(r * 1.9, len, r * 1.9);
    else if (style === 'low') g = new THREE.CylinderGeometry(r, r * 0.85, len, 7);
    else g = new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 4, 12);
    g.translate(0, -len / 2, 0);
    return paint(g, col);
  };
  const mesh = (g, m = mats.body) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
  const root = new THREE.Group(), body = new THREE.Group();
  body.position.y = 0.82;
  root.add(body);
  // torso
  let tg;
  if (style === 'box') tg = new THREE.BoxGeometry(0.46, 0.56, 0.3);
  else if (style === 'low') tg = new THREE.CylinderGeometry(0.22, 0.26, 0.56, 8);
  else tg = new THREE.CapsuleGeometry(0.23, 0.2, 5, 14);
  tg.translate(0, 0.32, 0);
  const torso = mesh(paint(tg, C.blue));
  // the head: the dot
  const hg = style === 'box' ? new THREE.IcosahedronGeometry(0.29, 0) : new THREE.SphereGeometry(0.29, style === 'low' ? 10 : 28, style === 'low' ? 8 : 20);
  const head = mesh(paint(hg, C.white), mats.head || mats.body);
  head.position.y = 0.86;
  // eyes
  const eg = paint(new THREE.BoxGeometry(0.05, 0.1, 0.04), C.dark);
  const eyeL = mesh(eg), eyeR = mesh(eg);
  eyeL.position.set(-0.09, 0.02, 0.27); eyeR.position.set(0.09, 0.02, 0.27);
  head.add(eyeL, eyeR);
  // scarf collar + cape
  const collar = mesh(paint(style === 'box' ? new THREE.BoxGeometry(0.5, 0.1, 0.36) : new THREE.CylinderGeometry(0.25, 0.27, 0.1, 10), C.red));
  collar.position.y = 0.6;
  const cg = new THREE.PlaneGeometry(0.5, 1.0, style === 'smooth' ? 4 : 1, style === 'smooth' ? 8 : 1);
  { const uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
  cg.translate(0, -0.5, 0);
  const cape = mesh(paint(cg, C.red), mats.cape || mats.body);
  cape.position.set(0, 0.6, -0.2); cape.rotation.x = 0.35;
  body.add(torso, head, collar, cape);
  const mkArm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.3, 0.52, 0);
    const up = mesh(limb(0.3, 0.075, C.blue)), el = new THREE.Group(); el.position.y = -0.3;
    const lo = mesh(limb(0.28, 0.065, C.blue));
    const hand = mesh(paint(style === 'box' ? new THREE.BoxGeometry(0.13, 0.13, 0.13) : new THREE.SphereGeometry(0.08, 8, 6), C.white)); hand.position.y = -0.31;
    el.add(lo, hand); sh.add(up, el); body.add(sh);
    return { sh, el };
  };
  const mkLeg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.12, 0.02, 0);
    const up = mesh(limb(0.4, 0.1, C.blue)), kn = new THREE.Group(); kn.position.y = -0.4;
    const lo = mesh(limb(0.36, 0.085, C.blue));
    const foot = mesh(paint(new THREE.BoxGeometry(0.16, 0.1, 0.3), C.boot)); foot.position.set(0, -0.39, 0.06);
    kn.add(lo, foot); hip.add(up, kn); body.add(hip);
    return { hip, kn };
  };
  const armL = mkArm(-1), armR = mkArm(1), legL = mkLeg(-1), legR = mkLeg(1);
  // the glider: a delta wing with an A-frame
  const gl = new THREE.Group();
  {
    const v = [], col = [];
    const tri = (a, b, c, k) => { for (const p of [a, b, c]) { v.push(...p); col.push(...k); } };
    const nose = [0, 0.1, 1.5], tail = [0, 0, -0.9], L = [-2.7, 0.28, -0.7], R = [2.7, 0.28, -0.7], mL = [-1.2, 0.16, -0.85], mR = [1.2, 0.16, -0.85];
    tri(nose, mL, L, C.red); tri(nose, tail, mL, C.sail); tri(nose, mR, tail, C.sail); tri(nose, R, mR, C.red);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
    g.computeVertexNormals();
    const wing = mesh(g, mats.wing || mats.body);
    const bar = (x0, y0, z0, x1, y1, z1) => { const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0); const b = mesh(paint(new THREE.BoxGeometry(0.04, len, 0.04), C.dark)); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.lookAt(x1, y1, z1); b.rotateX(Math.PI / 2); return b; };
    gl.add(wing, bar(0, 0.1, 0.2, -0.55, -0.95, 0.3), bar(0, 0.1, 0.2, 0.55, -0.95, 0.3), bar(-0.55, -0.95, 0.3, 0.55, -0.95, 0.3), bar(0, 0.1, 1.5, 0, 0, -0.9));
  }
  gl.position.y = 1.9;
  root.add(gl);
  const rig = { root, body, head, cape, armL, armR, legL, legR, glider: gl };
  // pose: run 0..1, glide 0..1, phase = running cycle (radians)
  rig.pose = (phase, run, glide, t) => {
    const s = Math.sin(phase), c = Math.cos(phase);
    const g = glide, r = run * (1 - g);
    body.rotation.x = 0.16 * r + 1.28 * g;
    body.position.y = 0.82 + Math.abs(s) * 0.07 * r + g * 0.25;
    legL.hip.rotation.x = -s * 0.95 * r + 0.12 * g; legR.hip.rotation.x = s * 0.95 * r + 0.2 * g;
    legL.kn.rotation.x = Math.max(0, -c) * 1.4 * r + 0.15 * g; legR.kn.rotation.x = Math.max(0, c) * 1.4 * r + 0.3 * g;
    armL.sh.rotation.x = s * 0.9 * r - 2.75 * g; armR.sh.rotation.x = -s * 0.9 * r - 2.75 * g;
    armL.sh.rotation.z = -0.1 - 0.25 * g; armR.sh.rotation.z = 0.1 + 0.25 * g;
    armL.el.rotation.x = -0.5 * r - 0.25 * g; armR.el.rotation.x = -0.5 * r - 0.25 * g;
    head.rotation.x = -0.95 * g + Math.sin(t * 0.6) * 0.04 * (1 - r) * (1 - g);
    head.rotation.y = Math.sin(t * 0.37) * 0.12 * (1 - r) * (1 - g);
    cape.rotation.x = 0.3 + 0.5 * r - 0.15 * g;
    gl.visible = g > 0.02; gl.scale.setScalar(Math.max(0.001, g));
  };
  return rig;
}

// ------------------------------------------------------------------ tower, door, chips
export function towerGeometry(seg = 16) {
  const parts = [];
  const cyl = (rt, rb, h, y, col, s = seg) => { const g = new THREE.CylinderGeometry(rt, rb, h, s); g.translate(0, y + h / 2, 0); parts.push(paint(g, col)); };
  cyl(8, 11, 26, -6, C.stoneD);
  cyl(5.2, 7.2, 70, 20, C.stone);
  cyl(7.4, 5.4, 6, 90, C.stoneD);
  cyl(7.6, 7.6, 3, 96, C.stone);
  const cone = new THREE.ConeGeometry(6.8, 26, seg); cone.translate(0, 99 + 13, 0); parts.push(paint(cone, C.roof));
  const g = merge(parts); g.computeVertexNormals();
  return g;
}
export function doorGeometry() {
  const parts = [];
  const box = (w, h, d, x, y, z, col) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(paint(g, col)); };
  box(1.4, 4.6, 1.6, -2.0, 2.3, 0, C.stone); box(1.4, 4.6, 1.6, 2.0, 2.3, 0, C.stone); box(5.6, 1.3, 1.8, 0, 5.2, 0, C.stoneD);
  box(2.8, 4.6, 0.3, 0, 2.3, -0.7, [0.004, 0.004, 0.006]);
  const g = merge(parts); g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ textures
export function noiseTexture() {
  const R = rng(99), d = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < d.length; i++) d[i] = Math.floor(R() * 256);
  const t = new THREE.DataTexture(d, 256, 256, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
// conifer (left half) and broadleaf tree (right half)
export function treeAtlas(size = 256) {
  const c = makeCanvas(size * 2, size), g = c.getContext('2d');
  const R = rng(7), S = size / 256;
  g.fillStyle = '#4a3220'; g.fillRect(122 * S, 200 * S, 12 * S, 56 * S);
  for (let i = 0; i < 260; i++) {
    const k = Math.pow(R(), 0.8);                      // 0 top .. 1 bottom
    const y = (14 + k * 205) * S, half = (6 + k * 78) * S;
    const x = 128 * S + (R() * 2 - 1) * half, w = (10 + R() * 16 + k * 10) * S, h = (12 + R() * 14) * S;
    const edge = Math.abs(x - 128 * S) / half;
    const l = 0.55 + R() * 0.45 - edge * 0.12 - k * 0.12;
    g.fillStyle = `rgb(${Math.round(38 * l)},${Math.round(96 * l)},${Math.round(44 * l)})`;
    g.beginPath(); g.moveTo(x, y - h * 0.5); g.lineTo(x + w * 0.55, y + h * 0.5); g.lineTo(x, y + h * 0.3); g.lineTo(x - w * 0.55, y + h * 0.5); g.closePath(); g.fill();
  }
  g.fillStyle = '#4a3220'; g.fillRect((256 + 120) * S, 170 * S, 16 * S, 86 * S);
  for (let i = 0; i < 90; i++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R());
    const x = (256 + 128 + Math.cos(a) * rr * 92) * S, y = (112 + Math.sin(a) * rr * 80) * S, r = (16 + R() * 20) * S;
    const l = 0.5 + R() * 0.4 + (1 - (y / S) / 200) * 0.3;
    g.fillStyle = `rgb(${Math.round(64 * l)},${Math.round(110 * l)},${Math.round(40 * l)})`;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // crisp alpha
  const im = g.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 100 ? 255 : 0;
  g.putImageData(im, 0, 0);
  return c;
}
export function canvasTex(c, { nearest = false, repeat = false, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  else if (!mip) { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function shrink(src, w, h) { const c = makeCanvas(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, w, h); return c; }

// 2x2 tile atlas for 1996: grass, trail, rock, sand
export function tileAtlas96() {
  const S = 32, c = makeCanvas(S * 2, S * 2), g = c.getContext('2d');
  const tile = (tx, ty, fn) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [r, gg, b] = fn(x, y); g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect(tx * S + x, ty * S + y, 1, 1); } };
  const q = (v) => Math.round(v / 16) * 16;
  tile(0, 0, (x, y) => { const n = vnoise(x / 3, y / 3, 1) * 0.6 + vnoise(x / 1.3, y / 1.3, 2) * 0.4; return [q(50 + n * 60), q(110 + n * 80), q(40 + n * 40)]; });
  tile(1, 0, (x, y) => { const n = vnoise(x / 3, y / 3, 3) * 0.6 + vnoise(x / 1.5, y / 1.5, 4) * 0.4; return [q(120 + n * 70), q(90 + n * 60), q(55 + n * 40)]; });
  tile(0, 1, (x, y) => { const n = vnoise(x / 5, y / 2, 5) * 0.7 + vnoise(x / 1.5, y / 1.5, 6) * 0.3; return [q(95 + n * 80), q(90 + n * 78), q(88 + n * 76)]; });
  tile(1, 1, (x, y) => { const n = vnoise(x / 3, y / 3, 7); return [q(170 + n * 50), q(150 + n * 45), q(100 + n * 40)]; });
  return c;
}

// ------------------------------------------------------------------ retro terrains
// Sun light baked per vertex, the way lighting was "pre-computed" back then.
function bakedLight(land, x, z, sun, amb) {
  const e = 4;
  const nx = land.at(x - e, z) - land.at(x + e, z), nz = land.at(x, z - e) - land.at(x, z + e), ny = 2 * e;
  const l = Math.hypot(nx, ny, nz);
  const ndl = Math.max(0, (nx * sun[0] + ny * sun[1] + nz * sun[2]) / l);
  return amb + (1 - amb) * ndl * 1.15;
}
function trailD(x, z) {
  let best = 1e9;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const ax = TRAIL[i][0], az = TRAIL[i][1], bx = TRAIL[i + 1][0] - ax, bz = TRAIL[i + 1][1] - az;
    const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
  }
  return best;
}
// 1996: every quad carries one tile of the atlas
export function terrain96(land, cx, cz, half, cell, sun) {
  const n = Math.round((half * 2) / cell);
  const pos = [], uv = [], col = [];
  const e = 0.5 / 64;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = cx - half + i * cell, z0 = cz - half + j * cell, x1 = x0 + cell, z1 = z0 + cell;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, h = land.at(mx, mz), sl = land.slopeAt(mx, mz);
    const tile = trailD(mx, mz) < 4.5 ? [1, 0] : sl > 0.6 ? [0, 1] : h < 3 ? [1, 1] : [0, 0];
    const u0 = tile[0] / 2 + e, u1 = (tile[0] + 1) / 2 - e, v0 = 1 - (tile[1] + 1) / 2 + e, v1 = 1 - tile[1] / 2 - e;
    const P = [[x0, z0, u0, v1], [x1, z0, u1, v1], [x1, z1, u1, v0], [x0, z1, u0, v0]];
    for (const k of [0, 3, 1, 1, 3, 2]) {
      const [x, z, u, v] = P[k];
      pos.push(x, land.at(x, z), z); uv.push(u, v);
      const l = bakedLight(land, x, z, sun, 0.42);
      col.push(l, l, l * 0.98);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  return g;
}
// 2001: a smoother mesh, colour per vertex, one detail texture on top
export function terrain01(land, cx, cz, half, segs, sun) {
  const g = new THREE.PlaneGeometry(half * 2, half * 2, segs, segs);
  g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = land.at(x, z);
    p.setY(i, h);
    uv.setXY(i, x / 7, z / 7);
    const sl = land.slopeAt(x, z), f = land.auxAt(x, z, 3), n = fbm(x / 60, z / 60, 3, 5);
    let c = [lerp(0.30, 0.48, n), lerp(0.50, 0.62, n), 0.2];
    c = c.map((v, k) => lerp(v, [0.16, 0.3, 0.13][k], f * 0.8));
    const rk = sstep(0.5, 0.85, sl);
    c = c.map((v, k) => lerp(v, [0.5, 0.47, 0.43][k], rk));
    const sn = sstep(500, 600, h); c = c.map((v, k) => lerp(v, [0.95, 0.96, 1.0][k], sn));
    const sa = 1 - sstep(1, 5, h); c = c.map((v, k) => lerp(v, [0.72, 0.64, 0.45][k], sa));
    const tr = 1 - sstep(3.5, 6, trailD(x, z)); c = c.map((v, k) => lerp(v, [0.55, 0.43, 0.3][k], tr));
    const l = bakedLight(land, x, z, sun, 0.4) * (0.75 + 0.25 * land.auxAt(x, z, 2));
    col[i * 3] = lin(c[0]) * l * 1.5; col[i * 3 + 1] = lin(c[1]) * l * 1.5; col[i * 3 + 2] = lin(c[2]) * l * 1.5;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// today: a warped grid, dense around the cliff and coarse towards the horizon
export function terrainModern(land, cx, cz, n = 560, a = 0.1) {
  const S = 4700;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * n * 3);
  const w = (u) => S * (a * u + (1 - a) * u * u * u);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = cx + w((i / (n - 1)) * 2 - 1), z = cz + w((j / (n - 1)) * 2 - 1), k = (j * n + i) * 3;
    const near = Math.hypot(x - cx, z - cz) < 420;
    pos[k] = x; pos[k + 1] = near ? heightAt(x, z) : land.at(clamp(x, -HALF + 8, HALF - 8), clamp(z, -HALF + 8, HALF - 8)); pos[k + 2] = z;
  }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let o = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const p0 = j * n + i; idx[o++] = p0; idx[o++] = p0 + n; idx[o++] = p0 + 1; idx[o++] = p0 + 1; idx[o++] = p0 + n; idx[o++] = p0 + n + 1; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

export function quadGeometry() {
  const g = new THREE.PlaneGeometry(1, 1);
  return g;
}
export function bladeGeometry() {
  const w = 0.06;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.8, 0.35, 0, w * 0.8, 0.35, 0, -w * 0.5, 0.7, 0, w * 0.5, 0.7, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
  return g;
}
export { C };
