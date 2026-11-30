// Boot, clock, language switch and player controls.
import { CRT } from './gfx/crt.js';
import { Ink } from './gfx/ink.js';
import { Machine } from './machine.js';
import { Film } from './film.js';
import { Sound } from './audio.js';
import { buildTimeline, translate } from './timeline.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), params = new URLSearchParams(location.search);
const TEXT = {
  en: { title: 'ONE LINE AT A TIME', tag: 'How an Atari 2600 paints a picture it cannot remember', hint: (d) => `${d} · sound on · computed live by a simulated 6507 and TIA`,
    start: '▶ PLAY', replay: '↻ PLAY AGAIN', home: 'more films', rom: 'download the 4K program', src: 'its source',
    load: ['SWITCHING ON', 'ASSEMBLING THE CARTRIDGE', 'TUNING IN THE NARRATOR', 'READY'],
    note: 'Every picture in this film was computed while you watched: a simulated 6507 and TIA ran a 4K program, cycle by cycle.' },
  de: { title: 'ZEILE FÜR ZEILE', tag: 'Wie ein Atari 2600 ein Bild malt, das er sich nicht merken kann', hint: (d) => `${d} · Ton an · live berechnet von einem simulierten 6507 und TIA`,
    start: '▶ START', replay: '↻ NOCH EINMAL', home: 'weitere Filme', rom: 'das 4K-Programm herunterladen', src: 'sein Quelltext',
    load: ['EINSCHALTEN', 'MODUL WIRD ASSEMBLIERT', 'SPRECHER WIRD EINGESTIMMT', 'BEREIT'],
    note: 'Jedes Bild dieses Films wurde beim Zuschauen berechnet: Ein simulierter 6507 und ein TIA führten ein 4K-Programm aus, Takt für Takt.' },
};
let lang = params.get('lang') || ((navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en');
if (lang !== 'de') lang = 'en';
const timelines = { en: buildTimeline('en'), de: buildTimeline('de') };
let tl = timelines[lang];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const crt = new CRT($('crt')), ink = new Ink($('ink'));
let quality = 1;
function fit() {
  const r = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, params.has('dpr') ? Number(params.get('dpr')) : 2) * quality;
  const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
  crt.resize(w, h, w / 1920); ink.resize(w, h, w / 1920);
}

const loadbar = $('loadbar'), loadtext = $('loadtext');
const progress = (f, i) => { loadbar.style.width = `${Math.round(f * 100)}%`; if (i !== undefined) loadtext.textContent = TEXT[lang].load[i]; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

function applyLanguage() {
  const T = TEXT[lang];
  document.documentElement.lang = lang;
  $('bootTitle').textContent = T.title; $('bootTag').textContent = T.tag; $('bootHint').textContent = T.hint(fmt(tl.duration));
  $('start').textContent = T.start; $('replay').textContent = T.replay; $('homelink').textContent = T.home; $('romlink').textContent = T.rom; $('srclink').textContent = T.src;
  $('titletext').textContent = T.title; $('titlesub').textContent = T.tag; $('titlenote').textContent = T.note;
  $('lang').textContent = lang === 'de' ? 'EN' : 'DE';
  for (const b of document.querySelectorAll('.langs button')) b.classList.toggle('on', b.dataset.lang === lang);
  const marks = $('marks'); marks.textContent = '';
  for (const c of tl.chapters) { const i = document.createElement('i'); i.style.left = `${(c.t / tl.duration) * 100}%`; marks.appendChild(i); }
}

class Clock {
  constructor(sound) { this.sound = sound; this.playing = false; this.offset = 0; this.t0 = 0; }
  src() { return this.sound?.ready ? this.sound.ctx.currentTime : performance.now() / 1000; }
  now() { return this.playing ? this.offset + (this.src() - this.t0) : this.offset; }
  play() { if (this.playing) return; this.t0 = this.src(); this.playing = true; this.sound?.play(this.offset, tl); }
  pause() { if (!this.playing) return; this.offset = this.now(); this.playing = false; this.sound?.stop(); }
  seek(t) { t = Math.max(0, Math.min(tl.duration, t)); const was = this.playing; if (was) { this.sound?.stop(); this.playing = false; } this.offset = t; if (was) this.play(); }
}

async function boot() {
  new ResizeObserver(fit).observe(stage); fit();
  applyLanguage();
  progress(0.05, 0);
  await Promise.all(['400 20px "Plex Sans"', '500 20px "Plex Sans"', '600 20px "Plex Sans"', '400 20px "Plex Mono"', '500 20px "Plex Mono"', '600 20px "Plex Mono"'].map((f) => document.fonts.load(f)));
  await nextFrame();
  progress(0.2, 1);
  const machine = new Machine();
  const film = new Film(crt, ink, machine);
  film.setTimeline(tl);
  await nextFrame();

  const sound = new Sound();
  progress(0.4, 2);
  try {
    sound.init();
    await Promise.all([sound.load(tl, (f) => progress(0.4 + f * 0.4, 2)), sound.renderBed().catch((e) => console.warn('no music bed', e))]);
  } catch (e) { console.warn('Audio unavailable, continuing silently', e); }

  let subsOn = params.get('cc') === '1';
  const subs = $('subs'), title = $('title');
  let lastSub = null;
  const frame = (t) => {
    film.frame(t);
    let s = null;
    if (subsOn) for (const x of tl.subs) { if (t >= x.t0 - 0.05 && t <= x.t1 + 0.35) { s = x.text; break; } }
    if (s !== lastSub) { subs.textContent = s || ''; lastSub = s; }
    const showTitle = t >= tl.marks.end + 3.6;
    if (showTitle !== !title.classList.contains('hidden')) title.classList.toggle('hidden', !showTitle);
    title.classList.toggle('show', t >= tl.marks.end + 3.7);
  };
  progress(0.9, 2);
  for (const c of tl.chapters) { frame(c.speech + 2); await nextFrame(); }      // warm up shaders and caches
  frame(0);
  progress(1, 3);

  const clock = new Clock(sound);
  const setLang = async (l) => {
    if (l === lang) return;
    const from = tl, t = clock.now();
    lang = l; tl = timelines[lang]; film.setTimeline(tl); applyLanguage();
    try { await sound.load(tl, null, 0); } catch (e) { /* silent */ }
    clock.seek(translate(t, from, tl));
    if (!clock.playing) frame(clock.now());
  };
  const setSubs = (on) => { subsOn = on; subs.classList.toggle('hidden', !on); $('cc').classList.toggle('off', !on); lastSub = null; };
  setSubs(subsOn);
  window.__film = { frame, clock, film, sound, machine, timelines, setLang, get tl() { return tl; } };
  controls(clock, sound, setLang, () => setSubs(!subsOn));
  for (const b of document.querySelectorAll('.langs button')) b.addEventListener('click', () => setLang(b.dataset.lang));

  if (params.has('t')) {                 // still mode for debugging: ?t=SECONDS or ?t=cue+offset
    $('boot').classList.add('hidden');
    const raw = params.get('t'), m = /^([a-z][\w.]*)([+-][\d.]+)?$/i.exec(raw);
    clock.seek(m ? tl.marks[m[1]] + Number(m[2] || 0) : Number(raw));
    frame(clock.now());
    window.__ready = true;
    return;
  }
  $('loader').classList.add('hidden');
  const start = $('start');
  start.classList.remove('hidden'); start.focus();
  window.__ready = true;
  start.addEventListener('click', async () => {
    await sound.resume?.();
    $('boot').classList.add('fade');
    setTimeout(() => $('boot').classList.add('hidden'), 800);
    $('bar').classList.remove('hidden');
    clock.seek(0); clock.play();
    loop(frame, clock);
  }, { once: true });
}

let last = performance.now(), ema = 1 / 60, lastAdjust = 0;
function loop(frame, clock) {
  const tick = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    let t = clock.now();
    if (t >= tl.duration) { clock.pause(); clock.seek(tl.duration - 0.001); t = tl.duration - 0.001; $('end').classList.remove('hidden'); }
    frame(t);
    const f = t / tl.duration;
    $('fill').style.width = `${f * 100}%`; $('knob').style.left = `${f * 100}%`;
    $('clock').textContent = `${fmt(t)} / ${fmt(tl.duration)}`;
    $('play').textContent = clock.playing ? '❚❚' : '▶';
    if (clock.playing && !params.has('dpr')) {
      ema = ema * 0.95 + dt * 0.05;
      if (now - lastAdjust > 3000) {
        if (ema > 1 / 36 && quality > 0.45) { quality = Math.max(0.45, quality * 0.78); fit(); lastAdjust = now; }
        else if (ema < 1 / 58 && quality < 1 && now - lastAdjust > 9000) { quality = Math.min(1, quality / 0.85); fit(); lastAdjust = now; }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function controls(clock, sound, setLang, toggleSubs) {
  const toggle = () => {
    if (clock.playing) clock.pause();
    else { if (clock.now() >= tl.duration - 0.01) clock.seek(0); $('end').classList.add('hidden'); clock.play(); }
  };
  $('play').addEventListener('click', toggle);
  $('replay').addEventListener('click', () => { $('end').classList.add('hidden'); clock.seek(0); clock.play(); });
  $('mute').addEventListener('click', () => { sound.setMuted(!sound.muted); $('mute').classList.toggle('off', sound.muted); });
  $('full').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => {}); });
  $('lang').addEventListener('click', () => setLang(tl.lang === 'de' ? 'en' : 'de'));
  $('cc').addEventListener('click', toggleSubs);
  const scrub = $('scrub'), tip = $('tip');
  const at = (e) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * tl.duration; };
  let drag = false;
  scrub.addEventListener('pointerdown', (e) => { drag = true; scrub.setPointerCapture(e.pointerId); clock.seek(at(e)); $('end').classList.add('hidden'); });
  scrub.addEventListener('pointermove', (e) => {
    const t = at(e), ch = [...tl.chapters].reverse().find((c) => c.t <= t);
    tip.textContent = `${fmt(t)}${ch ? ' · ' + ch.label : ''}`; tip.style.left = `${(t / tl.duration) * 100}%`;
    if (drag) clock.seek(t);
  });
  scrub.addEventListener('pointerup', () => { drag = false; });
  let idle;
  const bar = $('bar');
  const poke = () => { bar.classList.remove('idle'); document.body.style.cursor = ''; clearTimeout(idle); idle = setTimeout(() => { if (clock.playing) { bar.classList.add('idle'); document.body.style.cursor = 'none'; } }, 2500); };
  window.addEventListener('pointermove', poke); window.addEventListener('pointerdown', poke);
  window.addEventListener('keydown', (e) => {
    if (bar.classList.contains('hidden')) return;
    if (e.code === 'Space' || e.code === 'KeyK') { e.preventDefault(); toggle(); }
    else if (e.code === 'ArrowRight') clock.seek(clock.now() + 5);
    else if (e.code === 'ArrowLeft') clock.seek(clock.now() - 5);
    else if (e.code === 'KeyF') $('full').click();
    else if (e.code === 'KeyM') $('mute').click();
    else if (e.code === 'KeyC') toggleSubs();
    else if (e.code === 'KeyL') $('lang').click();
    else if (e.code === 'KeyN' || e.code === 'PageDown') { const c = tl.chapters.find((c) => c.t > clock.now() + 0.5); if (c) clock.seek(c.t); }
    else if (e.code === 'KeyP' || e.code === 'PageUp') { const c = [...tl.chapters].reverse().find((c) => c.t < clock.now() - 1.5); clock.seek(c ? c.t : 0); }
    poke();
  });
  poke();
}

boot().catch((e) => {
  console.error(e);
  loadtext.textContent = 'ERROR: ' + (e.message || e);
  window.__error = String((e && e.stack) || e);
});
