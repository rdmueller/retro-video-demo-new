// 1978 — the arcade invasion. Original alien designs, a colour-overlay
// cabinet look, eroding bunkers and a formation that marches ever faster.
import { Scene2D } from './scene2d.js';
import { mulberry32, clamp, drawPixelText, spriteFromMap, smooth, lerp } from '../util.js';

const W = 320, H = 240;
export const INV_START = 22, INV_END = 38;
const DT = 1 / 120;
const ROWS = 5, COLS = 11, SX = 18, SY = 14;
const CANNON_Y = 218;

const ALIENS = [
  [ // orb with tentacles
    ['....XXXX....', '..XXXXXXXX..', '.XX.XXXX.XX.', '.XXXXXXXXXX.', '..XX.XX.XX..', '.X..X..X..X.', 'X..X....X..X', '............'],
    ['....XXXX....', '..XXXXXXXX..', '.XX.XXXX.XX.', '.XXXXXXXXXX.', '..XX.XX.XX..', '..X.X..X.X..', '.X..X..X..X.', '............'],
  ],
  [ // winged diamond
    ['.....XX.....', '....XXXX....', 'X..XX..XX..X', 'XXXXXXXXXXXX', 'X.XXX..XXX.X', '...XXXXXX...', '..X..XX..X..', '.X........X.'],
    ['X....XX....X', 'X...XXXX...X', 'X..XX..XX..X', 'XXXXXXXXXXXX', '..XXX..XXX..', '...XXXXXX...', '...X.XX.X...', '..X......X..'],
  ],
  [ // crawler
    ['...XXXXXX...', '.XXXXXXXXXX.', 'XXX..XX..XXX', 'XXXXXXXXXXXX', '.XXX.XX.XXX.', '..X.X..X.X..', '.X........X.', 'X..........X'],
    ['...XXXXXX...', '.XXXXXXXXXX.', 'XXX..XX..XXX', 'XXXXXXXXXXXX', '.XXX.XX.XXX.', '..X.X..X.X..', '..X......X..', '...X....X...'],
  ],
];
const CANNON = ['......X......', '......X......', '....XXXXX....', '..XXXXXXXXX..', '.XXXXXXXXXXX.', 'XX.X.X.X.X.XX', '.XXXXXXXXXXX.'];
const UFO = ['......XXXX......', '....XXXXXXXX....', '..XXXXXXXXXXXX..', '.XX.XX.XX.XX.XX.', 'XXXXXXXXXXXXXXXX', '..XXX..XX..XXX..', '...X........X...'];
const BOOM = ['X...X..X...X', '.X..X..X..X.', '..X......X..', 'XX........XX', '..X......X..', '.X..X..X..X.', 'X...X..X...X', '............'];
const BUNKER = [
  '.....XXXXXXXXXXXX.....', '....XXXXXXXXXXXXXX....', '...XXXXXXXXXXXXXXXX...', '..XXXXXXXXXXXXXXXXXX..',
  '.XXXXXXXXXXXXXXXXXXXX.', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXX........XXXXXXX', 'XXXXXX..........XXXXXX',
  'XXXXX............XXXXX', 'XXXXX............XXXXX',
];
const BUNKER_X = [44, 112, 186, 254], BUNKER_Y = 186;
const ROW_TYPE = [0, 1, 1, 2, 2];
const ROW_POINTS = [30, 20, 20, 10, 10];

