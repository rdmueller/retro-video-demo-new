import * as THREE from 'three';
import { LOOKS } from '../../film.js';
export class WorldStage {
  constructor(post) { this.tex = new THREE.DataTexture(new Uint8Array([20, 30, 60, 255]), 1, 1); this.tex.needsUpdate = true; }
  async build(p) { p(1); }
  frame() { return { tex: this.tex, look: LOOKS.w20 }; }
}
