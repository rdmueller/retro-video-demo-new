// Act 2 — worlds that scroll. The dot falls out of the maze tunnel into a
// night landscape, grows a body and starts to run. At 1991 it grabs a chip:
// an upgrade wave spreads from the hero and repaints the same world in
// 16 bits, at sunrise. The level is derived from the hero's jump script.
import { T } from '../film.js';
import { rng, clamp, lerp, seg, smooth, easeOut, easeIn, fbm, vnoise, makeCanvas, mod } from '../lib/util.js';
import { text, textS, sprite, tint, heroFrame, Raster } from '../lib/pixel.js';
import { ALIEN_ROWS, drawDot } from './arcade.js';

export const W = 256, H = 240;
const TILE = 16, GY = 192, G = 1152;
const RUN0 = 60, UP = T.snes, STOP = 88.75;
const X0 = 64, V8 = 64, V16 = 96;
const X_UP = X0 + V8 * (UP - RUN0);
const X_DOOR = X_UP + V16 * (STOP - UP) + 14;

// hero x in world pixels
export function heroX(t) {
  if (t < 58) return 4;
  if (t < 59.5) return 4 + 40 * (t - 58);
  if (t < RUN0) return X0;
  if (t < UP) return X0 + V8 * (t - RUN0);
  if (t < STOP) return X_UP + V16 * (t - UP);
  return lerp(X_UP + V16 * (STOP - UP), X_DOOR, easeOut(seg(t, STOP, STOP + 0.4)));
}

// the choreography: [time, air time, kind, extra]
const SCRIPT = [
  [61.0, 0.5, 'hop'], [62.0, 0.75, 'gap'], [64.0, 0.5, 'stomp', 1], [65.5, 0.5, 'up', 32], [67.0, 0.5, 'plat'],
  [68.0, 0.5, 'down', -32], [69.0, 0.5, 'bump'], [70.0, 0.75, 'gap'], [71.0, 0.5, 'stomp', 2], [73.0, 0.5, 'hop'], [73.75, 0.5, 'chip'],
  [75.0, 0.75, 'gap'], [76.0, 0.5, 'stomp', 1], [77.5, 0.5, 'up', 48], [79.0, 0.5, 'plat'], [80.0, 0.75, 'down', -48],
  [81.0, 0.5, 'bump'], [82.0, 0.75, 'gap'], [83.0, 0.5, 'stomp', 2], [85.0, 0.5, 'up', 32], [86.0, 0.5, 'up', 32], [87.0, 0.75, 'down', -64],
];
const COIN_SPANS = [[61.125, 61.375, 0.125], [63.0, 63.75, 0.25], [66.25, 66.75, 0.25], [67.125, 67.375, 0.125], [69.75, 69.75, 0.25], [72.75, 72.75, 0.25],
  [75.125, 75.625, 0.125], [78.25, 78.875, 0.125], [79.125, 79.375, 0.125], [81.625, 81.875, 0.125], [84.625, 84.875, 0.125], [86.625, 86.875, 0.125]];

