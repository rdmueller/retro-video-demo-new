// Base class for scenes drawn with Canvas 2D at native retro resolution.
import * as THREE from 'three';
import { makeCanvas } from '../util.js';

export class Scene2D {
  constructor(w, h, { smooth = false } = {}) {
    this.w = w; this.h = h; this.smooth = smooth;
    this.surfaces = new Map();
  }

  surface(slot, w = this.w, h = this.h) {
    const key = `${slot}:${w}x${h}`;
    let s = this.surfaces.get(key);
    if (!s) {
      const c = makeCanvas(w, h);
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = this.smooth;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = tex.magFilter = this.smooth ? THREE.LinearFilter : THREE.NearestFilter;
      s = { c, g, tex, w, h };
      this.surfaces.set(key, s);
    }
    return s;
  }

  render(ctx) {
    const s = this.surface(ctx.slot, ...(this.sizeFor ? this.sizeFor(ctx) : [this.w, this.h]));
    s.g.save();
    this.draw(s.g, ctx.t, ctx, s);
    s.g.restore();
    s.tex.needsUpdate = true;
    return s.tex;
  }
}
