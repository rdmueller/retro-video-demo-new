// The red thread: one cord that runs through every scene. A scene only says where it lies;
// the engine moves it from one scene's shape to the next.
export const N = 200;

export const line = (...p) => { const out = []; for (let i = 0; i < p.length; i += 2) out.push([p[i], p[i + 1]]); return out; };

// a smooth curve through the given points (Catmull-Rom)
export function curve(P, per = 16) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t, f = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(P[P.length - 1]);
  return out;
}

// the same line as N points at equal distances
export function resample(P, n = N) {
  if (P.length < 2) return Array.from({ length: n }, () => [...(P[0] || [0, 0])]);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = L[L.length - 1] || 1, out = []; let j = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * total; while (j < L.length - 2 && L[j + 1] < d) j++;
    const f = Math.min(1, Math.max(0, (d - L[j]) / ((L[j + 1] - L[j]) || 1)));
    out.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]);
  }
  return out;
}

// the first f (0..1) of a line, for a cord that is being drawn out
export function part(P, f) { const R = resample(P, 160), k = Math.max(2, Math.ceil(f * 159) + 1); return R.slice(0, k); }

export const mix = (A, B, f) => A.map((a, i) => [a[0] + (B[i][0] - a[0]) * f, a[1] + (B[i][1] - a[1]) * f]);

// a line that leaves the 16:9 stage runs on to the edge of the window: its last stretch, turned by half a turn
export function runOn(P, ex, ey) {
  if (ex + ey < 1) return P; const off = ([x, y]) => x < -15 || x > 1615 || y < -15 || y > 915, need = ex + ey + 60;
  const more = (Q) => { const [a, b] = Q[0], out = []; if (off(Q[0])) for (let i = 1; i < Q.length; i++) { const p = [2 * a - Q[i][0], 2 * b - Q[i][1]]; out.push(p); if (Math.hypot(p[0] - a, p[1] - b) > need) break; } return out; };
  const head = more(P), tail = more([...P].reverse()); return head.length || tail.length ? [...head.reverse(), ...P, ...tail] : P;
}

export function drawCord(g, P, { w = 9, color, shade, alpha = 1, halo, ex = 0, ey = 0 }) {
  if (alpha <= 0.003 || w <= 0.05) return;
  g.save(); g.globalAlpha = alpha; g.lineJoin = g.lineCap = 'round';
  const path = () => { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.lineTo(P[P.length - 1][0], P[P.length - 1][1]); };
  if (halo) { path(); g.strokeStyle = halo; g.lineWidth = w + 9; g.stroke(); }          // where it crosses something of its own colour
  path(); g.strokeStyle = color; g.lineWidth = w; g.stroke();
  // the strands of the cord: short slanted lines along it
  if (w > 3) {
    g.strokeStyle = shade; g.lineWidth = Math.max(1, w * 0.17); g.lineCap = 'butt'; g.beginPath();
    const step = w * 0.82; let left = step * 0.5;
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1], [x1, y1] = P[i], d = Math.hypot(x1 - x0, y1 - y0); if (d < 1e-6) continue;
      const tx = (x1 - x0) / d, ty = (y1 - y0) / d; let s = left;
      while (s < d) { const x = x0 + tx * s, y = y0 + ty * s, a = w * 0.46, b = w * 0.34; if (x > -20 - ex && x < 1620 + ex && y > -20 - ey && y < 920 + ey) { g.moveTo(x - ty * a - tx * b, y + tx * a - ty * b); g.lineTo(x + ty * a + tx * b, y - tx * a + ty * b); } s += step; }
      left = s - d;
    }
    g.stroke();
  }
  g.restore();
}
