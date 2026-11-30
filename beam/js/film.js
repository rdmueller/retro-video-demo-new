// The director: finds the chapter for a moment in time, asks it where the picture
// tube is and what it shows, and lets it draw its diagrams on top.
import { C, W } from './gfx/ink.js';
import { BASE, makeS } from './stage.js';
import { bezel, header } from './widgets.js';
import { hook, tv, fb } from './chapters/a.js';
import { clk, prg, cyc } from './chapters/b.js';
import { pix, spr, frm, end } from './chapters/c.js';

const IMPL = { hook, tv, fb, clk, prg, cyc, pix, spr, frm, end };
const REAL = 3579545;          // color clocks per second on the real machine

export class Film {
  constructor(crt, ink, machine) {
    this.crt = crt; this.ink = ink; this.machine = machine;
    for (const [name, shot] of Object.entries(machine.shots)) crt.texture(name, shot.rgba, 1);
    const live = machine.sunsetAt(0); crt.texture('live', live.rgba, live.version);
    const aux = machine.boatPixels(60); crt.texture('aux', aux.rgba, aux.version);
  }
  setTimeline(tl) { this.tl = tl; this.ends = []; }
  chapterAt(t) { const ch = this.tl.chapters; let i = 0; while (i + 1 < ch.length && t >= ch[i + 1].t) i++; return i; }
  // the tube's state when a chapter ends: the next chapter starts its camera move from there
  endState(i) {
    if (i < 0) return BASE;
    if (!this.ends[i]) {
      const tl = this.tl, t1 = i + 1 < tl.chapters.length ? tl.chapters[i + 1].t : tl.duration;
      this.ends[i] = IMPL[tl.chapters[i].id].view(makeS(t1 - 1e-4, tl, tl.lang, this.ink, this.machine, i), this.endState(i - 1));
    }
    return this.ends[i];
  }
  frame(t) {
    const { tl, crt, ink, machine } = this, ci = this.chapterAt(t), ch = IMPL[tl.chapters[ci].id];
    const S = makeS(t, tl, tl.lang, ink, machine, ci);
    const st = ch.view(S, this.endState(ci - 1));
    const views = [st, ...(st.views || [])];
    for (const v of views) for (const name of [v.a, v.b]) {
      if (name === 'live') { const live = machine.sunsetAt(v.n ?? st.n ?? Math.floor(t * 60)); crt.texture('live', live.rgba, live.version); }
      else if (name === 'aux') { const aux = machine.boatPixels(v.boatX ?? st.boatX ?? 60); crt.texture('aux', aux.rgba, aux.version); }
    }
    crt.begin();
    for (const v of views) crt.draw(v);
    ink.begin();
    bezel(ink, st);
    ink.alpha(S.vis * Math.min(1, st.alpha));
    header(S);
    if (st.speed > 0 && st.persist < 0.9) {          // honest slow motion: say how slow
      const f = REAL / st.speed, r = f >= 100 ? Math.round(f / Math.pow(10, Math.floor(Math.log10(f)) - 1)) * Math.pow(10, Math.floor(Math.log10(f)) - 1) : Math.round(f);
      const s = r.toLocaleString(tl.lang === 'de' ? 'de-DE' : 'en-US');
      const txt = tl.lang === 'de' ? `Zeitlupe · ${s}-fach verlangsamt` : `slow motion · ${s} times slower`, wt = ink.measure(txt, { size: 21, mono: true });
      ink.rect(W - 84 - wt, 44, wt + 40, 48, { fill: 'rgba(8,10,16,0.66)', r: 24, alpha: (1 - st.persist) * 0.95 });
      ink.text(txt, W - 64, 75, { size: 21, mono: true, color: C.soft, align: 'right', alpha: (1 - st.persist) * 0.95 });
    }
    ch.draw(S, st);
    ink.alpha(1);
    return { S, st };
  }
}
