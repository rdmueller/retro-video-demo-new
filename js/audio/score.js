// The score: one leitmotif in D minor travels through every era and ends in
// D major. Sound effects are driven by the very same simulations that drive
// the pictures, so every bounce, step and jump is in sync.
import { mtof, tone, noise, kick, snare, hat, crash, timpani, taiko, strings, brass, flute, choir, pluck, fm, supersaw, whoosh, riser, braam, chirp } from './instruments.js';
import { simulatePong } from '../scenes/pong.js';
import { simulateInvaders } from '../scenes/invaders.js';
import { vectorScript } from '../scenes/vector.js';
import { simulatePlatformer } from '../scenes/platformer.js';
import { OUTRO_EVENTS } from '../scenes/outro.js';

const B = 0.5;          // one beat at 120 BPM
const BAR = 2;
const TONIC = 62;       // D4
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];

export function deg(d, mode = 'minor', oct = 0) {
  if (d === null) return null;
  let acc = 0;
  if (typeof d === 'string') { acc = d.endsWith('#') ? 1 : -1; d = parseInt(d, 10); }
  const sc = mode === 'major' ? MAJOR : MINOR;
  const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7;
  let v = TONIC + 12 * (o + oct) + sc[i];
  if (mode === 'minor') v += acc;
  return v;
}

// The leitmotif (degree, beats) — 8 bars
const THEME_A = [
  [0, 1], [-3, 0.5], [0, 0.5], [1, 1], [2, 1],
  [3, 1.5], [2, 0.5], [1, 1], [-1, 1],
  [0, 1], [-3, 0.5], [0, 0.5], [1, 1], [2, 1],
  [1, 1.5], [0, 0.5], ['-1#', 2],
  [0, 1], [2, 1], [4, 1.5], [3, 0.5],
  [2, 1], [1, 1], [0, 1], [1, 1],
  [2, 1], [3, 1], [4, 1], [5, 1],
  [4, 3], [null, 1],
];
const THEME_B = [
  [2, 1], [3, 1], [4, 2],
  [4, 1], [3, 1], [2, 1], [1, 1],
  [2, 2], [0, 2],
  [-3, 3], [null, 1],
  [2, 1], [3, 1], [4, 1.5], [5, 0.5],
  [6, 2], [4, 2],
  [4, 1], [3, 1], [2, 1], [1, 1],
  [1, 2], ['-1#', 2],
];
const CH = {
  i: [0, 3, 7], iv: [5, 8, 12], V: [7, 11, 14], VI: [8, 12, 15], VII: [10, 14, 17], III: [3, 7, 10],
  I: [0, 4, 7], IV: [5, 9, 12], vi: [9, 12, 16], ii: [2, 5, 9],
};
const A_MIN = ['i', 'iv', 'i', 'V', 'i', 'VI', 'iv', 'V'];
const A_MAJ = ['I', 'IV', 'I', 'V', 'I', 'vi', 'IV', 'V'];
const B_MIN = ['VI', 'VII', 'i', 'i', 'VI', 'VII', 'V', 'V'];

// Slice the theme by bar range [from, to)
function bars(theme, from, to) {
  const out = [];
  let beat = 0;
  for (const [d, b] of theme) {
    const bar = Math.floor(beat / 4 + 1e-6);
    if (bar >= from && bar < to) out.push([d, b]);
    beat += b;
  }
  return out;
}
function play(theme, t0, fn, stretch = 1) {
  let t = t0;
  for (const [d, b] of theme) { if (d !== null) fn(t, b * B * stretch, d); t += b * B * stretch; }
}
const chordNotes = (name, base = TONIC) => CH[name].map((s) => base + s);

