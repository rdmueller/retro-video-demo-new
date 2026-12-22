// 1980. Four rules, one look ahead: every ghost only asks which neighbouring tile is nearer to its target.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, Sim, place, mix3 } from '../kit.js';
import { ARCADE, Screen } from '../../../nextpoint/js/pixels.js';
import { hash } from '../../../resolution/js/math.js';

// ---------- the maze: corridors on 28 x 31 tiles, the left half is drawn, the right half is its mirror ----------
export const NX = 28, NY = 31;
const PATH = new Uint8Array(NX * NY);
{ const H = [[1, 1, 6], [1, 9, 13], [5, 1, 13], [8, 6, 12], [11, 1, 4], [11, 9, 13], [14, 0, 9], [17, 7, 13], [20, 1, 12], [23, 1, 4], [23, 9, 13], [26, 1, 12], [29, 1, 13]], V = [[1, 1, 11], [1, 20, 23], [1, 26, 29], [4, 5, 26], [6, 1, 14], [6, 26, 29], [7, 14, 20], [9, 1, 5], [9, 8, 17], [9, 20, 26], [12, 5, 8], [12, 17, 23], [12, 26, 29]];
  const on = (x, y) => { PATH[x + y * NX] = 1; PATH[NX - 1 - x + y * NX] = 1; }; for (const [y, a, b] of H) for (let x = a; x <= b; x++) on(x, y); for (const [x, a, b] of V) for (let y = a; y <= b; y++) on(x, y); }
export const open = (x, y) => y >= 0 && y < NY && PATH[((x + NX) % NX) + y * NX] === 1;
const DIR = [[0, -1], [-1, 0], [0, 1], [1, 0]];                               // up, left, down, right: also the order in a tie
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, CORNER = [0, 30];
export const NAMES = ['red', 'pink', 'blue', 'orange'], HUE = [[0.95, 0.16, 0.12], [0.98, 0.52, 0.72], [0.12, 0.78, 0.92], [1.0, 0.58, 0.12]], HEXC = ['#e0301e', '#e2458f', '#0a93b5', '#e07a00'];

