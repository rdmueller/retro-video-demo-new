// What is written beside and below the picture: the year on the left, the voices underneath.
import { bar, B, CHAPTERS } from './time.js';
import { LINES } from './story.js';
import { CHATLINES } from './scenes/online.js';

const $ = (id) => document.getElementById(id);
// on small screens the chat of 2004 cannot be read; then he says it below the picture as well
const CHAT = CHATLINES.map(([from, who, text], i) => ({ a: bar(from), z: bar(Math.min(from + 1.5, (CHATLINES[i + 1] || [B.off3])[0] - 0.05)), who: who ? 'him' : 'sys', text }));
const era = (t) => { const b = t / bar(1); if ((b > B.off1 && b < B.invaders) || (b > B.off2 && b < B.map) || (b > B.off3 && b < B.today + 0.6) || b > 66 || b < 0.5) return null; return [...CHAPTERS].reverse().find((c) => t >= c.t); };

export class Hud {
  constructor(stage) { this.stage = stage; this.era = $('era'); this.say = $('say'); this.cur = this.line = undefined; }
  // rect: where the picture of 1972 sits, in CSS pixels
  place([x, y, w, h], W, H) { const s = this.stage.style; s.setProperty('--x', `${x}px`); s.setProperty('--y', `${y}px`); s.setProperty('--w', `${w}px`); s.setProperty('--h', `${h}px`); this.stage.classList.toggle('tall', W / H < 1.45); this.small = w < 620; }
  update(t) {
    const c = era(t); if (c !== this.cur) { this.cur = c; this.era.classList.toggle('on', !!c); if (c) [c.year, c.name, c.spec].forEach((s, i) => { this.era.children[i].textContent = s; }); }
    const l = LINES.find((q) => t >= q.a && t < q.z) || (this.small && CHAT.find((q) => t >= q.a && t < q.z)) || null; if (l !== this.line) { this.line = l; this.say.className = l ? `on ${l.who}` : this.say.className.replace('on ', ''); if (l) this.say.textContent = l.text; }
    this.stage.classList.toggle('open', t > bar(63.2) && t < bar(79));
  }
}
