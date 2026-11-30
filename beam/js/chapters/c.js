// Chapters 6-9: the shape of a pixel, sprites placed by timing, the whole frame, and the ending.
import { C, W, H, clamp, lerp, smooth, easeInOut, hexA, rgb } from '../gfx/ink.js';
import { R_BIG, R_LEFT, R_FULL, PIC, RASTER, CL, HB, camFit, camRaster, camLine, track, toStage, wrap, at, rowOf, wx } from '../stage.js';
import { Machine, N, PAR, TOP, LINES } from '../machine.js';
import { codePanel, excerpt, lineBar, rowTrace, ramGrid } from '../widgets.js';

const X = (st, clock) => toStage(st, wx(clock), 0)[0];
const P = (st, px, v) => toStage(st, px * PAR, v);              // picture pixel (0..159), visible line -> stage

// ------------------------------------------------------------------ 6: the shape of a pixel
function brick(regs) {            // a playfield pixel on the sun's upper left edge: the first line where the sun is 4 pixels wide per side
  for (let v = 56; v < 100; v++) { const b = regs[TOP + v].pf2; let hw = 0; for (let i = 7; i >= 0 && (b >> i) & 1; i--) hw++; if (hw >= 4) return { v, x: 80 - 4 * hw }; }
  return { v: 66, x: 64 };
}
export const pix = {
  view(S, prev) {
    const { t, M } = S;
    const st = track(t, prev, [
      { t: M('pix1.shape') + 0.4, move: 2.4, rect: R_FULL, radius: 0, bezel: 0, cam: [58 * PAR, 68, 30], blank: 0, persist: 1, spot: 0, dim: 0 },
      { t: M('pix1.wide') + 0.8, move: 0.8, dim: 0.45 },
      { t: M('pix2.brick') + 0.9, move: 0.9, dim: 0.6 },
      { t: M('pix3.tall') + 1.2, move: 1.7, cam: [30 * PAR, 172, 21], dim: 0 },
      { t: M('pix3.butthin') + 1.2, move: 1.7, cam: [80 * PAR, 141, 21] },
    ]);
    st.a = 'live'; st.b = null; st.mix = 0; st.wipe = 0; st.n = S.pic(); st.beam = -1; st.speed = 0;
    const b = brick(S.machine.live.regs);
    st.focus = [b.x * PAR, b.v, (b.x + 4) * PAR, b.v + 1];
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, m = S.machine, live = m.live, b = brick(live.regs), z = st.cam[2];
    const [bx0, by0] = P(st, b.x, b.v), [bx1, by1] = P(st, b.x + 4, b.v + 1);
    // --- one playfield pixel, measured
    const a1 = S.win('pix1.wide', M('pix3.tall') + 0.2, 0.5, 0.5);
    if (a1 > 0) {
      ink.rect(bx0, by0, bx1 - bx0, by1 - by0, { stroke: '#ffffff', lw: 3, alpha: a1, glow: '#000', blur: 8 });
      const kw = S.k('pix1.wide', 0.6), kt = S.k('pix1.thin', 0.6);
      ink.dim(bx0, by0 - 26, bx1, by0 - 26, '', { color: '#fff', tick: 10, lw: 3, alpha: a1, grow: kw });
      ink.text(L('4 color clocks', '4 Farbtakte'), (bx0 + bx1) / 2, by0 - 52, { size: 36, weight: 600, color: '#fff', align: 'center', alpha: a1 * kw, bg: true });
      ink.text(L('wide: set by the chip', 'breit: vom Chip vorgegeben'), (bx0 + bx1) / 2, by0 - 110, { size: 25, color: C.soft, align: 'center', alpha: a1 * kw, bg: true });
      ink.dim(bx0 - 26, by0, bx0 - 26, by1, '', { color: C.beam, tick: 10, lw: 3, alpha: a1, grow: kt });
      ink.text(L('1 scan line', '1 Zeile'), bx0 - 56, (by0 + by1) / 2, { size: 36, weight: 600, color: C.beam, align: 'right', base: 'middle', alpha: a1 * kt, bg: true });
      ink.text(L('thin: set by the television', 'dünn: vom Fernseher vorgegeben'), bx0 - 56, (by0 + by1) / 2 + 54, { size: 25, color: C.soft, align: 'right', base: 'middle', alpha: a1 * kt, bg: true });
      // the brick on its own
      const a2 = a1 * S.k('pix2.brick', 0.6), px = 1010, py = 640, pw = 840, ph = 360;
      if (a2 > 0) {
        ink.panel(px, py, pw, ph, { alpha: a2 });
        const col = rgb(m.pal, live.regs[TOP + b.v].colupf), bw = 4 * PAR * 70, k = easeInOut(S.lin('pix2.brick', 0.9));
        const tx = lerp(bx0, px + 50, k), ty = lerp(by0, py + 110, k), tw = lerp(bx1 - bx0, bw, k), th = lerp(by1 - by0, 70, k);
        ink.rect(tx, ty, tw, th, { fill: col, r: 3, alpha: a2 });
        ink.rect(tx + 0.5, ty + 0.5, tw - 1, th - 1, { stroke: 'rgba(255,255,255,0.6)', lw: 2, r: 3, alpha: a2 });
        ink.text(L('the natural Atari pixel', 'der typische Atari-Pixel'), px + 50, py + 68, { size: 28, color: C.soft, alpha: a2 * k });
        const ar = a2 * S.k('pix2.ratio', 0.5);
        ink.text('7 : 1', px + 50, py + 290, { size: 96, weight: 600, color: C.ink, alpha: ar });
        ink.text(L('4 color clocks × 1.7 line heights each', '4 Farbtakte × je 1,7 Zeilenhöhen'), px + 320, py + 252, { size: 24, color: C.soft, alpha: ar });
        ink.text(L('= 6.9 times as wide as tall', '= 6,9-mal so breit wie hoch'), px + 320, py + 290, { size: 24, color: C.soft, alpha: ar });
        ink.rect(px + pw - 190, py + 110, 70, 70, { stroke: C.dim, lw: 2, dash: [6, 5], r: 3, alpha: ar });
        ink.text(L('a square, for scale', 'ein Quadrat zum Vergleich'), px + pw - 155, py + 212, { size: 19, color: C.dim, align: 'center', alpha: ar });
      }
    }
    // --- chunky: rows repeated for eight lines
    const a3 = S.win(M('pix3.tall') + 0.6, M('pix3.butthin') + 0.4, 0.6, 0.5);
    if (a3 > 0) {
      for (let r = 0; r < 3; r++) {
        const [x, y0] = P(st, [24, 32, 40][r], 168 + r * 8), [, y1] = P(st, 0, 176 + r * 8);
        ink.dim(x + 26, y0 + 3, x + 26, y1 - 3, L('8 lines', '8 Zeilen'), { color: '#fff', side: -1, off: 18, size: 28, tick: 9, lw: 2.5, alpha: a3 * S.k('pix3.tall', 0.5, 0.9 + r * 0.25), grow: S.k('pix3.tall', 0.5, 0.9 + r * 0.25) });
      }
      const lines = excerpt(m.programs.sunset, 'Row', 10), notes = {};
      notes[lines[0].n] = L('one row of data ...', 'eine Reihe Daten ...'); notes[lines[4].n] = L('... shown for 8 lines', '... für 8 Zeilen');
      codePanel(S, { x: 1130, y: 150, w: 720, lines, title: L('ONE ROW OF DATA, EIGHT LINES OF PICTURE', 'EINE REIHE DATEN, ACHT ZEILEN BILD'), alpha: a3 * S.k('pix3.tall', 0.6, 1.2), notes, size: 25 });
      ink.text(L('Less data, less work: the chunky look.', 'Weniger Daten, weniger Arbeit: der klobige Look.'), 1130, 150 + 62 + 10 * 39 + 70, { size: 28, color: C.ink, alpha: a3 * S.k('pix3.blocks', 0.5), bg: true });
    }
    // --- but the finest detail is one line thin
    const a4 = S.win(M('pix3.butthin') + 0.8, S.t1 - 0.1, 0.6, 0.45);
    if (a4 > 0) {
      let n = 0;
      for (let v = 122; v < 160 && n < 4; v++) {           // single lines of the reflection
        const r = live.regs[TOP + v], up = live.regs[TOP + v - 1], dn = live.regs[TOP + v + 1];
        if (r.pf2 && r.pf2 !== up.pf2 && r.pf2 !== dn.pf2) {
          let hw = 0; for (let i = 7; i >= 0 && (r.pf2 >> i) & 1; i--) hw++;
          const [x, y0] = P(st, 80 + 4 * hw, v), [, y1] = P(st, 0, v + 1), ka = S.k('pix3.butthin', 0.5, 1.2 + n * 0.3);
          ink.dim(x + 24, y0, x + 24, y1, L('1 line', '1 Zeile'), { color: '#fff', side: -1, off: 16, size: 26, tick: 8, lw: 2.5, alpha: a4 * ka, grow: ka });
          n++; v += 4;
        }
      }
      ink.text(L('Wide because of the chip. Thin because of the television.', 'Breit wegen des Chips. Dünn wegen des Fernsehers.'), W / 2, H - 70, { size: 34, weight: 500, color: C.ink, align: 'center', alpha: a4 * S.k('pix3.butthin', 0.6, 2.4), bg: true });
    }
  },
};

