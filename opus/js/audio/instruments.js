// A small synthesizer toolkit for OfflineAudioContext rendering.
// Every function schedules nodes at local time `t` (seconds).
import { mulberry32 } from '../util.js';

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Mixer {
  constructor(ac, { reverb = 2.2, reverbWet = 0.25, delayTime = 0.375, delayFb = 0.3, master = 0.8, comp = true } = {}) {
    this.ac = ac;
    this.rnd = mulberry32(42);
    this.out = ac.createGain(); this.out.gain.value = master;
    let tail = this.out;
    if (comp) {
      const c = ac.createDynamicsCompressor();
      c.threshold.value = -16; c.ratio.value = 3; c.attack.value = 0.008; c.release.value = 0.2; c.knee.value = 8;
      this.out.connect(c); tail = c;
    }
    tail.connect(ac.destination);
    this.dry = ac.createGain(); this.dry.connect(this.out);
    // reverb
    this.verbIn = ac.createGain();
    if (reverb > 0) {
      const conv = ac.createConvolver();
      conv.buffer = this.impulse(reverb);
      const wet = ac.createGain(); wet.gain.value = reverbWet;
      this.verbIn.connect(conv); conv.connect(wet); wet.connect(this.out);
    }
    // tempo delay
    this.delayIn = ac.createGain();
    const d = ac.createDelay(2); d.delayTime.value = delayTime;
    const fb = ac.createGain(); fb.gain.value = delayFb;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3500;
    this.delayIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.verbIn); lp.connect(this.out);
    this.noiseBuf = this.makeNoise(2);
    this.waves = {};
  }

  impulse(dur) {
    const ac = this.ac, n = Math.floor(ac.sampleRate * dur);
    const b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const k = i / n;
        d[i] = (this.rnd() * 2 - 1) * Math.pow(1 - k, 2.4) * (i < ac.sampleRate * 0.01 ? i / (ac.sampleRate * 0.01) : 1);
      }
    }
    return b;
  }
  makeNoise(dur) {
    const ac = this.ac, n = Math.floor(ac.sampleRate * dur);
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = this.rnd() * 2 - 1;
    return b;
  }
  // NES-style "metallic" periodic noise
  metalNoise() {
    if (this._metal) return this._metal;
    const ac = this.ac, n = ac.sampleRate;
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    let reg = 1, v = 1;
    const step = Math.floor(ac.sampleRate / 9000);
    for (let i = 0; i < n; i++) {
      if (i % step === 0) { const bit = (reg ^ (reg >> 6)) & 1; reg = (reg >> 1) | (bit << 14); v = (reg & 1) ? 1 : -1; }
      d[i] = v;
    }
    this._metal = b;
    return b;
  }
  pulse(duty) {
    const key = duty.toFixed(3);
    if (this.waves[key]) return this.waves[key];
    const N = 48;
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    const w = this.ac.createPeriodicWave(re, im);
    this.waves[key] = w;
    return w;
  }

  // Route a source gain node to dry/reverb/delay with optional pan.
  route(node, { pan = 0, verb = 0, delay = 0, dry = 1 } = {}) {
    const ac = this.ac;
    let n = node;
    if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); n = p; }
    if (dry) { if (dry === 1) n.connect(this.dry); else { const g = ac.createGain(); g.gain.value = dry; n.connect(g); g.connect(this.dry); } }
    if (verb) { const g = ac.createGain(); g.gain.value = verb; n.connect(g); g.connect(this.verbIn); }
    if (delay) { const g = ac.createGain(); g.gain.value = delay; n.connect(g); g.connect(this.delayIn); }
    return n;
  }
}

// ADSR on a gain param. Returns end time (after release).
export function adsr(param, t, dur, { a = 0.005, d = 0.08, s = 0.7, r = 0.08, peak = 1 } = {}) {
  param.setValueAtTime(0, t);
  if (dur <= a) {
    param.linearRampToValueAtTime(peak * (dur / a), t + dur);
  } else {
    param.linearRampToValueAtTime(peak, t + a);
    if (dur <= a + d) {
      const k = (dur - a) / d;
      param.linearRampToValueAtTime(peak * (1 - (1 - s) * k), t + dur);
    } else {
      param.linearRampToValueAtTime(peak * s, t + a + d);
      param.setValueAtTime(peak * s, t + dur);
    }
  }
  param.linearRampToValueAtTime(0, t + dur + r);
  return t + dur + r;
}

