// The music and the sounds of the film, computed. The tune of the opening breaks off when the title is struck out,
// and it takes the whole film until it reaches its last chord. A sound is only there when something in the picture moves.
// score() writes everything down as plain data on the film's clock, Band plays it.
import { rand, ease, clamp } from './engine.js';
import { FIRST } from './data.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const BAR = (60 / 88) * 4, E = BAR / 8;                                          // the opening tune: 88 beats a minute, quavers
const TUNE = [[38, 57, 62, 66], [37, 57, 61, 64], [35, 54, 62, 66], [31, 55, 59, 62], [33, 57, 61, 64], [38, 57, 62, 66]];
const MELODY = [[[0, 74], [2, 76], [3, 78]], [[0, 76], [3, 73]], [[0, 74], [2, 73], [3, 71]], [[0, 71], [2, 69], [3, 71]], [[0, 73], [2, 71], [3, 73]], [[0, 74]]];
const DM = [[50, 57, 62, 65], [46, 58, 62, 65], [53, 57, 60, 65], [48, 55, 60, 64]], GM = [[50, 57, 62, 65], [43, 58, 62, 67], [48, 55, 60, 64], [45, 57, 60, 64]], FM = [[53, 57, 60, 65], [48, 55, 60, 64], [50, 57, 62, 65], [46, 58, 62, 65]];
const BED = {
  day: { bar: 3.2, step: 4, g: 0.85, cut: 800, set: DM, walk: [0, 2, 1, 3], up: 12 },
  few: { bar: 3.2, step: 2, g: 0.8, cut: 800, set: DM, walk: [0, 2, 1, 3], up: 12 },
  deep: { bar: 4.4, step: 2, g: 1, cut: 420, set: DM, walk: [0, 1, 2, 1], up: 0 },
  deeper: { bar: 4.4, step: 3, g: 0.95, cut: 440, set: GM, walk: [0, 2, 1, 3], up: 0 },
  work: { bar: BAR, step: 8, g: 0.92, cut: 700, set: GM, walk: [0, 1, 2, 3, 2, 1], up: 12 },
  glad: { bar: BAR, step: 8, g: 0.85, cut: 900, set: FM, walk: [0, 2, 1, 3], up: 12 },
  still: { bar: 4.8, step: 1, g: 0.85, cut: 480, set: GM, walk: [0], up: 0 },
};
// cues with a sound of their own, or with silence on purpose; every other cue plucks the thread
const OWN = { open: ['cut', 'thanks', 'over', 'but', 'dead1', 'dead2'], race: ['go', 'all'], three: ['storm'], sea: ['dive', 'a1', 'a2', 'a3', 'a4', 'a5', 'book'], ab: ['strA', 'strB'], spread: ['rc', 'rb'], name: ['press', 'cerc', 'india'], light: ['motor', 'off'], lib: ['t1', 't2', 't3', 't4', 'back', 'shelf', 'nobody', 'book'], rules: ['insp'], gherkin: ['test'], build: ['red', 'green'], chan: ['n1', 'code'], wheel: ['free'], radar: ['saw'], asks: ['tr', 'pu'], fit: ['a', 'n', 'c'], shannon: ['y1', 'y2', 'princ'], found: ['r1', 'r2', 'r3'], learn: ['r4', 'line', 'r5'], road: ['flash', 'stuck', 'often', 'never'], wrong: ['take', 'never', 'nobody', 'miss'], purpose: ['n', 'n0', 'sent', 'y', 'dir'], close: ['k', 'dead', 'live', 'bye', 'end'] };

