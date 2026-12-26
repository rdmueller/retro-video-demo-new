// Two more places with depth: the library of things and the road with a sign and a speed camera. Folded paper, like the boats.
// Everything stands where the pose says, so it can run backwards as well.
import * as THREE from '../../vendor/three.module.min.js';
import { rand, lerp, ease, clamp } from './engine.js';

const INK = 0x0e2a2f, PAPER = 0xf6faf9, GREY = 0xc3d2cf, TEAL = 0x2f7076, RED = 0xc42a17, STEEL = 0x9db7b8;
const mats = {}, mat = (c, o = {}) => (mats[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true, ...o }));
const mesh = (geo, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o) => { const m = new THREE.Mesh(geo, mat(c, o)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, c, ...at) => mesh(new THREE.BoxGeometry(w, h, d), c, ...at), rod = (r, l, c, ...at) => mesh(new THREE.CylinderGeometry(r, r, l, 14), c, ...at);
const group = (...m) => { const g = new THREE.Group(); for (const x of m) g.add(x); return g; };
const cut = (pts, d, c, ...at) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return mesh(g, c, ...at); };
const hoop = (R, r, c, arc, ...at) => mesh(new THREE.TorusGeometry(R, r, 8, 24, arc), c, ...at);

// ------------------------------------------------------------------ the things
export function chainsaw() {
  const g = group(cut([[-0.46, 0], [0.3, 0], [0.36, 0.12], [0.3, 0.34], [-0.1, 0.42], [-0.46, 0.34]], 0.3, RED), rod(0.13, 0.06, INK, 0.02, 0.18, 0.18, Math.PI / 2), hoop(0.24, 0.035, INK, Math.PI, 0.06, 0.38, 0, 0, Math.PI / 2, 0), hoop(0.17, 0.038, INK, Math.PI, -0.46, 0.2, 0, 0, 0, Math.PI / 2));
  const bar = cut([[0.3, 0.08], [1.3, 0.08], [1.38, 0.13], [1.38, 0.2], [1.3, 0.25], [0.3, 0.25]], 0.04, GREY); g.add(bar); const teeth = []; for (let i = 0; i < 15; i++) for (const y of [0.05, 0.28]) teeth.push(box(0.035, 0.035, 0.05, INK, 0.36 + i * 0.066, y, 0)); g.add(...teeth);
  g.userData.brake = box(0.035, 0.2, 0.34, INK, 0.29, 0.52, 0, 0, 0, -0.25); g.add(g.userData.brake); return g;
}
const drill = () => group(rod(0.13, 0.62, PAPER, -0.02, 0.62, 0, 0, 0, Math.PI / 2), rod(0.08, 0.16, INK, 0.36, 0.62, 0, 0, 0, Math.PI / 2), rod(0.022, 0.44, STEEL, 0.64, 0.62, 0, 0, 0, Math.PI / 2), box(0.13, 0.42, 0.12, PAPER, -0.16, 0.36, 0, 0, 0, -0.16), box(0.34, 0.16, 0.22, TEAL, -0.14, 0.09));
const projector = () => group(box(0.92, 0.34, 0.66, PAPER, 0, 0.23), rod(0.13, 0.1, INK, 0.2, 0.25, 0.36, Math.PI / 2), rod(0.09, 0.12, STEEL, 0.2, 0.25, 0.37, Math.PI / 2), ...[0, 1, 2, 3].map((i) => box(0.05, 0.16, 0.02, GREY, -0.34 + i * 0.09, 0.24, 0.335)), box(0.1, 0.06, 0.1, INK, -0.34, 0.03, 0.2), box(0.1, 0.06, 0.1, INK, 0.34, 0.03, 0.2));
const sewing = () => group(box(0.98, 0.12, 0.4, PAPER, 0, 0.06), cut([[0.22, 0.1], [0.44, 0.1], [0.46, 0.66], [-0.4, 0.66], [-0.42, 0.42], [-0.28, 0.42], [-0.26, 0.5], [0.2, 0.5]], 0.2, PAPER), rod(0.012, 0.24, INK, -0.34, 0.3, 0), rod(0.12, 0.05, TEAL, 0.5, 0.5, 0, 0, 0, Math.PI / 2), rod(0.05, 0.14, RED, 0.1, 0.76, 0));
const bike = () => { const w = (x) => group(hoop(0.42, 0.03, INK, Math.PI * 2, x, 0.45, 0), rod(0.05, 0.06, STEEL, x, 0.45, 0, Math.PI / 2)), p = (a, b, c = TEAL) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = rod(0.028, A.distanceTo(B), c); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return m; }; return group(w(-0.85), w(1.35), p([-0.85, 0.45, 0], [-0.25, 0.4, 0]), p([-0.25, 0.4, 0], [-0.45, 1.05, 0]), p([-0.85, 0.45, 0], [-0.42, 0.95, 0]), p([-0.25, 0.4, 0], [0.4, 0.95, 0]), p([-0.42, 0.95, 0], [0.4, 0.95, 0]), p([0.4, 0.45, 0], [0.4, 1.25, 0]), p([0.4, 0.45, 0], [1.35, 0.45, 0]), p([0.4, 1.25, -0.25], [0.4, 1.25, 0.25], INK), box(0.3, 0.06, 0.16, INK, -0.46, 1.09), cut([[0.42, 0.5], [1.1, 0.5], [1.2, 0.95], [0.42, 0.95]], 0.55, PAPER)); };
const toolbox = () => group(box(0.72, 0.3, 0.36, TEAL, 0, 0.15), box(0.72, 0.05, 0.36, INK, 0, 0.32), hoop(0.16, 0.025, INK, Math.PI, 0, 0.34, 0));
const lamp = () => group(rod(0.16, 0.04, INK, 0, 0.02), rod(0.018, 0.7, INK, 0, 0.37), mesh(new THREE.ConeGeometry(0.17, 0.2, 16, 1, true), PAPER, 0.08, 0.74, 0, 0, 0, 0.5, { side: THREE.DoubleSide }));
const pot = () => group(rod(0.24, 0.42, PAPER, 0, 0.21), rod(0.25, 0.04, INK, 0, 0.44), hoop(0.1, 0.02, INK, Math.PI, 0, 0.46, 0));
const person = (c) => group(mesh(new THREE.CylinderGeometry(0.2, 0.36, 1.15, 7), c, 0, 0.6), mesh(new THREE.IcosahedronGeometry(0.21, 1), PAPER, 0, 1.42), box(0.09, 0.62, 0.11, c, 0.27, 0.82, 0.12, -0.5, 0, 0.2), box(0.09, 0.62, 0.11, c, -0.27, 0.82, 0.12, -0.5, 0, -0.2));