// ------------------------------------------------------------------ 7: position is timing
const BAND3 = [60, 150, 1800, 330], V_BOAT = 134, DEMOS = [81, 36, 126];
const NUDGE_X = 75;
function sprPlan(S) {            // which boat position is shown, and how far the positioning line has run
  const { t, M } = S, B0 = S.machine.live.ram[1];
  const where = M('spr1.where'), strobe = M('spr2.strobe'), timing = M('spr2.timing'), coarse = M('spr2.coarse');
  if (t < where + 2.0) return { x: B0, B0 };
  if (t < strobe + 1.2) { const u = clamp((t - where - 2.0) / (strobe - where - 2.0)); return { x: Math.round(B0 + 46 * Math.sin(u * Math.PI * 2.2) * smooth(u * 4) * (1 - smooth(u * 4 - 3))), B0 }; }
  // demos: the beam runs the positioning line, the strobe fires, the boat appears
  const starts = [strobe + 1.2, timing + 0.1, timing + 1.5], lens = [timing - strobe - 1.6, 1.2, 1.2];
  let k = 0; while (k + 1 < starts.length && t >= starts[k + 1]) k++;
  if (t >= coarse) return { x: NUDGE_X, B0, demo: NUDGE_X, u: 1, prevX: DEMOS[2], nudge: true };
  return { x: DEMOS[k], B0, demo: DEMOS[k], u: clamp((t - starts[k]) / lens[k]), prevX: k === 0 ? B0 : DEMOS[k - 1] };
}
function setxLine(m, x) {        // the trace of the line on which SetX places the boat
  const shot = m.boatAt(x), prog = m.programs.sunset, rows = prog.rows;
  const hit = shot.trace.find((e) => rows[e.src] && /RESP0/.test(rows[e.src].op) && e.x === 0);
  const row = Math.floor(hit.at / CL);
  return { entries: rowTrace(shot.trace, row), strobe: hit.at - row * CL + hit.cycles * 3, row, prog };
}
export const spr = {
  view(S, prev) {
    const { t, M } = S, p = sprPlan(S), bx = (p.B0 + 3 + 4) * PAR;
    const st = track(t, prev, [
      { t: M('spr1.spr') + 0.4, move: 2.4, rect: R_FULL, radius: 0, bezel: 0, cam: [bx, V_BOAT, 44], blank: 0, persist: 1, spot: 0, dim: 0 },
      { t: M('spr1.where') + 2.3, move: 1.5, cam: [PIC.w / 2, V_BOAT - 14, 6.9] },
      { t: M('spr2.strobe') + 1.0, move: 1.5, rect: BAND3, radius: 16, cam: camLine(BAND3, V_BOAT), blank: 1 },
    ]);
    st.b = null; st.mix = 0; st.wipe = 0; st.beam = -1; st.speed = 0; st.n = S.pic();
    if (t < M('spr1.spr') - 1.5) st.a = 'live';
    else { st.a = 'aux'; st.boatX = p.demo !== undefined && p.u < 1 ? p.prevX : p.x; }
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, m = S.machine, p = sprPlan(S), z = st.cam[2];
    // --- the sprite: eight bits, one color clock each
    const a1 = S.win('spr1.spr', M('spr1.where') + 1.2, 0.6, 0.5);
    if (a1 > 0) {
      const left = p.B0 + 3, u = ((t - M('spr1.spr')) / 6) % 1, v = 127 + Math.min(13, Math.floor(u * 15)), g = m.live.regs[TOP + v].grp0;
      const [x0, y0] = P(st, left, 127), cw = PAR * z, [, yv] = P(st, 0, v);
      ink.rect(x0 - 8, yv, cw * 8 + 16, z, { stroke: C.spr, lw: 2.5, alpha: a1 });
      for (let i = 0; i < 8; i++) {
        const on = (g >> (7 - i)) & 1, cx = x0 + i * cw;
        ink.rect(cx + 4, y0 - 150, cw - 8, 56, { fill: on ? C.spr : 'rgba(20,24,34,0.85)', r: 6, alpha: a1 });
        ink.rect(cx + 4.5, y0 - 149.5, cw - 9, 55, { stroke: on ? '#fff' : C.dim, lw: 1.5, r: 6, alpha: a1 });
        ink.line(cx + cw / 2, y0 - 90, cx + cw / 2, yv - 4, { color: C.spr, lw: 1.5, dash: [4, 6], alpha: a1 * 0.7 });
      }
      ink.text('GRP0', x0 - 34, y0 - 108, { size: 40, weight: 600, mono: true, color: C.spr, align: 'right', alpha: a1, bg: true });
      ink.text(L('8 bits, one row of the sprite', '8 Bit, eine Reihe des Sprites'), x0 + 8, y0 - 176, { size: 26, color: C.ink, alpha: a1, bg: true });
      ink.dim(x0, y0 + 15 * z + 20, x0 + cw, y0 + 15 * z + 20, '', { color: '#fff', tick: 9, lw: 2.5, alpha: a1 * S.k('spr1.spr', 0.5, 1.2) });
      ink.text(L('1 color clock per bit', '1 Farbtakt pro Bit'), x0 + cw + 24, y0 + 15 * z + 30, { size: 30, weight: 500, color: '#fff', alpha: a1 * S.k('spr1.spr', 0.5, 1.2), bg: true });
    }
    // --- but where does it go?
    const a2 = S.win(M('spr1.where') + 2.0, M('spr2.strobe') + 0.5, 0.5, 0.5);
    if (a2 > 0) {
      const [bx, by] = P(st, p.x + 3 + 4, 127);
      ink.line(bx, by - 26, bx, by - 110, { color: C.spr, lw: 2.5, alpha: a2 });
      ink.text('x = ?', bx, by - 130, { size: 54, weight: 600, mono: true, color: C.spr, align: 'center', alpha: a2, bg: true });
      const an = a2 * S.k('spr1.noreg', 0.5), names = ['GRP0', 'COLUP0', 'NUSIZ0', 'REFP0'], y = H - 150;
      ink.rect(0, y - 70, W, 190, { fill: 'rgba(6,8,13,0.86)', alpha: an });
      ink.text(L('the registers of this sprite:', 'die Register dieses Sprites:'), 120, y - 14, { size: 26, color: C.soft, alpha: an });
      names.forEach((n, i) => ink.text(n, 120 + i * 230, y + 50, { size: 40, mono: true, weight: 500, color: C.spr, alpha: an * S.k('spr1.noreg', 0.4, 0.2 + i * 0.15) }));
      ink.text(L('no X.', 'kein X.'), 120 + 4 * 230 + 40, y + 50, { size: 44, weight: 600, color: C.warn, alpha: an * S.k('spr1.noreg', 0.5, 1.0) });
    }
    // --- the reset strobe: the sprite starts where the beam is
    const a3 = S.win(M('spr2.strobe') + 0.8, S.t1 - 0.1, 0.6, 0.45);
    if (a3 > 0 && p.demo !== undefined) {
      const sx = setxLine(m, p.demo), x0 = X(st, 0), x1 = X(st, CL), w = x1 - x0, bandB = BAND3[1] + BAND3[3];
      const beam = p.nudge ? CL : Math.min(sx.strobe + 6, p.u * (sx.strobe + 6) / 0.86), fired = beam >= sx.strobe;
      const lines = excerpt(sx.prog, 'SetX', 12).filter((l) => !/^(eor|asl|rts)$/.test(l.mn) && !/HMP0/.test(l.op));
      const eNow = sx.entries.filter((e) => e.clock <= beam).pop();
      codePanel(S, { x: 60, y: 690, w: 600, lines, size: 25, title: L('PLACING THE BOAT', 'DAS BOOT PLATZIEREN'), active: !fired && eNow ? eNow.src : (fired ? lines[lines.length - 1].n : null), alpha: a3 });
      lineBar(S, { x: x0, y: 560, w, h: 62, program: sx.prog, entries: sx.entries.filter((e) => e.clock + e.cycles * 3 <= sx.strobe + 1), beam: Math.min(beam, CL), alpha: a3, labels: false, storeColor: () => C.spr, waitLabel: '' });
      ink.text(L('one line, somewhere above the picture, with the beam switched off', 'eine Zeile irgendwo über dem Bild, bei abgeschaltetem Strahl'), x0, 540, { size: 21, color: C.dim, alpha: a3 });
      // each pass of the loop: 5 cycles, 15 pixels
      const ac = a3 * S.k('spr2.coarse', 0.5);
      for (let k = 0; 72 + 15 * k < CL; k++) { const xx = x0 + (72 + 15 * k) / CL * w; ink.line(xx, 626, xx, 646, { color: C.cpu, lw: 2, alpha: ac }); }
      // the strobe
      if (fired) {
        const xs = x0 + sx.strobe / CL * w, flash = clamp(1 - (p.u - 0.86) / 0.14) * (p.nudge ? 0 : 1), [, yb] = P(st, 0, 127);
        ink.line(xs, 556, xs, yb - 4, { color: C.spr, lw: 3, alpha: a3 });
        ink.circle(xs, 556, 9 + flash * 16, { fill: C.spr, glow: C.spr, blur: 30, alpha: a3 });
        ink.text('RESP0', xs + 16, bandB + 44, { size: 28, mono: true, weight: 600, color: C.spr, alpha: a3 });
      }
      const tx = 720, ty = 720;
      ink.text(L('Position is a matter of timing.', 'Position ist eine Frage des Timings.'), tx, ty + 30, { size: 40, weight: 600, color: C.ink, alpha: a3 * S.k('spr2.timing', 0.5) });
      ink.text(L('The loop counts the beam across the screen:', 'Die Schleife zählt den Strahl über den Bildschirm:'), tx, ty + 96, { size: 27, color: C.soft, alpha: ac });
      ink.text(L('5 cycles per pass = 15 pixels.', '5 Takte pro Durchlauf = 15 Pixel.'), tx, ty + 134, { size: 27, color: C.cpu, alpha: ac });
      // the fine adjustment
      const an = a3 * S.k('spr2.nudge', 0.5);
      if (an > 0) {
        const coarseX = sx.strobe - HB + 5, fine = NUDGE_X + 3, [gx, gy] = P(st, coarseX, 127), [fx] = P(st, fine, 127), bw = 8 * PAR * z, k = easeInOut(S.lin('spr2.nudge', 0.9, 0.3));
        ink.rect(gx, gy, bw, 14 * z, { stroke: C.spr, lw: 2, dash: [5, 4], alpha: an });
        ink.arrow(gx + bw / 2, gy - 16, lerp(gx, fx, k) + bw / 2 - (k > 0.9 ? 0 : 0), gy - 16, { color: '#fff', lw: 3, head: 12, alpha: an * (Math.abs(fx - gx) > 4 ? 1 : 0) });
        ink.text(L(`HMP0 + HMOVE: ${coarseX - fine} pixels to the left`, `HMP0 + HMOVE: ${coarseX - fine} Pixel nach links`), tx, ty + 200, { size: 30, weight: 500, color: C.spr, alpha: an });
        ink.text(L('The remainder of the count becomes the fine adjustment.', 'Der Rest der Zählung wird zur Feinjustierung.'), tx, ty + 240, { size: 25, color: C.soft, alpha: an * S.k('spr2.nudge', 0.5, 0.8) });
      }
    }
  },
};

