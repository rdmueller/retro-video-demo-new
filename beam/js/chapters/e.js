// Chapter 8: a trick for high resolution. Fine things are small and wide things are coarse;
// the 48-pixel sprite is both: two players, three copies each, interleaved, and their
// registers rewritten while the beam passes through the copies. The result becomes the logo.
import { C, W, H, clamp, lerp, smooth, hexA } from '../gfx/ink.js';
import { R_LEFT, R_BIG, RASTER, CL, HB, camFit, track, toStage, at, rowOf, wx } from '../stage.js';
import { PAR } from '../machine.js';
import { BANNER, BITMAP } from '../vcs/banner.js';
import { LOGO } from '../vcs/roms.js';
import { lineBar, rowTrace } from '../widgets.js';

const BAND = [60, 150, 1800, 400];
const ROW = 18, V = BANNER.TOP + ROW * 2;                 // the picture row under the microscope, and its scan line
const X0 = BANNER.X;                                      // left edge of the 48 pixels
const P1COL = '#5fd9c2';
const X = (st, clock) => toStage(st, wx(clock), 0)[0];
const PX = (st, px) => toStage(st, px * PAR, 0)[0];

// which version of the program is on the tube
function stage(S) {
  const { t, M } = S;
  const steps = [[S.t0 + 0.3, 'bn_one'], [M('big1.copies') + 0.2, 'bn_three'], [M('big1.inter') + 0.3, 'bn_six'], [M('big2.rewrite') + 0.4, 'bn_big'], [M('big5.ours') + 0.3, 'live2']];
  let i = -1; while (i + 1 < steps.length && t >= steps[i + 1][0]) i++;
  if (i < 0) return { a: 'aux', b: 'bn_one', mix: 0, n: 0 };
  const k = smooth((t - steps[i][0]) / (i === 0 || i === 4 ? 1.2 : 0.6));
  return k < 1 ? { a: i === 0 ? 'aux' : steps[i - 1][1], b: steps[i][1], mix: k, n: i + 1 } : { a: steps[i][1], b: null, mix: 0, n: i + 1 };
}
// the beam's color clock on the line under the microscope
const beamClock = (S) => HB + 30 + ((Math.max(0, S.t - S.M('big2.rewrite') - 1.6) * 9) % 100);
// what the sprite registers hold when the beam is at a given color clock. `writes` are this line's
// writes in order: [clock at which the write lands, sprite, byte number]
function registers(writes, clock) {
  const r = { wait: [1, 0], shown: [0, 0] };              // byte 1 was written at the end of the line before
  for (const [c, p, b] of writes) { if (clock < c) break; r.shown[1 - p] = r.wait[1 - p]; r.wait[p] = b; }
  return r;
}

