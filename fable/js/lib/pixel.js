// Pixel tools: a 5x7 bitmap font, sprite maps and a tiny "rig rasteriser"
// that turns posed circles and capsules into shaded, outlined pixel art.
import { makeCanvas } from './util.js';

// 5x7 glyphs, one number (5 bits) per row.
const G = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
  4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  '-': [0, 0, 0, 31, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12], ':': [0, 12, 12, 0, 12, 12, 0], '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4], "'": [4, 4, 8, 0, 0, 0, 0], ',': [0, 0, 0, 0, 12, 4, 8], '+': [0, 4, 4, 31, 4, 4, 0],
  '/': [1, 1, 2, 4, 8, 16, 16], '%': [24, 25, 2, 4, 8, 19, 3], '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8],
  '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], '=': [0, 0, 31, 0, 31, 0, 0], '_': [0, 0, 0, 0, 0, 0, 31],
  '*': [0, 4, 21, 14, 21, 4, 0], x: [0, 0, 17, 10, 4, 10, 17], '|': [4, 4, 4, 4, 4, 4, 4], ' ': [0, 0, 0, 0, 0, 0, 0],
};

export function textWidth(str, scale = 1) { return str.length * 6 * scale - scale; }

export function text(g, str, x, y, color = '#fff', scale = 1, align = 'left') {
  str = String(str);
  const w = textWidth(str, scale);
  if (align === 'center') x -= w >> 1; else if (align === 'right') x -= w;
  g.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const gl = G[ch] || G[ch.toUpperCase()] || G[' '];
    for (let r = 0; r < 7; r++) {
      const row = gl[r];
      if (!row) continue;
      for (let c = 0; c < 5; c++) if (row & (16 >> c)) g.fillRect(x + (i * 6 + c) * scale, y + r * scale, scale, scale);
    }
  }
  return w;
}

// text with a 1px drop shadow
export function textS(g, str, x, y, color, shadow = '#000', scale = 1, align = 'left') {
  text(g, str, x + scale, y + scale, shadow, scale, align);
  return text(g, str, x, y, color, scale, align);
}

// Sprite from rows of characters and a palette {char: css colour}
export function sprite(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = pal[rows[y][x]];
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  return c;
}

export function flipX(src) {
  const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}

// Recolour every opaque pixel of a canvas
export function tint(src, color) {
  const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

// ---------------------------------------------------------------------
// Rig rasteriser: circles and capsules -> palette indices + local normals,
// then three-tone shading and a dark outline. This is how the 16-bit hero
// gets a fluid animation without hand-drawing every frame.
// ---------------------------------------------------------------------
export class Raster {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.idx = new Int8Array(w * h).fill(-1);
    this.nx = new Float32Array(w * h); this.ny = new Float32Array(w * h);
    this.extra = [];
  }
  put(x, y, ci, nx, ny) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.idx[i] = ci; this.nx[i] = nx; this.ny[i] = ny;
  }
  circle(cx, cy, r, ci) { return this.capsule(cx, cy, cx, cy, r, ci); }
  capsule(x0, y0, x1, y1, r, ci) {
    const minx = Math.floor(Math.min(x0, x1) - r - 1), maxx = Math.ceil(Math.max(x0, x1) + r + 1);
    const miny = Math.floor(Math.min(y0, y1) - r - 1), maxy = Math.ceil(Math.max(y0, y1) + r + 1);
    const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      let t = len2 > 0 ? ((px - x0) * dx + (py - y0) * dy) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ox = px - (x0 + dx * t), oy = py - (y0 + dy * t);
      const d = Math.hypot(ox, oy);
      if (d <= r) this.put(x, y, ci, ox / (r || 1), oy / (r || 1));
    }
    return this;
  }
  // explicit pixel drawn after shading (eyes, highlights)
  dot(x, y, color) { this.extra.push([Math.round(x), Math.round(y), color]); return this; }

  // ramps: [[dark, mid, light], ...] indexed by palette index
  toCanvas(ramps, { outline = '#14101e', light = [-0.5, -0.86] } = {}) {
    const { w, h, idx } = this;
    const c = makeCanvas(w, h), g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, ci = idx[i];
      if (ci < 0) {
        if (outline && ((x > 0 && idx[i - 1] >= 0) || (x < w - 1 && idx[i + 1] >= 0) || (y > 0 && idx[i - w] >= 0) || (y < h - 1 && idx[i + w] >= 0))) {
          g.fillStyle = outline; g.fillRect(x, y, 1, 1);
        }
        continue;
      }
      const l = this.nx[i] * light[0] + this.ny[i] * light[1];
      const r = ramps[ci];
      g.fillStyle = l > 0.32 ? r[2] : l < -0.3 ? r[0] : r[1];
      g.fillRect(x, y, 1, 1);
    }
    for (const [x, y, col] of this.extra) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    return c;
  }
}

