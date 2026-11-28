// 1985 & 1991 — one side-scrolling world, two generations of hardware.
// The level is generated from the hero's jump script so every jump lands.
// The 16-bit stage shows the very same world at twice the pixel density,
// with remastered sprites (Scale2x + shading + outline) and parallax layers.
import { Scene2D } from './scene2d.js';
import { mulberry32, clamp, lerp, smooth, drawPixelText, makeCanvas, fbm } from '../util.js';

export const PLAT_START = 52, PLAT_SWITCH = 70, PLAT_END = 86;
const DT = 1 / 240;
const G = 1000;
const GROUND_Y = 192; // screen y of world height 0 (both stages)

// ---------------- sprite maps (8-bit originals) ----------------
const HERO_TOP = [
  '................',
  '......BBBBB.....',
  '....BBBBBBBBB...',
  '...BBBBBBBBBBB..',
  '...BBSSSSSSBBB..',
  '...BSSSSSKSSB...',
  '...BSSSSSKSSB...',
  '....SSSSSSSS....',
  '..OOOOOOOOO.....',
  '.OO.BBBBBBBO....',
  '....BBBBBBBSS...',
  '...SBBBBBBB.....',
];
const HERO_LEGS = [
  ['....BBB..BBB....', '...BBB....BBB...', '..OOO......OOO..', '................'],
  ['.....BBBBBB.....', '......BBBB......', '.....OOOOOO.....', '................'],
  ['....BBB..BBB....', '....BBB..BBB....', '...OOO...OOO....', '................'],
  ['....BBBBB.BBB...', '...BBB.....BBO..', '..OOO.......O...', '................'],
];
const SLIME = [
  '................', '................', '................', '................',
  '......GGGG......', '....GGGGGGGG....', '...GGLLGGGGGG...', '..GGLLGGGGGGGG..',
  '..GGGKWGGKWGGG..', '.GGGGKKGGKKGGGG.', '.GGGGGGGGGGGGGG.', '.GGGGGGKKGGGGGG.',
  'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGGG', '.GGGGGGGGGGGGGG.', '................',
];
const GEM = [
  '................', '................', '.....WWWWWW.....', '....WCCWCCCC....',
  '...WCCWCCCCCD...', '..WWWWWWWWWWWD..', '...CCCCWCCCCD...', '....CCCWCCCD....',
  '.....CCWCCD.....', '......CWCD......', '.......CD.......', '................',
  '................', '................', '................', '................',
];

const PAL8 = { B: '#0058f8', S: '#fca044', O: '#f83800', K: '#000000', G: '#00a800', L: '#b8f818', W: '#fcfcfc', C: '#3cbcfc', D: '#0078f8' };
const RAMP16 = {
  B: ['#3a6cff', '#8ab8ff', '#1c3aa0'], S: ['#ffc89a', '#ffe8cc', '#d08a64'], O: ['#ff7a1a', '#ffd23c', '#b0400a'],
  K: ['#101018', '#101018', '#101018'], G: ['#3cc84a', '#a8f070', '#1a7a3a'], L: ['#c8ff90', '#ffffff', '#88d860'],
  W: ['#ffffff', '#ffffff', '#d0f0ff'], C: ['#40d8ff', '#c0f8ff', '#1890d0'], D: ['#2070e0', '#60a8ff', '#103a90'],
};

function mapToCanvas(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = rows[y][x]; if (pal[k]) { g.fillStyle = pal[k]; g.fillRect(x, y, 1, 1); } }
  return c;
}

// Scale2x upscale + region shading + dark outline: the "remaster".
function remaster(rows, ramps, outline = '#1a1030') {
  const h = rows.length, w = rows[0].length;
  const get = (x, y) => (y < 0 || y >= h || x < 0 || x >= w) ? '.' : (rows[y][x] || '.');
  const W2 = w * 2, H2 = h * 2;
  const m = Array.from({ length: H2 }, () => new Array(W2).fill('.'));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = get(x, y), A = get(x, y - 1), B = get(x + 1, y), C = get(x - 1, y), D = get(x, y + 1);
    m[2 * y][2 * x] = (C === A && C !== D && A !== B) ? A : P;
    m[2 * y][2 * x + 1] = (A === B && A !== C && B !== D) ? B : P;
    m[2 * y + 1][2 * x] = (D === C && D !== B && C !== A) ? C : P;
    m[2 * y + 1][2 * x + 1] = (B === D && B !== A && D !== C) ? D : P;
  }
  const c = makeCanvas(W2, H2), g = c.getContext('2d');
  const at = (x, y) => (y < 0 || y >= H2 || x < 0 || x >= W2) ? '.' : m[y][x];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const k = m[y][x];
    if (k === '.') {
      if (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.') { g.fillStyle = outline; g.fillRect(x, y, 1, 1); }
      continue;
    }
    const r = ramps[k] || ['#f0f', '#f0f', '#f0f'];
    let col = r[0];
    if (at(x, y + 1) !== k || at(x + 1, y) !== k && at(x, y + 2) !== k) col = r[2];
    else if (at(x, y - 1) !== k || at(x - 1, y) !== k || at(x, y - 2) !== k && at(x - 1, y - 1) !== k) col = r[1];
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  return c;
}

