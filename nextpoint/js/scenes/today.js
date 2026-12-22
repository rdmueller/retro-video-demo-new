// Today: every pixel the display has. The camera walks up to them, plays the rally with them and
// then rises until the world is flat again.
import { bar, BAR, B } from '../time.js';
import { m4, v3, lerp, sat, smooth, smoother, track, noise2 } from '../../../resolution/js/math.js';
import { cameraTrack } from '../../../resolution/js/film.js';
import { CENTRE, M } from '../valley.js';
import { LAST } from './tennis.js';

const SUN = track([[60, [0.985, 0.150, 0.06]], [64, [0.99, 0.118, 0.04]], [68, [0.995, 0.082, 0.03]], [71, [1, 0.052, 0.02]], [73.6, [1, 0.026, 0.01]], [75.4, [1, -0.004, 0]], [77.4, [1, -0.055, 0]], [80, [1, -0.11, 0]]].map(([b, v]) => [bar(b), v]), 'smooth');
// how far up or down the court one of them is, without the haste
const drift = (s, t) => { let v = 0, n = 0; for (let i = -6; i <= 6; i++) { const k = Math.exp(-i * i / 14); v += LAST.paddle(s, t + i * 0.2, 0.25) * k; n += k; } return -(v / n - 120) * M; };
const V = (x, y, z) => [CENTRE[0] + x, CENTRE[1] + y, CENTRE[2] + z];