// The hero, 16-bit edition. phase: run cycle 0..1, air: jumping, run: 0..1 blend
export const HERO_RAMPS = [
  ['#aab6cc', '#e9eef8', '#ffffff'],   // 0 head / hands: the dot
  ['#1b3f8f', '#2f73dd', '#69b2ff'],   // 1 tunic
  ['#8f1626', '#de3a3a', '#ff8070'],   // 2 scarf
  ['#4a2412', '#84471f', '#b97a46'],   // 3 boots
];
export function heroFrame(phase, { air = false, run = 1, w = 26, h = 30 } = {}) {
  const R = new Raster(w, h);
  const TAU = Math.PI * 2;
  const bob = air ? -1 : Math.abs(Math.sin(TAU * phase)) * 1.3 * run;
  const cx = 12.5, hipY = 20 - bob;
  const leg = (ph, front) => {
    let th = (air ? (front ? 1.0 : -0.6) : Math.sin(TAU * ph) * 0.95 * run);
    const bend = air ? (front ? 1.1 : 0.4) : Math.max(0, Math.sin(TAU * ph - 1.9)) * 1.2 * run;
    const kx = cx + Math.sin(th) * 4, ky = hipY + Math.cos(th) * 4;
    const sh = th - bend;
    const fx = kx + Math.sin(sh) * 4, fy = Math.min(h - 3, ky + Math.cos(sh) * 4);
    R.capsule(cx, hipY, kx, ky, 1.5, 1);
    R.capsule(kx, ky, fx, fy, 1.3, 1);
    R.capsule(fx - 0.3, fy + 0.6, fx + 1.6, fy + 0.6, 1.4, 3);
  };
  const arm = (ph, front) => {
    const th = air ? (front ? -2.2 : 1.9) : -Math.sin(TAU * ph) * 1.0 * run;
    const sx = cx + (front ? 0.6 : -0.6), sy = 13.6 - bob;
    const ex = sx + Math.sin(th) * 3, ey = sy + Math.cos(th) * 3;
    const hx = ex + Math.sin(th - 0.9) * 2.6, hy = ey + Math.cos(th - 0.9) * 2.6;
    R.capsule(sx, sy, ex, ey, 1.2, 1);
    R.capsule(ex, ey, hx, hy, 1.1, 1);
    R.circle(hx, hy, 1.3, 0);
  };
  // back limbs first
  leg(phase + 0.5, false);
  arm(phase, false);
  // scarf tail, streaming behind
  let px = cx - 2.4, py = 11.6 - bob;
  for (let i = 1; i <= 3; i++) {
    const nx = px - 2.6 * (0.4 + 0.6 * run) - (air ? 0.4 : 0), ny = py + Math.sin(TAU * phase * 2 + i * 1.3) * 1.1 * run + (1 - run) * 2.2 - (air ? 1.2 : 0);
    R.capsule(px, py, nx, ny, 1.25, 2);
    px = nx; py = ny;
  }
  R.capsule(cx, 13.2 - bob, cx, 18.4 - bob, 3.1, 1);           // torso
  R.capsule(cx - 2.6, 11.7 - bob, cx + 2.8, 11.7 - bob, 1.3, 2);  // scarf around the neck
  leg(phase, true);
  R.circle(cx + 0.6, 6.4 - bob, 5.7, 0);                        // the head: the dot itself
  arm(phase + 0.5, true);
  const ey = Math.round(5.6 - bob);
  R.dot(cx + 2.6, ey, '#1a2238').dot(cx + 2.6, ey + 1, '#1a2238').dot(cx + 4.6, ey, '#1a2238').dot(cx + 4.6, ey + 1, '#1a2238');
  return R.toCanvas(HERO_RAMPS);
}
