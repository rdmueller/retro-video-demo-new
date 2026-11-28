// A compact synthesizer for offline rendering: sound chips, FM, strings,
// brass, choir, drums, a room and an echo. Every call schedules nodes at
// local time t (seconds) on an OfflineAudioContext.
import { rng } from '../lib/util.js';

export const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Mix {
  constructor(ac, { room = 2, wet = 0.25, echo = 0.375, fb = 0.3, gain = 0.8 } = {}) {
    this.ac = ac; this.R = rng(11);
    this.out = ac.createGain(); this.out.gain.value = gain;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -15; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.2; comp.knee.value = 8;
    this.out.connect(comp); comp.connect(ac.destination);
    this.dry = ac.createGain(); this.dry.connect(this.out);
    this.verb = ac.createGain();
    if (room > 0) {
      const n = Math.floor(ac.sampleRate * room), b = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (this.R() * 2 - 1) * Math.pow(1 - i / n, 2.6) * Math.min(1, i / (ac.sampleRate * 0.008)); }
      const cv = ac.createConvolver(); cv.buffer = b;
      const w = ac.createGain(); w.gain.value = wet;
      this.verb.connect(cv); cv.connect(w); w.connect(this.out);
    }
    this.echo = ac.createGain();
    const d = ac.createDelay(2); d.delayTime.value = echo;
    const f = ac.createGain(); f.gain.value = fb;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    this.echo.connect(d); d.connect(lp); lp.connect(f); f.connect(d); lp.connect(this.out); lp.connect(this.verb);
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = this.R() * 2 - 1;
    this.noiseBuf = nb;
    this.waves = {};
  }
  pulse(duty) {
    const k = duty.toFixed(3);
    if (!this.waves[k]) { const N = 40, re = new Float32Array(N), im = new Float32Array(N); for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty); this.waves[k] = this.ac.createPeriodicWave(re, im); }
    return this.waves[k];
  }
  route(node, { pan = 0, verb = 0, echo = 0, dry = 1 } = {}) {
    const ac = this.ac; let n = node;
    if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); n = p; }
    const send = (dest, g) => { if (g === 1) n.connect(dest); else if (g > 0) { const q = ac.createGain(); q.gain.value = g; n.connect(q); q.connect(dest); } };
    send(this.dry, dry); send(this.verb, verb); send(this.echo, echo);
  }
}

// envelope on a gain parameter; returns the end time
export function env(p, t, dur, { a = 0.005, d = 0.08, s = 0.7, r = 0.08, peak = 1 } = {}) {
  p.setValueAtTime(0, t);
  if (dur <= a) p.linearRampToValueAtTime(peak * (dur / a), t + dur);
  else {
    p.linearRampToValueAtTime(peak, t + a);
    if (dur <= a + d) p.linearRampToValueAtTime(peak * (1 - (1 - s) * ((dur - a) / d)), t + dur);
    else { p.linearRampToValueAtTime(peak * s, t + a + d); p.setValueAtTime(peak * s, t + dur); }
  }
  p.linearRampToValueAtTime(0, t + dur + r);
  return t + dur + r;
}

// one oscillator voice: type or pulse duty, optional glide, vibrato and filter
export function tone(m, t, dur, f, o = {}) {
  const ac = m.ac, osc = ac.createOscillator();
  if (o.duty) osc.setPeriodicWave(m.pulse(o.duty)); else osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(f, t);
  if (o.glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glide), t + (o.glideT || dur));
  if (o.det) osc.detune.value = o.det;
  const g = ac.createGain();
  const end = env(g.gain, t, dur, { a: o.a ?? 0.004, d: o.d ?? 0.06, s: o.s ?? 0.8, r: o.r ?? 0.05, peak: o.g ?? 0.2 });
  if (o.vib) { const l = ac.createOscillator(); l.frequency.value = o.vibR || 5.5; const lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + 0.3); l.connect(lg); lg.connect(osc.detune); l.start(t); l.stop(end + 0.05); }
  let src = osc;
  if (o.lp || o.hp) { const fl = ac.createBiquadFilter(); fl.type = o.hp ? 'highpass' : 'lowpass'; fl.frequency.setValueAtTime(o.lp || o.hp, t); if (o.lpTo) fl.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur); fl.Q.value = o.q || 0.7; osc.connect(fl); src = fl; }
  src.connect(g); m.route(g, o);
  osc.start(t); osc.stop(end + 0.05);
}