// ---------------- simulation ----------------
const JUMPS = [
  { t: 1.6, k: 'block' }, { t: 3.3, k: 'gap' }, { t: 4.9, k: 'enemy' }, { t: 6.5, k: 'up', h: 48 },
  { t: 8.0, k: 'coins' }, { t: 9.4, k: 'down', h: 0 }, { t: 11.0, k: 'block' }, { t: 12.6, k: 'enemy' },
  { t: 14.1, k: 'gap' }, { t: 15.6, k: 'up', h: 32 }, { t: 16.9, k: 'up', h: 64 },
  { t: 18.8, k: 'down', h: 0 }, { t: 20.4, k: 'enemy' }, { t: 21.9, k: 'block' }, { t: 23.4, k: 'gap' },
  { t: 24.9, k: 'up', h: 48 }, { t: 26.3, k: 'coins' }, { t: 27.7, k: 'down', h: 0 }, { t: 29.2, k: 'enemy' },
  { t: 30.7, k: 'gap' }, { t: 32.3, k: 'leap' },
];
const COIN_TIMES = [2.7, 2.85, 3.0, 10.1, 10.25, 10.4, 13.6, 13.75, 19.9, 20.05, 24.2, 24.35, 24.5, 29.95, 30.1];

let SIM = null;
export function simulatePlatformer() {
  if (SIM) return SIM;
  const frames = [], events = [], ground = [], blocks = [], enemies = [], coins = [], gems = [];
  let x = 48, y = 0, vy = 0, onGround = true, curH = 0, segStart = -400, target = 0;
  let ji = 0, j = null;
  const total = PLAT_END - PLAT_START;
  for (let lt = 0; lt <= total + 0.001; lt += DT) {
    const speed = lerp(80, 104, smooth((lt - 17.6) / 1.2));
    x += speed * DT;
    if (onGround && ji < JUMPS.length && lt >= JUMPS[ji].t) {
      j = { ...JUMPS[ji++], x0: x, lt0: lt };
      onGround = false;
      const k = j.k;
      if (k === 'up') { vy = Math.sqrt(2 * G * (j.h - curH + 26)); target = j.h; }
      else if (k === 'down') { vy = 300; target = j.h; }
      else if (k === 'leap') { vy = 420; target = -9999; }
      else if (k === 'block') { vy = Math.sqrt(2 * G * 46); target = curH; }
      else if (k === 'enemy') { vy = 300; target = curH + 11; }
      else { vy = 330; target = curH; }
      if (k === 'gap' || k === 'down' || k === 'leap') {
        const end = Math.ceil((x + 2) / 16) * 16;
        ground.push({ x0: segStart, x1: end, h: curH });
        segStart = null;
      }
      events.push({ t: PLAT_START + lt, type: 'jump', big: k === 'up' || k === 'leap' });
    }
    if (!onGround) {
      vy -= G * DT; y += vy * DT;
      if (vy <= 0 && !j.apex) {
        j.apex = true;
        if (j.k === 'block') {
          const bx = Math.round((x - 8) / 16) * 16;
          blocks.push({ x: bx, h: Math.round(y + 16), bumpT: lt, kind: 'gem' });
          blocks.push({ x: bx - 16, h: Math.round(y + 16), kind: 'brick' });
          blocks.push({ x: bx + 16, h: Math.round(y + 16), kind: 'brick' });
          gems.push({ x: bx, h: Math.round(y + 32), t: lt });
          events.push({ t: PLAT_START + lt, type: 'bump' });
        }
      }
      if (vy < 0 && y <= target) {
        y = target;
        if (j.k === 'enemy' && !j.stomped) {
          j.stomped = true;
          enemies.push({ x, h: curH, stompT: lt });
          events.push({ t: PLAT_START + lt, type: 'stomp' });
          vy = 270; target = curH;
        } else {
          onGround = true; vy = 0;
          if (j.k === 'up') {
            const edge = Math.floor((x - 3) / 16) * 16;
            ground.push({ x0: segStart, x1: edge, h: curH });
            segStart = edge; curH = target;
          } else if (segStart === null) {
            const prevEnd = ground[ground.length - 1].x1;
            segStart = Math.max(prevEnd, Math.floor((x - 6) / 16) * 16);
            curH = target;
          }
          events.push({ t: PLAT_START + lt, type: 'land' });
        }
      }
    }
    const runPhase = Math.floor(x / 9) % 3;
    frames.push([x, y, onGround ? 0 : 1, runPhase]);
  }
  if (segStart !== null) ground.push({ x0: segStart, x1: x + 600, h: curH });
  const at = (lt) => frames[clamp(Math.round(lt / DT), 0, frames.length - 1)];
  for (const ct of COIN_TIMES) {
    const f = at(ct);
    coins.push({ x: f[0], h: f[1] + 8, t: ct });
  }
  // coin arcs during 'coins' jumps
  for (const jj of JUMPS.filter((q) => q.k === 'coins')) {
    for (let i = 1; i <= 4; i++) { const f = at(jj.t + i * 0.13); coins.push({ x: f[0] + 2, h: f[1] + 10, t: jj.t + i * 0.13 }); }
  }
  for (const c of coins) events.push({ t: PLAT_START + c.t, type: 'coin' });
  for (const g of gems) events.push({ t: PLAT_START + g.t + 0.02, type: 'gem' });
  events.sort((a, b) => a.t - b.t);
  SIM = { frames, events, ground, blocks, enemies, coins, gems, at };
  return SIM;
}

