// Boot, playback and controls. The film itself is a pure function of time: film.frame(t).
import { createGL, Programs } from '../../resolution/js/gfx/gl.js';
import { Renderer } from '../../resolution/js/gfx/renderer.js';
import { clamp } from '../../resolution/js/math.js';
import { Tube } from './tube.js';
import { Television, Director } from './director.js';
import { Valley } from './valley.js';
import { cues } from './cues.js';
import { makeScore, Clock } from './player.js';
import { Hud } from './hud.js';
import { DURATION, CHAPTERS, B, bar } from './time.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), stage = $('stage'), canvas = $('screen'), cover = $('cover'), breathe = () => new Promise((r) => setTimeout(r, 0));
const part = { island: 0, shaders: 0, scenes: 0, score: 0 }, WEIGHT = { island: 0.35, shaders: 0.2, scenes: 0.2, score: 0.25 };
const progress = (k, v, text) => { part[k] = Math.max(part[k], v); const f = Math.round(Object.keys(part).reduce((a, n) => a + part[n] * WEIGHT[n], 0) * 100); $('load').style.setProperty('--f', `${f}%`); $('load').ariaValueNow = f; if (text) $('step').textContent = text; };
const fail = (e) => { console.error(e); window.__error = String((e && e.stack) || e); cover.hidden = false; cover.classList.remove('gone'); cover.classList.add('error'); $('step').hidden = false; $('step').textContent = /WebGL2|floating/.test(String(e)) ? `${e.message} A current desktop browser with hardware acceleration will play it.` : 'The film could not start. Reloading the page may help.'; };
const open = (t) => t >= bar(B.today) && t < bar(B.home);

