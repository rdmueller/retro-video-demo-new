// 2001, once more: a street that is too straight, a disc with copies, an airplane that must not hurry.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, place, mix3, back } from '../../kit.js';
import { Shape, at } from '../../gfx/little.js';
import { m4, v3, hash } from '../../../../resolution/js/math.js';
import { T } from '../city.js';

const NX = 10, NZ = 4, K = 0.0074, B = T * K, X0 = -NX / 2 * B + 0.1, Z0 = -NZ / 2 * B + 0.35, Y = -1.28, KP = 0.0118, BP = T * KP;
const STRAIGHT = [[0, 2], [10, 2]], BENT = [[0, 2], [1, 2], [1, 1], [3, 1], [3, 3], [5, 3], [5, 1], [7, 1], [7, 3], [9, 3], [9, 2], [10, 2]], LONG = (P) => P.reduce((a, p, i) => (i ? a + Math.abs(p[0] - P[i - 1][0]) + Math.abs(p[1] - P[i - 1][1]) : 0), 0);
// a place on a street, `s` blocks after its start
const along = (P, s) => { for (let i = 1; i < P.length; i++) { const l = Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]); if (s <= l || i === P.length - 1) { const u = s / l, d = [(P[i][0] - P[i - 1][0]) / l, (P[i][1] - P[i - 1][1]) / l]; return { p: [lerp(P[i - 1][0], P[i][0], u), lerp(P[i - 1][1], P[i][1], u)], yaw: Math.atan2(d[0], d[1]) }; } s -= l; } };
const CAR = 4.6, DISC = 2.55;                                         // blocks per second: the car, and what the disc can deliver
const RINGS = [[0.42, 9], [0.575, 13], [0.73, 17], [0.885, 21]], GOLD = new Map([[3, [0, 7, 14]], [2, [2, 8, 13]], [1, [3, 9]], [0, [1, 6]]]);

