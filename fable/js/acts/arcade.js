// Act 1 — one screen, four games, no cut.
// 1972: a dot between two paddles. 1976: the net becomes a wall of bricks.
// 1978: the bricks come alive. 1980: the survivors hunt the dot in a maze.
// Every impact is planned on the musical grid, so the game is the rhythm.
import { T } from '../film.js';
import { rng, clamp, lerp, seg, smooth, easeOut, easeIn, easeInOut, keys } from '../lib/util.js';
import { text, sprite, tint } from '../lib/pixel.js';

export const W = 256, H = 240;
const WHITE = '#ffffff';

// ----------------------------------------------------------------- sprites
const ALIEN_MAPS = [
  [ // jelly
    ['...XXXXXX...', '.XXXXXXXXXX.', 'XXXXXXXXXXXX', 'XX.XXXXXX.XX', 'XXXXXXXXXXXX', '.X.X.XX.X.X.', '.X.X.XX.X.X.', 'X..X....X..X'],
    ['...XXXXXX...', '.XXXXXXXXXX.', 'XXXXXXXXXXXX', 'XX.XXXXXX.XX', 'XXXXXXXXXXXX', '.X.X.XX.X.X.', 'X..X.XX.X..X', '.X..X..X..X.'],
  ],
  [ // cyclops
    ['...XXXXXX...', '..XXXXXXXX..', '.XXX....XXX.', '.XXX.XX.XXX.', '.XXX....XXX.', '..XXXXXXXX..', '.X.X.XX.X.X.', 'X..X....X..X'],
    ['...XXXXXX...', '..XXXXXXXX..', '.XXX....XXX.', '.XXX.XX.XXX.', '.XXX....XXX.', '..XXXXXXXX..', '..X.X..X.X..', '.X..X..X..X.'],
  ],
  [ // bat
    ['X..........X', 'XX..XXXX..XX', 'XXXXXXXXXXXX', '.XXX.XX.XXX.', '..XXXXXXXX..', '...XX..XX...', '..XX....XX..', '............'],
    ['............', '....XXXX....', 'XXXXXXXXXXXX', 'XXXX.XX.XXXX', 'X.XXXXXXXX.X', 'X..XX..XX..X', '...X....X...', '............'],
  ],
];
const UFO_MAP = ['.....XXXXXX.....', '...XXXXXXXXXX...', '..XXXXXXXXXXXX..', '.XX.XX.XX.XX.XX.', 'XXXXXXXXXXXXXXXX', '..XXX..XX..XXX..', '...X........X...'];
const BOOM_MAP = ['X..X....X..X', '.X..X..X..X.', '..X......X..', 'XX........XX', '..X......X..', '.X..X..X..X.', 'X..X....X..X', '............'];
const BUNKER_MAP = [
  '....XXXXXXXXXXXXXX....', '..XXXXXXXXXXXXXXXXXX..', '.XXXXXXXXXXXXXXXXXXXX.', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXXXXX', 'XXXXXXXX......XXXXXXXX', 'XXXXXXX........XXXXXXX', 'XXXXXX..........XXXXXX',
];
export const ALIEN_ROWS = ALIEN_MAPS;   // reused by later acts (the invaders keep coming back)

// ----------------------------------------------------------------- layout
const PADX_L = 14, PADX_R = 238, PW = 4, PH = 24, BALL = 4;
const HIT_L = PADX_L + PW + BALL / 2, HIT_R = PADX_R - BALL / 2;
const WALL_T = 10, WALL_B = 230;
const BRX = (c) => 10 + c * 17, BRY = (r) => 40 + r * 8, BR_COLS = 14, BR_ROWS = 6;
const AL_COLS = 11, AL_ROWS = 5, AL_DX = 16, AL_DY = 14;
const CANNON_Y = 214;                 // top of the dot when it sits on the paddle
const BUNKER_X = [34, 90, 146, 202], BUNKER_Y = 190;
const ROW_TYPE = [0, 1, 1, 2, 2];
const BAND = ['#ff5ad8', '#ff7240', '#ffd640', '#52e070', '#40d8ff', '#6a84ff'];

// maze
const MW = 21, MH = 17, TILE = 12, MX = 2, MY = 28;
const tcx = (x) => MX + x * TILE + 6, tcy = (y) => MY + y * TILE + 6;
const HUNTER_COL = ['#ff5a5a', '#52e0ff', '#ffb040', '#ff7ae0'];
export const MAZE_T0 = 44, STEP = 0.125, NSTEP = 112;
const MAZE_SEED = 60;

