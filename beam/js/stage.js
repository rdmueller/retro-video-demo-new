// Shared staging: where the picture tube sits, how the camera moves, and the small
// helpers every chapter uses to hang its drawings on spoken cues.
import { W, H, clamp, lerp, smooth, easeInOut } from './gfx/ink.js';
import { LINES, N, PAR, TOP } from './machine.js';

export const CL = 228, HB = 68;
export const PIC = { w: 160 * PAR, h: 192 };                    // the visible picture in world units
export const RASTER = { x0: -HB * PAR, x1: 160 * PAR, y0: -TOP, y1: LINES - TOP };
export const wx = (clock) => (clock - HB) * PAR;                // color clock -> world x
export const wy = (row) => row - TOP;                           // frame row (0..261, sync first) -> world y
export const rowOf = (v) => TOP + v;                            // visible line 0..191 -> frame row
export const at = (row, clock) => row * CL + clock;             // absolute beam position

export const R_BIG = [360, 110, 1200, 840], R_LEFT = [70, 190, 1000, 700], R_FULL = [0, 0, W, H];
export const camFit = (rect, m = 0) => [PIC.w / 2, PIC.h / 2, (rect[3] - 2 * m) / PIC.h];
export const camRaster = (rect, m = 0) => [(RASTER.x0 + RASTER.x1) / 2, (RASTER.y0 + RASTER.y1) / 2,
  Math.min((rect[2] - 2 * m) / (RASTER.x1 - RASTER.x0), (rect[3] - 2 * m) / LINES)];
// a camera that shows the whole width of a line, blanking included, inside a rect
export const camLine = (rect, v, m = 0) => [(RASTER.x0 + RASTER.x1) / 2, v + 0.5, (rect[2] - 2 * m) / (RASTER.x1 - RASTER.x0)];

export const BASE = { rect: R_BIG, cam: camFit(R_BIG), radius: 26, alpha: 1, persist: 1, tau: 800, ghost: 0, blank: 0, scan: 1, spot: 0, dim: 0, bezel: 1 };
const NUM = ['radius', 'alpha', 'persist', 'tau', 'ghost', 'blank', 'scan', 'spot', 'dim', 'bezel'];

export function blend(a, b, k) {
  const o = { ...b };
  o.rect = a.rect.map((v, i) => lerp(v, b.rect[i], k));
  // zoom travels in log space; the centre follows so that the move looks like one camera push
  const z = Math.exp(lerp(Math.log(a.cam[2]), Math.log(b.cam[2]), k));
  const kz = Math.abs(a.cam[2] - b.cam[2]) < 1e-6 ? k : (1 / a.cam[2] - 1 / z) / (1 / a.cam[2] - 1 / b.cam[2]);
  o.cam = [lerp(a.cam[0], b.cam[0], kz), lerp(a.cam[1], b.cam[1], kz), z];
  for (const n of NUM) o[n] = lerp(a[n], b[n], k);
  return o;
}

// keys: [{ t, move, ...changes }]: at time t the state has arrived; the move there takes `move` seconds
export function track(t, start, keys) {
  let cur = { ...start };
  for (const key of keys) {
    const { t: t1, move = 1, ease = easeInOut, ...change } = key;
    if (t <= t1 - move) continue;
    const target = { ...cur, ...change };
    cur = t >= t1 ? target : blend(cur, target, ease((t - (t1 - move)) / move));
  }
  return cur;
}

export const toStage = (st, x, y) => [st.rect[0] + st.rect[2] / 2 + (x - st.cam[0]) * st.cam[2], st.rect[1] + st.rect[3] / 2 + (y - st.cam[1]) * st.cam[2]];

// beam position from a list of legs: [t0, t1, speed at t0, speed at t1] in color clocks per second.
// `from` is where the beam is at the first leg's t0.
export function beamPath(t, from, legs) {
  let idx = from;
  for (const [t0, t1, s0, s1 = s0] of legs) {
    if (t <= t0) return idx;
    const d = Math.min(t, t1) - t0, T = t1 - t0;
    idx += s0 * d + (s1 - s0) * d * d / (2 * T);
    if (t <= t1) return idx;
  }
  return idx;
}
export const wrap = (idx) => ((idx % N) + N) % N;

// per-frame helper bound to the current time, language and chapter
export function makeS(t, tl, lang, ink, machine, ci) {
  const M = (n) => { const v = tl.marks[n]; if (v === undefined) throw new Error(`unknown cue "${n}"`); return v; };
  const T = (x) => (typeof x === 'number' ? x : M(x));
  const t0 = tl.chapters[ci].t, t1 = ci + 1 < tl.chapters.length ? tl.chapters[ci + 1].t : tl.duration;
  return {
    t, tl, lang, ink, machine, M, T, t0, t1, ci,
    k: (n, dur = 0.5, off = 0) => smooth((t - T(n) - off) / dur),          // 0 -> 1 after a cue
    lin: (n, dur = 1, off = 0) => clamp((t - T(n) - off) / dur),
    on: (n, off = 0) => t >= T(n) + off,
    win: (a, b, fi = 0.4, fo = 0.4) => Math.min(smooth((t - T(a)) / fi), 1 - smooth((t - (T(b) - fo)) / fo)),
    L: (en, de) => (lang === 'de' ? de : en),
    vis: Math.min(smooth((t - t0) / 0.5), ci + 1 < tl.chapters.length ? 1 - smooth((t - (t1 - 0.45)) / 0.45) : 1),
    // which picture of the running program is on screen: it only advances while the film shows real time
    pic: (when = t) => {
      const runs = [[0, M('hook3.exists')], [M('ch.fb'), M('ch.clk')], [M('ch.end'), M('end1.perf')]];
      let s = 0; for (const [a, b] of runs) s += Math.max(0, Math.min(when, b) - a);
      // start the program at a moment that leaves the boat left of the sun while the film studies the still picture
      const still = Math.floor((runs[0][1] - runs[0][0] + runs[1][1] - runs[1][0]) * 60);
      const head = ((((52 - 20 - Math.floor(still / 8)) % 160) + 160) % 160) * 8 + (8 - (still % 8)) % 8;
      return Math.floor(s * 60) + head;
    },
  };
}
