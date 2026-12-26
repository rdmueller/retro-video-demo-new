// Scenes, cues and the clock. A scene is a pure function of the time since each of its cues.
// In the film the narration fires the cues, on stage the speaker does. Both can go back.
import { SCRIPT, CHAPTERS, OUTRO, parseTake } from './script.js';
import { CLOCK } from './clock.js';
import { TIMING } from './timing.js';
import { runOn, drawCord, resample, mix } from './thread.js';

export const W = 1600, H = 900;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const lerp = (a, b, f) => a + (b - a) * f;
export const THEMES = {
  day: { bg: [223, 232, 230], fg: '#0e2a2f', thread: '#c42a17', shade: '#7e1509' },
  deep: { bg: [11, 43, 50], fg: '#e6f1ef', thread: '#ff6a4d', shade: '#a8331d' },
};

// every scene with a text: the film, and the block about the clock that only the stage shows
export const ROWS = Object.fromEntries([...SCRIPT, ...CLOCK].map((s) => [s.id, s]));
export const PARSED = {};
for (const s of Object.values(ROWS)) PARSED[s.id] = { de: parseTake(s.de), en: parseTake(s.en) };

// where every scene and every cue lies on the film's clock, per language
export function buildTimeline(lang) {
  const scenes = [], subs = []; let t = 0;
  for (const s of SCRIPT) {
    const p = PARSED[s.id][lang], e = TIMING[lang]?.[s.id] || guess(p), start = t + (scenes.length ? s.gap * 0.42 : 0), say = t + s.gap;
    const cues = { 0: 0 }; for (const [k, v] of Object.entries(e.marks)) cues[k] = say - start + v;
    for (const x of e.subs) subs.push({ t0: say + x.t0, t1: say + x.t1, text: x.text });
    if (scenes.length) scenes[scenes.length - 1].end = start;
    scenes.push({ id: s.id, ch: s.ch, start, say, dur: e.dur, end: say + e.dur, cues, segs: e.segs, lufs: e.lufs, subs: e.subs });
    t = say + e.dur;
  }
  const duration = t + OUTRO; scenes[scenes.length - 1].end = duration;
  const chapters = CHAPTERS.map((c) => ({ id: c.id, label: c[lang], t: scenes.find((x) => x.ch === c.id)?.start ?? duration }));
  return { lang, scenes, subs, chapters, duration, spoken: t };
}
function guess(p) {                  // before the narration exists
  const k = 1 / 14.5; return { dur: p.spoken.length * k, segs: [], lufs: -20, marks: Object.fromEntries(Object.entries(p.marks).map(([n, i]) => [n, i * k])), subs: p.subs.map((x) => ({ t0: x.from * k, t1: x.to * k, text: x.text })) };
}
export function translate(t, A, B) { // the same moment of the story in the other language
  const i = Math.max(0, A.scenes.findLastIndex((s) => s.start <= t)), a = A.scenes[i], b = B.scenes[i]; return b.start + (b.end - b.start) * clamp((t - a.start) / (a.end - a.start));
}

// from daylight to the deep: through the green of the water, not through grey
export const TEAL = [47, 112, 118];
export const water = (d) => { const [a, b, f] = d < 0.5 ? [THEMES.day.bg, TEAL, d * 2] : [TEAL, THEMES.deep.bg, d * 2 - 1]; return a.map((c, i) => Math.round(lerp(c, b[i], f))); };

// what a scene sees
export class State {
  constructor(cues, now, T, lang, extra) { this.cues = cues; this.now = now; this.T = T; this.lang = lang; Object.assign(this, extra); }
  e(c) { const a = this.cues[c]; return a === undefined ? -1e6 : this.now - a; }                          // seconds since a cue
  p(c, dur = 0.6, delay = 0) { return ease((this.e(c) - delay) / dur); }                                    // eased 0..1 since a cue
  l(c, dur = 1, delay = 0) { return clamp((this.e(c) - delay) / dur); }                                     // the same without easing
  on(c) { return this.e(c) >= 0; }
}

export const SCENES = {};
export const scene = (id, def) => { SCENES[id] = { id, theme: 'day', ...def }; };

const $ = (sel, root = document) => root.querySelector(sel);

