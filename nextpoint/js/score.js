// The music is a conversation. She has the first half of every bar, he has the second, and the two
// notes of the rally, so and mi, are what children everywhere sing when they call somebody.
// Whoever is missing in the picture is missing in the melody. Until today it stops on an open note.
import { BAR, BEAT, DURATION, bar, B } from './time.js';
import { bench } from './synth.js';
import { smooth, lerp, rng } from '../../resolution/js/math.js';

export const HER = 79, HIM = 76, WALL = 72;                  // so, mi, do
// theme: per bar [beat, note, length]; beats 0 and 1 are hers, 2 and 3 are his
const THEME = [
  [[0, 79, 1.5], [1.5, 81, 0.5], [2, 76, 2]], [[0, 79, 1.5], [1.5, 81, 0.5], [2, 72, 2]], [[0, 81, 1], [1, 84, 1], [2, 77, 1.5], [3.5, 79, 0.5]], [[0, 79, 1], [1, 74, 1], [2, 74, 2]],
  [[0, 79, 1.5], [1.5, 81, 0.5], [2, 76, 2]], [[0, 83, 1.5], [1.5, 84, 0.5], [2, 79, 2]], [[0, 81, 1], [1, 79, 1], [2, 77, 1], [3, 76, 1]], [[0, 74, 4]]];
const HARM = [[36, [60, 64, 67, 71]], [33, [57, 60, 64, 67]], [29, [57, 60, 65, 69]], [31, [59, 62, 67, 69]], [36, [60, 64, 67, 72]], [40, [59, 64, 67, 71]], [38, [57, 60, 65, 69]], [31, [57, 60, 62, 67]]];
const mine = (n, who) => THEME[n].filter(([q]) => (who > 0 ? q < 2 : q >= 2));

export const PARTS = [[-1, bar(35.9)], [bar(35.9), bar(61.9)], [bar(61.9), 1e9]];