// Section definitions: start/end in film time, reverb settings and a writer.
export const SECTIONS = [
  // ---------------------------------------------------------------- 1972
  {
    id: 'pong', start: 0, end: 22, tail: 2, mix: { reverb: 0.9, reverbWet: 0.12 },
    write(m, T) {
      const at = (x) => x - T;
      // mains hum while the tube warms up
      tone(m, at(0.3), 4.6, 60, { type: 'sawtooth', gain: 0.018, a: 1.5, r: 0.6, filter: { f: 180 } });
      // the lonely dot: a soft heartbeat ping
      for (const t of [0.9, 2.1, 3.3]) tone(m, at(t), 0.05, 980, { type: 'sine', gain: 0.05, r: 0.5, verb: 0.6 });
      // power-on thunk and static
      tone(m, at(4.6), 0.02, 90, { type: 'sine', gain: 0.5, s: 1, r: 0.6, glide: 30, glideTime: 0.4 });
      noise(m, at(4.6), 0.6, { gain: 0.08, filter: { type: 'highpass', f: 3000 } });
      // the beeps, straight from the simulation
      for (const e of simulatePong().events) {
        if (e.t > 22) continue;
        if (e.type === 'paddle') tone(m, at(e.t), 0.045, 480, { duty: 0.5, gain: 0.09, r: 0.01, verb: 0.15 });
        else if (e.type === 'wall') tone(m, at(e.t), 0.03, 240, { duty: 0.5, gain: 0.08, r: 0.01, verb: 0.15 });
        else tone(m, at(e.t), 0.32, 240, { duty: 0.5, gain: 0.08, r: 0.02, verb: 0.15 });
      }
      // a subtle drone rising under the rally
      tone(m, at(11), 9, mtof(50), { type: 'sine', gain: 0.035, a: 6, r: 2 });
      tone(m, at(15), 5, mtof(57), { type: 'sine', gain: 0.025, a: 4, r: 1.5 });
      // the court rotates: an 8-bit fanfare climbs into the arcade
      const arp = [62, 65, 69, 74, 77, 81, 86, 89];
      arp.forEach((n, i) => tone(m, at(20.3 + i * 0.18), 0.16, mtof(n), { duty: 0.25, gain: 0.06, r: 0.03, verb: 0.2 }));
      tone(m, at(21.75), 0.25, mtof(50), { duty: 0.5, gain: 0.1, r: 0.1 });
    },
  },
  // ---------------------------------------------------------------- 1978
  {
    id: 'invaders', start: 22, end: 38, tail: 2, mix: { reverb: 0.8, reverbWet: 0.1 },
    write(m, T) {
      const at = (x) => x - T;
      const sim = simulateInvaders();
      const NOTES = [38, 36, 34, 33];
      let ufoOn = null;
      for (const e of sim.events) {
        const t = at(e.t);
        if (e.type === 'step') tone(m, t, Math.min(0.1, e.interval * 0.6), mtof(NOTES[e.i]), { duty: 0.5, gain: 0.2, r: 0.03, filter: { f: 900 } });
        else if (e.type === 'shoot') { tone(m, t, 0.14, 1600, { duty: 0.5, gain: 0.04, glide: 220, glideTime: 0.14, r: 0.02 }); noise(m, t, 0.05, { gain: 0.03, filter: { type: 'highpass', f: 3000 } }); }
        else if (e.type === 'kill') noise(m, t, 0.26, { gain: 0.14, filter: { type: 'lowpass', f: 4000, to: 300, toT: 0.26 } });
        else if (e.type === 'ufoStart') ufoOn = t;
        else if ((e.type === 'ufoHit' || e.type === 'ufoEnd') && ufoOn !== null) {
          const ac = m.ac, o = ac.createOscillator(); o.setPeriodicWave(m.pulse(0.5));
          o.frequency.value = 760;
          const l = ac.createOscillator(); l.frequency.value = 7; const lg = ac.createGain(); lg.gain.value = 140; l.connect(lg); lg.connect(o.frequency);
          const g = ac.createGain(); g.gain.setValueAtTime(0, ufoOn); g.gain.linearRampToValueAtTime(0.03, ufoOn + 0.3); g.gain.setValueAtTime(0.03, t); g.gain.linearRampToValueAtTime(0, t + 0.05);
          const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2500;
          o.connect(f); f.connect(g); m.route(g, { pan: 0.2 });
          o.start(ufoOn); l.start(ufoOn); o.stop(t + 0.1); l.stop(t + 0.1);
          if (e.type === 'ufoHit') { [1200, 900, 700, 500, 350].forEach((f2, i) => tone(m, t + i * 0.07, 0.06, f2, { duty: 0.25, gain: 0.05, r: 0.02 })); noise(m, t, 0.4, { gain: 0.12, filter: { type: 'lowpass', f: 2000, to: 200 } }); }
          ufoOn = null;
        }
      }
      // subtle cabinet bass drone, then a riser into the flash
      tone(m, at(22.2), 14, mtof(38), { type: 'triangle', gain: 0.025, a: 3, r: 1 });
      riser(m, at(36.2), 1.8, { gain: 0.12, f0: 500, f1: 8000, toneFrom: 220, toneTo: 1760 });
    },
  },
  // ---------------------------------------------------------------- 1980
  {
    id: 'vector', start: 38, end: 52, tail: 3, mix: { reverb: 2.6, reverbWet: 0.35, delayTime: 0.375, delayFb: 0.42 },
    write(m, T) {
      const at = (x) => x - T;
      const chords = ['i', 'VI', 'VII', 'i', 'VI', 'VII', 'V'];
      chords.forEach((c, bi) => {
        const t0 = 38 + bi * BAR;
        const root = TONIC - 24 + CH[c][0];
        for (let k = 0; k < 8; k++) {
          supersaw(m, at(t0 + k * B / 2), 0.2, root + (k % 4 === 3 ? 12 : 0), { gain: 0.06, dets: [-7, 7], cutoff: 400 + 500 * Math.sin((bi * 8 + k) * 0.3) ** 2, q: 4, r: 0.05, verb: 0.1 });
        }
        const tones = chordNotes(c, TONIC + 12);
        for (let k = 0; k < 16; k++) tone(m, at(t0 + k * B / 4), 0.09, mtof(tones[k % 3] + (k % 6 >= 3 ? 12 : 0)), { type: 'triangle', gain: 0.025, r: 0.08, delay: 0.5, verb: 0.3, pan: Math.sin(k) * 0.4 });
        kick(m, at(t0), { gain: 0.35, verb: 0.2 });
        kick(m, at(t0 + 2 * B), { gain: 0.3, verb: 0.2 });
      });
      play(bars(THEME_A, 0, 4), at(42), (t, d, dg) => tone(m, t, d * 0.9, mtof(deg(dg, 'minor', 1)), { type: 'sine', gain: 0.07, a: 0.01, r: 0.3, vib: 10, delay: 0.45, verb: 0.4 }));
      for (const e of vectorScript().events) {
        const t = at(e.t);
        if (e.type === 'laser') { for (const p of [-0.6, 0.6]) tone(m, t, 0.2, 2600, { duty: 0.5, gain: 0.03, glide: 300, glideTime: 0.2, r: 0.02, pan: p, verb: 0.2 }); }
        else { noise(m, t, 1.0, { gain: 0.22, filter: { type: 'lowpass', f: 1200, to: 80, toT: 1.0 }, verb: 0.4 }); tone(m, t, 0.01, 70, { type: 'sine', gain: 0.4, s: 1, r: 0.6, glide: 30, glideTime: 0.5 }); }
      }
      riser(m, at(50.6), 1.4, { gain: 0.08, tone: false, f0: 800, f1: 9000 });
    },
  },
  // ---------------------------------------------------------------- 1985 + 1991
  {
    id: 'nes', start: 52, end: 70.4, tail: 1.5, mix: { reverb: 0.6, reverbWet: 0.05 },
    write(m, T) {
      const at = (x) => x - T;
      const bassBar = (t0, c) => {
        const r = TONIC - 24 + CH[c][0];
        for (let k = 0; k < 8; k++) tone(m, at(t0 + k * B / 2), B / 2 * 0.85, mtof(r + (k % 2 ? 12 : 0)), { type: 'triangle', gain: 0.24, a: 0.002, s: 1, r: 0.01 });
      };
      const drumBar = (t0) => {
        for (let k = 0; k < 8; k++) {
          const t = at(t0 + k * B / 2);
          if (k % 4 === 0) { noise(m, t, 0.06, { gain: 0.14, rate: 0.35 }); tone(m, t, 0.05, 120, { type: 'triangle', gain: 0.2, glide: 50, glideTime: 0.05, r: 0.01 }); }
          else if (k % 4 === 2) noise(m, t, 0.11, { gain: 0.12, rate: 0.8 });
          hat(m, t, { gain: 0.035, metal: true, verb: 0, pan: 0 });
        }
      };
      bassBar(52, 'i'); drumBar(52);
      A_MIN.forEach((c, bi) => {
        const t0 = 54 + bi * BAR;
        bassBar(t0, c); drumBar(t0);
        const tones = chordNotes(c, TONIC);
        for (let k = 0; k < 16; k++) tone(m, at(t0 + k * B / 4), B / 4 * 0.8, mtof(tones[[0, 1, 2, 1][k % 4]]), { duty: 0.125, gain: 0.035, r: 0.01, pan: -0.2 });
      });
      play(THEME_A, at(54), (t, d, dg) => tone(m, t, d * 0.92, mtof(deg(dg, 'minor', 1)), { duty: 0.25, gain: 0.08, a: 0.003, d: 0.1, s: 0.7, r: 0.02, pan: 0.15 }));
      this.sfx(m, T, 52, 70);
    },
    sfx(m, T, from, to) {
      const at = (x) => x - T;
      for (const e of simulatePlatformer().events) {
        if (e.t < from || e.t >= to) continue;
        const t = at(e.t);
        const hi = e.t >= 70;
        if (e.type === 'jump') {
          if (hi) fm(m, t, 0.14, e.big ? 67 : 72, { ratio: 2, index: 1.2, gain: 0.05, verb: 0.3 });
          tone(m, t, 0.14, e.big ? 260 : 330, { duty: hi ? 0 : 0.5, type: 'triangle', gain: hi ? 0.04 : 0.05, glide: e.big ? 900 : 1000, glideTime: 0.14, r: 0.02 });
        } else if (e.type === 'coin') {
          tone(m, t, 0.05, mtof(83), { duty: hi ? 0 : 0.5, type: 'sine', gain: hi ? 0.06 : 0.045, r: 0.01, verb: hi ? 0.3 : 0 });
          tone(m, t + 0.05, 0.22, mtof(88), { duty: hi ? 0 : 0.5, type: 'sine', gain: hi ? 0.06 : 0.045, r: 0.1, verb: hi ? 0.3 : 0 });
        } else if (e.type === 'bump') tone(m, t, 0.07, 140, { type: 'triangle', gain: 0.2, glide: 80, r: 0.02 });
        else if (e.type === 'stomp') { noise(m, t, 0.1, { gain: 0.1, rate: 0.5 }); tone(m, t, 0.12, 500, { duty: 0.5, gain: 0.04, glide: 120, r: 0.02 }); }
        else if (e.type === 'gem') [84, 88, 91, 96].forEach((n, i) => tone(m, t + i * 0.045, 0.05, mtof(n), { duty: hi ? 0 : 0.25, type: 'sine', gain: 0.045, r: 0.05, verb: hi ? 0.35 : 0 }));
      }
    },
  },
  {
    id: 'snes', start: 70, end: 86, tail: 2.5, mix: { reverb: 1.8, reverbWet: 0.22, delayTime: 0.375, delayFb: 0.25 },
    write(m, T) {
      const at = (x) => x - T;
      crash(m, at(70), { gain: 0.14 });
      B_MIN.forEach((c, bi) => {
        const t0 = 70 + bi * BAR;
        for (const n of chordNotes(c, TONIC)) strings(m, at(t0), BAR - 0.1, n, { gain: 0.03, a: 0.2, r: 0.4, pan: (n % 3 - 1) * 0.3 });
        const r = TONIC - 24 + CH[c][0];
        [0, 0, 12, 0, 0, 12, 0, 10].forEach((iv, k) => fm(m, at(t0 + k * B / 2), 0.2, r + iv, { ratio: 1, index: 3.5, indexEnd: 0.4, indexDecay: 0.06, gain: k % 3 === 2 ? 0.1 : 0.16, d: 0.15, s: 0.3, r: 0.05, verb: 0.05 }));
        for (const k of [0, 3, 5]) kick(m, at(t0 + k * B / 2), { gain: 0.55, verb: 0.08 });
        for (const k of [2, 6]) snare(m, at(t0 + k * B / 2), { gain: 0.25, verb: 0.3 });
        for (let k = 0; k < 16; k++) hat(m, at(t0 + k * B / 4), { gain: k % 2 ? 0.02 : 0.035 });
        const tones = chordNotes(c, TONIC + 12);
        for (let k = 0; k < 8; k++) pluck(m, at(t0 + k * B / 2), tones[k % 3] + (k >= 4 ? 12 : 0), { gain: 0.035, decay: 0.5, delay: 0.25, pan: 0.35 });
      });
      play(THEME_B, at(70), (t, d, dg) => fm(m, t, d * 0.95, deg(dg, 'minor', 1), { ratio: 1, index: 2.4, indexEnd: 1.3, indexAttack: 0.03, indexDecay: 0.3, gain: 0.09, a: 0.02, d: 0.2, s: 0.75, r: 0.12, vib: 9, verb: 0.3, delay: 0.12, cutoff: 3500 }));
      SECTIONS[3].sfx(m, T, 70, 86);
      // the spin transition into Mode 7
      whoosh(m, at(84.8), 1.6, { gain: 0.25, f0: 200, f1: 3000, f2: 400 });
    },
  },
  // ---------------------------------------------------------------- 1992
  {
    id: 'mode7', start: 86, end: 98, tail: 2, mix: { reverb: 1.3, reverbWet: 0.16, delayTime: 0.375, delayFb: 0.3 },
    write(m, T) {
      const at = (x) => x - T;
      const chords = ['i', 'VI', 'VII', 'i', 'VI', 'V'];
      // engine drone
      const ac = m.ac, eng = ac.createOscillator(); eng.type = 'sawtooth'; eng.frequency.value = 88;
      const eng2 = ac.createOscillator(); eng2.setPeriodicWave(m.pulse(0.3)); eng2.frequency.value = 176.5;
      const lfo = ac.createOscillator(); lfo.frequency.value = 7; const lg = ac.createGain(); lg.gain.value = 6; lfo.connect(lg); lg.connect(eng.frequency); lg.connect(eng2.frequency);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
      const eg = ac.createGain(); eg.gain.setValueAtTime(0, at(86)); eg.gain.linearRampToValueAtTime(0.05, at(87)); eg.gain.setValueAtTime(0.05, at(97.3)); eg.gain.linearRampToValueAtTime(0, at(98.5));
      eng.connect(lp); eng2.connect(lp); lp.connect(eg); m.route(eg, {});
      for (const o of [eng, eng2, lfo]) { o.start(at(86)); o.stop(at(98.6)); }
      chords.forEach((c, bi) => {
        const t0 = 86 + bi * BAR;
        const r = TONIC - 24 + CH[c][0];
        for (let k = 0; k < 8; k++) supersaw(m, at(t0 + k * B / 2), 0.2, r + (k % 2 ? 12 : 0), { gain: 0.07, dets: [-8, 0, 8], cutoff: 900, q: 2, r: 0.04, verb: 0.05 });
        for (let k = 0; k < 4; k++) kick(m, at(t0 + k * B), { gain: 0.5, verb: 0.05 });
        for (const k of [1, 3]) snare(m, at(t0 + k * B), { gain: 0.24, verb: 0.25 });
        for (let k = 0; k < 16; k++) hat(m, at(t0 + k * B / 4), { gain: k % 4 === 2 ? 0.05 : 0.025, open: k % 8 === 6 });
        for (const n of chordNotes(c, TONIC)) supersaw(m, at(t0), BAR, n, { gain: 0.012, a: 0.1, s: 0.8, cutoff: 1800, verb: 0.4 });
      });
      const lead = (t, d, dg, oct = 1) => {
        tone(m, t, d * 0.9, mtof(deg(dg, 'minor', oct)), { duty: 0.5, gain: 0.05, a: 0.01, r: 0.08, vib: 14, filter: { f: 3200 }, delay: 0.25, verb: 0.2 });
        tone(m, t, d * 0.9, mtof(deg(dg, 'minor', oct)), { type: 'sawtooth', gain: 0.035, a: 0.01, r: 0.08, detune: 9, filter: { f: 2600 }, delay: 0.25, verb: 0.2 });
      };
      play(bars(THEME_A, 0, 2), at(86), lead);
      play(bars(THEME_A, 0, 2), at(90), (t, d, dg) => lead(t, d, dg, 2));
      play(bars(THEME_A, 2, 4), at(94), lead);
      whoosh(m, at(92.6), 0.9, { gain: 0.16, f0: 400, f1: 2500, f2: 300, panFrom: 0.7, panTo: -0.4 });
      riser(m, at(96.6), 1.4, { gain: 0.1, toneFrom: 110, toneTo: 440 });
    },
  },
  // ---------------------------------------------------------------- 1993
  {
    id: 'flat', start: 98, end: 110, tail: 2.5, mix: { reverb: 2.2, reverbWet: 0.26 },
    write(m, T) {
      const at = (x) => x - T;
      const hit = (t, c, g = 1) => {
        for (const n of chordNotes(c, TONIC)) { brass(m, at(t), 0.22, n, { gain: 0.07 * g, r: 0.35, cutoff: 2200 }); brass(m, at(t), 0.22, n + 12, { gain: 0.04 * g, r: 0.3, cutoff: 2800 }); strings(m, at(t), 0.2, n - 12, { gain: 0.05 * g, a: 0.005, r: 0.4 }); }
        noise(m, at(t), 0.12, { gain: 0.08 * g, filter: { type: 'bandpass', f: 1500 }, verb: 0.4 });
        timpani(m, at(t), mtof(TONIC - 24 + CH[c][0]), { gain: 0.24 * g, decay: 1 });
      };
      // the land rises
      riser(m, at(98.2), 2.6, { gain: 0.14, f0: 120, f1: 2400, toneFrom: 55, toneTo: 220, r: 0.4 });
      hit(98.0, 'i'); hit(98.75, 'i', 0.7); hit(99.5, 'VI', 0.8);
      const chords = ['i', 'VI', 'iv', 'V', 'i'];
      chords.forEach((c, bi) => {
        const t0 = 100 + bi * BAR;
        hit(t0, c, 0.6);
        const r = TONIC - 24 + CH[c][0];
        for (let k = 0; k < 8; k++) fm(m, at(t0 + k * B / 2), 0.2, r + (k % 2 ? 12 : 0), { ratio: 1, index: 2.5, indexEnd: 0.3, indexDecay: 0.08, gain: 0.12, s: 0.3, r: 0.05 });
        kick(m, at(t0), { gain: 0.5 }); kick(m, at(t0 + 1.5 * B), { gain: 0.4 });
        snare(m, at(t0 + B), { gain: 0.3, verb: 0.45 }); snare(m, at(t0 + 3 * B), { gain: 0.3, verb: 0.45 });
        for (let k = 0; k < 8; k++) hat(m, at(t0 + k * B / 2), { gain: 0.03 });
        for (const n of chordNotes(c, TONIC)) strings(m, at(t0), BAR, n, { gain: 0.025, a: 0.3 });
      });
      play(bars(THEME_A, 4, 8), at(100), (t, d, dg) => { brass(m, t, d * 0.95, deg(dg, 'minor', 0), { gain: 0.09, cutoff: 1600 }); brass(m, t, d * 0.95, deg(dg, 'minor', 1), { gain: 0.05, cutoff: 2000 }); });
      for (let k = 0; k < 16; k++) snare(m, at(108 + k * B / 4), { gain: 0.05 + k * 0.015, verb: 0.3 });
    },
  },
  // ---------------------------------------------------------------- 1996
  {
    id: 'ps1', start: 110, end: 124, tail: 2.5, mix: { reverb: 1.9, reverbWet: 0.22, delayTime: 0.375, delayFb: 0.35 },
    write(m, T) {
      const at = (x) => x - T;
      const chords = ['i', 'i', 'iv', 'i', 'V', 'VI', 'V'];
      const K = [0, 6, 9], S = [4, 12], GH = [7, 10, 15];
      chords.forEach((c, bi) => {
        const t0 = 110 + bi * BAR;
        for (let k = 0; k < 16; k++) {
          const t = at(t0 + k * B / 4);
          if (K.includes(k)) kick(m, t, { gain: 0.55, f0: 120, decay: 0.3 });
          if (S.includes(k)) snare(m, t, { gain: 0.3, f: 2200, verb: 0.15 });
          if (GH.includes(k)) snare(m, t, { gain: 0.07, f: 2500, dur: 0.06, verb: 0.1 });
          if (k % 2 === 0) hat(m, t, { gain: 0.04, open: k === 14 });
        }
        const r = TONIC - 24 + CH[c][0];
        supersaw(m, at(t0), BAR * 0.98, r, { gain: 0.11, dets: [-14, 14], cutoff: 360, q: 1.5, a: 0.02, s: 1, r: 0.05, verb: 0.05 });
        for (const n of chordNotes(c, TONIC)) strings(m, at(t0), BAR, n, { gain: 0.022, a: 0.6, cutoff: 1800, verb: 0.6 });
      });
      const ep = (t, d, n, g = 0.11) => fm(m, t, d, n, { ratio: 1, index: 1.6, indexEnd: 0.15, indexDecay: 0.25, gain: g, d: 0.5, s: 0.35, r: 0.4, verb: 0.35, delay: 0.25, pan: 0.1 });
      play(bars(THEME_A, 0, 4), at(112), (t, d, dg) => ep(t, d, deg(dg, 'minor', 1)));
      for (const [i, c] of [[0, 'VI'], [1, 'V']]) {
        const tones = chordNotes(c, TONIC + 12);
        for (let k = 0; k < 8; k++) ep(at(120 + i * BAR + k * B / 2), 0.3, tones[k % 3] + (k >= 4 ? 12 : 0), 0.07);
      }
      riser(m, at(122.8), 1.4, { gain: 0.08, tone: false, f0: 600, f1: 8000 });
    },
  },
  // ---------------------------------------------------------------- 2001
  {
    id: 'ps2', start: 124, end: 136, tail: 3, mix: { reverb: 3.0, reverbWet: 0.3 },
    write(m, T) {
      const at = (x) => x - T;
      const chords = ['VI', 'VII', 'i', 'i', 'VI', 'V'];
      crash(m, at(124), { gain: 0.15 });
      chords.forEach((c, bi) => {
        const t0 = 124 + bi * BAR;
        const tones = chordNotes(c, TONIC);
        for (let k = 0; k < 16; k++) strings(m, at(t0 + k * B / 4), 0.1, tones[[0, 2, 1, 2][k % 4]], { gain: 0.035, a: 0.01, r: 0.12, verb: 0.3, pan: k % 2 ? 0.3 : -0.3 });
        for (const n of tones) choir(m, at(t0), BAR, n, { gain: 0.03, a: 0.5, r: 0.8 });
        taiko(m, at(t0), { gain: 0.3 }); taiko(m, at(t0 + 1.5 * B), { gain: 0.18 }); taiko(m, at(t0 + 2 * B), { gain: 0.26 });
        if (bi >= 4) for (let k = 0; k < 4; k++) taiko(m, at(t0 + 3 * B + k * B / 4), { gain: 0.14 + k * 0.03 });
        strings(m, at(t0), BAR, TONIC - 12 + CH[c][0], { gain: 0.035, a: 0.1, cutoff: 1400 });
      });
      play(bars(THEME_B, 0, 4), at(124), (t, d, dg) => { brass(m, t, d * 0.95, deg(dg, 'minor', 0), { gain: 0.08, cutoff: 1100, vib: 6 }); strings(m, t, d * 0.95, deg(dg, 'minor', 1), { gain: 0.035, a: 0.08 }); });
      [86, 93, 98].forEach((n, i) => tone(m, at(126.8 + i * 0.12), 0.6, mtof(n), { type: 'sine', gain: 0.03, r: 1, verb: 0.7 }));
    },
  },
  // ---------------------------------------------------------------- 2007
  {
    id: 'hd', start: 136, end: 148, tail: 3.5, mix: { reverb: 3.5, reverbWet: 0.35 },
    write(m, T) {
      const at = (x) => x - T;
      braam(m, at(136), TONIC - 24, { dur: 3.8, gain: 0.2 });
      timpani(m, at(136), mtof(38), { gain: 0.6, decay: 2 });
      const plan = [['i', 136, 4], ['VI', 140, 2], ['VII', 142, 2], ['V', 144, 4]];
      for (const [c, t0, len] of plan) {
        const tones = chordNotes(c, TONIC - 12);
        for (let k = 0; k < len * 8; k++) for (const n of tones) strings(m, at(t0 + k * B / 4), 0.11, n, { gain: 0.016, a: 0.01, r: 0.08, cutoff: 1400, verb: 0.35 });
        for (const n of chordNotes(c, TONIC)) choir(m, at(t0), len, n, { gain: 0.03, a: 1.2 });
        strings(m, at(t0), len, TONIC - 24 + CH[c][0], { gain: 0.045, a: 0.2, cutoff: 800 });
        timpani(m, at(t0 + (t0 === 136 ? 2 : 0)), mtof(TONIC - 24 + CH[c][0]), { gain: 0.3 });
      }
      braam(m, at(142), TONIC - 24 + 10, { dur: 2.2, gain: 0.12 });
      play(bars(THEME_A, 0, 2), at(138), (t, d, dg) => { brass(m, t, d * 0.95, deg(dg, 'minor', -1), { gain: 0.1, cutoff: 900, vib: 4 }); brass(m, t, d * 0.95, deg(dg, 'minor', 0), { gain: 0.05, cutoff: 1200 }); }, 2);
      for (let k = 0; k < 16; k++) snare(m, at(144 + k * B / 2 * (k < 8 ? 1 : 0.5) + (k >= 8 ? 2 : 0)), { gain: 0.08 + k * 0.012, verb: 0.4 });
      riser(m, at(144.5), 3.4, { gain: 0.16, f0: 200, f1: 9000, toneFrom: 73, toneTo: 587, r: 0.6 });
      noise(m, at(146.6), 1.4, { gain: 0.16, curve: 'swell', filter: { type: 'highpass', f: 3500 }, verb: 0.4, r: 0.4 });
    },
  },
  // ---------------------------------------------------------------- today
  {
    id: 'open', start: 148, end: 176, tail: 9, mix: { reverb: 4.2, reverbWet: 0.42, delayTime: 0.5, delayFb: 0.3 },
    write(m, T) {
      const at = (x) => x - T;
      // wind & birds
      const ac = m.ac, src = ac.createBufferSource(); src.buffer = m.noiseBuf; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      const wg = ac.createGain(); wg.gain.setValueAtTime(0, at(148));
      wg.gain.linearRampToValueAtTime(0.09, at(149.5)); wg.gain.linearRampToValueAtTime(0.06, at(156)); wg.gain.linearRampToValueAtTime(0.1, at(166)); wg.gain.linearRampToValueAtTime(0.0, at(178));
      const wl = ac.createOscillator(); wl.frequency.value = 0.21; const wlg = ac.createGain(); wlg.gain.value = 180; wl.connect(wlg); wlg.connect(lp.frequency);
      src.connect(lp); lp.connect(wg); m.route(wg, { pan: -0.1, verb: 0.1 });
      src.start(at(148)); src.stop(at(178.2)); wl.start(at(148)); wl.stop(at(178.2));
      for (let i = 0; i < 16; i++) chirp(m, at(149 + i * 0.85 + m.rnd() * 0.5), { f: 2600 + m.rnd() * 1800, n: 2 + Math.floor(m.rnd() * 3), pan: m.rnd() * 1.6 - 0.8, gain: 0.02 });
      // craft fly-bys
      whoosh(m, at(149.9), 1.6, { gain: 0.35, f0: 250, f1: 2600, f2: 220, panFrom: -0.9, panTo: 0.9, verb: 0.35 });
      whoosh(m, at(169.8), 1.8, { gain: 0.28, f0: 250, f1: 2200, f2: 200, panFrom: 0.8, panTo: -0.5, verb: 0.4 });

      const harp = (t0, c, n = 8) => { const tones = chordNotes(c, TONIC); for (let k = 0; k < n; k++) pluck(m, at(t0 + k * B / 2), tones[k % 3] + (Math.floor(k / 3) % 2) * 12, { gain: 0.045, decay: 1.4, verb: 0.5, pan: -0.35 }); };
      const pad = (t0, c, len, g = 0.03) => { for (const n of chordNotes(c, TONIC - 12)) strings(m, at(t0), len, n, { gain: g, a: 0.8, r: 1.2, cutoff: 3000, verb: 0.6 }); strings(m, at(t0), len, TONIC - 24 + CH[c][0], { gain: g * 0.8, a: 0.6, r: 1.2, cutoff: 900 }); };
      // 148-156: flute over strings
      A_MAJ.slice(0, 4).forEach((c, bi) => { pad(148 + bi * BAR, c, BAR, 0.026); harp(148 + bi * BAR, c, 4); });
      play(bars(THEME_A, 0, 4), at(148), (t, d, dg) => flute(m, t, d * 0.95, deg(dg, 'major', 1), { gain: 0.11, delay: 0.12 }));
      // 156-164: strings take the melody
      A_MAJ.slice(4, 8).forEach((c, bi) => { pad(156 + bi * BAR, c, BAR, 0.032); harp(156 + bi * BAR, c, 8); });
      play(bars(THEME_A, 4, 8), at(156), (t, d, dg) => { strings(m, t, d * 0.98, deg(dg, 'major', 1), { gain: 0.06, a: 0.12, r: 0.5, pan: 0.15 }); strings(m, t, d * 0.98, deg(dg, 'major', 0), { gain: 0.045, a: 0.12, r: 0.5, pan: -0.15 }); });
      for (let k = 0; k < 24; k++) timpani(m, at(162 + k * 0.083), mtof(45), { gain: 0.03 + k * 0.008, decay: 0.3 });
      // 164-172: tutti
      crash(m, at(164), { gain: 0.2, dur: 3 });
      A_MAJ.slice(0, 4).forEach((c, bi) => {
        const t0 = 164 + bi * BAR;
        pad(t0, c, BAR, 0.04); harp(t0, c, 8);
        for (const n of chordNotes(c, TONIC)) choir(m, at(t0), BAR, n, { gain: 0.035, a: 0.4 });
        timpani(m, at(t0), mtof(TONIC - 24 + CH[c][0]), { gain: 0.3 });
        timpani(m, at(t0 + 3 * B), mtof(TONIC - 24 + CH[c][0]), { gain: 0.18 });
      });
      play(bars(THEME_A, 0, 4), at(164), (t, d, dg) => {
        brass(m, t, d * 0.97, deg(dg, 'major', 0), { gain: 0.08, cutoff: 1900, vib: 5, pan: -0.2 });
        strings(m, t, d * 0.98, deg(dg, 'major', 1), { gain: 0.06, a: 0.06, r: 0.4, pan: 0.2 });
        strings(m, t, d * 0.98, deg(dg, 'major', 2), { gain: 0.03, a: 0.06, r: 0.4 });
      });
      // 172-176: cadence IV - V - I, the melody climbs home
      pad(172, 'IV', 1, 0.045); pad(173, 'V', 1, 0.045);
      [[172, 3], [172.5, 4], [173, 5], [173.5, 6]].forEach(([t, dg]) => { brass(m, at(t), 0.48, deg(dg, 'major', 0), { gain: 0.085, cutoff: 1400 }); strings(m, at(t), 0.48, deg(dg, 'major', 1), { gain: 0.06, a: 0.04 }); });
      timpani(m, at(172), mtof(43), { gain: 0.32 }); timpani(m, at(173), mtof(45), { gain: 0.36 });
      for (let k = 0; k < 8; k++) timpani(m, at(173.5 + k * 0.06), mtof(45), { gain: 0.12 + k * 0.025, decay: 0.3 });
      // the final chord
      crash(m, at(174), { gain: 0.25, dur: 5 });
      timpani(m, at(174), mtof(38), { gain: 0.5, decay: 3.5 });
      for (const n of [TONIC - 24, TONIC - 12, TONIC - 5, TONIC, TONIC + 4, TONIC + 7, TONIC + 12]) strings(m, at(174), 4.6, n, { gain: 0.04, a: 0.08, r: 3.5, verb: 0.7, cutoff: 3600 });
      for (const n of [TONIC, TONIC + 4, TONIC + 7]) { choir(m, at(174), 4.2, n, { gain: 0.045, a: 0.15, r: 3.5 }); brass(m, at(174), 3.6, n - 12, { gain: 0.07, cutoff: 1200, r: 2.5 }); }
      brass(m, at(174), 3.6, TONIC + 12, { gain: 0.07, cutoff: 1500, r: 2.5 });
    },
  },
  // ---------------------------------------------------------------- outro
  {
    id: 'outro', start: 176, end: 188, tail: 4, mix: { reverb: 4.5, reverbWet: 0.5, delayTime: 0.5, delayFb: 0.4 },
    write(m, T) {
      const at = (x) => x - T;
      tone(m, at(177), 10.5, mtof(38), { type: 'sine', gain: 0.06, a: 2.5, r: 3 });
      tone(m, at(177), 10.5, mtof(45), { type: 'sine', gain: 0.03, a: 3, r: 3 });
      play(bars(THEME_A, 0, 1), at(178.6), (t, d, dg) => pluck(m, t, deg(dg, 'major', 1), { gain: 0.07, decay: 2, delay: 0.4, verb: 0.6 }));
      for (const e of OUTRO_EVENTS) tone(m, at(e.t), 0.05, 480, { duty: 0.5, gain: 0.08, r: 0.01, verb: 0.35, delay: 0.25 });
    },
  },
];