// ---------------- tiles & backgrounds ----------------
function tiles8() {
  const T = {};
  const mk = (fn) => { const c = makeCanvas(16, 16); fn(c.getContext('2d')); return c; };
  const px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  T.dirt = mk((g) => {
    g.fillStyle = '#c84c0c'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#000'; for (let i = 0; i < 16; i++) { px(g, i, 15, '#000'); px(g, 15, i, '#000'); }
    g.fillStyle = '#fca044'; g.fillRect(0, 0, 15, 1); g.fillRect(0, 0, 1, 15);
    for (const [x, y] of [[4, 4], [5, 4], [10, 9], [11, 9], [3, 11], [12, 3]]) px(g, x, y, '#000');
    for (const [x, y] of [[4, 5], [10, 10], [3, 12]]) px(g, x, y, '#fca044');
  });
  T.grass = mk((g) => {
    g.drawImage(T.dirt, 0, 0);
    g.fillStyle = '#00a800'; g.fillRect(0, 0, 16, 5);
    for (let x = 0; x < 16; x++) if (x % 4 !== 1) px(g, x, 5, '#00a800');
    for (let x = 0; x < 16; x += 3) px(g, x, 1, '#b8f818');
    g.fillStyle = '#b8f818'; g.fillRect(0, 0, 16, 1);
  });
  T.brick = mk((g) => {
    g.fillStyle = '#c84c0c'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#000';
    for (const y of [3, 7, 11, 15]) g.fillRect(0, y, 16, 1);
    for (let r = 0; r < 4; r++) { const o = r % 2 ? 4 : 0; for (let x = o; x < 16; x += 8) g.fillRect(x + 7, r * 4, 1, 3); }
    g.fillStyle = '#fca044'; g.fillRect(0, 0, 16, 1);
  });
  const gemBlock = (shade) => mk((g) => {
    g.fillStyle = shade; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#fce0a8'; g.fillRect(0, 0, 15, 1); g.fillRect(0, 0, 1, 15);
    g.fillStyle = '#000'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) px(g, x, y, '#000');
    const d = [[7, 4], [8, 4], [6, 5], [9, 5], [5, 6], [10, 6], [5, 7], [10, 7], [6, 8], [9, 8], [7, 9], [8, 9], [7, 10], [8, 10]];
    for (const [x, y] of d) px(g, x, y, '#fcfcfc');
    for (const [x, y] of [[7, 5], [8, 5], [6, 6], [7, 6], [8, 6], [9, 6], [6, 7], [7, 7], [8, 7], [9, 7], [7, 8], [8, 8]]) px(g, x, y, '#3cbcfc');
  });
  T.gem = [gemBlock('#f8b800'), gemBlock('#e45c10'), gemBlock('#ac7c00')];
  T.used = mk((g) => { g.fillStyle = '#ac7c00'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#000'; g.strokeStyle = '#000'; g.strokeRect(0.5, 0.5, 15, 15); for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) px(g, x, y, '#000'); });
  return T;
}

function tiles16() {
  const T = {};
  const S = 32;
  const mk = (fn) => { const c = makeCanvas(S, S); fn(c.getContext('2d')); return c; };
  const rnd = mulberry32(16);
  T.dirt = mk((g) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = fbm(x / 6, y / 6, 3, 3) + (y % 8 < 1 ? -0.08 : 0);
      const pal = ['#5a2a14', '#7a3a1a', '#96501f', '#b06a2c', '#c8823a'];
      const i = clamp(Math.floor(n * 6 - 0.6), 0, 4);
      g.fillStyle = pal[i]; g.fillRect(x, y, 1, 1);
    }
    // embedded stones
    for (let k = 0; k < 3; k++) {
      const sx = 4 + rnd() * 22, sy = 6 + rnd() * 20, r = 2 + rnd() * 2;
      g.fillStyle = '#8a8a9a'; g.beginPath(); g.ellipse(sx, sy, r + 1, r, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c8c8d8'; g.fillRect(Math.round(sx - r / 2), Math.round(sy - r / 2), 2, 1);
    }
  });
  T.grass = mk((g) => {
    g.drawImage(T.dirt, 0, 0);
    for (let x = 0; x < S; x++) {
      const d = 9 + Math.round(Math.sin(x * 0.9) * 1.5 + (x % 5 === 0 ? 2 : 0));
      for (let y = 0; y < d; y++) {
        const col = y < 2 ? '#c8ff90' : y < 4 ? '#7ae04a' : y < d - 2 ? '#3cb43a' : '#1e7a2a';
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
    }
    for (let x = 1; x < S; x += 4) { g.fillStyle = '#ffffff'; g.fillRect(x, 0, 1, 1); }
  });
  T.brick = mk((g) => {
    g.fillStyle = '#3a2440'; g.fillRect(0, 0, S, S);
    const stone = (x, y, w, h) => {
      g.fillStyle = '#9c6a4a'; g.fillRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle = '#d8a070'; g.fillRect(x + 1, y + 1, w - 2, 2); g.fillRect(x + 1, y + 1, 2, h - 2);
      g.fillStyle = '#6a3a2a'; g.fillRect(x + 1, y + h - 3, w - 2, 2); g.fillRect(x + w - 3, y + 1, 2, h - 2);
    };
    stone(0, 0, 16, 16); stone(16, 0, 16, 16); stone(-8, 16, 16, 16); stone(8, 16, 16, 16); stone(24, 16, 16, 16);
  });
  const gemBlock = (phase) => mk((g) => {
    const grad = ['#fff2a0', '#ffd23c', '#f0a020', '#c86a10'];
    g.fillStyle = '#4a2a10'; g.fillRect(0, 0, S, S);
    g.fillStyle = grad[1]; g.fillRect(2, 2, S - 4, S - 4);
    g.fillStyle = grad[0]; g.fillRect(2, 2, S - 4, 3); g.fillRect(2, 2, 3, S - 4);
    g.fillStyle = grad[3]; g.fillRect(2, S - 5, S - 4, 3); g.fillRect(S - 5, 2, 3, S - 4);
    for (const [x, y] of [[5, 5], [S - 7, 5], [5, S - 7], [S - 7, S - 7]]) { g.fillStyle = '#7a4a10'; g.fillRect(x, y, 2, 2); }
    // faceted gem
    g.save(); g.translate(16, 16);
    const w = 9 * Math.abs(Math.cos(phase));
    g.fillStyle = '#1890d0'; g.beginPath(); g.moveTo(0, -9); g.lineTo(w, -2); g.lineTo(0, 10); g.lineTo(-w, -2); g.closePath(); g.fill();
    g.fillStyle = '#40d8ff'; g.beginPath(); g.moveTo(0, -9); g.lineTo(w, -2); g.lineTo(0, -2); g.closePath(); g.fill();
    g.fillStyle = '#c0f8ff'; g.beginPath(); g.moveTo(0, -9); g.lineTo(-w, -2); g.lineTo(0, -2); g.closePath(); g.fill();
    g.restore();
  });
  T.gem = [0, 0.6, 1.2, 1.8].map(gemBlock);
  T.used = mk((g) => {
    g.fillStyle = '#3a2410'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#8a5a30'; g.fillRect(2, 2, S - 4, S - 4);
    g.fillStyle = '#a87448'; g.fillRect(2, 2, S - 4, 2); g.fillStyle = '#5a3a1a'; g.fillRect(2, S - 4, S - 4, 2);
  });
  return T;
}

function bandedGradient(g, x, y, w, h, stops, bands) {
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const seg = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
    const lt = t * (stops.length - 1) - seg;
    const a = stops[seg], b = stops[seg + 1];
    g.fillStyle = `rgb(${lerp(a[0], b[0], lt) | 0},${lerp(a[1], b[1], lt) | 0},${lerp(a[2], b[2], lt) | 0})`;
    g.fillRect(x, Math.floor(y + (h * i) / bands), w, Math.ceil(h / bands) + 1);
  }
}