let PLAN = null;
export function scrollerPlan() {
  if (PLAN) return PLAN;
  const arcs = [];          // {t0, T, h0, h1}
  const ev = [];
  const gaps = [], plats = [], blocks = [], enemies = [], coins = [];
  let h = 0, plat = null, chip = null;
  const snapUp = (x) => Math.ceil(x / TILE) * TILE, snapDn = (x) => Math.floor(x / TILE) * TILE;
  for (const [t0, Tj, kind, ex] of SCRIPT) {
    const xa = heroX(t0), xb = heroX(t0 + Tj);
    const big = Tj > 0.6;
    if (kind === 'stomp') {
      let t = t0;
      arcs.push({ t0: t, T: Tj, h0: h, h1: h + 9 });
      ev.push({ t, type: 'jump' });
      for (let i = 0; i < ex; i++) {
        t += 0.5;
        enemies.push({ x: heroX(t), h, t });
        ev.push({ t, type: 'stomp' });
        arcs.push({ t0: t, T: 0.5, h0: h + 9, h1: i < ex - 1 ? h + 9 : h });
      }
      ev.push({ t: t + 0.5, type: 'land' });
      continue;
    }
    let h1 = h;
    if (kind === 'up' || kind === 'down') h1 = h + ex;
    arcs.push({ t0, T: Tj, h0: h, h1 });
    ev.push({ t: t0, type: 'jump', big }, { t: t0 + Tj, type: 'land' });
    if (kind === 'gap') gaps.push([snapUp(xa + 5), snapDn(xb - 5)]);
    if (kind === 'up') { if (plat) plat.x1 = snapUp(xa + 6); plat = { x0: snapDn(xb - 8), x1: 1e9, h: h1 }; plats.push(plat); }
    if (kind === 'plat') { plat.x1 = snapUp(xa + 6); plat = { x0: snapDn(xb - 8), x1: 1e9, h }; plats.push(plat); }
    if (kind === 'down') { plat.x1 = snapUp(xa + 6); plat = null; }
    const apexT = t0 + Tj / 2, apexH = h + (G * Tj * Tj) / 8;
    if (kind === 'bump') { blocks.push({ x: Math.round((heroX(apexT) - 8) / TILE) * TILE, h: Math.round(apexH + (t0 < UP ? 16 : 27)), t: apexT }); ev.push({ t: apexT, type: 'bump' }); }
    if (kind === 'chip') { chip = { x: heroX(apexT), h: apexH + 8, t: apexT }; ev.push({ t: apexT, type: 'chip' }); }
    h = h1;
  }
  const heightAt = (t) => {
    let cur = 0;
    for (const a of arcs) {
      if (t < a.t0) break;
      if (t < a.t0 + a.T) { const tau = t - a.t0, v0 = (a.h1 - a.h0 + (G * a.T * a.T) / 2) / a.T; return [a.h0 + v0 * tau - (G * tau * tau) / 2, true]; }
      cur = a.h1;
    }
    return [cur, false];
  };
  for (const [a, b, st] of COIN_SPANS) for (let t = a; t <= b + 1e-6; t += st) {
    coins.push({ x: heroX(t), h: heightAt(t)[0] + 8, t });
    ev.push({ t, type: 'coin' });
  }
  for (const b of blocks) ev.push({ t: b.t + 0.02, type: 'gem' });
  ev.push({ t: 59.5, type: 'sprout' }, { t: 89.25, type: 'door' });
  ev.sort((a, b) => a.t - b.t);
  PLAN = { arcs, gaps, plats, blocks, enemies, coins, chip, heightAt, events: ev };
  return PLAN;
}

// ----------------------------------------------------------------- 8-bit art
const P8 = { W: '#fcfcfc', B: '#0078f8', R: '#f83800' };
const HEAD8 = ['...WWWWWW...', '..WWWWWWWW..', '.WWWWWWWWWW.', '.WWWWWBWWBW.', '.WWWWWBWWBW.', '.WWWWWWWWWW.', '..WWWWWWWW..',
  '.RRRRRRRRR..', 'RR..BBBBBB..', 'R...BBBBBBW.', '...WBBBBBB..', '....BBBBBB..'];
