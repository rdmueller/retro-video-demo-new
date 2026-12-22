// The director: which chapter is on, the walk along the wall of screens between two chapters,
// year and name of a game, and the sentence that says what the lie is.
import { makeS, SECOND, toCam, between, HOME, INK, smooth, easeInOut, clamp } from './kit.js';
import { Wall, PLACE, WIDE } from './scenes/wall.js';
import { SCENES, MORE } from './scenes/index.js';

export class Film {
  constructor(st, ink, P) { this.st = st; this.ink = ink; this.games = SCENES.map((C) => C && new C(st, P)); this.more = MORE.map((C, i) => C && new C(st, P, this.games[i], this.games)); this.wall = new Wall(st, this.games, this.more); }
  async load(gl, P, step) { const g = this.games[9]; if (g?.load) await g.load(step); }
  setTimeline(tl) { this.tl = tl; }
  chapter(t) { let i = 0; const c = this.tl.chapters; while (i + 1 < c.length && t >= c[i + 1].t) i++; return i; }
  frame(t, w, h, opt = {}) {
    const { st, ink, tl } = this, ci = this.chapter(t), S = makeS(t, tl, ci), ch = S.ch; S.still = opt.still; st.resize(w, h);
    // from the last screen to this one, a step back in between
    const go = ci ? clamp((t - ch.t) / 1.55) : 1, k = easeInOut(go), P = PLACE(ci), Q = PLACE(Math.max(0, ci - 1)), dx = (Q[0] - P[0]) * (1 - k), dy = (Q[1] - P[1]) * (1 - k), far = Math.hypot(P[0] - Q[0], P[1] - Q[1]), pull = Math.sin(Math.PI * go) * Math.min(5, 1.2 + far * 0.18);
    S.go = go; S.cam = (c) => { if (!ch.year) return toCam(c); if (ci === 1) return toCam(between({ ...WIDE, at: [Q[0] - P[0], Q[1] - P[1] + WIDE.at[1], 0] }, c, k)); const v = toCam(c); v.at = [v.at[0] + dx, v.at[1] + dy, v.at[2]]; v.eye = [v.eye[0] + dx, v.eye[1] + dy, v.eye[2] + pull]; return v; };
    const z = clamp(1000 / Math.max(1, w / (window.devicePixelRatio || 1)), 1, 1.75); let before = null;
    const g = ch.year ? this.games[ci - 1] : null, pen = { w, h }; const fit = w / h > 16 / 9 ? h / 1080 : w / 1920; ink.frame(w, h, fit, (w / fit - 1920) / 2, (h / fit - 1080) / 2, z);
    if (g) { (S.second && this.more[ci - 1] ? this.more[ci - 1] : g).draw(S, st, ink); if (go < 1) this.wall.others(S, ci); this.title(S, ink); this.lie(S, ink); } else this.wall.draw(S, st, ink);
    const fade = Math.min(smooth(t / 0.8), 1 - smooth((t - (tl.duration - 0.9)) / 0.9)); st.end(t, opt.still ? Math.max(fade, 0.001) : fade); return pen;
  }
  title(S, ink) {
    const a = S.k(S.ch.t, 0.6, 0.75) * (1 - S.k(this.cut(S), 0.5, -0.3)); if (a <= 0) return; const x = 84, words = S.ch.name.toUpperCase().split(' '), lines = []; for (const w of words) { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length <= 7) lines[lines.length - 1] += ' ' + w; else lines.push(w); }
    ink.text(String(S.ch.year), x, 330, { big: true, size: 236, color: INK.white, alpha: a }); lines.forEach((l, i) => ink.text(l, x + 4, 424 + i * 84, { big: true, weight: 700, size: 86, color: '#ffb52e', alpha: a * smooth((S.t - S.ch.t - 1.0 - i * 0.1) / 0.5) }));
  }
  // the moment the light goes on
  cut(S) { return { pong: 'pong1.lie', inv: 'inv1.lie', pac: 'pac1.lie', tet: 'tet1.lie', smb: 'smb1.size', kart: 'kart1.lie', doom: 'doom1.lie', sm64: 'sm641.lie', gta: 'gta1.lie', now: 'now2.lie' }[S.ch.id]; }
  lie(S, ink) {
    const id = S.ch.id, two = S.second, on = two ? SECOND[id].on[0] : { inv: 'inv1.slow', pac: 'pac1.none', smb: 'smb2.belt', sm64: 'sm641.round' }[id] || this.cut(S), end = two && SECOND[id].off ? S.M(SECOND[id].off[0]) + SECOND[id].off[1] : S.t1 - 0.9, a = S.k(on, 0.5, 0.35) * (1 - S.k(end, 0.3)); if (a <= 0) return; const y = 96 - 14 * (1 - a);
    ink.text(two ? S.L('AND ALSO', 'UND AUSSERDEM') : S.L(`LIE ${S.ci}`, `LÜGE ${S.ci}`), 84, y, { big: true, size: 44, color: INK.red, alpha: a, track: 3 }); const lines = []; for (const w of (two ? S.ch.also : S.ch.lie).split(' ')) { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length <= 12) lines[lines.length - 1] += ' ' + w; else lines.push(w); }
    lines.forEach((l, i) => ink.text(l, 82, y + 84 + i * 82, { big: true, size: 88, color: this.st.lamp > 0.5 ? INK.text : INK.white, alpha: a * smooth((S.t - S.M(on) - 0.35 - i * 0.12) / 0.4) }));
  }
}