export function score(tl) {
  const out = [], S = Object.fromEntries(tl.scenes.map((s) => [s.id, s])), at = (id, c) => S[id].start + S[id].cues[c], r = rand(4), chords = [];
  const add = (k, t, o) => { out.push({ k, t, ...o }); }, pluck = (t, m, g = 0.3, o = {}) => add('pluck', t, { m, g, bus: 'music', ...o }), tone = (t, len, f, g, o = {}) => add('tone', t, { z: t + len, f, g, bus: 'fx', at: 0.01, ...o });
  const felt = (t, m, g = 0.1, len = 1.6) => { [[1, 1, 1, 0.018], [2, 0.28, 0.6, 0.012], [3, 0.1, 0.3, 0.006]].forEach(([k, v, l, a]) => tone(t, len * l, hz(m) * k, g * v, { bus: 'music', at: a })); };
  const pad = (t, z, notes, g, cut) => { add('pad', t, { z, notes, g, cut }); chords.push([t, notes]); };
  const hiss = (env, o) => add('hiss', env[0][0], { z: env[env.length - 1][0], env, type: 'bandpass', q: 1, pan: 0, f1: o.f0, ...o }), shape = (t, len, f, n = 24) => Array.from({ length: n + 1 }, (_, i) => [t + (i / n) * len, f(i / n)]);

  // the voice comes first: the music steps back as soon as it speaks
  const talk = []; for (const s of tl.scenes) for (const [a, z, w] of s.segs) { const p = [s.say + w, s.say + w + z - a], l = talk[talk.length - 1]; if (l && p[0] - l[1] < 0.9) l[1] = p[1]; else talk.push(p); }
  for (const [a, z] of talk) { add('duck', Math.max(0, a - 0.25), { to: 0.42, tau: 0.14 }); add('duck', z + 0.1, { to: 1, tau: 0.3 }); }

  const tune = (t0, stop = Infinity, bars = 6, g = 1) => { for (let b = 0; b < bars; b++) { const [lo, ...c] = TUNE[b], t = t0 + b * BAR, last = b === 5; if (t >= stop) break;
    pad(t, Math.min(stop + 0.4, t + (last ? BAR * 1.9 : BAR)), [lo + 12, ...c], 0.034 * g, 1100); tone(t, Math.min(BAR, stop - t), hz(lo + 12), 0.12 * g, { bus: 'music', at: 0.03 });
    if (last) [...c, c[0] + 12, c[2] + 12].forEach((m, i) => pluck(t + i * 0.055, m, 0.24 * g, { pan: i * 0.12 - 0.25 })); else for (let i = 0; i < 8; i++) { const q = t + i * E, m = [c[0], c[2], c[1], c[2], c[0] + 12, c[2], c[1], c[2]][i]; if (q < stop) pluck(q, m, (i % 4 ? 0.17 : 0.24) * g, { pan: i % 2 ? 0.25 : -0.25, stop: stop - q < 2.8 ? stop - q : 0 }); }
    for (const [q, m] of MELODY[b]) { const x = t + (q * BAR) / 4; if (x < stop - 0.1) felt(x, m, 0.1 * g, last ? 3.4 : Math.min(1.4, (stop - x) * 1.2)); } } };
  const bed = (kind, a, z, more = {}) => { const { bar, step, g, cut, set, walk, up } = { ...BED[kind], ...more }; for (let b = 0, t = a; t < z - 0.4; b++, t += bar) { const c = set[b % 4]; pad(t, Math.min(z, t + bar), c, 0.03 * g, cut); for (let i = 0; i < step; i++) { const q = t + (i * bar) / step; if (q < z - 0.3) pluck(q, c[walk[(i + b) % walk.length]] + (i % 4 === 2 ? up : 0), (i ? 0.13 : 0.2) * g, { pan: Math.sin(b * 1.7 + i) * 0.35, dark: 0.35 }); } } };
  const knock = (t, up, g = 0.13) => { tone(t, 0.09, up ? 300 : 150, g, { to: up ? 290 : 120, at: 0.003 }); tone(t + 0.13, 0.11, up ? 450 : 125, g, { to: up ? 440 : 95, at: 0.003 }); };       // a button that works, or does not
  const click = (t, g = 0.2) => hiss([[t, 0], [t + 0.003, g], [t + 0.028, 0]], { f0: 1900 + r() * 900, q: 2.5, seed: 1 + Math.floor(r() * 90) }), clang = (t, m, g = 0.1) => [1, 2.76, 5.4].forEach((k, j) => tone(t, 1.7 / (j + 1), hz(m) * k, g / (1 + j * 1.8), { at: 0.006 }));
  const snap = (t, g = 1) => { pluck(t, 50, 0.6 * g, { bus: 'fx', rate: 1.5, bend: 0.55, dark: 0.8 }); tone(t, 0.05, 1900, 0.07 * g, { to: 700, at: 0.002 }); }, bell = (t, m, g) => [1, 2.01, 2.76, 4.1, 5.43].forEach((k, i) => tone(t, 3.2 / (i + 1), hz(m) * k, g / (1 + i * 1.3), { at: 0.004 }));
  const plunge = (t, g = 1) => { hiss(shape(t, 2.6, (k) => 0.17 * g * Math.sin(Math.PI * k ** 0.6)), { type: 'lowpass', f0: 2600, f1: 170, q: 0.8, seed: 3 }); tone(t + 0.1, 1.6, 120, 0.13 * g, { to: 42, at: 0.2 }); for (let i = 0; i < 16; i++) { const f = 260 + r() * 420; tone(t + 0.7 + i * 0.16 + r() * 0.12, 0.07, f, 0.035 * g * (1 - i / 22), { to: f * 1.9, at: 0.008 }); } };
  const surf = (a, z, g = 0.075) => { for (const [p, seed] of [[-0.7, 21], [0.7, 33]]) hiss(shape(a, z - a, (k) => g * Math.min(1, (k * (z - a)) / 1.5, (1 - k) * 9) * (0.6 + 0.4 * Math.sin(k * (z - a) * 0.9 + p)), Math.ceil((z - a) * 6)), { type: 'lowpass', f0: 620, f1: 540, q: 0.4, pan: p, seed }); };
  const dots = (t, gap, notes, g = 0.12, o = {}) => notes.forEach((m, i) => pluck(t + i * gap, m, g, { bus: 'fx', pan: notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 0.9 : 0, ...o })), same = (n, m) => Array(n).fill(m);

  // ---------------------------------------------------------------- open: it starts too well, the string snaps, and nothing is left to play
  const cut = at('open', 'cut'), jl = at('open', 'jl'), dark = at('open', 'over') + 0.95; tune(0.35, cut + 0.04); snap(cut);
  for (const [d, f, pan, seed] of [[0.02, 2600, -0.15, 5], [0.4, 2300, 0.1, 9]]) hiss(shape(cut + d, 0.6, (k) => 0.2 * Math.sin(Math.PI * k) * (0.75 + 0.25 * Math.sin(k * 95)), 60), { f0: f, f1: f * 1.5, q: 1.4, pan, seed });
  tone(dark, 0.22, 95, 0.1, { to: 45, at: 0.004 }); tone(dark + 0.17, 0.16, 85, 0.04, { to: 45, at: 0.004 }); bed('few', at('open', 'but') + 0.2, S.open.end);
  for (let n = 5; n <= 169; n += 6) { let a = 0, z = 1; for (let i = 0; i < 24; i++) { const m = (a + z) / 2; if (ease(m) * 169 < n) a = m; else z = m; } tone(jl + a * 1.9, 0.018, 2100 + n * 4, 0.045, { at: 0.001 }); } pluck(jl + 1.9, 74, 0.3, { bus: 'fx' });
  bell(at('open', 'dead1') + 0.15, 50, 0.05); bell(at('open', 'dead2') + 0.15, 45, 0.055);

  // ---------------------------------------------------------------- open: three voices are one, twenty boats arrive, and every week brings a new storm
  const thump = (t, g = 0.13, pan = 0) => { tone(t, 0.1, 150, g, { to: 62, at: 0.003 }); hiss([[t, 0], [t + 0.003, g * 0.8], [t + 0.05, 0]], { f0: 700, q: 1.2, pan, seed: 7 }); }, putput = (a, n, gap, f, g) => { for (let i = 0; i < n; i++) tone(a + i * gap + r() * 0.012, 0.05, f * (1 + r() * 0.12), g * Math.min(1, i / 4, (n - i) / 14), { to: f * 0.55, at: 0.004 }); };
  bed('day', S.who.start + 0.3, S.who.end); bed('few', S.sdd.start + 0.3, S.sdd.end);
  const horn = at('race', 'go'); surf(S.race.start, S.race.end, 0.05); bed('day', S.race.start + 0.3, horn - 0.2); for (const f of [116.5, 146.8, 174.6]) tone(horn + 0.05, 1.5, f, 0.07, { at: 0.12 }); dots(at('race', 'all') + 0.1, 0.075, [50, 53, 57, 60, 62, 65, 69, 72, 74, 77].flatMap((m) => [m, m]), 0.12); bed('glad', at('race', 'all') + 1.4, S.race.end);
  bed('day', S.motor.start + 0.3, S.motor.end); putput(at('motor', 'std') + 0.2, 34, 0.075, 92, 0.1);
  const storm = at('three', 'storm'), look = at('three', 'look'); bed('still', S.three.start + 0.3, look); hiss(shape(storm, look - storm + 1.5, (k) => 0.1 * Math.min(1, k * 5, (1 - k) * 4) * (0.65 + 0.35 * Math.sin(k * 21 + 2 * Math.sin(k * 9))), 60), { type: 'lowpass', f0: 700, f1: 500, q: 1.6, seed: 17 }); bed('day', look + 0.4, S.three.end);

  // ---------------------------------------------------------------- names: on the water, then under it
  const dive = at('sea', 'dive'); surf(S.sea.start, dive + 1.4); bed('day', S.sea.start + 0.3, dive + 0.5); plunge(dive); bed('deep', dive + 1.6, S.sea.end);
  [45, 48, 50, 53, 57].forEach((m, i) => { clang(at('sea', `a${i + 1}`) + 0.15, m); clang(at('sea', 'book') + 1.6 + i * 0.16, m, 0.045); });
  // what came first, as you can hear it: code is low, a test is high
  const code = (t, first, last) => { for (let i = 0; i < 9; i++) { const p = { bus: 'fx', pan: (i / 8 - 0.5) * 0.7, stop: 0.35 }; pluck(t + i * 0.092, first + [0, 3, 5][i % 3], 0.13, p); pluck(t + 1.05 + i * 0.092, last + [0, 3, 5][i % 3], 0.11, p); } }, runs = (t, k) => [...FIRST[k]].forEach((x, i) => pluck(t + i * 0.05, x === '1' ? 69 + [0, 3, 5][i % 3] : 45, 0.11, { bus: 'fx', stop: 0.12, dark: x === '1' ? 0.6 : 0.25, pan: (i / 29 - 0.5) * 0.9 }));
  bed('deep', S.ab.start + 0.3, S.ab.end); code(at('ab', 'strA'), 45, 69); code(at('ab', 'strB'), 69, 45); bed('deeper', S.spread.start + 0.3, S.spread.end); runs(at('spread', 'rc') + 0.1, 'C'); runs(at('spread', 'rb') + 0.1, 'B');
  const ring = at('name', 'cerc'); bed('deep', S.name.start + 0.3, ring); for (let i = 0; i < 9; i++) click(at('name', 'press') + 0.15 + i * 0.07, 0.12); for (const d of [0.3, 0.9]) for (const f of [400, 450]) tone(ring + d, 0.42, f, 0.03, { at: 0.01 }); click(at('name', 'india') + 0.05); bed('deeper', at('name', 'india'), S.name.end);          // it rings, and the wrong one picks up
  const off = at('light', 'off'); surf(S.light.start, S.light.end, 0.055); bed('day', S.light.start + 0.3, S.light.end); putput(at('light', 'motor') + 0.2, 42, 0.085, 92, 0.1); plunge(off + 0.4, 0.45); for (let i = 0; i < 9; i++) thump(off + 0.6 + i * 0.3 + r() * 0.1, 0.075, r() - 0.5);

  // ---------------------------------------------------------------- here: a room full of things, a doorbell, and four rules
  bed('work', S.lib.start + 0.3, at('lib', 'shelf'), { g: 0.8 }); ['t1', 't2', 't3', 't4'].forEach((k, i) => thump(at('lib', k) + 0.25, 0.1, i * 0.2 - 0.3)); bell(at('lib', 'back') + 0.1, 86, 0.03); bell(at('lib', 'back') + 0.32, 81, 0.03); thump(at('lib', 'shelf') + 0.9, 0.16); bed('still', at('lib', 'nobody'), S.lib.end); for (let i = 0; i < 7; i++) hiss([[at('lib', 'book') + 0.2 + i * 0.09, 0], [at('lib', 'book') + 0.22 + i * 0.09, 0.07], [at('lib', 'book') + 0.28 + i * 0.09, 0]], { f0: 2600 + i * 160, q: 0.8, pan: i * 0.12 - 0.36, seed: 11 + i });
  bed('work', S.rules.start + 0.3, S.rules.end, { g: 0.85 }); [0, 0.16].forEach((d, i) => thump(at('rules', 'insp') + 0.5 + d, 0.16 - i * 0.05));
  bed('day', S.manual.start + 0.3, S.manual.end); bed('work', S.gherkin.start + 0.3, S.gherkin.end, { g: 0.82 }); knock(at('gherkin', 'test') + 0.4, false);
  bed('work', S.build.start + 0.3, S.build.end); knock(at('build', 'red') + 0.3, false); knock(at('build', 'green') + 0.3, true); for (let i = 0; i < 17; i++) click(at('build', 'green') + 0.2 + i * 0.05, 0.1); bed('day', S.file.start + 0.3, S.file.end); bed('day', S.map.start + 0.3, S.map.end); bed('still', S.legacy.start + 0.3, at('legacy', 'q')); bed('still', S.fit.start + 0.3, at('fit', 'we')); bed('day', at('fit', 'we'), S.fit.end); [['a', 1], ['n', 9], ['c', 15]].forEach(([k, n]) => { for (let i = 0; i < n; i++) pluck(at('fit', k) + 0.2 + i * 0.07, [57, 60, 62, 65, 69][i % 5] + 12 * Math.floor(i / 5), 0.09, { bus: 'fx', stop: 0.12, pan: i / 7 - 1 }); });

  // ---------------------------------------------------------------- noise: the channel gets into the music, and every check takes some of it away
  const fig = at('shannon', 'fig'), princ = at('shannon', 'princ'); bed('still', S.shannon.start + 0.3, S.shannon.end); for (let i = 0; i < 45; i++) pluck(at('shannon', 'y1') + 0.1 + i * 0.026, [62, 65, 69][i % 3], 0.06, { bus: 'fx', stop: 0.08, pan: (i % 10) / 9 - 0.5 }); for (let i = 0; i < 15; i++) pluck(at('shannon', 'y2') + 0.1 + i * 0.05, 41 + (i % 2), 0.13, { bus: 'fx', stop: 0.05, dark: 0.25, pan: (i % 5) / 4 - 0.5 });
  hiss([[fig + 1, 0], [fig + 2.2, 0.03], [princ - 0.2, 0.03], [princ + 1.6, 0]], { f0: 1700, q: 0.5, seed: 41 }); [50, 57, 62, 69].forEach((m, i) => pluck(princ + 0.3 + i * 0.09, m, 0.2, { bus: 'fx' }));
  bed('deep', S.chan.start + 0.3, S.chan.end); { const a = at('chan', 'n1'), b = at('chan', 'code'); hiss([[a, 0], [a + 0.5, 0.05], [b, 0.05], [b + 0.9, 0.012], [at('chan', 'more'), 0.012], [at('chan', 'more') + 3, 0.07], [at('chan', 'small'), 0]], { f0: 1700, q: 0.5, seed: 47 }); [50, 57, 62].forEach((m, i) => pluck(b + 0.5 + i * 0.09, m, 0.16, { bus: 'fx' })); }
  bed('few', S.wheel.start + 0.3, S.wheel.end); for (let i = 0; i < 25; i++) click(at('wheel', 'free') + 0.1 + i * 0.045, 0.09); bed('deeper', S.radar.start + 0.3, at('radar', 'saw')); bed('still', at('radar', 'saw'), S.radar.end); putput(at('radar', 'saw') + 0.5, 10, 0.052, 118, 0.09); bed('deep', S.radius.start + 0.3, S.radius.end);
  { const [a, b, c] = ['l1', 'l2', 'l3'].map((l) => at('layers', l) + 0.3); bed('work', S.layers.start + 0.3, S.layers.end, { g: 0.82 }); hiss([[S.layers.start + 0.4, 0], [S.layers.start + 1.2, 0.06], [a, 0.06], [a + 0.8, 0.036], [b, 0.036], [b + 0.8, 0.016], [c, 0.016], [c + 0.8, 0]], { f0: 1700, q: 0.5, seed: 43 }); }
  bed('few', S.found.start + 0.3, S.found.end); [[8, 'r1'], [9, 'r2'], [5, 'r3']].forEach(([n, k]) => dots(at('found', k) + 0.4, 0.085, same(n, 46).map((m, i) => m + (i % 3)), 0.12, { stop: 0.12, dark: 0.3 }));
  bed('deeper', S.learn.start + 0.3, S.learn.end); knock(at('learn', 'r4') + 0.3, false); for (let i = 0; i < 10; i++) click(at('learn', 'line') + 0.3 + i * 0.075, 0.12); knock(at('learn', 'r5') + 0.3, true);
  const flash = (t, g = 1) => { hiss([[t, 0], [t + 0.004, 0.22 * g], [t + 0.14, 0]], { f0: 5200, f1: 2600, q: 0.6, seed: 23 }); tone(t, 0.05, 2300, 0.05 * g, { to: 900, at: 0.002 }); }, jam = at('road', 'stuck'); bed('deep', S.road.start + 0.3, S.road.end); flash(at('road', 'flash')); for (const [d, l] of [[0.9, 0.16], [1.15, 0.4], [2.3, 0.3]]) for (const f of [349, 440]) tone(jam + d, l, f * (d > 2 ? 0.84 : 1), 0.035, { at: 0.012 }); for (let i = 0; i < 6; i++) flash(at('road', 'often') + 0.2 + i * 0.22, 0.55); flash(at('road', 'never') + 0.4, 0.3);          // a queue in front of the camera

  // ---------------------------------------------------------------- end: he pulls the cord, the light goes round, and the tune from the opening arrives
  const cord = at('wrong', 'nobody') - 1.05; bed('still', S.wrong.start + 0.3, at('wrong', 'never') - 0.2); thump(at('wrong', 'take') + 0.5); putput(cord, 13, 0.052, 118, 0.13); hiss(shape(cord - 0.12, 0.62, (k) => 0.09 * Math.sin(Math.PI * k)), { f0: 900, f1: 2100, q: 1.2, seed: 29 }); bed('still', at('wrong', 'we'), S.wrong.end); pluck(at('wrong', 'miss') + 0.6, 39, 0.35, { bus: 'fx', dark: 0.3 });
  bed('still', S.purpose.start + 0.3, at('purpose', 'sent')); for (let i = 0; i < 30; i++) pluck(at('purpose', 'n') + 0.2 + i * 0.045, 45, 0.09, { bus: 'fx', stop: 0.06, dark: 0.25, pan: (i / 29 - 0.5) * 0.9 }); bell(at('purpose', 'sent') + 0.1, 62, 0.05); bed('glad', at('purpose', 'sent') + 0.6, S.purpose.end); for (let i = 0; i < 30; i++) pluck(at('purpose', 'y') + 0.15 + i * 0.045, [57, 60, 62, 65, 69][i % 5] + 12 * Math.floor(i / 15), 0.1, { bus: 'fx', pan: (i / 29 - 0.5) * 0.9 }); [50, 57, 62, 66, 69].forEach((m, i) => pluck(at('purpose', 'dir') + 0.6 + i * 0.08, m, 0.2, { bus: 'fx' }));
  bed('few', S.asks.start + 0.3, at('asks', 'chart')); dots(at('asks', 'tr') + 0.6, 0.09, same(9, 62), 0.1, { stop: 0.12 }); dots(at('asks', 'pu') + 0.2, 0.07, same(15, 69), 0.1, { stop: 0.12 }); bed('glad', at('asks', 'chart'), S.asks.end);
  const down = at('close', 'k'), arrive = talk.at(-1)[1] + 0.55, again = arrive - 5 * BAR; surf(S.close.start, down + 1.4); bed('few', S.close.start + 0.3, down + 0.5); plunge(down, 0.8); bed('deep', down + 1.6, again); tune(again);
  hiss(shape(at('close', 'dead') + 0.5, 0.6, (k) => 0.16 * Math.sin(Math.PI * k) * (0.75 + 0.25 * Math.sin(k * 95)), 60), { f0: 2400, f1: 3600, q: 1.4, seed: 5 }); [62, 69, 74].forEach((m, i) => pluck(at('close', 'live') + 0.45 + i * 0.07, m, 0.2, { bus: 'fx' }));          // the title is struck out once more, and set right

  // every other cue plucks the thread, in the chord of the moment
  chords.sort((a, b) => a[0] - b[0]); for (const s of tl.scenes) Object.entries(s.cues).forEach(([c, d], i) => { if (c === '0' || OWN[s.id]?.includes(c)) return; const t = s.start + d, now = chords.findLast((x) => x[0] <= t)?.[1] || DM[0], m = now[1 + (i % (now.length - 1))]; pluck(t, m + (m < 62 ? 12 : 0), 0.13, { bus: 'fx', pan: (i % 3) * 0.2 - 0.2, thread: true }); });
  return out.filter((e) => e.t < tl.duration && (e.z === undefined || e.z > e.t)).sort((a, b) => a.t - b.t);
}