// Generic oscillator voice
export function tone(m, t, dur, freq, o = {}) {
  const ac = m.ac;
  const osc = ac.createOscillator();
  if (o.duty) osc.setPeriodicWave(m.pulse(o.duty)); else osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glide), t + (o.glideTime || dur));
  if (o.detune) osc.detune.value = o.detune;
  if (o.vib) {
    const l = ac.createOscillator(); l.frequency.value = o.vibRate || 5.5;
    const lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + (o.vibDelay || 0.25));
    l.connect(lg); lg.connect(osc.detune); l.start(t); l.stop(t + dur + (o.r || 0.08) + 0.1);
  }
  const g = ac.createGain();
  const end = adsr(g.gain, t, dur, { a: o.a ?? 0.004, d: o.d ?? 0.06, s: o.s ?? 0.8, r: o.r ?? 0.05, peak: o.gain ?? 0.2 });
  let src = osc;
  if (o.filter) {
    const f = ac.createBiquadFilter(); f.type = o.filter.type || 'lowpass';
    f.frequency.setValueAtTime(o.filter.f, t); f.Q.value = o.filter.q || 0.7;
    if (o.filter.env) { f.frequency.setValueAtTime(o.filter.f, t); f.frequency.linearRampToValueAtTime(o.filter.env, t + (o.filter.envT || 0.08)); f.frequency.setTargetAtTime(o.filter.f2 || o.filter.f, t + (o.filter.envT || 0.08), 0.2); }
    osc.connect(f); src = f;
  }
  src.connect(g);
  m.route(g, o);
  osc.start(t); osc.stop(end + 0.05);
  return g;
}

export function noise(m, t, dur, o = {}) {
  const ac = m.ac;
  const src = ac.createBufferSource();
  src.buffer = o.metal ? m.metalNoise() : m.noiseBuf; src.loop = true;
  if (o.rate) src.playbackRate.value = o.rate;
  let n = src;
  if (o.filter) {
    const f = ac.createBiquadFilter(); f.type = o.filter.type || 'bandpass';
    f.frequency.setValueAtTime(o.filter.f, t); f.Q.value = o.filter.q || 0.8;
    if (o.filter.to) f.frequency.exponentialRampToValueAtTime(o.filter.to, t + (o.filter.toT || dur));
    src.connect(f); n = f;
  }
  const g = ac.createGain();
  const end = o.curve === 'swell'
    ? (g.gain.setValueAtTime(0.0001, t), g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + dur), g.gain.linearRampToValueAtTime(0, t + dur + (o.r ?? 0.05)), t + dur + (o.r ?? 0.05))
    : adsr(g.gain, t, dur, { a: o.a ?? 0.002, d: o.d ?? dur, s: o.s ?? 0, r: o.r ?? 0.02, peak: o.gain ?? 0.2 });
  n.connect(g);
  m.route(g, o);
  src.start(t, (m.rnd() * 1.5)); src.stop(end + 0.05);
  return g;
}

