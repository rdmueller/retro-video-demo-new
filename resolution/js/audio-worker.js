import { render } from './score.js';
onmessage = ({ data }) => { const [l, r] = render(data.rate, data.cue, (p) => postMessage({ p })); postMessage({ l, r }, [l.buffer, r.buffer]); };