// The sounds that belong to one cue, for the stage: no music, no plucked thread, no noise that lasts. The times stay on the film's clock.
export function soundsOf(tl, events, id, name) {
  const s = tl.scenes.find((x) => x.id === id), d = s?.cues[name]; if (d === undefined) return []; const t0 = s.start + d - 0.02, t1 = Math.min(s.end, ...Object.values(s.cues).filter((x) => x > d + 0.001).map((x) => s.start + x - 0.02));
  return events.filter((e) => e.t >= t0 && e.t < t1 && (e.bus === 'fx' || e.k === 'hiss') && !e.thread && !(e.z - e.t > 5));
}

const AHEAD = 2.5;                       // seconds written into the audio clock in advance: a tab in the background wakes up once a second
export class Band {
  constructor(ctx, dest, events, from = 0) {
    this.ctx = ctx; this.events = events; this.from = from; this.base = ctx.currentTime - from; this.live = new Set(); const G = (v, ...to) => { const g = ctx.createGain(); g.gain.value = v; for (const x of to) g.connect(x); return g; };
    this.out = G(1, dest); this.room = ctx.createConvolver(); this.room.buffer = hall(ctx); this.room.connect(G(0.5, this.out)); this.fx = G(1, this.out, G(0.28, this.room)); this.music = G(1, this.out, G(0.5, this.room));
    this.music.gain.value = events.findLast((e) => e.k === 'duck' && e.t <= from)?.to ?? 1; this.i = events.findIndex((e) => e.t >= from); if (this.i < 0) this.i = events.length; for (const e of events.slice(0, this.i)) if ((e.k === 'pad' || e.k === 'hiss') && e.z > from + 0.1) this[e.k](e);
  }
  pump(until = this.ctx.currentTime - this.base + AHEAD) { while (this.i < this.events.length && this.events[this.i].t <= until) { const e = this.events[this.i++]; if (this.base + e.t > this.ctx.currentTime - 0.15) this[e.k](e); } }
  when(t) { return Math.max(this.ctx.currentTime, this.base + Math.max(t, this.from)); }
  run(n, t, z, offset) { n.start(t, offset); if (z) n.stop(z); this.live.add(n); n.onended = () => this.live.delete(n); }
  stop(fade = 0.08) { const c = this.ctx, g = this.out.gain, now = c.currentTime; this.i = this.events.length; g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + fade); for (const n of this.live) try { n.stop(now + fade + 0.02); } catch (e) { /* has ended */ } setTimeout(() => this.out.disconnect(), fade * 1000 + 120); }
  level(v) { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08); }
  duck(e) { this.music.gain.setTargetAtTime(e.to, this.when(e.t), e.tau); }
  pluck({ t, m, g, bus, pan = 0, rate = 1, bend, stop, dark = 0.45 }) {
    const c = this.ctx, n = c.createBufferSource(), v = c.createGain(), p = c.createStereoPanner(), a = this.when(t); n.buffer = string(c, m, dark); n.playbackRate.setValueAtTime(rate, a); if (bend) n.playbackRate.exponentialRampToValueAtTime(bend, a + 0.5);
    v.gain.value = g; if (stop) v.gain.setTargetAtTime(0, a + stop, 0.03); p.pan.value = pan; n.connect(v); v.connect(p); p.connect(this[bus]); this.run(n, a, stop ? a + stop + 0.3 : 0);
  }
  tone({ t, z, f, g, bus, at, to }) {
    const c = this.ctx, o = c.createOscillator(), v = c.createGain(), a = this.when(t), len = z - t; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, a + len); v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g, a + at); v.gain.setTargetAtTime(0, a + at, len / 3); o.connect(v); v.connect(this[bus]); this.run(o, a, a + len * 2.4 + 0.05);
  }
  pad({ t, z, notes, g, cut }) {
    const c = this.ctx, a = this.when(t), end = this.base + z, v = c.createGain(), f = c.createBiquadFilter(); if (end - a < 0.1) return; f.type = 'lowpass'; f.frequency.value = cut; v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g, a + Math.min(1.2, (end - a) / 2)); v.gain.setTargetAtTime(0, Math.max(a + Math.min(1.2, (end - a) / 2), end - 0.5), 0.35); f.connect(v); v.connect(this.music);
    notes.forEach((m, i) => { for (const d of [-6, 5]) { const o = c.createOscillator(); o.type = i ? 'sawtooth' : 'triangle'; o.frequency.value = hz(m); o.detune.value = d + i; o.connect(f); this.run(o, a, end + 1.6); } });
  }
  hiss({ t, z, env, type, f0, f1, q, pan, seed }) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(), p = c.createStereoPanner(), a = this.when(t), x = a - this.base, k = clamp((x - t) / (z - t)), i = Math.max(1, env.findIndex((e) => e[0] > x)), [t0, g0] = env[i - 1], [t1, g1] = env[i];
    n.buffer = noise(c); n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0 * (f1 / f0) ** k, a); f.frequency.exponentialRampToValueAtTime(f1, this.base + z); v.gain.setValueAtTime(g0 + (g1 - g0) * clamp((x - t0) / (t1 - t0)), a); for (const [u, g] of env.slice(i)) v.gain.linearRampToValueAtTime(g, this.base + u);
    p.pan.value = pan; n.connect(f); f.connect(v); v.connect(p); p.connect(this.fx); this.run(n, a, this.base + z, (seed * 0.37) % 3);
  }
}

