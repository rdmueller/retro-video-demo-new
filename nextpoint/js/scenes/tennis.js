// 1972: no processor, no memory. A few counters switch the beam on where a paddle, a ball,
// the net or a digit happens to be. Two shades: the beam is on or off.
import { Screen } from '../pixels.js';
import { Rally, W, H } from '../rally.js';
import { bar, BEAT, B } from '../time.js';

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digit(s, n, x, y) {                              // 16 × 32, strokes 4 wide
  const on = SEG[n], r = (k, a, b, w, h) => on.includes(k) && s.rect(x + a, y + b, w, h, 1);
  r('a', 0, 0, 16, 4); r('g', 0, 14, 16, 4); r('d', 0, 28, 16, 4); r('f', 0, 0, 4, 18); r('e', 0, 14, 4, 18); r('b', 12, 0, 4, 18); r('c', 12, 14, 4, 18);
}

// the match of 1972: it quickens, and it is switched off in the middle of a stroke
export const FIRST = new Rally({ start: bar(1), seed: 11, gap: (n) => (n === 0 ? BEAT : bar(1) + BEAT + (n - 1) * 2 * BEAT < bar(6) - 0.01 ? 2 * BEAT : BEAT) });
// and the one that is still going on
export const LAST = new Rally({ start: bar(B.rally), seed: 29, gap: (n) => (n === 0 ? BEAT : 2 * BEAT) });

export class Tennis {
  constructor() { this.aspect = 4 / 3; this.screen = new Screen(W, H, ['#07080a', '#e9eef2']); }
  draw(t) {
    const s = this.screen, R = t < bar(B.off1 + 1) ? FIRST : LAST, b = R.ball(t); s.clear();
    for (let y = 4; y < H; y += 12) s.rect(W / 2 - 1, y, 2, 6, 1);
    digit(s, 1, 94, 18); digit(s, 0, 118, 18); digit(s, 1, 186, 18); digit(s, 0, 210, 18);
    s.rect(24, R.paddle(-1, t, 0.3) - 8, 4, 16, 1); s.rect(292, R.paddle(1, t, R === FIRST ? 0.5 : 0.25) - 8, 4, 16, 1);
    if (t >= R.start) s.rect(b.x - 2, b.y - 2, 4, 4, 1);
  }
  ball(t) { const R = t < bar(B.off1 + 1) ? FIRST : LAST, b = R.ball(t); return [b.x / W, b.y / H]; }
}
