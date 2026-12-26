// What the crash demo (talk/crash) printed in a real run on 25 December 2026: seconds, clock, what happened. The slide plays it.
export const LOG = `
    0.02  WithoutSpec  process 13267
    0.04  WithSpec     process 13278
    0.17  WithoutSpec  45:00 GREEN
    0.18  WithSpec     45:00 GREEN
    3.67  WithSpec     44:59 GREEN
    3.67  WithoutSpec  44:59 GREEN
    4.67  WithSpec     44:58 GREEN
    4.68  WithoutSpec  44:58 GREEN
    5.67  WithSpec     44:57 GREEN
    5.68  WithoutSpec  44:57 GREEN
    6.67  WithSpec     44:56 GREEN
    6.67  WithoutSpec  44:56 GREEN
    7.67  WithSpec     44:55 GREEN
    7.67  WithoutSpec  44:55 GREEN
    8.67  WithSpec     44:54 GREEN
    8.67  WithoutSpec  44:54 GREEN
    9.67  WithSpec     44:53 GREEN
    9.67  WithoutSpec  44:53 GREEN
   10.67  WithSpec     44:52 GREEN
   10.67  WithoutSpec  44:52 GREEN
   10.72  WithoutSpec  process 13267 ended with exit code 137
   10.72  WithSpec     process 13278 ended with exit code 137
   16.70  WithoutSpec  process 13315
   16.70  WithSpec     process 13317
   16.80  WithoutSpec  45:00 GREEN
   16.83  WithSpec     44:46 GREEN
   17.63  WithSpec     44:45 GREEN
   18.63  WithSpec     44:44 GREEN
   19.63  WithSpec     44:43 GREEN
   20.63  WithSpec     44:42 GREEN
   21.63  WithSpec     44:41 GREEN
   22.63  WithSpec     44:40 GREEN
   23.63  WithSpec     44:39 GREEN
   24.63  WithSpec     44:38 GREEN
   25.63  WithSpec     44:37 GREEN
   26.63  WithSpec     44:36 GREEN
   27.63  WithSpec     44:35 GREEN
   28.63  WithSpec     44:34 GREEN
   29.63  WithSpec     44:33 GREEN
   30.63  WithSpec     44:32 GREEN
   31.63  WithSpec     44:31 GREEN
   32.63  WithSpec     44:30 GREEN
   33.64  WithSpec     44:29 GREEN
   34.63  WithSpec     44:28 GREEN
   35.63  WithSpec     44:27 GREEN
   36.63  WithSpec     44:26 GREEN
   37.63  WithSpec     44:25 GREEN
   38.63  WithSpec     44:24 GREEN
   39.64  WithSpec     44:23 GREEN
   40.63  WithSpec     44:22 GREEN
   41.63  WithSpec     44:21 GREEN
   42.63  WithSpec     44:20 GREEN
   43.63  WithSpec     44:19 GREEN
   44.63  WithSpec     44:18 GREEN
   45.63  WithSpec     44:17 GREEN
   46.63  WithSpec     44:16 GREEN
`;
const events = LOG.trim().split('\n').map((l) => { const [, t, clock, what] = l.match(/^\s*([\d.]+)\s+(\S+)\s+(.*)$/); return { t: +t, clock, what }; });
const at = (re, i = 0) => events.filter((e) => re.test(e.what))[i].t, seconds = (d) => d.split(':').reduce((a, x) => a * 60 + +x, 0);
export const RUN = { start: at(/^44:59/) - 1.2, killed: at(/ended/), launched: at(/^process \d+$/, 2), end: events.at(-1).t };
// a clock at a moment of the run: what it shows and the seconds it knows of, its process, and the exit code once it is dead
export function clockAt(clock, t) {
  const out = { digits: null, known: 0, pid: null, exit: null };
  for (const e of events) { if (e.t > t) break; if (e.clock !== clock) continue; const p = e.what.match(/^process (\d+)(?: ended with exit code (\d+))?/); if (p) Object.assign(out, { pid: p[1], exit: p[2] ?? null, digits: null }); else { out.digits = e.what.split(' ')[0]; out.known = 2700 - seconds(out.digits); } }
  return out;
}
