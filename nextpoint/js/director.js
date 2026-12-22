// Which picture is on the screen, how the set behaves, and who is reflected in it.
import { bar, BAR, BEAT, B, DURATION } from './time.js';
import { lerp, sat, smooth, easeOut } from '../../resolution/js/math.js';
import { Tennis, Title } from './scenes/tennis.js';
import { Invaders } from './scenes/invaders.js';
import { Maze } from './scenes/maze.js';
import { Scroller } from './scenes/scroller.js';
import { WorldMap } from './scenes/map.js';
import { Split } from './scenes/split.js';
import { Online } from './scenes/online.js';
import { Today } from './scenes/today.js';
import { target } from '../../resolution/js/gfx/gl.js';
import { HEAD } from '../../resolution/js/gfx/chunks.js';

// the tube of each era
const TUBE = { u_scan: 0.55, u_curve: 0.018, u_soft: 0.10, u_halo: 0.10, u_round: 0.07, u_room: 1, u_noise: 0, u_gain: 1.05 };
const LOOK = {
  tennis: { ...TUBE, u_curve: 0.035, u_soft: 0.35, u_halo: 0.16, u_round: 0.13, u_noise: 1, u_scan: 0.5 },
  invaders: { ...TUBE, u_scan: 0.5, u_soft: 0.15 }, maze: { ...TUBE, u_scan: 0.5 }, scroller: { ...TUBE, u_soft: 0.3, u_round: 0.09, u_curve: 0.025 }, map: { ...TUBE, u_soft: 0.15, u_round: 0.09, u_curve: 0.02 }, online: { ...TUBE, u_scan: 0, u_soft: 0.05, u_halo: 0.03, u_round: 0.02, u_curve: 0, u_gain: 1 }, split: { ...TUBE, u_soft: 0.15, u_round: 0.09, u_curve: 0.02 },
};
const NONE = [0, 0, 0, 0];

// the way back: from every pixel the display has to 320 × 240, from colour to two shades
const SHRINK = HEAD + /* glsl */`in vec2 uv; out vec4 o; uniform sampler2D t_in; uniform float u_k, u_lod; void main(){ vec3 c = textureLod(t_in, vec2(uv.x, 1.0 - uv.y), u_lod).rgb; float l = luma(c), b = smoothstep(0.50, 0.62, l); vec3 g = mix(c, vec3(l), smoothstep(0.0, 0.5, u_k)); o = vec4(mix(g, mix(vec3(0.028, 0.031, 0.039), vec3(0.914, 0.933, 0.949), b), smoothstep(0.2, 1.0, u_k)), 1.0); }`;
const FLAT = 79.45;                                   // from here on the tube shows the world

// what is there from the first moment on: the set, and the title on it
export class Television {
  constructor(tube) { this.tube = tube; this.cover = new Title(); }
  // the place of the picture on the stage, in pixels
  rect(sc) {
    const { width: cw, height: ch } = this.tube.gl.canvas, tall = cw / ch < 1.45, H = tall ? Math.min(ch * 0.56, cw * 0.94 * 3 / 4) : ch * 0.775, W = H * sc.aspect, y = tall ? ch * 0.40 - H / 2 : ch * 0.055; return [Math.round((cw - W) / 2), Math.round(y), Math.round(W), Math.round(H)];
  }
  // before the film: the machine plays against itself
  title(t) { const s = this.cover, R = this.rect(s), b = s.ball(t); s.draw(t); const tex = this.tube.upload('cover', 320, 240, s.screen.show()); this.tube.draw(tex, 320, 240, { ...LOOK.tennis, u_rect: R, u_time: t, u_open: [1, 1, ...b], u_ball: NONE, u_him: NONE, u_her: NONE, u_style: [0, 0], u_glass: [0, 1, 0, 0], u_lamp: 1 }); }
}

