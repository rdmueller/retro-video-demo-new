// Recurring diagram parts: the TV frame, the chapter header, a code listing,
// the RAM grid, and the "line bar" that shows which instruction runs where on a scan line.
import { C, W, H, clamp, lerp, smooth, hexA } from './gfx/ink.js';
import { CL, HB } from './stage.js';

export function bezel(ink, st) {
  const a = st.bezel * st.alpha; if (a <= 0.01) return;
  const [x, y, w, h] = st.rect, r = st.radius, m = 26, c = ink.ctx;
  c.save(); c.globalAlpha = a * ink.base;
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 50; c.shadowOffsetY = 18;
  c.beginPath(); c.roundRect(x - m, y - m, w + 2 * m, h + 2 * m, r + m * 0.7); c.roundRect(x, y, w, h, r);
  const g = c.createLinearGradient(0, y - m, 0, y + h + m); g.addColorStop(0, '#1b2130'); g.addColorStop(1, '#10141d');
  c.fillStyle = g; c.fill('evenodd');
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.beginPath(); c.roundRect(x - m + 0.5, y - m + 0.5, w + 2 * m - 1, h + 2 * m - 1, r + m * 0.7); c.strokeStyle = '#2c3447'; c.lineWidth = 1.5; c.stroke();
  c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, h + 4, r + 2); c.strokeStyle = 'rgba(0,0,0,0.75)'; c.lineWidth = 4; c.stroke();
  // a hint of glass
  const gl = c.createLinearGradient(x, y, x + w * 0.5, y + h * 0.7); gl.addColorStop(0, 'rgba(255,255,255,0.055)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)');
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = gl; c.fill();
  c.restore();
}

export function header(S) {
  const ch = S.tl.chapters[S.ci], ink = S.ink, a = S.vis * 0.95;
  const n = String(ch.n).padStart(2, '0'), label = ch.label.toUpperCase();
  const wn = ink.measure(n, { size: 24, mono: true, weight: 600 }), wl = ink.measure(label, { size: 22, weight: 500, track: 2.5 });
  ink.rect(44, 44, wn + wl + 108, 48, { fill: 'rgba(8,10,16,0.66)', r: 24, alpha: a });
  ink.text(n, 64, 76, { size: 24, mono: true, weight: 600, color: C.beam, alpha: a });
  ink.line(64 + wn + 14, 68, 64 + wn + 14 + 40 * smooth((S.t - S.t0) / 0.8), 68, { color: C.faint, lw: 2, alpha: a });
  ink.text(label, 64 + wn + 68, 76, { size: 22, weight: 500, color: C.soft, alpha: a, track: 2.5 });
}

// lines of a program between a label and (inclusive) the n-th instruction after it
export function excerpt(program, from, count) {
  const rows = program.rows, out = [];
  let i = rows.findIndex((r) => r.label === from);
  if (i < 0) throw new Error(`no label ${from}`);
  let label = null;
  for (; i < rows.length && out.length < count; i++) {
    const r = rows[i];
    if (r.label && !r.dir && !/^(First|Enter)$/.test(r.label)) label = r.label;      // entry points are bookkeeping, not part of the idea
    if (!r.mn) continue;
    out.push({ n: r.n, label, mn: r.mn.toLowerCase(), op: r.op.trim(), cycles: r.cycles });
    label = null;
  }
  return out;
}

const OPCOL = [[/WSYNC/, C.cpu], [/COLU/, C.beam], [/PF[012]|CTRLPF|Shape|Pf2Ptr|Clouds|Shore|Pellets/, C.pf], [/GRP|RESP|HMP|HMOVE|NUSIZ/, C.spr]];
export const opColor = (op) => { for (const [re, col] of OPCOL) if (re.test(op)) return col; return C.soft; };

