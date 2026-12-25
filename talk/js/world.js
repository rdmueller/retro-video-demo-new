// The one place with depth: paper boats on the surface, anchors on the sea floor.
// Everything is a function of the pose a scene asks for, so it can run backwards as well.
import * as THREE from '../../vendor/three.module.min.js';
import { rand, clamp, ease, lerp, water } from './engine.js';

const col = (h) => new THREE.Color(h);
export const FLOOR = -46, GAP = 15;
export const waveY = (x, z, t) => 0.34 * Math.sin(x * 0.31 + t * 0.71) + 0.22 * Math.sin(x * 0.17 - z * 0.42 + t * 0.93) + 0.13 * Math.sin(x * 0.71 + z * 0.53 - t * 1.31);
export const floorY = (x, z) => FLOOR + 0.8 * Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13) + 0.35 * Math.sin(x * 0.31 + z * 0.27);

export class World {
  constructor(canvas) {
    this.canvas = canvas; const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace;
    const s = (this.s = new THREE.Scene()); this.cam = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 260); this.fog = s.fog = new THREE.Fog(0xdfe8e6, 20, 120);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4); this.sun.position.set(-14, 30, 18); s.add(this.sun); this.hemi = new THREE.HemisphereLight(0xeaf5f3, 0x2b5058, 1.5); s.add(this.hemi);
    this.ex = this.ey = 0; this.sea(); this.boats(); this.anchors(); this.snow(); this.on = false;
  }
  sea() {
    const g = new THREE.PlaneGeometry(320, 250, 160, 124); g.rotateX(-Math.PI / 2); g.rotateY(0.43); g.translate(0, 0, -50);   // turned, so that no edge of the mesh runs straight at the camera
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { T: { value: 0 }, fogC: { value: col(0xdfe8e6) }, a: { value: 1 }, under: { value: 0 } },
      vertexShader: 'uniform float T; varying vec3 P; varying float D; void main(){ vec3 p = position; p.y += .34*sin(p.x*.31+T*.71)+.22*sin(p.x*.17-p.z*.42+T*.93)+.13*sin(p.x*.71+p.z*.53-T*1.31); P = p; vec4 v = modelViewMatrix*vec4(p,1.); D = -v.z; gl_Position = projectionMatrix*v; }',
      fragmentShader: 'uniform vec3 fogC; uniform float a, under; varying vec3 P; varying float D; void main(){ vec3 n = normalize(cross(dFdx(P), dFdy(P))); float l = clamp(.5+.5*dot(n*sign(n.y), normalize(vec3(-.55,.6,.35))),0.,1.); vec3 c = mix(vec3(.035,.17,.2), vec3(.16,.43,.47), smoothstep(.62,.99,l)); c = mix(c, vec3(.45,.72,.72), under*smoothstep(.7,1.,l)); c = pow(c, vec3(1./1.15)); float f = smoothstep(18., 105., D); gl_FragColor = vec4(mix(c, fogC, f), a); }' });
    this.water = new THREE.Mesh(g, m); this.s.add(this.water);
  }
  boats() {
    const v = { b: [-2.1, 1.0, 0], h: [2.1, 1.0, 0], k: [-1.0, -0.35, 0], l: [1.0, -0.35, 0], m: [0, 0.62, 0.8], n: [0, 0.62, -0.8], t: [0, 2.05, 0], p: [-1.0, 0.5, 0], q: [1.0, 0.5, 0], x: [0, 0.4, 0.34], y: [0, 0.4, -0.34] };
    const faces = ['bkm', 'mkl', 'hml', 'bnk', 'nlk', 'hln', 'tpx', 'txq', 'typ', 'tqy'], pos = []; for (const f of faces) for (const c of f) pos.push(...v[c]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xfbfdfc, roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
    this.fleet = [0, 1, 2, 3].map((i) => { const b = new THREE.Mesh(g, m); b.scale.setScalar(1.15); this.s.add(b); b.userData = { i }; return b; });
  }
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
  resize(k, ex, ey, dpr) {                  // the camera keeps its 16:9 view; the window may show more on either side
    this.ex = ex; this.ey = ey; const w = 1600 + 2 * ex, h = 900 + 2 * ey; this.r.setPixelRatio(Math.min(dpr, 1.5)); this.r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false); this.cam.setViewOffset(1600, 900, -ex, -ey, w, h);
  }
  // where a point of the sea lies on the stage
  at(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) * (800 + this.ex) - this.ex, y: (1 - v.y) * (450 + this.ey) - this.ey, d: v.z < 1 ? this.cam.position.distanceTo(new THREE.Vector3(x, y, z)) : -1 }; }
  boatAt(i, up = 3.1) { const b = this.fleet[i].position; return this.at(b.x, b.y + up, b.z); }
  ringAt(i) { const p = this.irons[i].userData.ring; return this.at(p.x, p.y, p.z); }
  pose(o) {                                // set the camera before the scene places its words
    const c = this.cam, T = o.T; c.position.set(...o.cam); c.lookAt(...o.look); c.updateMatrixWorld(); c.updateProjectionMatrix();
    this.fleet.forEach((b, i) => { const q = o.boats[i], y = waveY(q[0], q[1], T); b.position.set(q[0], y + 0.12, q[1]); b.rotation.set(0.1 * Math.sin(T * 0.83 + i * 2.1), q[2] + 0.12 * Math.sin(T * 0.37 + i), 0.09 * Math.sin(T * 0.97 + i * 1.7)); }); this.last = o;
  }
  frame(cur, st, prev, f, stage) {
    const x = cur || prev?.cur; if (!x) { if (this.on) { this.on = false; this.canvas.style.visibility = 'hidden'; } return; }
    const s = cur ? st : prev.st, o = x.def.world(s, this); this.pose(o); const deep = clamp(o.deep), T = o.T, c = o.cam;
    const bg = new THREE.Color(`rgb(${water(deep)})`); this.fog.color.copy(bg); this.fog.near = lerp(20, 16, deep); this.fog.far = lerp(120, 62, deep) + (o.clear || 0);
    this.sun.intensity = lerp(2.5, 2.6, deep); this.hemi.intensity = lerp(1.6, 1.5, deep); this.hemi.color.set(deep > 0.5 ? 0xa9e0dc : 0xf2fbf9);
    const w = this.water.material.uniforms; w.T.value = T; w.fogC.value.copy(bg); const under = c[1] < 0; w.under.value = under ? 1 : 0; w.a.value = under ? clamp(1 + c[1] / 16) : 1; this.water.visible = c[1] > -16;
    for (const b of this.fleet) b.visible = c[1] > -7; for (const a of this.irons) a.visible = c[1] < -12; this.floor.visible = c[1] < -8; this.flakes.visible = c[1] < 1; this.flakes.position.y = -((T * 0.12) % 1);
    if (!this.on) { this.on = true; this.canvas.style.visibility = 'visible'; } this.canvas.style.opacity = cur ? 1 * (st.now < 0.6 && !prev ? ease(st.now / 0.6) : 1) : 1 - f; this.r.render(this.s, this.cam);
  }
}