// ---------------- drums ----------------
export function kick(m, t, o = {}) {
  const ac = m.ac;
  const osc = ac.createOscillator(); osc.type = 'sine';
  osc.frequency.setValueAtTime(o.f0 || 150, t); osc.frequency.exponentialRampToValueAtTime(o.f1 || 42, t + (o.drop || 0.12));
  const g = ac.createGain(); g.gain.setValueAtTime(o.gain ?? 0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + (o.decay || 0.4));
  osc.connect(g); m.route(g, { verb: o.verb ?? 0.05 });
  osc.start(t); osc.stop(t + (o.decay || 0.4) + 0.05);
  noise(m, t, 0.008, { gain: (o.gain ?? 0.9) * 0.3, filter: { type: 'highpass', f: 2000 } });
}
export function snare(m, t, o = {}) {
  noise(m, t, o.dur || 0.18, { gain: o.gain ?? 0.35, filter: { type: 'bandpass', f: o.f || 1900, q: 0.6 }, verb: o.verb ?? 0.2, pan: o.pan || 0 });
  tone(m, t, 0.06, o.tone || 190, { type: 'triangle', gain: (o.gain ?? 0.35) * 0.8, glide: 120, r: 0.04, verb: o.verb ?? 0.2 });
}
export function hat(m, t, o = {}) {
  noise(m, t, o.open ? 0.22 : 0.035, { gain: o.gain ?? 0.09, filter: { type: 'highpass', f: 7500 }, pan: o.pan ?? 0.2, verb: o.verb ?? 0.05, metal: o.metal });
}
export function crash(m, t, o = {}) {
  noise(m, t, o.dur || 2.2, { gain: o.gain ?? 0.18, filter: { type: 'highpass', f: 4500 }, verb: 0.3, pan: o.pan ?? -0.2, d: o.dur || 2.2 });
}
export function timpani(m, t, freq, o = {}) {
  const g = o.gain ?? 0.5;
  tone(m, t, 0.01, freq, { type: 'sine', gain: g, a: 0.002, d: 0.01, s: 1, r: o.decay || 1.6, glide: freq * 0.97, glideTime: 0.4, verb: 0.35 });
  tone(m, t, 0.01, freq * 1.5, { type: 'sine', gain: g * 0.35, a: 0.002, d: 0.01, s: 1, r: (o.decay || 1.6) * 0.6, verb: 0.35 });
  noise(m, t, 0.08, { gain: g * 0.4, filter: { type: 'lowpass', f: 600 }, verb: 0.3 });
}
export function taiko(m, t, o = {}) {
  const g = o.gain ?? 0.7;
  tone(m, t, 0.01, 78, { type: 'sine', gain: g, a: 0.002, d: 0.01, s: 1, r: 0.9, glide: 52, glideTime: 0.3, verb: 0.4 });
  noise(m, t, 0.12, { gain: g * 0.5, filter: { type: 'lowpass', f: 400 }, verb: 0.4 });
}

