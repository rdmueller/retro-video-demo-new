// 1978. One invader is moved per picture, so a step of the whole army takes as many pictures as there are invaders.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, back, Sim, place, mix3 } from '../kit.js';
import { Screen, sprite, ARCADE } from '../../../nextpoint/js/pixels.js';
import { rng } from '../../../resolution/js/math.js';

const K = { X: 1 };
// three kinds, two postures each: a lantern fish, a crab with a crown, a jellyfish
const KIND = [
  [sprite(`....XX....\n..XXXXXX..\n.XX.XX.XX.\n.XXXXXXXX.\n..XXXXXX..\n.X.X..X.X.\nX..X..X..X\n..X....X..`, K), sprite(`....XX....\n..XXXXXX..\n.XX.XX.XX.\n.XXXXXXXX.\n..XXXXXX..\n..XX..XX..\n.X..XX..X.\n.X......X.`, K)],
  [sprite(`X..X..X..X.\n.XXXXXXXXX.\n.XX.XXX.XX.\nXXXXXXXXXXX\nX.XXXXXXX.X\nX.X.....X.X\n...X...X...\n..XX...XX..`, K), sprite(`.X..X..X..X\n.XXXXXXXXX.\n.XX.XXX.XX.\n.XXXXXXXXX.\nXXXXXXXXXXX\nX.X.....X.X\nX..X...X..X\n....X.X....`, K)],
  [sprite(`...XXXXXX...\n.XXXXXXXXXX.\nXX..XXXX..XX\nXX..XXXX..XX\nXXXXXXXXXXXX\n..X.XX.XX.X.\n.X..X..X..X.\n.X..X..X..X.`, K), sprite(`...XXXXXX...\n.XXXXXXXXXX.\nXX..XXXX..XX\nXX..XXXX..XX\nXXXXXXXXXXXX\n.X.XX.XX.X..\n.X..X..X..X.\nX..X..X..X..`, K)],
];
const GUN = sprite(`......X......\n.....XXX.....\n.....XXX.....\n.XXXXXXXXXXX.\nXXXXXXXXXXXXX\nXXXXXXXXXXXXX\nXXX.......XXX`, K), BANG = sprite(`.X...X...X.\n..X..X..X..\n...........\nXX.......XX\n...........\n..X..X..X..\n.X...X...X.`, K);
// what would have been easier to move: people
const FOLK = [sprite(`....XX....\n....XX....\n..XXXXXX..\n.X..XX..X.\n....XX....\n...X..X...\n..X....X..\n.XX....XX.`, K), sprite(`....XX....\n....XX....\n...XXXX...\n..X.XX.X..\n....XX....\n....XX....\n....X.X...\n....XX.X..`, K)];
const SHIP = sprite(`.....XXXXXX.....\n...XXXXXXXXXX...\n..XX.XX..XX.XX..\n.XXXXXXXXXXXXXX.\n...XX......XX...`, K);
const kind = (i) => (i >= 44 ? 0 : i >= 22 ? 1 : 2), PW = 224, PH = 256;

const start = (low = 0) => ({ x: Array.from({ length: 55 }, (_, i) => 26 + (i % 11) * 16), y: Array.from({ length: 55 }, (_, i) => 136 + low - Math.floor(i / 11) * 16), f: new Array(55).fill(0), live: new Array(55).fill(1), n: 55, i: -1, dir: 1, drop: 0, gun: 100, shot: null, bang: null, score: 0, bomb: null, round: 0 });
// one picture: the next invader takes its step; and after the last one the round begins again
function step(s, n) {
  let j = s.i, k = 0; do { j++; if (j >= 55) { j = 0; s.round++; let L = 999, R = -99; for (let q = 0; q < 55; q++) if (s.live[q]) { L = Math.min(L, s.x[q]); R = Math.max(R, s.x[q]); } s.drop = 0; if ((s.dir > 0 && R > 200) || (s.dir < 0 && L < 10)) { s.dir = -s.dir; s.drop = 8; } } } while (!s.live[j] && ++k < 60); s.i = j;
  if (s.live[j]) { s.x[j] += 2 * s.dir; s.y[j] += s.drop; s.f[j] ^= 1; }
  if (s.peace) return;
  // the player: walks under the lowest one of a column and shoots
  let t = -1, best = 1e9; for (let q = 0; q < 55; q++) if (s.live[q]) { const d = Math.abs(s.x[q] + 6 - s.gun - 6) - s.y[q] * 0.8 + (q * 37 % 11) * 4; if (d < best) { best = d; t = q; } }
  if (t >= 0) { const lead = s.dir * 2 / s.n * 60 * (232 - s.y[t]) / 300, g = clamp(s.x[t] + lead, 8, 204); s.gun += clamp(g - s.gun, -1.6, 1.6); if (!s.shot && Math.abs(g - s.gun) < 5) s.shot = [s.gun + 6, 232]; }
  if (s.shot) { s.shot[1] -= 5; for (let q = 0; q < 55; q++) if (s.live[q] && s.shot[0] >= s.x[q] - 1 && s.shot[0] <= s.x[q] + 13 && s.shot[1] >= s.y[q] - 2 && s.shot[1] <= s.y[q] + 9) { if (s.n > 3) { s.live[q] = 0; s.n--; s.score += [30, 20, 10][kind(q)]; s.bang = [s.x[q], s.y[q], n]; } s.shot = null; break; } if (s.shot && s.shot[1] < 28) s.shot = null; }
  if (!s.bomb && n % 70 === 20 && t >= 0) s.bomb = [s.x[t] + 6, s.y[t] + 8]; else if (s.bomb) { s.bomb[1] += 1.6; if (s.bomb[1] > 240) s.bomb = null; }
}