export function play(SR, cue, [from, to], tick) {
  const { voice, lp, gated, tri, sine, fm, saws, horn, piano, nz, kick, taiko, snare, hat, crash, boom, mix } = bench(SR, from, to, DURATION, BEAT, tick), b = (n, q = 0) => bar(n, q), step = (v) => tick(v);
  // a music box, the lullaby in the dark
  const box = (t, m, vol, o = {}) => { sine(t, m, 2.2, vol, { a: 0.002, dec: 2.6, r: 0.4, v: 0.5, ...o }); sine(t, m + 28, 0.5, vol * 0.16, { a: 0.001, dec: 12, v: 0.4, ...o }); };
  const beep = (t, m, vol = 0.27, o = {}) => gated(t, m, 0.070, vol, { duty: 0.5, a: 0.001, r: 0.006, ...o }), room = (t, d, vol) => nz(t, d, vol, { f0: 180, q: 0.5, type: 'lp', a: 0.5, r: 0.6 });
  const off = (t) => { kick(t, 0.30, { f0: 200, f1: 60, dec: 16, len: 0.25 }); sine(t, 107, 0.55, 0.012, { a: 0.01, r: 0.3, dec: 5 }); nz(t, 0.30, 0.035, { f0: 5000, f1: 500, dec: 9, v: 0.2 }); }, on = (t) => { kick(t, 0.22, { f0: 140, f1: 55, dec: 14, len: 0.3 }); nz(t + 0.03, 0.5, 0.030, { f0: 900, f1: 5000, a: 0.05, dec: 5 }); sine(t + 0.05, 107, 0.9, 0.006, { a: 0.3, r: 0.5 }); };

  // ---------- 1972: three tones, nothing else ----------
  on(b(0.12)); cue.first.forEach(([t, s]) => beep(t, s > 0 ? HER : HIM)); cue.firstWalls.forEach((t) => beep(t, WALL, 0.18)); beep(b(1), WALL, 0.18); nz(0.3, b(10.6), 0.0035, { f0: 110, q: 4, a: 0.5, r: 0.2 }); off(b(B.off1));
  room(b(10.6), b(2.5), 0.05); [[11.0, HER], [11.375, 81], [11.5, HIM], [12.0, HER], [12.375, 81], [12.5, WALL]].forEach(([n, m]) => box(b(n), m, 0.10));

  // ---------- 1978: a march of four notes, noise and one whistle ----------
  on(b(13)); const MARCH = [36, 33, 29, 31]; for (let q = 0; q < 23; q++) { const t = b(13.75, q); if (t > b(19.3)) break; const m = MARCH[q % 4]; gated(t, m, 0.20, 0.20, { duty: 0.5, dec: 5 }); gated(t, m + 12, 0.14, 0.07, { duty: 0.3, dec: 9 }); kick(t, 0.20, { dec: 13 }); }
  cue.bombs.forEach((t, i) => { gated(t - 0.55, 88, 0.50, 0.022, { duty: 0.3, slide: -2.6 }); nz(t, 0.30, 0.24, { f0: 1900, f1: 220, type: 'lp', dec: 9, crush: 14 }); kick(t, 0.24, { f0: 120, dec: 12 }); });
  cue.throws.forEach((t, i) => gated(t, HER + (i % 2 ? 2 : 0), 0.16, 0.085, { duty: 0.25, slide: 5, dec: 6 })); cue.dead.forEach((t) => nz(t, 0.24, 0.15, { f0: 5200, f1: 700, type: 'lp', dec: 11, crush: 7 }));
  gated(b(19.35), 67, 0.62, 0.07, { duty: 0.5, slide: 2.1, dec: 1.2 }); step(0.12);

  // ---------- 1980: three voices; her half and his half are never in the same room ----------
  boom(b(20), 0.10); [0, 1, 2, 3, 4].forEach((n) => {
    const t = b(20.25 + n), [bs, c] = HARM[n]; for (let k = 0; k < 8; k++) tri(t + k * BEAT / 2, bs + (k % 2 ? 12 : 0) + 12, 0.20, 0.19, { step: true, dec: 5 }); for (let k = 0; k < 16; k++) gated(t + k * BEAT / 4, c[k % 4] + 12, 0.09, 0.045, { duty: 0.5, dec: 9 });
    for (const [q, m, l] of THEME[n]) gated(t + q * BEAT, q < 2 ? m : m - 12, l * BEAT * 0.8, q < 2 ? 0.150 : 0.165, { duty: q < 2 ? 0.25 : 0.5, dec: 1.6, pan: q < 2 ? 0.25 : -0.25 });
  });
  cue.eaten.forEach((t, i) => gated(t, i % 2 ? 60 : 55, 0.045, 0.065, { duty: 0.5, slide: i % 2 ? 7 : -7 })); beep(b(25.25), HER, 0.08); step(0.2);

  // ---------- 1985: two pulses, a triangle, noise. He is the second pulse, and then he is not there ----------
  on(b(26)); for (let n = 0; n < 8; n++) {
    const t = b(27 + n), [bs, c] = HARM[n], lost = 27 + n >= 32.3; for (const [q, m, l] of mine(n, 1)) gated(t + q * BEAT, m, l * BEAT * 0.9, 0.135, { duty: 0.25, vib: 0.006, dec: 1.0, pan: 0.2, d: 0.10 }); if (!lost) for (const [q, m, l] of mine(n, -1)) gated(t + q * BEAT, m - 12, l * BEAT * 0.9, 0.135, { duty: 0.5, vib: 0.006, dec: 1.0, pan: -0.25, d: 0.10 });
    if (n === 7) { tri(t, 31, BAR * 0.9, 0.16); break; }
    for (let k = 0; k < 8; k++) tri(t + k * BEAT / 2, bs + 12 + [0, 12, 7, 12, 0, 12, 7, 5][k], BEAT * 0.40, 0.17); for (let k = 0; k < 8; k++) gated(t + k * BEAT / 2 + BEAT / 4, c[(k * 3) % 4], 0.10, 0.040, { duty: 0.125, dec: 8, pan: 0.05 });
    for (let k = 0; k < 8; k++) { const s = t + k * BEAT / 2; hat(s, k % 2 ? 0.040 : 0.022, 55, 0); if (k % 4 === 0) kick(s, 0.28); if (k % 4 === 2) nz(s, 0.13, 0.12, { f0: 3200, q: 0.5, dec: 20, crush: 3 }); }
  }
  for (let q = 0; q < 4; q++) { tri(b(26, q), 48 + (q % 2) * 7, 0.2, 0.13); hat(b(26, q), 0.03, 50, 0); } cue.jumps.forEach((t) => gated(t, 64, 0.20, 0.050, { duty: 0.25, slide: 6 }));
  gated(b(32.35), 60, 0.7, 0.10, { duty: 0.5, slide: -2.4, dec: 2, pan: -0.5 }); off(b(B.off2)); step(0.35);
  room(b(35), b(2.1), 0.05); [[35.5, 76], [36.0, 76], [36.5, 72]].forEach(([n, m]) => box(b(n), m - 12, 0.12, { pan: -0.3 }));

  // ---------- 1991: strings from samples, a warm electric piano ----------
  on(b(37)); for (let n = 0; n < 7; n++) {
    const t = b(37 + n), [bs, c] = HARM[n], calm = n >= 5 ? 0.75 : 1; saws(t, bs + 12, BAR * 0.96, 0.13 * calm, { n: 2, a: 0.03, cut: 600, w: 0.2, v: 0.1 }); c.forEach((m, j) => saws(t, m, BAR * 0.98, 0.052 * calm, { n: 3, a: 0.18, r: 0.35, cut: 2200, pan: (j - 1.5) * 0.4, v: 0.4 }));
    for (let k = 0; k < 8; k++) fm(t + k * BEAT / 2, c[[0, 2, 1, 3, 2, 3, 1, 2][k]] + 12, 0.5, 0.050 * calm, { ratio: 1, idx: 1.4, id: 7, dec: 4, pan: k % 2 ? 0.4 : -0.4, d: 0.2, v: 0.2 });
    for (const [q, m, l] of THEME[n]) { const a = q < 2; saws(t + q * BEAT, a ? m : m - 12, l * BEAT * 0.95, a ? 0.085 : 0.10, { n: 2, det: 0.002, a: 0.05, r: 0.15, cut: a ? 4200 : 1900, pan: a ? 0.3 : -0.3, w: 0.2, vib: 0.007, v: 0.4 }); if (a) sine(t + q * BEAT, m, l * BEAT * 0.95, 0.05, { a: 0.04, pan: 0.3, v: 0.4 }); }
    if (n < 5) for (let q = 0; q < 4; q++) { kick(t + q * BEAT, q % 2 ? 0 : 0.24); if (q % 2) nz(t + q * BEAT, 0.12, 0.05, { f0: 5200, q: 0.6, dec: 22, v: 0.2 }); hat(t + (q + 0.5) * BEAT, 0.030, 45); }
  }
  nz(b(37), b(7), 0.035, { f0: 240, f1: 170, q: 1.2, a: 1.5, r: 1.2 }); cue.speech.forEach(([a, z, who]) => { let k = 0; for (let t = a; t < z; t += 1 / 13) gated(t, (who ? 84 : 72) + [0, 2, 0, -1, 3][k++ % 5], 0.028, 0.030, { duty: 0.25, pan: who ? 0.2 : -0.2 }); }); beep(b(41.7), 84, 0.05, { duty: 0.25 }); beep(b(42), 76, 0.06, { duty: 0.25 }); step(0.5);

  // ---------- 1996: a disc instead of a chip. Bells, snow, and his half of the bar stays empty ----------
  const bells = (t, vol) => { for (const m of [98, 101, 105]) fm(t, m, 0.12, vol * 0.4, { ratio: 2.7, idx: 1, dec: 22, pan: 0.3, v: 0.2 }); nz(t, 0.09, vol, { f0: 9500, type: 'hp', dec: 34, pan: 0.2 }); };
  beep(b(44.62), 84, 0.07); for (let k = 0; k < 2; k++) fm(b(44.75, k * 0.5), 72, 0.2, 0.10, { idx: 1, dec: 6, v: 0.3 }); fm(b(45), 84, 0.6, 0.14, { idx: 1.2, dec: 4, v: 0.4 });
  for (let n = 0; n < 5; n++) {
    const t = b(45 + n), [bs, c] = HARM[n], g = n < 3 ? 1 : n === 3 ? 0.8 : 0.45; saws(t, bs + 12, BAR * 0.96, 0.11 * g, { n: 2, a: 0.03, cut: 520, w: 0.15, v: 0.1 }); c.forEach((m, j) => saws(t, m, BAR, 0.040 * g, { n: 4, a: 0.12, r: 0.4, cut: 2600, pan: (j - 1.5) * 0.45, v: 0.5 }));
    for (const [q, m, l] of mine(n, 1)) { fm(t + q * BEAT, m + 12, l * BEAT + 0.5, 0.105, { ratio: 3.5, idx: 1.1, id: 5, dec: 2.6, pan: 0.3, v: 0.5, d: 0.35 }); piano(t + q * BEAT, m, l * BEAT, 0.15, { pan: 0.25, d: 0.3 }); }
    if (n < 4) { for (let k = 0; k < 8; k++) bells(t + k * BEAT / 2, k % 2 ? 0.022 : 0.040); for (const q of [0, 1.5, 2]) kick(t + q * BEAT, 0.30 * g); for (const q of [1, 3]) snare(t + q * BEAT, 0.13 * g, { v: 0.25 }); for (let k = 0; k < 8; k++) fm(t + k * BEAT / 2, bs + 24 + [0, 0, 7, 0, 12, 0, 7, 5][k], 0.22, 0.10 * g, { ratio: 1, idx: 2.2, id: 16, dec: 6 }); }
  }
  { const F = lp(), r = rng(5); voice(b(45), b(4.95), 0.16, 0.05, 0.1, 0, (i, s) => F(r() * 2 - 1, 420 + 1500 * Math.min(1, s / 2) * (1 - smooth(9.6, 12.2, s)) + 160 * Math.sin(s * 3.1), 0.8) * Math.min(1, s / 0.8) * (1 - smooth(10.2, 12.3, s))); }
  // he breathes; the ball rolls across the line
  for (const n of [47.2, 48.4, 49.6, 50.8]) { nz(b(n), 1.1, 0.030, { f0: 500, f1: 850, q: 1.2, a: 0.5, r: 0.5, pan: -0.3, v: 0.2 }); nz(b(n + 0.55), 1.2, 0.024, { f0: 700, f1: 380, q: 1.2, a: 0.3, r: 0.8, pan: -0.3, v: 0.2 }); }
  [[50.25, 79], [50.5, 81], [50.625, 79], [50.75, 76]].forEach(([n, m]) => box(b(n), m, 0.09, { pan: 0.35 - (n - 50.2) * 1.1 })); beep(b(51.0), 76, 0.05, { v: 0.4 }); step(0.62);

  // ---------- 2004: only he is online. He plays his half and waits for hers ----------
  for (let n = 0; n < 4; n++) { const t = b(52 + n * 2), c = [[45, [60, 64, 67, 71]], [41, [57, 60, 64, 67]], [48, [55, 60, 64, 67]], [43, [57, 60, 62, 67]]][n]; saws(t, c[0], BAR * 1.95, 0.060, { n: 3, a: 0.8, r: 0.9, cut: 420, w: 0.3, v: 0.4 }); c[1].forEach((m, j) => saws(t, m, BAR * 1.95, 0.026, { n: 5, a: 1.1, r: 1.0, cut: 1500, pan: (j - 1.5) * 0.6, w: 0.9, v: 0.8 })); }
  [0, 1, 2, 3, 4, 5, 6].forEach((n) => { const t = b(52.5 + n); mine(n, -1).forEach(([q, m, l]) => { piano(b(52 + n, q), m - 12, l * BEAT, 0.115, { pan: -0.3, v: 0.6, d: 0.25 }); saws(b(52 + n, q), m - 24, l * BEAT * 0.95, 0.036, { n: 3, det: 0.002, a: 0.14, r: 0.3, cut: 1100, pan: -0.3, w: 0.2, v: 0.6, vib: 0.006 }); }); });
  nz(b(52), b(8), 0.040, { f0: 500, f1: 420, q: 0.7, a: 1.5, r: 0.4 }); { const r = rng(9); for (let k = 0; k < 14; k++) { const n = 56.4 + r() * 1.8; fm(b(n), 100 + Math.floor(r() * 7), 0.09, 0.012, { ratio: 1.4, idx: 2, dec: 20, pan: r() * 1.6 - 0.8, v: 0.6 }); } }
  cue.chat.forEach(([t, who, len], i) => { if (who) { const r = rng(20 + i); for (let k = 0, s = t - Math.min(1.1, len * 0.05); s < t - 0.06; s += 0.05 + r() * 0.05) nz(s, 0.02, 0.05, { f0: 2200 + 900 * r(), q: 2, dec: 90, pan: -0.15 }); fm(t, 76, 0.16, 0.050, { ratio: 2, idx: 0.6, dec: 14, v: 0.2 }); } else if (i) { fm(t, 76, 0.3, 0.075, { ratio: 2, idx: 0.7, dec: 7, v: 0.4 }); fm(t + 0.16, 71, 0.5, 0.075, { ratio: 2, idx: 0.7, dec: 5, v: 0.4 }); } else fm(t, 72, 0.3, 0.05, { ratio: 2, idx: 0.7, dec: 7, v: 0.4 }); });
  kick(b(58.74), 0.16, { f0: 260, f1: 150, dec: 26, len: 0.15, v: 0.4 }); box(b(58.75), 79, 0.05, { v: 0.9 }); off(b(B.off3)); step(0.75);
  // twenty years in five seconds
  room(b(60), b(2.1), 0.05); for (let k = 0; k < 6; k++) nz(b(60.125, k), 0.03, k % 2 ? 0.05 : 0.07, { f0: k % 2 ? 1700 : 2300, q: 5, dec: 80, v: 0.5 }); box(b(61.5), HER, 0.16, { v: 0.8, d: 0.3 }); box(b(61.5, 0.5), HIM, 0.16, { v: 0.8, d: 0.3 });

  // ---------- today: both halves, for the first time since the beginning ----------
  { const F = lp(), G = lp(), r = rng(3); for (const side of [-0.8, 0.8]) voice(b(61.9), b(15.6), 0.085, side, 0.05, 0, (i, s) => (side > 0 ? F : G)(r() * 2 - 1, 520 + 260 * Math.sin(s * 0.7 + side * 2) + 130 * Math.sin(s * 1.9), 0.8) * Math.min(1, s / 1.5) * (1 - smooth(30, 38, s))); }
  for (const s of [62.2, 63.9, 65.7, 67.6]) nz(b(s), 3.4, 0.050, { f0: 420, f1: 1300, type: 'lp', a: 1.5, r: 1.8, pan: s % 2 > 1 ? 0.5 : -0.4, v: 0.3 });
  [[41, [57, 60, 64, 67]], [43, [59, 62, 64, 67]]].forEach(([bs, c], n) => { const t = b(62 + n); saws(t, bs - 12, BAR, 0.11, { n: 3, a: 0.6, cut: 420, w: 0.3, v: 0.4 }); c.forEach((m, j) => saws(t, m, BAR, 0.042, { n: 5, a: 0.7, r: 0.6, cut: 1900, pan: (j - 1.5) * 0.6, w: 0.9, v: 0.7 })); });
  for (let n = 0; n < 4; n++) {
    const t = b(64 + n), [bs, c] = HARM[n]; saws(t, bs, BAR * 0.98, 0.060, { n: 3, a: 0.3, r: 0.5, cut: 420, w: 0.3, v: 0.4 }); c.forEach((m, j) => saws(t, m, BAR, 0.024, { n: 5, a: 0.5, r: 0.6, cut: 1700, pan: (j - 1.5) * 0.6, w: 0.9, v: 0.7 })); [bs + 12, bs + 24].forEach((m) => piano(t, m, BAR, 0.080)); for (let k = 1; k < 8; k++) piano(t + k * BEAT / 2, c[[0, 1, 2, 3, 2, 1, 2, 1][k]], 0.5, 0.046);
    for (const [q, m, l] of THEME[n]) { const a = q < 2; piano(t + q * BEAT, a ? m : m - 12, l * BEAT, a ? 0.145 : 0.16, { pan: a ? 0.35 : -0.35, v: 0.5 }); saws(t + q * BEAT, a ? m : m - 12, l * BEAT, a ? 0.032 : 0.044, { n: 3, det: 0.002, a: 0.12, r: 0.3, cut: a ? 3600 : 1300, pan: a ? 0.35 : -0.35, w: 0.2, v: 0.6, vib: 0.006 }); }
  }
  // the net lights up stone by stone, then the score
  saws(b(68), 31, BAR * 2.2, 0.10, { n: 3, a: 1.0, r: 0.2, cut: 500, w: 0.3, v: 0.4 }); [55, 59, 62, 65].forEach((m, j) => saws(b(68), m, BAR * 2.2, 0.034, { n: 5, a: 1.6, r: 0.2, cut: 2400, pan: (j - 1.5) * 0.6, w: 0.9, v: 0.7 }));
  for (let k = 0; k < 10; k++) fm(b(68.25) + k * BEAT / 4, [67, 69, 71, 74, 76, 79, 81, 83, 86, 88][k], 0.9, 0.055, { ratio: 2, idx: 0.8, dec: 4, pan: k % 2 ? 0.3 : -0.3, v: 0.7, d: 0.2 }); [[69, HIM, -0.4], [69.5, HER, 0.4]].forEach(([n, m, pan]) => { fm(b(n), m, 1.2, 0.12, { ratio: 2, idx: 1, dec: 3, pan, v: 0.7 }); fm(b(n), m - 12, 1.2, 0.10, { ratio: 1, idx: 1, dec: 3, pan, v: 0.7 }); kick(b(n), 0.3, { v: 0.4 }); }); nz(b(69), b(1.2), 0.10, { f0: 500, f1: 9000, q: 0.8, a: b(1.17), r: 0.03, v: 0.5 }); step(0.85);

  // the rally carries the theme: every stroke is a note of it. The bar begins with her stroke, one beat late
  const flat = (t) => smooth(b(77.6), b(79.9), t); cue.last.forEach(([t, s]) => { const f = flat(t), m = s > 0 ? HER : HIM, pan = s * 0.45 * (1 - f); if (f < 1) { fm(t, m, 1.1, 0.13 * (1 - f), { ratio: 3, idx: 1.4, id: 14, dec: 5, pan, v: 0.5, d: 0.15 }); kick(t, 0.26 * (1 - f), { f0: 300, f1: 130, dec: 22, len: 0.2, v: 0.3 }); } beep(t, m, 0.03 + 0.24 * f, { pan }); }); cue.lastWalls.forEach((t) => { const f = flat(t); fm(t, WALL, 0.5, 0.06 * (1 - f), { ratio: 3, idx: 1, dec: 8, v: 0.5 }); beep(t, WALL, 0.02 + 0.16 * f); });
  boom(b(70.25), 0.45); crash(b(70.25), 0.13); for (let n = 0; n < 8; n++) {
    const t = b(70.25 + n), [bs, c] = HARM[n], g = n < 5 ? 1 : [0.80, 0.55, 0.38][n - 5], big = n >= 2 && n < 5; saws(t, bs, BAR * 0.97, 0.15 * g, { n: 4, a: 0.05, cut: 650, w: 0.4, v: 0.3 }); sine(t, bs, BAR * 0.95, 0.09 * g, { h: 0.4 }); c.forEach((m, j) => { saws(t, m, BAR * 0.98, 0.050 * g, { a: 0.12, cut: 2400, pan: (j - 1.5) * 0.5, v: 0.5 }); if (n < 6) saws(t, m + 12, BAR * 0.98, 0.022 * g, { a: 0.2, cut: 4200, pan: (1.5 - j) * 0.5, v: 0.6 }); });
    for (const [q, m, l] of THEME[n]) { const s = t + q * BEAT, d = l * BEAT * 0.97, a = q < 2, pan = a ? 0.35 : -0.35; saws(s, m, d, 0.105 * g, { n: 6, a: 0.05, r: 0.2, cut: 4800, vib: 0.006, v: 0.5, w: 0.5, pan }); if (big) saws(s, m + 12, d, 0.045, { n: 4, a: 0.07, r: 0.2, cut: 7000, vib: 0.006, v: 0.6, pan }); horn(s, m - 12, d, (a ? 0.12 : 0.19) * g, { cut: 2000, pan }); piano(s, m, d, 0.10, { pan }); }
    if (n < 5) { for (let k = 0; k < 16; k++) saws(t + k * BEAT / 4, c[[0, 1, 2, 3, 2, 1, 3, 2][k % 8]] + 12, 0.10, 0.024, { n: 2, a: 0.006, r: 0.06, cut: 4200, pan: k % 2 ? 0.6 : -0.6, w: 0.2, v: 0.35 }); for (const q of n % 2 ? [0, 1.5, 2, 3, 3.5] : [0, 1.5, 2.5, 3]) taiko(t + q * BEAT, (q ? 0.20 : 0.34) * (n < 1 ? 0.7 : 1)); }
    else if (n < 7) for (let k = 0; k < 8; k++) piano(t + k * BEAT / 2, c[[0, 1, 2, 3, 2, 1, 2, 1][k]] + 12, 0.5, 0.075 * g, { d: 0.2, v: 0.6 });
  }
  crash(b(72.25), 0.11); saws(b(78.25), 31, b(1.5), 0.05, { n: 3, a: 0.2, r: 1.2, cut: 400, w: 0.3, v: 0.5 }); step(0.92);

  // ---------- home: the tones of 1972 again, and at last the note on which the melody ends ----------
  on(b(80) - 0.02); room(b(80), b(4), 0.035); [[81, 74, 0.10], [81.5, 76, 0.10], [82, 72, 0.14]].forEach(([n, m, v]) => box(b(n), m, v, { v: 0.6 })); for (const [m, vol] of [[48, 0.030], [55, 0.022], [60, 0.024], [64, 0.024]]) saws(b(82), m, b(1.1), vol, { n: 4, a: 0.7, r: 1.4, cut: 900, w: 0.9, v: 0.7 });
  return mix();
}
