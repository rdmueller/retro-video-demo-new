// Boot sequence, playback clock and player controls.
import { Post } from './post.js';
import { T, DURATION, CHAPTERS, ERAS, captionAlpha } from './film.js';
import { RetroStage, DungeonStage } from './acts/retro.js';
import { WorldStage } from './acts/world/world.js';
import { AudioEngine } from './audio/engine.js';
import { text, textWidth } from './lib/pixel.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const params = new URLSearchParams(location.search);
const post = new Post($('screen'));

// ---- adaptive render scale: drops on slow machines, recovers on fast ones
let quality = 1;
function fit() {
  const r = stage.getBoundingClientRect();
  const base = Math.min(window.devicePixelRatio || 1, params.has('dpr') ? Number(params.get('dpr')) : 2);
  post.resize(Math.max(2, Math.round(r.width)), Math.max(2, Math.round(r.height)), Math.max(0.35, base * quality));
}
new ResizeObserver(fit).observe(stage);
fit();

// ---- pixel logo, drawn with the film's own bitmap font
for (const id of ['logo', 'logo2']) {
  const c = $(id), s = 'PLAYER ONE';
  c.width = textWidth(s) + 2; c.height = 9;
  text(c.getContext('2d'), s, 1, 1, '#fff');
}

const loadbar = $('loadbar'), loadtext = $('loadtext');
const progress = (f, msg) => { loadbar.style.width = `${Math.round(f * 100)}%`; if (msg) loadtext.textContent = msg; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

class Clock {
  constructor(audio) { this.audio = audio; this.playing = false; this.offset = 0; this.t0 = 0; }
  src() { return this.audio?.ready ? this.audio.ctx.currentTime : performance.now() / 1000; }
  now() { return this.playing ? this.offset + (this.src() - this.t0) : this.offset; }
  play() { if (this.playing) return; this.t0 = this.src(); this.playing = true; this.audio?.play(this.offset); }
  pause() { if (!this.playing) return; this.offset = this.now(); this.playing = false; this.audio?.stop(); }
  seek(t) {
    t = Math.max(0, Math.min(DURATION, t));
    const was = this.playing;
    if (was) { this.audio?.stop(); this.playing = false; }
    this.offset = t;
    if (was) this.play();
  }
}

async function boot() {
  progress(0.03, 'WARMING UP THE TUBE');
  await nextFrame();
  const retro = new RetroStage();
  progress(0.12, 'DIGGING A DUNGEON');
  await nextFrame();
  const dungeon = new DungeonStage();
  progress(0.18, 'RAISING MOUNTAINS');
  await nextFrame();
  const world = new WorldStage(post);
  await world.build((f) => progress(0.18 + f * 0.42, f < 0.5 ? 'RAISING MOUNTAINS' : 'PLANTING FORESTS'), nextFrame);

  const audio = new AudioEngine();
  progress(0.62, 'TUNING THE ORCHESTRA');
  try { await audio.init((f) => progress(0.62 + f * 0.33, 'TUNING THE ORCHESTRA')); } catch (e) { console.warn('Audio unavailable, continuing silently', e); }

  const cap = $('caption'), capY = cap.querySelector('.y'), capT = cap.querySelector('.t'), title = $('title');
  let capEra = null;
  const frame = (t, dt = 1 / 60) => {
    const act = t < T.dungeon ? retro : t < T.w96 ? dungeon : world;
    const { tex, look } = act.frame(t, dt);
    post.render(tex, look, t);
    // captions of the 3D eras live in the DOM (the 2D eras draw their own, in pixels)
    let era = null;
    for (const e of ERAS) if (e.id[0] === 'w' && captionAlpha(e, t, 1.2, e.id === 'w20' ? 5.5 : 4.2) > 0) era = e;
    if (era !== capEra) {
      if (era) { cap.className = era.id; capY.textContent = era.year; capT.textContent = era.title; requestAnimationFrame(() => cap.classList.add('show')); }
      else cap.classList.remove('show');
      capEra = era;
    }
    const showTitle = t >= 191.5 && t < DURATION - 0.02;
    if (showTitle !== !title.classList.contains('hidden')) title.classList.toggle('hidden', !showTitle);
    title.classList.toggle('show', t >= 191.6 && t < 199.2);
  };

  progress(0.97, 'COMPILING SHADERS');
  for (const t of [3, 20, 30, 50, 66, 74.5, 80, 95, 110, 121, 125, 138, 133, 150, 147, 180, 195]) { frame(t); await nextFrame(); }
  frame(0);
  progress(1, 'READY');

  const clock = new Clock(audio);
  window.__film = { frame, clock, post, audio, retro, dungeon, world };
  controls(clock, audio);

  if (params.has('t')) {                 // still mode for debugging: ?t=SECONDS
    $('boot').classList.add('hidden');
    clock.seek(Number(params.get('t')));
    frame(clock.now());
    window.__ready = true;
    return;
  }
  $('loader').classList.add('hidden');
  const start = $('start');
  start.classList.remove('hidden');
  start.focus();
  window.__ready = true;
  start.addEventListener('click', async () => {
    await audio.resume?.();
    $('boot').classList.add('fade');
    setTimeout(() => $('boot').classList.add('hidden'), 800);
    $('bar').classList.remove('hidden');
    clock.seek(0); clock.play();
    loop(frame, clock);
  }, { once: true });
}

let last = performance.now(), ema = 1 / 60, lastAdjust = 0;
function loop(frame, clock) {
  let lastT = 0;
  const tick = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    let t = clock.now();
    if (t >= DURATION) { clock.pause(); clock.seek(DURATION - 0.001); t = DURATION - 0.001; $('end').classList.remove('hidden'); }
    frame(t, Math.abs(t - lastT) < 0.2 ? Math.max(1e-3, t - lastT) : 1 / 60);
    lastT = t;
    const f = t / DURATION;
    $('fill').style.width = `${f * 100}%`; $('knob').style.left = `${f * 100}%`;
    $('clock').textContent = `${fmt(t)} / ${fmt(DURATION)}`;
    $('play').textContent = clock.playing ? '❚❚' : '▶';
    if (clock.playing && !params.has('dpr')) {
      ema = ema * 0.95 + dt * 0.05;
      if (now - lastAdjust > 3000) {
        if (ema > 1 / 36 && quality > 0.4) { quality = Math.max(0.4, quality * 0.75); fit(); lastAdjust = now; }
        else if (ema < 1 / 58 && quality < 1 && now - lastAdjust > 9000) { quality = Math.min(1, quality / 0.8); fit(); lastAdjust = now; }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function controls(clock, audio) {
  const marks = $('marks');
  for (const c of CHAPTERS) { const i = document.createElement('i'); i.style.left = `${(c.t / DURATION) * 100}%`; marks.appendChild(i); }
  const toggle = () => {
    if (clock.playing) clock.pause();
    else { if (clock.now() >= DURATION - 0.01) clock.seek(0); $('end').classList.add('hidden'); clock.play(); }
  };
  $('play').addEventListener('click', toggle);
  $('replay').addEventListener('click', () => { $('end').classList.add('hidden'); clock.seek(0); clock.play(); });
  $('mute').addEventListener('click', () => { audio.setMuted(!audio.muted); $('mute').style.opacity = audio.muted ? 0.35 : 1; });
  $('full').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => {}); });
  const scrub = $('scrub'), tip = $('tip');
  const at = (e) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * DURATION; };
  let drag = false;
  scrub.addEventListener('pointerdown', (e) => { drag = true; scrub.setPointerCapture(e.pointerId); clock.seek(at(e)); $('end').classList.add('hidden'); });
  scrub.addEventListener('pointermove', (e) => {
    const t = at(e), ch = [...CHAPTERS].reverse().find((c) => c.t <= t);
    tip.textContent = `${fmt(t)}${ch ? ' · ' + ch.label : ''}`; tip.style.left = `${(t / DURATION) * 100}%`;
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
    else if (e.code === 'KeyN' || e.code === 'PageDown') { const c = CHAPTERS.find((c) => c.t > clock.now() + 0.5); if (c) clock.seek(c.t); }
    else if (e.code === 'KeyP' || e.code === 'PageUp') { const c = [...CHAPTERS].reverse().find((c) => c.t < clock.now() - 1.5); clock.seek(c ? c.t : 0); }
    poke();
  });
  poke();
}

boot().catch((e) => {
  console.error(e);
  loadtext.textContent = 'GAME OVER: ' + (e.message || e);
  window.__error = String((e && e.stack) || e);
});
