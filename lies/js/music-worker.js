// Computes the music of one chapter at a time, next to the picture. After a jump the chapter that is
// on comes first, and what nobody will hear any more is left out.
import { buildTimeline } from './timeline.js';
import { compose } from './score.js';

const tl = {}, queue = []; let busy = false, now = null;
function next() {
  for (let i = queue.length - 1; i >= 0; i--) { const d = queue[i]; if (d.lang !== now.lang || d.ci < now.now || d.ci > now.now + 1) { postMessage({ key: d.key, skip: true }); queue.splice(i, 1); } }
  if (!queue.length) { busy = false; return; } const { key, lang, ci, rate } = queue.splice(queue.findIndex((d) => d.ci === Math.min(...queue.map((q) => q.ci))), 1)[0];
  try { const m = compose(rate, (tl[lang] ||= buildTimeline(lang)), ci); postMessage({ key, lang, ci, ...m }, [m.l.buffer, m.r.buffer]); } catch (e) { postMessage({ key, error: `${ci}: ${e.stack || e}` }); } setTimeout(next, 0);
}
onmessage = ({ data }) => { now = data; queue.push(data); if (!busy) { busy = true; setTimeout(next, 0); } };