export const big = {
  view(S, prev) {
    const { t, M } = S, rw = M('big2.rewrite'), fine = M('big3.fine');
    const st = track(t, prev, [
      { t: M('big1.want') + 0.3, move: 2.3, rect: R_LEFT, cam: camFit(R_LEFT), radius: 22, bezel: 1, blank: 0, persist: 1, spot: 0, dim: 0 },
      { t: rw + 1.6, move: 1.6, rect: BAND, radius: 16, bezel: 0, cam: [(X0 + 24) * PAR, V + 0.5, 10.5], dim: 0.32, spot: 1 },
      { t: fine + 1.2, move: 1.5, cam: [(X0 + 24) * PAR, BANNER.TOP + 54, 16], dim: 0, spot: 0 },
      { t: M('big5.ours') + 1.5, move: 1.6, rect: R_BIG, cam: camFit(R_BIG), radius: 26, bezel: 1, blank: 0 },
    ]);
    const s = stage(S);
    st.a = s.a; st.b = s.b; st.mix = s.mix; st.wipe = 0; st.speed = 0; st.n = S.pic(); st.views = [];
    st.boatX = prev.boatX ?? 75;
    st.focus = [RASTER.x0, V, RASTER.x1, V + 1];
    st.beam = t > rw + 1.2 && t < fine + 0.4 ? at(rowOf(V), beamClock(S)) : -1;
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, m = S.machine, s = stage(S), [rx, ry, rw, rh] = st.rect, cx = rx + rw / 2;
    const tRw = M('big2.rewrite'), tFine = M('big3.fine');

    // ---------------- part 1: fine is small, wide is coarse; then from one sprite to six copies
    const a1 = S.win(S.t0 + 0.5, tRw + 0.5, 0.6, 0.5);
    if (a1 > 0) {
      const bx = 1150, by = 330, cw = 13, gw = 8 * cw, lit = [[0], [0, 2, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5]][clamp(s.n - 1, 0, 3)];
      // the opening: two observations and a wish
      const aO = a1 * (1 - S.k('big1.copies', 0.4, -0.5));
      if (aO > 0) {
        const head = (txt, y, cue, color, size = 40) => ink.text(txt, bx, y, { size, weight: 600, color, alpha: aO * S.k(cue, 0.5) });
        const sub = (txt, y, cue) => ink.text(txt, bx, y, { size: 24, color: C.soft, alpha: aO * S.k(cue, 0.5, 0.3) });
        head(L('fine, but small', 'fein, aber klein'), 340, 'big1.want', C.spr);
        sub(L('a sprite: 8 pixels, one color clock each', 'ein Sprite: 8 Pixel, je ein Farbtakt'), 380, 'big1.eight');
        head(L('wide, but coarse', 'breit, aber grob'), 490, 'big1.goal', C.pf);
        sub(L('the playfield: bricks of 4 color clocks', 'das Playfield: Ziegel von 4 Farbtakten'), 530, 'big1.goal');
        head(L('wanted: wide and fine', 'gesucht: breit und fein'), 660, 'big1.trick', C.beam, 48);
        // on the tube: the one small sprite, and a cloud made of playfield bricks
        const [sx0, sy] = toStage(st, X0 * PAR, BANNER.TOP + 20), [sx1] = toStage(st, (X0 + 8) * PAR, 0), k8 = S.k('big1.eight', 0.5);
        ink.dim(sx0, sy, sx1, sy, '8', { color: C.spr, tick: 7, lw: 2.5, size: 26, mono: true, alpha: aO * k8, grow: k8 });
        const [cx0, cy0] = toStage(st, 20 * PAR, 19), [cx1] = toStage(st, 44 * PAR, 0), kg = S.k('big1.goal', 0.5);
        ink.dim(cx0, cy0, cx1, cy0, L('playfield', 'Playfield'), { color: C.pf, tick: 7, lw: 2.5, size: 22, side: 1, off: 12, alpha: aO * kg, grow: kg });
      }
      // the six slots of one line
      const aD = a1 * S.k('big1.copies', 0.5, -0.3);
      ink.text(L('one line of the picture', 'eine Zeile des Bildes'), bx, by - 30, { size: 22, color: C.dim, alpha: aD });
      for (let g = 0; g < 6; g++) {
        const on = lit.includes(g), p1 = g & 1, col = p1 ? P1COL : C.spr, gx = bx + g * (gw + 6), ka = aD * (on ? 1 : 0.22);
        ink.rect(gx, by, gw, 50, { fill: hexA(col, on ? 0.28 : 0.05), r: 6, alpha: aD });
        ink.rect(gx + 0.5, by + 0.5, gw - 1, 49, { stroke: col, lw: on ? 2.5 : 1, r: 6, alpha: ka });
        ink.text(p1 ? 'P1' : 'P0', gx + gw / 2, by + 33, { size: 22, mono: true, weight: 600, color: col, align: 'center', alpha: ka });
        ink.text('8', gx + gw / 2, by + 78, { size: 19, mono: true, color: C.dim, align: 'center', alpha: ka });
      }
      const line = (s2, y, cue, off = 0, color = C.ink) => ink.text(s2, bx, y, { size: 26, color, alpha: a1 * S.k(cue, 0.5, off) });
      line(L('NUSIZ = 3: the TIA repeats a sprite three times', 'NUSIZ = 3: Der TIA wiederholt ein Sprite dreimal'), by + 150, 'big1.copies', 0.3, C.spr);
      line(L('the second sprite: 8 pixels further right', 'das zweite Sprite: 8 Pixel weiter rechts'), by + 196, 'big1.inter', 0.3, P1COL);
      ink.text('6 × 8 = 48', bx, by + 300, { size: 84, weight: 600, color: C.ink, alpha: a1 * S.k('big1.six', 0.5) });
      ink.text(L('pixels in a row', 'Pixel am Stück'), bx + 480, by + 300, { size: 30, color: C.soft, alpha: a1 * S.k('big1.six', 0.5, 0.2) });
      line(L('But every copy shows the same 8 bits.', 'Aber jede Kopie zeigt dieselben 8 Bit.'), by + 380, 'big2.same', 0, C.beam);
      const cap = (txt, a, color = C.ink) => ink.text(txt, cx, ry + rh + 84, { size: 30, color, align: 'center', alpha: a });
      cap(L('three copies of one sprite', 'drei Kopien eines Sprites'), a1 * S.win('big1.copies', M('big1.inter') + 0.1, 0.4, 0.3));
      cap(L('two sprites, three copies each', 'zwei Sprites, je drei Kopien'), a1 * S.win('big1.inter', tRw + 0.3, 0.4, 0.3));
    }

    // ---------------- part 2: six bytes per line, written on the exact color clock
    const a2 = S.win(tRw + 1.2, tFine + 0.5, 0.7, 0.5);
    if (a2 > 0) {
      const bandB = BAND[1] + BAND[3], cw = PAR * st.cam[2], bc = beamClock(S), by = 574;
      const bits = BITMAP[ROW], prog = m.programs.bn_big, entries = rowTrace(m.shots.bn_big.trace, rowOf(V));
      // the 48 bits of this line, each above nothing but its own pixel
      for (let i = 0; i < 48; i++) {
        const g = i >> 3, col = g & 1 ? P1COL : C.spr, x = PX(st, X0 + i);
        ink.rect(x + 1, by, cw - 2, 30, { fill: bits[i] ? col : 'rgba(255,255,255,0.05)', r: 3, alpha: a2 * smooth(S.lin('big2.rewrite', 1.0, 1.4) * 54 - i) });
      }
      for (let g = 0; g < 6; g++) {
        const col = g & 1 ? P1COL : C.spr, xa = PX(st, X0 + g * 8), xb = PX(st, X0 + g * 8 + 8), ka = a2 * S.k('big2.rewrite', 0.5, 1.8 + g * 0.1);
        ink.text(L(`byte ${g + 1}`, `Byte ${g + 1}`), (xa + xb) / 2, by + 58, { size: 21, mono: true, color: col, align: 'center', alpha: ka });
        ink.line(xa, bandB + 4, xa, by + 34, { color: col, lw: 1, dash: [3, 5], alpha: ka * 0.7 });
        if (g === 5) ink.line(xb, bandB + 4, xb, by + 34, { color: col, lw: 1, dash: [3, 5], alpha: ka * 0.7 });
      }
      // the mast is not in these bytes: the ball draws it
      const aMast = a2 * S.k('big2.writes', 0.6, 2.2), mx = PX(st, X0 + BANNER.MAST + 1), my = BAND[1] + 46;
      ink.line(mx + 14, my, mx + 150, my, { color: '#ffffff', lw: 2, alpha: aMast });
      ink.text(L('the white mast is the ball: a fifth object with a color of its own', 'der weiße Mast ist der Ball: ein fünftes Objekt mit eigener Farbe'), mx + 162, my + 8, { size: 23, color: '#fff', alpha: aMast, bg: true });
      // the instructions of this line, in place under the pixels they run alongside
      const aw = a2 * S.k('big2.writes', 0.6, -0.6), x0 = X(st, 0), w = X(st, CL) - x0, barY = 680;
      lineBar(S, { x: x0, y: barY, w, h: 60, program: prog, entries, beam: bc, alpha: aw, labels: true, storeColor: (r) => (/GRP1/.test(r.op) ? P1COL : C.spr), waitLabel: '' });
      let n = 0;
      for (const e of entries) {
        const r = prog.rows[e.src]; if (!r || !/GRP/.test(r.op)) continue;
        const end = e.clock + e.cycles * 3, xe = x0 + end / CL * w, k = n++;
        if (xe < 0 || xe > W || k < 2 || k > 5) continue;
        const col = /GRP1/.test(r.op) ? P1COL : C.spr, fired = bc >= end ? 1 : 0.45;
        ink.line(xe, barY - 4, xe, toStage(st, 0, V)[1], { color: col, lw: 2.5, alpha: aw * fired });
        ink.circle(xe, toStage(st, 0, V + 0.5)[1], 7, { fill: col, glow: col, alpha: aw * fired });
        ink.text(k < 5 ? L(`byte ${k + 2}`, `Byte ${k + 2}`) : L('push', 'nachschieben'), xe, barY + 92, { size: 21, mono: true, color: col, align: 'center', alpha: aw });
      }
      ink.text(L('← the color and bytes 1 to 3 are written before the picture starts', '← Farbe und Byte 1 bis 3 werden geschrieben, bevor das Bild beginnt'), 70, barY - 18, { size: 21, color: C.dim, alpha: aw });
      ink.text(L('one write every 3 cycles = 9 color clocks; one copy is 8 wide', 'ein Schreibzugriff alle 3 Takte = 9 Farbtakte; eine Kopie ist 8 breit'), 70, 830, { size: 27, color: C.ink, alpha: aw * S.k('big2.writes', 0.5, 0.8) });

      // the buffer: a second register behind each sprite
      const grp = entries.filter((e) => /GRP/.test(prog.rows[e.src]?.op || '')).slice(0, 6);
      const writes = grp.map((e, i) => [e.clock + e.cycles * 3, /GRP1/.test(prog.rows[e.src].op) ? 1 : 0, [2, 3, 4, 5, 6, 0][i]]);
      const ab = a2 * S.k('big2.buf', 0.6), reg = registers(writes, bc), qx = 1130, qy = 880;
      if (ab > 0) {
        ink.panel(qx, qy, 720, 170, { alpha: ab });
        ink.text(L('VDELP0, VDELP1: a second register behind each sprite', 'VDELP0, VDELP1: ein zweites Register hinter jedem Sprite'), qx + 24, qy + 38, { size: 21, color: C.soft, alpha: ab });
        [0, 1].forEach((p) => {
          const col = p ? P1COL : C.spr, y = qy + 62 + p * 50, name = (b) => (b ? L(`byte ${b}`, `Byte ${b}`) : '–');
          ink.text(p ? 'GRP1' : 'GRP0', qx + 24, y + 30, { size: 24, mono: true, weight: 600, color: col, alpha: ab });
          ink.rect(qx + 130, y + 4, 190, 38, { stroke: col, lw: 1.5, r: 6, dash: [5, 4], alpha: ab });
          ink.text(L('waits: ', 'wartet: ') + name(reg.wait[p]), qx + 142, y + 31, { size: 21, color: C.soft, alpha: ab });
          ink.arrow(qx + 328, y + 23, qx + 372, y + 23, { color: col, lw: 2.5, head: 10, alpha: ab });
          ink.rect(qx + 380, y + 4, 210, 38, { fill: hexA(col, 0.2), stroke: col, lw: 2, r: 6, alpha: ab });
          ink.text(L('on show: ', 'zu sehen: ') + name(reg.shown[p]), qx + 392, y + 31, { size: 21, weight: 600, color: C.ink, alpha: ab });
        });
      }
    }

    // ---------------- part 3: four times finer than the playfield
    const a3 = S.win(tFine + 1.0, M('big5.ours') + 0.3, 0.6, 0.5);
    if (a3 > 0) {
      const z = st.cam[2];
      // one pixel of the picture: the porthole gap in the hull
      const [hx, hy] = toStage(st, (X0 + 9) * PAR, BANNER.TOP + 54), [hx1] = toStage(st, (X0 + 10) * PAR, 0);
      ink.dim(hx, hy - 16, hx1, hy - 16, '', { color: '#ffffff', tick: 8, lw: 2.5, alpha: a3, grow: S.k('big3.fine', 0.5, 1.2) });
      ink.text(L('1 color clock', '1 Farbtakt'), (hx + hx1) / 2, hy - 38, { size: 30, weight: 600, color: '#fff', align: 'center', alpha: a3 * S.k('big3.fine', 0.5, 1.2), bg: true });
      // one playfield pixel: a wave
      const wv = BANNER.TOP + BANNER.LINES + 4, [wx0, wy0] = toStage(st, 76 * PAR, wv + 1), [wx1] = toStage(st, 80 * PAR, 0), kf = S.k('big3.four', 0.5);
      ink.dim(wx0, wy0 + 16, wx1, wy0 + 16, '', { color: C.pf, tick: 8, lw: 2.5, alpha: a3 * kf, grow: kf });
      ink.text(L('playfield: 4 color clocks', 'Playfield: 4 Farbtakte'), (wx0 + wx1) / 2, wy0 + 56, { size: 30, weight: 600, color: C.pf, align: 'center', alpha: a3 * kf, bg: true });
      const out = 1 - S.k('big4.sc', 0.5, -0.3);
      ink.text(L('48 pixels, each one color clock wide', '48 Pixel, jedes einen Farbtakt breit'), W / 2, 660, { size: 38, weight: 600, color: C.ink, align: 'center', alpha: a3 * out * S.k('big3.fine', 0.6, 1.4) });
      const am = a3 * out * S.k('big3.mem', 0.6);
      ink.text(L('this picture: 48 × 30 bits = 180 bytes', 'dieses Bild: 48 × 30 Bit = 180 Byte'), W / 2 - 40, 730, { size: 30, mono: true, color: C.beam, align: 'right', alpha: am });
      ink.text(L('the whole RAM: 128 bytes', 'das ganze RAM: 128 Byte'), W / 2 + 40, 730, { size: 30, mono: true, color: C.cpu, alpha: am * S.k('big3.mem', 0.5, 1.6) });
      ink.text(L('So it has to be fixed in the cartridge: digits, logos.', 'Es muss also fest im Modul stehen: Ziffern, Logos.'), W / 2, 790, { size: 28, color: C.soft, align: 'center', alpha: a3 * out * S.k('big3.logo', 0.6) });

      // ---------------- part 4: what more memory changes
      const a4 = a3 * S.k('big4.sc', 0.6);
      if (a4 > 0) {
        const gx = 190, gy = 660, cell = 9, pitch = 11;
        for (let i = 0; i < 128; i++) ink.rect(gx + (i % 16) * pitch, gy + Math.floor(i / 16) * pitch, cell, cell, { fill: hexA(C.cpu, 0.55), r: 2, alpha: a4 });
        ink.text('Atari 2600', gx, gy + 122, { size: 24, color: C.soft, alpha: a4 });
        ink.text(L('128 bytes of RAM', '128 Byte RAM'), gx, gy + 156, { size: 28, mono: true, weight: 500, color: C.cpu, alpha: a4 });
        ink.text(L('the picture: 180 bytes', 'das Bild: 180 Byte'), gx, gy + 196, { size: 24, mono: true, color: C.beam, alpha: a4 });
        // forty-nine times as much
        const bx = 640, bw = 62, bh = 30, kb = S.lin('big4.sc', 2.2, 0.8);
        for (let i = 0; i < 49; i++) {
          const x = bx + (i % 7) * (bw + 7), y = gy - 10 + Math.floor(i / 7) * (bh + 7), ka = smooth(kb * 52 - i);
          ink.rect(x, y, bw, bh, { fill: hexA(C.cpu, i === 0 ? 0.55 : 0.2), r: 4, alpha: a4 * ka });
          ink.rect(x + 0.5, y + 0.5, bw - 1, bh - 1, { stroke: C.cpu, lw: 1.2, r: 4, alpha: a4 * ka * 0.8 });
        }
        const tx = bx + 7 * (bw + 7) + 40;
        ink.text('Supercharger · 1982', tx, gy + 20, { size: 26, color: C.soft, alpha: a4 * S.k('big4.sc', 0.5, 0.6) });
        ink.text(L('6,272 bytes', '6.272 Byte'), tx, gy + 86, { size: 66, weight: 600, mono: true, color: C.ink, alpha: a4 * S.k('big4.sc', 0.5, 1.4) });
        ink.text(L('49 times the memory, the same video chip', '49-mal so viel Speicher, derselbe Videochip'), tx, gy + 130, { size: 25, color: C.cpu, alpha: a4 * S.k('big4.sc', 0.5, 2.0) });
        ink.text(L('A picture in RAM can change while the game runs.', 'Ein Bild im RAM kann sich im Spiel ändern.'), tx, gy + 200, { size: 28, color: C.ink, alpha: a4 * S.k('big4.change', 0.6) });
        ink.text(L('The grid stays the same: 160 color clocks per line.', 'Das Raster bleibt gleich: 160 Farbtakte pro Zeile.'), tx, gy + 240, { size: 23, color: C.dim, alpha: a4 * S.k('big4.change', 0.6, 0.8) });
      }
    }

    // ---------------- part 5: the boat becomes the logo of our program
    const a5 = S.win(M('big5.ours') + 0.8, S.t1 - 0.1, 0.6, 0.45);
    if (a5 > 0) {
      const [lx0, ly0] = toStage(st, LOGO.X * PAR, LOGO.TOP - 2), [lx1, ly1] = toStage(st, (LOGO.X + 48) * PAR, LOGO.TOP + LOGO.ROWS + 1), kr = S.k('big5.ours', 0.5, 1.6);
      ink.rect(lx0 - 8, ly0 - 4, lx1 - lx0 + 16, ly1 - ly0 + 6, { stroke: '#ffffff', lw: 2.5, r: 10, dash: [8, 6], alpha: a5 * kr });
      ink.text(L('our logo: 48 pixels, six bytes per line', 'unser Logo: 48 Pixel, sechs Byte pro Zeile'), lx0 - 30, (ly0 + ly1) / 2 + 8, { size: 25, color: '#fff', align: 'right', alpha: a5 * kr, bg: true });
      ink.text(L('The way game studios signed their cartridges.', 'So signierten Spielestudios ihre Module.'), cx, ry + rh + 84, { size: 30, color: C.ink, align: 'center', alpha: a5 * S.k('big5.studio', 0.5) });
    }
  },
};