export function noise(m, t, dur, o = {}) {
  const ac = m.ac, src = ac.createBufferSource();
  src.buffer = m.noiseBuf; src.loop = true;
  if (o.rate) src.playbackRate.value = o.rate;
  let n = src;
  if (o.f) { const fl = ac.createBiquadFilter(); fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f, t); if (o.fTo) fl.frequency.exponentialRampToValueAtTime(o.fTo, t + dur); fl.Q.value = o.q || 0.8; src.connect(fl); n = fl; }
  const g = ac.createGain();
  let end;
  if (o.swell) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.g ?? 0.2, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + (o.r ?? 0.06)); end = t + dur + (o.r ?? 0.06); }
  else end = env(g.gain, t, dur, { a: o.a ?? 0.002, d: o.d ?? dur, s: o.s ?? 0, r: o.r ?? 0.02, peak: o.g ?? 0.2 });
  n.connect(g); m.route(g, o);
  src.start(t, m.R() * 1.5); src.stop(end + 0.05);
}

// ---- drums
export const kick = (m, t, o = {}) => { tone(m, t, 0.01, o.f || 150, { g: o.g ?? 0.8, s: 1, a: 0.002, r: o.len || 0.32, glide: o.to || 44, glideT: 0.11, verb: o.verb ?? 0.04 }); noise(m, t, 0.008, { g: (o.g ?? 0.8) * 0.25, f: 2500, type: 'highpass' }); };
export const snare = (m, t, o = {}) => { noise(m, t, o.len || 0.17, { g: o.g ?? 0.3, f: o.f || 1900, q: 0.6, verb: o.verb ?? 0.2, pan: o.pan || 0 }); tone(m, t, 0.05, 190, { type: 'triangle', g: (o.g ?? 0.3) * 0.7, glide: 120, r: 0.04, verb: o.verb ?? 0.2 }); };
export const hat = (m, t, o = {}) => noise(m, t, o.open ? 0.2 : 0.03, { g: o.g ?? 0.08, f: 7500, type: 'highpass', pan: o.pan ?? 0.2, verb: o.verb ?? 0.04 });
export const crash = (m, t, o = {}) => noise(m, t, o.len || 2.4, { g: o.g ?? 0.16, f: 4500, type: 'highpass', verb: 0.3, pan: -0.15, d: o.len || 2.4 });
export const timp = (m, t, f, o = {}) => { const g = o.g ?? 0.4; tone(m, t, 0.01, f, { g, s: 1, a: 0.002, r: o.len || 1.5, glide: f * 0.97, glideT: 0.4, verb: 0.35 }); tone(m, t, 0.01, f * 1.5, { g: g * 0.3, s: 1, a: 0.002, r: (o.len || 1.5) * 0.6, verb: 0.35 }); noise(m, t, 0.07, { g: g * 0.35, f: 600, type: 'lowpass', verb: 0.3 }); };
export const taiko = (m, t, o = {}) => { const g = o.g ?? 0.4; tone(m, t, 0.01, 80, { g, s: 1, a: 0.002, r: 0.8, glide: 54, glideT: 0.3, verb: 0.4 }); noise(m, t, 0.1, { g: g * 0.45, f: 420, type: 'lowpass', verb: 0.4 }); };