export class Stage {
  constructor(host, world) {
    this.host = host; this.world = world; this.box = $('#box', host); this.cord = $('#cord', host); this.g = this.cord.getContext('2d'); this.roots = {}; this.lang = 'de'; this.shown = null; this.level = () => 0; this.user = {};
    new ResizeObserver(() => this.resize()).observe(host); this.resize();
  }
  resize() {
    const r = this.host.getBoundingClientRect(), fit = Math.min(r.width / W, r.height / H) || 1, k = this.cover ? Math.max(fit, r.width / W) : fit; this.k = k; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.box.style.transform = `translate(${(r.width - W * k) / 2}px, ${(r.height - H * k) / 2}px) scale(${k})`; const ex = (this.ex = Math.min(600, Math.max(0, (r.width / k - W) / 2))), ey = (this.ey = Math.min(1100, Math.max(0, (r.height / k - H) / 2)));   // what the window shows beyond the 16:9 stage: sea and thread run on there
    for (const c of [this.cord, $('#gl', this.host)]) Object.assign(c.style, { left: `${-ex}px`, top: `${-ey}px`, width: `${W + 2 * ex}px`, height: `${H + 2 * ey}px` });
    const px = Math.max(1, Math.round((W + 2 * ex) * k * this.dpr)), py = Math.max(1, Math.round((H + 2 * ey) * k * this.dpr)); if (this.cord.width !== px || this.cord.height !== py) { this.cord.width = px; this.cord.height = py; } this.world?.resize(k, ex, ey, this.dpr); this.host.classList.toggle('upright', r.height > r.width * 1.05); this.dirty = true;
  }
  setLang(l) { if (l === this.lang && Object.keys(this.roots).length) return; this.lang = l; for (const x of Object.values(this.roots)) x.root.remove(); this.roots = {}; this.shown = null; }
  root(id) {                           // the scene's elements, built when first needed
    if (this.roots[id]) return this.roots[id];
    const def = SCENES[id], root = document.createElement('section'), L = this.lang; root.className = `scene ${def.theme}`; root.dataset.id = id; root.style.visibility = 'hidden';
    const first = ROWS[id]?.first || def.first, title = def.title ? def.title[L] : ROWS[id]?.title[L], q = first?.[L];      // first: the question above the scene until the cue that answers it
    let r = {};
    try { root.innerHTML = `${title && !def.untitled ? `<h2 data-k="h2">${title}</h2>${q ? `<h2 data-k="h2q">${q}</h2>` : ''}` : ''}${def.html ? def.html(L) : ''}`; } catch (err) { console.error(id, err); root.innerHTML = `<h2>${title}</h2>`; }      // a scene that fails still shows its sentence
    $('#scenes', this.box).appendChild(root); for (const el of root.querySelectorAll('[data-k]')) r[el.dataset.k] = el; for (const el of root.querySelectorAll('[data-l]')) (r[el.dataset.l] ||= []).push(el);
    const me = { root, r, def, first }; this.roots[id] = me; try { def.build?.(r, L, this, root); } catch (err) { console.error(id, err); } return me;
  }
  // i: scene, st: its state, prev: the scene before and its final state
  render(id, st, prevId, prevSt) {
    const now = st.now, cur = this.root(id), prev = prevId ? this.root(prevId) : null;
    if (this.world) { const w = cur.def.world ? cur : null, p = prev?.def.world && now < 0.8 && !w ? { cur: prev, st: prevSt } : null; this.world.frame(w, st, p, ease(now / 0.8), this); }
    const vis = new Set([id]); if (prev && now < 0.4) vis.add(prevId);
    for (const [k, x] of Object.entries(this.roots)) { const v = vis.has(k); if (x.vis !== v) { x.vis = v; x.root.style.visibility = v ? 'visible' : 'hidden'; x.root.inert = k !== id; } }
    if (vis.has(prevId) && prev !== cur) { this.run(prev, prevSt); prev.root.style.opacity = 1 - ease(now / 0.35); }
    cur.root.style.opacity = prev ? ease((now - 0.1) / 0.45) : ease(now / 0.6);
    this.run(cur, st);
    const deep = (x, s) => x.def.deep?.(s) ?? (x.def.theme === 'deep' ? 1 : 0), d1 = deep(cur, st), f = ease(now / 0.8), d = prev ? lerp(deep(prev, prevSt), d1, f) : d1;
    this.host.style.setProperty('--bg', `rgb(${water(d)})`); this.host.dataset.theme = d > 0.5 ? 'deep' : 'day'; if (cur.def.deep) { const k = d1 > 0.5 ? 'deep' : 'day'; if (cur.kind !== k) { cur.kind = k; cur.root.className = `scene ${k}`; } }
    // the thread
    const A = this.thread(cur, st), g = this.g, k = this.k * this.dpr, { ex, ey } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cord.width, this.cord.height); g.setTransform(k, 0, 0, k, ex * k, ey * k);
    let P = A.P, w = A.w, a = A.a; const move = cur.def.settle ?? 1.15;
    if (prev && now < move) { const B = this.thread(prev, prevSt), q = ease(now / move); P = mix(B.P, P, q); w = lerp(B.w, w, q); a = lerp(B.a, a, q); }
    if (st.speaks && !cur.def.voice) P = P.map(([x, y], i) => { return [x, y + 22 * st.level * Math.sin((Math.PI * i) / (P.length - 1)) * Math.sin(x * 0.044 + st.T * 9) * Math.cos(x * 0.0137 - st.T * 5.3)]; });      // the machine speaks: the thread is its voice
    const col = d > 0.5 ? THEMES.deep : THEMES.day; const halo = cur.def.halo && now > 0.4 ? `rgb(${water(d)})` : null; drawCord(g, runOn(P, ex, ey), { w, color: col.thread, shade: col.shade, alpha: a, halo, ex, ey }); this.last = P;
    for (const e of A.more || []) drawCord(g, runOn(resample(e.pts, 120), ex, ey), { ex, ey, w: e.w ?? 6, color: col.thread, shade: col.shade, alpha: (e.a ?? 1) * (prev ? ease(now / move) : 1), halo });
    this.cord.style.zIndex = cur.def.over ? 4 : 1;
  }
  run(x, st) { if (x.first) { show(x.r.h2, st.p(x.first.at, 0.4, 0.2)); show(x.r.h2q, 1 - st.p(x.first.at, 0.25)); } try { x.def.frame?.(st, x.r, this); } catch (err) { if (!x.bad) { x.bad = true; console.error(x.def.id, err); } } }
  thread(x, st) {
    let t; try { t = x.def.thread?.(st, x.r, this); } catch (err) { if (!x.bad) { x.bad = true; console.error(x.def.id, err); } } t ||= { pts: [[-60, 860], [1660, 860]], a: 0 };
    const P = resample(t.pts), sway = t.sway ?? 0; if (sway) for (let i = 0; i < P.length; i++) { const u = i / (P.length - 1), q = Math.sin(Math.PI * u) * sway; P[i][1] += q * (Math.sin(st.T * 0.53 + u * 5.1) + 0.6 * Math.sin(st.T * 0.831 + u * 9.7)); P[i][0] += q * 0.5 * Math.sin(st.T * 0.377 + u * 6.3); }
    return { P, w: t.w ?? 9, a: t.a ?? 1, more: t.more };
  }
}

