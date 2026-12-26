// Runs the probes of outcomes-tasks.mjs against one program and prints what could be seen: node outcomes-probe.mjs program.mjs
import { pathToFileURL } from 'node:url';
import { PROBES, START } from './outcomes-tasks.mjs';

const { create } = await import(pathToFileURL(process.argv[2]).href), out = {};
for (const [name, probe] of Object.entries(PROBES)) {
  let now = START; const p = create({ now: () => now }), go = (ms) => { for (const end = now + ms; now < end;) { now = Math.min(end, now + 3600e3); p.tick(); } };      // the clock moves in hours
  try { out[name] = JSON.stringify(probe(p, go)); } catch (e) { out[name] = `throws ${e.name}`; }
}
console.log(JSON.stringify(out));
