// Everything that is not made of cubes: the island and what stands on it, the air above it, the planet.
import { makeIsland } from './island.js';
import { GroundNoise } from './ground.js';
import { Terrain } from './terrain.js';
import { Forest } from './forest.js';
import { Grass } from './grass.js';
import { Clouds } from './clouds.js';
import { Actors } from './actors.js';
import { Glow } from './glow.js';
import { SPACE } from './space.js';
import { v3, sat } from '../math.js';

export class World {
  static async make(gl, P, tick) { const W = new World(gl, P); W.island = await makeIsland(tick); W.terrain = new Terrain(gl, P, W.island); W.forest = new Forest(gl, P, W.island); W.actors = new Actors(gl, P, W.island); return W; }
  constructor(gl, P) { this.gl = gl; this.P = P; this.noise = new GroundNoise(gl, P); this.grass = new Grass(gl, P); this.sky = new Clouds(gl, P); this.lens = new Glow(gl, P); this.space = P.make('space', SPACE); }
  init() { this.noise.init(); this.terrain.setNormals(this.forest.wood); this.terrain.init(); this.forest.init(); this.sky.init(); this.actors.init(); }
  before(s) { if (!s.land) return; this.terrain.sunHeight(s.u.u_sun); this.forest.gather(s.cam.pos, s.land.retro); }
  shadow(s, M, p) { if (!s.land) return; this.forest.shadow(M); this.actors.draw('s', s, p, s.land); }
  // lamps: the hero's own light, the village, the lighthouse
  lamps(t, g) {
    const A = this.actors, l = [{ p: A.lantern(t), c: v3.mul([1.0, 0.86, 0.62], 2.4 * (0.07 + 0.93 * g)), s: 0.42, light: v3.mul([1.0, 0.72, 0.42], 0.9 * g), r: 14 }]; if (g <= 0) return l; const f = Math.pow(0.5 + 0.5 * Math.cos(t * 1.7), 24);
    l.push({ p: A.beacon, c: v3.mul([1.0, 0.92, 0.74], (0.8 + 9 * f) * g), s: 2.6 + 4 * f, light: v3.mul([1, 0.9, 0.7], 26 * g), r: 34 }); for (const q of A.lamps) l.push({ p: q.p, c: v3.mul(q.c, 2.6 * g), s: 0.75 * q.s, light: v3.mul(q.c, 7 * g), r: 15 }); return l;
  }
  // laid over the picture of the island while the camera leaves the air
  planet(s) { const gl = this.gl; if (s.u.u_space >= 1) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.space.pass(s.planet); gl.disable(gl.BLEND); }
  glow(s) { if (s.lamps) this.lens.draw(s.lamps); }
  gbuffer(s, p, cam, st) {
    const L = s.land; if (!L) return; const e = s.cam.pos; st.tris += this.terrain.draw(s, cam, L); if (L.trees > 0) st.tris += this.forest.draw(e, cam.VP, L); st.tris += this.actors.draw('g', s, p, L); st.tris += this.grass.draw(e, e[1] - this.island.at(e[0], e[2]), L.grass);
  }
  clouds(s, out) { if (s.u.u_cloudOn > 0) this.sky.draw(out); }
}
