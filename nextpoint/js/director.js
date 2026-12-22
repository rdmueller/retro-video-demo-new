// Which picture is on the screen, how the set behaves, and who is reflected in it.
import { bar, BAR, BEAT, B, DURATION } from './time.js';
import { lerp, sat, smooth, easeOut } from '../../resolution/js/math.js';
import { Tennis } from './scenes/tennis.js';
import { Invaders } from './scenes/invaders.js';
import { Maze } from './scenes/maze.js';
import { Scroller } from './scenes/scroller.js';
import { WorldMap } from './scenes/map.js';
import { Split } from './scenes/split.js';
import { Online } from './scenes/online.js';

// the tube of each era
const TUBE = { u_scan: 0.55, u_curve: 0.018, u_soft: 0.10, u_halo: 0.10, u_round: 0.07, u_room: 1, u_noise: 0, u_gain: 1.05 };
const LOOK = {
  tennis: { ...TUBE, u_curve: 0.035, u_soft: 0.35, u_halo: 0.16, u_round: 0.13, u_noise: 1, u_scan: 0.5 },
  invaders: { ...TUBE, u_scan: 0.5, u_soft: 0.15 }, maze: { ...TUBE, u_scan: 0.5 }, scroller: { ...TUBE, u_soft: 0.3, u_round: 0.09, u_curve: 0.025 }, map: { ...TUBE, u_soft: 0.15, u_round: 0.09, u_curve: 0.02 }, online: { ...TUBE, u_scan: 0, u_soft: 0.05, u_halo: 0.03, u_round: 0.02, u_curve: 0, u_gain: 1 }, split: { ...TUBE, u_soft: 0.15, u_round: 0.09, u_curve: 0.02 },
};
const NONE = [0, 0, 0, 0];

export class Director {
  constructor(tube) {
    this.tube = tube; this.scenes = { tennis: new Tennis(), invaders: new Invaders(), maze: new Maze(), scroller: new Scroller(), map: new WorldMap(), split: new Split(), online: new Online(tube.gl, tube.P) };
    // name, from which bar
    this.plan = [['tennis', 0], ['invaders', 12.95], ['maze', B.maze], ['scroller', 25.95], ['map', B.map - 0.05], ['split', B.split], ['online', B.online - 0.05]];
  }
  pick(t) { const b = t / BAR; let i = 0; while (i + 1 < this.plan.length && b >= this.plan[i + 1][1]) i++; return i; }
  // the place of the picture on the stage, in pixels
  rect(sc) {
    const { width: cw, height: ch } = this.tube.gl.canvas, tall = cw / ch < 1.2, H = tall ? Math.min(ch * 0.56, (cw - 24) * 3 / 4) : ch * 0.775, W = H * sc.aspect, y = tall ? ch * 0.40 - H / 2 : ch * 0.055; return [Math.round((cw - W) / 2), Math.round(y), Math.round(W), Math.round(H)];
  }
  // power: [width, height] of the lit window and its brightness
  power(t) {
    const b = t / BAR, off = (a) => { const s = t - bar(a); return s < 0 ? null : [1 - easeOut((s - 0.10) / 0.28, 2), Math.max(0.006, 1 - easeOut(s / 0.12, 2)), 1 + 2.5 * sat(s / 0.12)]; }, on = (a) => { const s = t - bar(a); return s < 0 ? [0, 0, 0] : [sat(s / 0.05), 0.02 + 0.98 * easeOut((s - 0.04) / 0.30, 3), lerp(2.2, 1, sat(s / 0.7))]; };
    if (b < 1) return on(0.12); if (b < 12.95) return off(B.off1) || [1, 1, 1]; if (b < 14) return on(13); if (b < 25.95) return off(25.62) || [1, 1, 1]; if (b < 27) return on(26.05); if (b < B.map - 0.05) return off(B.off2) || [1, 1, 1]; if (b < B.map + 1) return on(B.map); return [1, 1, 1];
  }
  // the people on the sofa: [x, y, size, tilt of the head]
  glass(t) {
    const b = t / BAR, k = (a, z) => smooth(a + 0.25, a + 0.9, b) * (1 - smooth(z - 0.35, z, b));
    if (b > B.off1 && b < B.invaders) return { on: k(B.off1, B.invaders), him: [-0.26, -0.20, 1.08, 0], her: [0.24, -0.55, 0.74, -0.40 * smooth(11.9, 12.7, b)], style: [0, 1] };
    if (b > B.off2 && b < B.map) return { on: k(B.off2, B.map), him: [-0.26, -0.24, 1.05, 0.10 * smooth(35.9, 36.6, b)], her: NONE, style: [0, 1] };
    if (b >= B.split && b < B.online) { const wake = smooth(47.9, 48.7, b), look = smooth(47.0, 47.5, b); return { on: smooth(44.5, 46, b) * lerp(0.42, 1, wake) * (1 - smooth(51.6, 52, b)), half: 1, him: [-0.36, -0.28, 0.90, 0.46 * smooth(44, 45.2, b) + 0.015 * Math.sin(b * 5)], her: [0.36, -0.28, 0.84, -0.26 * look], style: [5, 2] }; }
    return { on: 0, him: NONE, her: NONE, style: [0, 0] };
  }
  // the ball in stage pixels; between two pictures it travels by itself
  ball(t, i) {
    const b = t / BAR, abs = (k, tt) => { const s = this.scenes[this.plan[k][0]], [x, y] = s.ball(tt), R = this.rect(s); return [R[0] + x * R[2], R[1] + y * R[3]]; }, R0 = this.rect(this.scenes.tennis), G = (x, y) => [R0[0] + x * R0[2], R0[1] + y * R0[3]], mix = (p, q, k, up = 0) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k) - up * R0[3] * 4 * k * (1 - k)];
    if (b > B.off1 && b < 13.15) { const lap = G(0.585, 0.90); return b < 12.5 ? mix(abs(0, bar(B.off1)), lap, smooth(11.2, 12.1, b)) : mix(lap, abs(1, bar(13.15)), smooth(12.55, 13.12, b), 0.10); }
    if (b > 25.3 && b < 26.35) return mix(abs(2, bar(25.3)), abs(3, bar(26.35)), sat((b - 25.3) / 1.05), 0.16);
    if (b > B.off2 && b < B.map) return mix(abs(3, bar(B.off2)), abs(4, bar(B.map)), smooth(36.1, 37, b), 0.05);
    return abs(i, t);
  }
  frame(t) {
    const i = this.pick(t), name = this.plan[i][0], sc = this.scenes[name], s = sc.screen, R = this.box = this.rect(sc), b = t / BAR; sc.draw(t); const tex = sc.render ? sc.render(t) : this.tube.upload(name, s.w, s.h, sc.show ? sc.show() : s.show());
    const pw = this.power(t), g = this.glass(t), p = this.ball(t, i), dark = 1 - sat(pw[0] * pw[1] * 40), fly = dark > 0 || (b > 25.3 && b < 26.35) || (b > 12.9 && b < 13.15) ? 1 : 0, n = [(p[0] - R[0]) / R[2], (p[1] - R[1]) / R[3]];
    this.tube.draw(tex, s.w, s.h, { ...LOOK[name], u_rect: R, u_time: t, u_open: [pw[0], pw[1], ...n], u_gain: LOOK[name].u_gain * pw[2], u_ball: [...n, 4 / 240, Math.max(dark, fly)], u_him: g.him, u_her: g.her, u_style: g.style, u_glass: [g.on, 1, g.half || 0, Math.max(dark, g.half ? 0.8 : 0)], u_lamp: 1 });
  }
}