async function boot() {
  const gl = createGL(canvas), P = new Programs(gl), tube = new Tube(gl, P), set = new Television(tube), hud = new Hud(stage), clock = new Clock(), born = performance.now(); let film = null; await P.ready();

  // ---------- size: the canvas follows the window, the picture of the finale follows the machine ----------
  const view = { dirty: 40, t: -1, jump: 0, slow: 0, fast: 0, cap: 1, at: 0, title: true };
  const fit = () => {
    const r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2, 2560 / r.width), w = Math.max(16, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const s = r.width / w; hud.place(set.rect(set.cover).map((v) => v * s), r.width, r.height); if (film) film.prepare(); view.dirty = 40; if (view.title) set.title((performance.now() - born) / 1000);
  };
  const still = (t, w, h, n = 6) => { canvas.width = w; canvas.height = h; const a = performance.now(); if (open(t)) film.open(t, 0, n); else film.frame(t); sync(); return { ms: performance.now() - a, err: gl.getError() }; }, sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  fit(); new ResizeObserver(fit).observe(stage); const attract = () => { if (!view.title) return; set.title((performance.now() - born) / 1000); requestAnimationFrame(attract); }; if (!q.has('still') && !q.has('t')) attract(); else { view.title = false; cover.hidden = true; }

  const R = new Renderer(gl, canvas); await breathe(); const world = await Valley.make(gl, R.P, (p) => progress('island', p, 'Raising an island')); progress('island', 1); await breathe(); film = new Director(tube, R, world);
  const hush = q.has('still') || q.has('t') || q.has('silent'), score = hush ? null : makeScore(cues(film.scenes), (p) => progress('score', p)).catch((e) => { console.warn('No sound:', e); progress('score', 1); return null; });
  await Promise.all([R.P.ready((p) => progress('shaders', p, 'Compiling shaders')), ...['400', '600'].map((w) => document.fonts.load(`${w} 18px "Plex Sans"`, 'Aa'))]); R.init(); world.init(); progress('shaders', 1, 'Plugging in eight machines');
  window.__film = { gl, film, still, R, world, clock, view, setScale: (s) => { film.scale = s; view.frozen = true; fit(); } }; if (q.has('still')) { window.__ready = true; return; }

  // every set once, so that nothing is compiled or uploaded during the film; the finale is timed
  const VISIT = [1.5, 14, 21, 28, 38, 46, 53, 61, 63, 65, 71, 76, 78.5, 79.7, 81]; film.scale = 0.25; for (let i = 0; i < VISIT.length; i++) { film.frame(bar(VISIT[i])); sync(); if (view.title) set.title((performance.now() - born) / 1000); progress('scenes', i / VISIT.length); await breathe(); }
  if (q.has('scale')) { film.scale = Number(q.get('scale')); view.frozen = true; }
  else { const time = (s) => { film.scale = s; film.last = null; film.open(bar(72), 0); sync(); const a = performance.now(); film.open(bar(72), 0, 4); sync(); return (performance.now() - a) / 4; }, s1 = 0.3, s2 = 0.6, a = time(s1), b = time(s2), k = Math.max(1e-3, (b - a) / (s2 * s2 - s1 * s1)), base = Math.max(0, a - k * s1 * s1); film.scale = clamp(Math.sqrt(Math.max(1, 11.5 - base) / k), 0.3, 1); view.bench = { a, b, base, k }; if (view.title) set.title((performance.now() - born) / 1000); }
  film.last = null; fit(); progress('scenes', 1, 'Writing down the music');

  // ---------- one frame ----------
  const draw = (t) => { const jumped = view.jump !== clock.jump || view.t < 0, dt = jumped ? 0 : Math.max(0, t - view.t); view.jump = clock.jump; film.frame(t, dt < 0.25 ? dt : 0); view.t = t; hud.update(t); };
  let last = performance.now(), ended = false;
  const loop = (now) => {
    requestAnimationFrame(loop); const gap = now - last; last = now; const t = clock.now(); clock.rally();
    if (!ended && t >= DURATION) { ended = true; $('end').hidden = false; stage.classList.add('ended'); $('again').focus({ preventScroll: true }); }
    if (clock.playing || view.jump !== clock.jump) view.dirty = 40; if (view.dirty > 0) { view.dirty--; draw(t); ui(Math.min(t, DURATION)); }
    if (clock.playing && !view.frozen && open(t) && gap < 250) {          // too slow for a while: fewer pixels. Fast for long: try more
      view.slow = gap > 21 ? view.slow + gap : Math.max(0, view.slow - gap * 0.6); view.fast = gap < 18 ? view.fast + gap : 0; const s = film.scale;
      if (view.slow > 600 && s > 0.3 && now - view.at > 1200) { view.cap = s * 0.97; film.scale = Math.max(0.3, s * 0.84); view.slow = view.fast = 0; view.at = now; film.prepare(); } else if (view.fast > 8000 && s < view.cap) { film.scale = Math.min(view.cap, s * 1.1); view.fast = 0; view.at = now; film.prepare(); }
    }
  };

  // ---------- controls ----------
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, marks = CHAPTERS.map((c, i) => { const e = document.createElement('i'), z = CHAPTERS[i + 1]?.t ?? DURATION; e.style.flex = String(z - c.t); $('marks').append(e); return { e, a: c.t, z, c }; });
  const ui = (t) => { for (const m of marks) m.e.style.setProperty('--f', `${clamp((t - m.a) / (m.z - m.a), 0, 1) * 100}%`); $('clock').textContent = `${fmt(t)} / ${fmt(DURATION)}`; $('scrub').ariaValueNow = Math.round(t); $('scrub').ariaValueText = fmt(t); }; $('scrub').ariaValueMax = Math.round(DURATION);
  let idle = 0; const wake = () => { stage.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (clock.playing && !$('bar').matches(':focus-within, :hover')) stage.classList.add('idle'); }, 2200); };
  const paint = () => { stage.classList.toggle('paused', !clock.playing); $('play').ariaLabel = clock.playing ? 'Pause' : 'Play'; wake(); };
  const seek = async (t) => { ended = false; $('end').hidden = true; stage.classList.remove('ended'); await clock.seek(clamp(t, 0, DURATION - 0.05)); paint(); }, toggle = async () => { if (clock.playing) clock.pause(); else await clock.play(); paint(); }, again = async () => { await seek(0); await clock.play(); paint(); };
  const mute = () => { clock.mute(!clock.muted); stage.classList.toggle('muted', clock.muted); }, full = () => { if (document.fullscreenElement) document.exitFullscreen(); else (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(document.documentElement); };
  const chapter = (d) => { const L = CHAPTERS.map((c) => c.t), t = clock.now(); seek(d > 0 ? L.find((x) => x > t + 0.1) ?? bar(B.home) : [...L].reverse().find((x) => x < t - 1.5) ?? 0); };
  $('play').onclick = toggle; $('mute').onclick = mute; $('full').onclick = full; $('again').onclick = again; canvas.ondblclick = full; canvas.onclick = () => { if (!cover.classList.contains('gone') && !cover.hidden) return; if (matchMedia('(pointer: coarse)').matches && stage.classList.contains('idle')) wake(); else toggle(); };
  const at = (e) => { const r = $('scrub').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }; let drag = false;
  const hover = (e) => { const f = at(e), t = f * DURATION, m = marks.find((x) => t < x.z) || marks[marks.length - 1]; $('tip').style.left = `${f * 100}%`; $('tip').textContent = `${fmt(t)}  ${m.c.year}`; marks.forEach((x) => x.e.classList.toggle('over', x === m)); return t; };
  $('scrub').onpointerdown = (e) => { drag = true; $('scrub').setPointerCapture(e.pointerId); seek(hover(e)); }; $('scrub').onpointermove = (e) => { const t = hover(e); if (drag) seek(t); }; $('scrub').onpointerup = $('scrub').onpointercancel = () => { drag = false; }; $('scrub').onpointerleave = () => marks.forEach((x) => x.e.classList.remove('over'));
  const KEYS = { ' ': toggle, k: toggle, ArrowLeft: () => seek(Math.min(clock.now(), DURATION) - 5), ArrowRight: () => { if (!ended) seek(clock.now() + 5); }, n: () => chapter(1), p: () => chapter(-1), f: full, m: mute, Home: () => seek(0) };
  const keys = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const f = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!f || (e.key === ' ' && e.target.closest('button, a'))) return; e.preventDefault(); f(); }; addEventListener('pointermove', wake);
  let asleep = false; document.addEventListener('visibilitychange', () => { if (document.hidden && clock.playing) { clock.pause(); asleep = ended; paint(); } else if (!document.hidden && asleep) { asleep = false; clock.play().then(paint); } });

  if (q.has('t')) { clock.at = clamp(Number(q.get('t')) || 0, 0, DURATION + 60); clock.jump++; $('bar').hidden = false; stage.classList.add('paused'); addEventListener('keydown', keys); requestAnimationFrame(loop); window.__ready = true; return; }
  const buffer = await score; progress('score', 1); $('load').hidden = $('step').hidden = true; $('start').hidden = false; $('start').focus({ preventScroll: true });
  $('start').onclick = async () => { $('start').disabled = true; clock.open(buffer); view.title = false; cover.classList.add('gone'); setTimeout(() => { cover.hidden = true; }, 400); $('bar').hidden = false; addEventListener('keydown', keys); last = performance.now(); await clock.play(); requestAnimationFrame(loop); paint(); };
  window.__ready = true;
}
boot().catch(fail);