// ----------------------------------------------------------------- planning
let PLAN = null;
export function arcadePlan(fresh = false) {
  if (PLAN && !fresh) return PLAN;
  const P = {};
  const ev = [];                         // sound events
  const R = rng(72);

  // ---------- 1972: the rally --------------------------------------------
  const pts = [];                        // ball polyline {t, x, y, k}
  const keysL = [[0, 120]], keysR = [[0, 120]];
  const scores = [];                     // {t, side}
  let lastL = 120, lastR = 120;
  const cross = (a, tb, xb, side, miss) => {
    // travel from point a to the paddle `side`, optionally via one wall, landing on the grid
    const dur = tb - a.t, n = Math.round(dur / 0.25);
    const opts = [];
    for (let k = 1; k < n; k++) for (const wall of [WALL_T, WALL_B]) {
      const f = k / n, dist = Math.abs(a.y - wall);
      if (n > 2 && f === 0.5) continue;
      const yb = wall + (wall === WALL_T ? 1 : -1) * dist * (1 - f) / f;
      if (dist >= 14 && yb >= 26 && yb <= 214) opts.push({ f, wall, yb });
    }
    let yb;
    const mirrorOnly = opts.every((o) => o.f === 0.5);
    if (opts.length && R() < (mirrorOnly ? 0.5 : 0.75) && !(mirrorOnly && cross.mirrored)) {
      const o = opts[Math.floor(R() * opts.length)];
      cross.mirrored = o.f === 0.5;
      pts.push({ t: a.t + o.f * dur, x: lerp(a.x, xb, o.f), y: o.wall, k: 'wall' });
      ev.push({ t: a.t + o.f * dur, type: 'pongWall' });
      yb = o.yb;
    } else { yb = clamp(a.y + (R() < 0.5 ? -1 : 1) * (30 + R() * 70), 30, 210); cross.mirrored = false; }
    const p = { t: tb, x: xb, y: yb, k: miss ? 'miss' : side };
    pts.push(p);
    // paddles: the receiver starts moving when the opponent strikes
    const tgt = miss ? clamp(yb + (yb > 120 ? -34 : 34), 24, 216) : yb + (R() - 0.5) * 12;
    if (side === 'L') { keysL.push([a.t, lerp(lastL, 120, 0.3)], [tb, tgt]); lastL = tgt; }
    else { keysR.push([a.t, lerp(lastR, 120, 0.3)], [tb, tgt]); lastR = tgt; }
    if (!miss) ev.push({ t: tb, type: 'pongPaddle', side });
    return p;
  };
  const rally = (serve, dir, crossT, hits, miss) => {
    let p = { t: serve, x: 128, y: 60 + R() * 120, k: 'serve' };
    pts.push(p);
    let side = dir > 0 ? 'R' : 'L';
    let tb = serve + crossT / 2;
    for (let i = 0; i < hits + (miss ? 1 : 0); i++) {
      const isMiss = miss && i === hits;
      p = cross(p, tb, side === 'R' ? HIT_R : HIT_L, side, isMiss);
      if (isMiss) {
        const prev = pts[pts.length - 2];
        const vx = (p.x - prev.x) / (p.t - prev.t), vy = (p.y - prev.y) / (p.t - prev.t);
        const tout = p.t + 0.2;
        pts.push({ t: tout, x: p.x + vx * 0.2, y: p.y + vy * 0.2, k: 'out' });
        scores.push({ t: p.t + 0.125, side: side === 'R' ? 'L' : 'R' });
        ev.push({ t: p.t + 0.125, type: 'pongScore' });
      }
      side = side === 'R' ? 'L' : 'R';
      tb += crossT;
    }
    return p;
  };
  rally(2.5, +1, 1.0, 5, true);       // R3 L4 R5 L6 R7, the left paddle misses at 8
  rally(9.75, -1, 0.5, 7, true);      // faster: L10 ... L13, the right paddle misses at 13.5
  const last = rally(14.75, +1, 0.5, 6, false);   // R15 ... L17.5, then the court changes

  // ---------- 1976: the wall -----------------------------------------------
  const brickHits = [                 // [time, col, row]
    [19.5, 7, 5], [20.5, 8, 5], [21.5, 7, 4], [22.25, 6, 5], [22.75, 7, 3],
    [23.25, 8, 4], [23.75, 7, 2], [24.25, 7, 1], [24.75, 7, 0],
  ];
  const padHits = [[19, 150], [20, 128], [21, 141], [22, 131], [22.5, 129], [23, 147], [23.5, 140], [24, 135], [24.5, 139], [25, 137]];
  pts.push({ t: 18.0, x: 246, y: clamp(last.y + 36, 60, 170), k: 'wall' });
  ev.push({ t: 18.0, type: 'pongWall' });
  const brickGone = {};
  {
    const seq = [];
    for (const [t, x] of padHits) seq.push({ t, x, y: 218, k: 'pad' });
    for (const [t, c, r] of brickHits) { seq.push({ t, x: BRX(c) + 8, y: BRY(r) + 8, k: 'brick', c, r }); brickGone[c + ',' + r] = t; }
    seq.sort((a, b) => a.t - b.t);
    pts.push(...seq);
    pts.push({ t: 25.62, x: 137, y: -12, k: 'exit' });
    padHits.forEach(([t], i) => ev.push({ t, type: 'padBass', i }));
    brickHits.forEach(([t, c, r]) => ev.push({ t, type: 'brick', row: r }));
  }
  // the ball returns and becomes the cannon's turret
  pts.push({ t: 26.9, x: 128, y: -12, k: 'serve' }, { t: 27.5, x: 128, y: CANNON_Y + 2, k: 'dock' });
  ev.push({ t: 27.5, type: 'dock' });
  const padKeys = [[17.5, 128], ...padHits.map(([t, x]) => [t, x + (R() - 0.5) * 8]), [26.4, 128], [27.5, 128]];

  // ---------- 1978: the invasion -------------------------------------------
  const alive = Array.from({ length: AL_ROWS }, () => new Array(AL_COLS).fill(true));
  const stepTimes = [];
  for (let t = 28; t < 36; t += 0.5) stepTimes.push(t);
  for (let t = 36; t < 40; t += 0.25) stepTimes.push(t);
  for (let t = 40; t < 41.4; t += 0.125) stepTimes.push(t);
  const killTimes = [];
  for (let t = 28.5; t < 36; t += 1) killTimes.push(t);
  for (let t = 36.5; t < 40; t += 0.5) killTimes.push(t);
  killTimes.push(40.25, 40.75);
  const steps = [];                    // {t, fx, fy, frame}
  const kills = [], shots = [], bombs = [], damage = [];
  let fx = 42, fy = 44, dir = 1, frame = 0, si = 0, cannonX = 128, score78 = 0;
  const cannonKeys = [[27.5, 128]];
  const inBunker = (x) => BUNKER_X.findIndex((bx) => x >= bx - 1 && x <= bx + 23);
  const doStep = (t) => {
    let minc = AL_COLS, maxc = -1;
    for (let r = 0; r < AL_ROWS; r++) for (let c = 0; c < AL_COLS; c++) if (alive[r][c]) { minc = Math.min(minc, c); maxc = Math.max(maxc, c); }
    const left = fx + minc * AL_DX, right = fx + maxc * AL_DX + 12;
    if ((dir > 0 && right + 4 > 250) || (dir < 0 && left - 4 < 6)) { dir = -dir; fy += 6; ev.push({ t, type: 'drop' }); }
    else fx += 4 * dir;
    frame ^= 1;
    steps.push({ t, fx, fy, frame });
    ev.push({ t, type: 'step', i: si++ });
  };
  const doKill = (t) => {
    const want = clamp(cannonX + (R() - 0.5) * 90, 20, 236);
    let best = null;
    for (let c = 0; c < AL_COLS; c++) {
      let r = AL_ROWS - 1; while (r >= 0 && !alive[r][c]) r--;
      if (r < 0) continue;
      const ax = fx + c * AL_DX + 6;
      if (inBunker(ax) >= 0) continue;
      const d = Math.abs(ax - want);
      if (!best || d < best.d) best = { d, c, r, ax };
    }
    if (!best) return;
    const lead = t < 36 ? 0.5 : 0.25;
    const ay = fy + best.r * AL_DY;
    alive[best.r][best.c] = false;
    kills.push({ t, c: best.c, r: best.r, x: best.ax - 6, y: ay });
    shots.push({ t0: t - lead, t1: t, x: best.ax, y0: CANNON_Y - 2, y1: ay + 8 });
    cannonKeys.push([t - lead, best.ax]);
    cannonX = best.ax;
    score78 += [30, 20, 20, 10, 10][best.r];
    ev.push({ t: t - lead, type: 'shot' }, { t, type: 'kill' });
  };
  {
    const q = [...stepTimes.map((t) => [t, 0]), ...killTimes.map((t) => [t, 1])].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [t, k] of q) (k ? doKill : doStep)(t);
  }
  // the mothership crosses and is shot exactly on the downbeat
  const ufo = { t0: 38, t1: 41, x0: -16, v: 48, y: 26 };
  shots.push({ t0: 40.5, t1: 41, x: 136, y0: CANNON_Y - 2, y1: ufo.y + 6 });
  cannonKeys.push([40.5, 136], [41.6, 128]);
  cannonKeys.sort((a, b) => a[0] - b[0]);
  ev.push({ t: 38, type: 'ufoOn' }, { t: 40.5, type: 'shot' }, { t: 41, type: 'ufoHit' });
  // bombs never land on the cannon: they are aimed where it will not be
  const cannonAt = (t) => keys(cannonKeys, t);
  const formAt = (t) => { let s = { fx: 42, fy: 44, frame: 0 }; for (const st of steps) { if (st.t <= t) s = st; else break; } return s; };
  for (let t = 29.25; t < 40.5; t += 1.25) {
    const f = formAt(t);
    const cands = [];
    for (let c = 0; c < AL_COLS; c++) {
      let r = AL_ROWS - 1;
      while (r >= 0 && kills.some((k) => k.c === c && k.r === r && k.t <= t)) r--;
      if (r < 0) continue;
      const x = f.fx + c * AL_DX + 6, y0 = f.fy + r * AL_DY + 8;
      const b = inBunker(x);
      const y1 = b >= 0 ? BUNKER_Y : 226;
      const t1 = t + (y1 - y0) / 80;
      if (Math.abs(cannonAt(t1) - x) > 26) cands.push({ t0: t, t1, x, y0, y1, b });
    }
    if (cands.length) {
      const b = cands[Math.floor(R() * cands.length)];
      bombs.push(b);
      if (b.b >= 0) damage.push({ t: b.t1, b: b.b, x: Math.round(b.x - BUNKER_X[b.b]), seed: Math.floor(R() * 1e6) });
    }
  }

  // ---------- 1980: the maze -------------------------------------------------
  const open = Array.from({ length: MH }, () => new Uint8Array(MW));
  {
    const M = rng(1980);
    const JW = 5, JH = 8;
    for (let j = 0; j < JH; j++) for (let i = 0; i < 10; i++) open[2 * j + 1][2 * i + 1] = 1;
    const seen = new Set(['0,0']), stack = [[0, 0]];
    while (stack.length) {
      const [i, j] = stack[stack.length - 1];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && a < JW && b >= 0 && b < JH && !seen.has(a + ',' + b));
      if (!nb.length) { stack.pop(); continue; }
      const [a, b] = nb[Math.floor(M() * nb.length)];
      open[j + b + 1][i + a + 1] = 1;
      seen.add(a + ',' + b); stack.push([a, b]);
    }
    // braid dead ends and add loops: a chase needs escape routes
    for (let j = 0; j < JH; j++) for (let i = 0; i < JW; i++) {
      const x = 2 * i + 1, y = 2 * j + 1;
      const edges = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([ex, ey]) => ex > 0 && ey > 0 && ey < MH - 1 && ex <= 10);
      const openN = edges.filter(([ex, ey]) => open[ey][ex]).length;
      const closed = edges.filter(([ex, ey]) => !open[ey][ex]);
      if (closed.length && (openN <= 1 || M() < 0.16)) { const [ex, ey] = closed[Math.floor(M() * closed.length)]; open[ey][ex] = 1; }
    }
    for (const j of [0, 3, 7]) open[2 * j + 1][10] = 1;
    for (let y = 0; y < MH; y++) for (let x = 0; x < 10; x++) open[y][MW - 1 - x] = open[y][x];
    open[7][0] = 1; open[7][MW - 1] = 1;                 // the tunnels
  }
  const isOpen = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && open[y][x] === 1;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const bfs = (sx, sy) => {
    const d = new Int16Array(MW * MH).fill(-1);
    const q = [sx, sy]; d[sy * MW + sx] = 0;
    for (let h = 0; h < q.length; h += 2) {
      const x = q[h], y = q[h + 1], dd = d[y * MW + x];
      for (const [a, b] of DIRS) { const nx = x + a, ny = y + b; if (isOpen(nx, ny) && d[ny * MW + nx] < 0) { d[ny * MW + nx] = dd + 1; q.push(nx, ny); } }
    }
    return d;
  };
  const EXIT = [MW - 1, 7];
  const dExit = bfs(EXIT[0], EXIT[1]);
  const pellet = new Float32Array(MW * MH).fill(-1);      // time eaten, -1 = none, 1e9 = present
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (open[y][x] && x > 0 && x < MW - 1) pellet[y * MW + x] = 1e9;
  const heroPath = [[9, 15]];
  const hunters = [[1, 1], [19, 1], [5, 7], [15, 7]].map((p, i) => ({ path: [p], prev: p, i }));
  pellet[15 * MW + 9] = MAZE_T0;
  {
    const M = rng(arcadePlan.mazeSeed ?? MAZE_SEED);
    let prevDir = [0, 0], caught = 0;
    const corners = [[1, 1], [19, 1], [1, 15], [19, 15]];
    for (let s = 1; s <= NSTEP - 1; s++) {
      const [hx, hy] = heroPath[s - 1];
      const remaining = (NSTEP - 1) - s;                 // steps left after this move to reach the exit tile
      // hunters move first (three steps out of four)
      const hd = hunters.map((h) => bfs(h.path[s - 1][0], h.path[s - 1][1]));
      // hero: weigh pellets against danger, and never lose the way out
      let best = null;
      for (const [a, b] of DIRS) {
        const nx = hx + a, ny = hy + b;
        if (!isOpen(nx, ny)) continue;
        if (dExit[ny * MW + nx] > remaining) continue;
        if (nx === EXIT[0] && remaining > 0) continue;
        let danger = 99;
        for (const d of hd) danger = Math.min(danger, d[ny * MW + nx]);
        let sc = 0;
        if (danger <= 1) sc -= 5000; else if (danger <= 4) sc -= 220 * (5 - danger);
        if (pellet[ny * MW + nx] === 1e9) sc += 40;
        else {
          const d = bfs(nx, ny); let near = 99;
          for (let i = 0; i < d.length; i++) if (pellet[i] === 1e9 && d[i] >= 0 && d[i] < near) near = d[i];
          sc += 30 / (1 + near);
        }
        if (a === -prevDir[0] && b === -prevDir[1]) sc -= 25;
        if (a === prevDir[0] && b === prevDir[1]) sc += 4;
        sc += M() * 3;
        if (!best || sc > best.sc) best = { sc, nx, ny, a, b };
      }
      heroPath.push([best.nx, best.ny]); prevDir = [best.a, best.b];
      for (const h of hunters) { const q = h.path[s - 1]; if (q[0] === best.nx && q[1] === best.ny) caught++; }
      if (pellet[best.ny * MW + best.nx] === 1e9) { pellet[best.ny * MW + best.nx] = MAZE_T0 + s * STEP; ev.push({ t: MAZE_T0 + s * STEP, type: 'pellet', i: s }); }
      const hNew = [best.nx, best.ny];
      for (const h of hunters) {
        const [x, y] = h.path[s - 1];
        if ((s + h.i) % 4 === 0) { h.path.push([x, y]); continue; }
        let target = hNew;
        if (h.i === 1) target = [clamp(best.nx + best.a * 4, 1, MW - 2), clamp(best.ny + best.b * 4, 1, MH - 2)];
        if (h.i === 2 && Math.floor(s / 24) % 2 === 0) target = corners[2];
        if (h.i === 3 && Math.abs(x - best.nx) + Math.abs(y - best.ny) < 6) target = corners[1];
        if (remaining < 26) target = hNew;                 // the finale: everyone gives chase
        let tx = target[0], ty = target[1];
        if (!isOpen(tx, ty)) { tx = hNew[0]; ty = hNew[1]; }
        const dt = bfs(tx, ty);
        let pick = null;
        for (const [a, b] of DIRS) {
          const nx = x + a, ny = y + b;
          if (!isOpen(nx, ny) || nx === 0 || nx === MW - 1) continue;
          if (nx === h.prev[0] && ny === h.prev[1]) continue;
          if (nx === best.nx && ny === best.ny) continue;      // they never quite catch the dot
          const d = dt[ny * MW + nx];
          if (d >= 0 && (!pick || d < pick.d)) pick = { d, nx, ny };
        }
        if (!pick) pick = { nx: h.prev[0], ny: h.prev[1] };
        h.prev = [x, y];
        h.path.push([pick.nx, pick.ny]);
      }
    }
    heroPath.push([MW, 7]);                                   // step NSTEP: out through the tunnel
    for (const h of hunters) h.path.push(h.path[h.path.length - 1]);
    P.caught = caught;
  }
  // the four survivors that become hunters, and the rest that retreat
  const survivors = [];
  for (let r = 0; r < AL_ROWS; r++) for (let c = 0; c < AL_COLS; c++) if (alive[r][c]) survivors.push({ r, c });
  const fEnd = formAt(41.5);
  const pos0 = (s) => [fEnd.fx + s.c * AL_DX, fEnd.fy + s.r * AL_DY];
  const hunterSrc = [];
  for (const h of hunters) {
    const target = [tcx(h.path[0][0]) - 6, tcy(h.path[0][1]) - 4];
    let bi = -1, bd = 1e9;
    survivors.forEach((s, i) => { if (s.used) return; const p = pos0(s); const d = Math.hypot(p[0] - target[0], p[1] - target[1]); if (d < bd) { bd = d; bi = i; } });
    survivors[bi].used = true;
    hunterSrc.push({ from: pos0(survivors[bi]), to: target, type: ROW_TYPE[survivors[bi].r] });
  }

  Object.assign(P, {
    pts, keysL, keysR, scores, brickGone, padKeys, steps, kills, shots, bombs, damage, ufo, cannonKeys, score78,
    open, pellet, heroPath, hunters, hunterSrc, survivors, fEnd, events: ev.sort((a, b) => a.t - b.t),
  });
  PLAN = P;
  return P;
}

