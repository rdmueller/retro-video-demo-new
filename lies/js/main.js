// Start, clock, language, controls.
import { createGL, Programs } from '../../resolution/js/gfx/gl.js';
import { Studio } from './gfx/studio.js';
import { Pen, split } from './kit.js';
import { Film } from './film.js';
import { Sound } from './sound.js';
import { buildTimeline, translate } from './timeline.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), stage = $('stage');
const TEXT = {
  en: { title: 'Ten beautiful lies', tag: 'Ten games the whole world knows, and the trick with which each of them fools your eye', hint: (d) => `${d} · turn the sound on`, start: '▶ Play', replay: '↻ Play again', home: 'more films', sources: 'sources', load: ['Building the games', 'Tuning in the narrator', 'Ready'], note: 'Everything you saw was computed while you watched. The figures and pictures are new drawings in the style of their time; the names belong to their owners.' },
  de: { title: 'Zehn schöne Lügen', tag: 'Zehn Spiele, die jeder kennt, und der Trick, mit dem jedes von ihnen dein Auge täuscht', hint: (d) => `${d} · Ton an`, start: '▶ Start', replay: '↻ Noch einmal', home: 'weitere Filme', sources: 'Quellen', load: ['Spiele werden gebaut', 'Sprecher wird geladen', 'Bereit'], note: 'Alles, was du gesehen hast, wurde beim Zuschauen berechnet. Figuren und Bilder sind neu gezeichnet, im Stil ihrer Zeit; die Namen gehören ihren Inhabern.' },
};
let lang = params.get('lang') || ((navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en'); if (lang !== 'de') lang = 'en';
const timelines = { en: buildTimeline('en'), de: buildTimeline('de') }; let tl = timelines[lang];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, breath = () => new Promise((r) => requestAnimationFrame(() => r()));
const progress = (f, i) => { $('loadbar').style.width = `${Math.round(f * 100)}%`; if (i !== undefined) $('loadtext').textContent = TEXT[lang].load[i]; };

function speak() {
  const T = TEXT[lang]; document.documentElement.lang = lang; for (const [id, s] of [['bootTitle', T.title], ['bootTag', T.tag], ['bootHint', T.hint(fmt(tl.duration))], ['start', T.start], ['replay', T.replay], ['homelink', T.home], ['endsources', T.sources], ['bootsources', T.sources], ['titletext', T.title], ['titlesub', T.tag], ['titlenote', T.note]]) $(id).textContent = s; for (const id of ['endsources', 'bootsources']) $(id).href = `sources.html?lang=${lang}`;
  $('lang').textContent = lang === 'de' ? 'EN' : 'DE'; for (const b of document.querySelectorAll('.langs button')) { b.classList.toggle('on', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); }
  const m = $('marks'); m.textContent = ''; for (const c of tl.chapters.slice(1)) { const i = document.createElement('i'); i.style.left = `${(c.t / tl.duration) * 100}%`; m.appendChild(i); }
}

class Clock {
  constructor(sound) { this.sound = sound; this.playing = false; this.offset = 0; this.t0 = 0; }
  src() { return this.sound.ready ? this.sound.ctx.currentTime : performance.now() / 1000; }
  now() { return this.playing ? this.offset + (this.src() - this.t0) : this.offset; }
  play() { if (this.playing) return; this.t0 = this.src(); this.playing = true; this.sound.play(this.offset, tl); }
  pause() { if (!this.playing) return; this.offset = this.now(); this.playing = false; this.sound.stop(); }
  seek(t) { const was = this.playing; if (was) { this.sound.stop(); this.playing = false; } this.offset = Math.max(0, Math.min(tl.duration - 0.001, t)); if (was) this.play(); }
}

async function boot() {
  speak(); progress(0.03, 0); await Promise.all(['500 20px "Plex Sans"', '600 20px "Plex Sans"', '500 20px "Plex Mono"', '600 20px "Plex Mono"', '700 20px "Big Shoulders"', '900 20px "Big Shoulders"'].map((f) => document.fonts.load(f)));
  const gl = createGL($('gl')), P = new Programs(gl), st = new Studio(gl, P), film = new Film(st, new Pen($('ink')), P); film.setTimeline(tl); await P.ready((f) => progress(0.03 + f * 0.25)); await film.load?.(gl, P, (f) => progress(0.28 + f * 0.4));
  let quality = params.has('q') ? Number(params.get('q')) : 1;
  const size = () => { const r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2) * quality; return [Math.max(2, Math.round(r.width * d)), Math.max(2, Math.round(r.height * d))]; };
  const sound = new Sound(); progress(0.7, 1); try { sound.init(); await sound.load(tl, (f) => progress(0.7 + f * 0.2)); } catch (e) { console.warn('no sound, the film runs without', e); }

  let subsOn = params.get('cc') === '1' || (!params.has('cc') && window.innerWidth < 700), sub = null, titled = false; const still = params.has('t'); let on = still;
  const frame = (t) => {
    const [w, h] = size(), c = $('gl'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } film.frame(t, w, h, { still });
    let s = null; if (subsOn && on) for (const x of tl.subs) if (t >= x.t0 - 0.05 && t <= x.t1 + 0.3) { s = x.text; break; } if (s !== sub) { $('subs').textContent = s || ''; sub = s; }
    const over = t >= tl.marks.end + 2.6 && t < tl.duration; if (over !== titled) { titled = over; $('title').classList.toggle('hidden', !over); requestAnimationFrame(() => $('title').classList.toggle('show', over)); if (!over) $('endlinks').classList.add('hidden'); }
  };
  if (!still) for (const c of tl.chapters.slice(1, 11)) { frame(c.speech + 4); if (c.id !== 'now') frame(split(tl, c.id) + 9); progress(0.9 + c.n * 0.009); await breath(); } frame(0); progress(1, 2);

  const clock = new Clock(sound);
  const setLang = async (l) => { if (l === lang) return; const from = tl, t = clock.now(), was = clock.playing; clock.pause(); lang = l; tl = timelines[l]; film.setTimeline(tl); speak(); clock.offset = translate(t, from, tl); try { await sound.load(tl, null, Math.max(0, tl.takes.findIndex((k) => k.start + k.dur > clock.offset))); } catch (e) { /* silent */ } if (was) clock.play(); else frame(clock.now()); };
  const setSubs = (on) => { subsOn = on; $('subs').classList.toggle('hidden', !on); $('cc').classList.toggle('off', !on); sub = null; }; setSubs(subsOn);
  window.__film = { frame, clock, film, sound, st, timelines, setLang, get tl() { return tl; } }; for (const b of document.querySelectorAll('.langs button')) b.addEventListener('click', () => setLang(b.dataset.lang));

  if (still) { $('boot').classList.add('hidden'); const m = /^([a-z][\w.]*)([+-][\d.]+)?$/i.exec(params.get('t')); clock.seek(m ? tl.marks[m[1]] + Number(m[2] || 0) : Number(params.get('t'))); frame(clock.now()); window.__ready = true; return; }
  $('loader').classList.add('hidden'); $('start').classList.remove('hidden'); $('start').focus(); window.__ready = true; let running = false, last = performance.now(), ema = 1 / 60, tuned = 0; const T0 = performance.now();
  const tick = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (!running) { frame(2 + 0.001 * (now - T0) * 0.6 % 2); requestAnimationFrame(tick); return; }
    let t = clock.now(); if (t >= tl.duration - 1) { clock.pause(); clock.offset = t = tl.duration - 1; $('endlinks').classList.remove('hidden'); $('bar').classList.remove('idle'); document.body.style.cursor = ''; } frame(t); sound.follow?.(t);
    const f = t / tl.duration; $('fill').style.width = $('knob').style.left = `${f * 100}%`; $('clock').textContent = `${fmt(t)} / ${fmt(tl.duration)}`; $('play').textContent = clock.playing ? '❚❚' : '▶';
    // fewer pixels when the machine cannot keep up
    if (clock.playing && !params.has('q')) { ema = ema * 0.95 + dt * 0.05; if (now - tuned > 3000) { if (ema > 1 / 34 && quality > 0.4) { quality *= 0.78; tuned = now; } else if (ema < 1 / 57 && quality < 1 && now - tuned > 12000) { quality = Math.min(1, quality / 0.85); tuned = now; } } }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  $('start').addEventListener('click', async () => { await sound.resume(); $('boot').classList.add('fade'); setTimeout(() => $('boot').classList.add('hidden'), 700); $('bar').classList.remove('hidden'); running = on = true; clock.seek(0); clock.play(); controls(clock, sound, setLang, () => setSubs(!subsOn)); }, { once: true });
}

function controls(clock, sound, setLang, toggleSubs) {
  const toggle = () => { if (clock.playing) clock.pause(); else { if (clock.now() >= tl.duration - 1.05) clock.seek(0); $('endlinks').classList.add('hidden'); clock.play(); } };
  $('play').addEventListener('click', toggle); $('replay').addEventListener('click', () => { $('endlinks').classList.add('hidden'); clock.seek(0); clock.play(); }); $('mute').addEventListener('click', () => { sound.setMuted(!sound.muted); $('mute').classList.toggle('off', sound.muted); }); $('full').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => {}); }); $('lang').addEventListener('click', () => setLang(lang === 'de' ? 'en' : 'de')); $('cc').addEventListener('click', toggleSubs);
  const scrub = $('scrub'), tip = $('tip'), at = (e) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * tl.duration; }; let drag = false;
  scrub.addEventListener('pointerdown', (e) => { drag = true; scrub.setPointerCapture(e.pointerId); $('endlinks').classList.add('hidden'); clock.seek(at(e)); }); scrub.addEventListener('pointerup', () => { drag = false; });
  scrub.addEventListener('pointermove', (e) => { const t = at(e), c = [...tl.chapters].reverse().find((q) => q.t <= t); tip.textContent = `${fmt(t)}${c ? ' · ' + c.label : ''}`; tip.style.left = `${(t / tl.duration) * 100}%`; if (drag) clock.seek(t); });
  let idle; const bar = $('bar'), poke = () => { bar.classList.remove('idle'); document.body.style.cursor = ''; clearTimeout(idle); idle = setTimeout(() => { if (clock.playing) { bar.classList.add('idle'); document.body.style.cursor = 'none'; } }, 2500); }; window.addEventListener('pointermove', poke); window.addEventListener('pointerdown', poke);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (c === 'Space' || c === 'KeyK') { e.preventDefault(); toggle(); } else if (c === 'ArrowRight') clock.seek(clock.now() + 5); else if (c === 'ArrowLeft') clock.seek(clock.now() - 5); else if (c === 'KeyF') $('full').click(); else if (c === 'KeyM') $('mute').click(); else if (c === 'KeyC') toggleSubs(); else if (c === 'KeyL') $('lang').click();
    else if (c === 'KeyN' || c === 'PageDown') { const q = tl.chapters.find((x) => x.t > clock.now() + 0.5); if (q) clock.seek(q.t); } else if (c === 'KeyP' || c === 'PageUp') { const q = [...tl.chapters].reverse().find((x) => x.t < clock.now() - 1.5); clock.seek(q ? q.t : 0); } else return; poke();
  }); poke();
}

boot().catch((e) => { console.error(e); $('loadtext').textContent = 'Error: ' + (e.message || e); window.__error = String((e && e.stack) || e); });
