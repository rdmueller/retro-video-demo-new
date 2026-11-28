// Act 3 — 1993, through the hero's eyes. A real grid raycaster in software:
// DDA walls with sliding doors, floor and ceiling casting, billboard sprites
// with a depth buffer, torch light per cell. 320x200, like it was.
import { T } from '../film.js';
import { rng, clamp, lerp, seg, smooth, easeIn, easeOut, vnoise, fbm, makeCanvas } from '../lib/util.js';
import { text, textS } from '../lib/pixel.js';
import { ALIEN_ROWS, drawDot } from './arcade.js';

export const RW = 320, RH = 200;
const VH = 168;                       // view height; the rest is the status bar
const T0 = T.dungeon, WALK0 = 91.0, WALK1 = 105.0;

const MAP = [
  '####################',
  '####################',
  '#...D...B###########',
  '#######.#####......E',
  '#######.#####.######',
  '#######.##B##.######',
  '#######.......######',
  '#######.......######',
  '########.....#######',
  '####################',
];
const MW = MAP[0].length, MH = MAP.length;
const PATH = [[1.5, 2.5], [7.5, 2.5], [7.5, 7.5], [13.5, 7.5], [13.5, 3.5], [18.62, 3.5]];
const TORCHES = [[2.5, 2.12], [6.4, 2.88], [7.12, 4.6], [9.5, 6.12], [11.5, 8.88], [13.88, 5.5], [15.5, 3.12], [17.5, 3.88]];
const ENEMY = { x: 12.7, y: 7.5, die: 98.5 };
const SHOTS = [97.5, 98.0, 98.5];     // impact times; each shot flies for a quarter of a second

// ---- path -----------------------------------------------------------------
const SEGLEN = [];
let PLEN = 0;
for (let i = 0; i < PATH.length - 1; i++) { const l = Math.hypot(PATH[i + 1][0] - PATH[i][0], PATH[i + 1][1] - PATH[i][1]); SEGLEN.push(l); PLEN += l; }
function onPath(s) {
  s = clamp(s, 0, PLEN);
  for (let i = 0; i < SEGLEN.length; i++) {
    if (s <= SEGLEN[i] || i === SEGLEN.length - 1) { const f = s / SEGLEN[i]; return [lerp(PATH[i][0], PATH[i + 1][0], f), lerp(PATH[i][1], PATH[i + 1][1], f)]; }
    s -= SEGLEN[i];
  }
  return PATH[PATH.length - 1];
}
const sAt = (t) => PLEN * seg(t, WALK0, WALK1);
export function camAt(t) {
  const s = sAt(t);
  const a = onPath(s - 0.28), b = onPath(s + 0.28), f0 = onPath(s - 0.42), f1 = onPath(s + 0.42);
  let dx = f1[0] - f0[0], dy = f1[1] - f0[1];
  if (Math.hypot(dx, dy) < 1e-4) { dx = 1; dy = 0; }
  const ang = Math.atan2(dy, dx) + Math.sin(t * 0.9) * 0.035;
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, a: ang, s };
}

let PLAN = null;
export function dungeonPlan() {
  if (PLAN) return PLAN;
  const ev = [];
  const orbs = [];
  for (const [a, b] of [[91.75, 92.5], [94.0, 95.5], [99.5, 100.5], [101.5, 102.75]]) for (let t = a; t <= b + 1e-6; t += 0.25) {
    const p = onPath(sAt(t) + 0.02);
    orbs.push({ x: p[0], y: p[1], t });
    ev.push({ t, type: 'coin' });
  }
  for (let t = WALK0; t < WALK1; t += 0.5) ev.push({ t, type: 'foot' });
  ev.push({ t: 90.4, type: 'doorOpen' }, { t: 96.6, type: 'growl' }, { t: 103.4, type: 'gate' });
  for (const t of SHOTS) ev.push({ t: t - 0.25, type: 'blast' }, { t, type: t === ENEMY.die ? 'enemyDie' : 'enemyHit' });
  ev.sort((a, b) => a.t - b.t);
  PLAN = { orbs, events: ev };
  return PLAN;
}

