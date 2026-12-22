// What is written over the picture: year, era and an honest count of what is being drawn.
import { T, bar, CHAPTERS, BAR } from './time.js';
import { DOUBLE } from './acts/studio.js';

const $ = (id) => document.getElementById(id), NF = new Intl.NumberFormat('en-US');
const OUTRO = { t: bar(79), year: '', name: '', line: 'Look from far enough away, and it is one dot again.', until: bar(81) };

export class Hud {
  constructor() { this.cap = $('caption'); this.cnt = $('count'); this.cb = this.cap.children; this.nb = this.cnt.children; this.cur = null; this.last = -1; }
  update(t, stats, now) {
    let c = null; for (const q of [...CHAPTERS, OUTRO]) if (q.line && t >= q.t + (q.t ? 0.5 : 1.2) && t < (q.until ?? q.t + 7.2)) c = q;
    if (c !== this.cur) { this.cur = c; this.cap.classList.toggle('on', !!c); if (c) [c.year, c.name, c.line].forEach((s, i) => { this.cb[i].textContent = s; }); }
    this.cnt.classList.toggle('on', t > 1.4 && t < T.end - 0.4); if (now - this.last < 110 && Math.abs(t - this.t) < 0.3) return; this.last = now; this.t = t;
    const [n, unit] = this.count(t, stats); this.nb[0].textContent = NF.format(n); this.nb[1].textContent = n === 1 ? unit.replace(/s$/, '') : unit;
  }
  // cubes, then blocks of land, then triangles, then the rows of the picture: whatever the picture is made of
  count(t, s) {
    if (t < T.tilt) return [s.cubes, 'squares']; if (t >= T.smash && t < T.swarm + BAR * 0.3) return [Math.min(4096, 2 ** DOUBLE.filter((d) => t >= d).length), 'cubes'];
    if (t >= T.end - BAR * 1.72) return [1, 'square']; if (t >= T.dot) return [t < bar(81.25) ? 540 : t < bar(81.5) ? 270 : t < bar(81.75) ? 135 : 87, 'rows of pixels'];
    if (t >= T.swing + BAR * 1.2 && t < T.poly) return [4096, 'blocks']; if (t < T.poly) return [s.cubes, 'cubes']; return s.tris > 0 ? [s.tris, 'triangles'] : [1, 'planet'];
  }
}
