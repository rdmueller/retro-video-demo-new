// What all chapters share: time measured from spoken cues, the camera, colours, lettering,
// and simulations that can be asked for any moment.
import { Ink, SANS, MONO, clamp, lerp, smooth, easeInOut } from '../../beam/js/gfx/ink.js';
import { place } from './gfx/studio.js';
export { clamp, lerp, smooth, easeInOut, easeOut, easeIn, back } from '../../beam/js/gfx/ink.js';
export { place };

export const W = 1920, H = 1080;
export const INK = { text: '#15181f', soft: '#4d5563', paper: '#ffffff', red: '#e23b22', blue: '#1668d8', green: '#128a4b', gold: '#f2a100', pink: '#e2458f', white: '#f4f6fa', grey: '#9aa3b2' };
export const COL = { red: [0.90, 0.25, 0.15], blue: [0.10, 0.42, 0.86], green: [0.10, 0.60, 0.32], gold: [1.0, 0.70, 0.08], pink: [0.93, 0.32, 0.60], dark: [0.11, 0.12, 0.15], paper: [0.97, 0.965, 0.95], grey: [0.70, 0.72, 0.76], white: [1, 1, 1] };
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------- lettering ----------
export class Pen extends Ink {
  // k: pixels per unit of the stage, ox/oy: how far the window is wider or higher than the stage
  frame(w, h, k, ox, oy, z) { const c = this.ctx; if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(k, 0, 0, k, ox * k, oy * k); c.globalAlpha = 1; this.base = 1; this.z = z; this.ox = ox; this.oy = oy; }
  font(o) { return o.big ? `${o.weight || 900} ${(o.size || 60)}px "Big Shoulders", ${SANS}` : `${o.weight || 500} ${(o.size || 40)}px ${o.mono ? MONO : SANS}`; }
  // a line of explanation, larger on small screens; `to` draws a hair line to the thing it names
  label(str, x, y, o = {}) {
    const size = (o.size || 42) * this.z, a = o.alpha ?? 1; if (a * this.base <= 0.004) return;
    const lines = String(str).split('\n'), dy = size * 1.18, y0 = o.base === 'middle' ? y - (lines.length - 1) * dy / 2 : y;
    // nothing runs out of the picture at the sides
    if (o.stay !== false) { const w = Math.max(...lines.map((l) => this.measure(l, { weight: 600, ...o, size }))), al = o.align || 'left', x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x, m = o.plate ? size * 0.42 + 14 : 14; if (x0 < 1920 + this.ox) x -= Math.max(0, x0 + w + m - 1920 - this.ox); if (x0 + w > -this.ox) x += Math.max(0, m - this.ox - x0); }
    if (o.to) { const [tx, ty] = o.to, c = o.line || o.color || INK.text; this.line(x + (o.lx || 0), y + (o.ly || 0), tx, ty, { color: c, lw: 3, alpha: a * 0.8 }); this.circle(tx, ty, 7, { fill: c, alpha: a }); }
    if (o.plate) { const w = Math.max(...lines.map((l) => this.measure(l, { weight: 600, ...o, size }))), p = size * 0.42, al = o.align || 'left', x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x, top = o.base === 'middle' ? y0 - size * 0.62 : y0 - size * 0.98; this.rect(x0 - p, top - p * 0.35, w + 2 * p, dy * (lines.length - 1) + size * 1.24 + p * 0.7, { fill: o.plate === true ? 'rgba(255,255,255,0.92)' : o.plate, r: size * 0.28, alpha: a }); }
    lines.forEach((l, i) => this.text(l, x, y0 + i * dy, { weight: 600, color: INK.text, ...o, size, alpha: a }));
  }
}

