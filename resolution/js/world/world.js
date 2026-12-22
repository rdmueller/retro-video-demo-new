// Everything that is not made of cubes: the island and what stands on it, the air above it, the planet.
import { makeIsland } from './island.js';
import { GroundNoise } from './ground.js';
import { Terrain } from './terrain.js';
import { Forest } from './forest.js';
import { Grass } from './grass.js';
import { Clouds } from './clouds.js';

export class World {
  static async make(gl, P, tick) { const W = new World(gl, P); W.island = await makeIsland(tick); W.terrain = new Terrain(gl, P, W.island); W.forest = new Forest(gl, P, W.island); return W; }
  constructor(gl, P) { this.gl = gl; this.P = P; this.noise = new GroundNoise(gl, P); this.grass = new Grass(gl, P); this.sky = new Clouds(gl, P); }
  init() { this.noise.init(); this.terrain.setNormals(this.forest.wood); this.terrain.init(); this.forest.init(); this.sky.init(); }
  before(s) { if (!s.land) return; this.terrain.sunHeight(s.u.u_sun); this.forest.gather(s.cam.pos, s.land.retro); }
  shadow(s, M) { if (s.land) this.forest.shadow(M); }
  gbuffer(s, p, cam, st) {
    const L = s.land; if (!L) return; const e = s.cam.pos; st.tris += this.terrain.draw(s, cam, L); if (L.trees > 0) st.tris += this.forest.draw(e, cam.VP, L); st.tris += this.grass.draw(e, e[1] - this.island.at(e[0], e[2]), L.grass);
  }
  clouds(s, out) { if (s.u.u_cloudOn > 0) this.sky.draw(out); }
}
