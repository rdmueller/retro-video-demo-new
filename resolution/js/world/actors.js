// The hero from 1996 on, the glider, and everything built. All of it are plain triangle meshes.
import { Meshes, surfaceNet } from '../gfx/mesh.js';
import { heroField } from '../acts/hero.js';
import { heroAt, headingAt } from '../acts/flight.js';
import { village, windmill, lighthouse, aqueduct, glider, gates } from './build.js';
import { T, bar, BAR, PX } from '../time.js';
import { m4, v3, mod, smooth, lerp, backOut, sat } from '../math.js';

const LO = [-10.5, -0.8, -5], HI = [6.5, 17.6, 5], RES = [1.5, 0.85, 0.42];
export class Actors {
  constructor(gl, P, island) { this.gl = gl; this.M = new Meshes(gl, P); this.I = island; }
  init() {
    const M = this.M, net = (f, h) => M.build(surfaceNet(f, LO, HI, h)); this.run = Array.from({ length: 10 }, (_, i) => net(heroField(i / 10), RES[0]));
    this.pose = RES.map((h) => ({ jump: [0, 0.35, 0.7, 1].map((k) => net(heroField(0, 'jump', 'glide', k), h)), glide: net(heroField(0.2, 'glide'), h), land: [0, 0.25, 0.5, 0.75, 1].map((k) => net(heroField(0.2, 'glide', 'stand', k), h)) }));
    this.sails = [0, 1, 2].map((q) => { const g = glider(q); return { sail: M.build(g.sail), frame: M.build(g.frame) }; });
    const I = this.I, v = village(I), w = windmill(I), l = lighthouse(I); this.lamps = v.lamps; this.beacon = l.lamp; this.village = M.build(v.mesh); this.mill = { tower: M.build(w.tower), sails: M.build(w.sails), hub: w.hub, yaw: w.yaw }; this.light = M.build(l.mesh); this.bridge = M.build(aqueduct(I)); this.gates = M.build(gates(I)); this.ident = m4.ident();
  }
  place(t) {
    const p = heroAt(t), d = headingAt(t), air = smooth(T.jump + 0.4, T.jump + 2.2, t) * (1 - smooth(bar(73.4), bar(74), t)), cp = Math.cos(d.pitch * air * 0.8), sp = Math.sin(d.pitch * air * 0.8), f = [d.f[0] * cp, sp, d.f[2] * cp], r0 = d.r, u0 = v3.cross(r0, f), b = d.bank * air, r = v3.add(v3.mul(r0, Math.cos(b)), v3.mul(u0, -Math.sin(b))), u = v3.cross(r, f); const bob = air * (0.10 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 3.1));
    return m4.basis(v3.mul(f, PX), v3.mul(u, PX), v3.mul(r, PX), [p[0], p[1] + bob, p[2]]);
  }
  open(t) { return backOut(sat((t - bar(52.55)) / 0.7), 1.2) * (1 - smooth(bar(73.85), bar(74.25), t)); }
  lantern(t) { return m4.point(this.place(t), [-3.1, 12.1, 0]); }
  draw(kind, s, p, L) {
    const t = s.t, M = this.M, q = L.lod > 3.4 ? 0 : L.lod > 1.5 ? 1 : 2, X = this.place(t), X0 = this.place(p.t), P = this.pose[q], glow = L.glow; let n = 0;
    if (t >= T.poly) {
      let m; if (t < T.jump) m = this.run[Math.floor(mod(t * 2.6, 1) * 10)]; else if (t < bar(53.2)) m = P.jump[Math.min(3, Math.floor(smooth(bar(52.4), bar(53.2), t) * 4))]; else if (t < bar(73.75)) m = P.glide; else m = P.land[Math.min(4, Math.floor(smooth(bar(73.75), bar(74.15), t) * 5))];
      n += M.draw(kind, m, { u_M: X, u_pM: X0, u_facet: L.facet, u_emis: 1, u_rough: 0.7, u_flut: L.lod < 4 ? 1 : 0, u_retro: 0 });
      const o = this.open(t); if (t > bar(52.55) && o > 0.01) { const sc = (k) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, Math.max(0.03, k), 0, 0, 0, 0, 1], A = m4.mul(X, sc(o)), A0 = m4.mul(X0, sc(this.open(p.t))), g = this.sails[q]; n += M.draw(kind, g.sail, { u_M: A, u_pM: A0, u_facet: L.facet, u_trans: 0.8, u_rough: 0.6 }); n += M.draw(kind, g.frame, { u_M: A, u_pM: A0, u_rough: 0.4 }); }
    }
    if (t > bar(46) && t < bar(55)) { const y = 14 * (1 - smooth(bar(46), bar(46.9), t)) ** 2; const A = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -y, 0, 1]; n += M.draw(kind, this.gates, { u_M: A, u_facet: 1, u_retro: L.retro, u_rough: 0.9 }); }
    if (t > T.light) { const I = this.ident, e = { u_M: I, u_rough: 0.85, u_emis: glow };
      if (kind === 'g' || s.focus.p[0] < 60) n += M.draw(kind, this.bridge, { ...e, u_mason: 1.4 });
      if (kind === 'g' || Math.abs(s.focus.p[0] - 300) < 260) { n += M.draw(kind, this.village, { ...e, u_mason: 0.6 }); n += M.draw(kind, this.mill.tower, { ...e, u_mason: 0.6 }); const y = this.mill.yaw, sp = (tt) => { const a = tt * 0.7, c = Math.cos(a), d = Math.sin(a), cy = Math.cos(y), sy = Math.sin(y); return m4.basis([c * cy, d, c * sy], [-d * cy, c, -d * sy], [-sy, 0, cy], this.mill.hub); }; n += M.draw(kind, this.mill.sails, { ...e, u_M: sp(t), u_pM: sp(p.t), u_trans: 0.3 }); }
      if (kind === 'g' || s.focus.p[0] > 760) n += M.draw(kind, this.light, { ...e, u_mason: 0.5 }); } return n;
  }
}
