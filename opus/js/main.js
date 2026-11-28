// Boot sequence, playback clock and player controls.
import { Compositor } from './compositor.js';
import { Director } from './director.js';
import { DURATION, CHAPTERS } from './timeline.js';
import { PongScene } from './scenes/pong.js';
import { InvadersScene } from './scenes/invaders.js';
import { VectorScene } from './scenes/vector.js';
import { PlatformerScene } from './scenes/platformer.js';
import { WorldScene } from './world/world.js';
import { OutroScene } from './scenes/outro.js';
import { AudioEngine } from './audio/engine.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const canvas = $('screen');
const params = new URLSearchParams(location.search);

const compositor = new Compositor(canvas);
// Adaptive quality: the render scale drops on slow machines and recovers.
let quality = 1;
function fit() {
  const r = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, params.has('dpr') ? Number(params.get('dpr')) : 2) * quality;
  compositor.resize(Math.round(r.width), Math.round(r.height), Math.max(0.35, dpr));
}
new ResizeObserver(fit).observe(stage);
fit();

const loadbar = $('loadbar'), loadtext = $('loadtext');
const progress = (f, msg) => { loadbar.style.width = `${Math.round(f * 100)}%`; if (msg) loadtext.textContent = msg; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ---------- Clock: follows the audio when available ----------
class Clock {
  constructor(audio) { this.audio = audio; this.playing = false; this.offset = 0; this.t0 = 0; }
  now() {
    if (!this.playing) return this.offset;
    return this.offset + (this.src() - this.t0);
  }
  src() { return this.audio?.ready ? this.audio.ctx.currentTime : performance.now() / 1000; }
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
  progress(0.02, 'INSERTING CARTRIDGE…');
  await nextFrame();
  const scenes = {
    pong: new PongScene(),
    invaders: new InvadersScene(),
    vector: new VectorScene(),
    platformer: new PlatformerScene(),
    outro: new OutroScene(),
  };
  progress(0.12, 'BUILDING A WORLD…');
  await nextFrame();
  scenes.world = new WorldScene(compositor.renderer);
  await scenes.world.build((f) => progress(0.12 + f * 0.43, 'BUILDING A WORLD…'), nextFrame);

  const audio = new AudioEngine();
  progress(0.56, 'COMPOSING THE SOUNDTRACK…');
  try {
    await audio.init((f) => progress(0.56 + f * 0.4, 'COMPOSING THE SOUNDTRACK…'));
  } catch (e) {
    console.warn('Audio unavailable, continuing silently', e);
  }

  const director = new Director(compositor, scenes, $('captions'));
  progress(0.97, 'WARMING UP SHADERS…');
  // Warm up: render one frame of every segment so shaders compile before playback.
  for (const t of [1, 10, 25, 40, 55, 75, 90, 100, 115, 128, 140, 155, 180]) { director.frame(t, 0.016); await nextFrame(); }
  director.frame(0, 0.016);
  progress(1, 'READY');

  const clock = new Clock(audio);
  window.__film = { director, clock, compositor, scenes, audio };
  setupControls(director, clock, audio);

  if (params.has('t')) {
    // Debug/still mode: render a single frame at ?t=SECONDS
    const t = Number(params.get('t'));
    $('boot').classList.add('hidden');
    clock.seek(t);
    director.frame(t, 0.016);
    window.__ready = true;
    return;
  }

  $('loader').classList.add('hidden');
  const start = $('start');
  start.classList.remove('hidden');
  start.focus();
  window.__ready = true;
  start.addEventListener('click', async () => {
    await audio.resume();
    $('boot').classList.add('fade');
    setTimeout(() => $('boot').classList.add('hidden'), 900);
    $('controls').classList.remove('hidden');
    clock.seek(0);
    clock.play();
    loop(director, clock);
  }, { once: true });
}

let lastFrame = performance.now();
let looping = false;
let frameEma = 1 / 60, lastAdjust = 0;
function adapt(now, dt, playing) {
  if (!playing || params.has('dpr')) return;
  frameEma = frameEma * 0.95 + dt * 0.05;
  if (now - lastAdjust < 3000) return;
  if (frameEma > 1 / 36 && quality > 0.45) { quality = Math.max(0.45, quality * 0.75); fit(); lastAdjust = now; }
  else if (frameEma < 1 / 58 && quality < 1 && now - lastAdjust > 8000) { quality = Math.min(1, quality / 0.8); fit(); lastAdjust = now; }
}
function loop(director, clock) {
  if (looping) return;
  looping = true;
  const tick = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    let t = clock.now();
    if (t >= DURATION) {
      clock.pause(); clock.seek(DURATION - 0.001); t = DURATION - 0.001;
      $('endcard').classList.remove('hidden');
    }
    director.frame(t, dt);
    updateUI(t, clock);
    adapt(now, dt, clock.playing);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function updateUI(t, clock) {
  const f = t / DURATION;
  $('progress').style.width = `${f * 100}%`;
  $('head').style.left = `${f * 100}%`;
  $('clock').textContent = `${fmt(t)} / ${fmt(DURATION)}`;
  $('play').textContent = clock.playing ? '❚❚' : '▶';
}

function setupControls(director, clock, audio) {
  const chapters = $('chapters');
  for (const c of CHAPTERS) {
    const i = document.createElement('i');
    i.style.left = `${(c.t / DURATION) * 100}%`;
    chapters.appendChild(i);
  }
  const toggle = () => {
    if (clock.playing) clock.pause();
    else {
      if (clock.now() >= DURATION - 0.01) clock.seek(0);
      $('endcard').classList.add('hidden');
      clock.play();
    }
  };
  $('play').addEventListener('click', toggle);
  $('replay').addEventListener('click', () => { $('endcard').classList.add('hidden'); clock.seek(0); clock.play(); });
  $('mute').addEventListener('click', () => { audio.setMuted(!audio.muted); $('mute').textContent = audio.muted ? '🔇' : '🔊'; });
  $('full').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen?.().catch(() => {});
  });

  const scrub = $('scrub'), tip = $('tooltip');
  const tAt = (e) => {
    const r = scrub.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * DURATION;
  };
  let dragging = false;
  scrub.addEventListener('pointerdown', (e) => { dragging = true; scrub.setPointerCapture(e.pointerId); clock.seek(tAt(e)); $('endcard').classList.add('hidden'); });
  scrub.addEventListener('pointermove', (e) => {
    const t = tAt(e);
    const ch = [...CHAPTERS].reverse().find((c) => c.t <= t);
    tip.textContent = `${fmt(t)}${ch ? ' · ' + ch.label : ''}`;
    tip.style.left = `${(t / DURATION) * 100}%`;
    if (dragging) clock.seek(t);
  });
  scrub.addEventListener('pointerup', () => { dragging = false; });

  window.addEventListener('keydown', (e) => {
    if (!$('controls') || $('controls').classList.contains('hidden')) return;
    if (e.code === 'Space' || e.code === 'KeyK') { e.preventDefault(); toggle(); }
    else if (e.code === 'ArrowRight') clock.seek(clock.now() + 5);
    else if (e.code === 'ArrowLeft') clock.seek(clock.now() - 5);
    else if (e.code === 'KeyF') $('full').click();
    else if (e.code === 'KeyM') $('mute').click();
    else if (e.code === 'PageDown' || e.code === 'KeyN') { const c = CHAPTERS.find((c) => c.t > clock.now() + 0.5); if (c) clock.seek(c.t); }
    else if (e.code === 'PageUp' || e.code === 'KeyP') { const c = [...CHAPTERS].reverse().find((c) => c.t < clock.now() - 1.5); clock.seek(c ? c.t : 0); }
    poke();
  });

  // auto-hide controls while playing
  let idleTimer;
  const ctr = $('controls');
  const poke = () => {
    ctr.classList.remove('idle'); document.body.style.cursor = '';
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (clock.playing) { ctr.classList.add('idle'); document.body.style.cursor = 'none'; } }, 2500);
  };
  window.addEventListener('pointermove', poke);
  window.addEventListener('pointerdown', poke);
  poke();
}

boot().catch((e) => {
  console.error(e);
  loadtext.textContent = 'GAME OVER — ' + (e.message || e) + ' (WebGL required)';
  window.__error = String(e && e.stack || e);
});
