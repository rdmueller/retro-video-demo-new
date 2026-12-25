// The narration, a plucked string for every cue (it is the thread that is being plucked) and a quiet chord per chapter.
import { rand, clamp } from './engine.js';

const NOTES = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392];           // D minor pentatonic
const CHORD = { open: [73.42, 110, 174.61], names: [65.41, 98, 155.56], spec: [87.31, 130.81, 220], noise: [73.42, 103.83, 174.61], end: [87.31, 130.81, 261.63] };
const TARGET = -18;                                                              // LUFS

export class Sound {
  constructor() { this.ready = false; this.muted = false; this.quietStage = false; this.buf = { de: {}, en: {} }; this.env = {}; this.live = []; this.cue = 0; this.lastT = null; }
  init() {
    if (this.ctx) return; const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C(); this.master = this.ctx.createGain(); const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -11; lim.knee.value = 8; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12; this.out = this.ctx.createGain(); this.out.gain.value = 0.8; this.master.connect(lim); lim.connect(this.out); this.out.connect(this.ctx.destination); this.voice = this.ctx.createGain(); this.voice.connect(this.master);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.16; const d = this.ctx.createDelay(1), f = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(); d.delayTime.value = 0.31; f.gain.value = 0.32; lp.frequency.value = 1800; this.music.connect(this.master); this.music.connect(d); d.connect(lp); lp.connect(f); f.connect(d); f.connect(this.master);
    this.strings = NOTES.map((hz, i) => this.string(hz, i));
    this.pad = this.ctx.createGain(); this.pad.gain.value = 0; const pl = this.ctx.createBiquadFilter(); pl.type = 'lowpass'; pl.frequency.value = 420; this.pad.connect(pl); pl.connect(this.master);
    this.osc = [0, 1, 2, 3, 4, 5].map((i) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = i < 2 ? 'triangle' : 'sawtooth'; o.detune.value = (i % 2 ? 5 : -5); g.gain.value = 0.33 / (1 + (i >> 1)); o.connect(g); g.connect(this.pad); o.start(); return o; });
  }
  string(hz, seed) {                       // Karplus and Strong, 1983: noise in a delay line that forgets its treble
    const sr = this.ctx.sampleRate, n = Math.floor(sr * 2.6), b = this.ctx.createBuffer(1, n, sr), x = b.getChannelData(0), r = rand(77 + seed), N = Math.round(sr / hz), q = new Float32Array(N); let lp = 0;
    for (let i = 0; i < N; i++) { lp += ((r() * 2 - 1) - lp) * 0.45; q[i] = lp; }
    for (let i = 0, j = 0; i < n; i++) { const k = (j + 1) % N, v = q[j]; q[j] = (v + q[k]) * 0.4985; x[i] = v * Math.min(1, i / 40) * Math.min(1, (n - i) / 4000); j = k; }
    return b;
  }
  time() { return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : performance.now() / 1000; }
  async resume() { try { this.init(); if (this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 800))]); } catch (e) { console.warn('no sound', e); } }
  async load(tl, lang) {
    const got = this.buf[lang], C = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new C(1, 1, 44100); const todo = tl.scenes.filter((s) => s.segs.length && !got[s.id]); let i = 0;
    await Promise.all([0, 1, 2, 3].map(async () => { while (i < todo.length) { const s = todo[i++]; got[s.id] = await off.decodeAudioData(await bytes(`audio/${lang}/${s.id}.mp3`)); this.env[lang + s.id] = envelope(got[s.id], s.segs); } }));
    this.ready = true;
  }
  level(id, t, lang) { const e = this.env[lang + id]; if (!e) return 0; const i = Math.floor(t * 60); return i >= 0 && i < e.length ? e[i] : 0; }
  play(tl, from, to = Infinity) {
    this.stop(); if (!this.ctx || this.ctx.state !== 'running') return; const now = this.ctx.currentTime;
    for (const s of tl.scenes) { const b = this.buf[tl.lang][s.id]; if (!b || s.say >= to) continue; const g = 10 ** ((TARGET - s.lufs) / 20);
      for (const [a, z, at] of s.segs) { const t0 = s.say + at, len = z - a; if (t0 + len <= from) continue; const n = this.ctx.createBufferSource(), v = this.ctx.createGain(); n.buffer = b; n.connect(v); v.connect(this.voice); const skip = Math.max(0, from - t0), at0 = now + Math.max(0, t0 - from), l = len - skip; v.gain.setValueAtTime(0, at0); v.gain.linearRampToValueAtTime(g, at0 + 0.006); v.gain.setValueAtTime(g, at0 + Math.max(0.007, l - 0.008)); v.gain.linearRampToValueAtTime(0, at0 + l); n.start(at0, a + skip, l); this.live.push(n); } }
    this.lastT = from;
  }
  stop() { for (const n of this.live) { try { n.stop(); } catch (e) { /* not started yet */ } } this.live = []; if (this.pad) this.pad.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); }
  pluck(i = this.cue++, loud = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return; if (loud === 1 && this.quietStage) return; const n = this.ctx.createBufferSource(), g = this.ctx.createGain(); n.buffer = this.strings[[0, 3, 2, 4, 1, 5, 3, 6, 2, 5, 0, 7][i % 12]]; g.gain.value = 0.9 * loud; n.connect(g); g.connect(this.music); n.start();
  }
  follow(tl, t, playing) {                 // in the film: a string for every cue the clock has just passed
    if (!playing || !this.ctx) { this.lastT = t; return; } const s = tl.scenes.findLast((x) => x.start <= t), a = this.lastT ?? t; if (t > a && t - a < 0.5) { let n = 0; for (const x of tl.scenes) for (const c of Object.keys(x.cues)) { if (c !== '0') { const q = x.start + x.cues[c]; if (q > a && q <= t) this.pluck(n, 0.75); n++; } } } this.lastT = t;
    const c = CHORD[s?.ch] || CHORD.open, now = this.ctx.currentTime; this.osc.forEach((o, i) => o.frequency.setTargetAtTime(c[i >> 1], now, 0.9)); const fade = clamp((tl.duration - 1 - t) / 5) * clamp(t / 2); this.pad.gain.setTargetAtTime(this.muted ? 0 : 0.034 * fade, now, 0.6);
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 1; }
}
async function bytes(file) {                // from the server, or from the one-file version that carries its narration along
  const inside = window.__files?.[file]; if (inside) return Uint8Array.from(atob(inside), (c) => c.charCodeAt(0)).buffer;
  const res = await fetch(file); if (!res.ok) throw new Error(`${file}: ${res.status}`); return res.arrayBuffer();
}
function envelope(b, segs) {               // how loud the voice is, 60 times a second, on the film's clock
  const x = b.getChannelData(0), sr = b.sampleRate, last = segs[segs.length - 1], out = new Float32Array(Math.ceil((last[2] + last[1] - last[0]) * 60) + 1), hop = Math.floor(sr / 60);
  for (const [a, z, at] of segs) for (let t = a; t < z; t += 1 / 60) { let e = 0; const i0 = Math.floor(t * sr); for (let i = i0; i < Math.min(x.length, i0 + hop); i += 3) e += x[i] * x[i]; const k = Math.floor((at + t - a) * 60); if (k < out.length) out[k] = Math.sqrt(e / (hop / 3)); }
  let m = 0; for (const v of out) m = Math.max(m, v); for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i] / (m * 0.6 || 1)); return out;
}
