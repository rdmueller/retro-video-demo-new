// The open world of today: the island of RESOLUTION with everything it has (traced light and water, clouds,
// woods, grass), rendered into a picture instead of onto the page.
import { target } from '../../../resolution/js/gfx/gl.js';
import { Renderer } from '../../../resolution/js/gfx/renderer.js';
import { World } from '../../../resolution/js/world/world.js';
import { Island } from '../../../resolution/js/world/island.js';
import { Terrain } from '../../../resolution/js/world/terrain.js';
import { Forest } from '../../../resolution/js/world/forest.js';
import { Actors } from '../../../resolution/js/world/actors.js';
import { heroAt, headingAt } from '../../../resolution/js/acts/flight.js';
import { bar, BAR, ORIGIN, PX } from '../../../resolution/js/time.js';
import { v3, lerp, smooth, noise2 } from '../../../resolution/js/math.js';

const raise = (tick) => new Promise((ok, no) => { const w = new Worker(new URL('../../../nextpoint/js/island-worker.js', import.meta.url), { type: 'module' }); w.onerror = (e) => no(new Error(e.message || 'island worker')); w.onmessage = ({ data: d }) => { if (d.p !== undefined) return tick(d.p); w.terminate(); if (d.error) no(new Error(d.error)); else ok(d); }; });
export class Fjord {
  static async make(gl, step) {
    const F = new Fjord(), d = await raise((p) => step(p * 0.45)); F.gl = gl; F.screen = { width: 640, height: 360, fb: null }; const R = F.R = new Renderer(gl, F.screen), W = F.world = new World(gl, R.P); W.island = new Island(d.H, d.wear); W.terrain = new Terrain(gl, R.P, W.island); W.forest = new Forest(gl, R.P, W.island); W.actors = new Actors(gl, R.P, W.island); await R.P.ready((p) => step(0.45 + p * 0.3)); R.init(); W.init(); step(0.8); F.maps = new Map(); F.last = null; return F;
  }
  // a texture of w x h with a frame of its own; the first row is the upper one
  map(name, w, h) { let m = this.maps.get(name); if (m && m.w === w && m.h === h) return m; m?.free(); m = target(this.gl, w, h, ['rgba8'], { mips: Math.floor(Math.log2(Math.max(w, h))) + 1 }); m[0].src = [w, h]; m[0].soft = 1; this.maps.set(name, m); return m; }
  camera(t) {
    const h = heroAt(t), d = headingAt(t), q = t / BAR, b = 8.6 + 1.6 * Math.sin(q * 0.9), r = 2.6 * Math.sin(q * 0.7 + 0.6), u = 2.6 + 0.9 * Math.sin(q * 1.1), P = (B, R, U) => [h[0] - d.f[0] * B + d.r[0] * R, h[1] + U, h[2] - d.f[2] * B + d.r[2] * R], p = P(b, r, u), a = P(-13, -r * 0.5, 0.6), n = (k) => noise2(t * 0.35, k * 7.7, 3) * 0.02; const g = Math.max(0.35, this.world.island.at(p[0], p[2])) + 1.4, e = p[1] - g; p[1] = g + (e > 3.2 ? e : 0.8 * Math.log(1 + Math.exp(e / 0.8)));
    return { pos: p, at: [a[0] + n(1), a[1] + n(2), a[2] + n(3)], up: [0, 1, 0], fov: 56 * Math.PI / 180, near: 0.4, far: 30000, ap: 0.02, focus: v3.dist(p, h) };
  }
  state(t) {
    const cam = this.camera(t), W = this.world, glow = 0.55, lamps = W.lamps(t, glow).map((l, i) => (i ? l : { ...l, c: v3.mul(l.c, 0.10), light: v3.mul(l.light, 0.4) })), near = lamps.filter((l) => v3.len(l.light) > 0.01).sort((a, b) => v3.dist(a.p, cam.pos) - v3.dist(b.p, cam.pos)).slice(0, 12), u = {
      u_sun: v3.norm([0.93, 0.135, 0.30]), u_sunI: [6.4, 5.6, 4.9], u_sunOn: 1, u_flat: 0, u_land: 1, u_cloudShade: 0.5, u_ambFlat: [0.36, 0.42, 0.52], u_ground: [0.1, 0.1, 0.1], u_haze: 1, u_studio: 0, u_lfOn: 0, u_lf: [0, 0, 26, 0], u_waterY: 0, u_plane: 1, u_floor: 0, u_waterC: [0.010, 0.045, 0.060], u_waterStyle: 0, u_rippleAmp: 0.30, u_apMix: 1, u_skyFlat: 0, u_bands: 0, u_skyA: [0.05, 0.22, 0.85], u_skyB: [0.46, 0.76, 1.08], u_fogC: [0.46, 0.76, 1.08], u_fog: [0, 0], u_cloudOn: 1, u_star: 0, u_sunDisc: 1, u_space: 0,
      u_hazeL: 0, u_bevel: 0.13, u_aoR: [0.09, 1.2], u_lens: [cam.focus, cam.ap], u_exposure: 2.0, u_bloom: 0.09, u_grain: 0.02, u_pix: 0, u_levels: 0, u_vig: 0.4, u_blurK: 0.12, u_fade: 1, u_sat: 1.18, u_contrast: 1.12, u_rays: 0.26, u_raysC: [1.0, 0.70, 0.40], u_ca: 0.003, u_scan: 0, u_tint: [1, 1, 1], u_npl: near.length, u_pl: new Float32Array(48), u_plc: new Float32Array(36),
    }; near.forEach((l, i) => { u.u_pl.set([...l.p, l.r], i * 4); u.u_plc.set(l.light, i * 3); });
    return { t, cam, u, planet: null, sets: [], model: [...ORIGIN, PX], land: { blocks: false, rise: [0, 0, 1, 0], tilt: [0, 0, 1, 0], mid: [-985, 0], land: 7000, retro: 0, lod: 0, facet: 0, trees: 1, grass: 1, glow }, lamps, mirror: false, focus: { p: v3.add(heroAt(t), [18, 0, 0]), r: 48 } };
  }
  // passes > 1: gathered from several moments, for a still
  shot(t, name, w, h, passes = 1) {
    const { gl, R } = this, A = this.map(name + ' raw', w, h), B = this.map(name, w, h); this.screen.width = w; this.screen.height = h; this.screen.fb = A.fb; R.resize(w, h); const go = this.last && passes === 1 && t > this.last.t && t - this.last.t < 0.2; if (!go) { R.reset = true; R.frameNo = 0; }
    for (let i = passes - 1; i >= 0; i--) { const tt = t - i / 60, s = this.state(tt), p = go ? this.last : { cam: this.camera(tt - 1 / 60), t: tt - 1 / 60 }; if (passes > 1) s.blend = Math.max(0.09, 1 / (passes - i)); R.render(s, { ...p, model: s.model }, this.world); this.last = { cam: s.cam, t: tt }; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, A.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, B.fb); gl.blitFramebuffer(0, 0, w, h, 0, h, w, 0, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B[0]); gl.generateMipmap(gl.TEXTURE_2D); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); return B[0];
  }
  // the same picture with few, large pixels
  mini(name, level) { const { gl } = this, B = this.maps.get(name), w = B.w >> level, h = B.h >> level, C = this.map(name + ' mini', w, h); C[0].soft = 0; const f = this.fb || (this.fb = gl.createFramebuffer()); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, B[0], level); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, C.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindTexture(gl.TEXTURE_2D, C[0]); gl.generateMipmap(gl.TEXTURE_2D); return C[0]; }
  sync() { const px = new Uint8Array(4); this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px); }
}
