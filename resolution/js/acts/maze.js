// 1980: a maze, a runner and four hunters. The chase is planned once and then only replayed.
import { rng } from '../math.js';

export const COLS = 17, ROWS = 13, PITCH = 8;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const id = (c, r) => r * COLS + c;
export const cellPos = (c, r) => [(c - (COLS - 1) / 2) * PITCH, (r - (ROWS - 1) / 2) * PITCH];

function build(seed) {
  const R = rng(seed), open = new Set(), key = (a, b) => (a < b ? a + '-' + b : b + '-' + a), seen = new Uint8Array(COLS * ROWS);
  const room = (c, r) => c >= 6 && c <= 10 && r >= 5 && r <= 7;                 // the year stands in the middle
  const link = (c, r, d) => open.add(key(id(c, r), id(c + d[0], r + d[1])));
  const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && !room(c, r);
  const st = [[0, 0]]; seen[0] = 1;
  while (st.length) {
    const [c, r] = st[st.length - 1], o = DIRS.filter(([x, y]) => inside(c + x, r + y) && !seen[id(c + x, r + y)]);
    if (!o.length) { st.pop(); continue; }
    const d = o[Math.floor(R() * o.length)]; link(c, r, d); seen[id(c + d[0], r + d[1])] = 1; st.push([c + d[0], r + d[1]]);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {                // no dead ends, and some extra loops
    if (!inside(c, r)) continue; const cl = DIRS.filter((d) => inside(c + d[0], r + d[1]) && !open.has(key(id(c, r), id(c + d[0], r + d[1]))));
    const n = DIRS.filter((d) => inside(c + d[0], r + d[1])).length - cl.length; if ((n < 2 || R() < 0.12) && cl.length) link(c, r, cl[Math.floor(R() * cl.length)]);
  }
  const next = (c, r) => DIRS.filter((d) => inside(c + d[0], r + d[1]) && open.has(key(id(c, r), id(c + d[0], r + d[1])))).map((d) => [c + d[0], r + d[1]]);
  return { open, key, next, inside, room };
}
// a walk that never turns back and prefers fresh cells
function walk(m, from, n, R, visited, turny) {
  const p = [from]; let prev = null;
  while (p.length < n) {
    const c = p[p.length - 1]; let o = m.next(...c).filter((q) => !prev || q[0] !== prev[0] || q[1] !== prev[1]); if (!o.length) o = m.next(...c);
    const score = (q) => (visited ? visited.get(id(...q)) || 0 : 0) * 3 + R() * 1.6 + (prev && turny && q[0] - c[0] === c[0] - prev[0] && q[1] - c[1] === c[1] - prev[1] ? turny : 0);
    o = o.map((q) => [score(q), q]).sort((a, b) => a[0] - b[0]); prev = c; p.push(o[0][1]); if (visited) visited.set(id(...o[0][1]), (visited.get(id(...o[0][1])) || 0) + 1);
  }
  return p;
}
const at = (path, s) => { const i = Math.max(0, Math.min(path.length - 2, Math.floor(s))), f = Math.max(0, Math.min(1, s - i)), a = cellPos(...path[i]), b = cellPos(...path[i + 1]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };

// look for the most exciting plan: long run, close calls, no collision
export function plan(steps) {
  let best = null;
  for (let s = 1; s < 260; s++) {
    const m = build(s), R = rng(s * 77), run = walk(m, [1, 11], steps, R, new Map(), 0.5), starts = [[16, 0], [16, 12], [0, 0], [8, 0]];
    const hunt = starts.map((q, i) => walk(m, q, steps, rng(s * 13 + i), null, 0));
    let close = 0, hit = false; for (let k = 0; k < (steps - 1) * 4 && !hit; k++) { const a = at(run, k / 4); for (const h of hunt) { const b = at(h, k / 4), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 6.5) hit = true; else if (d < 17) close++; } }
    if (hit) continue; const cells = new Set(run.map((c) => id(...c))).size, sc = cells * 1.6 + Math.min(close, 60) * 0.7; if (!best || sc > best.sc) best = { sc, m, run, hunt, seed: s };
  }
  best.at = at; return best;
}

export function walls(m) {                 // wall segments in cube units: [x, z, length along x, along z]
  const out = [];
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) { const a = r > 0 ? id(c, r - 1) : -1, b = r < ROWS ? id(c, r) : -1; if (a >= 0 && b >= 0 && (m.open.has(m.key(a, b)) || (m.room(c, r) && m.room(c, r - 1)))) continue; const p = cellPos(c, r); out.push([p[0], p[1] - PITCH / 2, 1]); }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c <= COLS; c++) { const a = c > 0 ? id(c - 1, r) : -1, b = c < COLS ? id(c, r) : -1; if (a >= 0 && b >= 0 && (m.open.has(m.key(a, b)) || (m.room(c, r) && m.room(c - 1, r)))) continue; const p = cellPos(c, r); out.push([p[0] - PITCH / 2, p[1], 0]); }
  return out;
}