// ------------------------------------------------------------------ the library of things
// one shelf with four columns and three rows, the counter on the right, the warden's bench on the left
export const SLOT = (c, r) => [-1.95 + c * 1.3, 0.3 + r * 1.16, -2.1], COUNTER = [2.9, 1.12, 0.55], BENCH = [-3.9, 0.92, 0.5], HOME = [0.42, 1.46, -2.0];
const COLS = 4, ROWS = 3, STOCK = [[pot, 0, 0], [toolbox, 1, 0], [drill, 0, 1], [projector, 1, 1], [sewing, 3, 1], [lamp, 1, 2], [toolbox, 2, 2], [drill, 3, 2], [projector, 2, 0], [pot, 3, 0], [sewing, 0, 2]];
export class Library {
  constructor(scene) {
    const g = (this.g = new THREE.Group()); g.visible = false; scene.add(g); const floor = mesh(new THREE.PlaneGeometry(90, 60), 0xdfe8e6, 0, 0, 0, -Math.PI / 2); floor.castShadow = false; g.add(floor); this.floor = floor;
    for (let c = 0; c <= COLS; c++) g.add(box(0.07, 3.66, 0.86, PAPER, -2.6 + c * 1.3, 1.95, -2.1)); for (let r = 0; r <= ROWS; r++) g.add(box(5.27, 0.07, 0.86, PAPER, 0, 0.26 + r * 1.16, -2.1)); g.add(box(5.2, 3.5, 0.04, 0xa9c3c0, 0, 1.95, -2.55)); for (const x of [-2.6, 2.6]) g.add(box(0.07, 0.3, 0.86, PAPER, x, 0.12, -2.1));
    this.stock = STOCK.map(([f, c, r], i) => { const m = f(), [x, y, z] = SLOT(c, r); m.position.set(x, y, z); m.rotation.y = [0.25, -0.2, 0.5, -0.3, 0.2, 0.3, -0.4, 2.7, 0.2, 0.1, -0.35][i]; g.add(m); return m; }); this.bike = bike(); this.bike.position.set(5.6, 0, -1.7); this.bike.rotation.y = 0.35; g.add(this.bike);
    g.add(box(2.5, 1.0, 0.85, TEAL, 2.9, 0.5, 0.5), box(2.66, 0.1, 1.0, PAPER, 2.9, 1.06, 0.5)); const bench = group(box(1.9, 0.09, 0.9, PAPER, 0, 0.86), ...[[-0.86, -0.36], [0.86, -0.36], [-0.86, 0.36], [0.86, 0.36]].map(([x, z]) => box(0.08, 0.84, 0.08, INK, x, 0.42, z)), box(1.7, 0.05, 0.7, GREY, 0, 0.3)); bench.position.set(-3.9, 0, 0.5); g.add(bench);
    this.lamp = lamp(); this.lamp.position.set(-4.55, 0.91, 0.35); g.add(this.lamp); this.glow = new THREE.SpotLight(0xfff1d0, 0, 7, 0.7, 0.6, 1.2); this.glow.position.set(-4.4, 3.1, 0.7); this.glow.target.position.set(...BENCH); g.add(this.glow, this.glow.target);
    this.saw = chainsaw(); this.saw.scale.setScalar(0.74); g.add(this.saw); this.a = person(INK); this.a.position.set(3.2, 0, 1.85); this.a.rotation.y = Math.PI; g.add(this.a); this.w = person(TEAL); this.w.position.set(-3.75, 0, -0.5); g.add(this.w);
    // the shelf as it would look in a public library
    const r = rand(21), geo = new THREE.BoxGeometry(1, 1, 1), n = 150; this.books = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95 }), n); this.books.castShadow = true; this.rows = []; const C = [PAPER, 0x7fa3a2, TEAL, INK, GREY, 0xd9e2df], tint = new THREE.Color(); let i = 0;
    for (let c = 0; c < COLS; c++) for (let w = 0; w < ROWS; w++) { const [x0, y0] = SLOT(c, w); let x = x0 - 0.58; while (x < x0 + 0.56 && i < n) { const t = 0.055 + r() * 0.05, h = 0.62 + r() * 0.3; if (!(c === 2 && w === 1)) { this.rows.push({ x: x + t / 2, y: y0, t, h, d: 0.5 + r() * 0.12, l: r() < 0.08 ? 0.12 : 0, at: r() }); this.books.setColorAt(i, tint.setHex(C[Math.floor(r() * C.length)])); i++; } x += t + 0.012; } } this.books.count = i; g.add(this.books);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.k = new THREE.Vector3(); this.up = new THREE.Vector3(0, 0, 1);
  }
  // o.saw: [x, y, z, turn], o.books 0..1, o.person / o.warden 0..1, o.brake: how far the hand guard hangs loose, o.lamp 0..1
  pose(o) {
    const [x, y, z, a] = o.saw; this.saw.position.set(x, y, z); this.saw.rotation.set(0, a, 0); this.saw.userData.brake.rotation.z = -0.25 + 0.9 * (o.brake || 0); this.saw.userData.brake.material = mat(o.hot ? RED : INK, o.hot ? { emissive: 0xff2a10, emissiveIntensity: o.hot } : {});
    const b = o.books || 0; this.stock.forEach((m, i) => { const k = 1 - ease(b * 1.8 - (i % 4) * 0.15); m.visible = k > 0.02; m.scale.setScalar(Math.max(0.001, k)); }); this.books.visible = b > 0.01; if (b > 0.01) { this.rows.forEach((r, i) => { const k = ease(b * 2.2 - r.at * 0.9 - 0.2); this.q.setFromAxisAngle(this.up, r.l * k); this.m.compose(this.v.set(r.x, r.y + (r.h * k) / 2 + 0.02, -2.02), this.q, this.k.set(r.t, Math.max(0.001, r.h * k), r.d)); this.books.setMatrixAt(i, this.m); }); this.books.instanceMatrix.needsUpdate = true; }
    const put = (m, f, z0, z1) => { m.visible = f > 0.01; m.position.z = lerp(z0, z1, ease(f)); }; put(this.a, o.person || 0, 5.5, 1.62); this.a.position.x = lerp(3.2, 5.0, ease(o.walk || 0)); if (o.walk) { this.a.position.z += 0.5 * ease(o.walk); this.a.rotation.y = lerp(Math.PI, Math.PI * 0.62, ease(o.walk)); } else this.a.rotation.y = Math.PI; put(this.w, o.warden || 0, -3.2, -0.42); this.glow.intensity = 26 * (o.lamp || 0);
  }
}
// the way of the saw from one place to the next, in an arc
export function carry(A, B, f, a0 = 0, a1 = 0, up = 0.9) { f = ease(clamp(f)); return [lerp(A[0], B[0], f), lerp(A[1], B[1], f) + Math.sin(Math.PI * f) * up, lerp(A[2], B[2], f) + Math.sin(Math.PI * f) * 0.7, lerp(a0, a1, f)]; }