// o: { x, y, w, lines, title, active (row number), size, alpha, fresh (Set of row numbers that are new), notes: { rowNumber: text } }
export function codePanel(S, o) {
  const ink = S.ink, size = o.size || 27, lh = Math.round(size * 1.55), a = o.alpha ?? 1;
  if (a <= 0.004) return 0;
  const padT = o.title ? 62 : 22, h = padT + o.lines.length * lh + 20;
  ink.panel(o.x, o.y, o.w, h, { alpha: a });
  if (o.title) ink.text(o.title, o.x + 26, o.y + 40, { size: 20, weight: 500, color: C.dim, alpha: a, track: 2 });
  const cw = ink.measure('0', { size, mono: true }), xl = o.x + 26, xm = xl + cw * (o.labelCols ?? 7), xo = xm + cw * 4;
  o.lines.forEach((ln, i) => {
    const y = o.y + padT + i * lh, base = y + lh * 0.68, act = ln.n === o.active;
    const reveal = o.reveal === undefined ? 1 : smooth(o.reveal * (o.lines.length + 2) - i);
    const fresh = o.fresh && o.fresh.has(ln.n) ? (o.freshK ?? 1) : 0;
    if (fresh > 0) ink.rect(o.x + 10, y + 2, o.w - 20, lh - 4, { fill: hexA(C.beam, 0.10 * fresh), r: 6, alpha: a * reveal });
    if (act) {
      ink.rect(o.x + 10, y + 2, o.w - 20, lh - 4, { fill: hexA(C.cpu, 0.16), r: 6, alpha: a });
      ink.rect(o.x + 10, y + 2, 5, lh - 4, { fill: C.cpu, r: 2, alpha: a });
    }
    const al = a * reveal * (o.active !== undefined && o.active !== null && !act ? 0.72 : 1);
    if (ln.label) ink.text(ln.label, xl, base, { size, mono: true, color: C.dim, alpha: al });
    ink.text(ln.mn, xm, base, { size, mono: true, weight: act ? 600 : 500, color: C.ink, alpha: al });
    ink.text(ln.op, xo, base, { size, mono: true, color: opColor(ln.op), alpha: al });
    if (o.cycles !== false) ink.text(String(ln.cycles), o.x + o.w - 26, base, { size: size * 0.8, mono: true, color: act ? C.cpu : C.faint, align: 'right', alpha: al });
    const note = o.notes && o.notes[ln.n];
    if (note) ink.text(note, o.x + o.w - 60, base, { size: size * 0.72, color: C.dim, align: 'right', alpha: al * (o.noteK ?? 1) });
  });
  return h;
}

// 128 bytes as a 16 x 8 grid; values are shown in hex, bytes in use light up
export function ramGrid(S, x, y, ram, o = {}) {
  const ink = S.ink, cell = o.cell || 36, gap = o.gap ?? 5, a = o.alpha ?? 1, k = o.k ?? 1;
  for (let i = 0; i < 128; i++) {
    const cx = x + (i % 16) * (cell + gap), cy = y + Math.floor(i / 16) * (cell + gap);
    const ka = smooth(k * 3.2 - ((i % 16) + Math.floor(i / 16) * 1.5) / 14);
    if (ka <= 0) continue;
    const used = ram && ram[i] !== 0;
    ink.rect(cx, cy, cell, cell, { fill: used ? hexA(C.cpu, 0.22) : 'rgba(255,255,255,0.04)', r: 5, alpha: a * ka });
    ink.rect(cx + 0.5, cy + 0.5, cell - 1, cell - 1, { stroke: used ? hexA(C.cpu, 0.7) : C.faint, lw: 1, r: 5, alpha: a * ka });
    if (ram && cell >= 30) ink.text(ram[i].toString(16).toUpperCase().padStart(2, '0'), cx + cell / 2, cy + cell / 2 + 1, { size: cell * 0.36, mono: true, color: used ? C.ink : C.faint, align: 'center', base: 'middle', alpha: a * ka });
  }
  return { w: 16 * (cell + gap) - gap, h: 8 * (cell + gap) - gap };
}

export function wave(ink, x, y, period, count, amp, o = {}) {
  const pts = [], k = o.grow ?? 1, end = x + period * count * k, duty = o.duty ?? 0.5;
  for (let i = 0; i < count; i++) {
    const x0 = x + i * period, x1 = x0 + period * duty, x2 = x0 + period;
    for (const [px, py] of [[x0, y], [x0, y - amp], [x1, y - amp], [x1, y], [x2, y]]) { if (px > end) { pts.push([end, pts.length ? pts[pts.length - 1][1] : y]); i = count; break; } pts.push([px, py]); }
  }
  ink.poly(pts, { color: o.color || C.beam, lw: o.lw || 2.5, alpha: o.alpha });
}

