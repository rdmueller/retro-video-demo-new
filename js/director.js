// Director: maps film time to scenes, transitions and captions.
import { SEGMENTS, EXTRA_CAPTIONS } from './timeline.js';
import { TRANSITIONS } from './compositor.js';

export class Director {
  constructor(compositor, scenes, captionRoot) {
    this.c = compositor;
    this.scenes = scenes;
    this.captions = [];
    const all = [
      ...SEGMENTS.filter((s) => s.caption).map((s) => s.caption),
      ...EXTRA_CAPTIONS,
    ];
    for (const cap of all) {
      const el = document.createElement('div');
      el.className = `cap ${cap.style}${cap.pos ? ' ' + cap.pos : ''}`;
      if (cap.year) { const y = document.createElement('span'); y.className = 'y'; y.textContent = cap.year; el.appendChild(y); }
      const t = document.createElement('span'); t.className = 't'; t.textContent = cap.title; el.appendChild(t);
      captionRoot.appendChild(el);
      this.captions.push({ cap, el, shown: false });
    }
    this.lastT = 0;
  }

  resolve(t) {
    let i = SEGMENTS.findIndex((s) => t >= s.start && t < s.end);
    if (i < 0) i = t < 0 ? 0 : SEGMENTS.length - 1;
    const seg = SEGMENTS[i];
    const next = SEGMENTS[i + 1];
    if (next && next.in && next.in.dur > 0 && t > next.start - next.in.dur / 2) {
      return { A: seg, B: next, p: (t - (next.start - next.in.dur / 2)) / next.in.dur, mode: TRANSITIONS[next.in.type] };
    }
    if (seg.in && seg.in.dur > 0 && i > 0 && t < seg.start + seg.in.dur / 2) {
      return { A: SEGMENTS[i - 1], B: seg, p: (t - (seg.start - seg.in.dur / 2)) / seg.in.dur, mode: TRANSITIONS[seg.in.type] };
    }
    return { A: seg, B: null, p: 0, mode: 0 };
  }

  frame(t, dt) {
    const { A, B, p, mode } = this.resolve(t);
    const ta = this.scenes[A.scene].render({ t, seg: A, slot: 0, dt, compositor: this.c });
    let tb = null;
    if (B) tb = this.scenes[B.scene].render({ t, seg: B, slot: 1, dt, compositor: this.c });
    this.c.draw({ tex: ta, fx: A.fx }, B ? { tex: tb, fx: B.fx } : null, p, mode, t);
    this.updateCaptions(t);
    this.lastT = t;
  }

  updateCaptions(t) {
    for (const c of this.captions) {
      const on = t >= c.cap.at && t < c.cap.at + c.cap.dur;
      if (on !== c.shown) { c.el.classList.toggle('show', on); c.shown = on; }
    }
  }
}
