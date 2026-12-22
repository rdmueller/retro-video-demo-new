// One rally, a pure function of time. Hits are listed; between two of them the ball flies in a
// straight line and bounces off the upper and lower edge, as it did in 1972.
import { hash, smooth, lerp } from '../../resolution/js/math.js';

export const W = 320, H = 240, NEAR = 30, TOP = 8, BOTTOM = 232;   // where paddles stand, where the walls are
const fold = (y) => { const h = BOTTOM - TOP; let q = (((y - TOP) % (2 * h)) + 2 * h) % (2 * h); return TOP + (q > h ? 2 * h - q : q); };

export class Rally {
  // serve: moment and place of the first ball; gaps(n): seconds between hit n and hit n + 1; side of the first hit
  constructor({ start, from = [W / 2, H / 2], first = 1, gap, seed = 1, until = Infinity, last = null }) { Object.assign(this, { start, from, first, gap, seed, until, last }); this.t = [start]; }
  time(n) { while (this.t.length <= n) this.t.push(this.t[this.t.length - 1] + this.gap(this.t.length - 1)); return this.t[n]; }
  side(n) { return n % 2 ? this.first : -this.first; }
  // height of the ball at hit n, and by how many walls it gets to the next one
  at(n) { return n <= 0 ? this.from[1] : 46 + 148 * hash(n, this.seed, 3); }
  way(n) { const h = hash(n, this.seed, 9), a = this.at(n), b = this.at(n + 1); if (h < 0.42 || n === 0) return b; return h < 0.71 ? 2 * TOP - b : 2 * BOTTOM - b; }
  index(t) { let n = Math.max(0, this.t.length - 2); if (this.time(n) > t) { let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.t[m] <= t) lo = m; else hi = m; } return lo; } while (this.time(n + 1) <= t) n++; return n; }
  ball(t) {
    if (t < this.start) return { x: this.from[0], y: this.from[1], n: -1, f: 0 };
    const n = this.index(t), a = this.time(n), b = this.time(n + 1), f = (t - a) / (b - a), x0 = n ? this.edge(n) : this.from[0];
    return { x: lerp(x0, this.edge(n + 1), f), y: fold(lerp(this.at(n), this.way(n), f)), n, f };
  }
  edge(n) { return this.side(n) > 0 ? W - NEAR : NEAR; }
  // a paddle waits, then moves to where the ball will be; late = how much of the flight it waits
  paddle(side, t, late = 0.25) {
    const m = Math.max(0, this.index(Math.max(t, this.start))); let n = m; while (this.side(n) !== side) n--; let k = m + 1; while (this.side(k) !== side) k++;
    const y0 = n <= 0 ? H / 2 : this.aim(n), y1 = this.aim(k), a = n <= 0 ? this.start : this.time(n), b = this.time(k), f = (t - a) / (b - a); return t < this.start ? H / 2 : lerp(y0, y1, smooth(late, 0.94, f));
  }
  aim(n) { return this.at(n) + 9 * (hash(n, this.seed, 5) - 0.5); }
  hits(a, b) { const o = []; for (let n = 1; this.time(n) < b; n++) if (this.time(n) >= a) o.push({ t: this.time(n), side: this.side(n), y: this.at(n), n }); return o; }
  walls(a, b) {
    const o = []; for (let n = 0; this.time(n) < b; n++) { const y0 = this.at(n), y1 = this.way(n), w = y1 < TOP ? TOP : y1 > BOTTOM ? BOTTOM : null; if (w === null) continue; const f = (w - y0) / (y1 - y0), t = lerp(this.time(n), this.time(n + 1), f); if (t >= a && t < b) o.push(t); } return o;
  }
}
