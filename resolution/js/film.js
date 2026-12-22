// The director: one camera, one take. Turns a moment in time into everything the renderer needs.
import { T, bar, BAR, BEAT, ORIGIN, PX, toWorld, DURATION } from './time.js';
import { lerp, sat, smooth, smoother, track, v3, noise2 } from './math.js';
import { Studio, ball, ballSoft } from './acts/studio.js';
import { Level, heroX, heroY } from './acts/level.js';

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
const SUN = track([[T.lift, [-0.75, 0.10, 0.62]], [T.level, [-0.55, 0.62, 0.58]], [T.split - BAR, [-0.30, 0.72, 0.60]], [T.split + BAR * 2, [0.52, 0.34, 0.66]], [T.swing + BAR * 2, [0.55, 0.50, 0.45]]], 'smooth');

export class Film {
  constructor(gl, world) {
    this.gl = gl; this.world = world; this.studio = new Studio(gl); this.level = new Level(gl, this.studio.board);
    const hy = (t) => { let y = 0, n = 0; for (let i = -6; i <= 6; i++) { const k = Math.exp(-i * i / 18); y += heroY(t + i * 0.12) * k; n += k; } return y / n; }, H = (x, y, z) => (t) => [Math.max(0, heroX(t)) + x, hy(t) + y, z];
    const st = this.studio, run = (dt, y) => (t) => { const p = st.runnerSoft(t + dt); return [p[0], y, p[2]]; }, W = (p) => (typeof p === 'function' ? (t) => toWorld(p(t)) : toWorld(p));
    const B = (p, k, o = [0, 0, 0]) => (t) => { const b = ballSoft(t); return [lerp(p[0], b[0], k) + o[0], p[1], lerp(p[2], b[2], k) + o[2]]; };
    this.keys = [
      { t: 0, p: [0, 460, 0.01], a: [0, 0, 0], fov: 6.6, up: 0, ap: 0.0 },
      { t: bar(3), p: [0, 460, 0.01], a: [0, 0, 0], fov: 6.6, up: 0, ap: 0.0, stop: 1 },
      { t: bar(4), p: [-12, 150, 60], a: [0, 0, 0], fov: 20, up: 0.6, ap: 0.1 },
      { t: bar(5), p: [-20, 17, 37], a: B([0, 1, 0], 0.3), fov: 40, ap: 0.25, f: ball },
      { t: bar(6.4), p: [-40, 4.6, 13], a: B([6, 1.5, 0], 0.4), fov: 40, ap: 0.32, f: ball },
      { t: bar(8.2), p: B([-8, 2.6, 23], 0.45), a: B([0, 1.7, -4], 0.75), fov: 40, ap: 0.32, f: ball },
      { t: bar(9.9), p: B([33, 3.2, 15], 0.2), a: B([0, 1.6, 0], 0.6), fov: 42, ap: 0.32, f: ball },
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
      { t: bar(23.2), p: run(-0.85, 13), a: run(0.25, 1), fov: 56, ap: 0.1, f: run(0, 1) },
      { t: bar(24.2), p: run(-0.72, 8.2), a: run(0.35, 1.2), fov: 62, ap: 0.12, f: run(0, 1) },
      { t: bar(25.6), p: run(-0.72, 7.6), a: run(0.35, 1.4), fov: 64, ap: 0.12, f: run(0, 1) },
      { t: bar(26.7), p: run(-0.9, 34), a: run(0.1, 0), fov: 54, up: 1, ap: 0.08 },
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
      { t: bar(46.6), p: H(-54, 22, 4), a: H(70, 14, 0), fov: 56, ap: 0.06, f: H(0, 6, 0) },
    ].map((k) => ({ ...k, p: W(k.p), a: W(k.a), f: k.f ? W(k.f) : undefined }));
    this.path = cameraTrack(this.keys);
  }
  camera(t) {
    const c = this.path(t), d = v3.dist(c.p, c.a), sh = 0.0009 * d * (c.up > 0.5 ? 1 : 0), n = (k) => noise2(t * 0.35, k * 7.7, 3) * sh; const at = v3.add(c.a, [n(1), n(2), n(3)]);
    const f = v3.norm(v3.sub(at, c.p)); let up = c.up < 0.999 ? v3.norm(v3.mix([0, 0, -1], [0, 1, 0], sat(c.up))) : [0, 1, 0]; if (c.roll) { const r = v3.norm(v3.cross(f, up)); up = v3.norm(v3.mad(up, r, Math.tan(c.roll))); }
    return { pos: c.p, at, up, fov: c.fov * Math.PI / 180, near: 0.06, far: 900, ap: c.ap, focus: v3.dist(c.p, c.f) };
  }
  state(t, dt = 1 / 60) {
    const tp = t - dt, cam = this.camera(t), st = t < T.level ? this.studio.update(t, tp) : { sets: [], lights: [], lfY: 0 }, lv = t > T.lift + BAR ? this.level.update(t, tp, 'cubes') : { sets: [], lights: [] };
    const day = smooth(T.lift + BAR * 0.35, T.level + BAR * 0.2, t), late = smooth(T.split, T.split + BAR * 1.2, t), u = {
      u_sun: v3.norm(SUN(t)), u_sunI: v3.mix([5, 5, 5], [6.4, 5.6, 4.9], late), u_sunOn: day, u_flat: 0.35 * (1 - late * 0.6), u_land: 0, u_cloudShade: 0, u_ambFlat: v3.mix([0.34, 0.42, 0.60], [0.42, 0.34, 0.46], late), u_ground: [0.1, 0.1, 0.1], u_haze: 1,
      u_studio: smooth(bar(3), bar(4.5), t) * 0.9 * (1 - day), u_lfOn: 1 - day, u_waterY: ORIGIN[1], u_plane: 1, u_floor: 1 - day, u_waterC: v3.mix([0.02, 0.10, 0.22], [0.05, 0.06, 0.14], late), u_waterStyle: 0, u_rippleAmp: 0.30, u_apMix: 0, u_skyFlat: 1, u_bands: lerp(9, 26, smooth(T.split, T.split + BAR, t)), u_skyA: v3.mul(v3.mix([0.045, 0.20, 0.85], [0.06, 0.05, 0.30], late), day), u_skyB: v3.mul(v3.mix([0.30, 0.66, 1.05], [1.35, 0.55, 0.32], late), day), u_fogC: [0, 0, 0], u_fog: [0, 0], u_cloudOn: 0, u_star: 0, u_sunDisc: 0, u_space: 0,
      u_hazeL: lerp(0.0007, 0.0035, smooth(bar(12), bar(14), t)), u_bevel: 0.13, u_aoR: [0.09, 1.2], u_lens: [cam.focus, cam.ap],
      u_exposure: 1.0, u_bloom: 0.10, u_grain: 0.035, u_pix: 0, u_levels: 0, u_vig: 0.55, u_blurK: 0.6, u_fade: 1, u_sat: 1.18, u_contrast: 1.12, u_rays: 0, u_raysC: [0, 0, 0], u_ca: 0.006, u_scan: 0, u_tint: [1, 1, 1],
    };
    const O = ORIGIN, ls = [...st.lights, ...lv.lights].slice(0, 12); u.u_npl = ls.length; u.u_pl = new Float32Array(48); u.u_plc = new Float32Array(36); ls.forEach(([p, r, c], i) => { u.u_pl.set([...toWorld(p), r * PX], i * 4); u.u_plc.set(c, i * 3); });
    u.u_lf = [O[0], O[2], 26, O[1] + st.lfY * PX];
    return { t, cam, u, sets: [...st.sets, ...lv.sets], model: [...O, PX], mirror: true, focus: lv.hero ? { p: toWorld([lv.hero[0] + 20, 24, -20]), r: 22 } : { p: O, r: 12 } };
  }
}