function layers16() {
  const L = {};
  const W = 1024;
  const rnd = mulberry32(1991);
  // far mountains
  L.mount = makeCanvas(W, 448);
  {
    const g = L.mount.getContext('2d');
    const ridge = (base, amp, freq, col, snow, seed) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 448);
      const pts = [];
      for (let x = 0; x <= W; x += 4) {
        const n = fbm(x / freq, seed, 4, seed) * 2 - 1;
        const ridgeY = base - amp * (0.6 + n) - Math.abs(Math.sin(x / freq * 1.7 + seed)) * amp * 0.4;
        pts.push([x, ridgeY]); g.lineTo(x, ridgeY);
      }
      g.lineTo(W, 448); g.closePath(); g.fill();
      if (snow) {
        g.fillStyle = snow;
        for (const [x, yy] of pts) if (yy < base - amp * 0.95) g.fillRect(x, yy, 4, Math.max(2, (base - amp * 0.95 - yy) * 0.6));
      }
    };
    ridge(300, 110, 140, '#7a6ab8', '#e8e8ff', 2);
    ridge(330, 70, 90, '#5a4a98', null, 5);
  }
  // clouds
  L.cloud = makeCanvas(W, 448);
  {
    const g = L.cloud.getContext('2d');
    for (let i = 0; i < 7; i++) {
      const cx = i * 150 + rnd() * 60, cy = 60 + rnd() * 120, s = 0.7 + rnd() * 0.6;
      const puffs = Array.from({ length: 6 }, (_, k) => [cx + (k - 2.5) * 22 * s + rnd() * 8, cy - Math.sin((k / 5) * Math.PI) * 18 * s, (18 + rnd() * 10) * s]);
      for (const [col, dy] of [['#9ab8e8', 4], ['#ffffff', 0], ['#ffffff', -2]]) {
        g.fillStyle = col;
        for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y + dy, r, 0, Math.PI * 2); g.fill(); }
      }
      g.fillStyle = '#d8e8ff'; g.fillRect(cx - 60 * s, cy + 6 * s, 120 * s, 8 * s);
    }
  }
  // hills with trees
  L.hills = makeCanvas(W, 448);
  {
    const g = L.hills.getContext('2d');
    g.fillStyle = '#2a8a5a'; g.beginPath(); g.moveTo(0, 448);
    for (let x = 0; x <= W; x += 4) g.lineTo(x, 300 - Math.sin(x / 90) * 26 - Math.sin(x / 37) * 10);
    g.lineTo(W, 448); g.fill();
    g.fillStyle = '#4ab06a'; g.beginPath(); g.moveTo(0, 448);
    for (let x = 0; x <= W; x += 4) g.lineTo(x, 304 - Math.sin(x / 90) * 26 - Math.sin(x / 37) * 10);
    g.lineTo(W, 312); g.lineTo(0, 312); g.fill();
    for (let i = 0; i < 26; i++) {
      const x = i * 40 + rnd() * 20, y = 300 - Math.sin(x / 90) * 26 - Math.sin(x / 37) * 10;
      g.fillStyle = '#4a2a1a'; g.fillRect(x - 2, y - 10, 4, 12);
      g.fillStyle = '#1a6a3a'; g.beginPath(); g.arc(x, y - 18, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a9a4a'; g.beginPath(); g.arc(x - 3, y - 21, 7, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#2a8a5a'; g.fillRect(0, 312, W, 136);
  }
  // near bushes
  L.bush = makeCanvas(W, 448);
  {
    const g = L.bush.getContext('2d');
    for (let i = 0; i < 14; i++) {
      const x = i * 75 + rnd() * 30, s = 0.8 + rnd() * 0.6;
      for (const [col, dy] of [['#0e5a2a', 0], ['#2a9a3a', -3], ['#7ad85a', -7]]) {
        g.fillStyle = col;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + (k - 1.5) * 14 * s, 384 - 10 * s + dy - Math.sin(k / 3 * Math.PI) * 10 * s, (dy < -5 ? 7 : 13) * s, 0, Math.PI * 2); g.fill(); }
      }
    }
  }
  return L;
}