// ------------------------------------------------------------------ the road at dusk
export const SIGN = [2.7, 3.1, -2.5], CAM = [6.2, 2.0, -2.7], STOP = 1.4;
export class Road {
  constructor(scene) {
    const g = (this.g = new THREE.Group()); g.visible = false; scene.add(g); const ground = mesh(new THREE.PlaneGeometry(260, 160), 0x1b4851, 0, -0.02, 0, -Math.PI / 2), way = mesh(new THREE.PlaneGeometry(260, 4.6), 0x0e2a2f, 0, 0, 0.6, -Math.PI / 2); ground.castShadow = way.castShadow = false; g.add(ground, way); for (let i = -22; i < 24; i++) { const d = mesh(new THREE.PlaneGeometry(1.5, 0.12), 0xe6f1ef, i * 3.4, 0.01, 0.6, -Math.PI / 2); d.castShadow = false; g.add(d); }
    this.disc = group(mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.06, 40), RED, 0, 0, 0, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.07, 40), PAPER, 0, 0, 0.01, Math.PI / 2)); this.disc.position.set(...SIGN); g.add(this.disc, rod(0.05, 3.1, STEEL, SIGN[0], 1.55, SIGN[2] - 0.08));
    this.cam = group(rod(0.1, 1.5, STEEL, 0, -1.25), box(0.9, 1.0, 0.7, GREY, 0, 0), mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20), INK, -0.2, -0.16, 0.38, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 20), STEEL, -0.2, -0.16, 0.4, Math.PI / 2)); this.bulb = mesh(new THREE.BoxGeometry(0.52, 0.24, 0.08), 0xffffff, 0.05, 0.26, 0.36, 0, 0, 0, { emissive: 0xffffff, emissiveIntensity: 0.1 }); this.cam.add(this.bulb); this.cam.position.set(...CAM); this.cam.rotation.y = -0.75; g.add(this.cam); this.flash = new THREE.PointLight(0xffffff, 0, 40, 1); this.flash.position.set(CAM[0] - 0.6, CAM[1] + 0.3, CAM[2] + 1.2); g.add(this.flash);
    const r = rand(9); for (let i = 0; i < 26; i++) { const x = -60 + i * 5.4 + r() * 2, h = 1.6 + r() * 2.6; g.add(mesh(new THREE.ConeGeometry(0.7 + r() * 0.5, h, 6), 0x24606a, x, h / 2, -9 - r() * 9)); }
    this.cars = Array.from({ length: 5 }, (_, i) => { const c = [PAPER, GREY, PAPER, 0x7fa3a2, PAPER][i], m = group(cut([[-1.05, 0.22], [1.05, 0.22], [1.05, 0.56], [0.55, 0.62], [0.24, 1.02], [-0.6, 1.02], [-0.92, 0.62], [-1.05, 0.58]], 0.86, c), cut([[0.46, 0.64], [0.2, 0.95], [-0.54, 0.95], [-0.8, 0.64]], 0.89, INK), ...[[-0.62, 0.42], [0.62, 0.42], [-0.62, -0.42], [0.62, -0.42]].map(([x, z]) => rod(0.21, 0.12, INK, x, 0.21, z, Math.PI / 2)), box(0.04, 0.12, 0.2, 0xfff1d0, 1.07, 0.44, 0.27, 0, 0, 0, { emissive: 0xffe9b0, emissiveIntensity: 1 }), box(0.04, 0.12, 0.2, 0xfff1d0, 1.07, 0.44, -0.27, 0, 0, 0, { emissive: 0xffe9b0, emissiveIntensity: 1 })); m.scale.setScalar(1.15); m.position.z = 1.35; g.add(m); return m; });
  }
  // o.cars: x of each car (undefined: not there), o.flash 0..1, o.turn: the sign turns over
  pose(o) { this.cars.forEach((m, i) => { const x = o.cars[i]; m.visible = x !== undefined && x > -60; if (m.visible) { m.position.x = x; for (const w of m.children.slice(2, 6)) w.rotation.y = -x * 2; } }); const f = o.flash || 0; this.flash.intensity = 130 * f; this.bulb.material.emissiveIntensity = 0.1 + 4 * f; this.disc.rotation.y = 0.1 + (o.turn || 0) * Math.PI * 2; this.disc.visible = o.sign === undefined || o.sign > 0; this.disc.scale.setScalar(Math.max(0.001, o.sign ?? 1)); }
}