// ---------------- melodic instruments ----------------
export function strings(m, t, dur, midi, o = {}) {
  const ac = m.ac, f = mtof(midi);
  const g = ac.createGain();
  const end = adsr(g.gain, t, dur, { a: o.a ?? 0.35, d: 0.3, s: 0.85, r: o.r ?? 0.7, peak: o.gain ?? 0.07 });
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cutoff || 2600; lp.Q.value = 0.5;
  lp.connect(g);
  for (const det of [-9, 0, 9]) {
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f; osc.detune.value = det + (m.rnd() - 0.5) * 4;
    const lfo = ac.createOscillator(); lfo.frequency.value = 5 + m.rnd(); const lg = ac.createGain(); lg.gain.value = 5;
    lfo.connect(lg); lg.connect(osc.detune);
    osc.connect(lp); osc.start(t); osc.stop(end + 0.05); lfo.start(t); lfo.stop(end + 0.05);
  }
  m.route(g, { pan: o.pan ?? 0, verb: o.verb ?? 0.45, dry: o.dry ?? 1 });
}
export function brass(m, t, dur, midi, o = {}) {
  const ac = m.ac, f = mtof(midi);
  const g = ac.createGain();
  const end = adsr(g.gain, t, dur, { a: o.a ?? 0.04, d: 0.15, s: 0.8, r: o.r ?? 0.25, peak: o.gain ?? 0.09 });
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
  const base = o.cutoff || 1400;
  lp.frequency.setValueAtTime(base * 0.3, t); lp.frequency.linearRampToValueAtTime(base * 1.6, t + 0.07); lp.frequency.setTargetAtTime(base, t + 0.07, 0.15);
  lp.connect(g);
  for (const det of [-6, 5]) {
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f; osc.detune.value = det;
    const lfo = ac.createOscillator(); lfo.frequency.value = 5.2; const lg = ac.createGain();
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib ?? 8, t + 0.4);
    lfo.connect(lg); lg.connect(osc.detune);
    osc.connect(lp); osc.start(t); osc.stop(end + 0.05); lfo.start(t); lfo.stop(end + 0.05);
  }
  m.route(g, { pan: o.pan ?? 0, verb: o.verb ?? 0.35, delay: o.delay ?? 0 });
}
export function flute(m, t, dur, midi, o = {}) {
  const f = mtof(midi);
  tone(m, t, dur, f, { type: 'sine', gain: o.gain ?? 0.12, a: 0.08, d: 0.1, s: 0.9, r: 0.25, vib: 12, vibDelay: 0.35, vibRate: 5, verb: o.verb ?? 0.5, pan: o.pan ?? 0, delay: o.delay ?? 0 });
  tone(m, t, dur, f * 2, { type: 'sine', gain: (o.gain ?? 0.12) * 0.12, a: 0.1, s: 0.9, r: 0.2, verb: 0.5 });
  noise(m, t, Math.min(dur, 0.25), { gain: (o.gain ?? 0.12) * 0.25, filter: { type: 'bandpass', f: f * 2, q: 2 }, verb: 0.4, a: 0.03, d: 0.2 });
}
export function choir(m, t, dur, midi, o = {}) {
  const ac = m.ac, f = mtof(midi);
  const g = ac.createGain();
  const end = adsr(g.gain, t, dur, { a: o.a ?? 0.8, d: 0.4, s: 0.9, r: o.r ?? 1.2, peak: o.gain ?? 0.06 });
  const mixN = ac.createGain();
  for (const [ff, q, lv] of [[750, 6, 1], [1150, 7, 0.6], [2600, 8, 0.25]]) {
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q;
    const lg = ac.createGain(); lg.gain.value = lv * 3;
    mixN.connect(bp); bp.connect(lg); lg.connect(g);
  }
  for (const det of [-12, -4, 4, 12]) {
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f; osc.detune.value = det;
    const lfo = ac.createOscillator(); lfo.frequency.value = 4.5 + m.rnd(); const lg = ac.createGain(); lg.gain.value = 6;
    lfo.connect(lg); lg.connect(osc.detune);
    osc.connect(mixN); osc.start(t); osc.stop(end + 0.05); lfo.start(t); lfo.stop(end + 0.05);
  }
  m.route(g, { pan: o.pan ?? 0, verb: o.verb ?? 0.7 });
}
export function pluck(m, t, midi, o = {}) {
  const f = mtof(midi);
  tone(m, t, 0.01, f, { type: 'triangle', gain: o.gain ?? 0.12, a: 0.002, d: 0.01, s: 1, r: o.decay ?? 0.9, verb: o.verb ?? 0.4, pan: o.pan ?? 0, delay: o.delay ?? 0 });
  tone(m, t, 0.01, f * 2, { type: 'sine', gain: (o.gain ?? 0.12) * 0.3, a: 0.002, d: 0.01, s: 1, r: (o.decay ?? 0.9) * 0.4, verb: o.verb ?? 0.4, pan: o.pan ?? 0 });
}
// 2-operator FM voice
export function fm(m, t, dur, midi, o = {}) {
  const ac = m.ac, f = mtof(midi);
  const car = ac.createOscillator(); car.frequency.value = f;
  const mod = ac.createOscillator(); mod.frequency.value = f * (o.ratio ?? 1);
  const mg = ac.createGain();
  const i0 = (o.index ?? 2) * f, i1 = (o.indexEnd ?? 0.5) * f;
  mg.gain.setValueAtTime(o.indexAttack ? 0 : i0, t);
  if (o.indexAttack) mg.gain.linearRampToValueAtTime(i0, t + o.indexAttack);
  mg.gain.setTargetAtTime(i1, t + (o.indexAttack || 0), o.indexDecay ?? 0.15);
  mod.connect(mg); mg.connect(car.frequency);
  const g = ac.createGain();
  const end = adsr(g.gain, t, dur, { a: o.a ?? 0.005, d: o.d ?? 0.2, s: o.s ?? 0.6, r: o.r ?? 0.2, peak: o.gain ?? 0.12 });
  let src = car;
  if (o.cutoff) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cutoff; car.connect(lp); src = lp; }
  src.connect(g);
  if (o.vib) { const l = ac.createOscillator(); l.frequency.value = 5.5; const lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + 0.3); l.connect(lg); lg.connect(car.detune); l.start(t); l.stop(end + 0.05); }
  m.route(g, { pan: o.pan ?? 0, verb: o.verb ?? 0.25, delay: o.delay ?? 0 });
  car.start(t); mod.start(t); car.stop(end + 0.05); mod.stop(end + 0.05);
}
export function supersaw(m, t, dur, midi, o = {}) {
  const ac = m.ac, f = mtof(midi);
  const g = ac.createGain();
  const end = adsr(g.gain, t, dur, { a: o.a ?? 0.01, d: o.d ?? 0.2, s: o.s ?? 0.7, r: o.r ?? 0.2, peak: o.gain ?? 0.05 });
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cutoff || 3000; lp.Q.value = o.q || 0.8;
  if (o.sweep) { lp.frequency.setValueAtTime(o.sweep[0], t); lp.frequency.exponentialRampToValueAtTime(o.sweep[1], t + dur); }
  lp.connect(g);
  for (const det of (o.dets || [-14, -6, 0, 7, 15])) {
    const osc = ac.createOscillator(); osc.type = o.type || 'sawtooth'; osc.frequency.value = f; osc.detune.value = det;
    osc.connect(lp); osc.start(t); osc.stop(end + 0.05);
  }
  m.route(g, { pan: o.pan ?? 0, verb: o.verb ?? 0.2, delay: o.delay ?? 0 });
}

