// The director: one camera, one take. Turns a moment in time into everything the renderer needs.
import { T, bar, BAR, BEAT, ORIGIN, PX, toWorld, DURATION, toPx } from './time.js';
import { lerp, sat, smooth, smoother, track, v3, noise2 } from './math.js';
import { Studio, ball, ballSoft } from './acts/studio.js';
import { Level, heroX, heroY } from './acts/level.js';
import { heroAt, headingAt, CAPE_STAND } from './acts/flight.js';

// a spline through keys whose points may move themselves (a function of time)
export function cameraTrack(keys) {
  const val = (k, t) => { const f = (x) => (typeof x === 'function' ? x(t) : x), p = f(k.p), a = f(k.a), s = k.s === undefined ? 1 : k.s; return [...p, ...a, k.fov || 40, k.up === undefined ? 1 : k.up, k.ap || 0, ...(k.f ? f(k.f) : a), s, k.roll || 0]; };
  return (t) => {
    const n = keys.length; let i = 0; while (i < n - 2 && t >= keys[i + 1].t) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(n - 1, i + 1)], k3 = keys[Math.min(n - 1, i + 2)], a = val(k0, t), b = val(k1, t), c = val(k2, t), d = val(k3, t), h = k2.t - k1.t || 1, u = sat((t - k1.t) / h), u2 = u * u, u3 = u2 * u;
    const h0 = k1.t - k0.t, h1 = k3.t - k2.t, o = b.map((_, j) => { const s = (c[j] - b[j]) / h; let m1 = h0 > 0 ? (((b[j] - a[j]) / h0) * h + s * h0) / (h + h0) : 0, m2 = h1 > 0 ? (((d[j] - c[j]) / h1) * h + s * h1) / (h + h1) : 0; if (k1.stop) m1 = 0; if (k2.stop) m2 = 0; return (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * h * m1 + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * h * m2; });
    return { p: o.slice(0, 3), a: o.slice(3, 6), fov: o[6], up: o[7], ap: o[8], f: o.slice(9, 12), s: o[12], roll: o[13] };
  };
}

// one day passes: the sun wanders from behind the stage to the far end of the valley
const SUN = track([[T.lift, [-0.75, 0.10, 0.62]], [T.level, [-0.55, 0.62, 0.58]], [T.split - BAR, [-0.30, 0.72, 0.60]], [T.split + BAR * 2, [0.52, 0.34, 0.66]], [T.swing + BAR * 2, [0.35, 0.62, 0.52]], [T.jump, [0.55, 0.52, 0.50]], [T.light + BAR * 2, [0.80, 0.30, 0.42]], [bar(62), [0.90, 0.17, 0.34]], [bar(68), [0.93, 0.125, 0.27]], [bar(72), [0.96, 0.075, 0.20]], [bar(74.6), [0.98, 0.046, 0.16]], [bar(77.6), [0.98, 0.040, 0.14]], [bar(79.6), [0.98, -0.02, 0.12]], [bar(81), [0.98, -0.08, 0.12]]], 'smooth');

// the way up: bar, ln(height in m), how far behind the lantern (as a part of the height)
const RISE = ((k) => (t) => k(t / BAR))(track([[74.9, [Math.log(2.6), 2.2]], [75.6, [Math.log(12), 1.5]], [76.5, [Math.log(120), 1.1]], [77.4, [Math.log(900), 0.75]], [78.2, [Math.log(4600), 0.30]], [79, [Math.log(26000), 0]], [79.8, [Math.log(260000), 0]], [80.6, [Math.log(3.4e6), 0]], [81.4, [Math.log(3e7), 0]], [82.3, [Math.log(2.2e8), 0]], [83, [Math.log(6e8), 0]]], 'smooth'));