const GAP = 0.40, CUBE = 0.027, TYPE = [COL.gold, COL.blue, COL.pink];
export class Invaders {
  constructor(st) {
    this.st = st; this.w = 2.1; this.sc = new Screen(PW, PH, ['#000000', '#f2f6ff']); this.sim = new Sim(() => start(), step); this.drill = new Sim(() => ({ ...start(), peace: 1 }), step); this.wave = new Sim(() => start(48), step); let n = 0; while (this.sim.at(n).n > 7) n++; this.few = n;
    // where the red and the green film are glued to the glass
    this.px = new Uint8Array(PW * PH * 4); this.voxel = KIND.map((p) => p.map((s) => { const l = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.d[x + y * s.w]) { let e = x; while (e + 1 < s.w && s.d[e + 1 + y * s.w]) e++; l.push([(x + e + 1) / 2 - s.w / 2, s.h - y - 0.5, e - x + 1]); x = e; } return l; }));
  }
  // o.folk: people instead of invaders; o.rows: how many rows there are already; o.film: the foil on the glass, 0 to 1; o.clear: black becomes see-through
  paint(s, n, bare, o = {}) {
    const { folk = 0, rows = 5, film = 1, clear = false, name = 'invaders' } = o, c = this.sc; c.clear(0); if (o.ship != null) c.sprite(SHIP, o.ship, 34); if (bare) return this.st.image('invaders', PW, PH, c.show()); c.text('SCORE', 14, 6, 1); c.text(String(s.score).padStart(4, '0'), 14, 17, 1); c.text('HI', 160, 6, 1); c.text('2340', 160, 17, 1);
    for (let i = 0; i < 55; i++) if (s.live[i] && Math.floor(i / 11) < rows) { if (folk) c.sprite(FOLK[s.f[i]], s.x[i] + 1, s.y[i]); else c.sprite(KIND[kind(i)][s.f[i]], s.x[i] + [1, 0.5, 0][kind(i)], s.y[i]); } if (s.bang && n - s.bang[2] < 14) c.sprite(BANG, s.bang[0], s.bang[1]);
    c.sprite(GUN, s.gun, 232); if (s.shot) c.rect(s.shot[0], s.shot[1], 1, 5, 1); if (s.bomb) for (let q = 0; q < 6; q++) c.put(s.bomb[0] + ((q >> 1) & 1), s.bomb[1] + q, 1);
    for (let b = 0; b < 4; b++) for (let y = 0; y < 14; y++) for (let x = 0; x < 22; x++) if (x + y > 3 && 21 - x + y > 3 && !(y > 9 && x > 5 && x < 16)) c.put(28 + b * 48 + x, 200 + y, 1); c.rect(0, 246, PW, 1, 1);
    const q = c.show(), p = clear ? (this.pc ||= new Uint8Array(PW * PH * 4)) : this.px, G = [0.25, 1, 0.45].map((v) => lerp(1, v, film)), R = [1, 0.55, 0.16].map((v) => lerp(1, v, film)); for (let y = 0, i = 0; y < PH; y++) { const f = y > 192 && y < 246 ? G : y > 28 && y < 50 ? R : [1, 1, 1]; for (let x = 0; x < PW; x++, i += 4) { p[i] = q[i] * f[0]; p[i + 1] = q[i + 1] * f[1]; p[i + 2] = q[i + 2] * f[2]; p[i + 3] = clear && q[i] < 60 ? 0 : 255; } } return this.st.image(name, PW, PH, p);
  }
  // the game at a moment of the film: they march, people take their place, the army lines up, it is shot in
  // fast motion until only seven are left; at the end of the first half the next army is there
  now(S) {
    const { t } = S, M = S.M, up = M('inv1.play') - 0.15, a = up + 1.0, b = M('inv1.fast') + 0.1, z = M('inv3') - 1.9 - 0.9; if (t >= z) { const n = Math.floor(20 + (t - z) * 60), u = (t - M('inv3') - 0.6) / 6; return { s: this.wave.at(n), n, ship: u > 0 && u < 1 ? -18 + u * 260 : null }; }
    if (t < up) { const n = Math.max(0, Math.floor((t - M('ch.inv')) * 60)); return { s: this.drill.at(n), n, folk: t > M('inv1.alien') - 0.1 && t < up ? 1 : 0, calm: 1 }; } if (t < a) return { s: this.sim.at(0), n: 0, rows: Math.floor((t - up) / 0.13) };
    let n; if (t >= b) n = this.few + (t - b) * 60; else { const u = (t - a) / (b - a), g = 60 * (b - a); n = g * u + (this.few - g) * smooth(u); } n = Math.floor(n); return { s: this.sim.at(n), n };
  }
  pic(t, S) { if (S && t > S.M('ch.pac')) { const n = 300 + ((t * 60) | 0) % 900; return this.paint(this.sim.at(n), n); } if (!S) return this.paint(this.sim.at(200), 200); const g = this.now(S); return this.paint(g.s, g.n, false, g); }

  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, lamp = S.k('inv1.slow', 0.9, -0.3) * S.out, up = S.k('inv1.slow', 1.2, 0.1) * S.out, table = -1.25;
    const cam = cams(t, HOME, [{ t: T('inv1.slow', -0.2), move: 1.9, at: [0, -0.72, 0.3], yaw: -24, pitch: 30, dist: 7.6 }, { t: T('inv2.one', -0.2), move: 1.6, at: [-1.0, -0.95, 0.9], yaw: -30, pitch: 22, dist: 4.4 }, { t: T('inv2.walk', 0.6), move: 2.6, at: [0, -0.8, 0.3], yaw: 14, pitch: 32, dist: 7.0 }, { t: T('inv2.ten'), move: 2.4, yaw: -10 }, { t: T('inv2.last'), move: 2.4, yaw: 8, pitch: 20, dist: 6.4, at: [0, -0.9, 0.5] }, { t: T('inv2.kept', -0.3), move: 2.2, yaw: -8, pitch: 34, dist: 7.6, at: [0, -0.8, 0.3] }, { t: S.t1 - 0.95, move: 0.9, ...HOME }]);
    st.begin(S.cam(cam), { lamp, floor: -1.55, focus: [0, -1, 0.4], reach: 3.6 }); const hold = T('inv1.slow'), g = this.now(t > hold && t < S.t1 - 0.9 ? { ...S, t: hold } : S), f = up, tex = this.paint(g.s, g.n, f > 0.5, g);
    // the picture lies down and becomes the table
    const M = place([0, lerp(0, table, f), lerp(0, 0.35, f)], 0, -90 * f); st.card(tex, M, lerp(this.w, 5.3, f), lerp(2.4, 2.9, f), { scan: 1, a: 1 - 0.0 * f, c: mix3([1, 1, 1], [0.3, 0.32, 0.38], f), mirror: 0.16 });
    if (f > 0.01) st.box([0, table - 0.10, 0.35], [5.5 * f, 0.14, 3.1 * f], { c: [0.17, 0.18, 0.22], bev: 0.03 }); st.glow = { p: [0, 0, 0.1], s: [this.w, 2.4], c: [0.10, 0.12, 0.12] };
    const run = S.on('inv1.play', 1.2) && !S.on('inv1.fast', 0.1); if (run) { const p = st.at([this.w / 2 + 0.12, -1.08, 0]); ink.label('▶▶', p[0], p[1], { size: 54, color: '#ffb52e', alpha: 0.6 + 0.4 * Math.sin(t * 9) }); }
    if (up < 0.02) return;

    // ---------- the army on the table: N stand, one of them moves per tick ----------
    const one = T('inv2.one'), walk = T('inv2.walk'), full = T('inv2.full'), ten = T('inv2.ten'), last = T('inv2.last'), kept = T('inv2.kept'); let N = 55, k0 = one, ticks = 0, solo = 0;
    if (t < full) { const u = Math.max(0, t - one - 0.4), w = Math.max(0, t - walk - 0.5); ticks = u * 1.05 + w * w * 1.9; } else if (t < ten) ticks = (t - full) * 60; else if (t < last) { N = 10; ticks = (t - ten) * 60; } else if (t < kept) { N = 1; ticks = (t - last) * 60; } else { const u = clamp((t - kept) / Math.max(1.6, S.t1 - 0.9 - kept)); N = Math.max(1, Math.round(55 * Math.pow(1 - u, 1.7))); ticks = -1; }
    const idx = ticks < 0 ? -1 : Math.floor(ticks) % N, round = ticks < 0 ? 0 : Math.floor(Math.floor(ticks) / N), fr = ticks - Math.floor(ticks), tri = (s, a) => { const p = 4 * a, m = ((s + a) % p + p) % p; return (m < 2 * a ? m : p - m) - a; };
    // who is left of ten and of one: the middle of the front row
    const alive = (i) => (N >= 55 ? true : ticks < 0 ? (i * 23) % 55 < N : N === 10 ? i < 10 : i === 5), rank = (i) => (N === 10 ? i : N === 1 ? 0 : i), stepX = N === 1 ? 0.042 : 0.075, amp = N === 1 ? 46 : 5;
    let hand = null; for (let i = 0; i < 55; i++) {
      const col = i % 11, row = Math.floor(i / 11), al = alive(i), since = t < ten ? 1 : t < last ? S.k(ten, 0.35, (i % 7) * 0.03) : t < kept ? S.k(last, 0.35) : S.k(kept, 0.3); let sc = al ? 1 : t >= kept ? 0 : t < last ? 1 - since : i < 10 ? 1 - since : 0; if (t >= kept && al) sc = i === 5 ? 1 : since; if (sc <= 0.02) continue;
      const r = rank(i); let s = 0, lift = 0, hot = 0; if (ticks >= 0 && al) { const done = r < idx ? 1 : r === idx ? smooth(clamp(fr * (t < full ? 1.7 : 1) - (t < full ? 0.25 : 0))) : 0; s = lerp(tri(round, amp), tri(round + 1, amp), done); hot = r === idx ? 1 : 0; lift = hot && t < full - 0.6 ? 0.05 * Math.sin(Math.PI * done) : 0; } else if (ticks < 0) s = tri(((t - kept) * 60) / N * 0.4, 5);
      const x = (col - 5) * GAP + s * stepX, z = 0.35 + 0.98 - row * 0.44, y = table + 0.02 + lift, frame = Math.abs(Math.round(s)) & 1, V = this.voxel[kind(i)][frame], g = up * sc, C = hot && t < full ? mix3(TYPE[kind(i)], [1, 1, 1], 0.0) : TYPE[kind(i)];
      for (const [vx, vy, len] of V) st.box([x + vx * CUBE * g, y + vy * CUBE * g, z], [len * CUBE * g, CUBE * g, CUBE * 2.4 * g], { c: C, own: hot && t >= full ? 0.35 : 0, bev: 0 }); if (hot) hand = [x, y + 8.5 * CUBE, z];
    }
    // the hand of the program: it is always at exactly one of them
    const hk = S.k(one, 0.5, -0.1) * (1 - S.k(kept, 0.3)) * up; if (hand && hk > 0.01) { const y = hand[1] + 0.10 + (1 - hk) * 0.8; for (let q = 0; q < 5; q++) st.box(place([hand[0], y + 0.028 + q * 0.03, hand[2]], 45), [0.02 + q * 0.032, 0.03, 0.02 + q * 0.032], { c: COL.red, own: 0.5 }); st.rod([hand[0], y + 0.16, hand[2]], [hand[0], y + 0.62, hand[2]], 0.05, { c: COL.red, own: 0.4 }); }

    // ---------- how long one step takes ----------
    const bk = S.k(one, 0.5) * S.out; if (bk > 0) {
      const X0 = 780, X1 = 1810, y = 150, w = (X1 - X0) / 55, cnt = ticks < 0 ? N : N, fill = ticks < 0 ? 0 : Math.floor(ticks) % N; for (let i = 0; i < cnt; i++) ink.rect(X0 + i * w + 1.5, y, w - 3, 46, { fill: ticks < 0 ? INK.blue : i === fill ? INK.red : i < fill ? INK.blue : 'rgba(20,24,34,0.14)', r: 3, alpha: bk });
      const sec = cnt / 60, str = sec.toFixed(2), num = S.lang === 'de' ? str.replace('.', ',') : str; ink.label(cnt === 1 ? L('one step: 1 picture', 'ein Schritt: 1 Bild') : L(`one step: ${cnt} pictures`, `ein Schritt: ${cnt} Bilder`), X0, y - 26, { size: 46, alpha: bk }); ink.label(`${num} s`, X1, y - 26, { size: 46, align: 'right', color: INK.blue, alpha: bk * S.k(full, 0.4) });
    }
  }
}