// ---------------- scene ----------------
export class PlatformerScene extends Scene2D {
  constructor() {
    super(256, 240);
    this.sim = simulatePlatformer();
    this.t8 = tiles8();
    this.t16 = tiles16();
    this.L = layers16();
    this.hero8 = HERO_LEGS.map((legs) => mapToCanvas([...HERO_TOP, ...legs], PAL8));
    this.hero16 = HERO_LEGS.map((legs) => remaster([...HERO_TOP, ...legs], RAMP16));
    this.slime8 = mapToCanvas(SLIME, PAL8);
    this.slime16 = remaster(SLIME, RAMP16, '#0a2a10');
    this.gem8 = mapToCanvas(GEM, PAL8);
    this.gem16 = remaster(GEM, RAMP16, '#0a1a40');
    const rnd = mulberry32(85);
    this.clouds = Array.from({ length: 24 }, (_, i) => ({ x: i * 150 + rnd() * 60, y: 24 + rnd() * 60, w: 2 + Math.floor(rnd() * 2) }));
    this.hills = Array.from({ length: 12 }, (_, i) => ({ x: i * 300 + rnd() * 120, big: rnd() > 0.5 }));
    this.bushes = Array.from({ length: 30 }, (_, i) => ({ x: i * 110 + rnd() * 50, w: 1 + Math.floor(rnd() * 3) }));
  }