// ----------------------------------------------------------------- drawing
export class Arcade {
  constructor() {
    this.p = arcadePlan();
    const pal = { X: WHITE };
    this.aliens = ALIEN_MAPS.map((fr) => fr.map((m) => sprite(m, pal)));
    this.ufo = sprite(UFO_MAP, pal);
    this.boom = sprite(BOOM_MAP, pal);
    this.hunterSpr = this.p.hunterSrc.map((h, i) => this.aliens[h.type].map((a) => tint(a, HUNTER_COL[i])));
    const R = rng(7);
    this.stars = Array.from({ length: 46 }, () => [Math.floor(R() * W), Math.floor(R() * 180), R()]);
    // pre-rendered maze walls (neon outline)
    this.mazeTiles = [];
    const o = this.p.open;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (!o[y][x]) {
      const e = [y > 0 && o[y - 1][x], x < MW - 1 && o[y][x + 1], y < MH - 1 && o[y + 1][x], x > 0 && o[y][x - 1]];
      this.mazeTiles.push({ x, y, e, d: Math.abs(x - 10) + Math.abs(y - 8) });
    }
  }

  ball(t) {
    const pts = this.p.pts;
    if (t < pts[0].t) return [128, 120, true];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (t >= a.t && t < b.t) {
        if (a.k === 'out' || a.k === 'exit') return null;
        const f = (t - a.t) / (b.t - a.t);
        return [lerp(a.x, b.x, f), lerp(a.y, b.y, f)];
      }
    }
    return null;
  }

  // Draws the act at film time t into g (256x240).
  draw(g, t) {
    const p = this.p;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (t < 0.6) return;
    // --- the tube warms up
    const open = easeInOut(seg(t, 1.0, 1.7));
    if (t < 1.0) {
      const w = lerp(3, W, easeOut(seg(t, 0.6, 1.0)));
      g.fillStyle = WHITE; g.fillRect(128 - w / 2, 119, w, 2);
      return;
    }
    g.save();
    if (open < 1) { g.beginPath(); g.rect(0, 120 - 120 * open, W, 240 * open); g.clip(); }

    if (t < 26.2) this.drawCourt(g, t);
    if (t >= 25.9 && t < 44.2) this.drawShooter(g, t);
    if (t >= 41.6) this.drawMaze(g, t);
    this.drawCaptions(g, t);
    g.restore();
    if (open < 1) { g.fillStyle = `rgba(255,255,255,${1 - open})`; g.fillRect(0, 119, W, 2); }
  }

  drawCaptions(g, t) {
    const cap = (t0, year, title, y, col = WHITE) => {
      const a = t - t0;
      if (a < 0.9 || a > 5.0) return;
      if (a > 4.6 && Math.floor(a * 16) % 2) return;        // blink out
      text(g, year, 128, y, col, 2, 'center');
      text(g, title, 128, y + 18, col, 1, 'center');
    };
    cap(T.pong, '1972', 'A DOT AND TWO PADDLES', 150);
    cap(T.breaker, '1976', 'BREAKING OUT', 140);
    cap(T.shooter, '1978', 'THEY SHOOT BACK', 150);
    if (t > T.maze + 0.9 && t < T.maze + 5) {
      g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(64, 104, 128, 34);
      cap(T.maze, '1980', 'THE CHASE', 108, '#ffe9a8');
    }
  }

  // ---------------- 1972 / 1976
  drawCourt(g, t) {
    const p = this.p;
    const m = smooth(seg(t, 17.5, 18.9));                  // morph: court -> wall
    g.fillStyle = WHITE;
    // net -> bricks: every dash of the net becomes a brick of the wall
    const bricksIn = seg(t, 18.4, 19.2);
    const brickAlive = (c, r) => { const tg = p.brickGone[c + ',' + r]; return tg === undefined || t < tg; };
    const morphT = seg(t, 26.0, 27.2);                      // bricks -> aliens (drawn by drawShooter)
    if (morphT <= 0) {
      let di = 0;
      for (let r = 0; r < BR_ROWS; r++) for (let c = 0; c < BR_COLS; c++) {
        const idx = r * BR_COLS + c;
        const fromNet = idx % 4 === 1 && di < 19;
        if (fromNet) {
          const dash = di++;
          const sx = 127, sy = 10 + dash * 12, k = smooth(seg(t, 17.5 + dash * 0.02, 18.5 + dash * 0.02));
          if (k < 1 || brickAlive(c, r)) {
            const x = lerp(sx, BRX(c), k), y = lerp(sy, BRY(r), k), w = lerp(2, 16, k), h = 6;
            if (k < 1 || brickAlive(c, r)) g.fillRect(Math.round(x), Math.round(y), Math.round(w), h);
          }
        } else if (bricksIn > (r * 0.1 + c * 0.02) && brickAlive(c, r)) {
          g.fillRect(BRX(c), BRY(r), 16, 6);
        }
      }
      // bricks hit: a short white flash
      for (const key in p.brickGone) {
        const a = t - p.brickGone[key];
        if (a >= 0 && a < 0.09) { const [c, r] = key.split(',').map(Number); g.fillRect(BRX(c) - 2, BRY(r) - 2, 20, 10); }
      }
    }
    // scores
    if (t < 18.6) {
      const a = 1 - seg(t, 17.6, 18.4);
      g.globalAlpha = a;
      const sl = p.scores.filter((s) => s.t <= t && s.side === 'L').length, sr = p.scores.filter((s) => s.t <= t && s.side === 'R').length;
      text(g, String(sl), 88, 16, WHITE, 3, 'center'); text(g, String(sr), 168, 16, WHITE, 3, 'center');
      g.globalAlpha = 1;
    }
    if (t > 18.6 && t < 26.2) {
      const n = Object.values(p.brickGone).filter((x) => x <= t).length;
      text(g, 'SCORE ' + String(n * 30).padStart(4, '0'), 12, 14, WHITE);
      text(g, 'BALL 1', 244, 14, WHITE, 1, 'right');
    }
    // paddles: left one lies down and becomes the bat, right one joins the wall
    const ly = keys(p.keysL, Math.min(t, 17.5)), ry = keys(p.keysR, Math.min(t, 17.5));
    const padX = keys(p.padKeys, t);
    const rect = (cx, cy, w, h, a) => { g.save(); g.translate(cx, cy); g.rotate(a); g.fillRect(-w / 2, -h / 2, w, h); g.restore(); };
    rect(lerp(PADX_L + 2, padX, m), lerp(ly, 222, m), lerp(PW, 4, m), lerp(PH, 28, m), m * Math.PI / 2);
    const rm = smooth(seg(t, 17.4, 18.5));
    if (rm < 1) rect(lerp(PADX_R + 2, BRX(13) + 8, rm), lerp(ry, BRY(0) + 3, rm), lerp(PW, 6, rm), lerp(PH, 16, rm), rm * Math.PI / 2);
    // side walls of the new game
    if (m > 0) { g.globalAlpha = m; g.fillRect(4, 30, 2, 200); g.fillRect(250, 30, 2, 200); g.fillRect(4, 30, 248, 2); g.globalAlpha = 1; }
    // ball
    const b = this.ball(t);
    if (b && t < 26.0) g.fillRect(Math.round(b[0] - 2), Math.round(b[1] - 2), BALL, BALL);
    // cellophane strips over the bricks: colour, 1976 style
    const ov = smooth(seg(t, 18.6, 19.6));
    if (ov > 0 && morphT <= 0) {
      g.globalCompositeOperation = 'multiply';
      for (let r = 0; r < BR_ROWS; r++) { g.fillStyle = mixHex('#ffffff', BAND[r], ov); g.fillRect(0, BRY(r) - 1, W, 8); }
      g.fillStyle = mixHex('#ffffff', '#ffb040', ov); g.fillRect(0, 212, W, 16);
      g.globalCompositeOperation = 'source-over';
    }
  }

  // ---------------- 1978
  drawShooter(g, t) {
    const p = this.p;
    const fade = 1 - smooth(seg(t, 41.6, 42.6));           // overlay strips and ground fade as the maze arrives
    // stars
    for (const [x, y, b] of this.stars) {
      const a = (0.25 + 0.2 * Math.sin(t * 2 + b * 30)) * smooth(seg(t, 26.2, 27.6)) * fade;
      g.fillStyle = `rgba(160,170,255,${a})`; g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = WHITE;
    let f = { fx: 42, fy: 44, frame: Math.floor(t * 2) % 2 };
    for (const s of p.steps) { if (s.t <= t) f = s; else break; }
    const morph = seg(t, 26.0, 27.2);
    const leaving = t > 41.6;
    const isHunterSrc = (r, c) => p.survivors.find((s) => s.r === r && s.c === c && s.used);
    for (let r = 0; r < AL_ROWS; r++) for (let c = 0; c < AL_COLS; c++) {
      const k = p.kills.find((q) => q.r === r && q.c === c);
      if (k && t >= k.t) continue;
      let x = f.fx + c * AL_DX, y = f.fy + r * AL_DY;
      const spr = this.aliens[ROW_TYPE[r]][f.frame];
      if (morph < 1) {
        // brick (c+1, r) folds into alien (c, r); missing bricks drop in from above
        const had = !(p.brickGone[(c + 1) + ',' + r] !== undefined);
        const a = smooth(seg(morph, c * 0.02, 0.55 + c * 0.02));
        if (had) {
          if (a < 0.6) { const bx = lerp(BRX(c + 1), x, a), by = lerp(BRY(r), y, a); g.fillRect(Math.round(bx), Math.round(by), Math.round(lerp(16, 12, a)), Math.round(lerp(6, 8, a))); continue; }
        } else { const d = easeOut(seg(morph, 0.5, 1)); if (d <= 0) continue; y = lerp(-12, y, d); }
      }
      if (leaving) {
        if (isHunterSrc(r, c)) continue;
        const a = easeIn(seg(t, 41.7 + c * 0.05 + r * 0.03, 42.7 + c * 0.05 + r * 0.03));
        y -= a * 260; x += Math.sin(a * 6 + c) * 10 * a;
        if (a >= 1) continue;
      }
      g.drawImage(spr, Math.round(x), Math.round(y));
    }
    // leftover bricks crumble
    if (morph < 1) for (let c = 0; c < BR_COLS; c++) for (let r = 0; r < BR_ROWS; r++) {
      const used = r < AL_ROWS && c >= 1 && c <= AL_COLS;
      if (used || p.brickGone[c + ',' + r] !== undefined) continue;
      const a = seg(morph, 0, 0.5);
      if (a < 1) { g.globalAlpha = 1 - a; g.fillRect(BRX(c), BRY(r) + a * 30, 16, 6); g.globalAlpha = 1; }
    }
    // explosions
    for (const k of p.kills) { const a = t - k.t; if (a >= 0 && a < 0.22) g.drawImage(this.boom, Math.round(k.x), Math.round(k.y)); }
    // mothership
    if (t >= p.ufo.t0 && t < p.ufo.t1) g.drawImage(this.ufo, Math.round(p.ufo.x0 + p.ufo.v * (t - p.ufo.t0)), p.ufo.y);
    if (t >= 41 && t < 41.9) {
      const a = t - 41;
      g.fillStyle = WHITE;
      for (let i = 0; i < 14; i++) { const an = i * 0.449, rr = a * 90; g.fillRect(136 + Math.cos(an) * rr, 30 + Math.sin(an) * rr * 0.6, 2, 2); }
      if (Math.floor(a * 10) % 2 === 0) text(g, '300', 136, 22, WHITE, 1, 'center');
    }
    // bunkers
    const bIn = smooth(seg(t, 27.0, 28.0)) * fade;
    if (bIn > 0) {
      g.globalAlpha = bIn; g.fillStyle = WHITE;
      BUNKER_X.forEach((bx, b) => {
        const holes = p.damage.filter((d) => d.b === b && d.t <= t);
        for (let y = 0; y < BUNKER_MAP.length; y++) for (let x = 0; x < 22; x++) {
          if (BUNKER_MAP[y][x] !== 'X') continue;
          let gone = false;
          for (const h of holes) { const dx = x - h.x, dy = y - 1; if (dx * dx + dy * dy * 0.6 < 9 + ((h.seed + x * 7 + y * 13) % 5)) { gone = true; break; } }
          if (!gone) g.fillRect(bx + x, BUNKER_Y + y, 1, 1);
        }
      });
      g.globalAlpha = 1;
    }
    // shots and bombs
    g.fillStyle = WHITE;
    for (const s of p.shots) if (t >= s.t0 && t < s.t1) g.fillRect(Math.round(s.x), Math.round(lerp(s.y0, s.y1, (t - s.t0) / (s.t1 - s.t0))), 1, 4);
    for (const b of p.bombs) if (t >= b.t0 && t < b.t1) {
      const y = Math.round(lerp(b.y0, b.y1, (t - b.t0) / (b.t1 - b.t0))), z = Math.floor(t * 14) % 2;
      g.fillRect(b.x + (z ? 1 : -1), y, 1, 2); g.fillRect(b.x, y + 2, 1, 2); g.fillRect(b.x + (z ? -1 : 1), y + 4, 1, 2);
    }
    // the cannon: paddle + dot. Later the base retracts and only the dot remains.
    const cx = keys(p.cannonKeys, t);
    const dock = seg(t, 27.5, 27.9);
    const base = 1 - smooth(seg(t, 42.0, 42.7));
    if (t < 44.0) {
      const padX = t < 27.5 ? keys(p.padKeys, t) : cx;
      const w = lerp(28, 14, smooth(dock)) * base;
      if (w > 0.5) { g.fillRect(Math.round(padX - w / 2), 220, Math.round(w), 4); if (dock > 0) g.fillRect(Math.round(padX - 3), 218, 6, 2); }
      const b = t < 27.5 ? this.ball(t) : [cx, CANNON_Y + 2];
      if (b && t >= 26.0 && t < 42.0) g.fillRect(Math.round(b[0] - 2), Math.round(b[1] - 2), BALL, BALL);
    }
    // ground line + HUD
    const hud = smooth(seg(t, 27.2, 27.9)) * fade;
    if (hud > 0) {
      g.globalAlpha = hud;
      g.fillRect(0, 228, W, 1);
      let sc = 0; for (const k of p.kills) if (k.t <= t) sc += [30, 20, 20, 10, 10][k.r];
      if (t >= 41) sc += 300;
      text(g, 'SCORE ' + String(sc).padStart(4, '0'), 12, 6, WHITE);
      text(g, 'HI 5000', 244, 6, WHITE, 1, 'right');
      text(g, 'CREDIT 01', 244, 231, WHITE, 1, 'right');
      g.globalAlpha = 1;
    }
    // cellophane strips, fixed to the glass
    const ov = smooth(seg(t, 26.2, 27.2)) * fade;
    if (ov > 0) {
      g.globalCompositeOperation = 'multiply';
      const bands = [[18, 36, '#ff5050'], [36, 72, '#c070ff'], [72, 108, '#6a8cff'], [108, 144, '#40d8ff'], [144, 184, '#52e070'], [184, 240, '#ffd640']];
      for (const [y0, y1, col] of bands) { g.fillStyle = mixHex('#ffffff', col, ov); g.fillRect(0, y0, W, y1 - y0); }
      g.globalCompositeOperation = 'source-over';
    }
  }

  // ---------------- 1980
  heroTile(t) {
    const s = clamp((t - MAZE_T0) / STEP, 0, NSTEP);
    const i = Math.min(Math.floor(s), NSTEP - 1), f = s - i;
    const a = this.p.heroPath[i], b = this.p.heroPath[i + 1];
    return [lerp(tcx(a[0]), tcx(b[0]), f), lerp(tcy(a[1]), tcy(b[1]), f), b[0] - a[0], b[1] - a[1]];
  }

  drawMaze(g, t) {
    const p = this.p;
    const grow = seg(t, 41.9, 43.5) * 26;
    // walls
    for (const m of this.mazeTiles) {
      if (m.d > grow) continue;
      const x = MX + m.x * TILE, y = MY + m.y * TILE;
      const fresh = m.d > grow - 2;
      g.fillStyle = fresh ? '#b8a8ff' : '#140c3c';
      g.fillRect(x, y, TILE, TILE);
      if (fresh) continue;
      g.fillStyle = '#8a70ff';
      if (m.e[0]) g.fillRect(x, y, TILE, 1);
      if (m.e[1]) g.fillRect(x + TILE - 1, y, 1, TILE);
      if (m.e[2]) g.fillRect(x, y + TILE - 1, TILE, 1);
      if (m.e[3]) g.fillRect(x, y, 1, TILE);
    }
    // pellets
    const pin = seg(t, 43.2, 43.9);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const pt = p.pellet[y * MW + x];
      if (pt < 0 || t >= pt) continue;
      if (pin < ((x * 7 + y * 3) % 10) / 10) continue;
      g.fillStyle = '#ffe9a8'; g.fillRect(tcx(x) - 1, tcy(y) - 1, 2, 2);
    }
    // hunters: four survivors of the invasion, now in colour
    p.hunters.forEach((h, i) => {
      const src = p.hunterSrc[i];
      let x, y;
      if (t < MAZE_T0) {
        const k = easeInOut(seg(t, 42.0 + i * 0.1, 43.5 + i * 0.1));
        x = lerp(src.from[0], src.to[0], k); y = lerp(src.from[1], src.to[1], k) - Math.sin(k * Math.PI) * 18;
      } else {
        const s = clamp((t - MAZE_T0) / STEP, 0, NSTEP), j = Math.min(Math.floor(s), NSTEP - 1), f = s - j;
        const a = h.path[j], b = h.path[j + 1];
        x = lerp(tcx(a[0]), tcx(b[0]), f) - 6; y = lerp(tcy(a[1]), tcy(b[1]), f) - 4;
      }
      const col = smooth(seg(t, 41.8, 43.0));
      const fr = Math.floor(t * 6) % 2;
      if (col < 1) { g.drawImage(this.aliens[src.type][fr], Math.round(x), Math.round(y)); g.globalAlpha = col; }
      g.drawImage(this.hunterSpr[i][fr], Math.round(x), Math.round(y));
      g.globalAlpha = 1;
    });
    // the dot: free at last, with a pair of eyes
    let hx, hy, dx = 1, dy = 0;
    if (t < MAZE_T0) {
      const cx = keys(p.cannonKeys, t), k = easeInOut(seg(t, 42.5, 43.8));
      hx = lerp(cx, tcx(9), k); hy = lerp(CANNON_Y + 2, tcy(15), k);
    } else [hx, hy, dx, dy] = this.heroTile(t);
    const grown = smooth(seg(t, 42.0, 43.0));
    drawDot(g, hx, hy, grown, dx, dy, t);
    // HUD
    const hud = smooth(seg(t, 43.0, 43.8));
    if (hud > 0) {
      g.globalAlpha = hud;
      let eaten = 0; for (let i = 0; i < p.pellet.length; i++) if (p.pellet[i] > 0 && p.pellet[i] <= t) eaten++;
      text(g, '1UP', 12, 4, '#ff5a5a'); text(g, String(p.score78 + 300 + eaten * 10).padStart(5, '0'), 12, 14, WHITE);
      text(g, 'HIGH SCORE', 128, 4, '#ff5a5a', 1, 'center'); text(g, '10000', 128, 14, WHITE, 1, 'center');
      for (let i = 0; i < 2; i++) drawDot(g, 216 + i * 12, 14, 1, 1, 0, 0);
      if (t > 52 && Math.floor(t * 3) % 2) text(g, 'EXIT >', 250, 100, '#52e070', 1, 'right');
      g.globalAlpha = 1;
    }
  }
}

// The hero as a dot: `grown` 0 = 4x4 Pong ball, 1 = round 7x7 dot with eyes.
export function drawDot(g, x, y, grown, dx, dy, t) {
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = WHITE;
  if (grown < 0.5) { g.fillRect(x - 2, y - 2, 4, 4); return; }
  g.fillRect(x - 2, y - 3, 5, 7); g.fillRect(x - 3, y - 2, 7, 5);
  g.fillStyle = '#101830';
  const ox = Math.sign(dx), oy = Math.sign(dy);
  if (Math.floor(t * 0.7) % 5 === 4 && (t * 0.7) % 1 < 0.12) return;   // blink
  g.fillRect(x - 1 + ox, y - 1 + oy, 1, 2); g.fillRect(x + 1 + ox, y - 1 + oy, 1, 2);
}

function mixHex(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = (s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, k));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
