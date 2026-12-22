// Clock and sound. The sound card is the clock while there is one: the picture follows the music.
import { DURATION } from './time.js';
import { clamp } from './math.js';
import { PARTS } from './score.js';

const RATE = 44100;
// three workers play their parts, the first one mixes them down
export function makeScore(cue, tick) {
  const n = PARTS.length, W = PARTS.map(() => new Worker(new URL('./audio-worker.js', import.meta.url), { type: 'module' })), pr = new Array(n).fill(0), parts = [];
  return new Promise((ok, no) => W.forEach((w, k) => {
    w.onerror = (e) => no(new Error(e.message || 'audio worker')); w.postMessage({ rate: RATE, cue, range: PARTS[k] });
    w.onmessage = ({ data: d }) => {
      if (d.p !== undefined) { pr[k] = d.p; tick(pr.reduce((a, b) => a + b) / n * 0.96); return; }
      if (d.part) { parts.push(d.part); if (parts.length === n) W[0].postMessage({ rate: RATE, parts }, parts.flatMap((q) => [q.l.buffer, q.r.buffer])); return; }
      const b = new AudioBuffer({ length: d.l.length, numberOfChannels: 2, sampleRate: RATE }); b.copyToChannel(d.l, 0); b.copyToChannel(d.r, 1); W.forEach((q) => q.terminate()); tick(1); ok(b);
    };
  }));
}

export class Clock {
  constructor() { this.playing = false; this.at = 0; this.t0 = 0; this.buffer = null; this.muted = false; this.jump = 0; }
  // needs a gesture of the viewer
  open(buffer) { if (this.ctx || !buffer) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.buffer = buffer; this.ctx = new A({ latencyHint: 'playback' }); this.gain = this.ctx.createGain(); this.gain.gain.value = this.muted ? 0 : 1; this.gain.connect(this.ctx.destination); }
  get sound() { return this.ctx && this.ctx.state === 'running'; }
  src() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  now() { if (!this.playing) return this.at; const lag = this.ctx ? Math.min(0.3, this.ctx.outputLatency || 0) : 0; return clamp(this.at + Math.max(0, this.src() - this.t0 - lag), 0, DURATION); }
  async play() {
    if (this.playing) return; if (this.ctx && this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 800))]);
    if (this.playing) return; if (this.ctx) { const s = this.node = this.ctx.createBufferSource(); s.buffer = this.buffer; s.connect(this.gain); s.start(this.ctx.currentTime + 0.02, this.at); this.t0 = this.ctx.currentTime + 0.02; } else this.t0 = this.src(); this.playing = true;
  }
  pause() { if (!this.playing) return; this.at = this.now(); this.playing = false; if (this.node) { this.node.stop(); this.node.disconnect(); this.node = null; } }
  async seek(t) { const was = this.playing; this.pause(); this.at = clamp(t, 0, DURATION); this.jump++; if (was) await this.play(); }
  mute(on) { this.muted = on; if (this.gain) this.gain.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.02); }
}
