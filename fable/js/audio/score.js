// The score. For the first minute the games are the instrument: every bounce,
// brick and alien step lands on the 120 BPM grid and builds the groove. Then
// a theme in A minor grows with the hardware, turns to C major when the hero
// steps into the third dimension, and ends where it began: with a beep.
import { hz, tone, noise, kick, snare, hat, crash, timp, taiko, strings, brass, pad, choir, fm, bell, piano, pluck, flute, whoosh, riser, powerUp } from './synth.js';
import { arcadePlan } from '../acts/arcade.js';
import { scrollerPlan } from '../acts/scroller.js';
import { dungeonPlan } from '../acts/dungeon.js';
import { worldPlan } from '../acts/world/world.js';

const B = 0.5, BAR = 2;
const CH = {
  Am: { b: 45, n: [57, 60, 64] }, F: { b: 41, n: [57, 60, 65] }, C: { b: 48, n: [55, 60, 64] }, G: { b: 43, n: [55, 59, 62] },
  Dm: { b: 38, n: [57, 62, 65] }, E: { b: 40, n: [56, 59, 64] },
};
// themes: [midi, beats]
const A = [[69, 1], [72, 1], [76, 1.5], [74, 0.5], [72, 1], [69, 1], [72, 2], [67, 1], [72, 1], [76, 1.5], [74, 0.5], [74, 1], [71, 1], [67, 2],
  [69, 1], [72, 1], [76, 1.5], [79, 0.5], [81, 1], [79, 1], [77, 1.5], [76, 0.5], [76, 1], [74, 1], [72, 1.5], [71, 0.5], [74, 3], [0, 1]];
const Bt = [[81, 1.5], [79, 0.5], [77, 1], [72, 1], [79, 1.5], [77, 0.5], [74, 1], [71, 1], [72, 1], [76, 1], [81, 2], [79, 1], [76, 1], [72, 1], [76, 1],
  [81, 1.5], [79, 0.5], [77, 1], [81, 1], [83, 1.5], [81, 0.5], [79, 1], [74, 1], [84, 2], [79, 1], [76, 1], [79, 1], [76, 1], [72, 2]];
const M = [[67, 1], [72, 1], [76, 1.5], [74, 0.5], [74, 1], [71, 1], [79, 1.5], [77, 0.5], [76, 1], [72, 1], [81, 1.5], [79, 0.5], [81, 1], [77, 1], [72, 2],
  [79, 1], [84, 1], [88, 1.5], [86, 0.5], [86, 1], [83, 1], [79, 1.5], [81, 0.5], [84, 1.5], [81, 0.5], [77, 1], [81, 1], [79, 1], [76, 1], [72, 2]];
function bars(theme, from, to) { const out = []; let beat = 0; for (const n of theme) { const b = Math.floor(beat / 4 + 1e-6); if (b >= from && b < to) out.push(n); beat += n[1]; } return out; }
function play(theme, t0, fn, stretch = 1) { let t = t0; for (const [n, b] of theme) { if (n) fn(t, b * B * stretch, n); t += b * B * stretch; } }

// chiptune building blocks
const chipBass = (m, t0, c, g = 0.2) => { for (let k = 0; k < 8; k++) tone(m, t0 + k * B / 2, B / 2 * 0.8, hz(CH[c].b + (k % 2 ? 12 : 0)), { type: 'triangle', g, a: 0.002, s: 1, r: 0.01 }); };
const chipDrums = (m, t0, g = 1) => { for (let k = 0; k < 8; k++) { const t = t0 + k * B / 2; if (k % 4 === 0) { noise(m, t, 0.05, { g: 0.13 * g, rate: 0.35 }); tone(m, t, 0.05, 120, { type: 'triangle', g: 0.2 * g, glide: 50, glideT: 0.05, r: 0.01 }); } else if (k % 4 === 2) noise(m, t, 0.1, { g: 0.11 * g, rate: 0.8 }); noise(m, t, 0.02, { g: 0.03 * g, f: 8000, type: 'highpass' }); } };

