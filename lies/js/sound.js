// The narration, laid out along the clock of the film, and under it the music, which is computed
// chapter by chapter while the film runs.
const TARGET = -18;                                        // loudness of every take

export class Sound {
  constructor() { this.ready = false; this.muted = false; this.takes = { en: new Map(), de: new Map() }; this.busy = {}; this.nodes = []; this.playing = false; this.music = new Map(); this.asked = new Set(); }
  init() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) throw new Error('no Web Audio'); this.ctx = new A({ latencyHint: 'playback' }); this.main = this.ctx.createGain(); const l = this.ctx.createDynamicsCompressor(); l.threshold.value = -3; l.ratio.value = 10; l.attack.value = 0.003; l.release.value = 0.2; l.knee.value = 3; this.main.connect(l); l.connect(this.ctx.destination);
    this.voice = this.ctx.createGain(); this.voice.connect(this.main); this.band = this.ctx.createGain(); this.band.connect(this.main); this.ready = true;
    try { this.worker = new Worker(new URL('./music-worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data: d }) => this.arrived(d); this.worker.onerror = (e) => { console.warn('no music', e.message); this.worker = null; }; } catch (e) { console.warn('no music', e); }
  }
  // resolves with the first two takes from `from` on; the others follow
  load(tl, step, from = 0) {
    const { lang } = tl, map = this.takes[lang], one = async (k) => { if (map.has(k.id)) return; const r = await fetch(`audio/${lang}/${k.id}.mp3`); if (!r.ok) throw new Error(`${k.id}: ${r.status}`); const b = await this.ctx.decodeAudioData(await r.arrayBuffer()); map.set(k.id, b); if (this.playing && this.tl.lang === lang) this.say(k, this.ctx.currentTime, this.now()); };
    const c0 = tl.chapters.findIndex((c) => c.id === tl.takes[from].ch); this.ask(tl, c0, c0); this.ask(tl, c0 + 1, c0); const L = [...tl.takes.slice(from), ...tl.takes.slice(0, from)]; if (this.busy[lang]) return Promise.all(L.slice(0, 1).map(one));
    const first = Promise.all(L.slice(0, 2).map((k, i) => one(k).then(() => step?.((i + 1) / 2)))); this.busy[lang] = first.then(async () => { for (const k of L.slice(2)) { try { await one(k); } catch (e) { console.warn('take', k.id, e); } } }); return first;
  }
  async resume() { if (this.ctx && this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 800))]); }
  now() { return this.off + this.ctx.currentTime - this.t0; }
  play(off, tl) { if (!this.ready) return; this.stop(); this.playing = true; this.off = off; this.t0 = this.ctx.currentTime; this.tl = tl; for (const k of tl.takes) this.say(k, this.t0, off); for (const [key, m] of this.music) if (m.lang === tl.lang) this.strike(key, m); this.follow(off); }
  say(k, now, off) {
    const b = this.takes[this.tl.lang].get(k.id); if (!b || off >= k.start + k.dur) return; const v = Math.max(0.6, Math.min(1.7, Math.pow(10, (TARGET - (k.lufs ?? TARGET)) / 20)));
    for (const [a, z, at] of k.segs) { const t0 = k.start + at, len = Math.min(z, b.duration) - a; if (len <= 0.01 || off >= t0 + len) continue; const skip = Math.max(0, off - t0), on = now + Math.max(0, t0 - off), end = on + len - skip, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.connect(g); g.connect(this.voice); g.gain.setValueAtTime(0, on); g.gain.linearRampToValueAtTime(v, on + 0.006); g.gain.setValueAtTime(v, Math.max(on + 0.006, end - 0.008)); g.gain.linearRampToValueAtTime(0, end); s.start(on, a + skip, len - skip); this.keep(s); }
  }
  keep(s) { this.nodes.push(s); s.onended = () => { this.nodes = this.nodes.filter((x) => x !== s); }; }
  // music: the chapter that is on and the next one; older ones are forgotten
  ask(tl, ci, now) { const key = `${tl.lang}${ci}`; if (!this.worker || ci >= tl.chapters.length || this.asked.has(key)) return; this.asked.add(key); this.worker.postMessage({ key, lang: tl.lang, ci, now, rate: 44100 }); }
  arrived(d) { if (d.skip) { this.asked.delete(d.key); return; } if (d.error) { console.warn('music', d.error); return; } const b = this.ctx.createBuffer(2, d.l.length, 44100); b.copyToChannel(d.l, 0); b.copyToChannel(d.r, 1); const m = { lang: d.lang, ci: d.ci, at: d.at, b }; this.music.set(d.key, m); if (this.playing && this.tl.lang === d.lang) this.strike(d.key, m); }
  strike(key, m) { const off = this.now(); if (off >= m.at + m.b.duration) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), skip = Math.max(0, off - m.at), on = this.ctx.currentTime + Math.max(0, m.at - off); s.buffer = m.b; s.connect(g); g.connect(this.band); g.gain.setValueAtTime(0, on); g.gain.linearRampToValueAtTime(1, on + (skip ? 0.5 : 0.01)); s.start(on, skip); this.keep(s); }
  follow(t) { if (!this.ready) return; const c = this.tl.chapters; let i = 0; while (i + 1 < c.length && t >= c[i + 1].t) i++; if (i === this.ci && this.lang === this.tl.lang) return; this.ci = i; this.lang = this.tl.lang; this.ask(this.tl, i, i); this.ask(this.tl, i + 1, i); for (const [k, m] of this.music) if (m.ci < i - 1 || m.ci > i + 2 || m.lang !== this.lang) { this.music.delete(k); this.asked.delete(k); } }
  stop() { this.playing = false; for (const s of this.nodes) { try { s.stop(); } catch (e) { /* over already */ } } this.nodes = []; }
  setMuted(m) { this.muted = m; if (this.main) this.main.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); }
}