// One scan line as a bar of 228 color clocks, with the instructions that ran during it.
// o: { x, y, w, h, program, entries: trace entries of this row (with .clock), beam: clock or null, alpha, hot: predicate, labels }
export function lineBar(S, o) {
  const ink = S.ink, a = o.alpha ?? 1; if (a <= 0.004) return;
  const px = o.w / CL, X = (c) => o.x + c * px;
  ink.rect(o.x, o.y, o.w, o.h, { fill: 'rgba(255,255,255,0.03)', r: 6, alpha: a });
  ink.rect(o.x, o.y, HB * px, o.h, { fill: 'rgba(120,140,190,0.07)', r: 6, alpha: a });
  ink.line(X(HB), o.y - 6, X(HB), o.y + o.h + 6, { color: C.faint, lw: 1.5, dash: [5, 5], alpha: a });
  const rows = o.program.rows;
  for (const e of o.entries) {
    const r = rows[e.src]; if (!r) continue;
    const c0 = e.clock, c1 = Math.min(CL, e.clock + e.cycles * 3);
    const isWait = r.mn === 'STA' && /WSYNC/.test(r.op), store = /^ST[AXY]$/.test(r.mn);
    const lit = o.beam === null || o.beam === undefined ? 1 : clamp((o.beam - c0) / 3 + 0.25, 0.25, 1);
    const hot = o.hot ? o.hot(e, r) : 0;
    const col = isWait ? C.cpu : store ? (o.storeColor ? o.storeColor(r) : C.beam) : C.cpu;
    ink.rect(X(c0) + 1, o.y + 4, (c1 - c0) * px - 2, o.h - 8, { fill: hexA(col, (store ? 0.55 : 0.22) * lit + 0.35 * hot), r: 4, alpha: a });
    if (store) ink.rect(X(c1) - 3, o.y + 2, 3, o.h - 4, { fill: col, alpha: a * lit });
    if (isWait && c1 < CL) {            // the processor sleeps until the line ends
      const lit2 = o.beam === null || o.beam === undefined ? 1 : clamp((o.beam - c1) / 3, 0.35, 1);
      const c = ink.ctx; c.save(); c.globalAlpha = a * ink.base * 0.5 * lit2; c.beginPath(); c.roundRect(X(c1) + 1, o.y + 4, (CL - c1) * px - 2, o.h - 8, 4); c.clip();
      c.strokeStyle = C.cpu; c.lineWidth = 1.5;
      for (let s = X(c1) - o.h; s < X(CL); s += 12) { c.beginPath(); c.moveTo(s, o.y + o.h); c.lineTo(s + o.h, o.y); c.stroke(); }
      c.restore();
      if (o.waitLabel && (CL - c1) * px > 160) ink.text(o.waitLabel, X((c1 + CL) / 2), o.y + o.h / 2 + 1, { size: Math.min(22, o.h * 0.42), color: C.cpu, align: 'center', base: 'middle', alpha: a * lit2 });
    }
    if (o.labels && (c1 - c0) * px > 44) ink.text(r.mn.toLowerCase(), X(c0) + 8, o.y + o.h / 2 + 1, { size: Math.min(20, o.h * 0.4), mono: true, color: C.ink, base: 'middle', alpha: a * lit });
  }
  if (o.beam !== null && o.beam !== undefined) {
    const bx = X(clamp(o.beam, 0, CL));
    ink.line(bx, o.y - 12, bx, o.y + o.h + 12, { color: C.beam, lw: 2.5, alpha: a });
    ink.circle(bx, o.y - 12, 6, { fill: C.beam, glow: C.beam, alpha: a });
  }
}

// all trace entries of one frame row, each with its clock inside the row
export function rowTrace(trace, row) {
  const out = [], a = row * CL, b = a + CL;
  for (const e of trace) {
    if (e.at >= b) break;
    if (e.at >= a) out.push({ ...e, clock: e.at - a });
  }
  return out;
}

export { W, H, lerp };