export class Today {
  constructor(world) {
    this.world = world; const ball = (t) => world.actors.ball(t), her = (x, y, z) => (t) => V(drift(1, t) + x, y, 8.5 + z), him = (x, y, z) => (t) => V(drift(-1, t) + x, y, -8.5 + z), over = (q, k, o) => (t) => v3.add(v3.mix(q(t), ball(t), k), o);
    this.path = cameraTrack([
      { t: bar(61), p: V(-10.4, 1.9, 6.6), a: V(1, 1.9, 0.2), fov: 36, ap: 0.05, f: V(1.1, 1.3, -0.85) },
      { t: bar(62.4), p: V(-9.6, 1.9, 6.0), a: V(1, 1.9, 0.0), fov: 36, ap: 0.05, f: V(1.1, 1.3, -0.85) },
      { t: bar(64.4), p: V(-4.6, 1.62, 1.5), a: V(1, 1.52, -0.05), fov: 36, ap: 0.035, f: V(1, 1.4, 0) },
      { t: bar(66.4), p: V(-4.1, 1.55, -0.15), a: V(1, 1.48, 0.0), fov: 37, ap: 0.035, f: V(1, 1.4, 0) },
      { t: bar(67.8), p: V(-5.6, 1.75, -0.4), a: V(0.4, 1.4, 0), fov: 40, ap: 0.03, f: V(0, 1.2, 0) },
      { t: bar(69.4), p: V(-16.4, 3.4, 0.4), a: V(1.5, 1.9, 0), fov: 46, ap: 0.01 },
      { t: bar(70.6), p: V(-16.2, 3.2, 0.7), a: V(1.5, 1.9, 0), fov: 46, ap: 0.01 },
      { t: bar(71.8), p: her(-6.4, 1.45, -4.6), a: over(her(0, 1.35, -1.5), 0.10, [0, 0, 0]), fov: 38, ap: 0.02, f: her(0, 1.2, 0) },
      { t: bar(72.45), p: her(-6.0, 1.42, -4.2), a: over(her(0, 1.35, -1.5), 0.10, [0, 0, 0]), fov: 38, ap: 0.02, f: her(0, 1.2, 0) },
      { t: bar(73.1), p: V(-10.0, 1.9, 0), a: V(0, 1.5, 0), fov: 44, ap: 0.015, f: ball },
      { t: bar(73.7), p: him(-6.2, 1.45, 4.4), a: over(him(0, 1.35, 1.5), 0.10, [0, 0, 0]), fov: 38, ap: 0.02, f: him(0, 1.2, 0) },
      { t: bar(74.35), p: him(-6.6, 1.5, 4.6), a: over(him(0, 1.35, 1.6), 0.10, [0, 0, 0]), fov: 38, ap: 0.02, f: him(0, 1.2, 0) },
      { t: bar(75.4), p: V(-17.0, 4.6, 0.4), a: V(1.2, 1.2, 0), fov: 46, ap: 0.0 },
      { t: bar(76.4), p: V(-16.5, 6.8, 0), a: V(0, 0, 0), fov: 46, ap: 0.0 },
    ]);
  }
  // from 75 on: the camera climbs, steps back and zooms in at the same time, until nothing has depth.
  // box: where the picture of 1972 will sit on the stage, as parts of its height
  crane(t, frame) {
    const b = t / BAR, e = lerp(0.36, Math.PI / 2, smoother(75.2, 78.6, b)), k = smoother(75.6, 78.8, b), full = 240 * M / frame.h, vis = lerp(Math.max(13.6, 19.6 / frame.aspect), full, k), fov = Math.exp(lerp(Math.log(46), Math.log(7.4), k)) * Math.PI / 180, D = vis / 2 / Math.tan(fov / 2), f = [Math.cos(e), -Math.sin(e), 0], up = [Math.sin(e), Math.cos(e), 0], at = v3.add(V(0.5 * (1 - k), 0.9 * (1 - k) + 0.6 * k, 0), v3.mul(up, (frame.y - 0.5) * full * k)); return { pos: v3.mad(at, f, -D), at, up, fov, near: Math.max(0.1, D * 0.2), far: 30000, ap: 0, focus: D };
  }
  camera(t, frame) { const c = this.move(t, frame), k = Math.max(1, 1.5 / frame.aspect) - 1, q = t / BAR; return k > 0 ? { ...c, fov: 2 * Math.atan(Math.tan(c.fov / 2) * (1 + k * (1 - smooth(75, 76.2, q)))) } : c; }
  move(t, frame) {
    const c = this.path(t), b = t / BAR, d = v3.dist(c.p, c.a), n = (k) => noise2(t * 0.35, k * 7.7, 3) * 0.0011 * d, A = { pos: c.p, at: v3.add(c.a, [n(1), n(2), n(3)]), up: [0, 1, 0], fov: c.fov * Math.PI / 180, near: 0.1, far: 30000, ap: c.ap, focus: v3.dist(c.p, c.f) }; const g = this.world.island.at(A.pos[0], A.pos[2]) + 1.45; if (A.pos[1] < g) A.pos = [A.pos[0], g, A.pos[2]];
    const k = smoother(75, 76.2, b); if (k <= 0) return A; const Z = this.crane(t, frame); if (k >= 1) return Z; const fa = v3.norm(v3.sub(A.at, A.pos)), fz = v3.norm(v3.sub(Z.at, Z.pos)), pos = v3.mix(A.pos, Z.pos, k); return { ...Z, pos, at: v3.add(pos, v3.norm(v3.mix(fa, fz, k))), up: v3.norm(v3.mix(A.up, Z.up, k)), fov: lerp(A.fov, Z.fov, k), near: 0.1 };
  }
  state(t, frame) {
    const b = t / BAR, W = this.world, cam = this.camera(t, frame), night = smooth(72.6, 77, b), S = SUN(t), lamps = W.lamps(t, night), flat = smooth(77.6, 79.4, b);
    const u = {
      u_sun: v3.norm(S), u_sunI: [6.4, 5.6, 4.9], u_sunOn: 1, u_flat: 0, u_land: 1, u_cloudShade: 0.5, u_ambFlat: [0.36, 0.42, 0.52], u_ground: [0.1, 0.1, 0.1], u_haze: 1, u_studio: 0, u_lfOn: 0, u_lf: [0, 0, 26, 0], u_waterY: 0, u_plane: 1, u_floor: 0, u_waterC: [0.010, 0.045, 0.060], u_waterStyle: 0, u_rippleAmp: 0.30, u_apMix: 1, u_skyFlat: 0, u_bands: 0, u_skyA: [0.05, 0.22, 0.85], u_skyB: [0.46, 0.76, 1.08], u_fogC: [0.46, 0.76, 1.08], u_fog: [0, 0], u_cloudOn: 1 - smooth(77.2, 77.8, b), u_star: 0, u_sunDisc: 1, u_space: 0,
      u_hazeL: 0, u_bevel: 0.13, u_aoR: [0.09, 1.2], u_lens: [cam.focus, cam.ap], u_exposure: lerp(1.75, 3.2, smooth(66, 74.6, b)) * lerp(1, 1.6, smooth(75.2, 77.2, b)) * lerp(1, 0.535, smooth(77.4, 79.2, b)), u_bloom: lerp(0.09, 0.05, flat), u_grain: 0.03 * (1 - flat), u_pix: 0, u_levels: 0, u_vig: 0.5 * (1 - flat), u_blurK: 0.22 * (1 - flat), u_fade: 1, u_sat: lerp(1.16, 0.84, smooth(73.8, 75.4, b)), u_contrast: lerp(1.10, 1.25, flat), u_rays: 0.24 * (1 - smooth(74, 75.6, b)), u_raysC: v3.mix([1.0, 0.72, 0.42], [1.0, 0.50, 0.24], smooth(62, 73, b)), u_ca: 0.005 * (1 - flat), u_scan: 0, u_tint: [1, 1, 1],
    };
    const lens = 0.5 / Math.tan(cam.fov / 2); for (const l of lamps) l.s *= lens; lamps[0].p = v3.add(lamps[0].p, v3.mul(v3.norm(v3.sub(cam.pos, lamps[0].p)), 0.24)); const near = lamps.filter((l) => v3.len(l.light) > 0.01).slice(0, 12); u.u_npl = near.length; u.u_pl = new Float32Array(48); u.u_plc = new Float32Array(36); near.forEach((l, i) => { u.u_pl.set([...l.p, l.r], i * 4); u.u_plc.set(l.light, i * 3); });
    return { t, cam, u, planet: null, sets: [], model: [-1200, 230, 0, 0.125], land: { blocks: false, rise: [0, 0, 1, 0], tilt: [0, 0, 1, 0], mid: [-985, 0], land: 7000, retro: 0, lod: 0, facet: 0, trees: 1, grass: 1, glow: night }, lamps, mirror: false, focus: { p: v3.add(CENTRE, [0, 1, 0]), r: 15 } };
  }
  // the ball on the stage, 0 … 1
  ball(t, frame) {
    const aspect = frame.aspect, c = this.camera(t, frame), VP = m4.mul(m4.persp(c.fov, aspect, c.near, c.far), m4.look(c.pos, c.at, c.up)), p = this.world.actors.ball(t), q = m4.point(VP, p), w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [q[0] / w * 0.5 + 0.5, 0.5 - q[1] / w * 0.5]; }
}