// ---- textures (64x64, ABGR packed) -----------------------------------------
const TS = 64;
const rgb = (r, g, b) => (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
function makeTex(fn) { const t = new Uint32Array(TS * TS); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const c = fn(x, y); t[y * TS + x] = c === null ? 0 : rgb(clamp(c[0], 0, 255), clamp(c[1], 0, 255), clamp(c[2], 0, 255)); } return t; }
function stoneAt(x, y, moss) {
  const row = Math.floor(y / 16), off = row % 2 ? 16 : 0, bx = Math.floor((x + off) / 32);
  const ix = (x + off) % 32, iy = y % 16;
  if (ix < 1 || iy < 1) return [28, 26, 34];
  const v = 0.72 + vnoise(bx * 7.3 + row * 3.1, row * 5.7, 5) * 0.4 + (vnoise(x / 3, y / 3, 9) - 0.5) * 0.22;
  let c = [104 * v, 104 * v, 122 * v];
  if (ix < 2 || iy < 2) c = c.map((q) => q * 1.25);
  if (ix > 30 || iy > 14) c = c.map((q) => q * 0.7);
  if (moss) { const m = fbm(x / 9, y / 9, 3, 21); if (m > 0.52) { const k = clamp((m - 0.52) * 6, 0, 1); c = [lerp(c[0], 50, k), lerp(c[1], 110, k), lerp(c[2], 48, k)]; } }
  return c;
}
function buildTextures() {
  const X = {};
  X['#'] = makeTex((x, y) => stoneAt(x, y, false));
  X.m = makeTex((x, y) => stoneAt(x, y, true));
  X.D = makeTex((x, y) => {
    const plank = Math.floor(x / 11), ix = x % 11;
    let v = 0.8 + vnoise(plank * 9.1, y / 14, 3) * 0.35 + (vnoise(x * 2.1, y / 2.5, 4) - 0.5) * 0.12;
    let c = [128 * v, 82 * v, 44 * v];
    if (ix === 0) c = [40, 24, 14];
    if ((y > 7 && y < 13) || (y > 50 && y < 56)) { c = [70, 72, 84]; if (x % 12 === 6 && (y === 10 || y === 53)) c = [170, 172, 188]; }
    if (x > 50 && x < 56 && y > 28 && y < 36) c = [200, 180, 90];
    if (x < 2 || x > 61 || y < 2 || y > 61) c = [36, 30, 30];
    return c;
  });
  X.E = makeTex((x, y) => {
    const v = 0.8 + (vnoise(x / 4, y / 4, 7) - 0.5) * 0.3;
    let c = [92 * v, 96 * v, 112 * v];
    if (x % 16 === 0 || y % 16 === 0) c = [48, 50, 62];
    if ((x % 16 === 8) && (y % 16 === 8)) c = [190, 192, 205];
    const d = Math.hypot(x - 32, y - 30);
    if (d < 13 && d > 9) c = [255, 214, 96];
    if (d < 6) c = [255, 244, 190];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const px = 32 + Math.cos(a) * 18, py = 30 + Math.sin(a) * 18; if (Math.hypot(x - px, y - py) < 2) c = [255, 214, 96]; }
    if (x > 30 && x < 33) c = [22, 22, 30];
    return c;
  });
  const emblem = ALIEN_ROWS[1][0];
  X.B = makeTex((x, y) => {
    let c = stoneAt(x, y, false);
    if (x >= 14 && x < 50 && y >= 4 && y < 58 - Math.abs(x - 32) * 0.35) {
      const fold = 0.85 + 0.15 * Math.sin(x * 0.7);
      c = [176 * fold, 26 * fold, 50 * fold];
      if (y < 7) c = [224, 190, 90];
      const ex = Math.floor((x - 20) / 2), ey = Math.floor((y - 20) / 2);
      if (ex >= 0 && ex < 12 && ey >= 0 && ey < 8 && emblem[ey][ex] === 'X') c = [255, 214, 96];
    }
    return c;
  });
  X.floor = makeTex((x, y) => {
    const ix = x % 32, iy = y % 32, t = Math.floor(x / 32) + Math.floor(y / 32) * 2;
    if (ix < 1 || iy < 1) return [24, 22, 26];
    const v = 0.62 + vnoise(t * 3.3, t * 1.7, 2) * 0.3 + (vnoise(x / 2.5, y / 2.5, 6) - 0.5) * 0.25;
    return [96 * v, 90 * v, 86 * v];
  });
  X.ceil = makeTex((x, y) => {
    const beam = (y % 32) < 6;
    const v = 0.7 + (vnoise(x / 9, y / 2, 8) - 0.5) * 0.3;
    return beam ? [70 * v, 46 * v, 28 * v] : [44 * v, 36 * v, 34 * v];
  });
  // sprites
  X.torch = [0, 1, 2].map((f) => makeTex((x, y) => {
    if (x > 28 && x < 36 && y > 34 && y < 52) return [90, 60, 36];
    if (y >= 30 && y <= 34 && x > 25 && x < 39) return [60, 60, 70];
    const fx = x - 32 + Math.sin(y * 0.5 + f * 2) * 1.5, fy = y - 24;
    const d = Math.hypot(fx / (5.5 - fy * 0.18), fy / 9);
    if (y < 31 && fy > -9 - f && d < 1) return d < 0.45 ? [255, 250, 200] : d < 0.75 ? [255, 190, 60] : [240, 90, 20];
    return null;
  }));
  X.orb = makeTex((x, y) => { const d = Math.hypot(x - 32, y - 32); if (d < 8) return [255, 255, 255]; if (d < 11) return [190, 220, 255]; if (d < 13 && (x + y) % 2) return [120, 170, 255]; return null; });
  X.shot = makeTex((x, y) => { const d = Math.hypot(x - 32, y - 32); return d < 5 ? [255, 255, 255] : d < 8 && (x + y) % 2 ? [160, 220, 255] : null; });
  X.alien = [0, 1].map((f) => makeTex((x, y) => {
    const m = ALIEN_ROWS[1][f];
    const ex = Math.floor((x - 8) / 4), ey = Math.floor((y - 14) / 4);
    if (ex < 0 || ex >= 12 || ey < 0 || ey >= 8 || m[ey][ex] !== 'X') {
      const d = Math.hypot((x - 32) / 9, (y - 30) / 7);          // the eye fills the gap in the sprite
      if (d < 1) return d < 0.45 ? [20, 16, 40] : [255, 255, 255];
      return null;
    }
    const sh = 0.75 + 0.35 * ((64 - y) / 64) + ((x % 4 === 0 || y % 4 === 0) ? -0.1 : 0);
    return [208 * sh, 72 * sh, 200 * sh];
  }));
  return X;
}

