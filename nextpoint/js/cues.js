// When something can be heard, collected from the scenes, so that picture and sound cannot drift apart.
import { FIRST, LAST } from './scenes/tennis.js';
import { SPEECH, TYPE } from './scenes/map.js';
import { CHATLINES } from './scenes/online.js';
import { bar, B, DURATION } from './time.js';

const edges = (f, a, z) => { const o = []; let was = false; for (let t = a; t < z; t += 1 / 120) { const on = f(t) > 0; if (on && !was) o.push(t); was = on; } return o; };
export function cues({ invaders: I, maze: M, scroller: S }) {
  const hit = (R, a, z) => R.hits(a, z).map((h) => [h.t, h.side]);
  return {
    first: hit(FIRST, 0, bar(B.off1)), firstWalls: FIRST.walls(0, bar(B.off1)), last: hit(LAST, 0, DURATION), lastWalls: LAST.walls(0, DURATION),
    bombs: I.hits.map((h) => h.t), throws: I.throws.map((q) => q.t0), dead: [...I.dead.values()], eaten: M.eaten, jumps: edges((t) => S.hop(t), bar(B.scroller), bar(B.off2)),
    speech: SPEECH.map((q) => [bar(q.a), bar(q.a) + q.l.join(' ').length / TYPE, q.who]), chat: CHATLINES.map((c) => [bar(c[0]), c[1] ? 1 : 0, c[2].length]),
  };
}
