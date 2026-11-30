// Chapters 3-5: the color clock and the playfield, the program that paints, and 76 cycles.
import { C, W, H, clamp, lerp, smooth, easeInOut, hexA, rgb } from '../gfx/ink.js';
import { R_LEFT, R_FULL, PIC, RASTER, CL, HB, camFit, camLine, track, toStage, beamPath, wrap, at, rowOf, wx } from '../stage.js';
import { Machine, N, PAR, TOP } from '../machine.js';
import { codePanel, excerpt, lineBar, rowTrace, wave } from '../widgets.js';

const BAND = [60, 150, 1800, 420];
const X = (st, clock) => toStage(st, wx(clock), 0)[0];          // stage x of a color clock
const pfBits = (r) => {                                          // the 20 playfield bits in screen order
  const b = [];
  for (let i = 4; i < 8; i++) b.push((r.pf0 >> i) & 1);
  for (let i = 7; i >= 0; i--) b.push((r.pf1 >> i) & 1);
  for (let i = 0; i < 8; i++) b.push((r.pf2 >> i) & 1);
  return b;
};

// ------------------------------------------------------------------ 3: 160 color clocks
const V_CLK = 75;
export const clk = {
  view(S, prev) {
    const { t, M } = S, c0 = M('clk1.clock'), tk = M('clk2.ticks');
    const st = track(t, prev, [
      { t: c0 + 0.2, move: 2.2, rect: BAND, radius: 16, bezel: 0, cam: [wx(HB + 52), V_CLK + 0.5, 44], blank: 1, persist: 1, spot: 1 },
      { t: tk + 1.0, move: 1.7, cam: camLine(BAND, V_CLK), dim: 0.55 },
    ]);
    st.a = 'live'; st.n = S.pic(); st.speed = 0;
    st.focus = [RASTER.x0, V_CLK, RASTER.x1, V_CLK + 1];
    const row = rowOf(V_CLK);
    if (t < tk + 0.4) st.beam = at(row, HB + 41 + ((Math.max(0, t - c0) * 3.2) % 22));           // creeping, tick by tick
    else st.beam = at(row, clamp((t - tk - 0.9) / 4.6) * 227.9);                                 // one pass across the whole line
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, live = S.machine.live, pal = S.machine.pal, reg = live.regs[rowOf(V_CLK)];
    const px = st.cam[2] * PAR, bc = st.beam % CL, bx = X(st, bc), bandB = BAND[1] + BAND[3];
    const kWide = S.k('clk2.ticks', 1.4, -0.5);

    // --- the color clock, one tick per pixel
    const aW = S.win('clk1.clock', M('clk2.ticks') + 0.3, 0.6, 0.6);
    if (aW > 0) {
      const cA = Math.floor((BAND[0] - X(st, 0)) / px) + 1, cB = Math.floor((BAND[0] + BAND[2] - X(st, 0)) / px);
      for (let c = cA; c <= cB; c++) ink.line(X(st, c), bandB + 6, X(st, c), 690, { color: C.beam, lw: 1, dash: [3, 6], alpha: aW * 0.5 });
      wave(ink, X(st, cA), 760, px, cB - cA, 62, { color: C.beam, lw: 3, alpha: aW, grow: S.lin('clk1.clock', 1.2, 0.2) });
      ink.circle(bx, 760 - (((bc % 1) < 0.5) ? 62 : 0), 8, { fill: '#fff', glow: C.beam, alpha: aW });
      ink.text(L('color clock', 'Farbtakt'), 60, 842, { size: 34, weight: 600, color: C.beam, alpha: aW });
      ink.text('3.579545 MHz', 60, 884, { size: 28, mono: true, color: C.soft, alpha: aW });
      ink.text(L('one tick, one pixel', 'ein Takt, ein Pixel'), 60, 644, { size: 24, color: C.soft, alpha: aW * S.k('clk1.clock', 0.5, 1.2) });
      // why this frequency: one crystal, two jobs
      const aQ = aW * S.k('clk1.why358', 0.6), qx = 760, qy = 900;
      ink.rect(qx, qy - 26, 84, 52, { stroke: C.soft, lw: 2.5, r: 8, alpha: aQ });
      ink.line(qx + 28, qy - 14, qx + 28, qy + 14, { color: C.soft, lw: 3, alpha: aQ }); ink.line(qx + 56, qy - 14, qx + 56, qy + 14, { color: C.soft, lw: 3, alpha: aQ });
      ink.rect(qx + 34, qy - 18, 16, 36, { stroke: C.soft, lw: 2, alpha: aQ });
      ink.text(L('one crystal', 'ein Quarz'), qx + 42, qy + 60, { size: 22, color: C.dim, align: 'center', alpha: aQ });
      ink.arrow(qx + 100, qy - 10, qx + 250, qy - 44, { color: C.beam, lw: 2.5, alpha: aQ, grow: S.lin('clk1.why358', 0.6, 0.3) });
      ink.arrow(qx + 100, qy + 10, qx + 250, qy + 44, { color: C.beam, lw: 2.5, alpha: aQ, grow: S.lin('clk1.why358', 0.6, 0.6) });
      ink.text(L('the pixel clock of the TIA', 'der Pixeltakt des TIA'), qx + 270, qy - 38, { size: 26, color: C.ink, alpha: aQ * S.k('clk1.why358', 0.4, 0.5) });
      ink.text(L('the color carrier of the television', 'der Farbträger des Fernsehers'), qx + 270, qy + 54, { size: 26, color: C.ink, alpha: aQ * S.k('clk1.why358', 0.4, 0.8) });
    }

    // --- the whole line: 68 clocks of blanking, 160 of picture
    const aR = S.win(M('clk2.ticks') + 0.6, S.t1 - 0.1, 0.6, 0.45);
    if (aR > 0) {
      const x0 = X(st, 0), xh = X(st, HB), x1 = X(st, CL), y = 606;
      ink.rect(x0, y, xh - x0, 34, { fill: 'rgba(120,140,190,0.12)', r: 5, alpha: aR });
      ink.rect(xh, y, x1 - xh, 34, { fill: hexA(C.beam, 0.10), r: 5, alpha: aR });
      ink.rect(xh + 0.5, y + 0.5, x1 - xh - 1, 33, { stroke: hexA(C.beam, 0.7), lw: 1.5, r: 5, alpha: aR });
      for (let c = 0; c <= 160; c += 10) { const x = X(st, HB + c); ink.line(x, y + (c % 40 ? 22 : 12), x, y + 34, { color: C.beam, lw: 1.5, alpha: aR * 0.8 }); }
      ink.text(L('68 · beam off', '68 · Strahl aus'), (x0 + xh) / 2, y + 24, { size: 20, color: C.dim, align: 'center', alpha: aR });
      const count = clamp(Math.floor(bc - HB), 0, 160), counting = t < M('clk2.res') + 0.3;
      ink.line(bx, bandB + 4, bx, y + 40, { color: C.beam, lw: 2, alpha: aR * (counting ? 1 : 0) });
      ink.text(String(count), clamp(bx, xh + 30, x1 - 30), y + 84, { size: 40, mono: true, weight: 600, color: C.beam, align: 'center', alpha: aR * (counting && bc > HB ? 1 : 0) });
      const aRes = aR * S.k('clk2.res', 0.5) * (1 - S.k('clk3.pf', 0.5));
      ink.text('160', (xh + x1) / 2 - 16, y + 122, { size: 92, weight: 600, color: C.beam, align: 'right', alpha: aRes });
      ink.text(L('color clocks of picture', 'Farbtakte Bild'), (xh + x1) / 2 + 8, y + 92, { size: 30, color: C.ink, alpha: aRes });
      ink.text(L('= at most 160 changes per line', '= höchstens 160 Wechsel pro Zeile'), (xh + x1) / 2 + 8, y + 128, { size: 24, color: C.soft, alpha: aRes });
      ink.text(L('The horizontal resolution: fixed in silicon.', 'Die waagerechte Auflösung: festgelegt in Silizium.'), (xh + x1) / 2, y + 210, { size: 30, color: C.ink, align: 'center', alpha: aRes * S.k('clk2.silicon', 0.6) });

      // --- the playfield: 20 bits for half a line
      const aP = aR * S.k('clk3.pf', 0.6);
      if (aP > 0) {
        const bits = pfBits(reg), cw = 4 * px, kBits = S.lin('clk3.bits', 1.4), kMir = S.k('clk3.mirror', 1.0), kFlip = easeInOut(S.lin('clk3.flip', 1.0));
        const sy = 690, cy = 748, col = rgb(pal, reg.colupf), bk = rgb(pal, reg.colubk);
        const cell = (i, x, a, ghost) => {
          ink.rect(x + 1.5, cy, cw - 3, 34, { fill: bits[i] ? C.pf : 'rgba(255,255,255,0.05)', r: 4, alpha: a * (ghost ? 0.75 : 1) });
          ink.rect(x + 2, cy + 0.5, cw - 4, 33, { stroke: bits[i] ? 'rgba(255,255,255,0.4)' : C.faint, lw: 1, r: 4, alpha: a });
          ink.rect(x, sy, cw + 0.5, 26, { fill: bits[i] ? col : bk, alpha: a });
        };
        for (let i = 0; i < 20; i++) cell(i, xh + i * cw, aP * smooth(kBits * 22 - i), false);
        for (let i = 0; i < 20; i++) {           // the right half: first a copy, then flipped into a mirror image
          const pos = lerp(20 + i, 39 - i, kFlip), lift = Math.sin(Math.PI * kFlip) * (i - 9.5) * 2.2;
          if (kMir > 0) { ink.ctx.save(); ink.ctx.translate(0, lift); cell(i, xh + pos * cw, aP * smooth(kMir * 22 - i), true); ink.ctx.restore(); }
        }
        const grp = (name, a, b) => { const xa = xh + a * cw, xb = xh + b * cw; ink.dim(xa + 3, cy + 54, xb - 3, cy + 54, name, { color: C.pf, side: 1, off: 14, size: 22, mono: true, tick: 6, alpha: aP * S.k('clk3.bits', 0.5), grow: S.k('clk3.bits', 0.6) }); };
        grp('PF0', 0, 4); grp('PF1', 4, 12); grp('PF2', 12, 20);
        ink.text(L('playfield', 'Playfield'), x0, cy + 26, { size: 30, weight: 600, color: C.pf, alpha: aP });
        ink.text(L('20 bits', '20 Bit'), x0, cy + 60, { size: 24, color: C.soft, alpha: aP });
        const aF = aP * S.k('clk3.four', 0.5), fi = 13;
        ink.dim(xh + fi * cw, sy - 16, xh + (fi + 1) * cw, sy - 16, '', { color: '#ffffff', tick: 7, alpha: aF, grow: S.k('clk3.four', 0.5) });
        ink.text(L('1 bit = 4 color clocks', '1 Bit = 4 Farbtakte'), xh + (fi + 0.5) * cw, sy - 30, { size: 24, weight: 500, color: '#fff', align: 'center', alpha: aF, shadow: '#000', blur: 10 });
        const cx2 = xh + 30 * cw;
        ink.text(kFlip > 0.5 ? L('mirror image', 'Spiegelbild') : L('copy', 'Kopie'), cx2, cy + 96, { size: 28, weight: 600, color: C.ink, align: 'center', alpha: aP * kMir * Math.abs(2 * kFlip - 1) });
        ink.text(L('one switch decides: CTRLPF, bit 0', 'ein Schalter entscheidet: CTRLPF, Bit 0'), cx2, cy + 130, { size: 21, color: C.dim, align: 'center', alpha: aP * S.k('clk3.flip', 0.5, 0.8) });
      }
    }
  },
};

