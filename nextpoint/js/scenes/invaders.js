// 1978: one bit per pixel. The colour is no colour, only strips of foil stuck on the glass:
// amber where he stands, cyan where she stands.
import { Screen, sprite } from '../pixels.js';
import { bar, BEAT, BAR, B } from '../time.js';
import { hash, clamp, lerp, sat, smooth } from '../../../resolution/js/math.js';

const K = { '#': 1 }, S = (r) => sprite(r, K);
const CLOUD = [S(`
...####.....
..######.##.
.###########
############
.##########.
...#..#..#..
..#..#..#...
.#..#..#....`), S(`
...####.....
..######.##.
.###########
############
.##########.
..#..#..#...
.#..#..#....
#..#..#.....`)];
const HEART = [S(`
.###..###...
######.####.
#####.#####.
######.####.
.####.####..
..####.##...
...##.##....
.....#......`), S(`
###....###..
#####..#####
####..######
#####..#####
.###..#####.
..###..###..
...#..##....
....#.......`)];
const GRADE = [S(`
.##########.
.#........#.
.#.######.#.
.#.##.....#.
.#.####...#.
.#.##.....#.
.##########.
..##....##..`), S(`
.##########.
.#........#.
.#.######.#.
.#.##.....#.
.#.####...#.
.#.##.....#.
.##########.
.##......##.`)];
const HER = [S(`
...####......
..#######....
..########...
..####.##.#..
...###..#....
....#........
..######.....
.#.####.#....
.#.####.#....
...####......
...#..#......
..##..##.....`), S(`
...####....##
..#######..##
..########.#.
..####.##.#..
...###...##..
....#...##...
..########...
.#.####......
.#.####......
...####......
..##..#......
.#....##.....`)];
const BANG = S(`
..#...#...#..
...#..#..#...
....#...#....
###.......###
....#...#....
...#..#..#...
..#...#...#..`), BOMB = [S(`
.#.
#..
.#.
..#
.#.
#..`), S(`
.#.
..#
.#.
#..
.#.
..#`)];
const ROWS = [CLOUD, HEART, HEART, GRADE, GRADE], COLS = 9, ASPECT = 3 / 4, GROUND = 236, HIM = { x: 80, y: 157, w: 64, h: 50 };

// him: a shelter with a head and broad shoulders, and room for one under it
function shelter() {
  const d = new Uint8Array(HIM.w * HIM.h);
  for (let y = 0; y < HIM.h; y++) for (let x = 0; x < HIM.w; x++) {
    const u = x + 0.5 - HIM.w / 2, v = y + 0.5, head = Math.hypot(u / 8.4, (v - 9.5) / 10) < 1, neck = Math.abs(u) < 4 && v > 15 && v < 24, edge = v < 32 ? 20 + Math.sqrt(Math.max(0, 144 - (32 - v) ** 2)) : 32;
    const body = v > 20 && Math.abs(u) < edge, arch = v > 34 && Math.hypot(u, Math.max(0, 46 - v)) < 12.5; d[x + y * HIM.w] = (head || neck || body) && !arch ? 1 : 0;
  } return d;
}