// ------------------------------------------------------------------ 8: the whole frame
const R_FRM = [50, 130, 1040, 860];
const PARTS = [
  { id: 'vsync', rows: [0, 3], color: C.beam, en: 'VERTICAL SYNC', de: 'VERTIKALE SYNCHRONISATION', n: 3, code: ['sta VSYNC', 'sta WSYNC  × 3'] },
  { id: 'vblank', rows: [3, 40], color: C.cpu, en: 'BLANKING', de: 'AUSTASTLÜCKE', n: 37, code: ['sta TIM64T', 'jsr Logic'] },
  { id: 'vis', rows: [40, 232], color: '#ffffff', en: 'PICTURE', de: 'BILD', n: 192, code: ['Line: … sta WSYNC', 'bne Line  × 192'] },
  { id: 'over', rows: [232, 262], color: '#aab4d0', en: 'OVERSCAN', de: 'OVERSCAN', n: 30, code: ['sta WSYNC', 'bne Over  × 30'] },
];
export const frm = {
  view(S, prev) {
    const { t, M } = S, f0 = M('frm1.frame');
    const st = track(t, prev, [
      { t: f0 + 0.5, move: 2.4, rect: R_FRM, radius: 18, bezel: 0, cam: camRaster(R_FRM, 46), blank: 1, persist: 1, spot: 0, dim: 0 },
      { t: f0 + 2.0, move: 1.2, persist: 0.5, spot: 1, tau: CL * 50, ghost: 0.5 },
    ]);
    st.wipe = 0; st.n = S.pic(); st.views = [];
    const k = smooth((t - S.t0 - 0.2) / 1.2);                 // the big boat gives way to the sunset
    if (k < 1) { st.a = 'bn_big'; st.b = 'live'; st.mix = k; } else { st.a = 'live'; st.b = null; st.mix = 0; }
    st.speed = N / 6; st.beam = t > f0 + 0.6 ? wrap((t - f0 - 0.6) * st.speed) : -1;
    if (st.beam < 0) st.speed = 0;
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, row = st.beam >= 0 ? Math.floor(st.beam / CL) : -1;
    const xr = X(st, CL) + 26, x0 = X(st, 0), w = X(st, CL) - x0, a = S.win('frm1.frame', S.t1 - 0.1, 0.6, 0.45);
    if (a <= 0) return;
    const cx = 1150, cw = 700, ch = 150, gap = 22, y0 = 170;
    PARTS.forEach((p, i) => {
      const ka = a * S.k(`frm1.${p.id}`, 0.5), [, ya] = toStage(st, 0, p.rows[0] - TOP), [, yb] = toStage(st, 0, p.rows[1] - TOP), act = row >= p.rows[0] && row < p.rows[1];
      const cy = y0 + i * (ch + gap);
      ink.rect(x0, ya, w, yb - ya, { stroke: p.color, lw: act ? 3 : 1.5, alpha: ka * (act ? 1 : 0.6) });
      ink.line(xr - 12, ya + 1, xr - 12, yb - 1, { color: p.color, lw: 4, alpha: ka });
      ink.poly([[xr - 10, (ya + yb) / 2], [xr + 40, (ya + yb) / 2], [cx - 40, cy + ch / 2], [cx - 6, cy + ch / 2]], { color: p.color, lw: 2, alpha: ka * 0.8 });
      ink.panel(cx, cy, cw, ch, { alpha: ka, stroke: act ? p.color : C.line });
      ink.rect(cx, cy + 12, 6, ch - 24, { fill: p.color, r: 3, alpha: ka });
      ink.text(L(p.en, p.de), cx + 30, cy + 48, { size: 24, weight: 600, color: p.color, alpha: ka, track: 2 });
      ink.text(String(p.n), cx + cw - 150, cy + 100, { size: 76, weight: 600, color: C.ink, align: 'right', alpha: ka });
      ink.text(L('lines', 'Zeilen'), cx + cw - 134, cy + 100, { size: 28, color: C.soft, alpha: ka });
      p.code.forEach((c, k) => ink.text(c, cx + 30, cy + 88 + k * 32, { size: 22, mono: true, color: act ? C.ink : C.dim, alpha: ka }));
    });
    const ac = a * S.k('frm1.count', 0.5), ty = y0 + 4 * (ch + gap) + 44;
    ink.text('= 262', cx + 30, ty, { size: 50, weight: 600, color: C.ink, alpha: ac });
    ink.text(L('lines, counted by the program itself', 'Zeilen, vom Programm selbst gezählt'), cx + 196, ty - 4, { size: 26, color: C.soft, alpha: ac });
    // the game has to fit into the gaps
    const ag = a * S.k('frm2.logic', 0.6);
    if (ag > 0) {
      const pulse = 0.5 + 0.5 * Math.sin((t - M('frm2.logic')) * 3.2);
      for (const p of [PARTS[1], PARTS[3]]) { const [, ya] = toStage(st, 0, p.rows[0] - TOP), [, yb] = toStage(st, 0, p.rows[1] - TOP); ink.rect(x0, ya, w, yb - ya, { fill: hexA(C.cpu, 0.16 + 0.12 * pulse), alpha: ag * S.k('frm2.gaps', 0.5, -0.4) }); }
      ink.rect(x0, H - 106, w, 78, { fill: 'rgba(8,10,16,0.9)', r: 12, alpha: ag });
      ink.text(L('The game itself runs here: about 5,000 cycles per picture.', 'Das Spiel selbst läuft hier: etwa 5.000 Takte pro Bild.'), x0 + w / 2, H - 56, { size: 28, weight: 500, color: C.cpu, align: 'center', alpha: ag * S.k('frm2.gaps', 0.5) });
    }
  },
};