const LEGS8 = {
  stand: ['....BB.BB...', '....BB.BB...', '....BB.BB...', '...RRR.RRR..'],
  a: ['...BBB.BBB..', '..BB.....BB.', '.BB.......BB', '.RR.......RR'],
  b: ['....BBBBB...', '....BBBB....', '.....BBB....', '....RRRR....'],
  jump: ['...BBB.BBB..', '..BB....BB..', '.RR.....RR..', '............'],
};
function tile(fn, s = 16) { const c = makeCanvas(s, s); fn(c.getContext('2d')); return c; }
function art8() {
  const A = {};
  A.hero = {}; for (const k in LEGS8) A.hero[k] = sprite([...HEAD8, ...LEGS8[k]], P8);
  A.ground = tile((g) => {
    g.fillStyle = '#a84c10'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#5c2400'; for (const [x, y] of [[3, 7], [4, 7], [10, 9], [11, 9], [6, 13], [13, 12], [1, 11]]) g.fillRect(x, y, 1, 1);
    g.fillStyle = '#00a800'; g.fillRect(0, 0, 16, 4); for (let x = 0; x < 16; x += 4) g.fillRect(x, 4, 2, 1);
    g.fillStyle = '#58f858'; g.fillRect(0, 0, 16, 1); for (let x = 1; x < 16; x += 4) g.fillRect(x, 1, 1, 1);
  });
  A.dirt = tile((g) => { g.fillStyle = '#a84c10'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#5c2400'; for (const [x, y] of [[3, 3], [4, 3], [10, 6], [11, 6], [6, 11], [13, 12], [1, 9]]) g.fillRect(x, y, 1, 1); });
  A.stone = tile((g) => { g.fillStyle = '#20306c'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#7c8cb4'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#bcc8e8'; g.fillRect(1, 1, 14, 1); g.fillRect(1, 1, 1, 14); g.fillStyle = '#20306c'; g.fillRect(7, 5, 2, 1); g.fillRect(4, 10, 3, 1); });
  A.block = [0, 1].map((f) => tile((g) => { g.fillStyle = '#7c4800'; g.fillRect(0, 0, 16, 16); g.fillStyle = f ? '#fcd8a8' : '#f8a800'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#fcfcfc'; g.fillRect(6, 5, 4, 6); g.fillRect(5, 6, 6, 4); g.fillStyle = '#7c4800'; for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) g.fillRect(x, y, 1, 1); }));
  A.used = tile((g) => { g.fillStyle = '#3c2000'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#7c4800'; g.fillRect(1, 1, 14, 14); });
  A.wall = tile((g) => { g.fillStyle = '#20306c'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#3c5cb0'; g.fillRect(0, 0, 15, 7); g.fillRect(8, 8, 8, 7); g.fillRect(0, 8, 7, 7); });
  const pal = { X: '#f878f8' };
  A.enemy = ALIEN_ROWS[1].map((m) => sprite(m, pal));
  return A;
}

// ----------------------------------------------------------------- 16-bit art
function art16() {
  const A = {};
  A.hero = { run: [], jump: heroFrame(0.2, { air: true }), stand: heroFrame(0, { run: 0 }) };
  for (let i = 0; i < 8; i++) A.hero.run.push(heroFrame(i / 8));
  const R = rng(1991);
  A.ground = tile((g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const n = fbm(x / 5, y / 5, 3, 3) + (y % 6 === 0 ? -0.07 : 0);
      g.fillStyle = ['#4e2a14', '#683a1a', '#845022', '#9a642c'][clamp(Math.floor(n * 5 - 0.4), 0, 3)];
      g.fillRect(x, y, 1, 1);
    }
    for (let x = 0; x < 16; x++) {
      const d = 5 + Math.round(Math.sin(x * 1.1) * 1.2 + (x % 5 === 2 ? 1.5 : 0));
      for (let y = 0; y < d; y++) { g.fillStyle = y === 0 ? '#d2ff8c' : y < 2 ? '#86e24e' : y < d - 1 ? '#3aaa3c' : '#1c7030'; g.fillRect(x, y, 1, 1); }
    }
  });
  A.dirt = tile((g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const n = fbm(x / 5, (y + 16) / 5, 3, 3) + (y % 6 === 0 ? -0.07 : 0);
      g.fillStyle = ['#4e2a14', '#683a1a', '#845022', '#9a642c'][clamp(Math.floor(n * 5 - 0.4), 0, 3)];
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = '#8c8c9c'; g.fillRect(4, 6, 4, 3); g.fillStyle = '#c4c4d4'; g.fillRect(4, 6, 3, 1);
  });
  A.stone = tile((g) => {
    g.fillStyle = '#2c2440'; g.fillRect(0, 0, 16, 16);
    const st = (x, y, w, h) => { g.fillStyle = '#8c7a8c'; g.fillRect(x + 1, y + 1, w - 1, h - 1); g.fillStyle = '#c0b0b8'; g.fillRect(x + 1, y + 1, w - 1, 1); g.fillRect(x + 1, y + 1, 1, h - 1); g.fillStyle = '#5c4c64'; g.fillRect(x + 1, y + h - 1, w - 1, 1); g.fillRect(x + w - 1, y + 1, 1, h - 1); };
    st(0, 0, 9, 8); st(9, 0, 7, 8); st(-4, 8, 9, 8); st(5, 8, 11, 8);
    g.fillStyle = '#4cb848'; for (let x = 0; x < 16; x++) if ((x * 7) % 5 < 3) g.fillRect(x, 0, 1, 1 + ((x * 3) % 3));
  });
  A.block = [0, 1, 2, 3].map((f) => tile((g) => {
    g.fillStyle = '#4a2a10'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#ffd23c'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#fff2a0'; g.fillRect(1, 1, 14, 2); g.fillRect(1, 1, 2, 14);
    g.fillStyle = '#c86a10'; g.fillRect(1, 13, 14, 2); g.fillRect(13, 1, 2, 14);
    const w = [3, 2.2, 1, 2.2][f];
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(8, 8, w, 3, 0, 0, 7); g.fill();
    g.fillStyle = '#a8c0e8'; g.fillRect(8, 9, Math.max(1, Math.round(w)), 2);
  }));
  A.used = tile((g) => { g.fillStyle = '#2e1c0c'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#7a5630'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#9a7648'; g.fillRect(1, 1, 14, 2); g.fillStyle = '#54381c'; g.fillRect(1, 13, 14, 2); });
  // critter: the cyclops invader, now with volume
  A.enemy = [0, 1].map((f) => {
    const r = new Raster(18, 16);
    r.circle(4.5 + f, 13.5, 1.8, 1).circle(13.5 - f, 13.5, 1.8, 1);
    r.capsule(9, 7.5, 9, 8.5, 6.2, 0);
    r.circle(10, 7, 2.8, 2);
    r.dot(11, 7, '#1a1030').dot(11, 6, '#1a1030').dot(10, 7, '#1a1030');
    return r.toCanvas([['#7a1c7a', '#d048c8', '#ff94f0'], ['#3a1050', '#6a2890', '#9a50c0'], ['#c8d0e8', '#ffffff', '#ffffff']]);
  });
  A.coin = [3.2, 2.4, 1, 2.4].map((w) => tile((g) => {
    g.fillStyle = '#1a2a50'; g.beginPath(); g.ellipse(5, 5, w + 1, 4.2, 0, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(5, 5, w, 3.2, 0, 0, 7); g.fill();
    g.fillStyle = '#a8c4f0'; g.fillRect(5, 6, Math.max(1, Math.round(w)), 2);
  }, 10));
  // parallax layers (512 px, periodic)
  const ridge = (x, seed, amps) => { let v = 0; amps.forEach(([k, a], i) => { v += a * Math.sin((x / 512) * Math.PI * 2 * k + seed * (i + 1) * 1.7); }); return v; };
  A.far = makeCanvas(512, 240);
  {
    const g = A.far.getContext('2d');
    for (let x = 0; x < 512; x++) {
      const top = 128 - ridge(x, 1, [[2, 16], [5, 9], [11, 5], [23, 2]]) - Math.abs(ridge(x, 3, [[3, 12], [7, 6]]));
      for (let y = Math.round(top); y < 240; y++) {
        const d = y - top;
        g.fillStyle = d < 2 ? '#ffd0c8' : d < 7 && ((x + y) % 3) ? '#c88cc8' : d < 26 ? '#8a5ca8' : '#6a4a98';
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  A.mid = makeCanvas(512, 240);
  {
    const g = A.mid.getContext('2d');
    for (let x = 0; x < 512; x++) {
      const top = 158 - ridge(x, 2, [[3, 10], [7, 5], [13, 3]]);
      g.fillStyle = '#2a7a6a'; g.fillRect(x, Math.round(top), 1, 240);
      g.fillStyle = '#4aa880'; g.fillRect(x, Math.round(top), 1, 2);
    }
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(R() * 512), top = 158 - ridge(x, 2, [[3, 10], [7, 5], [13, 3]]), s = 5 + R() * 5;
      g.fillStyle = '#1a5a50'; g.beginPath(); g.moveTo(x, top - s * 2); g.lineTo(x + s * 0.8, top + 1); g.lineTo(x - s * 0.8, top + 1); g.fill();
      g.fillStyle = '#3a9070'; g.fillRect(x - 1, Math.round(top - s * 2) + 1, 1, Math.round(s));
    }
  }
  A.near = makeCanvas(512, 240);
  {
    const g = A.near.getContext('2d');
    for (let i = 0; i < 22; i++) {
      const x = i * 23 + R() * 10, s = 0.7 + R() * 0.7;
      for (const [col, dy, rr] of [['#0e4a2a', 0, 10], ['#1e8a3a', -2, 8], ['#6ad05a', -5, 4]]) {
        g.fillStyle = col;
        for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(Math.round(x + (k - 1) * 9 * s), Math.round(GY - 4 * s + dy - (k === 1 ? 4 * s : 0)), rr * s, 0, 7); g.fill(); }
      }
    }
  }
  A.cloud = makeCanvas(512, 120);
  {
    const g = A.cloud.getContext('2d');
    for (let i = 0; i < 7; i++) {
      const cx = i * 73 + R() * 30, cy = 30 + R() * 50, s = 0.6 + R() * 0.6;
      const puffs = Array.from({ length: 5 }, (_, k) => [cx + (k - 2) * 13 * s, cy - Math.sin((k / 4) * Math.PI) * 9 * s, (9 + R() * 4) * s]);
      for (const [col, dy] of [['#a85c98', 3], ['#ff9ab0', 0], ['#ffe0d0', -2]]) { g.fillStyle = col; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(Math.round(x), Math.round(y + dy), dy < 0 ? r * 0.7 : r, 0, 7); g.fill(); } }
    }
  }
  return A;
}

function chipIcon(g, x, y, t, hi) {
  x = Math.round(x) - 6; y = Math.round(y) - 6;
  const f = Math.floor(t * 10) % 2;
  g.fillStyle = hi ? '#101830' : '#000'; g.fillRect(x, y, 12, 12);
  g.fillStyle = f ? '#ffffff' : (hi ? '#40e8ff' : '#3cbcfc'); g.fillRect(x + 2, y + 2, 8, 8);
  g.fillStyle = hi ? '#0a3a60' : '#0078f8'; g.fillRect(x + 4, y + 4, 4, 4);
  g.fillStyle = f ? '#3cbcfc' : '#ffffff';
  for (let i = 0; i < 3; i++) { g.fillRect(x + 2 + i * 3, y - 1, 2, 1); g.fillRect(x + 2 + i * 3, y + 12, 2, 1); g.fillRect(x - 1, y + 2 + i * 3, 1, 2); g.fillRect(x + 12, y + 2 + i * 3, 1, 2); }
}

// ----------------------------------------------------------------- the act
export class Scroller {
  constructor() {
    this.p = scrollerPlan();
    this.a8 = art8();
    this.a16 = art16();
    const R = rng(85);
    this.stars = Array.from({ length: 70 }, () => [Math.floor(R() * 512), Math.floor(R() * 150), R()]);
    this.hills = Array.from({ length: 14 }, (_, i) => ({ x: i * 150 + R() * 70, r: 26 + R() * 30 }));
    this.tmp = makeCanvas(W, H);
  }

  camX(t) { return Math.max(0, heroX(t) - 80); }

  groundAt(x) { for (const [a, b] of this.p.gaps) if (x >= a && x < b) return false; return x < X_DOOR + 400; }

  draw(g, t) {
    const hx = heroX(t), cam = this.camX(t);
    const wave = seg(t, UP, UP + 1.5);
    if (wave <= 0) this.frame(g, t, false);
    else if (wave >= 1) this.frame(g, t, true);
    else {
      // both generations of the same world; the new one spreads in a circle
      this.frame(g, t, false);
      const tg = this.tmp.getContext('2d');
      this.frame(tg, t, true);
      const [hh] = this.p.heightAt(t);
      const cx = hx - cam, cy = GY - hh - 10, r = easeOut(wave) * 330;
      g.save();
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
      g.drawImage(this.tmp, 0, 0);
      g.restore();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#40e8ff'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, Math.max(0, r - 5), 0, Math.PI * 2); g.stroke();
      if (wave < 0.12) { g.fillStyle = `rgba(255,255,255,${1 - wave / 0.12})`; g.fillRect(0, 0, W, H); }
    }
    // iris out at the castle door
    const iris = seg(t, 89.3, 89.95);
    if (iris > 0) {
      const cx = X_DOOR - cam, cy = GY - 16, r = (1 - easeIn(iris)) * 300;
      g.fillStyle = '#000';
      g.beginPath(); g.rect(0, 0, W, H); g.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2, true); g.fill('evenodd');
    }
  }

  frame(g, t, hi) {
    const p = this.p, A = hi ? this.a16 : this.a8;
    const cam = Math.round(this.camX(t) * (hi ? 2 : 1)) / (hi ? 2 : 1);
    const sx = (x) => Math.round(x - cam);
    // ---- sky
    if (!hi) {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (const [x, y, b] of this.stars) { if (Math.sin(t * 3 + b * 40) > -0.6) { g.fillStyle = b > 0.8 ? '#fcfcfc' : '#7c7cfc'; g.fillRect(mod(x - cam * 0.1, 512) - 128, y, 1, 1); } }
      const mx = 190 - cam * 0.03;
      g.fillStyle = '#fcfcfc'; g.beginPath(); g.arc(Math.round(mx), 44, 13, 0, 7); g.fill();
      g.fillStyle = '#bcbcbc'; g.fillRect(Math.round(mx) - 5, 40, 3, 3); g.fillRect(Math.round(mx) + 3, 47, 4, 3); g.fillRect(Math.round(mx) + 1, 36, 2, 2);
      for (const h of this.hills) {
        const x = mod(h.x - cam * 0.35, 2100) - 200;
        if (x < -90 || x > W + 90) continue;
        for (let y = 0; y < h.r; y++) {
          const w = Math.round(Math.sqrt(h.r * h.r - (h.r - y) * (h.r - y)) * 1.5);
          g.fillStyle = y < 2 ? '#3c5cfc' : '#0c1c7c'; g.fillRect(Math.round(x - w), GY - h.r + y, w * 2, 1);
        }
      }
    } else {
      // sunrise in 32,768 colours
      const stops = [[20, 16, 70], [70, 30, 120], [190, 60, 130], [255, 130, 90], [255, 205, 120], [255, 240, 190]];
      for (let i = 0; i < 30; i++) {
        const k = (i / 29) * (stops.length - 1), s = Math.min(stops.length - 2, Math.floor(k)), f = k - s;
        g.fillStyle = `rgb(${lerp(stops[s][0], stops[s + 1][0], f) | 0},${lerp(stops[s][1], stops[s + 1][1], f) | 0},${lerp(stops[s][2], stops[s + 1][2], f) | 0})`;
        g.fillRect(0, i * 6, W, 6);
      }
      const sunY = lerp(176, 132, smooth(seg(t, UP, 90)));
      g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(184, sunY, 22, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,240,180,0.35)'; g.beginPath(); g.arc(184, sunY, 30, 0, 7); g.fill();
      const par = (img, k, y = 0, drift = 0) => { const o = mod(cam * k + drift, 512); g.drawImage(img, -o, y); g.drawImage(img, 512 - o, y); };
      par(A.cloud, 0.08, 0, t * 5);
      par(A.far, 0.14);
      // translucent morning mist between the layers
      for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(255,220,220,${0.10 + i * 0.03})`; g.fillRect(0, 150 + i * 9 + Math.round(Math.sin(t * 0.7 + i) * 2), W, 5); }
      par(A.mid, 0.3);
      par(A.near, 0.6);
    }
    if (!hi) {
      for (let i = 0; i < 40; i++) {                       // bushes
        const bx = 150 + i * 97 + ((i * 53) % 40);
        if (bx < cam - 40 || bx > cam + W + 10 || !this.groundAt(bx) || !this.groundAt(bx + 24)) continue;
        const n = 1 + (i % 3);
        g.fillStyle = '#00a800';
        for (let k = 0; k < n; k++) { g.fillRect(sx(bx + k * 10), GY - 8, 12, 8); g.fillRect(sx(bx + k * 10) + 2, GY - 11, 8, 3); }
        g.fillStyle = '#58f858'; for (let k = 0; k < n; k++) g.fillRect(sx(bx + k * 10) + 3, GY - 9, 2, 2);
      }
    }
    // ---- start cliff with the tunnel mouth
    if (cam < 40) {
      for (let y = 0; y < H; y += 16) { if (!hi && y >= 96 && y < 128) continue; g.drawImage(hi ? A.stone : this.a8.wall, sx(-16), y); if (hi && y >= 96 && y < 128) { g.fillStyle = '#0a0612'; g.fillRect(sx(-16), y, 16, 16); } }
    }
    // ---- ground (with gaps), water in the gaps for the 16-bit world
    const c0 = Math.floor(cam / TILE) * TILE;
    for (let x = c0; x < cam + W + TILE; x += TILE) {
      if (this.groundAt(x + 8)) { g.drawImage(A.ground, sx(x), GY); g.drawImage(A.dirt, sx(x), GY + 16); g.drawImage(A.dirt, sx(x), GY + 32); }
      else if (hi) {
        g.fillStyle = '#143a78'; g.fillRect(sx(x), GY + 10, TILE, 38);
        g.fillStyle = 'rgba(120,200,255,0.55)'; g.fillRect(sx(x), GY + 8 + Math.round(Math.sin(t * 4 + x * 0.3) * 1.5), TILE, 3);
        g.fillStyle = 'rgba(255,255,255,0.7)'; if ((Math.floor(t * 6) + x / 16) % 3 < 1) g.fillRect(sx(x) + 4, GY + 9, 6, 1);
      }
    }
    // ---- platforms
    for (const pl of p.plats) {
      if (pl.x1 < cam - 16 || pl.x0 > cam + W + 16) continue;
      for (let x = pl.x0; x < pl.x1; x += TILE) {
        g.drawImage(A.stone, sx(x), GY - pl.h);
        if (hi && (x / TILE) % 3 === 0) { g.fillStyle = '#2e8a3a'; g.fillRect(sx(x) + 6, GY - pl.h + 16, 1, 5 + ((x / 16) % 4)); }
      }
    }
    // ---- castle (the way into the next era)
    this.castle(g, sx(X_DOOR), t, hi);
    // ---- blocks
    for (const b of p.blocks) {
      if (b.x < cam - 16 || b.x > cam + W) continue;
      const a = t - b.t;
      const off = a >= 0 && a < 0.16 ? -Math.sin((a / 0.16) * Math.PI) * 5 : 0;
      const img = a >= 0 ? A.used : A.block[Math.floor(t * 4) % A.block.length];
      g.drawImage(img, sx(b.x), Math.round(GY - b.h - 16 + off));
      if (a >= 0 && a < 0.6) {               // a dot pops out
        const y = GY - b.h - 22 - Math.sin(Math.min(1, a / 0.4) * Math.PI * 0.5) * 26;
        g.globalAlpha = a > 0.45 ? 1 - (a - 0.45) / 0.15 : 1;
        this.coin(g, sx(b.x) + 8, y, t, hi); g.globalAlpha = 1;
      }
    }
    // ---- coins: the dots of the maze, now treasure
    for (const c of p.coins) {
      if (c.x < cam - 10 || c.x > cam + W + 10) continue;
      const a = t - c.t;
      if (a < 0) this.coin(g, sx(c.x), GY - c.h - 3, t + c.x * 0.01, hi);
      else if (a < 0.25) { g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { const an = k * 1.57 + a * 8; g.fillRect(sx(c.x) + Math.cos(an) * a * 44, GY - c.h - 3 + Math.sin(an) * a * 44, hi ? 1 : 2, hi ? 1 : 2); } }
    }
    // ---- enemies
    for (const e of p.enemies) {
      const a = t - e.t;
      if (a > 0.4) continue;
      const ex = a < 0 ? e.x - 18 * a : e.x;
      if (ex < cam - 20 || ex > cam + W + 20) continue;
      const img = A.enemy[Math.floor(t * 5) % 2], base = GY - e.h;
      if (a < 0) g.drawImage(img, sx(ex) - (img.width >> 1), base - img.height + (hi ? 1 : 0));
      else { g.drawImage(img, sx(ex) - 9, base - 4, 18, 4); g.fillStyle = '#fff'; for (let k = 0; k < 5; k++) g.fillRect(sx(ex) + Math.cos(k * 1.26) * a * 60, base - 6 - Math.abs(Math.sin(k * 1.26)) * a * 50, 2, 2); }
    }
    // ---- chip: the next hardware generation, waiting to be collected
    if (p.chip && t < p.chip.t) { const bob = Math.sin(t * 5) * 2; chipIcon(g, sx(p.chip.x), GY - p.chip.h - 2 + bob, t, hi); }
    // ---- hero
    this.hero(g, t, hi, cam);
    // ---- HUD
    const dots = p.coins.filter((c) => c.t <= t).length + p.blocks.filter((b) => b.t <= t).length;
    const score = 6400 + dots * 100 + p.enemies.filter((e) => e.t <= t).length * 200;
    if (t > 59.6) {
      const col = hi ? '#ffffff' : '#fcfcfc', sh = hi ? '#30184a' : '#000';
      const tx = hi ? textS : (gg, s, x, y, c, _s, sc, al) => text(gg, s, x, y, c, sc, al);
      tx(g, 'PLAYER 1', 12, 10, hi ? '#ffd23c' : col, sh, 1);
      tx(g, String(score).padStart(6, '0'), 12, 20, col, sh, 1);
      this.coin(g, 100, 23, 0, hi); tx(g, 'x' + String(dots).padStart(2, '0'), 108, 20, col, sh, 1);
      tx(g, hi ? 'WORLD 2-1' : 'WORLD 1-1', 244, 10, hi ? '#ffd23c' : col, sh, 1, 'right');
      tx(g, 'TIME ' + String(Math.max(0, 400 - Math.floor((t - 60) * 4))).padStart(3, '0'), 244, 20, col, sh, 1, 'right');
    }
    // ---- captions, drawn in the pixels of their time
    const cap = (t0, year, title) => {
      const a = t - t0;
      if (a < 1.0 || a > 5.0 || (a > 4.6 && Math.floor(a * 16) % 2)) return;
      if (hi) { textS(g, year, 128, 60, '#ffd23c', '#30184a', 2, 'center'); textS(g, title, 128, 80, '#ffffff', '#30184a', 1, 'center'); }
      else { text(g, year, 128, 64, '#fcfcfc', 2, 'center'); text(g, title, 128, 84, '#fcfcfc', 1, 'center'); }
    };
    if (!hi) cap(T.nes, '1985', 'WORLDS THAT SCROLL'); else cap(T.snes + 0.4, '1991', 'SIXTEEN BITS');
  }

  coin(g, x, y, t, hi) {
    x = Math.round(x); y = Math.round(y);
    if (hi) { g.drawImage(this.a16.coin[mod(Math.floor(t * 8), 4)], x - 5, y - 5); return; }
    const f = mod(Math.floor(t * 6), 4);
    g.fillStyle = '#fcfcfc';
    if (f === 2) g.fillRect(x - 1, y - 3, 2, 6); else if (f % 2) { g.fillRect(x - 2, y - 3, 4, 6); } else { g.fillRect(x - 2, y - 3, 4, 6); g.fillRect(x - 3, y - 2, 6, 4); }
  }

  hero(g, t, hi, cam) {
    const p = this.p, x = heroX(t) - cam;
    if (t < 59.5) {                      // still a dot, flying out of the tunnel
      const tau = t - 58, y = 116 - 60 * tau + 72 * tau * tau;
      if (t >= 58) drawDot(g, x, y, 1, 1, 0, t);
      return;
    }
    const [h, air] = p.heightAt(t);
    const enter = seg(t, 89.0, 89.4);
    if (enter >= 1) return;
    let img, w, hh;
    const running = t >= RUN0 && t < STOP + 0.3;
    if (hi) {
      img = air ? this.a16.hero.jump : running ? this.a16.hero.run[mod(Math.floor(heroX(t) / 7), 8)] : this.a16.hero.stand;
      w = 26; hh = 30;
      // dash after-images: more sprites, more speed
      if (running && t > UP + 0.2) for (let k = 3; k >= 1; k--) { const tt = t - k * 0.05; const [h2] = p.heightAt(tt); g.globalAlpha = 0.1 * (4 - k); g.drawImage(img, Math.round(heroX(tt) - cam - 13), Math.round(GY - h2 - 29)); }
      g.globalAlpha = 1 - enter;
      g.drawImage(img, Math.round(x - 13), Math.round(GY - h - 29));
      g.globalAlpha = 1;
      return;
    }
    const A = this.a8.hero;
    img = air ? A.jump : running ? (mod(Math.floor(heroX(t) / 10), 2) ? A.a : A.b) : A.stand;
    const sprout = seg(t, 59.5, 59.95);
    if (sprout < 1) {
      // the dot lands and a body grows beneath it
      const y = lerp(GY - 7, GY - 16, easeOut(sprout));
      g.save(); g.beginPath(); g.rect(0, 0, W, GY); g.clip();
      g.drawImage(A.stand, Math.round(x - 6), Math.round(y));
      g.restore();
      return;
    }
    g.drawImage(img, Math.round(x - 6), Math.round(GY - h - 16));
  }

  castle(g, x, t, hi) {
    if (x > W + 80 || x < -140) return;
    const st = hi ? this.a16.stone : this.a8.stone;
    // wall and tower
    for (let c = -2; c < 8; c++) for (let r = 0; r < (c >= 1 && c <= 4 ? 9 : 6); r++) {
      if (c >= -1 && c <= 0 && r < 2) continue;                    // the doorway
      g.drawImage(st, x + c * 16, GY - 16 - r * 16);
    }
    for (let c = -2; c < 8; c += 2) g.drawImage(st, x + c * 16, GY - 16 - (c >= 1 && c <= 4 ? 9 : 6) * 16);
    // door
    const open = smooth(seg(t, 88.6, 89.1));
    g.fillStyle = hi ? '#0a0612' : '#000'; g.fillRect(x - 16, GY - 32, 32, 32);
    g.fillStyle = hi ? '#5a3418' : '#7c4800';
    g.fillRect(x - 16, GY - 32, Math.round(16 * (1 - open)), 32); g.fillRect(x + 16 - Math.round(16 * (1 - open)), GY - 32, Math.round(16 * (1 - open)), 32);
    if (hi) {
      // banner with the invaders' emblem, and two torches
      g.fillStyle = '#b01838'; g.fillRect(x + 28, GY - 132, 24, 34); g.fillStyle = '#e03a5a'; g.fillRect(x + 28, GY - 132, 24, 3);
      g.drawImage(this.emblem || (this.emblem = tint(sprite(ALIEN_ROWS[1][0], { X: '#fff' }), '#ffd23c')), x + 34, GY - 120);
      for (const tx of [-28, 22]) {
        g.fillStyle = '#5a3418'; g.fillRect(x + tx, GY - 44, 3, 10);
        const f = Math.floor(t * 12) % 3;
        g.fillStyle = '#ff8a1a'; g.fillRect(x + tx - 1, GY - 50 - f, 5, 6 + f); g.fillStyle = '#ffe66a'; g.fillRect(x + tx, GY - 48, 3, 4);
        g.fillStyle = 'rgba(255,170,60,0.16)'; g.beginPath(); g.arc(x + tx + 1, GY - 46, 16 + f, 0, 7); g.fill();
      }
    }
  }
}