export class Invaders {
  constructor() {
    this.aspect = ASPECT; this.screen = new Screen(224, 256, ['#050507', '#f2f4f0', '#ffb43a', '#4fe3e6']);
    // bombs that hit him, one after the other, and what they tear out of him
    this.wall = shelter(); this.hits = []; for (let k = 0; k < 22; k++) { const t = bar(14.0) + k * BEAT * (k < 6 ? 1.5 : 0.95); if (t > bar(19.2)) break; this.hits.push({ t, x: Math.round(5 + 54 * hash(k, 5, 1)), k }); }
    // the first hits leave the head alone
    this.hits.forEach((h) => { if (h.k < 13 && Math.abs(h.x - 32) < 12) h.x = h.x < 32 ? h.x - 12 : h.x + 12; h.x = clamp(h.x, 3, 60); });
    const gone = this.gone = new Float32Array(this.wall.length).fill(1e9);
    for (const h of this.hits) {
      let y = 0; while (y < HIM.h && !(this.wall[h.x + y * HIM.w] && gone[h.x + y * HIM.w] > h.t)) y++; h.y = y;
      for (let j = -4; j < 11; j++) for (let i = -8; i <= 8; i++) { const x = h.x + i, v = y + j, r = Math.hypot(i / 6.6, (j - 2) / 6.6) + 0.55 * (hash(i, j, h.k) - 0.5); if (x >= 0 && x < HIM.w && v >= 0 && v < HIM.h && r < 0.95) gone[x + v * HIM.w] = Math.min(gone[x + v * HIM.w], h.t); }
    }
    // her throws, one on every beat once she stands in the open
    this.dead = new Map(); this.throws = []; const V = 175;
    for (let k = 0; k < 8; k++) {
      const t0 = bar(17.25) + k * BEAT, x = this.her(t0) + 5, from = GROUND - 14; let hit = null;
      for (let t = t0; t < t0 + 1.4 && !hit; t += 1 / 60) { const y = from - (t - t0) * V; for (let i = 0; i < 45 && !hit; i++) { if (this.dead.has(i)) continue; const [ax, ay] = this.alien(i, t); if (x >= ax - 2 && x <= ax + 13 && y <= ay + 9 && y >= ay - 2) hit = { i, t }; } }
      if (hit) this.dead.set(hit.i, hit.t); this.throws.push({ t0, x, z: hit ? hit.t : t0 + 1.2, hit: !!hit });
    }
    this.last = { t0: bar(19.35), x: 0 }; this.last.x = this.her(this.last.t0) + 5; this.V = V;
  }
  // the block marches on the beat; every creature a little later than the one before it
  alien(i, t) {
    const c = i % COLS, r = Math.floor(i / COLS), n = Math.max(0, Math.floor((t - bar(13.25) - (44 - i) * 0.009) / BEAT)), span = 11, k = n % (2 * span + 2), lap = Math.floor(n / (span + 1)), q = k <= span ? k : 2 * span + 1 - k; return [6 + c * 16 + q * 6, 40 + r * 15 + lap * 8, n];
  }
  her(t) { const b = t / BAR; return b < 17 ? 107 : lerp(107, 162, smooth(16.95, 17.35, b)) + 14 * Math.sin((b - 17.35) * 2.2) * smooth(17.35, 17.6, b); }
  draw(t) {
    const s = this.screen, b = t / BAR, over = b > 19.72; s.clear();
    if (!over) {
      s.text('SCORE', 16, 8, 1); s.text('HI-SCORE', 88, 8, 1); s.text('COINS', 176, 8, 1);
      s.text(String([...this.dead.values()].filter((z) => z <= t).length * 30).padStart(4, '0'), 20, 20, 1); s.text('1972', 104, 20, 1); s.text(b < 13.6 ? '1' : '0', 208, 20, 1); s.rect(0, 246, 224, 1, 1);
      for (let i = 0; i < 45; i++) { const z = this.dead.get(i), [x, y, n] = this.alien(i, t); if (t < bar(13) + 0.25 + (44 - i) * 0.011) continue; if (z !== undefined && t >= z) { if (t < z + 0.22) { const [px, py] = this.alien(i, z); s.sprite(BANG, px, py, 0); } continue; } s.sprite(ROWS[Math.floor(i / COLS)][n & 1], x, y); }
      for (let y = 0; y < HIM.h; y++) for (let x = 0; x < HIM.w; x++) if (this.wall[x + y * HIM.w] && this.gone[x + y * HIM.w] > t) s.put(HIM.x + x, HIM.y + y, 1);
      for (const h of this.hits) { const top = this.alien(36 + (h.k % 9), h.t - 0.9)[1] + 10, y1 = HIM.y + h.y, f = (h.t - t) / 0.85; if (f > 0 && f < 1) s.sprite(BOMB[Math.floor(t * 12) & 1], HIM.x + h.x - 1, lerp(y1, top, f) - 6); if (f <= 0 && f > -0.18) s.sprite(BANG, HIM.x + h.x - 6, y1 - 5); }
    }
    const x = this.her(t), up = this.throws.some((q) => t >= q.t0 - 0.02 && t < q.t0 + 0.2) || t > this.last.t0; if (!over) s.sprite(HER[up ? 1 : 0], x - (up ? 6 : 0), GROUND - 4);
    for (const q of this.throws) if (t >= q.t0 && t < q.z) s.rect(q.x - 2, GROUND - 14 - (t - q.t0) * this.V, 4, 4, 1);
    const [bx, by] = this.at(t); s.rect(bx - 2, by - 2, 4, 4, 1);
    // the foil
    for (let i = 0, y = 0; y < 256; y++) { const c = y >= 156 && y < 212 ? 2 : y >= 218 && y < 245 ? 3 : 1; for (let u = 0; u < 224; u++, i++) if (s.px[i]) s.px[i] = c; }
    s.rect(bx - 2, by - 2, 4, 4, 1);
  }
  // the ball that matters: in her hand, then thrown to the middle of the picture
  at(t) {
    const L = this.last; if (t < L.t0) { const up = this.throws.some((q) => t >= q.t0 - 0.02 && t < q.t0 + 0.2); return up ? [-20, -20] : [this.her(t) + 11, GROUND + 0]; }
    const k = sat((t - L.t0) / (bar(19.95) - L.t0)), e = 1 - (1 - k) ** 2; return [lerp(L.x, 112, e), lerp(GROUND - 14, 71, e)];
  }
  ball(t) { const [x, y] = this.at(t); return [x / 224, y / 256]; }
}
