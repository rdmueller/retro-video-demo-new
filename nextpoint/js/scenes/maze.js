// 1980: sixteen colours, tiles and sprites. The maze is the plan of a house: a dining table in
// the middle, a front door on either side. Two people live here and never meet.
import { Screen, sprite } from '../pixels.js';
import { bar, BEAT, BAR, B } from '../time.js';

const COL = ['#000000', '#3b4cff', '#ffc9a8', '#ffb021', '#3fdce8', '#f7c39a', '#7a3b1e', '#e8432e', '#ffffff', '#1b1f6e', '#ff9ed0', '#c98a4b', '#8d8d99'];
const KEY = { A: 3, C: 4, S: 5, H: 6, R: 7, W: 8, E: 9 };
const HIM = [`
....HHHHHH....
..HHHHHHHHHH..
..HHHSSSSSSH..
..HSSSSSSSSS..
...SSWESSWE...
...SSWESSWE...
...SSSSSSSS...
...SHHHHHHS...
....SSRRSS....
...AAAAAAAA...
..AAAAAAAAAA..
.SAAAAAAAAAAS.
..AAAAAAAAAA..
...EEE..EEE...
...HH....HH...`, `
....HHHHHH....
..HHHHHHHHHH..
..HHHSSSSSSH..
..HSSSSSSSSS..
...SSWESSWE...
...SSWESSWE...
...SSSSSSSS...
...SHHHHHHS...
....SSRRSS....
...AAAAAAAA...
.SAAAAAAAAAAS.
..AAAAAAAAAA..
..AAAAAAAAAA..
....EEEEEE....
.....HHHH.....`].map((r) => sprite(r, KEY));
const HER = [`
......HHHHH...
.HH.HHHHHHHH..
HHHHHHHSSSSH..
HHHHHHSSSSSS..
.HH.HSWESSWE..
..H.HSWESSWE..
....HSSSSSSS..
.....SSSRRS...
......SSSS....
....CCCCCC....
...CCCCCCCC...
..SCCCCCCCCS..
....CCCCCC....
...EEE..EEE...
...RR....RR...`, `
......HHHHH...
....HHHHHHHH..
.HHHHHHSSSSH..
HHHHHHSSSSSS..
HHHHHSWESSWE..
.HH.HSWESSWE..
....HSSSSSSS..
.....SSSRRS...
......SSSS....
....CCCCCC....
..SCCCCCCCCS..
...CCCCCCCC...
....CCCCCC....
.....EEEE.....
.....RRRR.....`].map((r) => sprite(r, KEY));

const X = [16, 48, 80, 112, 144, 176, 208], Y = [48, 80, 112, 144, 176, 208, 240];   // the grid of corridors
const EDGES = (() => {                                                                 // left half, then mirrored
  const h = { 0: [0, 1], 1: [0, 1, 2], 2: [0, 2], 3: [-1, 0, 1], 4: [1, 2], 5: [0, 2], 6: [0, 1, 2] }, v = { 0: [0, 1, 4, 5], 1: [0, 1, 2, 3, 4], 2: [0, 2, 3, 5], 3: [1, 4] }, E = [];
  for (const j in h) for (const i of h[j]) { const x0 = i < 0 ? -12 : X[i], x1 = X[i + 1]; E.push([x0, Y[j], x1, Y[j]], [224 - x1, Y[j], 224 - x0, Y[j]]); }
  for (const i in v) for (const j of v[i]) { E.push([X[i], Y[j], X[i], Y[j + 1]]); if (+i !== 3) E.push([224 - X[i], Y[j], 224 - X[i], Y[j + 1]]); } return E;
})();
const N = (i, j) => [i < 0 ? -12 : i > 6 ? 236 : X[i], Y[j]];
// a walk: nodes at constant speed from a given moment
class Walk {
  constructor(t0, speed, nodes) { this.t0 = t0; this.P = [{ t: t0, p: nodes[0] }]; for (let k = 1; k < nodes.length; k++) { const a = nodes[k - 1], b = nodes[k]; this.P.push({ t: this.P[k - 1].t + (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) / speed, p: b }); } this.t1 = this.P[this.P.length - 1].t; }
  at(t) { const P = this.P; if (t <= P[0].t) return [...P[0].p, 0]; for (let k = 1; k < P.length; k++) if (t < P[k].t) { const a = P[k - 1], b = P[k], f = (t - a.t) / (b.t - a.t); return [a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f, Math.sign(b.p[0] - a.p[0])]; } return [...P[P.length - 1].p, 0]; }
}
const V = 32 / (BEAT * 0.5);
const PATHS = {
  him: [new Walk(bar(20.25), V * 0.75, [N(4, 5), N(3, 5), N(2, 5), N(2, 6), N(0, 6), N(0, 5), N(1, 5), N(1, 3), N(-1, 3)]), new Walk(bar(22.0), V, [N(-1, 3), N(2, 3), [98, 140]])],
  her: [new Walk(bar(20.25), V, [N(0, 1), N(4, 1), N(4, 0), N(6, 0), N(6, 2), N(5, 2), N(5, 5), N(6, 5), N(6, 6), N(4, 6)]), new Walk(bar(21.55), V, [N(4, 6), N(4, 5), N(3, 5), N(3, 4), N(5, 4), N(5, 3), N(7, 3)]),
    new Walk(bar(22.95), V, [N(7, 3), N(4, 3), N(4, 2), N(2, 2), N(2, 4), N(4, 4), N(4, 2), N(3, 2), N(3, 1), N(5, 1), N(5, 3)]), new Walk(bar(24.75), V * 1.1, [N(5, 3), N(6, 3), N(7, 3), [300, 144]])],
};
const on = (W, t) => { let w = W[0]; for (const q of W) if (t >= q.t0) w = q; return w.at(t); };

