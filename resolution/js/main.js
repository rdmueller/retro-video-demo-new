// Boot, playback and controls. The film itself is a pure function of time: film.state(t).
import { createGL } from './gfx/gl.js';
import { Renderer } from './gfx/renderer.js';
import { Film } from './film.js';
import { World } from './world/world.js';
import { cues } from './cues.js';
import { makeScore, Clock } from './player.js';
import { Hud } from './hud.js';
import { T, DURATION, CHAPTERS, bar } from './time.js';
import { clamp } from './math.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), stage = $('stage'), canvas = $('screen'), cover = $('cover'), cell = 32;
const breathe = () => new Promise((r) => setTimeout(r, 0)), DT = 1 / 60;

// ---------- loading: a row of squares ----------
const part = { island: 0, shaders: 0, scenes: 0, score: 0 }, WEIGHT = { island: 0.25, shaders: 0.2, scenes: 0.2, score: 0.35 };
for (let i = 0; i < cell; i++) $('load').append(document.createElement('i'));
const progress = (k, v, text) => { part[k] = Math.max(part[k], v); const f = Object.keys(part).reduce((a, n) => a + part[n] * WEIGHT[n], 0); [...$('load').children].forEach((e, i) => e.classList.toggle('on', i < Math.round(f * cell))); $('load').ariaValueNow = Math.round(f * 100); if (text) $('step').textContent = text; };
const fail = (e) => { console.error(e); window.__error = String((e && e.stack) || e); cover.hidden = false; cover.classList.remove('gone'); cover.classList.add('error'); $('step').textContent = /WebGL2|floating/.test(String(e)) ? `${e.message} A current desktop browser with hardware acceleration will play it.` : 'The film could not start. Reloading the page may help.'; };