export class Director extends Television {
  // R, world: the renderer and the valley of today
  constructor(tube, R, world) {
    super(tube); this.R = R; this.world = world; this.today = new Today(world); this.scale = 1; this.shrink = R.P.make('shrink', SHRINK); this.small = target(tube.gl, 320, 240, ['rgba8'], { mips: 9 }); this.last = null; this.scenes = { tennis: new Tennis(), invaders: new Invaders(), maze: new Maze(), scroller: new Scroller(), map: new WorldMap(), split: new Split(), online: new Online(tube.gl, R.P) };
    // name, from which bar
    this.plan = [['tennis', 0], ['invaders', 12.95], ['maze', B.maze], ['scroller', 25.95], ['map', B.map - 0.05], ['split', B.split], ['online', B.online - 0.05], ['today', B.today], ['tennis', B.home]];
  }
  pick(t) { const b = t / BAR; let i = 0; while (i + 1 < this.plan.length && b >= this.plan[i + 1][1]) i++; return i; }
  // power: [width, height] of the lit window and its brightness
  power(t) {
    const b = t / BAR, off = (a) => { const s = t - bar(a); return s < 0 ? null : [1 - easeOut((s - 0.10) / 0.28, 2), Math.max(0.006, 1 - easeOut(s / 0.12, 2)), 1 + 2.5 * sat(s / 0.12)]; }, on = (a) => { const s = t - bar(a); return s < 0 ? [0, 0, 0] : [sat(s / 0.05), 0.02 + 0.98 * easeOut((s - 0.04) / 0.30, 3), lerp(2.2, 1, sat(s / 0.7))]; };
    if (b < 1) return on(0.12); if (b < 12.95) return off(B.off1) || [1, 1, 1]; if (b < 14) return on(13); if (b < 25.95) return off(25.62) || [1, 1, 1]; if (b < 27) return on(26.05); if (b < B.map - 0.05) return off(B.off2) || [1, 1, 1]; if (b < B.map + 1) return on(B.map); if (b < B.today) return off(B.off3) || [1, 1, 1]; return [1, 1, 1];
  }
  // the people on the sofa: [x, y, size, tilt of the head]
  glass(t) {
    const b = t / BAR, k = (a, z) => smooth(a + 0.25, a + 0.9, b) * (1 - smooth(z - 0.35, z, b));
    if (b > B.off1 && b < B.invaders) return { on: k(B.off1, B.invaders), him: [-0.26, -0.20, 1.08, 0], her: [0.24, -0.55, 0.74, -0.40 * smooth(11.9, 12.7, b)], style: [0, 1] };
    if (b > B.off2 && b < B.map) return { on: k(B.off2, B.map), him: [-0.26, -0.24, 1.05, 0.10 * smooth(35.9, 36.6, b)], her: NONE, style: [0, 1] };
    if (b >= B.split && b < B.online) { const wake = smooth(47.9, 48.7, b), look = smooth(47.0, 47.5, b); return { on: smooth(44.5, 46, b) * lerp(0.42, 1, wake) * (1 - smooth(51.6, 52, b)), half: 1, him: [-0.36, -0.28, 0.90, 0.46 * smooth(44, 45.2, b) + 0.015 * Math.sin(b * 5)], her: [0.36, -0.28, 0.84, -0.26 * look], style: [5, 2] }; }
    if (b > B.off3 && b < B.today) return { on: k(B.off3, B.today), him: NONE, her: [0.05, -0.28, 1.0, 0.12 * smooth(60.8, 61.3, b) * (1 - smooth(61.4, 61.7, b))], style: [3, 4] };
    if (b >= B.home) return { on: 0.62 * smooth(80.8, 82.6, b), him: [-0.33, -0.34, 1.0, -0.10], her: [0.33, -0.32, 0.98, 0.12], style: [3, 4] };
    return { on: 0, him: NONE, her: NONE, style: [0, 0] };
  }
  // the ball in stage pixels; between two pictures it travels by itself
  ball(t, i) {
    const b = t / BAR, cv = this.tube.gl.canvas, abs = (k, tt) => { if (this.plan[k][0] === 'today') { const [x, y] = this.today.ball(tt, this.goal()); return [x * cv.width, y * cv.height]; } const s = this.scenes[this.plan[k][0]], [x, y] = s.ball(tt), R = this.rect(s); return [R[0] + x * R[2], R[1] + y * R[3]]; }, R0 = this.rect(this.scenes.tennis), G = (x, y) => [R0[0] + x * R0[2], R0[1] + y * R0[3]], mix = (p, q, k, up = 0) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k) - up * R0[3] * 4 * k * (1 - k)];
    if (b > B.off1 && b < 13.15) { const lap = G(0.585, 0.90); return b < 12.5 ? mix(abs(0, bar(B.off1)), lap, smooth(11.2, 12.1, b)) : mix(lap, abs(1, bar(13.15)), smooth(12.55, 13.12, b), 0.10); }
    if (b > 25.3 && b < 26.35) return mix(abs(2, bar(25.3)), abs(3, bar(26.35)), sat((b - 25.3) / 1.05), 0.16);
    if (b > B.off2 && b < B.map) return mix(abs(3, bar(B.off2)), abs(4, bar(B.map)), smooth(36.1, 37, b), 0.05);
    if (b > B.off3 && b < B.today) return mix(abs(6, bar(B.off3)), abs(7, bar(B.today)), smooth(61.2, 62, b), 0.03);
    return abs(i, t);
  }
  // where the picture of 1972 sits, as parts of the stage: middle and height
  goal() { const R = this.rect(this.scenes.tennis), cv = this.tube.gl.canvas; return { y: (R[1] + R[3] / 2) / cv.height, h: R[3] / cv.height, aspect: cv.width / cv.height }; }
  // dt: seconds since the picture before; 0 when the film has jumped
  frame(t, dt = 0) {
    if (t >= bar(B.today) && t < bar(B.home)) return this.open(t, dt); this.last = null;
    const i = this.pick(t), name = this.plan[i][0], sc = this.scenes[name], s = sc.screen, R = this.rect(sc), b = t / BAR; sc.draw(t); const tex = sc.render ? sc.render(t) : this.tube.upload(name, s.w, s.h, sc.show ? sc.show() : s.show());
    const pw = this.power(t), g = this.glass(t), p = this.ball(t, i), dark = 1 - sat(pw[0] * pw[1] * 40), fly = dark > 0 || (b > 25.3 && b < 26.35) || (b > 12.9 && b < 13.15) ? 1 : 0, n = [(p[0] - R[0]) / R[2], (p[1] - R[1]) / R[3]];
    this.tube.draw(tex, s.w, s.h, { ...LOOK[name], u_rect: R, u_time: t, u_open: [pw[0], pw[1], ...n], u_gain: LOOK[name].u_gain * pw[2], u_ball: [...n, 4 / 240, Math.max(dark, fly)], u_him: g.him, u_her: g.her, u_style: g.style, u_glass: [g.on, 1, g.half || 0, Math.max(dark, g.half ? 0.8 : 0)], u_lamp: 1 });
  }
  // everything the finale needs, before it is needed
  prepare() { const { width: w, height: h } = this.tube.gl.canvas, W = Math.max(320, w * this.scale); this.R.resize(W, W * h / w); }
  // the open world on the whole stage. passes > 1: a still, gathered from several pictures
  open(t, dt, passes = 1) {
    const gl = this.tube.gl, cv = gl.canvas, w = cv.width, h = cv.height, b = t / BAR, R = this.R, F = this.goal(), T = this.today; this.prepare(); if (!this.last || !dt) { R.reset = true; R.frameNo = 0; }
    for (let i = passes - 1; i >= 0; i--) { const tt = t - i / 60, s = T.state(tt, F), q = passes > 1 || !this.last || !dt ? { cam: T.camera(tt - 1 / 60, F), t: tt - 1 / 60 } : this.last; if (passes > 1) s.blend = Math.max(0.09, 1 / (passes - i)); R.render(s, { ...q, model: s.model }, this.world); this.last = { cam: s.cam, t: tt }; }
    const G = this.rect(this.scenes.tennis), full = [0, 0, w, h], p = this.ball(t, 7), seed = [p[0] - 2, p[1] - 2, 4, 4], mix = (a, c, k) => a.map((v, i) => lerp(v, c[i], k)); let m = full; if (b < 62.3) m = mix(seed, G, easeOut((b - 62) / 0.22, 3)); else if (b < 63.4) m = mix(G, full, smooth(62.45, 63.3, b)); else if (b > 78.7) m = mix(full, G, smooth(78.75, 79.4, b));
    if (b >= FLAT) return this.flatten(t, G);
    const [x, y, W, H] = m.map(Math.round); if (m !== full) { gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); for (const [a, c, e, f] of [[0, 0, x, h], [x + W, 0, w - x - W, h], [x, 0, W, y], [x, y + H, W, h - y - H]]) if (e > 0 && f > 0) { gl.scissor(a, h - c - f, e, f); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST); }
  }
  // the picture that is now on the stage goes through the tube, at the resolution of 1972
  flatten(t, G) {
    const gl = this.tube.gl, b = t / BAR, [x, y, W, H] = G; gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!this.rgb || this.rgb.w !== W || this.rgb.h !== H) { if (this.rgb) gl.deleteTexture(this.rgb); this.rgb = gl.createTexture(); this.rgb.w = W; this.rgb.h = H; this.rgb.tgt = gl.TEXTURE_2D; } gl.bindTexture(gl.TEXTURE_2D, this.rgb); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, x, gl.canvas.height - y - H, W, H, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D);
    const k = smooth(FLAT, 79.95, b); this.small.bind(); gl.disable(gl.DEPTH_TEST); this.shrink.pass({ t_in: this.rgb, u_k: k, u_lod: Math.max(0, Math.log2(H / 240)) }); gl.bindTexture(gl.TEXTURE_2D, this.small[0]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const A = LOOK.tennis; this.tube.draw(this.small[0], 320, 240, { ...A, u_scan: A.u_scan * k, u_curve: A.u_curve * k, u_round: A.u_round * k, u_halo: A.u_halo * k, u_noise: k, u_room: k, u_rect: G, u_time: t, u_open: [1, 1, 0.5, 0.5], u_ball: NONE, u_him: NONE, u_her: NONE, u_style: [3, 4], u_glass: [0, k, 0, 0], u_lamp: 1 });
  }
}