let SIM = null;
export function simulateInvaders() {
  if (SIM) return SIM;
  const rnd = mulberry32(1978);
  const alive = new Array(ROWS * COLS).fill(true);
  let fx = 46, fy = 44, dir = 1, stepTimer = 0.0, stepIdx = 0, anim = 0;
  let cx = 160, shot = null, bombs = [], score = 0;
  let ufo = null, ufoDone = false;
  const frames = [], events = [], kills = [], damage = [];
  const bunkers = BUNKER_X.map(() => BUNKER.map((r) => r.split('').map((c) => c === 'X')));
  const bunkerHit = (x, y, rad) => {
    for (let b = 0; b < 4; b++) {
      const bx = Math.floor(x - BUNKER_X[b]), by = Math.floor(y - BUNKER_Y);
      if (bx < 0 || by < 0 || by >= BUNKER.length || bx >= 22) continue;
      if (bunkers[b][by][bx]) {
        const seed = Math.floor(rnd() * 1e6);
        const r2 = mulberry32(seed);
        for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
          if (r2() < 0.7 && bunkers[b][by + dy]?.[bx + dx] !== undefined) bunkers[b][by + dy][bx + dx] = false;
        }
        return { b, bx, by, seed, rad };
      }
    }
    return null;
  };
  const aliveCount = () => alive.reduce((a, v) => a + (v ? 1 : 0), 0);
  let cooldown = 0;
  for (let lt = 0; lt <= INV_END - INV_START + 0.01; lt += DT) {
    const t = INV_START + lt;
    // formation march
    const n = aliveCount();
    const interval = lerp(0.07, 0.62, n / 55);
    if (lt > 1.8) {
      stepTimer += DT;
      if (stepTimer >= interval) {
        stepTimer -= interval;
        // edge check
        let minC = COLS, maxC = -1;
        for (let i = 0; i < alive.length; i++) if (alive[i]) { const c = i % COLS; minC = Math.min(minC, c); maxC = Math.max(maxC, c); }
        const left = fx + minC * SX, right = fx + maxC * SX + 12;
        if ((dir > 0 && right + 4 > W - 6) || (dir < 0 && left - 4 < 6)) { dir = -dir; fy += 6; }
        else fx += 4 * dir;
        anim ^= 1;
        events.push({ t, type: 'step', i: stepIdx++ % 4, interval });
      }
    }
    // UFO
    if (!ufo && !ufoDone && lt > 5.5) { ufo = { x: -16, vx: 46 }; events.push({ t, type: 'ufoStart' }); }
    if (ufo) {
      ufo.x += ufo.vx * DT;
      if (ufo.x > W + 16) { ufo = null; ufoDone = true; events.push({ t, type: 'ufoEnd' }); }
    }
    // cannon AI: target the UFO if possible, otherwise the lowest alien
    let targetX = cx;
    if (ufo && ufo.x > 40 && ufo.x < 240) targetX = ufo.x + 8 + ufo.vx * ((CANNON_Y - 22) / 260);
    else {
      let best = null;
      for (let i = alive.length - 1; i >= 0; i--) if (alive[i]) {
        const c = i % COLS, r = Math.floor(i / COLS);
        const ax = fx + c * SX + 6;
        const score2 = r * 100 - Math.abs(ax - cx) * 0.6;
        if (!best || score2 > best.s) best = { s: score2, x: ax };
      }
      if (best) targetX = best.x + dir * 4;
    }
    if (lt > 0.8) cx += clamp(targetX - cx, -70 * DT, 70 * DT);
    cx = clamp(cx, 14, W - 14);
    cooldown -= DT;
    if (!shot && lt > 2.0 && cooldown <= 0 && Math.abs(targetX - cx) < 3 && lt < 15.5) {
      shot = { x: cx, y: CANNON_Y - 2 };
      events.push({ t, type: 'shoot' });
      cooldown = 0.12;
    }
    if (shot) {
      shot.y -= 260 * DT;
      let hit = false;
      if (ufo && shot.y < 30 && shot.y > 18 && shot.x > ufo.x && shot.x < ufo.x + 16) {
        kills.push({ t, x: ufo.x, y: 22, ufo: true });
        events.push({ t, type: 'ufoHit' });
        score += 150; ufo = null; ufoDone = true; hit = true;
      }
      for (let i = 0; i < alive.length && !hit; i++) if (alive[i]) {
        const c = i % COLS, r = Math.floor(i / COLS);
        const ax = fx + c * SX, ay = fy + r * SY;
        if (shot.x >= ax && shot.x <= ax + 12 && shot.y >= ay && shot.y <= ay + 8) {
          alive[i] = false; hit = true;
          kills.push({ t, i, x: ax, y: ay });
          score += ROW_POINTS[r];
          events.push({ t, type: 'kill' });
        }
      }
      if (!hit) { const d = bunkerHit(shot.x, shot.y, 1); if (d) { damage.push({ t, ...d }); hit = true; } }
      if (hit || shot.y < 12) shot = null;
    }
    // alien bombs
    if (lt > 2.4 && rnd() < DT * 1.4 && bombs.length < 3) {
      const cols = [];
      for (let c = 0; c < COLS; c++) for (let r = ROWS - 1; r >= 0; r--) if (alive[r * COLS + c]) { cols.push([c, r]); break; }
      if (cols.length) {
        const [c, r] = cols[Math.floor(rnd() * cols.length)];
        bombs.push({ x: fx + c * SX + 6, y: fy + r * SY + 8, k: Math.floor(rnd() * 2) });
      }
    }
    bombs = bombs.filter((b) => {
      b.y += 90 * DT;
      const d = bunkerHit(b.x, b.y + 4, 2);
      if (d) { damage.push({ t, ...d }); return false; }
      return b.y < CANNON_Y + 10;
    });
    frames.push({ fx, fy, anim, cx, shot: shot ? { ...shot } : null, bombs: bombs.map((b) => ({ ...b })), ufo: ufo ? ufo.x : null, score });
  }
  SIM = { frames, events, kills, damage };
  return SIM;
}

export class InvadersScene extends Scene2D {
  constructor() {
    super(W, H);
    this.sim = simulateInvaders();
    const pal = { X: '#fff' };
    this.alienSpr = ALIENS.map((fr) => fr.map((m) => spriteFromMap(m, pal)));
    this.cannon = spriteFromMap(CANNON, pal);
    this.ufo = spriteFromMap(UFO, pal);
    this.boom = spriteFromMap(BOOM, pal);
    this.bunkerCanvas = BUNKER_X.map(() => { const c = document.createElement('canvas'); c.width = 22; c.height = 14; return c; });
    const rnd = mulberry32(7);
    this.stars = Array.from({ length: 60 }, () => [rnd() * W, rnd() * 180, rnd()]);
  }

