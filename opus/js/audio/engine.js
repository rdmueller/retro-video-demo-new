// Audio engine: renders each section of the score offline, then schedules
// the buffers against the film clock. Seeking simply reschedules.
import { SECTIONS } from './score.js';
import { Mixer } from './instruments.js';

const SR = 44100;
const REQUIRED = 3; // sections needed before playback may start

export class AudioEngine {
  constructor() {
    this.ready = false;
    this.muted = false;
    this.buffers = new Map();
    this.sources = [];
    this.playing = false;
  }

  async init(onProgress) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !window.OfflineAudioContext) throw new Error('Web Audio not supported');
    this.ctx = new AC({ latencyHint: 'playback', sampleRate: SR });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -2; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15; limiter.knee.value = 2;
    this.master.connect(limiter); limiter.connect(this.ctx.destination);
    this.ready = true;
    let done = 0;
    const renderOne = async (sec) => {
      const len = Math.ceil((sec.end - sec.start + sec.tail) * SR);
      const oac = new OfflineAudioContext(2, len, SR);
      const m = new Mixer(oac, sec.mix);
      sec.write(m, sec.start);
      const buf = await oac.startRendering();
      this.buffers.set(sec.id, buf);
      done++;
      onProgress?.(Math.min(1, done / REQUIRED));
      if (this.playing) this.scheduleSection(sec, this.ctx.currentTime, this.offsetNow());
    };
    // the first sections gate the start; the rest render in the background
    for (let i = 0; i < REQUIRED; i++) await renderOne(SECTIONS[i]);
    this.background = (async () => {
      for (let i = REQUIRED; i < SECTIONS.length; i++) {
        try { await renderOne(SECTIONS[i]); } catch (e) { console.warn('section failed', SECTIONS[i].id, e); }
      }
    })();
  }

  async resume() { if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume(); }

  offsetNow() { return this.playOffset + (this.ctx.currentTime - this.playStart); }

  play(offset) {
    if (!this.ctx) return;
    this.stop();
    this.playing = true;
    this.playOffset = offset;
    this.playStart = this.ctx.currentTime;
    for (const sec of SECTIONS) this.scheduleSection(sec, this.playStart, offset);
  }

  scheduleSection(sec, now, offset) {
    const buf = this.buffers.get(sec.id);
    if (!buf) return;
    const secEnd = sec.end + sec.tail;
    if (offset >= secEnd) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.master);
    if (offset <= sec.start) src.start(now + (sec.start - offset));
    else src.start(now, offset - sec.start);
    this.sources.push(src);
    src.onended = () => { this.sources = this.sources.filter((s) => s !== src); };
  }

  stop() {
    this.playing = false;
    for (const s of this.sources) { try { s.stop(); } catch (e) { /* already stopped */ } }
    this.sources = [];
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }

  // Debug helper: mix all rendered sections into one buffer (for analysis).
  async mixdown() {
    await this.background;
    const total = Math.ceil((SECTIONS[SECTIONS.length - 1].end + 4) * SR);
    const out = [new Float32Array(total), new Float32Array(total)];
    for (const sec of SECTIONS) {
      const b = this.buffers.get(sec.id); if (!b) continue;
      const o = Math.floor(sec.start * SR);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length && o + i < total; i++) out[c][o + i] += d[i]; }
    }
    return out;
  }
}