function plane() {
  const s = new Shape(), W = [0.96, 0.95, 0.92], R = [0.86, 0.24, 0.16], D = [0.13, 0.15, 0.19], u = () => [[0, 0], [0, 0], [0, 0], [0, 0]]; s.blob([0, 0, 0.1], [0.34, 0.36, 1.05], (q) => (q[1] > 0.05 ? W : R), 14, 12); s.blob([0, 0.10, -1.0], [0.16, 0.18, 0.75], W, 10, 8); s.blob([0, 0.30, 0.25], [0.24, 0.22, 0.42], D, 12, 8); s.box([0, 0.06, 0.25], [2.1, 0.09, 0.62], R, u); for (const q of [-1, 1]) { s.box([q * 0.95, 0.075, 0.25], [0.22, 0.10, 0.63], W, u); s.blob([q * 0.34, -0.46, 0.35], [0.06, 0.15, 0.15], D, 8, 8); s.box([q * 0.30, -0.28, 0.35], [0.05, 0.26, 0.08], W, u); } s.box([0, 0.16, -1.55], [1.0, 0.06, 0.34], R, u); s.box([0, 0.46, -1.58], [0.07, 0.62, 0.38], R, u); s.blob([0, 0, 1.16], [0.11, 0.11, 0.14], D, 8, 6); return s.v;
}
export class Brakes {
  constructor(st, P, game) { this.st = st; this.g = game; this.plane = st.makeMesh(plane()); }
  pic(S) { return this.g.shot(this.g.on(S), S.t); }
  car(M, p, yaw, s, o = {}) { this.st.mesh(this.g.mine, m4.mul(M, at(p[0], p[1], p[2], yaw, s)), o); }
  draw(S, st, ink) {
    const { t, L } = S, C = (n, o = 0) => S.M(`gta3.${n}`) + o, lamp = S.lamp(), lie = C('lie'), drag = C('drag'), race = C('race'), bend = C('bend'), copies = C('copies'), fly = C('plane'), low = C('low'), gap = C('gap'), next = C('next');
    const cam = cams(t, HOME, [{ t: lie, move: 1.7, at: [0.05, -0.62, 0.2], yaw: -20, pitch: 34, dist: 6.2 }, { t: drag, move: 5, yaw: -8, pitch: 38, dist: 5.6, at: [0.05, -0.85, 0.3] }, { t: race - 0.2, move: 1.6, yaw: -14, pitch: 30, dist: 5.2, at: [0.05, -0.95, 0.3] }, { t: bend - 0.2, move: 1.5, yaw: 6, pitch: 44, dist: 5.6 }, { t: copies - 0.6, move: 1.6, at: [0.0, -0.85, 0.35], yaw: 0, pitch: 40, dist: 5.0 }, { t: fly - 0.6, move: 1.7, at: [0.1, -0.55, 0.2], yaw: -30, pitch: 14, dist: 5.6, shift: 0.13 }, { t: low, move: 5, yaw: -14, pitch: 19 }, { t: gap, move: 3, yaw: -24, pitch: 24, dist: 6.2 }, { t: next - 0.5, move: 1.4, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: -1.5, focus: [0.1, -0.8, 0.3], reach: 4.2 }); st.glow = { p: [0, 0, 0.1], s: [3.2, 2.4], c: [0.17, 0.14, 0.11] };
    const m = S.k(lie, 1.0, 0) * (1 - S.k(next, 0.8, -0.4)); if (m < 1) st.card(this.pic(S), [0, 0, -m * 1.8], 3.2, 2.4, { scan: 1 - 0.4 * lamp, a: 1 - m }); if (m <= 0) return;
    this.island(S, st, ink, C, S.k(lie, 1.0, 0.1) * (1 - S.k(copies, 0.7, -0.7)));
    this.disc(S, st, ink, copies, S.k(copies, 0.8, -0.4) * (1 - S.k(fly, 0.6, -0.7)));
    this.flight(S, st, ink, C, S.k(fly, 0.9, -0.4) * (1 - S.k(next, 0.7, -0.6)));
  }
  // ---------- the island: ten by four blocks, one street from end to end ----------
  island(S, st, ink, C, k) {
    if (k <= 0) return; const { t, L } = S, race = C('race', -0.15), bend = C('bend'), drag = C('drag'), copies = C('copies'), M = place([X0, Y - (1 - k) * 0.5, Z0]), D = m4.mul(M, [K, 0, 0, 0, 0, K, 0, 0, 0, 0, K, 0, 0, 0, 0, 1]), go2 = bend + 1.6, bent = t > bend;
    st.box([0.1, Y - 0.10, 0.35], [NX * B + 0.7, 0.05, NZ * B + 0.6], { c: [0.26, 0.52, 0.80], a: k, bev: 0.02 }); st.box([0.1, Y - 0.05, 0.35], [NX * B + 0.14, 0.09, NZ * B + 0.14], { c: [0.78, 0.72, 0.56], a: k, bev: 0.02 });
    // how far the disc has got, how far the car
    const run1 = t - race, run2 = t - go2, car = bent ? along(BENT, clamp(run2 * CAR / LONG(BENT)) * LONG(BENT)) : along(STRAIGHT, clamp(run1 * CAR / 10) * 10), all = bent ? 1 - smooth((t - go2 + 0.7) / 0.5) : 1 - smooth((run1 + 0.5) / 0.4), front = bent ? 2.6 + Math.max(0, run2) * DISC : 3.0 + Math.max(0, run1) * DISC, done = bent && run2 > 0 && front > NX ? 1 : 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = Math.max(all, bent && t < go2 ? smooth((t - bend + 0.1 - i * 0.02) / 0.45) * (1 - smooth((t - go2 + 0.7) / 0.5)) : 0, smooth((front - i) / 0.8), done), up = q * smooth(k * 2 - i / NX * 0.6); if (up <= 0.01) continue; st.mesh(this.g.blocks[this.g.kind(i, j)], m4.mul(D, [1, 0, 0, 0, 0, up, 0, 0, 0, 0, 1, 0, i * T, -(1 - up) * 6, j * T, 1]), { tex: this.g.tex, c: [1, 1, 1, 1] }); }
    // the street in colour
    const P = (g, y = 0.012) => m4.point(M, [g[0] * B, y, g[1] * B]), strip = (Q, u, c, a) => { let s = LONG(Q) * u; for (let i = 1; i < Q.length && s > 0; i++) { const l = Math.abs(Q[i][0] - Q[i - 1][0]) + Math.abs(Q[i][1] - Q[i - 1][1]), e = v3.mix([...Q[i - 1], 0], [...Q[i], 0], clamp(s / l)); st.rod(P(Q[i - 1]), P(e), 0.045, { c, own: 0.5, a }); s -= l; } }, old = S.k(drag, 1.6, 0.3), new_ = S.k(bend, 1.2, 0.1); if (old > 0) strip(STRAIGHT, old, COL.red, k * (1 - 0.8 * new_)); if (new_ > 0) strip(BENT, new_, COL.gold, k); for (const x of [2, 4, 6, 8]) { const h = back(clamp((t - bend - 0.2 - x * 0.08) / 0.5)); if (h > 0) { const q = P([x, 2]); st.box([q[0], q[1] + 0.10 * h, q[2]], [0.17, 0.20 * h, 0.17], { c: [0.94, 0.90, 0.82], a: k, bev: 0.01 }); st.box([q[0], q[1] + 0.205 * h, q[2]], [0.185, 0.02, 0.185], { c: COL.red, a: k }); } }
    if (t > drag) { const c = P(car.p, 0.02); this.car(place(c), [0, 0, 0], car.yaw, 0.036 * k, {}); const lost = !bent && run1 > 0 && car.p[0] > front + 0.2; if (lost) { const q = st.at([c[0], c[1] + 0.16, c[2]]); ink.label('!', q[0], q[1], { size: 120, big: true, align: 'center', color: INK.red }); } }
    const say = (s, a, c = INK.text) => ink.label(s, 84, 560, { size: 50, alpha: a, color: c }); say(L('one straight\nroad', 'eine gerade\nStraße'), S.win(drag + 0.4, race, 0.4, 0.3), INK.red); say(L('too fast for\nthe disc', 'zu schnell für\ndie Disc'), S.win(race, bend, 0.3, 0.2), INK.red); say(L('detours\nand bends', 'Umwege\nund Kurven'), S.win(bend + 0.1, copies - 0.4, 0.4, 0.3));
    // two bars: how fast the car gets on, how fast the disc is
    const b = S.win(race, copies - 0.5, 0.4, 0.3); if (b > 0) { const v = bent ? lerp(CAR, CAR * 10 / LONG(BENT) * 0.96, S.k(bend, 0.9, 0.3)) : CAR; [[L('car', 'Auto'), v, v > DISC ? INK.red : INK.green], [L('disc', 'Disc'), DISC, INK.blue]].forEach(([n, w, c], i) => { ink.label(n, 84, 720 + i * 62, { size: 36, alpha: b }); ink.rect(84 + 90 * ink.z, 692 + i * 62, w * 56, 34, { fill: c, alpha: b }); }); }
  }
  // ---------- the disc: what is needed all the time lies on it more than once ----------
  disc(S, st, ink, copies, k) {
    if (k <= 0) return; const { t, L } = S, two = copies + 1.9, R = 1.18, c = [0.1, -1.12 - (1 - k) * 0.4, 0.35], spin = -t * 118; st.box([c[0], c[1] - 0.13, c[2]], [2.75, 0.14, 2.75], { c: [0.15, 0.16, 0.20], a: k, bev: 0.05 }); st.mesh(this.g.disc, m4.mul(place(c, spin), [R * k, 0, 0, 0, 0, 1, 0, 0, 0, 0, R * k, 0, 0, 0, 0, 1]), { own: 0.2 });
    RINGS.forEach(([r, n], a) => { for (let i = 0; i < n; i++) { const first = a === 3 && i === 0, gold = first || GOLD.get(a).includes(i), g = first ? 1 : gold ? back(clamp((t - two - 0.10 * (a * 3 + i % 5)) / 0.45)) : 0, w = i / n * 360 + spin, e = w * Math.PI / 180, q = [c[0] + Math.sin(e) * r * R * k, c[1] + 0.02 + 0.03 * g, c[2] + Math.cos(e) * r * R * k]; st.box(place(q, w), [2 * Math.PI * r / n * R * 0.86 * k, 0.03 + 0.05 * g, 0.135 * R * k], { c: mix3(mix3([0.40, 0.47, 0.60], [0.62, 0.67, 0.76], hash(i, a, 5)), COL.gold, clamp(g)), own: 0.12 + 0.4 * clamp(g), bev: 0.008 }); } });
    // the laser jumps to and fro between what it reads and the street it needs again and again
    const far = t < two + 1.1, step = far ? 0.62 : 0.42, u = (t - copies) / step, i = Math.floor(u), f = easeInOut(clamp((u - i) / (far ? 0.6 : 0.5))), stop = (n) => (far ? (n % 2 ? 0.885 : 0.42 + 0.155 * (Math.floor(n / 2) % 2)) : 0.62 + 0.0775 * (n % 2)), r = lerp(stop(i), stop(i + 1), f), x = c[0] + r * R; st.box([c[0] + 1.02, c[1] + 0.34, c[2] + 0.0], [1.75, 0.035, 0.05], { c: [0.62, 0.64, 0.70], a: k, bev: 0.01 }); st.box([x, c[1] + 0.29, c[2]], [0.17, 0.12, 0.17], { c: COL.red, a: k, bev: 0.02 }); st.rod([x, c[1] + 0.23, c[2]], [x, c[1] + 0.05, c[2]], 0.02, { c: COL.red, own: 1, a: k });
    const w = S.win(copies, two + 1.1, 0.3, 0.2); if (w > 0) { const p = st.at([c[0] + 0.42 * R, c[1] + 0.52, c[2]]), q = st.at([c[0] + 0.885 * R, c[1] + 0.52, c[2]]); ink.arrow?.(p[0], p[1], q[0], q[1], { color: INK.red, alpha: w }); }
    const say = (s, a, z = INK.text) => ink.label(s, 84, 560, { size: 50, alpha: a, color: z }); say(L('needed all\nthe time: here\nonly once', 'ständig ge-\nbraucht, aber\nnur einmal da'), S.win(copies, two, 0.4, 0.2)); say(L('copies: the\nway is short', 'Kopien: der\nWeg ist kurz'), S.win(two, S.M('gta3.plane') - 0.5, 0.4, 0.3), INK.blue);
  }
  // ---------- the airplane: the city comes up under it, as long as it is slow ----------
  flight(S, st, ink, C, k) {
    if (k <= 0) return; const { t, L } = S, gap = C('gap'), low = C('low'), t0 = C('plane', -0.6), V = 0.40, swell = (x) => (x <= 0 ? 0 : x < 1.4 ? x * x / 2.8 : x - 0.7), dist = V * (t - t0) + 0.95 * swell(t - gap - 0.1), front = Math.max(-1.15, 1.75 - 0.80 * swell(t - gap - 0.1)), y = -1.32, W = 2.35;
    st.box([0.1, y - 0.06, 0.2], [2 * W, 0.06, BP * 4 + 0.16], { c: [0.17, 0.18, 0.22], a: k, bev: 0.03 }); const i0 = Math.floor((dist - W) / BP), D = [KP, 0, 0, 0, 0, KP, 0, 0, 0, 0, KP, 0, 0, 0, 0, 1];
    for (let i = i0; i < i0 + 12; i++) for (let j = 0; j < 4; j++) { const x = i * BP - dist, mid = x + BP / 2, q = smooth((front - mid) / 0.45 + hash(i, j, 3) * 0.3) * smooth((mid + W - 0.25) / 0.4) * k; if (x < -W + 0.02 || x + BP > W || q <= 0.01) continue; st.mesh(this.g.blocks[this.g.kind(i, j + 9)], m4.mul(place([x + 0.1, y - 0.028 + (1 - q) * 0.0, 0.2 + (j - 2) * BP]), [KP, 0, 0, 0, 0, KP * q, 0, 0, 0, 0, KP, 0, 0, 0, 0, 1]), { tex: this.g.tex }); }
    // where nothing is: the lines of the table
    for (let i = i0; i < i0 + 12; i++) { const x = i * BP - dist; if (Math.abs(x) < W - 0.03) st.box([x + 0.1, y - 0.028, 0.2], [0.008, 0.006, BP * 4], { c: [0.42, 0.46, 0.56], own: 0.4, a: k }); } for (let j = 0; j <= 4; j++) st.box([0.1, y - 0.028, 0.2 + (j - 2) * BP], [2 * W - 0.04, 0.006, 0.008], { c: [0.42, 0.46, 0.56], own: 0.4, a: k });
    const quick = smooth((t - gap - 0.1) / 1.4), py = -0.32 + 0.05 * Math.sin(t * 1.7) + (1 - k) * 0.8, roll = 5 * Math.sin(t * 1.1), P = place([0.1 + 0.18 * quick, py, 0.2], 90, 4 * quick, roll), s = 0.30 * k, Q = m4.mul(P, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]); st.mesh(this.plane, Q, {}); const hub = m4.point(Q, [0, 0, 1.28]), a = t * 31; for (const e of [0, Math.PI / 2]) { const d = [Math.cos(a + e) * 0.55, Math.sin(a + e) * 0.55]; st.rod(m4.point(Q, [-d[0], -d[1], 1.28]), m4.point(Q, [d[0], d[1], 1.28]), 0.014, { c: [0.35, 0.30, 0.26], own: 0.1, a: 0.6 * k }); } void hub;
    for (let i = 0; i < 12; i++) { const u = (t * (0.8 + quick * 1.6) + hash(i, 2)) % 1, z = 0.2 + (hash(i, 7) - 0.5) * 1.6, h = -0.62 + hash(i, 9) * 0.85, x = lerp(2.2, -2.2, u); st.rod([x, h, z], [x - 0.35 - 0.3 * quick, h, z], 0.006, { c: [0.55, 0.62, 0.74], own: 0.6, a: k * Math.sin(Math.PI * u) * (0.35 + 0.5 * quick) }); }
    const say = (s, a, z = INK.text) => ink.label(s, 84, 560, { size: 50, alpha: a, color: z }); say(L('slow: the city\nkeeps up', 'langsam: die Stadt\nkommt nach'), S.win(low, gap, 0.4, 0.3), INK.blue); say(L('faster: nothing\nbelow you', 'schneller: unter\ndir ist nichts'), S.win(gap + 0.4, C('next') - 0.6, 0.4, 0.3), INK.red);
  }
}
