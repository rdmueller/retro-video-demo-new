// The wall: ten screens in the dark, two rows of five. The film walks from one to the next.
import { INK, COL, smooth, clamp, lerp, easeInOut, between, makeS, HOME } from '../kit.js';

export const SX = 4.75, SY = 4.1, MID = [2 * SX, -SY / 2];
export const WIDE = { at: [0, -0.35, 0], yaw: 0, pitch: 0, dist: 22.4, fov: 34, shift: 0 };              // the whole wall
export const PLACE = (ci) => (ci < 1 || ci > 10 ? MID : [((ci - 1) % 5) * SX, -Math.floor((ci - 1) / 5) * SY]);

// ten lies, and there are only three
const KIND = [['end1.one', ['smb', 'kart'], ['Use it again', 'Noch einmal benutzen'], '#ffb52e', COL.gold], ['end1.two', ['doom', 'sm64', 'gta'], ['Build only what is seen', 'Nur bauen, was man sieht'], '#5aa2ff', COL.blue], ['end1.third', ['pong', 'inv', 'pac', 'tet', 'now'], ['Leave the rest to the eye', 'Den Rest dem Auge überlassen'], '#ff6a4d', COL.red]];

export class Wall {
  constructor(st, games, more) { this.st = st; this.games = games; this.more = more; this.at = new Array(10).fill(-1); this.next = 0; }
  // the picture of a game; when its chapter has just ended, it is the one the chapter ended with
  pic(i, S) { const c = S.tl.chapters[i + 1], m = this.more[i]; return m?.pic && S.t >= c.end && S.t < c.end + 5 ? m.pic(makeS(S.t, S.tl, i + 1, 1)) : this.games[i].pic(S.t, S); }
  // moving pictures for all; on the wall two of them are computed per picture of the film
  fresh(S, which, all) { for (const i of which) { const g = this.games[i]; if (g && (all || !this.tex(i))) { g.last = this.pic(i, S); } } }
  tex(i) { return this.games[i]?.last; }
  others(S, ci) {
    const P = PLACE(ci); for (let i = 0; i < 10; i++) { if (i === ci - 1) continue; const g = this.games[i]; if (!g) continue; if (!g.last || i === ci - 2) g.last = this.pic(i, S); const q = PLACE(i + 1); this.st.card(g.last, [q[0] - P[0], q[1] - P[1], 0], g.w, g.h ?? 2.4, { scan: g.scan ?? 1, bev: 0, mirror: 0 }); }
  }
  draw(S, st, ink) {
    const { t, L } = S, hook = S.ch.id === 'hook'; if (S.still) this.fresh(S, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], true); else { for (let n = 0; n < 2; n++) { this.fresh(S, [this.next], true); this.next = (this.next + 1) % 10; } this.fresh(S, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], false); }
    let c;
    if (hook) { const k = easeInOut(clamp(t / 4.2)); const rest = 1 - smooth((t - S.t1 + 1.5) / 1.5); c = between({ ...WIDE, at: [-SX * 0.9, -0.1, 0], yaw: 26, dist: 8.5 }, WIDE, k); c = { ...c, yaw: c.yaw + 4 * Math.sin((t - 4.2) * 0.35) * smooth((t - 4.2) / 2) * rest }; }
    else { const k = easeInOut(clamp((t - S.t0) / 2.4)), P = PLACE(10); c = between({ ...HOME, at: [P[0] - MID[0], P[1] - MID[1], 0] }, WIDE, k); c = { ...c, yaw: c.yaw + 3 * Math.sin((t - S.t0 - 2.4) * 0.3) * smooth((t - S.t0 - 2.4) / 3) }; }
    const lamp = hook ? 0.75 * S.win('hook1.light', S.t1 - 0.5, 0.5, 0.7) : 0, sweep = hook && t > S.M('hook1.walk') && t < S.M('hook1.light') ? S.lin('hook1.walk', S.M('hook1.light') - S.M('hook1.walk'), 0) * 13 - 1.5 : null, never = hook ? 0 : S.M('end1.never'), kinds = hook ? [] : KIND.map(([cue], k) => S.win(cue, k < 2 ? KIND[k + 1][0] : never, 0.4, 0.35)), any = Math.max(0, ...kinds); st.begin(S.cam(c), { lamp, floor: -6.4, bloom: 1.1 });
    const M = PLACE(0), out = hook ? 0 : S.k(S.M('end') + 2.2, 1.2);
    for (let i = 0; i < 10; i++) {
      const g = this.games[i], q = PLACE(i + 1), p = [q[0] - M[0], q[1] - M[1], 0]; if (!g) continue; const cue = hook ? smooth((t - 0.2 - i * 0.12) / 0.5) : 1, id = S.tl.chapters[i + 1].id, kind = KIND.findIndex((k) => k[1].includes(id)), mine = hook ? 0 : kinds[kind], dim = (1 - 0.75 * out) * (1 - 0.82 * any * (1 - mine)) * (sweep === null ? 1 : 0.35 + 0.65 * smooth(1.6 - Math.abs(sweep - i) * 0.8)); if (mine > 0) for (const [x, y, w, h] of [[0, 1.27, g.w + 0.16, 0.06], [0, -1.27, g.w + 0.16, 0.06], [-g.w / 2 - 0.07, 0, 0.06, 2.6], [g.w / 2 + 0.07, 0, 0.06, 2.6]]) st.box([p[0] + x, p[1] + y, 0.02], [w, h, 0.04], { c: KIND[kind][4], own: 1, a: mine }); st.card(g.last, p, g.w, g.h ?? 2.4, { scan: g.scan ?? 1, bev: 0, own: 1, c: [cue * dim, cue * dim, cue * dim], mirror: 0 });
      const c = S.tl.chapters[i + 1], a = (hook ? S.k('hook1.grid', 0.5, 0.5 + i * 0.1) * (1 - S.k(S.t1 - 0.5, 0.4)) : S.k(S.t0 + 1.4, 0.8)) * (1 - out), b = st.at([p[0], p[1] - 1.42, 0]); ink.label(String(c.year), b[0], b[1] + 22, { big: true, size: 46, align: 'center', stay: false, color: lamp > 0.4 ? INK.text : '#ffb52e', alpha: a });
      if (!hook && ink.z < 1.4) { const k = S.k('end1.grid', 0.5, 0.5 + i * 0.12) * (1 - out), w = c.lie.split(' '), lines = ['']; for (const x of w) { const l = lines[lines.length - 1]; if ((l + ' ' + x).length > 21) lines.push(x); else lines[lines.length - 1] = (l + ' ' + x).trim(); } lines.forEach((l, j) => ink.label(l, b[0], b[1] + 60 + j * 34, { size: 30, align: 'center', stay: false, color: mine > 0.5 ? KIND[kind][3] : INK.white, alpha: k * (1 - 0.8 * any * (1 - mine)) })); }
    }
    kinds.forEach((k, i) => { if (k > 0) { { const w = ink.measure(L(...KIND[i][2]), { big: true, weight: 600, size: 84 * ink.z }); ink.label(`${i + 1}`, 960 - w / 2 - 40 * ink.z, 184, { big: true, size: 84, align: 'right', stay: false, color: KIND[i][3], alpha: k }); } ink.label(L(...KIND[i][2]), 960, 184, { big: true, size: 84, align: 'center', stay: false, color: INK.white, alpha: k }); } });
    st.glow = { p: [0, 0, 0.1], s: [20, 6], c: [0.02, 0.022, 0.026] };
  }
}
