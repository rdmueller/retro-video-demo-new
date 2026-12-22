// The narration is the clock of the film: every event hangs on a spoken cue. There is one timeline
// per language, because the same sentence takes a different time to say.
import { SCRIPT, CHAPTERS, OUTRO } from './script.js';
import { TIMING } from './timing.js';

const LEAD = 1.7;                                          // a chapter opens this long before its first word

export function buildTimeline(lang) {
  const marks = {}, takes = [], subs = []; let t = 0;
  for (const take of SCRIPT) {
    const e = TIMING[lang][take.id]; t += take.gap; marks[take.id] = t; marks[`${take.id}.end`] = t + e.dur;
    for (const [k, v] of Object.entries(e.marks)) marks[`${take.id}.${k}`] = t + v;
    for (const s of e.subs) subs.push({ t0: t + s.t0, t1: t + s.t1, text: s.text });
    takes.push({ id: take.id, ch: take.ch, start: t, dur: e.dur, segs: e.segs, lufs: e.lufs }); t += e.dur;
  }
  const duration = t + OUTRO; marks.end = t; marks.duration = duration;
  const chapters = CHAPTERS.map((c, n) => { const first = takes.find((k) => k.ch === c.id), start = n ? first.start - LEAD : 0; marks[`ch.${c.id}`] = start; return { id: c.id, n, year: c.year, name: c[lang], lie: c.lie?.[lang], also: c.also?.[lang], label: c.year ? `${c.year} ${c[lang]}` : c[lang], t: start, speech: first.start }; });
  chapters.forEach((c, i) => { c.end = chapters[i + 1]?.t ?? duration; });
  const anchors = [0]; for (const k of takes) anchors.push(k.start, k.start + k.dur); anchors.push(duration);
  return { lang, marks, takes, subs, chapters, duration, anchors };
}

// the same moment of the story on the timeline of another language
export function translate(t, from, to) {
  const a = from.anchors, b = to.anchors; let i = 0; while (i < a.length - 2 && t > a[i + 1]) i++;
  const span = a[i + 1] - a[i], f = span > 0 ? Math.max(0, Math.min(1, (t - a[i]) / span)) : 0; return b[i] + (b[i + 1] - b[i]) * f;
}