// ---- pitched instruments (midi note numbers)
function ensemble(m, t, dur, midi, o, dets, type, shape) {
  const ac = m.ac, g = ac.createGain();
  const end = env(g.gain, t, dur, shape);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = o.q || 0.6;
  const cut = o.cut || 2600;
  if (o.sweep) { lp.frequency.setValueAtTime(cut * 0.3, t); lp.frequency.linearRampToValueAtTime(cut * 1.5, t + 0.07); lp.frequency.setTargetAtTime(cut, t + 0.07, 0.15); } else lp.frequency.value = cut;
  lp.connect(g);
  for (const dt of dets) {
    const osc = ac.createOscillator(); osc.type = type; osc.frequency.value = hz(midi); osc.detune.value = dt + (m.R() - 0.5) * 3;
    const l = ac.createOscillator(); l.frequency.value = 4.8 + m.R(); const lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib ?? 5, t + 0.35);
    l.connect(lg); lg.connect(osc.detune);
    osc.connect(lp); osc.start(t); osc.stop(end + 0.05); l.start(t); l.stop(end + 0.05);
  }
  m.route(g, o);
}
export const strings = (m, t, dur, midi, o = {}) => ensemble(m, t, dur, midi, { verb: 0.45, ...o }, [-9, 0, 9], 'sawtooth', { a: o.a ?? 0.3, d: 0.3, s: 0.85, r: o.r ?? 0.6, peak: o.g ?? 0.06 });
export const brass = (m, t, dur, midi, o = {}) => ensemble(m, t, dur, midi, { verb: 0.35, cut: 1500, sweep: true, q: 1.1, ...o }, [-6, 5], 'sawtooth', { a: o.a ?? 0.04, d: 0.15, s: 0.8, r: o.r ?? 0.25, peak: o.g ?? 0.08 });
export const pad = (m, t, dur, midi, o = {}) => ensemble(m, t, dur, midi, { verb: 0.5, cut: 1400, ...o }, [-14, -5, 5, 14], o.type || 'sawtooth', { a: o.a ?? 0.8, d: 0.4, s: 0.9, r: o.r ?? 1.2, peak: o.g ?? 0.04 });
export function choir(m, t, dur, midi, o = {}) {
  const ac = m.ac, g = ac.createGain();
  const end = env(g.gain, t, dur, { a: o.a ?? 0.7, d: 0.4, s: 0.9, r: o.r ?? 1.2, peak: o.g ?? 0.05 });
  const bus = ac.createGain();
  for (const [ff, q, lv] of [[750, 6, 1], [1150, 7, 0.6], [2600, 8, 0.25]]) { const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; const lg = ac.createGain(); lg.gain.value = lv * 3; bus.connect(bp); bp.connect(lg); lg.connect(g); }
  for (const dt of [-12, -4, 4, 12]) { const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = hz(midi); osc.detune.value = dt; osc.connect(bus); osc.start(t); osc.stop(end + 0.05); }
  m.route(g, { verb: 0.7, ...o });
}
// two-operator FM: electric pianos, bells, basses, organs
export function fm(m, t, dur, midi, o = {}) {
  const ac = m.ac, f = hz(midi);
  const car = ac.createOscillator(); car.frequency.value = f;
  const mod = ac.createOscillator(); mod.frequency.value = f * (o.ratio ?? 1);
  const mg = ac.createGain();
  mg.gain.setValueAtTime((o.index ?? 2) * f, t); mg.gain.setTargetAtTime((o.indexEnd ?? 0.4) * f, t, o.indexT ?? 0.15);
  mod.connect(mg); mg.connect(car.frequency);
  const g = ac.createGain();
  const end = env(g.gain, t, dur, { a: o.a ?? 0.005, d: o.d ?? 0.2, s: o.s ?? 0.6, r: o.r ?? 0.2, peak: o.g ?? 0.1 });
  if (o.vib) { const l = ac.createOscillator(); l.frequency.value = 5.5; const lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + 0.3); l.connect(lg); lg.connect(car.detune); l.start(t); l.stop(end + 0.05); }
  let src = car;
  if (o.cut) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cut; car.connect(lp); src = lp; }
  src.connect(g); m.route(g, { verb: 0.25, ...o });
  car.start(t); mod.start(t); car.stop(end + 0.05); mod.stop(end + 0.05);
}
export const bell = (m, t, midi, o = {}) => fm(m, t, 0.01, midi, { ratio: 3.5, index: 1.4, indexEnd: 0.1, indexT: 0.3, s: 1, a: 0.002, r: o.len || 1.4, verb: 0.5, ...o });
export const piano = (m, t, dur, midi, o = {}) => { fm(m, t, dur, midi, { ratio: 1, index: 1.3, indexEnd: 0.12, indexT: 0.22, d: 0.7, s: 0.25, r: 0.5, verb: 0.4, ...o }); tone(m, t, dur, hz(midi) * 2, { g: (o.g ?? 0.1) * 0.12, d: 0.3, s: 0.1, r: 0.3, verb: 0.4, pan: o.pan || 0 }); };
export const pluck = (m, t, midi, o = {}) => { tone(m, t, 0.01, hz(midi), { type: 'triangle', g: o.g ?? 0.1, s: 1, a: 0.002, r: o.len ?? 0.9, verb: o.verb ?? 0.4, echo: o.echo ?? 0, pan: o.pan ?? 0 }); tone(m, t, 0.01, hz(midi) * 2, { g: (o.g ?? 0.1) * 0.3, s: 1, a: 0.002, r: (o.len ?? 0.9) * 0.4, verb: o.verb ?? 0.4, pan: o.pan ?? 0 }); };
export const flute = (m, t, dur, midi, o = {}) => { tone(m, t, dur, hz(midi), { g: o.g ?? 0.1, a: 0.08, d: 0.1, s: 0.9, r: 0.25, vib: 12, vibR: 5, verb: 0.5, echo: o.echo ?? 0.1, pan: o.pan ?? 0 }); noise(m, t, Math.min(dur, 0.2), { g: (o.g ?? 0.1) * 0.22, f: hz(midi) * 2, q: 2, verb: 0.4, a: 0.03, d: 0.2 }); };