// ------------------------------------------------------------------ 4: the program paints
const CODE = [1130, 190, 720], BAR_Y = 944, CRAWL = 60;
const linesWhere = (program, test, count) => {
  const rows = program.rows, out = []; let i = rows.findIndex(test), label = null;
  for (; i >= 0 && i < rows.length && out.length < count; i++) { const r = rows[i]; if (r.label && !r.dir) label = r.label; if (!r.mn) continue; out.push({ n: r.n, label, mn: r.mn.toLowerCase(), op: r.op.trim(), cycles: r.cycles }); label = null; }
  return out;
};
function prgBeam(S) {
  const { t, M } = S, K = M('prg3.kernel'), then = M('prg3.then'), e3 = M('prg3.end'), R = M('prg4.rainbow');
  if (t < K) return null;
  if (t < R) {
    const slowStart = at(rowOf(60), 0) - (then - (K + 0.9)) * CRAWL;          // so that a new line starts exactly on "then"
    const legs = [[K, K + 0.9, (slowStart - at(rowOf(0), 0)) / 0.9], [K + 0.9, e3, CRAWL], [e3, e3 + 1.0, CRAWL, CL * 60], [e3 + 1.0, e3 + 20, CL * 60]];
    const b = beamPath(t, at(rowOf(0), 0), legs);
    return { beam: b, speed: (beamPath(t + 0.01, at(rowOf(0), 0), legs) - b) / 0.01, pass: 'shape', done: b >= N - 1 };
  }
  const b = at(rowOf(0), 0) + (t - R) * CL * 64;
  return { beam: b, speed: CL * 64, pass: 'colour', done: b >= at(rowOf(192), 0) };
}