  draw(g, t) {
    const lt = t - INV_START;
    const { frames, kills, damage } = this.sim;
    const f = frames[clamp(Math.floor(lt / DT), 0, frames.length - 1)];
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);

    // faint starfield backdrop
    for (const [x, y, b] of this.stars) {
      const tw = 0.15 + 0.15 * Math.sin(t * 2 + b * 20);
      g.fillStyle = `rgba(120,140,255,${tw * smooth(lt / 2)})`;
      g.fillRect(x | 0, y | 0, 1, 1);
    }

    const killed = new Set();
    for (const k of kills) if (k.t <= t && k.i !== undefined) killed.add(k.i);

    // formation (rows drop in at the start)
    for (let i = 0; i < ROWS * COLS; i++) {
      if (killed.has(i)) continue;
      const c = i % COLS, r = Math.floor(i / COLS);
      const appear = clamp((lt - 0.3 - (ROWS - 1 - r) * 0.22 - c * 0.02) / 0.25);
      if (appear <= 0) continue;
      const x = f.fx + c * SX, y = f.fy + r * SY - (1 - appear) * 30;
      g.globalAlpha = appear;
      g.drawImage(this.alienSpr[ROW_TYPE[r]][f.anim], Math.round(x), Math.round(y));
    }
    g.globalAlpha = 1;
    // explosions
    for (const k of kills) {
      const a = t - k.t;
      if (a >= 0 && a < 0.3) {
        if (k.ufo) drawPixelText(g, '150', k.x + 8, 20, 1, '#fff', 'center');
        else g.drawImage(this.boom, Math.round(k.x), Math.round(k.y));
      }
    }
    if (f.ufo !== null) g.drawImage(this.ufo, Math.round(f.ufo), 22);

    // bunkers rebuilt from damage events (deterministic, seekable)
    for (let b = 0; b < 4; b++) {
      const grid = BUNKER.map((r) => r.split('').map((ch) => ch === 'X'));
      for (const d of damage) {
        if (d.t > t || d.b !== b) continue;
        const r2 = mulberry32(d.seed);
        for (let dy = -d.rad; dy <= d.rad; dy++) for (let dx = -d.rad; dx <= d.rad; dx++) {
          if (r2() < 0.7 && grid[d.by + dy]?.[d.bx + dx] !== undefined) grid[d.by + dy][d.bx + dx] = false;
        }
      }
      g.fillStyle = '#fff';
      const appear = smooth((lt - 0.4) / 0.6);
      g.globalAlpha = appear;
      for (let y = 0; y < grid.length; y++) for (let x = 0; x < 22; x++) if (grid[y][x]) g.fillRect(BUNKER_X[b] + x, BUNKER_Y + y, 1, 1);
      g.globalAlpha = 1;
    }

    // shots and bombs
    g.fillStyle = '#fff';
    if (f.shot) g.fillRect(Math.round(f.shot.x), Math.round(f.shot.y), 1, 4);
    for (const b of f.bombs) {
      const zig = Math.floor(t * 12) % 2;
      if (b.k) { g.fillRect(b.x + (zig ? 1 : -1), b.y, 1, 2); g.fillRect(b.x, b.y + 2, 1, 2); g.fillRect(b.x + (zig ? -1 : 1), b.y + 4, 1, 2); }
      else { g.fillRect(b.x, b.y, 1, 6); g.fillRect(b.x - 1, b.y + (zig ? 1 : 4), 3, 1); }
    }

    // cannon: morphs out of the pong paddle
    const morph = smooth(lt / 0.5);
    if (morph < 1) {
      g.fillStyle = '#fff';
      const w = lerp(18, 13, morph), h = lerp(3, 7, morph);
      g.fillRect(Math.round(f.cx - w / 2), Math.round(CANNON_Y + 7 - h - (1 - morph) * 2), Math.round(w), Math.round(h));
    } else g.drawImage(this.cannon, Math.round(f.cx - 6), CANNON_Y);

    // ground line + HUD
    const hud = smooth((lt - 0.6) / 0.5);
    g.globalAlpha = hud;
    g.fillRect(0, CANNON_Y + 12, W, 1);
    drawPixelText(g, 'SCORE', 12, 6, 1, '#fff');
    drawPixelText(g, String(f.score).padStart(4, '0'), 48, 6, 1, '#fff');
    drawPixelText(g, 'HI 4510', W - 12, 6, 1, '#fff', 'right');
    drawPixelText(g, 'CREDIT 01', W - 12, CANNON_Y + 16, 1, '#fff', 'right');
    g.globalAlpha = 1;

    // cellophane colour overlay (multiply)
    const ov = smooth((lt - 0.2) / 0.8);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = `rgb(255,${lerp(255, 60, ov)},${lerp(255, 110, ov)})`; g.fillRect(0, 14, W, 18);
    g.fillStyle = `rgb(${lerp(255, 60, ov)},255,${lerp(255, 80, ov)})`; g.fillRect(0, 178, W, H - 178);
    g.globalCompositeOperation = 'source-over';
  }
}