// what each of them wants: the square itself, four ahead, the doubled line from red, or the corner when it gets too close
export function targets(s) {
  const p = [Math.round(s.p.x), Math.round(s.p.y)], d = DIR[s.p.d], up = s.p.d === 0, r = [Math.round(s.g[0].x), Math.round(s.g[0].y)], a = [p[0] + 2 * d[0] - (up ? 2 : 0), p[1] + 2 * d[1]], o = [Math.round(s.g[3].x), Math.round(s.g[3].y)];
  return [p, [p[0] + 4 * d[0] - (up ? 4 : 0), p[1] + 4 * d[1]], [2 * a[0] - r[0], 2 * a[1] - r[1]], dist2(o, p) >= 64 ? p : CORNER, a];
}
// where they go when they let go of you: outside the maze, so that they circle around the nearest block
export const HOMES = [[25, -3], [2, -3], [27, 33], [0, 33]];
const FULL = Array.from(PATH, (v, i) => (v && !((i / NX | 0) >= 9 && (i / NX | 0) <= 19 && (i % NX) >= 7 && (i % NX) <= 20) && (i / NX | 0) !== 14 ? 1 : 0));
// A moment out of a very long game, found by a search: 900 pictures later all four rules can be seen at
// once, orange then comes too close, and at picture 1129 pink stands at a crossing with three exits.
// `left` are the dots the player still thinks about, `dots` those one can see.
const FREEZE = 900, FORK = { n: 1129, k: 1 }, LEFT = '000000000000000000000000000000000000200000000800000080000008f100000000000000000000000000000000000000000000000000000000000000000000000000000000c13000001000000100000c72010000000000000000008100400000040000000000000000000';
const start = () => ({ p: { x: 4, y: 25.5, d: 0 }, g: [{ x: 8.649999999999928, y: 26, d: 1 }, { x: 6, y: 28.649999999999903, d: 0 }, { x: 6.6499999999999275, y: 26, d: 1 }, { x: 9, y: 23.350000000000023, d: 2 }], left: Array.from(PATH, (_, i) => (parseInt(LEFT[i >> 2], 16) >> (i & 3)) & 1), dots: FULL.map((v, i) => v && ((i * 7919) % 97 > 12 ? 1 : 0)), n: 0, score: 3110 });
const PILLS = [1 + 3 * NX, 26 + 3 * NX, 1 + 22 * NX, 26 + 22 * NX];
// moves along the corridor by v tiles; calls turn() in the middle of every tile
function walk(o, v, turn) { const d = DIR[o.d], a = d[0] ? 'x' : 'y', s = d[0] || d[1], before = o[a], after = before + s * v, mid = s > 0 ? Math.floor(before + 1e-6) + 1 : Math.ceil(before - 1e-6) - 1; if ((s > 0 && after >= mid - 1e-6) || (s < 0 && after <= mid + 1e-6)) { o[a] = mid; if (o.x < 0) o.x += NX; if (o.x >= NX) o.x -= NX; const rest = Math.abs(after - mid); turn(o); const e = DIR[o.d]; if (open(Math.round(o.x) + e[0], Math.round(o.y) + e[1])) { o.x += e[0] * rest; o.y += e[1] * rest; } } else o[a] = after; }
export const exits = (o) => [0, 1, 2, 3].filter((d) => d !== (o.d + 2) % 4 && open(Math.round(o.x) + DIR[d][0], Math.round(o.y) + DIR[d][1]));
export const choose = (o, T) => { let b = o.d, m = 1e9; for (const d of exits(o)) { const q = dist2([Math.round(o.x) + DIR[d][0], Math.round(o.y) + DIR[d][1]], T); if (q < m) { m = q; b = d; } } return b; };
function step(s) {
  s.n++; const T = s.home ? HOMES : targets(s);
  s.g.forEach((g, k) => walk(g, 0.94 / 8, (o) => { o.d = choose(o, T[k]); }));
  // the eater: a few tiles of foresight, afraid of ghosts, fond of dots
  walk(s.p, 1.0 / 8, (o) => {
    const x = Math.round(o.x), y = Math.round(o.y), i = x + y * NX; if (s.dots[i]) { s.dots[i] = 0; s.score += 10; } s.left[i] = 0; let best = -1e9, to = o.d;
    for (let d = 0; d < 4; d++) { if (!open(x + DIR[d][0], y + DIR[d][1])) continue; let v = d === (o.d + 2) % 4 ? -26 : 0, q = [[(x + DIR[d][0] + NX) % NX, y + DIR[d][1], d]], seen = new Set([i]); for (let k = 1; k < 13 && q.length; k++) { const next = []; for (const [a, b, e] of q) { const j = a + b * NX; if (seen.has(j)) continue; seen.add(j); if (s.left[j]) v += 2.2 / k; for (const g of s.g) if (Math.abs(g.x - a) + Math.abs(g.y - b) < 1.2) v -= 900 / (k * k); for (let f = 0; f < 4; f++) if (f !== (e + 2) % 4 && open(a + DIR[f][0], b + DIR[f][1])) next.push([(a + DIR[f][0] + NX) % NX, b + DIR[f][1], f]); } if (k > 5 && !next.length) v -= 60; q = next; } if (v > best) { best = v; to = d; } } o.d = to;
  });
  if (s.left.reduce((a, b) => a + b) < 6) s.left = FULL.slice(); if (s.dots.reduce((a, b) => a + b) < 6) s.dots = FULL.slice();
}

