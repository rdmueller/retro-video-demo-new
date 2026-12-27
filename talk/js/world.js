// The places with depth. Here is the sea: paper boats on the surface, anchors on the sea floor, a lighthouse at night. The others are in places.js.
// Everything is a function of the pose a scene asks for, so it can run backwards as well.
import * as THREE from '../../vendor/three.module.min.js';
import { rand, clamp, ease, lerp, water } from './engine.js';
import { Library, Road } from './places.js';

const col = (h) => new THREE.Color(h);
export const FLOOR = -46, GAP = 15;
export const waveY = (x, z, t, w = 1) => w * (0.34 * Math.sin(x * 0.31 + t * 0.71) + 0.22 * Math.sin(x * 0.17 - z * 0.42 + t * 0.93) + 0.13 * Math.sin(x * 0.71 + z * 0.53 - t * 1.31));
export const floorY = (x, z) => FLOOR + 0.8 * Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13) + 0.35 * Math.sin(x * 0.31 + z * 0.27);

export class World {
  constructor(canvas) {
    this.canvas = canvas; const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace;
    const s = (this.s = new THREE.Scene()); this.cam = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 260); this.fog = s.fog = new THREE.Fog(0xdfe8e6, 20, 120);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4); this.sun.position.set(-14, 30, 18); s.add(this.sun); this.hemi = new THREE.HemisphereLight(0xeaf5f3, 0x2b5058, 1.5); s.add(this.hemi);
    this.ex = this.ey = 0; this.sea(); this.boats(); this.cargo(); this.anchors(); this.snow(); this.tower(); this.on = false; this.places = {};
  }
  sea() {
    const g = new THREE.PlaneGeometry(320, 250, 160, 124); g.rotateX(-Math.PI / 2); g.rotateY(0.43); g.translate(0, 0, -50);   // turned, so that no edge of the mesh runs straight at the camera
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { T: { value: 0 }, W: { value: 1 }, fogC: { value: col(0xdfe8e6) }, a: { value: 1 }, under: { value: 0 } },
      vertexShader: 'uniform float T, W; varying vec3 P; varying float D; void main(){ vec3 p = position; p.y += W*(.34*sin(p.x*.31+T*.71)+.22*sin(p.x*.17-p.z*.42+T*.93)+.13*sin(p.x*.71+p.z*.53-T*1.31)); P = p; vec4 v = modelViewMatrix*vec4(p,1.); D = -v.z; gl_Position = projectionMatrix*v; }',
      fragmentShader: 'uniform vec3 fogC; uniform float a, under; varying vec3 P; varying float D; void main(){ vec3 n = normalize(cross(dFdx(P), dFdy(P))); float l = clamp(.5+.5*dot(n*sign(n.y), normalize(vec3(-.55,.6,.35))),0.,1.); vec3 c = mix(vec3(.035,.17,.2), vec3(.16,.43,.47), smoothstep(.62,.99,l)); c = mix(c, vec3(.45,.72,.72), under*smoothstep(.7,1.,l)); c = pow(c, vec3(1./1.15)); float f = smoothstep(18., 105., D); gl_FragColor = vec4(mix(c, fogC, f), a); }' });
    this.water = new THREE.Mesh(g, m); this.s.add(this.water);
  }
  boats() {
    const v = { b: [-2.1, 1.0, 0], h: [2.1, 1.0, 0], k: [-1.0, -0.35, 0], l: [1.0, -0.35, 0], m: [0, 0.62, 0.8], n: [0, 0.62, -0.8], t: [0, 2.05, 0], p: [-1.0, 0.5, 0], q: [1.0, 0.5, 0], x: [0, 0.4, 0.34], y: [0, 0.4, -0.34] };
    const faces = ['bkm', 'mkl', 'hml', 'bnk', 'nlk', 'hln', 'tpx', 'txq', 'typ', 'tqy'], pos = []; for (const f of faces) for (const c of f) pos.push(...v[c]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xfbfdfc, roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
    this.fleet = [0, 1, 2, 3, 4].map((i) => { const b = new THREE.Mesh(g, m); b.scale.setScalar(1.15); this.s.add(b); b.userData = { i }; return b; });
    // the engine at the stern, and the wake it leaves; o.motor: which boat has it, and how fast it runs
    const e = (this.motor = new THREE.Group()), part = (geo, c, x, y) => { const p = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true })); p.position.set(x, y, 0); e.add(p); return p; };
    part(new THREE.BoxGeometry(0.62, 0.52, 0.5), 0xc42a17, 1.95, 1.12); part(new THREE.BoxGeometry(0.7, 0.12, 0.56), 0x0e2a2f, 1.95, 1.43); part(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), 0x17474f, 2.08, 0.2); this.prop = part(new THREE.BoxGeometry(0.06, 0.72, 0.14), 0x17474f, 2.2, -0.5);
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([1.7, 0, 0, 12, 0, 2.6, 12, 0, 1.5, 1.7, 0, 0, 12, 0, -1.5, 12, 0, -2.6, 1.9, 0, 0.12, 15, 0, 0.5, 15, 0, -0.5], 3)); this.wake = new THREE.Mesh(w, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); this.s.add(e, this.wake);
  }
  cargo() {                                // containers on the boats: one stands for about 2,300 words of instructions
    const n = (this.max = 90), C = [0x2f7076, 0x9db7b8, 0x17474f, 0xd8e3e1, 0x5f9395], g = new THREE.BoxGeometry(0.62, 0.3, 0.34), c = new THREE.Color(), r = rand(8); this.box = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), n); this.tint = Array.from({ length: n }, () => C[Math.floor(r() * C.length)]);
    for (let i = 0; i < n; i++) this.box.setColorAt(i, c.setHex(this.tint[i])); this.spin = Array.from({ length: n }, () => [r() * 2 - 1, r() * 2 - 1, r()]); this.s.add(this.box); this.d = new THREE.Object3D(); this.e = new THREE.Matrix4();
  }
  // o.cargo: how many containers each boat carries; o.off(boat, i): 0..1, how far this one has gone overboard
  stow(o) {
    let k = 0; const d = this.d; (o.cargo || []).forEach((n, b) => { const boat = this.fleet[b]; if (!boat.visible) return; for (let i = 0; i < n && k < this.max; i++, k++) {
      const row = Math.floor(i / 8), j = i % 8, f = o.off ? clamp(o.off(b, i)) : 0, [a, c, t] = this.spin[k], side = (j % 2 ? 1 : -1); d.position.set([-1.32, -0.66, 0.66, 1.32][j >> 1], 0.62 + row * 0.31 + (n < 3 ? 0.42 : i ? 0 : b ? 0 : 0.5 * (o.keep || 0)), side * (n < 3 ? 0.02 : 0.19)); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); this.e.multiplyMatrices(boat.matrixWorld, d.matrix);
      if (f > 0) { this.e.decompose(d.position, d.quaternion, d.scale); const y0 = d.position.y, u = f * 2.6, fall = Math.min(u, 1); d.position.z += (side > 0 ? 1 : 0.55) * (1.1 + 1.5 * t) * ease(fall) * side + 0.4 * f; d.position.x += a * 1.2 * fall; d.position.y = fall < 1 ? y0 + 0.9 * Math.sin(Math.PI * fall) * (0.4 + t) - (y0 - 0.1) * fall * fall : 0.1 - (f - 0.385) * 9; d.rotateX(f * 3 * a); d.rotateZ(f * 2.4 * c); d.updateMatrix(); this.e.copy(d.matrix); }
      this.box.setMatrixAt(k, this.e); this.box.setColorAt(k, new THREE.Color(o.red === b || (o.keep && b === 0 && i === 0) ? 0xc42a17 : this.tint[k])); } }); this.box.count = k; this.box.visible = k > 0; this.box.instanceMatrix.needsUpdate = true; if (this.box.instanceColor) this.box.instanceColor.needsUpdate = true;
  }
  tower() {                                // the lighthouse: white paper with a red band, and a beam that turns
    const g = (this.light = new THREE.Group()), m = (geo, c, y, o = {}) => { const x = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true, ...o })); x.position.y = y; g.add(x); return x; };
    m(new THREE.DodecahedronGeometry(6, 0), 0x17474f, -2.6).scale.set(1.5, 0.7, 1.2); m(new THREE.CylinderGeometry(1.25, 1.9, 9, 10), 0xf6faf9, 5.6); m(new THREE.CylinderGeometry(1.5, 1.64, 1.9, 10), 0xc42a17, 5.4); m(new THREE.CylinderGeometry(1.75, 1.75, 0.3, 10), 0x0e2a2f, 10.2); this.bulb = m(new THREE.CylinderGeometry(0.85, 0.85, 1.4, 10), 0xfff1d0, 11.1, { emissive: 0xffe0a0, emissiveIntensity: 1.6 }); m(new THREE.ConeGeometry(1.35, 1.1, 10), 0xc42a17, 12.4);
    const c = new THREE.ConeGeometry(5.2, 62, 28, 1, true); c.translate(0, -31, 0); c.rotateZ(Math.PI / 2); const ray = () => new THREE.Mesh(c, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0.3 } }, vertexShader: 'varying float L; varying vec3 N, V; void main(){ L = position.x/62.; vec4 v = modelViewMatrix*vec4(position,1.); N = normalMatrix*normal; V = -v.xyz; gl_Position = projectionMatrix*v; }', fragmentShader: 'uniform float a; varying float L; varying vec3 N, V; void main(){ float r = abs(dot(normalize(N), normalize(V))); gl_FragColor = vec4(1., .91, .7, a*pow(1.-L, 1.6)*smoothstep(0., .75, r)); }' }));
    this.beam = ray(); this.beam.position.y = 11.1; g.add(this.beam); g.visible = false; this.s.add(g);
  }
  // another place than the sea, built when a scene first needs it
  place(name) { return (this.places[name] ||= new { lib: Library, road: Road }[name](this.s)); }
  anchors() {
    const iron = new THREE.MeshStandardMaterial({ color: 0x9db7b8, roughness: 0.62, metalness: 0.25 }), one = () => {
      const g = new THREE.Group(), add = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, iron); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
      add(new THREE.CylinderGeometry(0.2, 0.32, 6.4, 14), 0, 3.4); add(new THREE.CylinderGeometry(0.13, 0.13, 4.2, 12), 0, 5.7, 0, Math.PI / 2, 0, 0); for (const z of [-2.1, 2.1]) add(new THREE.SphereGeometry(0.25, 14, 10), 0, 5.7, z);
      add(new THREE.TorusGeometry(0.62, 0.13, 12, 28), 0, 7.2, 0); const R = 2.7, span = Math.PI * 0.8; add(new THREE.TorusGeometry(R, 0.29, 12, 48, span), 0, R + 0.25, 0, 0, 0, Math.PI * 1.5 - span / 2); add(new THREE.ConeGeometry(0.42, 0.7, 14), 0, -0.05, 0, Math.PI, 0, 0);
      for (const k of [-1, 1]) {               // the flukes: flat blades that face the shank
        const w = Math.PI * 1.5 + k * span * 0.47, x = Math.cos(w) * R, y = R + 0.25 + Math.sin(w) * R, sh = new THREE.Shape(); sh.moveTo(0, 1.15); sh.quadraticCurveTo(0.78, 0.35, 0.66, -0.75); sh.lineTo(-0.66, -0.75); sh.quadraticCurveTo(-0.78, 0.35, 0, 1.15);
        const f = add(new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), x - k * 0.2, y - 0.05, 0); f.rotation.order = 'ZYX'; f.rotation.set(0, Math.PI / 2, k * -0.3);
      }
      return g;
    };
    this.irons = [0, 1, 2, 3, 4].map((i) => { const g = one(), x = i * GAP, z = [0, -3, 1, -2.4, 0.6][i]; g.position.set(x, floorY(x, z) + 0.05, z); g.rotation.set([0.1, -0.12, 0.06, 0.13, -0.08][i], [0.55, 0.3, 0.62, 0.38, 0.5][i], [-0.16, 0.12, -0.09, 0.15, -0.13][i]); this.s.add(g); g.updateMatrixWorld(true); g.userData.ring = new THREE.Vector3(0, 7.5, 0).applyMatrix4(g.matrixWorld); return g; });
    const f = new THREE.PlaneGeometry(240, 190, 150, 126); f.rotateX(-Math.PI / 2); f.translate(30, 0, 5); const p = f.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, floorY(p.getX(i), p.getZ(i))); f.computeVertexNormals();
    this.floor = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: 0x3a6a70, roughness: 1 })); this.s.add(this.floor);
  }
  snow() {                                 // marine snow, so that the dive has a speed
    const r = rand(5), n = 900, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = r() * 130 - 30; a[i * 3 + 1] = -r() * 46; a[i * 3 + 2] = r() * 44 - 26; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfe0dd, size: 0.13, transparent: true, opacity: 0.55, depthWrite: false })); this.s.add(this.flakes);
  }
  shade(on, o) {                           // only the places on land have shadows: the light comes closer there
    const l = this.sun; if (l.castShadow === on && !on) return; l.castShadow = on; if (!on) { l.position.set(-14, 30, 18); l.target.position.set(0, 0, 0); l.target.updateMatrixWorld(); return; }
    const [x, , z] = o.look; l.position.set(x - 5, 11, z + 7.5); l.target.position.set(x, 0, z); l.target.updateMatrixWorld(); if (!l.shadow.set) { l.shadow.set = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 5; Object.assign(l.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 }); l.shadow.camera.updateProjectionMatrix(); }
  }
  resize(k, ex, ey, dpr) {                  // the camera keeps its 16:9 view; the window may show more on either side
    this.ex = ex; this.ey = ey; const w = 1600 + 2 * ex, h = 900 + 2 * ey; this.r.setPixelRatio(Math.min(dpr, 1.5)); this.r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false); this.cam.setViewOffset(1600, 900, -ex, -ey, w, h);
  }
  // where a point of the sea lies on the stage
  at(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) * (800 + this.ex) - this.ex, y: (1 - v.y) * (450 + this.ey) - this.ey, d: v.z < 1 ? this.cam.position.distanceTo(new THREE.Vector3(x, y, z)) : -1 }; }
  boatAt(i, up = 3.1) { const b = this.fleet[i].position; return this.at(b.x, b.y + up, b.z); }
  ringAt(i) { const p = this.irons[i].userData.ring; return this.at(p.x, p.y, p.z); }
  pose(o) {                                // set the camera before the scene places its words
    const c = this.cam, T = o.T, W = o.swell ?? 1; c.fov = o.fov || 36; c.position.set(...o.cam); c.lookAt(...o.look); if (o.roll) c.rotateZ(o.roll); c.updateMatrixWorld(); c.updateProjectionMatrix(); this.last = o; if (o.place) return this.place(o.place).pose(o);
    this.fleet.forEach((b, i) => { const q = o.boats[i]; if (!(b.visible = !!q && c.position.y > -7)) return; const w = Math.max(1, W * 0.8), y = waveY(q[0], q[1], T, W); b.position.set(q[0], y + 0.12 - (q[3] || 0), q[1]); b.rotation.set(0.1 * w * Math.sin(T * 0.83 + i * 2.1), q[2] + 0.12 * Math.sin(T * 0.37 + i), 0.09 * w * Math.sin(T * 0.97 + i * 1.7)); b.updateMatrixWorld(); }); this.stow(o);
    const mb = o.motor && this.fleet[o.motor[0]]; this.motor.visible = this.wake.visible = !!mb?.visible; if (mb?.visible) { const q = o.boats[o.motor[0]], v = o.motor[1]; this.motor.position.copy(mb.position); this.motor.quaternion.copy(mb.quaternion); this.motor.scale.copy(mb.scale); this.prop.rotation.x = T * 26 * v; this.wake.position.set(q[0], waveY(q[0] + 4, q[1], T, W) + 0.18, q[1]); this.wake.rotation.y = q[2]; this.wake.material.opacity = 0.55 * v; }
    const l = o.light; this.light.visible = !!l; if (l) { this.light.position.set(l[0], 0, l[1]); this.beam.rotation.y = l[2]; this.beam.material.uniforms.a.value = l[3] ?? 0.3; }
  }
  frame(cur, st, prev, f, stage) {
    const x = cur || prev?.cur; if (!x) { if (this.on) { this.on = false; this.canvas.style.visibility = 'hidden'; } return; }
    const s = cur ? st : prev.st, o = x.def.world(s, this, stage); this.pose(o); const deep = clamp(o.deep), T = o.T, c = o.cam;
    const at = o.place || 'sea'; for (const [k, p] of Object.entries(this.places)) p.g.visible = k === at; const sea = at === 'sea', bg = new THREE.Color(`rgb(${water(deep)})`); this.r.shadowMap.enabled = !sea; this.shade(!sea, o); this.fog.color.copy(bg); this.fog.near = o.fog?.[0] ?? lerp(20, 16, deep); this.fog.far = o.fog?.[1] ?? lerp(120, 62, deep) + (o.clear || 0);
    this.sun.intensity = o.sun ?? lerp(2.5, 2.6, deep); this.hemi.intensity = o.sky ?? lerp(1.6, 1.5, deep); this.hemi.color.set(deep > 0.5 ? 0xa9e0dc : 0xf2fbf9);
    const w = this.water.material.uniforms; w.T.value = T; w.W.value = o.swell ?? 1; w.fogC.value.copy(bg); const under = c[1] < 0; w.under.value = under ? 1 : 0; w.a.value = under ? clamp(1 + c[1] / 16) : 1; this.water.visible = sea && c[1] > -16;
    if (!sea) { for (const b of this.fleet) b.visible = false; this.box.visible = this.light.visible = this.motor.visible = this.wake.visible = false; } for (const a of this.irons) a.visible = c[1] < -12; this.floor.visible = c[1] < -8; this.flakes.visible = c[1] < 1; this.flakes.position.y = -((T * 0.12) % 1);
    if (!this.on) { this.on = true; this.canvas.style.visibility = 'visible'; } this.canvas.style.opacity = (o.a ?? 1) * (cur ? (st.now < 0.6 ? ease(st.now / 0.6) : 1) : 1 - f); this.r.render(this.s, this.cam);
  }
}
