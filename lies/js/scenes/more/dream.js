// 1984, once more: the screen is off and it falls on, in seventeen heads out of twenty-seven; then a disk goes round the world.
import { INK, COL, cams, HOME, clamp, lerp, smooth, easeInOut, back, print, place, mix3 } from '../../kit.js';
import { hash } from '../../../../resolution/js/math.js';
import { SHAPE, KEYS, HUE } from '../tetris.js';

const FLOOR = -1.45, GREY = [0.74, 0.76, 0.80];
// 27 people in three rows; behind and around them everybody else, for later
const LAB = Array.from({ length: 27 }, (_, i) => ({ x: (i % 9 - 4) * 0.40 + ((i / 9 | 0) % 2 ? 0.0 : 0.0), z: 0.78 - (i / 9 | 0) * 0.62 })), LOST = [2, 4, 6], CALM = [0, 8, 9, 12, 14, 17, 20, 22, 24, 26], DREAM = LAB.map((_, i) => !CALM.includes(i));
const CROWD = LAB.slice(); for (let j = -10; j <= 9; j++) for (let i = -12; i <= 12; i++) { const x = i * 0.42 + (j & 1) * 0.21 + (hash(i, j) - 0.5) * 0.14, z = 0.16 + j * 0.44 + (hash(j, i + 40) - 0.5) * 0.14, r = Math.hypot(x, (z - 0.16) * 1.1); if (r < 4.6 && !(Math.abs(x) < 1.86 && z > -0.72 && z < 1.05) && z < 2.0) CROWD.push({ x, z }); }
const HERE = 4, H0 = CROWD[HERE], FARS = CROWD.map((p) => Math.hypot(p.x - H0.x, (p.z - H0.z) * 1.05)), FROM = CROWD.map((p, i) => { let b = -1, m = 1e9; CROWD.forEach((q, j) => { if (FARS[j] < FARS[i] - 0.2) { const d = Math.hypot(p.x - q.x, p.z - q.z) + 0.25 * hash(i, j); if (d < m) { m = d; b = j; } } }); return b < 0 ? HERE : b; });