export class Film {
  constructor(gl, world) {
    this.gl = gl; this.world = world; this.aspect = 16 / 9; this.studio = new Studio(gl); this.level = new Level(gl, this.studio.board);
    const hy = (t) => { let y = 0, n = 0; for (let i = -6; i <= 6; i++) { const k = Math.exp(-i * i / 18); y += heroY(t + i * 0.12) * k; n += k; } return y / n; }, H = (x, y, z) => (t) => [Math.max(0, heroX(t)) + x, hy(t) + y, z];
    const st = this.studio, run = (dt, y, w = 0) => (t) => { let q = [0, 0, 0], n = 0; for (let i = w ? -5 : 0; i <= (w ? 5 : 0); i++) { const k = Math.exp(-i * i / 10); q = v3.mad(q, st.runnerSoft(t + dt + i / 5 * w), k); n += k; } return [q[0] / n, y, q[2] / n]; }, W = (p) => (typeof p === 'function' ? (t) => toWorld(p(t)) : toWorld(p));
    const B = (p, k, o = [0, 0, 0]) => (t) => { const b = ballSoft(t); return [lerp(p[0], b[0], k) + o[0], p[1], lerp(p[2], b[2], k) + o[2]]; };
    this.keys = [
      { t: 0, p: [0, 460, 0.01], a: [0, 0, 0], fov: 6.6, up: 0, ap: 0.0 },
      { t: bar(3), p: [0, 460, 0.01], a: [0, 0, 0], fov: 6.6, up: 0, ap: 0.0, stop: 1 },
      { t: bar(4), p: [-12, 150, 60], a: [0, 0, 0], fov: 20, up: 0.6, ap: 0.1 },
      { t: bar(5), p: [-20, 17, 37], a: B([0, 1, 0], 0.3), fov: 40, ap: 0.25, f: ball },
      { t: bar(6.4), p: [-40, 4.6, 13], a: B([6, 1.5, 0], 0.55), fov: 40, ap: 0.28, f: ball },
      { t: bar(8.2), p: B([0, 9.5, 0], 0.6, [-7, 0, 25]), a: B([0, 0.5, 0], 0.85, [0, 0, -3]), fov: 46, ap: 0.16, f: ball },
      { t: bar(9.9), p: B([0, 5.2, 0], 0.55, [18, 0, 21]), a: B([0, 1.0, 0], 0.88), fov: 46, ap: 0.18, f: ball },
      { t: bar(11.4), p: [36, 9, 44], a: (t) => v3.mix([0, 6, 0], ballSoft(t, 0.4), 0.7), fov: 42, ap: 0.2 },
      { t: bar(12.5), p: [8, 34, 66], a: [0, 43, 0], fov: 40, ap: 0.15 },
      { t: bar(13.7), p: [-46, 52, 62], a: [0, 44, 0], fov: 42, ap: 0.12 },
      { t: bar(14.8), p: [-50, 26, 86], a: [0, 40, -8], fov: 44, ap: 0.08 },
      { t: bar(16), p: [-12, 5, 84], a: [0, 40, -12], fov: 48, ap: 0.08 },
      { t: bar(17.6), p: [30, 5, 60], a: [4, 40, -14], fov: 52, ap: 0.08 },
      { t: bar(19), p: [72, 26, 34], a: [2, 38, -14], fov: 46, ap: 0.08 },
      { t: bar(20.2), p: [58, 66, 78], a: [0, 10, 0], fov: 44, ap: 0.05 },
      { t: bar(21.4), p: [0, 128, 84], a: [0, 0, 4], fov: 44, ap: 0.08 },
      { t: bar(22.4), p: [-34, 60, 74], a: run(0.1, 1), fov: 46, ap: 0.12 },
      { t: bar(23.2), p: run(-0.9, 25, 0.9), a: run(0.2, 0, 0.35), fov: 52, ap: 0.1, f: run(0, 1) },
      { t: bar(24.2), p: run(-0.85, 17, 0.9), a: run(0.2, 0.5, 0.35), fov: 60, ap: 0.12, f: run(0, 1) },
      { t: bar(25.6), p: run(-0.85, 16, 0.9), a: run(0.2, 0.5, 0.35), fov: 62, ap: 0.12, f: run(0, 1) },
      { t: bar(26.7), p: run(-0.9, 40, 0.9), a: run(0.1, 0, 0.35), fov: 52, ap: 0.08 },
      { t: bar(28), p: [0, 150, 70], a: [0, 0, 2], fov: 44, ap: 0.05 },
      { t: bar(29.2), p: [-6, 66, 176], a: [2, 52, 0], fov: 41, ap: 0.08 },
      { t: bar(30.5), p: H(16, 34, 176), a: H(20, 34, 0), fov: 36, ap: 0.14, f: H(0, 0, 0) },
      { t: bar(33), p: H(10, 16, 122), a: H(16, 17, 0), fov: 36, ap: 0.2, f: H(0, 0, 0) },
      { t: bar(35.4), p: H(-54, 30, 92), a: H(22, 13, -8), fov: 38, ap: 0.24, f: H(0, 6, 0) },
      { t: bar(37.4), p: H(14, 11, 112), a: H(18, 16, 0), fov: 36, ap: 0.2, f: H(0, 6, 0) },
      { t: bar(39), p: H(22, 24, 134), a: H(18, 24, 0), fov: 38, ap: 0.16, f: H(0, 6, 0) },
      { t: bar(41), p: H(60, 26, 88), a: H(6, 18, -8), fov: 40, ap: 0.2, f: H(0, 6, 0) },
      { t: bar(42.8), p: H(10, 9, 84), a: H(12, 15, -4), fov: 40, ap: 0.2, f: H(0, 6, 0) },
      { t: bar(44.2), p: H(-34, 24, 78), a: H(20, 14, -4), fov: 44, ap: 0.16, f: H(0, 6, 0) },
      { t: bar(45.4), p: H(-66, 24, 40), a: H(50, 14, -2), fov: 50, ap: 0.12, f: H(0, 6, 0) },
    ].map((k) => ({ ...k, p: W(k.p), a: W(k.a), f: k.f ? W(k.f) : undefined }));
    // from here on the camera flies in the hero's own frame: behind, to the right, up (metres)
    const G = (b, r, u) => (t) => { const h = heroAt(t), d = headingAt(t); return [h[0] - d.f[0] * b + d.r[0] * r, h[1] + u, h[2] - d.f[2] * b + d.r[2] * r]; }, F = G(0, 0, 1);
    this.keys.push(
      { t: bar(46.6), p: G(8.5, 2.2, 5.6), a: G(-9, -1.0, 0.6), fov: 58, ap: 0.04, f: F },
      { t: bar(48.2), p: G(9.5, -5.0, 7.0), a: G(-14, 1.2, -0.6), fov: 60, ap: 0.02, f: F },
      { t: bar(49.8), p: G(8.5, 5.5, 3.4), a: G(-9, -1.6, 1.6), fov: 60, ap: 0.02, f: F },
      { t: bar(51.2), p: G(7.5, 2.4, 4.6), a: G(-9, -0.4, 0.2), fov: 62, ap: 0.02, f: F },
      { t: bar(52.5), p: G(7.0, 2.2, 6.4), a: G(-6, 0, -3.4), fov: 66, ap: 0.02, f: F },
      { t: bar(53.8), p: G(8.5, -3.6, 1.2), a: G(-12, 0, 1.0), fov: 62, ap: 0.03, f: F },
      { t: bar(55.4), p: G(2.0, 8.0, 0.6), a: G(-3, 0, 1.2), fov: 54, ap: 0.05, f: F },
      { t: bar(57.2), p: G(9.5, 3.5, 2.6), a: G(-14, -2, 0.6), fov: 58, ap: 0.03, f: F },
      { t: bar(59.2), p: G(10.5, -4.0, 3.4), a: G(-14, 1, 0.2), fov: 58, ap: 0.03, f: F },
      { t: bar(61.4), p: G(8, 4.8, 2.2), a: G(-10, -1, 1.2), fov: 56, ap: 0.04, f: F },
      { t: bar(63.2), p: G(6.5, 3.4, 0.4), a: G(-9, -0.6, 1.8), fov: 58, ap: 0.05, f: F },
      { t: bar(64.8), p: G(8.5, 1.4, 1.2), a: G(-12, 0, 2.6), fov: 62, ap: 0.03, f: F },
      { t: bar(66.4), p: G(7, -2.4, 0.2), a: G(-10, 0.5, 1.6), fov: 58, ap: 0.05, f: F },
      { t: bar(67.6), p: G(6.5, 3.6, -0.6), a: G(-7, -0.8, 1.6), fov: 56, ap: 0.06, f: F },
      { t: bar(69.2), p: G(11, 3.0, 3.8), a: G(-14, -1, 0), fov: 56, ap: 0.03, f: F },
      { t: bar(71), p: G(12, -5.0, 2.0), a: G(-16, 1, 0.8), fov: 54, ap: 0.03, f: F },
      { t: bar(72.6), p: G(9, 6.0, 2.6), a: G(-10, -2, 0.8), fov: 54, ap: 0.03, f: F },
      { t: bar(73.9), p: G(7.4, 2.2, 2.3), a: G(-20, 0.4, 2.6), fov: 50, ap: 0.03, f: F },
      { t: bar(75), p: G(6.0, 1.6, 2.0), a: G(-20, 0.2, 2.9), fov: 50, ap: 0.03, f: F },
    );
    this.path = cameraTrack(this.keys);
  }
  // up: the height grows by a constant factor per bar, the lantern stays in the middle of the picture
  ascent(t) {
    const h = RISE(t), alt = Math.exp(h[0]), k = smooth(74.9, 76.6, t / BAR), base = this.shot(t), L = v3.add(CAPE_STAND, [0, 1.6, 0]), p = [L[0] - alt * h[1], L[1] + alt, L[2] - alt * h[1] * 0.12]; const pos = v3.mix(base.p, p, smooth(74.9, 75.9, t / BAR)), look = v3.norm(v3.mix(v3.norm(v3.sub(base.at, pos)), v3.norm(v3.sub(L, pos)), k)); 
    return { pos, at: v3.add(pos, look), up: ((s) => v3.norm([s, 1.001 - s, s * 0.12]))(smooth(0.6, 0.99, -look[1])), fov: lerp(50, 46, k) * Math.PI / 180, near: Math.min(400, Math.max(0.4, alt * 0.02)), far: 60000, ap: 0.03 * (1 - k), focus: v3.dist(pos, L), alt };
  }
  // the planned path plus a hand that is never quite still, and never below the grass
  shot(t) {
    const c = this.path(t), d = v3.dist(c.p, c.a), sh = 0.0009 * d * (c.up > 0.5 ? 1 : 0), n = (k) => noise2(t * 0.35, k * 7.7, 3) * sh; const at = v3.add(c.a, [n(1), n(2), n(3)]);
    if (t > T.poly && this.world) { const g = Math.max(0.35, this.world.island.at(c.p[0], c.p[2])) + 1.3, d = c.p[1] - g, w = 0.8; c.p[1] = g + (d > 4 * w ? d : w * Math.log(1 + Math.exp(d / w))); }
    c.at = at; return c;
  }
  camera(t) {
    if (t > bar(74.9)) return this.ascent(t); const c = this.shot(t), at = c.at;
    const f = v3.norm(v3.sub(at, c.p)); let up = c.up < 0.999 ? v3.norm(v3.mix([0, 0, -1], [0, 1, 0], sat(c.up))) : [0, 1, 0]; if (c.roll) { const r = v3.norm(v3.cross(f, up)); up = v3.norm(v3.mad(up, r, Math.tan(c.roll))); }
    return { pos: c.p, at, up, fov: c.fov * Math.PI / 180, near: t < T.swing + BAR ? 0.06 : 0.4, far: t < T.swing ? 900 : 30000, ap: c.ap, focus: v3.dist(c.p, c.f) };
  }
  outdoors(t) {
    const b = t / BAR, new_ = smooth(52.8, 56, b), o = { u_waterY: lerp(ORIGIN[1], 0, smoother(44.2, 47.4, b)), u_waterStyle: 1 - smooth(53, 55.4, b), u_skyFlat: 1 - smooth(53.2, 56.4, b), u_flat: lerp(0.22, 0, new_), u_apMix: smooth(53.5, 57, b), u_land: smooth(52, 54, b), u_sunDisc: smooth(54, 56, b), u_rippleAmp: 0.30, u_cloudShade: 0.5 * smooth(56, 60, b), u_cloudOn: smooth(54.5, 57, b) };
    const p90 = smooth(44, 46.6, b); o.u_skyA = v3.mix([0.06, 0.05, 0.30], [0.05, 0.22, 0.85], p90); o.u_skyB = v3.mix([1.35, 0.55, 0.32], [0.46, 0.76, 1.08], p90); o.u_waterC = v3.mix([0.05, 0.06, 0.14], v3.mix([0.05, 0.22, 0.40], [0.010, 0.045, 0.060], new_), p90); o.u_ambFlat = v3.mix([0.42, 0.34, 0.46], [0.36, 0.42, 0.52], p90);
    const far = lerp(1150, 30000, Math.pow(smooth(52.4, 57, b), 3)); o.u_fog = new_ < 1 ? [far * lerp(0.42, 0.16, smooth(52, 53, b)), far] : [0, 0]; o.u_fogC = o.u_skyB; o.u_bands = lerp(26, 0, 0);
    const px = smooth(45.4, 46.4, b) * (1 - smooth(55.4, 55.41, b)); o.u_pix = px > 0 ? (b < 46.4 ? Math.round(lerp(720, 240, px) / 24) * 24 : b < 52.8 ? 240 : b < 53.8 ? 360 : b < 54.8 ? 540 : 0) : 0; o.u_levels = b < 46 || b > 54.8 ? 0 : b < 52.8 ? 31 : 63; o.u_blurK = 0.22 * smooth(55, 57, b); o.u_hazeL = 0; o.u_rays = 0.26 * smooth(56, 59, b) * (1 - smooth(75.2, 76.2, b)); o.u_raysC = v3.mix([1.0, 0.86, 0.66], [1.0, 0.56, 0.26], smooth(60, 73, b)); o.u_exposure = lerp(1.32, lerp(1.15, 2.0, new_) * lerp(1, 1.9, smooth(73.5, 77, b)), p90);
    return o;
  }
  // one night passes over the planet while it shrinks: dusk, city lights, morning
  planet(t, cam) {
    const b = t / BAR, R = 6360, h = cam.alt / 1000, S = SUN(t), th = Math.atan2(S[1], S[0]) - 4.25 * smoother(78.6, 81.4, b), l = Math.hypot(S[0], S[1]), f = v3.norm(v3.sub(cam.at, cam.pos)), r = v3.norm(v3.cross(f, cam.up)), u = v3.cross(r, f), k = Math.tan(cam.fov / 2), c = 1 - smooth(200, 3000, h), d = 1 - smooth(30, 120, h);
    return { u_sun: v3.norm([Math.cos(th) * l, Math.sin(th) * l, S[2] + 0.3 * smooth(79, 81, b)]), u_ro: [CAPE_STAND[0] / 1000 * c + (cam.pos[0] - CAPE_STAND[0]) / 1000 * d, R + h, CAPE_STAND[2] / 1000 * c + (cam.pos[2] - CAPE_STAND[2]) / 1000 * d], u_height: h, u_az: f, u_ax: v3.mul(r, k * this.aspect), u_ay: v3.mul(u, k), u_white: smoother(81.7, 82.5, b), u_glow: 1 - smooth(80, 81, b) };
  }
  // what the island looks like in each era, from coloured blocks to today
  land(t) {
    if (t < T.swing - BAR * 0.5) return null; const d = this.world.island, beats = (t - T.jump) / BAR;
    const lod = t < T.jump ? 5 : 5 - [0.8, 1.8, 2.8, 3.8, 4.8].reduce((a, b) => a + smooth(b - 0.35, b + 0.1, beats), 0);
    return { blocks: t < bar(50.2), rise: [T.swing - BAR * 0.2, 0.0016, 1.5, 0.35], tilt: [bar(48.4), 0.0011, 0.9, 0.4], mid: [-985, 0], land: 7000, retro: 1 - smooth(1.6, 4.2, beats), lod, facet: 1 - smooth(1.8, 4.0, beats), trees: t < bar(47) ? 0 : lerp(0.12, 1, Math.pow(smooth(0, 5, beats), 2)), grass: smooth(4.5, 6, beats), glow: smooth(bar(66), bar(73), t) };
  }
  state(t, dt = 1 / 60) {
    const tp = t - dt, cam = this.camera(t), st = t < T.level ? this.studio.update(t, tp) : { sets: [], lights: [], lfY: 0 }, lv = t > T.lift + BAR ? this.level.update(t, tp, t < T.poly ? 'cubes' : 'mesh') : { sets: [], lights: [] };
    const day = smooth(T.lift + BAR * 0.35, T.level + BAR * 0.2, t), late = smooth(T.split, T.split + BAR * 1.2, t), u = {
      u_sun: v3.norm(SUN(t)), u_sunI: v3.mix([5, 5, 5], [6.4, 5.6, 4.9], late), u_sunOn: day, u_flat: 0.35 * (1 - late * 0.6), u_land: 0, u_cloudShade: 0, u_ambFlat: v3.mix([0.34, 0.42, 0.60], [0.42, 0.34, 0.46], late), u_ground: [0.1, 0.1, 0.1], u_haze: 1,
      u_studio: smooth(bar(3), bar(4.5), t) * 0.9 * (1 - day), u_lfOn: 1 - day, u_waterY: ORIGIN[1], u_plane: 1, u_floor: 1 - day, u_waterC: v3.mix([0.02, 0.10, 0.22], [0.05, 0.06, 0.14], late), u_waterStyle: 0, u_rippleAmp: 0.30, u_apMix: 0, u_skyFlat: 1, u_bands: lerp(9, 26, smooth(T.split, T.split + BAR, t)), u_skyA: v3.mul(v3.mix([0.045, 0.20, 0.85], [0.06, 0.05, 0.30], late), day), u_skyB: v3.mul(v3.mix([0.30, 0.66, 1.05], [1.35, 0.55, 0.32], late), day), u_fogC: [0, 0, 0], u_fog: [0, 0], u_cloudOn: 0, u_star: 0, u_sunDisc: 0, u_space: 0,
      u_hazeL: lerp(0.0007, 0.0035, smooth(bar(12), bar(14), t)), u_bevel: 0.13, u_aoR: [0.09, 1.2], u_lens: [cam.focus, cam.ap],
      u_exposure: 1 + 0.32 * day, u_bloom: 0.10, u_grain: 0.035, u_pix: 0, u_levels: 0, u_vig: 0.55, u_blurK: 0.6, u_fade: 1, u_sat: 1.18 + 0.22 * day * (1 - smooth(bar(52.5), bar(56), t)), u_contrast: 1.12 + 0.10 * day * (1 - smooth(bar(52.5), bar(56), t)), u_rays: 0, u_raysC: [0, 0, 0], u_ca: 0.006, u_scan: 0, u_tint: [1, 1, 1],
    };
    const land = this.land(t); if (land) Object.assign(u, this.outdoors(t));
    const lamps = land && t > T.poly ? this.world.lamps(t, land.glow) : null, near = lamps ? lamps.filter((l) => v3.len(l.light) > 0.01).sort((a, b) => v3.dist(a.p, cam.pos) - v3.dist(b.p, cam.pos)).slice(0, 12).map((l) => [toPx(l.p), l.r / PX, l.light]) : [];
    const O = ORIGIN, ls = [...st.lights, ...lv.lights, ...near].slice(0, 12); u.u_npl = ls.length; u.u_pl = new Float32Array(48); u.u_plc = new Float32Array(36); ls.forEach(([p, r, c], i) => { u.u_pl.set([...toWorld(p), r * PX], i * 4); u.u_plc.set(c, i * 3); });
    u.u_lf = [O[0], O[2], 26, O[1] + st.lfY * PX];
    let planet = null; const b = t / BAR; if (cam.alt > 2000) { u.u_space = smooth(9000, 17000, cam.alt); planet = this.planet(t, cam); u.u_fade = 1; if (b > 81) { u.u_pix = b < 81.25 ? 540 : b < 81.5 ? 270 : b < 81.75 ? 135 : b < 82.25 ? 87 : 43; u.u_levels = b < 81.5 ? 63 : 31; } u.u_exposure = lerp(u.u_exposure, lerp(3.4, 1.5, smooth(80.1, 80.9, b)), u.u_space); u.u_bloom = lerp(u.u_bloom, 0, smooth(81, 82.2, b)); u.u_grain *= 1 - smooth(82, 82.5, b); u.u_blurK = 0; u.u_star = 1.4 * smooth(79.2, 80.4, b) * (1 - smooth(81, 81.5, b)); }
    const gone = u.u_space >= 1;
    return { t, cam, u, planet, blend: planet ? 0.25 : undefined, sets: [...st.sets, ...lv.sets], model: [...O, PX], land: gone ? null : land, lamps: gone ? null : lamps, mirror: t < bar(44.6), focus: land ? { p: v3.add(heroAt(t), [18, 0, 0]), r: 48 } : lv.hero ? { p: toWorld([lv.hero[0] + 20, 24, -20]), r: 22 } : { p: O, r: 12 } };
  }
}