export const SECTIONS = [
  // ------------------------------------------------ 1972-1978: the games play the music
  {
    id: 'arcade', start: 0, end: 42, tail: 2, mix: { room: 0.9, wet: 0.12, echo: 0.25, fb: 0.25 },
    write(m, T) {
      const at = (x) => x - T;
      tone(m, at(0.6), 0.02, 95, { g: 0.4, s: 1, r: 0.5, glide: 32, glideT: 0.35 });
      tone(m, at(0.6), 6, 60, { type: 'sawtooth', g: 0.012, a: 1, r: 1.5, lp: 170 });
      noise(m, at(0.6), 0.5, { g: 0.05, f: 3500, type: 'highpass' });
      const stepCh = [45, 41, 48, 43, 45, 41, 40];
      for (const e of arcadePlan().events) {
        if (e.t >= 42) continue;
        const t = at(e.t);
        if (e.type === 'pongPaddle') tone(m, t, 0.045, 440, { duty: 0.5, g: 0.1, r: 0.01, verb: 0.2 });
        else if (e.type === 'pongWall') tone(m, t, 0.035, 220, { duty: 0.5, g: 0.09, r: 0.01, verb: 0.2 });
        else if (e.type === 'pongScore') tone(m, t, 0.3, 165, { duty: 0.5, g: 0.08, r: 0.02, verb: 0.2 });
        else if (e.type === 'padBass') tone(m, t, 0.16, hz([45, 41, 48, 43][Math.floor((e.t - 18) / 2) % 4]), { duty: 0.5, g: 0.2, lp: 800, r: 0.04 });
        else if (e.type === 'brick') tone(m, t, 0.11, hz([81, 79, 76, 74, 72, 69][e.row]), { duty: 0.25, g: 0.075, r: 0.08, echo: 0.35, verb: 0.2 });
        else if (e.type === 'dock') { tone(m, t, 0.12, 180, { duty: 0.5, g: 0.14, glide: 520, r: 0.05 }); noise(m, t, 0.05, { g: 0.08, f: 1200 }); }
        else if (e.type === 'step') { const n = stepCh[Math.min(6, Math.floor((e.t - 28) / 2))]; tone(m, t, 0.085, hz(n + (e.t >= 36 && e.i % 2 ? 12 : 0)), { duty: 0.5, g: 0.16, lp: 850, r: 0.03 }); }
        else if (e.type === 'shot') { tone(m, t, 0.09, 1500, { duty: 0.5, g: 0.03, glide: 260, r: 0.02 }); noise(m, t, 0.03, { g: 0.03, f: 6000, type: 'highpass' }); }
        else if (e.type === 'kill') { noise(m, t, 0.16, { g: 0.17, f: 1800, q: 0.6, verb: 0.15 }); tone(m, t, 0.06, 200, { type: 'triangle', g: 0.1, glide: 110, r: 0.03 }); }
        else if (e.type === 'drop') tone(m, t, 0.2, 110, { g: 0.22, glide: 55, r: 0.05 });
        else if (e.type === 'ufoHit') { noise(m, t, 0.9, { g: 0.26, f: 3000, fTo: 150, type: 'lowpass', verb: 0.3 }); [88, 84, 81, 76, 72, 69].forEach((n, i) => tone(m, t + i * 0.06, 0.06, hz(n), { duty: 0.25, g: 0.05, r: 0.03 })); crash(m, t, { g: 0.1, len: 1.2 }); }
      }
      for (let t = 22; t < 26; t += B) kick(m, at(t), { g: 0.26 });                // the wall game picks up speed
      for (let i = 0; i < 10; i++) tone(m, at(26 + i * 0.1), 0.08, hz(57 + [0, 3, 7, 3, 0, 5, 8, 5, 0, 7][i] + Math.floor(i / 5) * 12), { duty: 0.25, g: 0.05, r: 0.03, pan: i % 2 ? 0.4 : -0.4 });   // the wall comes alive
      tone(m, at(26.9), 0.58, 1400, { duty: 0.5, g: 0.04, glide: 300, r: 0.02 });
      for (let t = 36; t < 41; t += B) kick(m, at(t), { g: 0.35 });
      for (let i = 0; i < 12; i++) tone(m, at(38 + i * 0.25), 0.2, hz(i % 2 ? 81 : 76), { duty: 0.5, g: 0.03, vib: 30, vibR: 9, r: 0.03, pan: -0.6 + i * 0.1 });   // the mothership
      riser(m, at(41), 1.0, { g: 0.1, f0: 600, f1: 8000 });
    },
  },
  // ------------------------------------------------ 1980: three voices
  {
    id: 'maze', start: 42, end: 58, tail: 2, mix: { room: 0.8, wet: 0.1, echo: 0.25, fb: 0.2 },
    write(m, T) {
      const at = (x) => x - T;
      ['Am', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C'].forEach((c, i) => {
        const t0 = at(42 + i * BAR);
        for (let k = 0; k < 8; k++) tone(m, t0 + k * B / 2, B / 2 * 0.7, hz(CH[c].b + [0, 0, 7, 0, 12, 0, 7, 0][k]), { duty: 0.5, g: 0.15, lp: 1000, r: 0.02 });
        if (i > 0) { noise(m, t0 + B, 0.04, { g: 0.05, f: 6000, type: 'highpass' }); noise(m, t0 + 3 * B, 0.04, { g: 0.05, f: 6000, type: 'highpass' }); }
      });
      play(bars(A, 0, 7), at(44), (t, d, n) => tone(m, t, d * 0.9, hz(n), { duty: 0.25, g: 0.085, a: 0.003, s: 0.75, r: 0.03, verb: 0.1 }));
      for (const e of arcadePlan().events) if (e.type === 'pellet') tone(m, at(e.t), 0.03, hz(e.i % 2 ? 88 : 83), { duty: 0.5, g: 0.028, r: 0.01 });
      riser(m, at(42), 1.6, { g: 0.06, f0: 300, f1: 4000 });
      whoosh(m, at(57.4), 1.6, { g: 0.2, f0: 300, f1: 2500, f2: 500, from: 0.2, to: 0.9 });
    },
  },
  // ------------------------------------------------ 1985: the full chip
  {
    id: 'nes', start: 58, end: 74.3, tail: 1.5, mix: { room: 0.6, wet: 0.06 },
    write(m, T) {
      const at = (x) => x - T;
      tone(m, at(58.1), 1.3, 1100, { duty: 0.5, g: 0.05, glide: 320, r: 0.05 });               // the dot falls into a new world
      chipBass(m, at(58), 'G', 0.14);
      ['Am', 'F', 'C', 'G', 'Am', 'F', 'C'].forEach((c, i) => {
        const t0 = at(60 + i * BAR);
        chipBass(m, t0, c); chipDrums(m, t0);
        for (let k = 0; k < 16; k++) tone(m, t0 + k * B / 4, B / 4 * 0.8, hz(CH[c].n[[0, 1, 2, 1][k % 4]] + 12), { duty: 0.125, g: 0.03, r: 0.01, pan: -0.25 });
      });
      play(bars(A, 0, 7), at(60), (t, d, n) => tone(m, t, d * 0.92, hz(n), { duty: 0.25, g: 0.08, a: 0.003, d: 0.1, s: 0.7, r: 0.02, pan: 0.15 }));
      this.sfx(m, T, 58, 74);
    },
    sfx(m, T, from, to) {
      for (const e of scrollerPlan().events) {
        if (e.t < from || e.t >= to) continue;
        const t = e.t - T, hi = e.t >= 74;
        if (e.type === 'sprout') [72, 76, 79, 84, 88].forEach((n, i) => tone(m, t + i * 0.07, 0.07, hz(n), { duty: 0.25, g: 0.06, r: 0.04 }));
        else if (e.type === 'jump') { if (hi) fm(m, t, 0.12, e.big ? 67 : 72, { ratio: 2, index: 1.2, g: 0.045, verb: 0.3 }); tone(m, t, 0.13, e.big ? 250 : 320, { duty: hi ? 0 : 0.5, type: 'triangle', g: hi ? 0.035 : 0.05, glide: e.big ? 880 : 980, r: 0.02 }); }
        else if (e.type === 'coin') { tone(m, t, 0.05, hz(88), { duty: hi ? 0 : 0.5, g: hi ? 0.05 : 0.04, r: 0.01, verb: hi ? 0.3 : 0 }); tone(m, t + 0.05, 0.18, hz(93), { duty: hi ? 0 : 0.5, g: hi ? 0.05 : 0.04, r: 0.08, verb: hi ? 0.3 : 0 }); }
        else if (e.type === 'bump') tone(m, t, 0.07, 140, { type: 'triangle', g: 0.2, glide: 80, r: 0.02 });
        else if (e.type === 'stomp') { noise(m, t, 0.09, { g: 0.1, rate: 0.5 }); tone(m, t, 0.11, 480, { duty: 0.5, g: 0.04, glide: 120, r: 0.02 }); }
        else if (e.type === 'gem') [84, 88, 91, 96].forEach((n, i) => tone(m, t + i * 0.045, 0.05, hz(n), { duty: hi ? 0 : 0.25, g: 0.04, r: 0.05, verb: hi ? 0.35 : 0 }));
        else if (e.type === 'door') { tone(m, t, 0.3, 70, { g: 0.3, glide: 40, r: 0.3, verb: 0.4 }); noise(m, t, 0.5, { g: 0.08, f: 300, type: 'lowpass', verb: 0.4 }); }
      }
    },
  },
  // ------------------------------------------------ 1991: sixteen bits
  {
    id: 'snes', start: 74, end: 90, tail: 2.5, mix: { room: 1.8, wet: 0.22, echo: 0.375, fb: 0.25 },
    write(m, T) {
      const at = (x) => x - T;
      powerUp(m, at(74)); crash(m, at(74), { g: 0.12 });
      ['F', 'G', 'Am', 'Am', 'F', 'G', 'C', 'C'].forEach((c, i) => {
        const t0 = at(74 + i * BAR);
        for (const n of CH[c].n) strings(m, t0, BAR - 0.1, n, { g: 0.028, a: 0.2, r: 0.4, pan: (n % 3 - 1) * 0.3 });
        [0, 0, 12, 0, 0, 12, 0, 10].forEach((iv, k) => fm(m, t0 + k * B / 2, 0.2, CH[c].b + iv, { index: 3.5, indexEnd: 0.4, indexT: 0.06, g: k % 3 === 2 ? 0.075 : 0.11, d: 0.15, s: 0.3, r: 0.05, verb: 0.05 }));
        for (const k of [0, 3, 5]) kick(m, t0 + k * B / 2, { g: 0.36, verb: 0.08 });
        for (const k of [2, 6]) snare(m, t0 + k * B / 2, { g: 0.24, verb: 0.3 });
        for (let k = 0; k < 16; k++) hat(m, t0 + k * B / 4, { g: k % 2 ? 0.018 : 0.032 });
        for (let k = 0; k < 8; k++) pluck(m, t0 + k * B / 2, CH[c].n[k % 3] + 12 + (k >= 4 ? 12 : 0), { g: 0.03, len: 0.5, echo: 0.25, pan: 0.35 });
      });
      play(Bt, at(74), (t, d, n) => fm(m, t, d * 0.95, n, { index: 2.4, indexEnd: 1.3, indexT: 0.3, g: 0.085, a: 0.02, s: 0.75, r: 0.12, vib: 9, verb: 0.3, echo: 0.12, cut: 3500 }));
      SECTIONS[2].sfx(m, T, 74, 90);
      noise(m, at(89.3), 0.7, { g: 0.1, swell: true, f: 400, fTo: 3000, q: 1, verb: 0.4 });
    },
  },
  // ------------------------------------------------ 1993: down in the dungeon
  {
    id: 'dungeon', start: 90, end: 106, tail: 3, mix: { room: 2.8, wet: 0.32, echo: 0.375, fb: 0.3 },
    write(m, T) {
      const at = (x) => x - T;
      ['Am', 'Am', 'F', 'E', 'Am', 'Am', 'Dm', 'E'].forEach((c, i) => {
        const t0 = at(90 + i * BAR);
        for (const n of CH[c].n) fm(m, t0, BAR - 0.05, n, { ratio: 2, index: 0.9, indexEnd: 0.7, g: 0.026, a: 0.15, s: 0.9, r: 0.3, verb: 0.4 });
        for (let k = 0; k < 8; k++) fm(m, t0 + k * B / 2, 0.17, CH[c].b, { index: 2.5, indexEnd: 0.3, indexT: 0.05, g: 0.085, s: 0.3, r: 0.04, verb: 0.05 });
        timp(m, t0, hz(CH[c].b), { g: 0.13, len: 1.0 });
        for (let k = 0; k < 8; k++) hat(m, t0 + k * B / 2, { g: 0.016 });
        if (i >= 6) for (let k = 0; k < 8; k++) fm(m, t0 + k * B / 2, 0.2, CH[c].n[k % 3] + 12 + Math.floor(k / 3) * 12, { ratio: 3, index: 1, g: 0.04, verb: 0.4, echo: 0.2 });
      });
      play(bars(A, 0, 2), at(94), (t, d, n) => fm(m, t, d * 0.95, n - 12, { index: 3, indexEnd: 1.6, indexT: 0.25, g: 0.09, a: 0.03, s: 0.8, r: 0.2, verb: 0.4, cut: 2200 }));
      let foot = 0;
      for (const e of dungeonPlan().events) {
        const t = at(e.t);
        if (e.type === 'foot') tone(m, t, 0.05, 72, { g: 0.07, glide: 46, r: 0.04, pan: foot++ % 2 ? 0.25 : -0.25, verb: 0.3 });
        else if (e.type === 'coin') bell(m, t, 93, { g: 0.045, len: 0.5 });
        else if (e.type === 'doorOpen') noise(m, t, 1.1, { g: 0.12, f: 420, fTo: 160, type: 'lowpass', verb: 0.5, d: 1.1 });
        else if (e.type === 'growl') fm(m, t, 0.9, 33, { ratio: 0.5, index: 7, indexEnd: 3, indexT: 0.5, g: 0.16, a: 0.1, r: 0.3, verb: 0.5 });
        else if (e.type === 'blast') { tone(m, t, 0.16, 1900, { duty: 0.5, g: 0.06, glide: 180, r: 0.03, verb: 0.3 }); noise(m, t, 0.08, { g: 0.08, f: 2500, verb: 0.3 }); }
        else if (e.type === 'enemyHit') noise(m, t, 0.12, { g: 0.12, f: 900, verb: 0.3 });
        else if (e.type === 'enemyDie') { noise(m, t, 0.9, { g: 0.24, f: 2500, fTo: 120, type: 'lowpass', verb: 0.5 }); [81, 76, 72, 69, 64].forEach((n, i) => fm(m, t + i * 0.07, 0.1, n, { ratio: 2, index: 2, g: 0.05, verb: 0.4 })); }
        else if (e.type === 'gate') { noise(m, t, 1.6, { g: 0.16, f: 300, fTo: 120, type: 'lowpass', verb: 0.5, d: 1.6 }); tone(m, t, 1.5, 62, { g: 0.1, a: 0.3, r: 0.4, verb: 0.3 }); }
      }
      // daylight
      noise(m, at(104.6), 1.4, { g: 0.2, swell: true, f: 800, fTo: 9000, q: 0.8, verb: 0.5, r: 0.3 });
      for (const n of [60, 64, 67, 72]) strings(m, at(104.6), 1.5, n + 12, { g: 0.03, a: 1.2, r: 0.6 });
    },
  },
  // ------------------------------------------------ 1996: the third dimension, in C major
  {
    id: 'w96', start: 106, end: 120, tail: 2.5, mix: { room: 1.9, wet: 0.22, echo: 0.375, fb: 0.32, gain: 0.8 },
    write(m, T) {
      const at = (x) => x - T;
      crash(m, at(106), { g: 0.14 });
      const K = [0, 6, 9], S = [4, 12], GH = [7, 10, 15];
      ['C', 'G', 'Am', 'F', 'C', 'G', 'F'].forEach((c, i) => {
        const t0 = at(106 + i * BAR);
        for (let k = 0; k < 16; k++) { const t = t0 + k * B / 4; if (K.includes(k)) kick(m, t, { g: 0.34, f: 120, len: 0.24 }); if (S.includes(k)) snare(m, t, { g: 0.27, f: 2200, verb: 0.15 }); if (GH.includes(k)) snare(m, t, { g: 0.06, f: 2500, len: 0.05, verb: 0.1 }); if (k % 2 === 0) hat(m, t, { g: 0.035, open: k === 14 }); }
        tone(m, t0, BAR * 0.97, hz(CH[c].b - 12), { g: 0.075, a: 0.02, s: 1, r: 0.05 });
        tone(m, t0, BAR * 0.97, hz(CH[c].b), { type: 'sawtooth', g: 0.05, a: 0.02, s: 1, r: 0.05, lp: 420 });
        for (const n of CH[c].n) pad(m, t0, BAR, n, { g: 0.018, a: 0.4, cut: 1700 });
      });
      play(bars(M, 0, 7), at(106), (t, d, n) => fm(m, t, d, n, { index: 1.6, indexEnd: 0.15, indexT: 0.25, g: 0.1, d: 0.5, s: 0.35, r: 0.4, verb: 0.35, echo: 0.25, pan: 0.1 }));
      for (const e of worldPlan().events) if (e.type === 'coin' && e.t < 120) bell(m, at(e.t), 91, { g: 0.03, len: 0.6 });
    },
  },
  // ------------------------------------------------ 2001: bigger worlds
  {
    id: 'w01', start: 120, end: 132, tail: 3, mix: { room: 2.6, wet: 0.28, echo: 0.375, fb: 0.25, gain: 1.0 },
    write(m, T) {
      const at = (x) => x - T;
      powerUp(m, at(120)); crash(m, at(120), { g: 0.13 });
      ['C', 'C', 'G', 'Am', 'F', 'G'].forEach((c, i) => {
        const t0 = at(120 + i * BAR);
        for (let k = 0; k < 8; k++) strings(m, t0 + k * B / 2, 0.2, CH[c].n[[0, 2, 1, 2][k % 4]], { g: 0.03, a: 0.015, r: 0.15, verb: 0.3, pan: k % 2 ? 0.3 : -0.3 });
        for (const n of CH[c].n) choir(m, t0, BAR, n, { g: 0.02, a: 0.5, r: 0.7 });
        fm(m, t0, 0.5, CH[c].b, { index: 2, indexEnd: 0.5, g: 0.1, r: 0.2 }); fm(m, t0 + 1.5 * B, 0.3, CH[c].b, { index: 2, indexEnd: 0.5, g: 0.075, r: 0.1 }); fm(m, t0 + 2.5 * B, 0.4, CH[c].b, { index: 2, indexEnd: 0.5, g: 0.09, r: 0.1 });
        kick(m, t0, { g: 0.3 }); kick(m, t0 + 2.5 * B, { g: 0.24 }); snare(m, t0 + B, { g: 0.2, verb: 0.3 }); snare(m, t0 + 3 * B, { g: 0.2, verb: 0.3 });
        for (let k = 0; k < 16; k++) hat(m, t0 + k * B / 4, { g: 0.012 + (k % 4 === 2 ? 0.014 : 0), pan: -0.3 });
      });
      play(bars(M, 7, 8), at(120), (t, d, n) => strings(m, t, d * 0.97, n, { g: 0.06, a: 0.06, r: 0.4 }));
      play(bars(M, 0, 4), at(122), (t, d, n) => { strings(m, t, d * 0.97, n, { g: 0.055, a: 0.07, r: 0.4, pan: 0.15 }); brass(m, t, d * 0.95, n - 12, { g: 0.05, cut: 1000, vib: 5, pan: -0.15 }); });
      for (let k = 0; k < 16; k++) snare(m, at(130 + k * B / 4), { g: 0.04 + k * 0.012, verb: 0.3 });
      whoosh(m, at(130.9), 1.3, { g: 0.2, f0: 300, f1: 2600, f2: 800, from: 0, to: 0 });
      for (const e of worldPlan().events) if (e.type === 'coin' && e.t >= 120) bell(m, at(e.t), 96, { g: 0.03, len: 0.8 });
    },
  },
  // ------------------------------------------------ 2007: high definition
  {
    id: 'w07', start: 132, end: 146, tail: 3.5, mix: { room: 3.4, wet: 0.34 },
    write(m, T) {
      const at = (x) => x - T;
      powerUp(m, at(132), { g: 1.1 }); crash(m, at(132), { g: 0.14 });
      noise(m, at(132), 14, { g: 0.03, f: 500, type: 'lowpass', a: 1, d: 14, s: 1, r: 1 });        // wind under the wing
      ['Am', 'F', 'C', 'G', 'Am', 'F', 'G'].forEach((c, i) => {
        const t0 = at(132 + i * BAR);
        taiko(m, t0, { g: 0.19 }); taiko(m, t0 + 1.5 * B, { g: 0.11 }); taiko(m, t0 + 2 * B, { g: 0.16 });
        if (i % 2) for (let k = 0; k < 4; k++) taiko(m, t0 + 3 * B + k * B / 4, { g: 0.08 + k * 0.02 });
        for (let k = 0; k < 16; k++) strings(m, t0 + k * B / 4, 0.1, CH[c].n[[0, 2, 1, 2][k % 4]], { g: 0.03, a: 0.01, r: 0.1, verb: 0.3, pan: k % 2 ? 0.3 : -0.3 });
        for (const n of CH[c].n) choir(m, t0, BAR, n, { g: 0.026, a: 0.5, r: 0.8 });
        strings(m, t0, BAR, CH[c].b, { g: 0.04, a: 0.1, cut: 1300 });
      });
      play(bars(A, 0, 4), at(132), (t, d, n) => { brass(m, t, d * 0.95, n - 12, { g: 0.085, cut: 1200, vib: 5 }); brass(m, t, d * 0.95, n - 24, { g: 0.05, cut: 800 }); });
      play(bars(A, 4, 7), at(140), (t, d, n) => { brass(m, t, d * 0.95, n - 12, { g: 0.08, cut: 1400, vib: 5 }); strings(m, t, d * 0.97, n, { g: 0.05, a: 0.06, r: 0.4 }); });
      riser(m, at(144.2), 1.8, { g: 0.12, f0: 300, f1: 8000, note: 43 });
    },
  },
  // ------------------------------------------------ today: the whole orchestra
  {
    id: 'w20a', start: 146, end: 166, tail: 5, mix: { room: 4.0, wet: 0.4, echo: 0.5, fb: 0.3, gain: 0.95 },
    write(m, T) {
      const at = (x) => x - T;
      powerUp(m, at(146), { g: 1.2 }); crash(m, at(146), { g: 0.18, len: 3 });
      noise(m, at(146), 20, { g: 0.035, f: 450, type: 'lowpass', a: 1, d: 20, s: 1, r: 2, pan: -0.1 });
      ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'].forEach((c, i) => {
        const t0 = at(146 + i * BAR);
        for (const n of CH[c].n) { strings(m, t0, BAR, n, { g: 0.034, a: 0.25, r: 0.9, cut: 3000, verb: 0.6 }); choir(m, t0, BAR, n + 12, { g: 0.024, a: 0.4 }); }
        strings(m, t0, BAR, CH[c].b, { g: 0.032, a: 0.2, cut: 1000 });
        timp(m, t0, hz(CH[c].b), { g: 0.17 }); timp(m, t0 + 3 * B, hz(CH[c].b), { g: 0.1 });
        for (let k = 0; k < 8; k++) pluck(m, t0 + k * B / 2, CH[c].n[k % 3] + (Math.floor(k / 3) % 2) * 12 + 12, { g: 0.04, len: 1.3, verb: 0.5, pan: -0.35 });
      });
      crash(m, at(154), { g: 0.16, len: 3 });
      play(M, at(146), (t, d, n) => {
        brass(m, t, d * 0.97, n - 12, { g: 0.075, cut: 1800, vib: 5, pan: -0.2 });
        strings(m, t, d * 0.98, n, { g: 0.055, a: 0.06, r: 0.4, pan: 0.2, cut: 3200 });
        strings(m, t, d * 0.98, n + 12, { g: 0.026, a: 0.06, r: 0.4, cut: 3600 });
      });
      tone(m, at(158.5), 0.05, 70, { g: 0.25, glide: 40, r: 0.2, verb: 0.3 }); noise(m, at(158.5), 0.5, { g: 0.07, f: 2500, type: 'highpass', d: 0.5 });   // touchdown in the grass
      // calm on the cliff
      for (const n of [48, 55, 60, 64, 67]) strings(m, at(162), 4.2, n, { g: 0.03, a: 1.0, r: 2.5, cut: 2400, verb: 0.6 });
      play(bars(M, 0, 1), at(162.5), (t, d, n) => piano(m, t, d * 2, n, { g: 0.09, pan: 0.1 }), 1.5);
    },
  },
  {
    id: 'w20b', start: 166, end: 186, tail: 8, mix: { room: 4.5, wet: 0.45, echo: 0.5, fb: 0.35 },
    write(m, T) {
      const at = (x) => x - T;
      noise(m, at(166), 20, { g: 0.03, f: 420, type: 'lowpass', a: 1, d: 20, s: 1, r: 3 });
      [['Am', 166, 4], ['F', 170, 4], ['C', 174, 4], ['G', 178, 4], ['F', 182, 2], ['G', 184, 2]].forEach(([c, t0, len], i) => {
        const k = [0.75, 0.9, 1.1, 0.8, 0.6, 0.55][i];
        for (const n of CH[c].n) { strings(m, at(t0), len, n, { g: 0.036 * k, a: 1.4, r: 2.2, cut: 2600, verb: 0.6 }); strings(m, at(t0), len, n + 12, { g: 0.02 * k, a: 1.8, r: 2.2, cut: 3400, verb: 0.6 }); }
        strings(m, at(t0), len, CH[c].b, { g: 0.035 * k, a: 1.0, r: 2, cut: 900 });
        if (i >= 1 && i <= 3) for (const n of CH[c].n) choir(m, at(t0), len, n + 12, { g: 0.03 * k, a: 1.5, r: 2.5 });
        for (let q = 0; q < len * 2; q++) pluck(m, at(t0 + q * B), CH[c].n[q % 3] + 12 + (q % 2) * 12, { g: 0.028 * k, len: 2, verb: 0.6, pan: 0.3 });
      });
      play(bars(A, 0, 4), at(166), (t, d, n) => { flute(m, t, d * 0.96, n, { g: 0.085, echo: 0.2 }); strings(m, t, d * 0.98, n - 12, { g: 0.022, a: 0.5, r: 1.2, pan: -0.2 }); }, 2);
      timp(m, at(174), hz(36), { g: 0.2, len: 2.5 });                                          // the sun touches the ridge
      // night falls: crickets
      for (let t = 178.5; t < 186; t += 0.37) { const k = Math.min(1, (t - 178.5) / 3); for (let q = 0; q < 3; q++) noise(m, at(t + q * 0.045), 0.02, { g: 0.012 * k, f: 4700, q: 9, pan: 0.5, verb: 0.3 }); }
    },
  },
  // ------------------------------------------------ coda: the dot, among the stars
  {
    id: 'coda', start: 186, end: 200, tail: 4, mix: { room: 4.5, wet: 0.5, echo: 0.5, fb: 0.4 },
    write(m, T) {
      const at = (x) => x - T;
      for (const n of [36, 48, 55, 60, 64]) strings(m, at(186), 12.5, n, { g: 0.026, a: 2.2, r: 3.2, cut: 1800, verb: 0.7 });
      for (const n of [72, 76, 79]) choir(m, at(187), 10, n, { g: 0.014, a: 3, r: 3 });
      for (let t = 186; t < 198; t += 0.37) for (let q = 0; q < 3; q++) noise(m, at(t + q * 0.045), 0.02, { g: 0.009, f: 4700, q: 9, pan: 0.5, verb: 0.3 });
      play(bars(M, 0, 2), at(186.5), (t, d, n) => bell(m, t, n + 12, { g: 0.05, len: 2.2, echo: 0.35 }), 1);
      // the oldest sound in the film returns, now in C major
      for (const e of worldPlan().events) if (e.type === 'codaBeep') tone(m, at(e.t), 0.05, hz(72), { duty: 0.5, g: 0.085, r: 0.01, verb: 0.4, echo: 0.3 });
      for (const [n, dt] of [[72, 0], [79, 0.12], [84, 0.24], [88, 0.36]]) bell(m, at(195.5 + dt), n, { g: 0.05, len: 3.5, echo: 0.3 });
      tone(m, at(195.5), 3.5, hz(36), { g: 0.08, a: 0.5, r: 1.5 });
    },
  },
];