// ------------------------------------------------------------------ raw material, computed once per audio context
const cache = new WeakMap(), once = (ctx, key, make) => { let m = cache.get(ctx); if (!m) cache.set(ctx, (m = new Map())); if (!m.has(key)) m.set(key, make()); return m.get(key); };
const noise = (ctx) => once(ctx, 'noise', () => { const n = Math.floor(ctx.sampleRate * 4), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0), r = rand(5); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return b; });
const hall = (ctx) => once(ctx, 'hall', () => { const sr = ctx.sampleRate, n = Math.floor(sr * 2.4), b = ctx.createBuffer(2, n, sr); for (const c of [0, 1]) { const x = b.getChannelData(c), r = rand(11 + c); let lp = 0; for (let i = 0; i < n; i++) { const e = Math.exp(-i / sr / 0.55); lp += (r() * 2 - 1 - lp) * (0.18 + 0.5 * e); x[i] = lp * e * Math.min(1, i / 300); } } return b; });
// Karplus and Strong, 1983: noise in a delay line that forgets its treble
const string = (ctx, m, dark = 0.45) => once(ctx, `${m}/${dark}`, () => {
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.8), b = ctx.createBuffer(1, n, sr), x = b.getChannelData(0), r = rand(77 + m), N = Math.round(sr / hz(m)), q = new Float32Array(N); let lp = 0, e = 0;
  for (let i = 0; i < N; i++) { lp += (r() * 2 - 1 - lp) * dark; q[i] = lp; e += lp * lp; } e = Math.sqrt(e / N) * 5; for (let i = 0; i < N; i++) q[i] /= e;
  for (let i = 0, j = 0; i < n; i++) { const k = (j + 1) % N, v = q[j]; q[j] = (v + q[k]) * 0.4988; x[i] = v * Math.min(1, i / 30) * Math.min(1, (n - i) / 5000); j = k; } return b;
});