// small helpers for the scenes
export const show = (el, f, dy = 0) => { if (!el) return; const o = clamp(f); el.style.opacity = o; el.style.visibility = o < 0.004 ? 'hidden' : ''; if (dy) el.style.transform = `translateY(${(1 - o) * dy}px)`; };
export const at = (x, y, w, h) => `position:absolute;left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}${h ? `height:${h}px;` : ''}`;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function rand(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a value the audience can drag: el moves along x between x0 and x1 (stage units); set(f) gets 0..1
export function handle(stage, el, x0, x1, key, label) {
  el.classList.add('handle'); el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', label); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 100);
  const put = (f) => { stage.user[key] = clamp(f); el.setAttribute('aria-valuenow', Math.round(clamp(f) * 100)); stage.dirty = true; }, from = (e) => { const r = stage.box.getBoundingClientRect(); return ((e.clientX - r.left) / stage.k - x0) / (x1 - x0); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); el.dataset.drag = 1; stage.onGrab?.(); put(from(e)); }); el.addEventListener('pointermove', (e) => { if (el.dataset.drag) put(from(e)); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => delete el.dataset.drag); el.addEventListener('click', (e) => e.stopPropagation());
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key]; if (d && stage.user[key] !== undefined) { e.preventDefault(); e.stopPropagation(); put(stage.user[key] + d); } });
}