// ---------- time ----------
// the moment the light goes on
export const LAMP = { pong: ['pong1.lie', -0.1], inv: ['inv1.slow', -0.3], pac: ['pac1.none', -0.25], tet: ['tet2.table', -0.4], smb: ['smb1.size', -0.1], kart: ['kart1.lie', 0.3], doom: ['doom1.lie', 0.1], sm64: ['sm641.lie', 0.2], gta: ['gta1.lie', 0.2], now: ['now2.lie', 0.2] };
// The second half of a chapter: the model folds back, the game runs in the dark for a moment, and the
// light goes on once more. on: the moment it does; off: when it goes out again, if not at the very end.
export const SECOND = {
  pong: { on: ['pong3.lie', -0.1] }, inv: { on: ['inv3.lie', -0.1], off: ['inv3.next', -0.5] }, pac: { on: ['pac3.lie', 0.5], off: ['pac3.next', -0.4] }, tet: { on: ['tet3.lab', -0.2], off: ['tet3.next', -0.4] }, smb: { on: ['smb3.lie', 0] },
  kart: { on: ['kart3.lie', -0.1] }, doom: { on: ['doom3.lie', -0.1], off: ['doom3.next', -0.5] }, sm64: { on: ['sm643.lie', -0.1], off: ['sm643.in', 1.35] }, gta: { on: ['gta3.lie', -0.1], off: ['gta3.next', -0.5] }, now: { on: ['now3.lie', -0.1], off: ['now3.fifty', -0.6] },
};
export const split = (tl, id) => (SECOND[id] ? tl.marks[`${id}3`] - 1.9 : null);
// part: 0 or 1 for one half of the chapter, left out: the one that is on
export function makeS(t, tl, ci, part) {
  const M = (n) => { const v = tl.marks[n]; if (v === undefined) throw new Error(`unknown cue "${n}"`); return v; }, T = (x) => (typeof x === 'number' ? x : M(x)), ch = tl.chapters[ci], cut = split(tl, ch.id), second = cut !== null && (part ?? (t >= cut ? 1 : 0)) === 1, t1 = cut !== null && !second ? cut : ch.end;
  return {
    t, tl, lang: tl.lang, M, T, ch, t0: second ? cut : ch.t, t1, ci, second,
    first: second ? makeS(t, tl, ci, 0) : null,                         // the clock of the first half: the game goes on where it stopped
    k: (n, dur = 0.5, off = 0) => smooth((t - T(n) - off) / dur),       // 0 -> 1 after a cue
    lin: (n, dur = 1, off = 0) => clamp((t - T(n) - off) / dur),
    on: (n, off = 0) => t >= T(n) + off,
    win: (a, b, fi = 0.4, fo = 0.4) => Math.min(smooth((t - T(a)) / fi), 1 - smooth((t - (T(b) - fo)) / fo)),
    L: (en, de) => (tl.lang === 'de' ? de : en),
    out: 1 - smooth((t - (t1 - 0.85)) / 0.7),                           // everything folds back at the end of a half
    // the light of the second half
    lamp(dur = 0.9) { const { on, off } = SECOND[ch.id]; return this.k(on[0], dur, on[1]) * this.out * (off ? 1 - this.k(off[0], 1.0, off[1]) : 1); },
  };
}

// ---------- camera ----------
// looks at a point from an angle and a distance; between two views all of these move together, so it orbits
// what it looks at stands right of the middle, the left belongs to the lettering (`shift`)
export const HOME = { at: [0, 0, 0], yaw: 0, pitch: 0, dist: 5.04, fov: 34, shift: 0.09 };
export const between = (c, g, k) => (k <= 0 ? c : k >= 1 ? g : { at: mix3(c.at, g.at, k), yaw: lerp(c.yaw, g.yaw, k), pitch: lerp(c.pitch, g.pitch, k), dist: Math.exp(lerp(Math.log(c.dist), Math.log(g.dist), k)), fov: lerp(c.fov, g.fov, k), shift: lerp(c.shift, g.shift, k) });
export function cams(t, start, keys) {
  let c = { ...start };
  for (const { t: t1, move = 1.2, ease = easeInOut, ...o } of keys) { if (t <= t1) break; c = between(c, { ...c, ...o }, ease((t - t1) / move)); }
  return c;
}
export function toCam(c) { const y = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180, s = -c.shift * c.dist, A = [c.at[0] + Math.cos(y) * s, c.at[1], c.at[2] - Math.sin(y) * s]; return { at: A, fov: c.fov, eye: [A[0] + Math.sin(y) * Math.cos(p) * c.dist, A[1] + Math.sin(p) * c.dist, A[2] + Math.cos(y) * Math.cos(p) * c.dist] }; }

// ---------- simulations ----------
// make() gives the state at the start, step(state, n) changes it; at(n) answers for every n and
// keeps copies on the way, so that jumping back does not mean starting again
export class Sim {
  constructor(make, step, copy = (s) => structuredClone(s), every = 240) { this.step = step; this.copy = copy; this.every = every; this.keys = [make()]; this.s = copy(this.keys[0]); this.n = 0; }
  at(n) {
    n = Math.max(0, Math.floor(n)); if (n < this.n || n - this.n > this.every * 2) { const k = Math.min(this.keys.length - 1, Math.floor(n / this.every)); if (n < this.n || k * this.every > this.n) { this.s = this.copy(this.keys[k]); this.n = k * this.every; } }
    while (this.n < n) { this.step(this.s, this.n); this.n++; if (this.n % this.every === 0 && this.keys.length === this.n / this.every) this.keys.push(this.copy(this.s)); }
    return this.s;
  }
}

// a drawing on a 2D canvas that becomes a texture of the studio
export function print(st, name, w, h, draw, o = {}) { let t = st.has(name); if (t && !o.live) return t; const c = print.cache.get(name) || Object.assign(document.createElement('canvas'), { width: w, height: h }); if (o.live) print.cache.set(name, c); const x = c.getContext('2d'); x.clearRect(0, 0, w, h); draw(x, w, h); return st.image(name, w, h, c, { soft: true, ...o }); }
print.cache = new Map();
export { SANS, MONO };