// ---- effects
export function whoosh(m, t, dur, o = {}) {
  const ac = m.ac, src = ac.createBufferSource(); src.buffer = m.noiseBuf; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(o.f0 || 300, t); bp.frequency.exponentialRampToValueAtTime(o.f1 || 2400, t + dur * 0.5); bp.frequency.exponentialRampToValueAtTime(o.f2 || 250, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.g ?? 0.3, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const p = ac.createStereoPanner(); p.pan.setValueAtTime(o.from ?? -0.7, t); p.pan.linearRampToValueAtTime(o.to ?? 0.7, t + dur);
  src.connect(bp); bp.connect(g); g.connect(p); m.route(p, { verb: o.verb ?? 0.3 });
  src.start(t); src.stop(t + dur + 0.05);
}
export function riser(m, t, dur, o = {}) {
  noise(m, t, dur, { g: o.g ?? 0.16, swell: true, f: o.f0 || 300, fTo: o.f1 || 7000, q: 1.5, verb: 0.5, r: o.r ?? 0.05 });
  if (o.note) tone(m, t, dur, hz(o.note), { type: 'sawtooth', g: (o.g ?? 0.16) * 0.25, a: dur * 0.9, s: 1, r: 0.05, glide: hz(o.note + 24), glideT: dur, lp: 2000, verb: 0.5 });
}
// a generation jump: impact, shimmer and a wave rolling away
export function powerUp(m, t, o = {}) {
  const g = o.g ?? 1;
  [69, 72, 76, 81, 84, 88].forEach((n, i) => tone(m, t + i * 0.05, 0.09, hz(n), { duty: o.duty || 0.25, g: 0.05 * g, r: 0.08, verb: 0.3, echo: 0.3 }));
  tone(m, t, 0.02, 110, { g: 0.4 * g, s: 1, r: 0.8, glide: 45, glideT: 0.5, verb: 0.3 });
  noise(m, t, 2.2, { g: 0.12 * g, f: 300, fTo: 6000, q: 1.2, verb: 0.5, d: 2.2 });
  whoosh(m, t + 0.05, 2.4, { g: 0.22 * g, f0: 200, f1: 3000, f2: 900, from: 0, to: 0 });
}
