// Audio engine: renders the score section by section in OfflineAudioContexts
// and schedules the buffers against the film clock. The film may start as
// soon as the first sections exist; the rest renders ahead of the playhead.
import { SECTIONS } from './score.js';
import { Mix } from './synth.js';

const SR = 44100, REQUIRED = 2;

export class AudioEngine {
  constructor() { this.ready = false; this.muted = false; this.buffers = new Map(); this.sources = []; this.playing = false; }

  async init(onProgress) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !window.OfflineAudioContext) throw new Error('Web Audio is not supported');
    try { this.ctx = new AC({ latencyHint: 'playback', sampleRate: SR }); } catch (e) { this.ctx = new AC(); }   // some devices insist on their own rate
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9;
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -2; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15; lim.knee.value = 2;
    this.master.connect(lim); lim.connect(this.ctx.destination);
    this.ready = true;
    let done = 0;
    const render = async (sec) => {
      const oac = new OfflineAudioContext(2, Math.ceil((sec.end - sec.start + sec.tail) * SR), SR);
      sec.write(new Mix(oac, sec.mix), sec.start);
      this.buffers.set(sec.id, await oac.startRendering());
      onProgress?.(Math.min(1, ++done / REQUIRED));
      if (this.playing) this.schedule(sec, this.ctx.currentTime, this.offsetNow());
    };
    for (let i = 0; i < REQUIRED; i++) await render(SECTIONS[i]);
    this.background = (async () => {
      for (let i = REQUIRED; i < SECTIONS.length; i++) { try { await render(SECTIONS[i]); } catch (e) { console.warn('audio section failed', SECTIONS[i].id, e); } }
    })();
  }

  async resume() { if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume(); }
  offsetNow() { return this.playOffset + (this.ctx.currentTime - this.playStart); }

  play(offset) {
    if (!this.ctx) return;
    this.stop();
    this.playing = true; this.playOffset = offset; this.playStart = this.ctx.currentTime;
    for (const sec of SECTIONS) this.schedule(sec, this.playStart, offset);
  }
  schedule(sec, now, offset) {
    const buf = this.buffers.get(sec.id);
    if (!buf || offset >= sec.end + sec.tail) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.connect(this.master);
    if (offset <= sec.start) src.start(now + (sec.start - offset)); else src.start(now, offset - sec.start);
    this.sources.push(src);
    src.onended = () => { this.sources = this.sources.filter((s) => s !== src); };
  }
  stop() { this.playing = false; for (const s of this.sources) { try { s.stop(); } catch (e) { /* already stopped */ } } this.sources = []; }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03); }

  // for analysis: all sections mixed into one stereo buffer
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
