// What can be heard of the games: read off the same simulations that draw them, so that every
// sound falls on its picture. Returns a list of [moment of the film, kind, value].
import { makeS, split } from './kit.js';
import { rally } from './scenes/pong.js';
import { Invaders } from './scenes/invaders.js';
import { Pacman } from './scenes/pacman.js';
import { Clock } from './scenes/more/clock.js';
import { Foil } from './scenes/more/foil.js';
import { board } from './scenes/tetris.js';
import { Runner } from './scenes/runner.js';

const FPS = 60;
export function heard(tl, ci) {
  const ch = tl.chapters[ci], half = split(tl, ch.id), out = [], S = makeS(ch.t, tl, ci), Z = half === null ? S : makeS(half + 0.01, tl, ci), M = S.M, frames = (a, z, f) => { for (let i = 0, n = Math.floor((z - a) * FPS); i <= n; i++) { S.t = Z.t = a + i / FPS; if (Z.first) Z.first.t = Z.t; f(S.t, i); } };      // S: the first half, Z: the second
  if (ch.id === 'pong') {
    let last = null; const watch = (a, z) => { last = null; frames(a, z, (t) => { const g = rally(t); if (last) { if (g.hit < last.hit) out.push([t, 'paddle']); else { const v = g.y - last.y; if (last.v && Math.sign(v) !== Math.sign(last.v) && Math.abs(v) > 0.05) out.push([t, 'wall']); g.v = v; } } last = g; }); };
    watch(ch.t + 0.5, M('pong1.lie') + 0.3); watch(M('pong2.moment') + 2.3, M('pong3.lie') + 0.2); const k = M('pong3.keep'), b = M('pong3.bar') - 0.2; for (let t = k; t + 1.25 < b; t += 1.7) out.push([t, 'paddle'], [t + 1.25, 'miss']);
  } else if (ch.id === 'inv') {
    const g = new Invaders({}), again = { g }; let r = null, n = 55, shot = null, foot = 0, beat = -1; const watch = (a, z, now) => { r = null; frames(a, z, (t) => { const s = now().s; if (r !== null && s.n <= n && s.round >= r) { if (s.round !== r && t - beat > 0.07) { out.push([t, 'march', foot++]); beat = t; } if (s.n < n) out.push([t, 'dead']); if (s.shot && !shot) out.push([t, 'shot']); } r = s.round; n = s.n; shot = s.shot; }); }; watch(ch.t, M('inv1.slow') - 0.1, () => g.now(S)); const army = () => Foil.prototype.game.call(again, Z); watch(half, M('inv3.lie') + 0.4, army); watch(M('inv3.next'), ch.end, army);
    // on the table: one tick for every step as long as they can be told apart, then one for every round
    const one = M('inv2.one') + 0.4, walk = M('inv2.walk') + 0.5, full = M('inv2.full'), ten = M('inv2.ten'), last = M('inv2.last'), kept = M('inv2.kept'); let k = 0; frames(one, full, (t) => { const w = Math.max(0, t - walk), q = Math.floor((t - one) * 1.05 + w * w * 1.9); if (q > k) { out.push([t, 'step', q]); k = q; } });
    for (const [a, z, N] of [[full, ten, 55], [ten, last, 10], [last, kept, 6]]) for (let i = 0; a + i * N / 60 < z; i++) out.push([a + i * N / 60, 'round', i + foot]);
    const z = Math.max(1.6, half - 0.9 - kept); let was = 0; frames(kept, kept + z, (t) => { const u = (t - kept) / z, N = Math.max(6, 55 * Math.pow(1 - u, 1.7)); was += 1 / N; if (was >= 1) { was -= 1; out.push([t, 'round', foot++]); } });
  } else if (ch.id === 'pac') {
    const g = new Pacman({}), c = new Clock({}, null, g); let p = null, k = 0, last = -1; const watch = (a, z, score) => { p = null; frames(a, z, (t) => { const s = score(); if (p !== null && s > p && t - last > 0.06) { out.push([t, 'bite', k++]); last = t; } p = s; }); }; watch(ch.t, half, () => g.sim.at(Math.floor(g.n(S))).score); watch(half, M('pac3.lie') + 0.3, () => c.game(Z).s.score); watch(M('pac3.next') - 0.2, ch.end, () => c.game(Z).s.score);
  } else if (ch.id === 'tet') {
    const cut = M('tet1.lie') + 0.9, term = M('tet1.term'), table = M('tet2.table') - 0.4, you = M('tet2.you'); let p = null, x = null; frames(ch.t, ch.end, (t) => { if ((t > cut && t < term) || (t > table && t < you) || (t > M('tet3.lie') + 0.3 && t < M('tet3.next') + 0.3)) { p = null; return; } const s = board((t < you ? Math.min(t, cut) + Math.max(0, t - term) * 0.8 : t) - ch.t); if (p !== null && s.lines === p.lines) { if (p.piece && !s.piece) out.push([t, s.full.length ? 'row' : 'lock']); else if (s.piece && p.piece && s.piece.x !== p.piece.x) out.push([t, 'key']); } p = s; });
    for (let i = 0; i < 4; i++) { const a = M('tet2.step') + 0.2 + i * 1.12; out.push([a + 0.62, 'wipe'], [a + 0.90, 'write']); } const ask = M('tet2.ask'); out.push([ask + 0.5, 'ask'], [ask + 1.9, 'write'], [M('tet2.no') + 0.1, 'no'], [M('tet2.full') + 0.5, 'row'], [M('tet2.full') + 2.0, 'lock']);
  } else if (ch.id === 'smb') {
    const g = new Runner({}); let air = null; const watch = (a, z) => { air = null; frames(a, z, (t) => { const up = g.hop(g.at(S)) < 207; if (air === false && up) out.push([t, 'jump']); air = up; }); }; watch(ch.t, M('smb1.size') + 0.2); watch(M('smb2.run') - 0.2, M('smb3.lie') - 0.2);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