export class Dream {
  constructor(st, P, game) { this.st = st; this.g = game; }
  piece(p, id, size, o = {}, tilt = 0) { const c = SHAPE[id], w = Math.max(...c.map((q) => q[0])), a = tilt * Math.PI / 180; for (const [i, j] of c) { const x = (i - w / 2) * size, y = (0.5 - j) * size; this.st.box(place([p[0] + x * Math.cos(a) - y * Math.sin(a), p[1] + x * Math.sin(a) + y * Math.cos(a), p[2]], 0, 0, tilt), [size * 0.97, size * 0.97, size * 0.6], { c: HUE[id], own: 0.7, bev: size * 0.06, ...o }); } }
  // a little figure: body, head
  person(p, c, k, o = {}) { const { st } = this, y = FLOOR + (p.up || 0); st.box([p.x, y + 0.14 * k, p.z], [0.17 * k, 0.28 * k, 0.12 * k], { c, bev: 0.025, ...o }); st.box([p.x, y + 0.36 * k, p.z], [0.125 * k, 0.125 * k, 0.125 * k], { c: o.skin || mix3(c, [1, 0.93, 0.85], 0.55), bev: 0.04, ...o }); }
  floppy(M, s, o) { const tex = print(this.st, 'floppy', 256, 256, (c) => { c.fillStyle = '#1d222d'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#e9e4d4'; c.fillRect(34, 20, 188, 74); c.fillStyle = '#d2452e'; c.fillRect(34, 20, 188, 16); c.fillStyle = '#23283a'; c.font = '600 34px "Plex Mono"'; c.fillText('TETRIS', 66, 74); c.fillStyle = '#0c0f16'; c.beginPath(); c.arc(128, 150, 26, 0, 7); c.fill(); c.fillStyle = '#4a3a2c'; c.beginPath(); c.arc(128, 150, 17, 0, 7); c.fill(); c.fillStyle = '#4a3a2c'; c.beginPath(); c.roundRect(112, 188, 32, 58, 15); c.fill(); }); this.st.box(M, [s, s, s * 0.045], { tex, face: 1, c: [1, 1, 1], back: [0.12, 0.14, 0.18], ...o }); }
  draw(S, st, ink) {
    const { t, L } = S, T = (n, o = 0) => S.M(n) + o, lamp = S.lamp(), lie = T('tet3.lie'), lab = T('tet3.lab'), sev = T('tet3.seventeen'), am = T('tet3.amnesia'), still = T('tet3.still'), disk = T('tet3.disk'), hand = T('tet3.hand'), world = T('tet3.world'), next = T('tet3.next');
    const cam = cams(t, HOME, [{ t: lab - 0.7, move: 2.2, at: [0, -0.72, 0.1], yaw: -10, pitch: 17, dist: 5.6 }, { t: sev, move: 4, yaw: 7, pitch: 14 }, { t: am - 0.2, move: 1.8, at: [0, -0.76, 0.5], yaw: 3, pitch: 10, dist: 4.7, shift: 0.13 }, { t: still, move: 3, yaw: -4, dist: 4.5 }, { t: disk - 0.3, move: 1.6, at: [0, -0.62, 0.3], yaw: -9, pitch: 15, dist: 4.6, shift: 0.09 }, { t: hand + 0.3, move: 3.6, at: [0.1, -1.0, -0.1], yaw: 3, pitch: 30, dist: 7.4 }, { t: world - 0.3, move: 3.0, at: [0.1, -1.1, -0.2], yaw: 10, pitch: 33, dist: 9.8 }, { t: next - 0.5, move: 1.5, ...HOME }]);
    const gone = 1 - S.k(next, 0.8, -0.4); st.begin(S.cam(cam), { lamp, floor: FLOOR, focus: [0, -1.1, 0.2], reach: lerp(3.4, 5.6, S.k(hand, 3)) });

    // ---------- the game, then only its glass ----------
    const off = S.lin('tet3.lie', 0.45, 0.25), on = S.k(next, 0.5, 0.2), hy = off < 1 ? Math.max(0.012, 1 - easeInOut(off / 0.6)) : 0, wx = off > 0.6 ? 1 - easeInOut((off - 0.6) / 0.4) : 1, away = S.k(lab, 1.4, -0.7) * gone, p = [0, lerp(0, 0.1, away), lerp(0, -2.4, away)], glass = off > 0 && on < 1 ? 1 : 0; if (glass) st.box([p[0], p[1], p[2] - 0.05], [3.2, 2.4, 0.03], { c: [0.045, 0.048, 0.056], own: 0.1 * (1 - lamp), a: 1 }); if (away > 0) { st.box([p[0], p[1], p[2] - 0.16], [3.44, 2.64, 0.18], { c: [0.74, 0.72, 0.66], bev: 0.05, a: away * lamp }); st.box([p[0], (p[1] - 1.32 + FLOOR) / 2, p[2] - 0.2], [0.7, Math.max(0.02, p[1] - 1.32 - FLOOR), 0.3], { c: [0.66, 0.64, 0.58], a: away * lamp }); }
    if (off < 1) { const q = off > 0 ? 1.0 + 1.2 * off : 1; st.card(this.g.colour(t - S.ch.t), p, 3.2 * wx, 2.4 * hy, { scan: 0.4, c: [q, q, q] }); st.glow = { p: [0, 0, 0.1], s: [3.2, 2.4], c: [0.09, 0.10, 0.16].map((v) => v * (1 - off)) }; } else if (on > 0) { st.card(this.g.colour(t - S.ch.t), [0, 0, 0.01], 3.2, 2.4 * easeInOut(on), { scan: 0.4 }); st.glow = { p: [0, 0, 0.1], s: [3.2, 2.4], c: [0.09, 0.10, 0.16].map((v) => v * on) }; }
    // it falls on in the dark
    const fall = S.k(lie, 0.8, 0.3) * (1 - S.k(lab, 0.9, 0.3)); if (fall > 0) for (let i = 0; i < 17; i++) { const sp = 0.42 + 0.25 * hash(i, 3), u = ((t - lie + 6) * sp / 3.6 + (i * 0.618) % 1) % 1, z = 0.3 + hash(i, 5) * 1.0, y = 1.75 - Math.floor(u * 22) / 22 * 3.5, turn = Math.floor(hash(i, 6) * 4) * 90, a = fall * Math.min(1, u * 6, (1 - u) * 6); this.piece([-1.6 + (i * 5 % 17) / 16 * 3.3, y, z], KEYS[i % 7], 0.15, { a }, turn); }

    // ---------- twenty-seven people ----------
    const come = (i) => back(S.lin(lab, 0.5, 0.35 + (i % 9) * 0.05 + (i / 9 | 0) * 0.12)) * gone, lost = S.k(am, 0.7) * (1 - S.k(disk, 0.6, -0.3)), infect = (i) => (i === HERE ? hand - 0.2 : FARS[i] < 0.95 ? hand + 0.2 + FARS[i] * 1.6 : FARS[i] < 2.1 ? hand + 1.7 + (FARS[i] - 0.95) * 1.15 : world + (FARS[i] - 2.1) * 0.85); if (t > lab - 0.2 && gone > 0) {
      CROWD.forEach((q, i) => {
        const base = i < 27 ? come(i) : S.k(hand, 0.5, 0.2 + FARS[i] * 0.38) * gone; if (base <= 0.01) return; const isLost = LOST.includes(i), dim = lost && !isLost ? lost : 0, ti = infect(i), got = S.k(ti, 0.25), jump = Math.max(0, Math.sin(clamp((t - ti) / 0.4) * Math.PI)) * 0.12, C = got ? HUE[KEYS[(i * 5) % 7]] : i < 27 ? (isLost ? mix3([0.30, 0.42, 0.62], COL.red, lost) : mix3([0.30, 0.42, 0.62], GREY, dim)) : GREY; this.person({ x: q.x, z: q.z, up: jump }, C, base, {}); 
        // what they see when they close their eyes
        if (i < 27 && DREAM[i] && t < disk) { const a = S.k(sev, 0.5, 0.1 + ((i * 7) % 17) * 0.09) * (1 - S.k(disk, 0.4, -0.5)) * (isLost ? 1 : 1 - 0.75 * dim); if (a > 0) for (let e = 0; e < 2; e++) { const u = ((t * 0.42 + hash(i, 9) + e * 0.5) % 1), y = FLOOR + 1.02 - Math.floor(u * 7) / 7 * 0.44; this.piece([q.x, y, q.z], KEYS[(i + e * 3 + Math.floor(t * 0.42 + hash(i, 9) + e * 0.5) * 2) % 7], 0.052, { a: a * Math.min(1, u * 5, (1 - u) * 4), shade: false }); } }
        if (isLost && lost > 0) { const h = st.at([q.x, FLOOR + 0.36, q.z + 0.07]); ink.label('?', h[0], h[1] + 2, { size: 56, big: true, align: 'center', base: 'middle', color: INK.white, alpha: S.win('tet3.forgot', T('tet3.disk', -0.3), 0.4, 0.4) }); }
      });
      const n = Math.min(17, Math.floor(1 + (t - sev - 0.1) / 0.09)), say = (str, sub, a, c) => { ink.label(str, 84, 600, { size: 110, big: true, alpha: a, color: c || INK.text }); ink.label(sub, 84, 672, { size: 46, alpha: a, color: INK.text }); };
      say('27', L('people\nplay Tetris', 'Leute spielen\nTetris'), S.win(lab + 0.6, sev, 0.4, 0.2)); say(String(n), L('see pieces\nas they\nfall asleep', 'sehen beim\nEinschlafen\nSteine'), S.win(sev, am, 0.2, 0.2), INK.blue); say('3', L('forgot\nthat they\nplayed', 'wissen nicht,\ndass sie\ngespielt haben'), S.win(am, disk - 0.2, 0.4, 0.3), INK.red);
    }
    // ---------- one disk becomes many ----------
    const d = S.k(disk, 0.8, -0.1) * gone; if (d > 0 && t < next + 0.8) {
      const g = easeInOut(S.lin(hand, 0.7, -0.6)), P0 = [H0.x + 0.14, FLOOR + 0.20, H0.z + 0.10], s = lerp(0.85, 0.15, g); this.floppy(place([lerp(0, P0[0], g), lerp(-0.18 + (1 - d) * 0.6, P0[1], g), lerp(1.0, P0[2], g)], 14 * Math.sin(t * 0.9) * (1 - g)), s, { a: d });
      CROWD.forEach((q, i) => { if (i === HERE) return; const ti = infect(i), u = (t - ti + 0.42) / 0.42; if (u <= 0) return; const f = CROWD[FROM[i]], e = clamp(u), A = [f.x + 0.14, FLOOR + 0.2, f.z + 0.10], B = [q.x + 0.14, FLOOR + 0.2, q.z + 0.10]; this.floppy(place([lerp(A[0], B[0], e), lerp(A[1], B[1], e) + 0.9 * e * (1 - e), lerp(A[2], B[2], e)], 360 * e), 0.13, { a: gone, shade: false }); });
      const w = (str, a, b) => ink.label(str, 84, 620, { size: 84, big: true, alpha: S.win(a, b, 0.3, 0.2), color: INK.red, plate: true }); w(L('Moscow', 'Moskau'), hand + 0.2, hand + 1.7); w(L('Eastern\nEurope', 'Osteuropa'), hand + 1.7, world - 0.05); w(L('the world', 'die Welt'), world, next - 0.2);
    }
  }
}
