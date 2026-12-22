// The frame graph. A film state goes in, a picture comes out:
// tables of the air -> shadows -> mirror image -> G-buffer -> occlusion -> light -> water and air
// -> anti-aliasing -> depth of field -> bloom -> film.
import { Programs, target, texture } from './gl.js';
import { Sky } from './sky.js';
import { Cubes } from './cubes.js';
import * as S from './passes.js';
import { waveTexture } from './waves.js';
import { m4, v3 } from '../math.js';

const HALTON = Array.from({ length: 16 }, (_, i) => { const h = (n, b) => { let f = 1, r = 0; while (n > 0) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; }; return [h(i + 1, 2) - 0.5, h(i + 1, 3) - 0.5]; });
const BLOOMS = 7, SHADOW = 2048;

export class Renderer {
  constructor(gl, canvas) {
    this.gl = gl; this.canvas = canvas; const P = this.P = new Programs(gl);
    this.sky = new Sky(gl, P); this.cubes = new Cubes(gl, P);
    for (const [k, src] of Object.entries({ ao: S.AO, aob: S.AOBLUR, lit: S.LIT, comp: S.COMP, taa: S.TAA, coc: S.COC, dof: S.DOF, down: S.DOWN, up: S.UP, final: S.FINAL })) this[k] = P.make(k, src);
    this.shadow = target(gl, SHADOW, SHADOW, [], { depth: 'd24', compare: true });
    this.lf = target(gl, 256, 256, ['rgba16f'], { mips: 9 });
    this.black = texture(gl, 1, 1, 'rgba8', { data: new Uint8Array(4) });
    this.waves = waveTexture(gl);
    Object.assign(P.shared, { t_waves: this.waves, t_lf: this.lf[0], t_sh: this.shadow.depth, t_tsh: this.black, t_canopy: this.black, t_land: this.black, t_hmap: this.black, t_cloud: this.black, t_refl: this.black });
    this.frameNo = 0; this.prev = null; this.reset = true; this.stats = { cubes: 0, tris: 0 };
  }
  init() { this.sky.init(); }
  resize(w, h) {                                    // w, h: render resolution
    w = Math.round(w); h = Math.round(h); if (this.w === w && this.h === h) return;
    const gl = this.gl; for (const t of this.targets || []) t.free(); for (const k of ['t_refl', 't_d', 't_g0', 't_g1', 't_vel', 't_ao', 't_lit', 't_cloud']) this.P.shared[k] = this.black;
    this.w = w; this.h = h; const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), t = this.targets = [], mk = (...a) => { const x = target(gl, ...a); t.push(x); return x; };
    this.gb = mk(w, h, ['rgba8', 'rgba16f', 'rg16f'], { depth: 'd32f', filter: 'nearest' }); this.ao0 = mk(w2, h2, ['rg16f']); this.ao1 = mk(w2, h2, ['rg16f']); this.lt = mk(w, h, ['rgba16f']); this.cp = mk(w, h, ['rgba16f']);
    this.hist = [mk(w, h, ['rgba16f', 'rg16f']), mk(w, h, ['rgba16f', 'rg16f'])]; this.cc = mk(w2, h2, ['rgba16f']); this.df = mk(w2, h2, ['rgba16f']); this.cl = mk(w2, h2, ['rgba16f']);
    this.refl = mk(w2, h2, ['rgba16f'], { mips: 7, depth: 'd24' });
    this.bl = []; let a = w2, b = h2; for (let i = 0; i < BLOOMS; i++) { this.bl.push([mk(a, b, ['rgba16f']), mk(a, b, ['rgba16f'])]); a = Math.max(2, Math.ceil(a / 2)); b = Math.max(2, Math.ceil(b / 2)); }
    this.reset = true;
  }
  camera(c, jitter) {
    const V = m4.look(c.pos, c.at, c.up), Pm = m4.persp(c.fov, this.w / this.h, c.near, c.far), J = Pm.slice(); J[8] += jitter[0] * 2 / this.w; J[9] += jitter[1] * 2 / this.h;
    return { V, VP: m4.mul(Pm, V), jVP: m4.mul(J, V), P: Pm };
  }
  // s: film state for this frame, p: film state one frame earlier (for motion)
  render(s, p, world) {
    const gl = this.gl, P = this.P, sh = P.shared, jit = s.still ? [0, 0] : HALTON[this.frameNo % 16], cam = this.camera(s.cam, jit), pc = this.camera(p.cam, [0, 0]); this.frameNo++;
    const st = this.stats = { cubes: 0, tris: 0 };
    Object.assign(sh, s.u, {
      u_VP: cam.VP, u_jVP: cam.jVP, u_pVP: pc.VP, u_iVP: m4.inv(cam.VP), u_ijVP: m4.inv(cam.jVP), u_cam: s.cam.pos, u_eye: [...s.cam.pos, 1], u_res: [this.w, this.h], u_frame: this.frameNo % 64, u_time: s.t, u_ptime: p.t, u_out: [this.canvas.width, this.canvas.height], u_jit: jit,
      u_model: s.model, u_pmodel: p.model, u_alt: Math.max(s.cam.pos[1], 1) * 0.001,
    });
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    if (s.u.u_sunOn > 0) this.sky.update();
    if (world) world.before(s);

    // light field: emitted light seen from above
    if (s.u.u_lfOn > 0) {
      this.lf.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (const c of s.sets) if (c.glow !== false) this.cubes.draw('l', c, { u_lfPx: 256 });
      gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, this.lf[0]); gl.generateMipmap(gl.TEXTURE_2D);
    }
    // shadow map around the point of interest
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    if (s.u.u_sunOn > 0) {
      const f = s.focus, R = f.r, L = s.u.u_sun, up = Math.abs(L[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]; let V = m4.look(v3.mad(f.p, L, R * 3), f.p, up);
      const q = 2 * R / SHADOW; V[12] = Math.round(V[12] / q) * q; V[13] = Math.round(V[13] / q) * q;
      const M = m4.mul(m4.ortho(R, R, 0.1, R * 6), V); sh.u_shM = M; sh.u_shR = R; sh.u_near = R;
      this.shadow.bind(); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      for (const c of s.sets) if (c.shadow !== false) this.cubes.draw('s', c, { u_jVP: M, u_eye: [...L, 0] });
      if (world) world.shadow(s, M, p); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // mirror image for the floor and for the still water of the 2D worlds
    if (s.mirror) {
      const y = s.u.u_waterY, R = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1], e = s.cam.pos;
      this.refl.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const c of s.sets) this.cubes.draw('r', c, { u_jVP: m4.mul(cam.jVP, R), u_eye: [e[0], 2 * y - e[1], e[2], 1] });
      gl.bindTexture(gl.TEXTURE_2D, this.refl[0]); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 6); sh.t_refl = this.refl[0];
    }
    // G-buffer
    this.gb.bind(); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.enable(gl.CULL_FACE); for (const c of s.sets) { this.cubes.draw('g', c); st.cubes += c.count; } gl.disable(gl.CULL_FACE);
    if (world) world.gbuffer(s, p, cam, st);
    gl.disable(gl.DEPTH_TEST);

    Object.assign(sh, { t_d: this.gb.depth, t_g0: this.gb[0], t_g1: this.gb.tex[1], t_vel: this.gb.tex[2] });
    this.ao0.bind(); this.ao.pass(); this.ao1.bind(); this.aob.pass({ t_ao0: this.ao0[0], u_px: [1 / this.ao0.w, 1 / this.ao0.h] }); sh.t_ao = this.ao1[0];
    if (world) world.clouds(s, this.cl);
    this.lt.bind(); this.lit.pass(); sh.t_lit = this.lt[0];
    this.cp.bind(); if (!(s.u.u_space >= 1)) { this.comp.pass(); if (world) world.glow(s); } if (world && s.u.u_space > 0) world.planet(s);

    const [H0, H1] = this.hist; this.hist = [H1, H0];       // write H1, read H0
    H1.bind(); this.taa.pass({ t_cur: this.cp[0], t_hist: H0[0], u_reset: this.reset ? 1 : 0, u_blend: s.blend || 0.09 }); this.reset = false;
    const col = H1[0]; let coc = this.black, dof = this.black;
    const lens = s.u.u_lens, dofOn = lens[1] > 0.004;
    if (dofOn) { this.cc.bind(); this.coc.pass({ t_col: col }); this.df.bind(); this.dof.pass({ t_coc: this.cc[0], u_px: [1 / this.cc.w, 1 / this.cc.h], u_maxR: this.cc.h * 0.026 }); coc = this.cc[0]; dof = this.df[0]; }
    let src = dofOn ? null : col;
    if (dofOn) src = this.df[0];
    this.bl.forEach(([d], i) => { d.bind(); this.down.pass({ t_col: src, u_px: [1 / src.w, 1 / src.h], u_first: i ? 0 : 1 }); src = d[0]; });
    let up = this.bl[BLOOMS - 1][0][0];
    for (let i = BLOOMS - 2; i >= 0; i--) { const [d, u] = this.bl[i]; u.bind(); this.up.pass({ t_col: up, t_base: d[0], u_px: [1 / up.w, 1 / up.h], u_mix: s.u.u_bloomSpread ?? 0.62 }); up = u[0]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.canvas.fb || null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const L = s.u.u_sun, c4 = m4.mul(cam.VP, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), w = c4[3] * L[0] + c4[7] * L[1] + c4[11] * L[2];
    const ss = w > 0 ? [(c4[0] * L[0] + c4[4] * L[1] + c4[8] * L[2]) / w * 0.5 + 0.5, (c4[1] * L[0] + c4[5] * L[1] + c4[9] * L[2]) / w * 0.5 + 0.5] : [-9, -9];
    this.final.pass({ t_col: col, t_dof: dof, t_coc: coc, t_bloom: up, t_vel: H1.tex[1], u_dofOn: dofOn ? 1 : 0, u_sunS: ss, u_rays: w > 0 ? s.u.u_rays : 0 });
    return st;
  }
}