export class Maze {
  constructor() {
    this.aspect = 3 / 4; this.screen = new Screen(224, 288, COL); const w = 224, h = 288;
    // walls run along the corridors at a fixed distance, so corners are round by themselves
    this.wall = new Uint8Array(w * h); const D = (x, y) => { let d = 1e9; for (const [a, b, c, e] of EDGES) { const u = Math.max(Math.min(a, c) - x, 0, x - Math.max(a, c)), v = Math.max(Math.min(b, e) - y, 0, y - Math.max(b, e)); d = Math.min(d, u * u + v * v); } return Math.sqrt(d); };
    for (let y = 30; y < 260; y++) for (let x = 0; x < w; x++) { const d = D(x, y); if (d >= 7.6 && d < 8.7) this.wall[x + y * w] = 1; const o = Math.max(Math.abs(x - 111.5) - 107.5, Math.abs(y - 144) - 111.5); if (o > -0.6 && o < 0.6 && Math.abs(y - 144) > 11) this.wall[x + y * w] = 1; }
    // crumbs on every tile of the way, each with the moment somebody walks over it
    const seen = new Map(); for (const [a, b, c, e] of EDGES) for (let x = a; x <= c; x += 8) for (let y = b; y <= e; y += 8) if (x > 8 && x < 216) seen.set(x + ',' + y, [x, y]);
    this.dots = [...seen.values()].map(([x, y]) => { let z = 1e9; for (const W of [...PATHS.him, ...PATHS.her]) for (let k = 1; k < W.P.length; k++) { const p = W.P[k - 1], q = W.P[k], lo = [Math.min(p.p[0], q.p[0]), Math.min(p.p[1], q.p[1])], hi = [Math.max(p.p[0], q.p[0]), Math.max(p.p[1], q.p[1])]; if (x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1]) continue; const L = Math.abs(p.p[0] - q.p[0]) + Math.abs(p.p[1] - q.p[1]); z = Math.min(z, p.t + (q.t - p.t) * (Math.abs(x - p.p[0]) + Math.abs(y - p.p[1])) / L); } return { x, y, z }; });
    this.eaten = this.dots.filter((d) => d.z < 1e8).map((d) => d.z).sort((a, b) => a - b);
  }
  clock(t) { const b = t / BAR, K = [[20, 6.9], [20.6, 7.1], [21.9, 17.8], [22.3, 18.5], [23.0, 18.9], [26, 19.4]]; let i = 0; while (i < K.length - 2 && b > K[i + 1][0]) i++; const [a, x] = K[i], [c, y] = K[i + 1], h = x + (y - x) * Math.min(1, Math.max(0, (b - a) / (c - a))), m = Math.floor((h % 1) * 60 / 5) * 5; return `${String(Math.floor(h)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
  draw(t) {
    const s = this.screen, b = t / BAR; s.clear(); const grow = (b - 20) / 0.35;
    for (let i = 0; i < this.wall.length; i++) if (this.wall[i]) { if (grow < 1) { const x = i % 224 - 112, y = Math.floor(i / 224) - 80; if (Math.hypot(x, y) > grow * 240) continue; } s.px[i] = 1; }
    if (grow > 0.8) {
      s.text('HER', 24, 6, 4); s.text('HIM', 176, 6, 3); s.text('TIME', 96, 6, 8); s.text(this.clock(t), 92, 16, 8); const n = this.eaten.filter((z) => z <= t).length; s.text(String(n * 10).padStart(4, ' '), 20, 16, 8); s.text(String(1972), 172, 16, 8);
      for (const d of this.dots) if (d.z > t && !(Math.abs(d.x - 112) < 4 && d.y === 80)) s.rect(d.x - 1, d.y - 1, 2, 2, 2);
      // the table, laid for two
      s.rect(96, 146, 32, 3, 11); s.rect(98, 149, 2, 9, 11); s.rect(124, 149, 2, 9, 11); s.rect(103, 143, 7, 2, 8); s.rect(115, 143, 7, 2, 8); s.rect(130, 138, 2, 20, 12); s.rect(124, 150, 8, 2, 12); s.rect(92, 138, 2, 20, 12); s.rect(92, 150, 6, 2, 12);
      if (b > 22.4 && Math.floor(t / BEAT * 2) % 4 !== 3) s.text('DINNER', 113, 160, 3, undefined, { centre: true });
      s.sprite(HER[0], 16, 266, 0); s.sprite(HIM[0], 34, 266, 0); s.text('ONE HOUSE', 136, 270, 1);
    }
    const f = Math.floor(t * 9) & 1, h = on(PATHS.him, t), sit = b > 22.6 && h[2] === 0; if (b > 20.2) s.sprite(HIM[sit ? 0 : f], h[0] - 7, h[1] - 8 - (sit ? 4 : 0), { flip: h[2] < 0 || (sit && on(PATHS.her, t)[0] < h[0]) });
    const q = on(PATHS.her, t); if (b > 20.2) s.sprite(HER[f], q[0] - 7, q[1] - 8, { flip: q[2] < 0 }); const p = this.at(t); s.rect(p[0] - 2, p[1] - 2, 5, 5, 8);
  }
  // she picks the ball up on her first way through the house and carries it on her head
  at(t) { const q = on(PATHS.her, t), t0 = bar(20.25) + (112 - 16) / V; if (t < t0) return [112, 80]; const k = Math.min(1, (t - t0) / 0.12); return [112 + (q[0] - 112) * k, 80 + (q[1] - 12 - 80) * k]; }
  ball(t) { const [x, y] = this.at(t); return [x / 224, y / 288]; }
}