export class Dungeon {
  constructor() {
    this.p = dungeonPlan();
    this.X = buildTextures();
    this.canvas = makeCanvas(RW, RH);
    this.g = this.canvas.getContext('2d');
    this.img = this.g.createImageData(RW, VH);
    this.buf = new Uint32Array(this.img.data.buffer);
    this.zbuf = new Float32Array(RW);
    // static light map from the torches
    this.light = new Float32Array(MW * MH * 16);        // 4x4 samples per cell
    for (let j = 0; j < MH * 4; j++) for (let i = 0; i < MW * 4; i++) {
      const x = (i + 0.5) / 4, y = (j + 0.5) / 4;
      let l = 0.2;
      for (const [tx, ty] of TORCHES) { const d2 = (x - tx) ** 2 + (y - ty) ** 2; l += 1.25 / (1 + d2 * 1.1); }
      this.light[j * MW * 4 + i] = l;
    }
    this.weapon = this.makeWeapon();
    this.wallType = (mx, my) => {
      const c = MAP[my][mx];
      if (c === '#') return ((mx * 7 + my * 13) % 5 === 0) ? 'm' : '#';
      return c;
    };
  }

  makeWeapon() {
    const c = makeCanvas(96, 72), g = c.getContext('2d');
    // a dot launcher: the hero still fights with what it is made of
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
    poly([[30, 72], [66, 72], [58, 22], [38, 22]], '#3a3e52');
    poly([[30, 72], [38, 72], [42, 22], [38, 22]], '#565c78');
    poly([[58, 72], [66, 72], [58, 22], [55, 22]], '#22242f');
    g.fillStyle = '#7a82a8'; g.fillRect(36, 18, 24, 6); g.fillStyle = '#1a1c26'; g.fillRect(40, 20, 16, 3);
    g.fillStyle = '#e8eefc'; g.fillRect(44, 12, 8, 8); g.fillRect(43, 13, 10, 6);
    g.fillStyle = '#ffd23c'; g.fillRect(34, 44, 28, 3); g.fillRect(33, 58, 30, 3);
    // gloved hand
    g.fillStyle = '#dfe6f4'; g.fillRect(58, 50, 16, 22); g.fillRect(54, 54, 8, 10); g.fillStyle = '#aab6cc'; g.fillRect(70, 50, 4, 22); g.fillRect(58, 60, 12, 1);
    return c;
  }