  sizeFor(ctx) { return ctx.seg.stage === '16bit' ? [512, 448] : [256, 240]; }

  groundAt(x) {
    for (const s of this.sim.ground) if (x >= s.x0 && x < s.x1) return s.h;
    return null;
  }

  draw(g, t, ctx) {
    const lt = t - PLAT_START;
    const hi = ctx.seg.stage === '16bit';
    const f = this.sim.at(lt);
    const heroX = f[0];
    const camX = Math.max(0, heroX - 96);
    if (hi) this.draw16(g, lt, f, camX); else this.draw8(g, lt, f, camX);
  }

  // ---- shared world drawing (ground/blocks/items/enemies/hero) ----
  drawWorld(g, lt, f, camX, hi, viewW, viewH) {
    const T = hi ? this.t16 : this.t8;
    const S = 16; // world units per tile
    const tile = (img, wx, wy) => g.drawImage(img, Math.round((wx - camX) * (hi ? 2 : 1)) / (hi ? 2 : 1), wy, S, S);
    // ground segments
    for (const s of this.sim.ground) {
      if (s.x1 < camX - 16 || s.x0 > camX + viewW + 16) continue;
      const x0 = Math.max(s.x0, Math.floor(camX / S) * S - S), x1 = Math.min(s.x1, camX + viewW + S);
      for (let x = Math.floor(x0 / S) * S; x < x1; x += S) {
        if (x < s.x0) continue;
        const top = GROUND_Y - s.h;
        tile(T.grass, x, top);
        for (let y = top + S; y < viewH; y += S) tile(T.dirt, x, y);
      }
    }
    // blocks
    for (const b of this.sim.blocks) {
      if (b.x < camX - 32 || b.x > camX + viewW + 16) continue;
      let off = 0;
      let img = b.kind === 'brick' ? T.brick : T.gem[((Math.floor(lt * 4) % T.gem.length) + T.gem.length) % T.gem.length];
      if (b.kind === 'gem' && b.bumpT !== undefined && lt >= b.bumpT) {
        img = T.used;
        const a = lt - b.bumpT;
        if (a < 0.16) off = -Math.sin((a / 0.16) * Math.PI) * 5;
      }
      tile(img, b.x, GROUND_Y - b.h + off);
    }
    // popping gems from blocks
    for (const gm of this.sim.gems) {
      const a = lt - gm.t;
      if (a < 0 || a > 0.7) continue;
      const y = GROUND_Y - gm.h - Math.sin(Math.min(1, a / 0.5) * Math.PI * 0.5) * 34 + (a > 0.5 ? (a - 0.5) * 60 : 0);
      g.globalAlpha = a > 0.55 ? 1 - (a - 0.55) / 0.15 : 1;
      const w = 16 * Math.abs(Math.cos(a * 18));
      g.drawImage(hi ? this.gem16 : this.gem8, (gm.x - camX) + 8 - w / 2, y, Math.max(1, w), 16);
      g.globalAlpha = 1;
    }
    // coins (spinning gems)
    for (const c of this.sim.coins) {
      const a = lt - c.t;
      if (c.x < camX - 16 || c.x > camX + viewW + 16) continue;
      const sx = c.x - camX, sy = GROUND_Y - c.h - 8;
      if (a < 0) {
        const w = 12 * Math.abs(Math.cos(lt * 5 + c.x * 0.1));
        g.drawImage(hi ? this.gem16 : this.gem8, sx - w / 2, sy - 4, Math.max(1, w), 14);
      } else if (a < 0.3) {
        // sparkle
        g.fillStyle = '#fff';
        const r = a * 40;
        for (let k = 0; k < 4; k++) {
          const ang = k * Math.PI / 2 + a * 6;
          g.fillRect(sx + Math.cos(ang) * r - 1, sy + Math.sin(ang) * r - 1, hi ? 1.5 : 2, hi ? 1.5 : 2);
        }
      }
    }
    // enemies
    for (const e of this.sim.enemies) {
      const a = lt - e.stompT;
      if (a > 0.45) continue;
      const ex = a < 0 ? e.x + 18 * -a : e.x;
      if (ex < camX - 20 || ex > camX + viewW + 20) continue;
      const img = hi ? this.slime16 : this.slime8;
      const sx = ex - camX - 8, base = GROUND_Y - e.h;
      if (a < 0) {
        const wob = Math.sin(lt * 10 + e.x) * 0.08;
        g.drawImage(img, sx - wob * 8, base - 16 * (1 - wob), 16 * (1 + wob), 16 * (1 - wob));
      } else {
        g.drawImage(img, sx - 2, base - 5, 20, 5);
        if (a < 0.25) {
          g.fillStyle = '#fff';
          for (let k = 0; k < 6; k++) { const ang = (k / 6) * Math.PI * 2; g.fillRect(sx + 8 + Math.cos(ang) * a * 70, base - 6 + Math.sin(ang) * a * 40, 2, 2); }
        }
      }
    }
    // hero (+ afterimages when dashing in 16-bit)
    const drawHero = (fr, alpha) => {
      const [hx, hy, air, phase] = fr;
      const legs = air ? 3 : phase;
      g.globalAlpha = alpha;
      g.drawImage(hi ? this.hero16[legs] : this.hero8[legs], Math.round((hx - camX - 8) * (hi ? 2 : 1)) / (hi ? 2 : 1), Math.round((GROUND_Y - hy - 16) * (hi ? 2 : 1)) / (hi ? 2 : 1), 16, 16);
      g.globalAlpha = 1;
    };
    if (hi) {
      const dash = smooth((lt - 18) / 1);
      if (dash > 0) for (let k = 3; k >= 1; k--) {
        const pf = this.sim.at(lt - k * 0.045);
        g.filter = 'saturate(0) brightness(1.8)';
        drawHero(pf, 0.12 * dash * (4 - k));
        g.filter = 'none';
      }
    }
    drawHero(f, 1);
  }