// ---------------- effects ----------------
export function whoosh(m, t, dur, o = {}) {
  const ac = m.ac;
  const src = ac.createBufferSource(); src.buffer = m.noiseBuf; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(o.f0 || 300, t);
  bp.frequency.exponentialRampToValueAtTime(o.f1 || 2400, t + dur * 0.5);
  bp.frequency.exponentialRampToValueAtTime(o.f2 || 250, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const p = ac.createStereoPanner();
  p.pan.setValueAtTime(o.panFrom ?? -0.8, t); p.pan.linearRampToValueAtTime(o.panTo ?? 0.8, t + dur);
  src.connect(bp); bp.connect(g); g.connect(p);
  m.route(p, { verb: o.verb ?? 0.3 });
  src.start(t); src.stop(t + dur + 0.05);
}
export function riser(m, t, dur, o = {}) {
  noise(m, t, dur, { gain: o.gain ?? 0.18, curve: 'swell', filter: { type: 'bandpass', f: o.f0 || 300, to: o.f1 || 7000, q: 1.5 }, verb: 0.5, r: o.r ?? 0.05 });
  if (o.tone !== false) tone(m, t, dur, o.toneFrom || 110, { type: 'sawtooth', gain: (o.gain ?? 0.18) * 0.25, a: dur * 0.9, s: 1, r: 0.05, glide: o.toneTo || 880, glideTime: dur, filter: { f: 2000 }, verb: 0.5 });
}
export function braam(m, t, root, o = {}) {
  const ac = m.ac;
  const shaper = ac.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 3); }
  shaper.curve = curve;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
  lp.frequency.setValueAtTime(120, t); lp.frequency.exponentialRampToValueAtTime(1600, t + 0.35); lp.frequency.exponentialRampToValueAtTime(300, t + (o.dur || 3));
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain ?? 0.22, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + (o.dur || 3));
  shaper.connect(lp); lp.connect(g);
  m.route(g, { verb: 0.5 });
  for (const [iv, det] of [[0, -8], [0, 8], [-12, 0], [7, -5], [12, 4]]) {
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = mtof(root + iv); osc.detune.value = det;
    osc.connect(shaper); osc.start(t); osc.stop(t + (o.dur || 3) + 0.1);
  }
}
export function chirp(m, t, o = {}) {
  const f = o.f || 3200;
  for (let i = 0; i < (o.n || 3); i++) {
    const tt = t + i * (o.gap || 0.09);
    tone(m, tt, 0.05, f * (1 + m.rnd() * 0.3), { type: 'sine', gain: o.gain ?? 0.025, a: 0.005, r: 0.03, glide: f * 1.6, glideTime: 0.05, pan: o.pan ?? 0, verb: 0.5 });
  }
}