  lightAt(x, y, gate) {
    const i = clamp(Math.floor(x * 4), 0, MW * 4 - 1), j = clamp(Math.floor(y * 4), 0, MH * 4 - 1);
    let l = this.light[j * MW * 4 + i];
    if (gate > 0) { const d2 = (x - 19.5) ** 2 + (y - 3.5) ** 2; l += gate * 5 / (1 + d2 * 0.35); }
    return l;
  }

  render(t) {
    const { buf, zbuf, X } = this;
    const cam = camAt(t);
    const walking = t > WALK0 && t < WALK1;
    const bob = walking ? Math.abs(Math.sin((t - WALK0) * Math.PI * 2)) : 0;         // two steps per second, on the beat
    const horizon = Math.round(VH / 2 + bob * 3 - 2);
    const dirX = Math.cos(cam.a), dirY = Math.sin(cam.a), plX = -dirY * 0.66, plY = dirX * 0.66;
    const doorOpen = { D: smooth(seg(t, 90.4, 91.5)), E: smooth(seg(t, 103.4, 104.9)) };
    const gate = doorOpen.E;
    const flick = 0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 7.1);
    const shadeLv = (l) => Math.min(20, Math.floor(l * 16)) / 16;           // banded light levels, like a colormap
    // ---- floor and ceiling
    const r0x = dirX - plX, r0y = dirY - plY, r1x = dirX + plX, r1y = dirY + plY;
    const fl = X.floor, ce = X.ceil;
    for (let y = 0; y < VH; y++) {
      const isFloor = y > horizon;
      const p = isFloor ? y - horizon : horizon - y;
      if (p === 0) { buf.fill(0xff000000, y * RW, (y + 1) * RW); continue; }
      const rowD = (0.5 * VH) / p;
      const stepX = (rowD * (r1x - r0x)) / RW, stepY = (rowD * (r1y - r0y)) / RW;
      let fx = cam.x + rowD * r0x, fy = cam.y + rowD * r0y;
      const fog = 1 / (1 + rowD * rowD * 0.09);
      const tex = isFloor ? fl : ce;
      let o = y * RW;
      for (let x = 0; x < RW; x++, o++) {
        const c = tex[((fy * TS) & 63) * TS + ((fx * TS) & 63)];
        const l = shadeLv(this.lightAt(fx, fy, gate) * fog * flick * (isFloor ? 1 : 0.7));
        buf[o] = 0xff000000 | (Math.min(255, ((c >> 16) & 255) * l) << 16) | (Math.min(255, ((c >> 8) & 255) * l) << 8) | Math.min(255, (c & 255) * l);
        fx += stepX; fy += stepY;
      }
    }
    // ---- walls (DDA)
    for (let x = 0; x < RW; x++) {
      const cx = (2 * x) / RW - 1;
      const rdx = dirX + plX * cx, rdy = dirY + plY * cx;
      let mx = Math.floor(cam.x), my = Math.floor(cam.y);
      const ddx = Math.abs(1 / rdx), ddy = Math.abs(1 / rdy);
      const sx = rdx < 0 ? -1 : 1, sy = rdy < 0 ? -1 : 1;
      let sdx = rdx < 0 ? (cam.x - mx) * ddx : (mx + 1 - cam.x) * ddx;
      let sdy = rdy < 0 ? (cam.y - my) * ddy : (my + 1 - cam.y) * ddy;
      let side = 0, dist = 0, type = '#', wallX = 0, hit = false;
      for (let it = 0; it < 48 && !hit; it++) {
        if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
        if (mx < 0 || my < 0 || mx >= MW || my >= MH) { dist = side === 0 ? sdx - ddx : sdy - ddy; hit = true; type = 'out'; break; }
        const c = MAP[my][mx];
        if (c === '.') continue;
        if (c === 'D' || c === 'E') {
          // a door sits in the middle of its cell and slides sideways into the wall
          const tp = (mx + 0.5 - cam.x) / rdx;
          const yAt = cam.y + tp * rdy;
          if (tp > 0 && Math.floor(yAt) === my) {
            const wx = yAt - my;
            if (wx > doorOpen[c]) { dist = tp; type = c; wallX = wx - doorOpen[c]; side = 0; hit = true; }
          }
          continue;
        }
        dist = side === 0 ? sdx - ddx : sdy - ddy;
        wallX = side === 0 ? cam.y + dist * rdy : cam.x + dist * rdx;
        wallX -= Math.floor(wallX);
        type = this.wallType(mx, my); hit = true;
      }
      zbuf[x] = dist;
      const lineH = VH / dist;
      let y0 = Math.floor(horizon - lineH / 2), y1 = Math.floor(horizon + lineH / 2);
      const texX = clamp(Math.floor(wallX * TS), 0, TS - 1);
      if (type === 'out') {
        // beyond the open gate: daylight
        for (let y = Math.max(0, y0); y < Math.min(VH, y1); y++) buf[y * RW + x] = 0xffffffff;
        continue;
      }
      const tex = X[type];
      const hx = cam.x + dist * rdx, hy = cam.y + dist * rdy;
      const l = shadeLv(this.lightAt(hx - rdx * 0.05, hy - rdy * 0.05, gate) * (side ? 0.72 : 1) * flick / (1 + dist * dist * 0.06));
      const stepT = TS / lineH;
      let tp = (Math.max(0, y0) - y0) * stepT;
      for (let y = Math.max(0, y0); y < Math.min(VH, y1); y++, tp += stepT) {
        const c = tex[(tp & 63) * TS + texX];
        buf[y * RW + x] = 0xff000000 | (Math.min(255, ((c >> 16) & 255) * l) << 16) | (Math.min(255, ((c >> 8) & 255) * l) << 8) | Math.min(255, (c & 255) * l);
      }
    }
    // ---- sprites
    const sprites = [];
    TORCHES.forEach(([x, y], i) => sprites.push({ x, y, tex: X.torch[(Math.floor(t * 10) + i) % 3], glow: true, size: 1 }));
    for (const o of this.p.orbs) { const a = t - o.t; if (a < 0) sprites.push({ x: o.x, y: o.y, tex: X.orb, glow: true, size: 0.42, lift: 0.08 + Math.sin(t * 4 + o.x * 3) * 0.04 }); }
    if (t < ENEMY.die) {
      const hurt = SHOTS.some((s) => t >= s && t < s + 0.1);
      const adv = smooth(seg(t, 96.4, 98.5)) * 1.3;
      sprites.push({ x: ENEMY.x - adv + Math.sin(t * 2) * 0.1, y: ENEMY.y + Math.cos(t * 1.4) * 0.22, tex: X.alien[Math.floor(t * 4) % 2], size: 1.0, lift: 0.08 + Math.sin(t * 3) * 0.05, flash: hurt, glow: hurt, minL: 0.75 });
    } else if (t < ENEMY.die + 0.6) {
      const a = t - ENEMY.die;
      for (let k = 0; k < 10; k++) sprites.push({ x: ENEMY.x - 1.3 + Math.cos(k * 2.4) * a * 1.4, y: ENEMY.y + Math.sin(k * 1.7) * a * 1.4, tex: X.orb, glow: true, size: 0.3 * (1 - a / 0.6), lift: 0.1 + Math.sin(k) * 0.3 - a * a * 1.2 });
    }
    for (const s of SHOTS) {
      const a = (t - (s - 0.25)) / 0.25;
      if (a >= 0 && a < 1) { const c0 = camAt(s - 0.25); sprites.push({ x: lerp(c0.x + Math.cos(c0.a) * 0.4, ENEMY.x - 1.2, a), y: lerp(c0.y + Math.sin(c0.a) * 0.4, ENEMY.y, a), tex: X.shot, glow: true, size: 0.5, lift: lerp(-0.1, 0.1, a) }); }
    }
    for (const s of sprites) s.d = (s.x - cam.x) ** 2 + (s.y - cam.y) ** 2;
    sprites.sort((a, b) => b.d - a.d);
    const inv = 1 / (plX * dirY - dirX * plY);
    for (const s of sprites) {
      const rx = s.x - cam.x, ry = s.y - cam.y;
      const tx = inv * (dirY * rx - dirX * ry), ty = inv * (-plY * rx + plX * ry);
      if (ty <= 0.12) continue;
      const scr = Math.floor((RW / 2) * (1 + tx / ty));
      const size = Math.abs(Math.floor((VH / ty) * s.size));
      const vOff = Math.floor(((0.5 - s.size / 2) - (s.lift || 0)) * VH / ty);
      const y0 = Math.floor(horizon - size / 2 + vOff), x0 = Math.floor(scr - size / 2);
      const l = s.glow ? 1 : Math.max(s.minL || 0, shadeLv(this.lightAt(s.x, s.y, gate) * flick / (1 + ty * ty * 0.06)));
      for (let xx = Math.max(0, x0); xx < Math.min(RW, x0 + size); xx++) {
        if (ty >= zbuf[xx]) continue;
        const u = Math.floor(((xx - x0) / size) * TS);
        for (let yy = Math.max(0, y0); yy < Math.min(VH, y0 + size); yy++) {
          const c = s.tex[Math.floor(((yy - y0) / size) * TS) * TS + u];
          if (!c) continue;
          buf[yy * RW + xx] = s.flash ? 0xffffffff : (0xff000000 | (Math.min(255, ((c >> 16) & 255) * l) << 16) | (Math.min(255, ((c >> 8) & 255) * l) << 8) | Math.min(255, (c & 255) * l));
        }
      }
    }
    // ---- to canvas, then weapon, HUD and captions on top
    const g = this.g;
    g.putImageData(this.img, 0, 0);
    const firing = SHOTS.find((s) => t >= s - 0.25 && t < s - 0.07);
    const wy = VH - 60 + bob * 5 + (firing ? 6 : 0) + (1 - easeOut(seg(t, T0 + 0.2, T0 + 1))) * 70;
    const wx = 150 + Math.sin((t - WALK0) * Math.PI) * (walking ? 5 : 0);
    if (firing) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(wx + 48, wy + 12, 13, 0, 7); g.fill(); g.fillStyle = 'rgba(160,220,255,0.5)'; g.beginPath(); g.arc(wx + 48, wy + 12, 22, 0, 7); g.fill(); }
    g.drawImage(this.weapon, Math.round(wx), Math.round(wy));
    this.hud(g, t);
    const a = t - T0;
    if (a > 1.2 && a < 5.2 && !(a > 4.8 && Math.floor(a * 16) % 2)) { textS(g, '1993', 160, 34, '#ffd660', '#201008', 2, 'center'); textS(g, "THROUGH THE HERO'S EYES", 160, 54, '#ffffff', '#201008', 1, 'center'); }
    // fade in from the iris, and out into daylight
    const fin = 1 - smooth(seg(t, T0, T0 + 0.6));
    if (fin > 0) { g.fillStyle = `rgba(0,0,0,${fin})`; g.fillRect(0, 0, RW, RH); }
    const out = easeIn(seg(t, 104.9, 105.9));
    if (out > 0) { g.fillStyle = `rgba(255,255,255,${out})`; g.fillRect(0, 0, RW, RH); }
    return this.canvas;
  }

  hud(g, t) {
    g.fillStyle = '#2a2a36'; g.fillRect(0, VH, RW, RH - VH);
    g.fillStyle = '#50526a'; g.fillRect(0, VH, RW, 2); g.fillStyle = '#14141c'; g.fillRect(0, RH - 2, RW, 2);
    for (const x of [78, 136, 184, 252]) { g.fillStyle = '#14141c'; g.fillRect(x, VH + 4, 1, 24); g.fillStyle = '#50526a'; g.fillRect(x + 1, VH + 4, 1, 24); }
    const dots = 78 + this.p.orbs.filter((o) => o.t <= t).length;
    const score = 18200 + this.p.orbs.filter((o) => o.t <= t).length * 100 + (t >= ENEMY.die ? 1000 : 0);
    text(g, 'SCORE', 10, VH + 6, '#8a8ca8'); text(g, String(score).padStart(6, '0'), 10, VH + 17, '#ffd660');
    text(g, 'DOTS', 90, VH + 6, '#8a8ca8'); text(g, String(dots), 90, VH + 17, '#ffffff');
    // the hero's face: still a dot, glancing around
    g.fillStyle = '#14141c'; g.fillRect(146, VH + 5, 30, 22);
    const look = [-1, 0, 1, 0][Math.floor(t * 0.8) % 4];
    g.save(); g.translate(161, VH + 16); g.scale(2, 2); drawDot(g, 0, 0, 1, look, 0, t); g.restore();
    text(g, 'HEALTH', 194, VH + 6, '#8a8ca8'); text(g, '100%', 194, VH + 17, '#70e070');
    text(g, 'KEY', 262, VH + 6, '#8a8ca8');
    if (t > 95.5) { g.fillStyle = '#ffd660'; g.fillRect(264, VH + 19, 10, 3); g.fillRect(262, VH + 17, 4, 7); g.fillRect(272, VH + 21, 2, 3); }
  }
}