export const prg = {
  view(S, prev) {
    const { t, M } = S, s0 = M('prg1.stripes');
    const st = track(t, prev, [{ t: s0 + 0.3, move: 2.2, rect: R_LEFT, cam: camFit(R_LEFT), radius: 22, bezel: 1, blank: 0, dim: 0, persist: 1, spot: 0 }]);
    st.n = S.pic(); st.beam = -1; st.speed = 0; st.mix = 0; st.wipe = 0; st.b = null;
    const b = prgBeam(S);
    if (t < s0 + 0.5) { st.a = 'live'; st.b = 'stripes'; st.mix = smooth((t - (s0 - 0.5)) / 1.0); }
    else if (!b) st.a = 'stripes';
    else if (b.pass === 'shape') {
      if (b.done) st.a = 'shape'; else { st.a = 'stripes'; st.b = 'shape'; st.wipe = 1; st.beam = b.beam; st.spot = 1; st.speed = b.speed; st.persist = 0.999; }
    } else if (b.done) st.a = 'colour';
    else { st.a = 'shape'; st.b = 'colour'; st.wipe = 1; st.beam = b.beam; st.spot = 1; st.speed = 0; }
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, m = S.machine, [cx, cy, cw] = CODE;
    const b = prgBeam(S), K = M('prg3.kernel'), R = M('prg4.rainbow');
    const [rx, ry, rw, rh] = st.rect;

    // --- 1: load once, then nothing
    const a1 = S.win(M('prg1.stripes') - 0.2, K + 0.3, 0.6, 0.5);
    if (a1 > 0) {
      const prog = m.programs.stripes, lines = [...linesWhere(prog, (r) => /%01101100/.test(r.op), 4), ...excerpt(prog, 'Line', 3)];
      const loop = lines.slice(4), active = t > M('prg1.stripes') + 2.2 ? loop[Math.floor((t * 7) % 3)].n : null;
      codePanel(S, { x: cx, y: cy, w: cw, lines, title: L('LOAD THE REGISTERS ONCE ...', 'REGISTER EINMAL LADEN ...'), active, alpha: a1, reveal: S.lin('prg1.stripes', 1.2, -0.2) });
      ink.text(L('... and then only wait, line after line.', '... und dann nur noch warten, Zeile für Zeile.'), cx + 26, cy + 62 + 7 * 42 + 56, { size: 24, color: C.soft, alpha: a1 * S.k('prg1.same', 0.5) });
      ink.text(L('Every line is the same.', 'Jede Zeile ist gleich.'), rx + rw / 2, ry + rh + 84, { size: 30, color: C.ink, align: 'center', alpha: a1 * S.k('prg1.same', 0.5) * (1 - S.k('prg2.change', 0.4)) });
      // what a picture needs: new values before every line
      const a2 = a1 * S.k('prg2.change', 0.5);
      if (a2 > 0) {
        for (let v = 4; v < 192; v += 8) { const y = toStage(st, 0, v)[1], ka = smooth(S.lin('prg2.change', 1.2) * 28 - v / 8); ink.poly([[rx - 30, y - 6], [rx - 16, y], [rx - 30, y + 6]], { fill: C.beam, close: true, color: null, alpha: a2 * ka }); }
        ink.text(L('new register values, before every line', 'neue Registerwerte, vor jeder Zeile'), rx + rw / 2, ry + rh + 84, { size: 30, color: C.beam, align: 'center', alpha: a2 });
        const a3 = a1 * S.k('prg2.cpu', 0.5), py = cy + 62 + 7 * 42 + 130;
        ink.panel(cx, py, cw, 150, { alpha: a3, stroke: hexA(C.cpu, 0.6) });
        ink.text('6507', cx + 36, py + 92, { size: 60, weight: 600, mono: true, color: C.cpu, alpha: a3 });
        ink.text(L('the processor', 'der Prozessor'), cx + 230, py + 66, { size: 30, color: C.ink, alpha: a3 });
        ink.text(L('1.19 MHz · it also runs the game', '1,19 MHz · er rechnet auch das Spiel'), cx + 230, py + 106, { size: 23, color: C.dim, alpha: a3 });
      }
    }

    // --- 3: the loop that runs in step with the beam
    const a3 = S.win(K - 0.1, R + 0.4, 0.6, 0.5);
    if (a3 > 0 && b) {
      const prog = m.programs.shape, shot = m.shots.shape, lines = excerpt(prog, 'Line', 5);
      const crawling = b.speed < CRAWL * 1.5, bw = wrap(b.beam), row = Math.floor(bw / CL), bc = bw - row * CL;
      const e = shot.trace[Machine.instrAt(shot.trace, bw)], inLoop = lines.some((l) => l.n === e.src);
      const notes = {}; notes[lines[0].n] = L('wait for the beam', 'auf den Strahl warten'); notes[lines[1].n] = L("fetch this line's bits", 'Bits dieser Zeile holen'); notes[lines[2].n] = L('hand them to the TIA', 'an den TIA geben');
      const h = codePanel(S, { x: cx, y: cy, w: cw, lines, title: L('THE KERNEL: ONE PASS PER LINE', 'DER KERNEL: EIN DURCHLAUF PRO ZEILE'), active: crawling && inLoop ? e.src : null, alpha: a3, notes, noteK: S.k('prg3.kernel', 0.6, 1.0), reveal: S.lin('prg3.kernel', 0.9) });
      // WSYNC explained
      const aw = a3 * S.k('prg3.wsync', 0.5), wy0 = cy + h + 34;
      ink.panel(cx, wy0, cw, 150, { alpha: aw, stroke: hexA(C.cpu, 0.6) });
      ink.text('WSYNC', cx + 30, wy0 + 60, { size: 40, weight: 600, mono: true, color: C.cpu, alpha: aw });
      ink.text(L('"wait for sync"', '„wait for sync"'), cx + 200, wy0 + 56, { size: 24, color: C.dim, alpha: aw });
      ink.text(L('Writing here stops the processor', 'Ein Schreibzugriff hält den Prozessor an,'), cx + 30, wy0 + 100, { size: 24, color: C.ink, alpha: aw });
      ink.text(L('until the beam starts the next line.', 'bis der Strahl die nächste Zeile beginnt.'), cx + 30, wy0 + 132, { size: 24, color: C.ink, alpha: aw });
      // the line as a bar: where the instructions fall
      const ab = a3 * S.k('prg3.kernel', 0.6, 0.8) * (crawling ? 1 : clamp(1 - (t - M('prg3.end')) / 0.8));
      lineBar(S, { x: rx, y: BAR_Y, w: rw, h: 56, program: prog, entries: rowTrace(shot.trace, row), beam: bc, alpha: ab, labels: true, waitLabel: L('processor waits', 'Prozessor wartet'), storeColor: () => C.pf });
      ink.text(L('beam off', 'Strahl aus'), rx + (HB / CL) * rw / 2, BAR_Y + 84, { size: 20, color: C.dim, align: 'center', alpha: ab });
      ink.text(L('beam paints this line', 'Strahl malt diese Zeile'), rx + ((HB + CL) / 2 / CL) * rw, BAR_Y + 84, { size: 20, color: C.beam, align: 'center', alpha: ab });
    }

    // --- 4: one more register per line: color for free
    const a4 = S.win(R - 0.5, S.t1 - 0.1, 0.6, 0.45);
    if (a4 > 0) {
      const prog = m.programs.colour, lines = excerpt(prog, 'Line', 9), fresh = new Set(lines.slice(1, 5).map((l) => l.n));
      const notes = {}; notes[lines[2].n] = L('sky color', 'Himmelsfarbe'); notes[lines[4].n] = L('sun color', 'Sonnenfarbe');
      const h = codePanel(S, { x: cx, y: cy, w: cw, lines, title: L('TWO MORE WRITES PER LINE', 'ZWEI SCHREIBZUGRIFFE MEHR PRO ZEILE'), alpha: a4, fresh, freshK: 1, notes, reveal: S.lin('prg4.rainbow', 0.9, -0.5) });
      ink.text(L('192 lines, 192 chances to change a color.', '192 Zeilen, 192 Gelegenheiten für eine neue Farbe.'), cx + 26, cy + h + 56, { size: 25, color: C.soft, alpha: a4 * S.k('prg4.grad', 0.6) });
      ink.text(L('Vertical detail is almost free.', 'Senkrechte Details kosten fast nichts.'), rx + rw / 2, ry + rh + 84, { size: 30, color: C.ink, align: 'center', alpha: a4 * S.k('prg4.grad', 0.6, 0.6) });
    }
  },
};

