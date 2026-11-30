// Sound: the narration (MP3 takes, scheduled against the film clock, with lengthened
// pauses) and a quiet synthesised bed underneath.
const TARGET_LUFS = -18;

export class Sound {
  constructor() { this.ready = false; this.muted = false; this.buffers = { en: new Map(), de: new Map() }; this.sources = []; this.playing = false; this.loading = {}; }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio is not supported');
    this.ctx = new AC({ latencyHint: 'playback' });
    this.master = this.ctx.createGain(); this.master.gain.value = 1;
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.2; lim.knee.value = 3;
    this.master.connect(lim); lim.connect(this.ctx.destination);
    this.voice = this.ctx.createGain(); this.voice.gain.value = 1.0; this.voice.connect(this.master);
    this.bed = this.ctx.createGain(); this.bed.gain.value = 0; this.bed.connect(this.master);
    this.ready = true;
  }

  // fetch and decode the takes of one language; resolves when the first `required` are there
  async load(tl, onProgress, required = 3) {
    const lang = tl.lang, map = this.buffers[lang];
    if (this.loading[lang]) return this.loading[lang].first;
    const one = async (take) => {
      if (map.has(take.id)) return;
      const res = await fetch(`audio/${lang}/${take.id}.mp3`);
      if (!res.ok) throw new Error(`audio/${lang}/${take.id}.mp3: ${res.status}`);
      map.set(take.id, await this.ctx.decodeAudioData(await res.arrayBuffer()));
      if (this.playing && this.lang === lang) this.scheduleTake(take, this.ctx.currentTime, this.offsetNow());
    };
    let done = 0;
    const first = (async () => { for (const take of tl.takes.slice(0, required)) { await one(take); onProgress?.(++done / required); } })();
    const rest = first.then(async () => { for (const take of tl.takes.slice(required)) { try { await one(take); } catch (e) { console.warn('narration take failed', take.id, e); } } });
    this.loading[lang] = { first, rest };
    return first;
  }

  async resume() { if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume(); }
  offsetNow() { return this.playOffset + (this.ctx.currentTime - this.playStart); }

  play(offset, tl) {
    if (!this.ctx) return;
    this.stop();
    this.playing = true; this.playOffset = offset; this.playStart = this.ctx.currentTime; this.tl = tl; this.lang = tl.lang;
    for (const take of tl.takes) this.scheduleTake(take, this.playStart, offset);
    this.startBed(offset);
  }
  scheduleTake(take, now, offset) {
    const buf = this.buffers[this.lang].get(take.id);
    if (!buf || offset >= take.start + take.dur) return;
    const gain = Math.max(0.6, Math.min(1.6, Math.pow(10, (TARGET_LUFS - (take.lufs ?? TARGET_LUFS)) / 20)));
    for (const [a, b, at] of take.segs) {
      const t0 = take.start + at, len = Math.min(b, buf.duration) - a;
      if (len <= 0.01 || offset >= t0 + len) continue;
      const skip = Math.max(0, offset - t0), when = now + Math.max(0, t0 - offset), end = when + len - skip;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = buf; src.connect(g); g.connect(this.voice);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + 0.006);
      g.gain.setValueAtTime(gain, Math.max(when + 0.006, end - 0.008)); g.gain.linearRampToValueAtTime(0, end);
      src.start(when, a + skip, len - skip);
      this.sources.push(src);
      src.onended = () => { this.sources = this.sources.filter((s) => s !== src); };
    }
  }
  stop() {
    this.playing = false;
    for (const s of this.sources) { try { s.stop(); } catch (e) { /* already stopped */ } }
    this.sources = [];
    this.stopBed();
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); }

  // ---- the bed: a slow, warm pad rendered once and looped
  async renderBed() {
    const SR = 44100, LEN = 48, FADE = 6, oac = new OfflineAudioContext(2, SR * LEN, SR);
    const out = oac.createGain(); out.gain.value = 0.5;
    const lp = oac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.3;
    out.connect(lp); lp.connect(oac.destination);
    // D - Bm - G - A, twelve seconds each. Every oscillator runs the whole loop at a frequency
    // that fits it a whole number of times, so the loop has no seam; only the gains move.
    const prog = [[146.83, 220.0, 293.66, 369.99, 440.0], [123.47, 185.0, 246.94, 293.66, 369.99], [98.0, 196.0, 246.94, 293.66, 392.0], [110.0, 164.81, 220.0, 277.18, 329.63]];
    prog.forEach((notes, ci) => {
      const a = ci * 12 - FADE / 2, b = a + FADE, c = a + 12, d = c + FADE;
      const env = (t) => { let v = 0; for (const sh of [-LEN, 0, LEN]) { const u = t + sh; v += u <= a || u >= d ? 0 : u < b ? (u - a) / FADE : u <= c ? 1 : 1 - (u - c) / FADE; } return v; };
      const times = [0, LEN];
      for (const sh of [-LEN, 0, LEN]) for (const u of [a, b, c, d]) if (u - sh > 0 && u - sh < LEN) times.push(u - sh);
      times.sort((x, y) => x - y);
      notes.forEach((f, ni) => {
        for (const det of [-1, 1]) {
          const o = oac.createOscillator(), g = oac.createGain(), pan = oac.createStereoPanner();
          o.type = ni === 0 ? 'triangle' : 'sine';
          o.frequency.value = Math.round(f * Math.pow(2, det * (4 + ni) / 1200) * LEN) / LEN;
          pan.pan.value = det * 0.35 * (ni % 2 ? 1 : -1);
          const peak = (ni === 0 ? 0.11 : 0.075) / (1 + ni * 0.12);
          g.gain.setValueAtTime(peak * env(0), 0);
          for (const u of times.slice(1)) g.gain.linearRampToValueAtTime(peak * env(u), u);
          o.connect(g); g.connect(pan); pan.connect(out); o.start(0); o.stop(LEN);
        }
      });
    });
    this.bedBuffer = await oac.startRendering();
  }
  startBed(offset) {
    if (!this.bedBuffer) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.bedBuffer; src.loop = true; src.connect(this.bed);
    const now = this.ctx.currentTime;
    this.bed.gain.cancelScheduledValues(now); this.bed.gain.setValueAtTime(0, now); this.bed.gain.linearRampToValueAtTime(0.32, now + 1.5);
    src.start(now, offset % this.bedBuffer.duration);
    this.bedSrc = src;
    // a soft two-note chime opens each chapter
    this.chimes = [];
    for (const ch of this.tl.chapters) {
      const when = now + (ch.t + 0.25 - offset);
      if (ch.n === 0 || when < now + 0.05) continue;
      [[880, 0], [1318.5, 0.16]].forEach(([f, d]) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, when + d); g.gain.linearRampToValueAtTime(0.05, when + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, when + d + 1.6);
        o.connect(g); g.connect(this.master); o.start(when + d); o.stop(when + d + 1.7);
        this.chimes.push(o);
      });
    }
  }
  stopBed() {
    for (const o of this.chimes || []) { try { o.stop(); } catch (e) { /* not started or already over */ } }
    this.chimes = [];
    if (!this.bedSrc) return;
    const now = this.ctx.currentTime, src = this.bedSrc; this.bedSrc = null;
    this.bed.gain.cancelScheduledValues(now); this.bed.gain.setTargetAtTime(0, now, 0.08);
    try { src.stop(now + 0.4); } catch (e) { /* already stopped */ }
  }
}