// ------------------------------------------------------------------ 9: one line at a time
const SWEEP = CL * 34;
export const end = {
  view(S, prev) {
    const { t, M } = S, perf = M('end1.perf'), fin = M('end');
    const st = track(t, prev, [
      { t: M('end1.all') + 0.3, move: 2.4, rect: R_BIG, cam: camFit(R_BIG), radius: 26, bezel: 1, blank: 0, persist: 1, spot: 0, dim: 0, ghost: 0 },
      { t: M('end1.noimg') + 1.0, move: 1.0, rect: R_LEFT, cam: camFit(R_LEFT) },
      { t: M('end1.again') + 1.3, move: 1.1, rect: R_BIG, cam: camFit(R_BIG) },
      { t: perf + 1.8, move: 1.5, persist: 0, spot: 1, ghost: 0.04, tau: CL * 16 },
      { t: fin + 3.6, move: 1.6, alpha: 0 },
    ]);
    st.wipe = 0; st.n = S.pic(); st.views = [];
    const k = smooth((t - S.t0 - 0.2) / 1.2);                 // the maze game gives way to the sunset
    if (k < 1) { st.a = 'maze'; st.b = 'live'; st.mix = k; } else { st.a = 'live'; st.b = null; st.mix = 0; }
    st.beam = t >= perf ? wrap(at(rowOf(0), 0) + (t - perf) * SWEEP) : -1; st.speed = t >= perf ? SWEEP : 0;
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, [rx, ry, rw, rh] = st.rect, cx = rx + rw / 2, live = S.machine.live;
    // sixty times a second, 192 lines, 76 cycles each
    const a1 = S.win('end1.all', M('end1.noimg') + 0.4, 0.5, 0.5), y = ry + rh + 92;
    const part = (s, sub, x, cue) => { const k = S.k(cue, 0.4); ink.text(s, x, y, { size: 64, weight: 600, mono: true, color: C.ink, align: 'center', alpha: a1 * k }); ink.text(sub, x, y + 38, { size: 22, color: C.soft, align: 'center', alpha: a1 * k }); };
    part('60', L('pictures a second', 'Bilder pro Sekunde'), cx - 330, 'end1.all');
    ink.text('×', cx - 165, y - 6, { size: 44, color: C.dim, align: 'center', alpha: a1 * S.k('end1.l192', 0.4) });
    part('192', L('lines', 'Zeilen'), cx, 'end1.l192');
    ink.text('×', cx + 165, y - 6, { size: 44, color: C.dim, align: 'center', alpha: a1 * S.k('end1.c76', 0.4) });
    part('76', L('cycles', 'Prozessortakte'), cx + 330, 'end1.c76');
    // and nowhere a picture: this is everything the machine remembers
    const a2 = S.win('end1.noimg', M('end1.again') + 0.4, 0.5, 0.6), X0 = 1150;
    if (a2 > 0) {
      const used = live.ram.reduce((n, v) => n + (v ? 1 : 0), 0);
      ink.text(L('Everything the machine remembers:', 'Alles, was die Maschine sich merkt:'), X0, 262, { size: 30, color: C.soft, alpha: a2 * S.k('end1.noimg', 0.5, 0.3) });
      ramGrid(S, X0, 300, live.ram, { k: S.lin('end1.noimg', 1.0, 0.3), alpha: a2 });
      ink.text(L(`128 bytes · ${used} in use · no picture`, `128 Byte · ${used} belegt · kein Bild`), X0, 676, { size: 28, mono: true, color: C.cpu, alpha: a2 * S.k('end1.noimg', 0.5, 1.2) });
    }
  },
};