// ------------------------------------------------------------------ 5: 76 cycles
const BAND2 = [60, 150, 1800, 380], V_CYC = 75, V_LINE = 100;
export const cyc = {
  view(S, prev) {
    const { t, M } = S, s0 = M('cyc1.slow'), s76 = M('cyc2.seventysix');
    const st = track(t, prev, [
      { t: s0 + 0.2, move: 2.2, rect: BAND2, radius: 16, bezel: 0, cam: [wx(HB + 58), V_CYC + 0.5, 40], blank: 1, persist: 1, spot: 1, dim: 0 },
      { t: s76 + 0.9, move: 1.7, cam: camLine(BAND2, V_LINE), dim: 0.55 },
    ]);
    st.a = 'live'; st.b = null; st.mix = 0; st.wipe = 0; st.n = S.pic(); st.speed = 0;
    st.focus = [RASTER.x0, V_LINE, RASTER.x1, V_LINE + 1];
    if (t < s76 + 0.2) st.beam = at(rowOf(V_CYC), HB + 46 + ((Math.max(0, t - s0) * 3) % 24));
    else st.beam = at(rowOf(V_LINE), ((Math.max(0, t - s76 - 0.8) / 5.2) % 1) * 227.9);
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, m = S.machine, px = st.cam[2] * PAR, bc = st.beam % CL, bx = X(st, bc), bandB = BAND2[1] + BAND2[3];

    // --- two clocks: the TIA's and the processor's
    const a1 = S.win('cyc1.slow', M('cyc2.seventysix') + 0.2, 0.6, 0.5);
    if (a1 > 0) {
      const cA = Math.ceil((BAND2[0] - X(st, 0)) / px), cB = Math.floor((BAND2[0] + BAND2[2] - X(st, 0)) / px), c3 = Math.ceil(cA / 3) * 3;
      wave(ink, X(st, cA), 690, px, cB - cA, 50, { color: C.beam, lw: 3, alpha: a1 });
      ink.text(L('color clock · 3.58 MHz', 'Farbtakt · 3,58 MHz'), 60, 610, { size: 26, color: C.beam, alpha: a1 });
      const a2 = a1 * S.k('cyc1.third', 0.5);
      wave(ink, X(st, c3), 850, px * 3, Math.floor((cB - c3) / 3), 62, { color: C.cpu, lw: 3.5, alpha: a2, grow: S.lin('cyc1.third', 1.0) });
      ink.text(L('processor clock · 1.19 MHz', 'Prozessortakt · 1,19 MHz'), 60, 762, { size: 26, color: C.cpu, alpha: a2 });
      ink.text('÷ 3', X(st, c3) - 26, 836, { size: 30, mono: true, weight: 600, color: C.cpu, align: 'right', alpha: a2 * (X(st, c3) > 200 ? 1 : 0) });
      // one processor cycle covers three pixels
      const a3 = a1 * S.k('cyc1.three', 0.5), k0 = Math.floor(bc / 3) * 3;
      for (let c = c3; c + 3 <= cB; c += 3) {
        const hot = c === k0 ? 1 : 0.35;
        ink.dim(X(st, c) + 4, bandB + 22, X(st, c + 3) - 4, bandB + 22, '', { color: C.cpu, tick: 8, lw: 2.5, alpha: a3 * hot });
        for (const d of [0, 3]) ink.line(X(st, c + d), bandB + 30, X(st, c + d), 850, { color: C.cpu, lw: 1, dash: [3, 6], alpha: a3 * 0.4 });
      }
      ink.text(L('1 processor cycle = 3 pixels of beam travel', '1 Prozessortakt = 3 Pixel Strahlweg'), W / 2, 960, { size: 34, weight: 500, color: C.ink, align: 'center', alpha: a3 });
    }

    // --- one whole line: 76 cycles, and what the kernel does with them
    const a4 = S.win(M('cyc2.seventysix') + 0.5, S.t1 - 0.1, 0.6, 0.45);
    if (a4 > 0) {
      const x0 = X(st, 0), x1 = X(st, CL), w = x1 - x0, cwid = w / 76, prog = m.programs.sunset, entries = rowTrace(m.shots.sunset.trace, rowOf(V_LINE));
      // cycle ruler
      for (let i = 0; i < 76; i++) ink.rect(x0 + i * cwid + 1, 600, cwid - 2, 22, { fill: i * 3 < HB ? 'rgba(120,140,190,0.16)' : hexA(C.cpu, 0.16), r: 3, alpha: a4 * smooth(S.lin('cyc2.seventysix', 1.2, 0.5) * 80 - i) });
      for (let i = 0; i <= 76; i += (i === 70 ? 6 : 10)) ink.text(String(i), x0 + i * cwid, 590, { size: 19, mono: true, color: C.cpu, align: 'center', alpha: a4 });
      ink.text(L('76 processor cycles per line', '76 Prozessortakte pro Zeile'), x0, 562, { size: 1, alpha: 0 });
      const aB = a4 * S.k('cyc2.seventysix', 0.6, 1.2);
      const pair = (e, r) => (S.on('cyc2.instr') && !S.on('cyc2.few') && /PfCol|COLUPF/.test(r.op) ? 1 : 0);
      lineBar(S, { x: x0, y: 650, w, h: 70, program: prog, entries, beam: bc, alpha: aB, labels: true, hot: pair, waitLabel: L('processor waits for the next line', 'Prozessor wartet auf die nächste Zeile') });
      // register names under the writes, and where each write lands on the line
      let n = 0;
      for (const e of entries) {
        const r = prog.rows[e.src]; if (!r || !/^ST[AX]$/.test(r.mn) || /WSYNC/.test(r.op)) continue;
        const xe = x0 + (e.clock + e.cycles * 3) / CL * w, lv = n++ % 2;
        ink.line(xe - 1.5, 722, xe - 1.5, 744 + lv * 30, { color: C.beam, lw: 1.5, alpha: aB });
        ink.text(r.op.trim(), xe - 1.5, 766 + lv * 30, { size: 20, mono: true, color: C.beam, align: 'center', alpha: aB });
        const al = aB * S.k('cyc2.lands', 0.5);
        ink.line(xe - 1.5, 648, xe - 1.5, toStage(st, 0, V_LINE + 1)[1] + 4, { color: C.beam, lw: 1.5, dash: [4, 5], alpha: al });
        ink.circle(xe - 1.5, toStage(st, 0, V_LINE + 0.5)[1], 6, { fill: C.beam, glow: C.beam, alpha: al });
      }
      // seven cycles for one change
      const aI = aB * S.win('cyc2.instr', M('cyc2.few') + 0.2, 0.4, 0.4), e7 = entries.find((e) => /PfCol/.test(prog.rows[e.src]?.op || ''));
      if (e7 && aI > 0) {
        const xa = x0 + e7.clock / CL * w, xb = xa + 7 * cwid;
        ink.dim(xa, 846, xb, 846, '', { color: '#fff', tick: 8, alpha: aI });
        ink.text(L('fetch 4 + write 3 = 7 cycles = 21 pixels', 'holen 4 + schreiben 3 = 7 Takte = 21 Pixel'), xa, 890, { size: 28, weight: 500, color: '#fff', alpha: aI });
      }
      const aF = a4 * S.k('cyc2.few', 0.5) * (1 - S.k('cyc3.race', 0.5));
      ink.text(L('this kernel: 6 register writes in 51 cycles · 25 cycles to spare', 'dieser Kernel: 6 Registerwechsel in 51 Takten · 25 Takte Reserve'), x0, 880, { size: 28, color: C.ink, alpha: aF });
      ink.text(L('Each write takes effect where the beam is at that moment.', 'Jeder Schreibzugriff wirkt dort, wo der Strahl in diesem Moment ist.'), x0, 926, { size: 26, color: C.beam, alpha: aF * S.k('cyc2.lands', 0.5) });
      const aRace = a4 * S.k('cyc3.race', 0.7);
      ink.text('RACING THE BEAM', W / 2, 920, { size: 68, weight: 600, color: C.ink, align: 'center', track: 14, alpha: aRace, shadow: hexA(C.beam, 0.6), blur: 30 });
      if (S.lang === 'de') ink.text('Wettlauf mit dem Strahl', W / 2, 972, { size: 28, color: C.soft, align: 'center', alpha: aRace * S.k('cyc3.race', 0.5, 1.6) });
    }
  },
};
