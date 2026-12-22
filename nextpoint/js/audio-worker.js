import { play } from './score.js';
import { master } from './synth.js';
import { DURATION } from './time.js';
onmessage = ({ data }) => {
  if (data.parts) { const [l, r] = master(data.rate, DURATION, data.parts); postMessage({ l, r }, [l.buffer, r.buffer]); return; }
  const q = play(data.rate, data.cue, data.range, (p) => postMessage({ p })); postMessage({ part: q }, [q.l.buffer, q.r.buffer]);
};