  draw8(g, lt, f, camX) {
    const W = 256, H = 240;
    g.fillStyle = '#6888fc'; g.fillRect(0, 0, W, H);
    // hills
    for (const h of this.hills) {
      const sx = h.x - camX * 0.5;
      if (sx < -100 || sx > W + 100) continue;
      const r = h.big ? 40 : 24;
      g.fillStyle = '#00a800';
      for (let y = 0; y < r; y++) { const w = Math.round(Math.sqrt(r * r - (r - y) * (r - y)) * 1.4); g.fillRect(Math.round(sx - w), GROUND_Y - r + y, w * 2, 1); }
      g.fillStyle = '#005800';
      g.fillRect(Math.round(sx - 6), GROUND_Y - r + 10, 2, 4); g.fillRect(Math.round(sx + 6), GROUND_Y - r + 14, 2, 4);
    }
    // clouds
    for (const c of this.clouds) {
      const sx = c.x - camX * 0.5;
      if (sx < -60 || sx > W + 60) continue;
      // puffy pixel cloud: overlapping pixel circles, light-blue underside
      const puff = (cx, cy, r, col) => {
        g.fillStyle = col;
        for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); }
      };
      const x0 = Math.round(sx);
      for (const col of ['#3cbcfc', '#fcfcfc']) {
        const dy = col === '#fcfcfc' ? 0 : 2;
        for (let k = 0; k <= c.w; k++) puff(x0 + 10 + k * 14, c.y + 10 + dy - (k % 2 ? 3 : 0), k % 2 ? 9 : 7, col);
      }
      g.fillStyle = '#fcfcfc'; g.fillRect(x0 + 4, c.y + 10, c.w * 14 + 12, 6);
      g.fillStyle = '#3cbcfc'; g.fillRect(x0 + 6, c.y + 16, c.w * 14 + 8, 2);
    }
    // bushes
    for (const b of this.bushes) {
      const sx = b.x - camX;
      if (sx < -60 || sx > W + 60) continue;
      const h0 = this.groundAt(b.x);
      if (h0 !== 0) continue;
      g.fillStyle = '#00a800';
      for (let k = 0; k < b.w + 1; k++) { g.fillRect(Math.round(sx + k * 12), GROUND_Y - 10, 14, 10); g.fillRect(Math.round(sx + k * 12 + 2), GROUND_Y - 14, 10, 4); }
      g.fillStyle = '#b8f818'; for (let k = 0; k < b.w + 1; k++) g.fillRect(Math.round(sx + k * 12 + 4), GROUND_Y - 12, 2, 2);
    }
    this.drawWorld(g, lt, f, camX, false, W, H);
    // HUD
    const gems = this.sim.coins.filter((c) => c.t <= lt).length + this.sim.gems.filter((q) => q.t <= lt).length;
    const score = this.sim.events.filter((e) => e.t <= PLAT_START + lt && (e.type === 'stomp' || e.type === 'coin' || e.type === 'gem')).length * 100;
    drawPixelText(g, 'EXPLORER', 16, 12, 1, '#fcfcfc');
    drawPixelText(g, String(score).padStart(6, '0'), 16, 22, 1, '#fcfcfc');
    drawPixelText(g, 'x' + String(gems).padStart(2, '0'), 96, 22, 1, '#fcfcfc');
    drawPixelText(g, 'WORLD', 150, 12, 1, '#fcfcfc'); drawPixelText(g, '1-1', 156, 22, 1, '#fcfcfc');
    drawPixelText(g, 'TIME', 206, 12, 1, '#fcfcfc'); drawPixelText(g, String(300 - Math.floor(lt * 2.5)).padStart(3, '0'), 210, 22, 1, '#fcfcfc');
    g.drawImage(this.gem8, 84, 19, 10, 10);
  }

  draw16(g, lt, f, camX) {
    const W = 256, H = 224; // world units visible
    g.setTransform(2, 0, 0, 2, 0, 0);
    // sky (banded gradient, drawn in canvas pixels)
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    bandedGradient(g, 0, 0, 512, 448, [[40, 70, 200], [90, 150, 240], [170, 215, 255], [255, 236, 210]], 16);
    // sun
    g.fillStyle = 'rgba(255,250,220,0.9)'; g.beginPath(); g.arc(400, 90, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,250,220,0.25)'; g.beginPath(); g.arc(400, 90, 40, 0, Math.PI * 2); g.fill();
    const par = (img, k, drift = 0) => {
      const off = ((camX * 2 * k + drift) % img.width + img.width) % img.width;
      g.drawImage(img, -off, 0); g.drawImage(img, img.width - off, 0);
    };
    par(this.L.mount, 0.12);
    par(this.L.cloud, 0.22, lt * 14);
    par(this.L.hills, 0.42);
    par(this.L.bush, 0.7);
    g.restore();
    this.drawWorld(g, lt, f, camX, true, W, H);
    // HUD with shadowed text
    g.setTransform(1, 0, 0, 1, 0, 0);
    const gems = this.sim.coins.filter((c) => c.t <= lt).length + this.sim.gems.filter((q) => q.t <= lt).length;
    const score = this.sim.events.filter((e) => e.t <= PLAT_START + lt && (e.type === 'stomp' || e.type === 'coin' || e.type === 'gem')).length * 100 + 1200;
    const txt = (s, x, y, col, al = 'left') => { drawPixelText(g, s, x + 2, y + 2, 2, '#1a1030', al); drawPixelText(g, s, x, y, 2, col, al); };
    txt('EXPLORER', 28, 22, '#ffd23c');
    txt(String(score).padStart(7, '0'), 28, 44, '#ffffff');
    g.drawImage(this.gem16, 200, 36, 24, 24);
    txt('x' + String(gems).padStart(2, '0'), 228, 44, '#ffffff');
    txt('WORLD 2-4', 484, 22, '#ffd23c', 'right');
    txt('TIME ' + String(400 - Math.floor(lt * 2.5)).padStart(3, '0'), 484, 44, '#ffffff', 'right');
  }
}