export { step, FULL, DIR };
export const PW = 224, PH = 288, T0 = 24, TILE = 0.118, tx = (x) => (x - 13.5) * TILE, tz = (y) => (y - 15) * TILE + 0.35, TABLE = -1.2;
export class Pacman {
  constructor(st) {
    this.st = st; this.w = 1.87; this.sc = new Screen(PW, PH, ['#000000', '#2b46ff', '#ffc9a8', '#ffe033', '#ea2a1c', '#ff9ac8', '#29d3e8', '#ff9c2a', '#ffffff', '#1a2bd8', '#000001']); this.sim = new Sim(start, step, undefined, 200);
    // the wall as a line three pixels inside of every block
    const b = this.back = new Uint8Array(PW * NY * 8), wall = (x, y) => x >= 0 && x < NX && y >= 0 && y < NY && !PATH[x + y * NX]; for (let v = 0; v < NY * 8; v++) for (let u = 0; u < PW; u++) { const i = u >> 3, j = v >> 3; if (PATH[i + j * NX]) continue; if (i >= 10 && i <= 17 && j >= 12 && j <= 16) { const e = Math.min(u - 80, 143 - u, v - 96, 135 - v); b[u + v * PW] = (e === 0 || e === 3) && !(j === 12 && i >= 13 && i <= 14) ? 1 : j === 12 && (v & 7) < 2 && i >= 13 && i <= 14 ? 5 : 0; continue; } let m = 99; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) if (open(i + p, j + q) && j + q >= 0 && j + q < NY && i + p >= 0 && i + p < NX) { const dx = Math.max((i + p) * 8 - u - 0.5, u + 0.5 - (i + p) * 8 - 8, 0), dy = Math.max((j + q) * 8 - v - 0.5, v + 0.5 - (j + q) * 8 - 8, 0); m = Math.min(m, Math.hypot(dx, dy)); } if (m > 2.6 && m <= 3.75) b[u + v * PW] = 1; }
    this.blocks = []; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) if (!PATH[x + y * NX] && !(x >= 10 && x <= 17 && y >= 12 && y <= 16)) { const g = 0.30, L = open(x - 1, y) && x > 0 ? g : 0, R = open(x + 1, y) && x < NX - 1 ? g : 0, U = open(x, y - 1) ? g : 0, D = open(x, y + 1) ? g : 0; this.blocks.push([x + (L - R) / 2, y + (U - D) / 2, 1 - L - R, 1 - U - D]); }
    this.freeze = FREEZE; this.forked = FORK; this.F = structuredClone(this.sim.at(FORK.n));
  }
  // the picture of the game that belongs to a moment of the film
  n(S) {
    const M = (n, o = 0) => S.M(n) + o, red = M('pac2.red', -0.1), or = M('pac2.orange', 1.0), fk = M('pac2.fork', -0.1), pk = M('pac2.pack', 0.1), { t } = S; if (t < red) return Math.max(0, this.freeze - (red - t) * 60); if (t < or) return this.freeze; if (t < fk) return lerp(this.freeze, this.forked.n, (t - or) / (fk - or)); if (t < pk) return this.forked.n; return this.forked.n + (t - pk) * 60;
  }
  eats(px, py, d, n) {
    const c = this.sc, a = [0.05, 0.5, 0.95, 0.5][(n >> 1) & 3]; for (let v = -7; v < 7; v++) for (let u = -7; u < 7; u++) { const x = u + 0.5, y = v + 0.5, r = Math.hypot(x, y); if (r > 6.7) continue; const f = x * d[0] + y * d[1], q = Math.abs(x * d[1] - y * d[0]); if (f > -1 && Math.atan2(q, f + 1) < a) continue; c.put(px + u, py + v, 3); } const ex = d[0] ? d[0] * 0.5 : -3, ey = d[0] ? -4 : d[1] * 0.5; c.rect(px + ex - 0.5, py + ey, 2, 2, 10);
  }
  // in colour, or blue with fright
  spook(x, y, e, color, n, blue) {
    const c = this.sc; for (let v = -8; v < 7; v++) for (let u = -7; u < 7; u++) { const X = Math.abs(u + 0.5), hood = v < -1 ? X < 1.2 + (v + 8) * 0.95 : X < 7; if (!hood) continue; if (v > 4 && ((u + 7 + ((n >> 3) & 1) * 2) % 4) < (v === 6 ? 2 : 1)) continue; const face = !blue && X < 4.6 && v > -4 && v < 2; c.put(x + u, y + v, face ? 10 : blue ? 9 : color); }
    if (blue) { for (const q of [-1, 1]) c.rect(x + q * 2.5 - 1, y - 3, 2, 2, 2); for (let u = -5; u < 5; u++) c.put(x + u, y + 2 + ((u + 6) >> 1 & 1), 2); } else for (const q of [-1, 1]) c.rect(x + q * 2.5 - 1 + e[0], y - 2 + e[1], 2, 2, 8);
  }
  // Before anybody plays, the machine shows itself off: four of them chase him across the picture, he finds
  // the big dot, and then it is his turn. t: seconds until the game starts, counted down
  parade(t) {
    const c = this.sc, n = Math.floor(Math.max(0, 60 - t) * 60), back = 4.6, u = back - t, Y = 150, V = 46, X0 = 26, W = 0.36, eaten = Array.from({ length: 4 }, (_, i) => (i === 0 ? 0.55 : 0.55 + i * (0.47 + W))); c.clear(0); c.text('SCORE', 24, 1, 8); c.text(' 3110', 24, 11, 8); c.text('HIGH', 160, 1, 8); c.text('9870', 160, 11, 8);
    const him = (w) => { let x = X0, a = 0; for (const e of eaten) { x += (Math.min(w, e) - a) * 70; a = e + W; if (w < a) return [x, w >= e]; } return [x + (w - a) * 70, false]; };
    if ((n >> 5) & 1) c.text('INSERT COIN', PW / 2 - 44, 236, 7); for (let x = 48; x < PW - 8; x += 16) if (u < 0 ? x < X0 - u * V - 4 : false) c.rect(x - 1, Y - 1, 2, 2, 2); if (u < 0 && (n >> 4) & 1) { c.rect(X0 - 3, Y - 4, 6, 8, 2); c.rect(X0 - 4, Y - 3, 8, 6, 2); }
    if (u < 0) { const x = Math.round(X0 - u * V); if (x < PW + 10) this.eats(x, Y, [-1, 0], n); for (let i = 0; i < 4; i++) { const g = x + 34 + i * 19; if (g < PW + 10) this.spook(g, Y, [-1, 0], 4 + i, n); } return this.st.image('pacman', PW, PH, c.show()); }
    const [x, still] = him(u); for (let i = 0; i < 4; i++) { const at = Math.round(him(eaten[i])[0]); if (u >= eaten[i]) { if (u < eaten[i] + W) { const z = ['200', '400', '800', '1600'][i]; c.text(z, at - z.length * 4 + 4, Y - 4, 6); } continue; } const g = Math.round(Math.min(at + 2, lerp(X0 + 34 + i * 19, at + 2, u / eaten[i]))); this.spook(g, Y, [1, 0], 4 + i, n, true); } if (!still && x < PW + 10) this.eats(Math.round(x), Y, [1, 0], n); return this.st.image('pacman', PW, PH, c.show());
  }
  // the picture at a moment of the chapter
  face(S) { const wait = S.M('pac1.play') - 0.15 - S.t; if (wait > 0) return this.parade(wait); const n = Math.floor(this.n(S)); return this.paint(this.sim.at(n), n); }
  // o.broken: how many columns of the right half have turned into rubbish
  paint(s, n, o = {}) {
    const c = this.sc; c.clear(0); c.px.set(this.back, T0 * PW); for (let i = 0; i < s.dots.length; i++) if (s.dots[i]) { const x = (i % NX) * 8, y = (i / NX | 0) * 8 + T0; if (PILLS.includes(i)) { if ((n >> 4) & 1) { c.rect(x + 1, y, 6, 8, 2); c.rect(x, y + 1, 8, 6, 2); } } else c.rect(x + 3, y + 3, 2, 2, 2); }
    c.text('SCORE', 24, 1, 8); c.text(String(s.score).padStart(5, ' '), 24, 11, 8); c.text('HIGH', 160, 1, 8); c.text('9870', 160, 11, 8);
    if (o.broken) for (let x = 14; x < 14 + o.broken; x++) for (let y = 0; y < NY; y++) { const q = hash(x, y * 3 + 1), i = Math.floor(q * 4096), e = hash(y, x * 7 + 5); c.rect(x * 8, y * 8 + T0, 8, 8, e < 0.16 ? 1 + (i % 7) : 0); if (e < 0.62) c.text('0123456789ABCDEFGHKLMNPRSTXZ'[i % 28], x * 8, y * 8 + T0, e < 0.16 ? 0 : [8, 3, 5, 6, 7, 1, 4][(i >> 3) % 7]); }
    this.eats(s.p.x * 8 + 4, s.p.y * 8 + 4 + T0, DIR[s.p.d], n); s.g.forEach((g, k) => this.spook(Math.round(g.x * 8 + 4), Math.round(g.y * 8 + 4 + T0), DIR[g.d], 4 + k, n));
    return this.st.image('pacman', PW, PH, c.show());
  }
  pic(t, S) { if (S && (S.ch.id === 'pac' || (S.ch.id !== 'hook' && t < S.M('ch.pac')))) return this.face(S); const n = ((t * 60) | 0) % 1200; return this.paint(this.sim.at(n), n); }

  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, lamp = S.k('pac1.none', 0.9, -0.25) * S.out, up = S.k('pac1.none', 1.2, 0) * S.out, n = this.n(S), s = this.sim.at(n), at = this.at;
    const fork = this.forked, G = this.F.g[fork.k], fx = tx(G.x), fz = tz(G.y);
    const cam = cams(t, HOME, [{ t: T('pac1.none', -0.2), move: 1.9, at: [0, TABLE, 0.42], yaw: -16, pitch: 52, dist: 7.5 }, { t: T('pac2.pink', 0.2), move: 6, yaw: 6 }, { t: T('pac2.orange'), move: 3.6, yaw: 16, pitch: 56 }, { t: T('pac2.fork', -0.4), move: 1.9, at: [fx, TABLE, fz], yaw: -6, pitch: 64, dist: 4.4 }, { t: T('pac2.crow', -0.6), move: 1.8, at: [fx - 0.15, TABLE, fz + 0.1], dist: 4.8, yaw: 4 }, { t: T('pac2.pack', -0.2), move: 1.8, at: [0, TABLE, 0.42], yaw: -10, pitch: 50, dist: 7.4 }, { t: S.t1 - 0.95, move: 0.9, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: -1.5, focus: [0, TABLE, 0.4], reach: 3.4 }); const tex = this.face(S); st.glow = { p: [0, 0, 0.1], s: [this.w, 2.4], c: [0.08, 0.09, 0.16] };
    const k = this.maze(s, tex, up); if (k === null) return;

    // ---------- the figures ----------
    const TT = targets(s), R = TILE * 0.80 * k; { const p = at(s.p.x, s.p.y, R * 0.75), d = DIR[s.p.d], a = Math.atan2(d[0], d[1]) * 180 / Math.PI, m = 0.5 + 0.35 * Math.sin(n * 0.5); this.eater(st, p, R, a, m); }
    s.g.forEach((g, i) => { const lone = S.k('pac2.fork', 0.5) * (1 - S.k('pac2.pack', 0.5)); this.ghost(st, at(g.x, g.y, 0), R * (i === fork.k ? 1 : 1 - lone), HUE[i], DIR[g.d], t + i); });

    // ---------- the rules, one after the other ----------
    const zoom = S.k('pac2.fork', 0.4, -0.4) * (1 - S.k('pac2.pack', 0.5)), arc = (a, b, c, k, o = {}) => { const A = at(a[0], a[1], 0.16), B = at(b[0], b[1], 0.10), hgt = 0.10 + 0.10 * Math.hypot(b[0] - a[0], b[1] - a[1]) * TILE * 2; let p = A; const N = 26, m = Math.ceil(N * k); for (let i = 1; i <= m; i++) { const u = Math.min(i / N, k), q = [lerp(A[0], B[0], u), lerp(A[1], B[1], u) + hgt * 4 * u * (1 - u), lerp(A[2], B[2], u)]; if (!o.dash || i % 2) st.rod(p, q, o.r || 0.028, { c, own: 0.75 }); p = q; } }, plate = (p, c, k) => { const q = at(p[0], p[1], 0.03); for (const [dx, dz, w, h] of [[0, -0.5, 1, 0.16], [0, 0.5, 1, 0.16], [-0.5, 0, 0.16, 1], [0.5, 0, 0.16, 1]]) st.box([q[0] + dx * TILE * 1.25 * k, q[1], q[2] + dz * TILE * 1.25 * k], [w * TILE * 1.35 * k, 0.05, h * TILE * 1.35 * k], { c, own: 0.75 }); };
    const cue = ['pac2.red', 'pac2.pink', 'pac2.blue', 'pac2.orange'], ends = ['pac2.pink', 'pac2.blue', 'pac2.orange', 'pac2.fork'], pack = S.k('pac2.pack', 0.6) * S.out, says = [L('to where you are', 'auf dein Feld'), L('4 squares\nahead of you', '4 Felder\nvor dich'), L('Red’s line,\ndoubled', 'Rots Linie,\nverdoppelt'), L('closer than\n8 squares?\nHome!', 'näher als\n8 Felder?\nHeim!')];
    cue.forEach((c, i) => {
      const a = S.k(c, 0.8, 0.15) * (1 - S.k(ends[i], 0.3, -0.1)), v = Math.max(a, pack); if (v <= 0.01) return; const g = [s.g[i].x, s.g[i].y], C = HUE[i]; if (i === 2 && a > 0) { const m = TT[4]; arc([s.g[0].x, s.g[0].y], m, HUE[0], smooth(a * 2), { dash: 1, r: 0.024 }); if (a > 0.5) arc(m, TT[2], C, smooth(a * 2 - 1), { dash: 1, r: 0.024 }); plate(m, [0.4, 0.42, 0.48], smooth(a * 2)); }
      if (i === 3 && a > 0) { const c0 = at(s.p.x, s.p.y, 0.06), r = 8 * TILE * easeInOut(a); for (let q = 0; q < 72; q++) { const x = Math.sin(q / 72 * 6.2832), z = Math.cos(q / 72 * 6.2832); if (q % 2) st.box(place([c0[0] + x * r, c0[1] + 0.06, c0[2] + z * r], q * 5), [r * 0.087, 0.02, 0.02], { c: C, own: 0.8 }); } }
      if (i !== 2 || a < 0.5 || pack) arc(g, TT[i], C, i === 2 ? (pack ? v : 0) : v); else arc(g, TT[i], C, smooth(a * 2 - 1)); plate(TT[i], C, v);
      if (a > 0) { const p = st.at(at(i === 3 ? s.p.x : TT[i][0], i === 3 ? s.p.y : TT[i][1], 0.1)); ink.label([L('Red', 'Rot'), L('Pink', 'Rosa'), L('Light blue', 'Hellblau'), 'Orange'][i], 84, 560, { size: 78, big: true, color: HEXC[i], alpha: a }); ink.label(says[i], 84, 630, { size: 46, alpha: a }); }
    });

    // ---------- the fork ----------
    if (zoom > 0.01) {
      const g = G, k0 = fork.k, F = this.F, W = targets(F)[k0], ex = exits(F.g[k0]), win = choose(F.g[k0], W), cr = S.k('pac2.crow', 0.6, -0.4), no = S.k('pac2.no', 0.4) * zoom; plate(W, HUE[k0], zoom);
      ex.forEach((d, i) => { const q = [Math.round(g.x) + DIR[d][0], Math.round(g.y) + DIR[d][1]], a = zoom * S.k('pac2.fork', 0.4, 0.5 + i * 0.35), m = Math.sqrt(dist2(q, W)), good = d === win, C = good ? COL.green : [0.55, 0.57, 0.62], p = at(q[0], q[1], 0.02); st.box([p[0], p[1], p[2]], [TILE * 0.86 * a, 0.03, TILE * 0.86 * a], { c: no > 0.5 && !good ? [0.5, 0.52, 0.56] : good && cr > 0.5 ? COL.green : COL.white, own: 0.6 }); if (cr > 0) { const A = at(q[0], q[1], 0.13), B = at(W[0], W[1], 0.13), e = [lerp(A[0], B[0], cr), A[1], lerp(A[2], B[2], cr)]; st.rod(A, e, good ? 0.026 : 0.016, { c: C, own: 0.8 }); const r = st.at([A[0] + DIR[d][0] * 0.22, A[1] + 0.04, A[2] + DIR[d][1] * 0.16]), str = m.toFixed(1); ink.label(S.lang === 'de' ? str.replace('.', ',') : str, r[0], r[1], { size: 50, align: 'center', base: 'middle', alpha: cr * zoom, color: good ? INK.green : INK.soft, plate: true }); } else { const r = st.at([p[0], p[1] + 0.05, p[2]]); ink.label('?', r[0], r[1], { size: 60, align: 'center', base: 'middle', alpha: a, color: INK.text }); } });
      ink.label(L('Which exit is\nnearer to it?', 'Welcher Ausgang\nliegt näher\nam Ziel?'), 84, 590, { size: 46, plate: true, alpha: zoom * S.k('pac2.fork', 0.4, 0.3) }); ink.label(L('That’s all it asks.', 'Mehr fragt er nicht.'), 84, 800, { size: 46, plate: true, alpha: no, color: INK.red });
    }
  }
  at(x, y, h = 0) { return [tx(x), TABLE + h, tz(y)]; }
  maze(s, tex, up) {
    // the picture lies down; the walls grow out of it
    const { st } = this, at = this.at, M = place([0, lerp(0, TABLE - 0.03, up), lerp(0, 0.35, up)], 0, -90 * up), w1 = NX * TILE, h1 = PH / 8 * TILE; if (up < 0.98) st.card(tex, M, lerp(this.w, w1, up), lerp(2.4, h1, up), { scan: 1, a: 1 - smooth((up - 0.75) / 0.25) }); if (up <= 0.01) return null;
    const k = smooth((up - 0.35) / 0.65), H = 0.085 * k; if (up > 0.5) st.box([0, TABLE - 0.08, 0.35], [w1 + 0.22, 0.12, NY * TILE + 0.22], { c: [0.13, 0.14, 0.18], bev: 0.025, a: smooth((up - 0.5) / 0.4) });
    if (k > 0.01) { for (const [x, y, w, h] of this.blocks) st.box(at(x, y, H / 2 - 0.02), [w * TILE, H, h * TILE], { c: [0.15, 0.30, 0.95] }); st.box(at(13.5, 12.1, H / 2), [8 * TILE, H, 0.05], { c: [0.15, 0.30, 0.95] }); st.box(at(13.5, 15.9, H / 2), [8 * TILE, H, 0.05], { c: [0.15, 0.30, 0.95] }); for (const q of [9.7, 17.3]) st.box(at(q, 14, H / 2), [0.05, H, 4 * TILE], { c: [0.15, 0.30, 0.95] }); for (let i = 0; i < s.dots.length; i++) if (s.dots[i]) st.box(at(i % NX, i / NX | 0, 0.01), [0.024 * k, 0.024, 0.024 * k], { c: [1, 0.82, 0.68], own: 0.4, shade: false }); }
    return k;
  }
  // a ball out of slices whose mouth opens
  eater(st, p, R, yaw, m) { const Y = [1.0, 0.84, 0.05], a = yaw * Math.PI / 180, f = [Math.sin(a), 0, Math.cos(a)], r = [f[2], 0, -f[0]], N = 11; for (let i = 0; i < N; i++) { const h = ((i + 0.5) / N) * 2 - 1, q = Math.sqrt(1 - h * h), open = Math.max(0, m - Math.abs(h) * 0.9), y = p[1] + h * R * 0.95; for (let j = 0; j < 14; j++) { const b = (j + 0.5) / 14 * 6.2832, c = Math.cos(b), s = Math.sin(b); const cut = Math.abs(Math.atan2(h, c)) < m * 0.75 && c > 0; if (cut && Math.abs(h) < 0.62) continue; const w = q * R * 0.5; st.box(place([p[0] + (f[0] * c + r[0] * s) * w, y, p[2] + (f[2] * c + r[2] * s) * w], (b * 180 / Math.PI) + yaw), [q * R * 0.50, R * 2 / N * 1.02, w * 2], { c: Y }); } } for (const s of [-1, 1]) st.box([p[0] + f[0] * R * 0.45 + r[0] * R * 0.62 * s, p[1] + R * 0.62, p[2] + f[2] * R * 0.45 + r[2] * R * 0.62 * s], [R * 0.24, R * 0.24, R * 0.24], { c: [0.05, 0.05, 0.06] }); }
  ghost(st, p, R, c, d, t) { if (R < 0.01) return; const N = 12; for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, w = u < 0.52 ? 1.75 - 0.18 * Math.sin(u * 20 + t * 6) * (1 - u) : 1.72 * Math.sqrt(Math.max(0.02, 1 - ((u - 0.52) / 0.5) ** 2)), y = p[1] + u * R * 2.2; st.box([p[0], y, p[2]], [w * R, R * 2.2 / N * 1.02, w * R * 0.74], { c }); st.box([p[0], y, p[2]], [w * R * 0.74, R * 2.2 / N * 1.02, w * R], { c }); } for (const s of [-1, 1]) { const x = p[0] + s * R * 0.36, y = p[1] + R * 1.32, z = p[2] + R * 0.80; st.box([x, y, z], [R * 0.44, R * 0.5, R * 0.2], { c: [1, 1, 1], own: 0.3 }); st.box([x + d[0] * R * 0.10, y - d[1] * R * 0.12, z + R * 0.09], [R * 0.22, R * 0.24, R * 0.06], { c: [0.08, 0.10, 0.35] }); } }
}