async function boot() {
  const gl = createGL(canvas), R = new Renderer(gl, canvas); await breathe();
  const world = await World.make(gl, R.P, (p) => progress('island', p, 'Raising the island')), film = new Film(gl, world); progress('island', 1, 'Compiling shaders');
  const hush = q.has('still') || q.has('t') || q.has('silent'), score = hush ? null : makeScore(cues(film.studio), (p) => progress('score', p, p < 1 && part.scenes >= 1 ? 'Playing the score' : null)).catch((e) => { console.warn('No sound:', e); progress('score', 1); return null; });
  await R.P.ready((p) => progress('shaders', p)); R.init(); world.init(); progress('shaders', 1, 'Building the sets');

  const still = (t, n = 6, w = canvas.width, h = canvas.height) => { canvas.width = w; canvas.height = h; film.aspect = w / h; R.resize(w, h); R.reset = true; R.frameNo = 0; const s0 = performance.now(); for (let i = n - 1; i >= 0; i--) { const tt = Math.max(0, t - i * DT), s = film.state(tt), p = { cam: film.camera(tt - DT), model: s.model, t: tt - DT }; if (n <= 8) s.blend = Math.max(0.09, 1 / (n - i)); R.render(s, p, film.world); } const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { ms: Math.round((performance.now() - s0) / n), stats: R.stats, err: gl.getError() }; };
  window.__film = { gl, R, film, still }; if (q.has('still')) { cover.hidden = true; window.__ready = true; return; }

  // ---------- size: the canvas follows the window, the picture behind it follows the machine ----------
  let scale = 1, frozen = q.has('scale'); if (frozen) scale = Number(q.get('scale'));
  const fit = () => { const r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2, 2560 / r.width), w = Math.max(16, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } film.aspect = w / h; R.resize(Math.max(320, w * scale), Math.max(320, w * scale) * h / w); view.dirty = 40; };
  const view = { dirty: 40, prev: null, jump: 0, slow: 0, fast: 0, cap: 1, at: 0 };

  // every set once, so that nothing is compiled or uploaded during the film; the heaviest one is timed
  const sync = () => { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const time = (t, w) => { still(t, 1, w, Math.round(w * 9 / 16)); const a = performance.now(); still(t, 4, w, Math.round(w * 9 / 16)); return (performance.now() - a) / 4; };
  const VISIT = [1, 6, 13.5, 16, 21, 29, 32, 40, 45, 47, 51, 55, 59, 63, 68, 74, 76, 80, 83]; for (let i = 0; i < VISIT.length; i++) { still(bar(VISIT[i]), 1, 320, 180); sync(); progress('scenes', i / VISIT.length); await breathe(); }
  if (!frozen) { const a = time(bar(62), 480), b = time(bar(62), 960), k = Math.max(1e-7, (b - a) / (960 * 540 - 480 * 270)), base = Math.max(0, a - k * 480 * 270), r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2, 2560 / r.width); scale = clamp(Math.sqrt(Math.max(1, 11.5 - base) / k / (r.width * r.height * d * d)), 0.3, 1); view.bench = { base, per: k * 1e6, scale }; }
  progress('scenes', 1, 'Playing the score'); new ResizeObserver(fit).observe(stage); fit();

  // ---------- one frame ----------
  const clock = new Clock(), hud = new Hud(); Object.assign(window.__film, { clock, view, setScale: (s) => { scale = s; frozen = true; fit(); } });
  const draw = (t) => {
    const cont = view.prev && view.jump === clock.jump && Math.abs(t - view.prev.t) < 0.25, dt = cont && t > view.prev.t ? t - view.prev.t : DT, s = film.state(t, dt), p = cont ? view.prev : { cam: film.camera(t - DT), model: s.model, t: t - DT }; if (!cont) R.reset = true; view.jump = clock.jump;
    R.render(s, p, film.world); view.prev = { cam: s.cam, model: s.model, t };
  };
  let last = performance.now(), ended = false;
  const loop = (now) => {
    requestAnimationFrame(loop); const gap = now - last; last = now; const t = clock.now();
    if (clock.playing && t >= DURATION - 0.02) { clock.pause(); clock.at = DURATION - 0.02; ended = true; $('end').hidden = false; paint(); $('again').focus({ preventScroll: true }); }
    if (clock.playing || view.jump !== clock.jump) view.dirty = 40; if (view.dirty > 0) { view.dirty--; draw(clock.now()); hud.update(clock.now(), R.stats, now); ui(clock.now()); }
    if (clock.playing && !frozen && gap < 250) {          // too slow for a while: fewer pixels. Fast for long: try more
      view.slow = gap > 21 ? view.slow + gap : Math.max(0, view.slow - gap * 0.6); view.fast = gap < 18 ? view.fast + gap : 0;
      if (view.slow > 700 && scale > 0.3 && now - view.at > 1500) { view.cap = scale * 0.97; scale = Math.max(0.3, scale * 0.86); view.slow = view.fast = 0; view.at = now; fit(); } else if (view.fast > 9000 && scale < view.cap) { scale = Math.min(view.cap, scale * 1.1); view.fast = 0; view.at = now; fit(); }
    }
  };

  // ---------- controls ----------
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, marks = CHAPTERS.map((c, i) => { const e = document.createElement('i'), z = CHAPTERS[i + 1]?.t ?? DURATION; e.style.flex = String(z - c.t); $('marks').append(e); return { e, a: c.t, z, c }; });
  const ui = (t) => { for (const m of marks) m.e.style.setProperty('--f', `${clamp((t - m.a) / (m.z - m.a), 0, 1) * 100}%`); $('clock').textContent = `${fmt(t)} / ${fmt(DURATION)}`; $('scrub').ariaValueNow = Math.round(t); $('scrub').ariaValueText = fmt(t); }; $('scrub').ariaValueMax = Math.round(DURATION);
  let idle = 0; const wake = () => { stage.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (clock.playing && !$('bar').matches(':focus-within, :hover')) stage.classList.add('idle'); }, 2400); };
  const paint = () => { stage.classList.toggle('paused', !clock.playing); $('play').ariaLabel = clock.playing ? 'Pause' : 'Play'; wake(); };
  const seek = async (t) => { ended = false; $('end').hidden = true; await clock.seek(clamp(t, 0, DURATION - 0.05)); paint(); }, toggle = async () => { if (ended) { await seek(0); await clock.play(); } else if (clock.playing) clock.pause(); else await clock.play(); paint(); };
  const mute = () => { clock.mute(!clock.muted); stage.classList.toggle('muted', clock.muted); }, full = () => { if (document.fullscreenElement) document.exitFullscreen(); else (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(document.documentElement); };
  const chapter = (d) => { const L = CHAPTERS.filter((c) => c.name).map((c) => c.t), t = clock.now(); seek(d > 0 ? L.find((x) => x > t + 0.1) ?? T.climb : [...L].reverse().find((x) => x < t - 1.5) ?? 0); };
  $('play').onclick = toggle; $('mute').onclick = mute; $('full').onclick = full; canvas.onclick = () => { if (!cover.classList.contains('gone')) return; if (matchMedia('(pointer: coarse)').matches && stage.classList.contains('idle')) wake(); else toggle(); }; canvas.ondblclick = full; $('again').onclick = async () => { await seek(0); await clock.play(); paint(); };
  const at = (e) => { const r = $('scrub').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }; let drag = false;
  const hover = (e) => { const f = at(e), t = f * DURATION, m = marks.find((x) => t < x.z) || marks[marks.length - 1]; $('tip').style.left = `${f * 100}%`; $('tip').textContent = [fmt(t), m.c.year, m.c.name].filter(Boolean).join('  '); marks.forEach((x) => x.e.classList.toggle('over', x === m)); return t; };
  $('scrub').onpointerdown = (e) => { drag = true; $('scrub').setPointerCapture(e.pointerId); seek(hover(e)); }; $('scrub').onpointermove = (e) => { const t = hover(e); if (drag) seek(t); }; $('scrub').onpointerup = $('scrub').onpointercancel = () => { drag = false; }; $('scrub').onpointerleave = () => marks.forEach((x) => x.e.classList.remove('over'));
  const KEYS = { ' ': toggle, k: toggle, ArrowLeft: () => seek(clock.now() - 5), ArrowRight: () => seek(clock.now() + 5), n: () => chapter(1), p: () => chapter(-1), f: full, m: mute, Home: () => seek(0) };
  const keys = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const f = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!f || (e.key === ' ' && e.target.closest('button, a'))) return; e.preventDefault(); f(); }; addEventListener('pointermove', wake);
  document.addEventListener('visibilitychange', () => { if (document.hidden && clock.playing) { clock.pause(); paint(); } });

  if (q.has('t')) { cover.hidden = true; clock.at = clamp(Number(q.get('t')) || 0, 0, DURATION - 0.02); clock.jump++; $('bar').hidden = false; stage.classList.add('paused'); addEventListener('keydown', keys); requestAnimationFrame(loop); window.__ready = true; return; }
  const buffer = await score; part.score = 1; progress('score', 1); $('load').hidden = $('step').hidden = true; $('start').hidden = false; $('start').focus({ preventScroll: true }); draw(0);
  $('start').onclick = async () => { $('start').disabled = true; clock.open(buffer); $('dot').hidden = true; cover.classList.add('gone'); setTimeout(() => { cover.hidden = true; }, 600); $('bar').hidden = false; addEventListener('keydown', keys); last = performance.now(); await clock.play(); requestAnimationFrame(loop); paint(); };
  window.__ready = true;
}
boot().catch(fail);
