// The retro stage: acts 1 and 2 share one 256x240 picture tube. Between them
// the screen scrolls sideways for the first time: the dot leaves the maze
// through the tunnel, and a whole world slides in behind it.
import * as THREE from 'three';
import { LOOKS, mixLook } from '../film.js';
import { seg, smooth, easeInOut, makeCanvas } from '../lib/util.js';
import { Arcade } from './arcade.js';
import { Scroller } from './scroller.js';
import { Dungeon, RW, RH } from './dungeon.js';

function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.LinearFilter;   // the post shader does the sharp-pixel sampling
  return t;
}

// [from, to, lookA, lookB]: the display itself evolves between eras
const LOOK_TRACK = [
  [17.6, 19.2, 'tv72', 'tv76'], [25.8, 27.2, 'tv76', 'arcade78'], [41.6, 43.2, 'arcade78', 'arcade80'],
  [57.6, 59.4, 'arcade80', 'nes85'], [74.0, 75.5, 'nes85', 'snes91'],
];
function lookAt(t) {
  let cur = LOOKS.tv72;
  for (const [a, b, la, lb] of LOOK_TRACK) {
    if (t < a) break;
    cur = t >= b ? LOOKS[lb] : mixLook(LOOKS[la], LOOKS[lb], smooth(seg(t, a, b)));
  }
  return cur;
}

export class RetroStage {
  constructor() {
    this.canvas = makeCanvas(256, 240);
    this.g = this.canvas.getContext('2d');
    this.g.imageSmoothingEnabled = false;
    this.tex = canvasTexture(this.canvas);
    this.arcade = new Arcade();
    this.scroller = new Scroller();
  }
  frame(t) {
    const g = this.g;
    const tau = easeInOut(seg(t, 57.6, 59.4));
    if (tau <= 0) this.arcade.draw(g, t);
    else if (tau >= 1) this.scroller.draw(g, t);
    else {
      const off = Math.round(tau * 256);
      g.save(); g.translate(-off, 0); this.arcade.draw(g, t); g.restore();
      g.save(); g.translate(256 - off, 0); g.beginPath(); g.rect(0, 0, 256, 240); g.clip(); this.scroller.draw(g, t); g.restore();
    }
    this.tex.needsUpdate = true;
    return { tex: this.tex, look: lookAt(t) };
  }
}

export class DungeonStage {
  constructor() {
    this.dungeon = new Dungeon();
    this.tex = canvasTexture(this.dungeon.canvas);
  }
  frame(t) {
    this.dungeon.render(t);
    this.tex.needsUpdate = true;
    return { tex: this.tex, look: LOOKS.vga93 };
  }
}
