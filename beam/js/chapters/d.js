// Chapter 9: what a game keeps in 128 bytes. A second program runs on the simulated
// console: a maze game whose pellets are bits in RAM and whose four chasers share one sprite.
import { C, W, H, clamp, lerp, smooth, hexA, rgb } from '../gfx/ink.js';
import { R_LEFT, camFit, track, toStage } from '../stage.js';
import { PAR } from '../machine.js';
import { MAZE, SPRITE } from '../vcs/maze.js';
import { codePanel, excerpt, ramGrid } from '../widgets.js';

const N0 = 0;                        // the chapter opens on a fresh maze: every pellet is still there
const SLOW = 3;                      // pictures per second while the film looks at single pictures
const THUMBS = [[1150, 470, 330, 231], [1520, 470, 330, 231], [1150, 762, 330, 231], [1520, 762, 330, 231]];

// which picture of the maze program is on screen
function mazeClock(S) {
  const { t, M, t0 } = S, T1 = M('ram3.turns') - 0.4, T2 = M('ram3.flicker') + 0.3;
  const n = N0 + 60 * (Math.min(t, T1) - t0) + SLOW * clamp(t - T1, 0, T2 - T1) + 60 * Math.max(0, t - T2);
  const atT2 = N0 + 60 * (T1 - t0) + SLOW * (T2 - T1);
  const shown = Math.floor(Math.min(n, atT2));               // the film strip stops when real time resumes
  return { n: Math.floor(n), slow: t >= T1 && t < T2, group: shown - (shown & 3), current: shown & 3, running: t >= T2 };
}
// picture x of the hero's sprite and the pellet it has just eaten, if any
function lastBite(ram) {
  const R = MAZE.RAM, x = ram[R.HeroX], lane = ram[R.HeroLane], left = lane & 1;
  let best = null;
  for (let col = 0; col < 16; col++) {
    const at = MAZE.pelletX(col) - 5, d = left ? at - x : x - at;       // the hero's x when it stands on this pellet
    if (d >= 0 && d < 7 && (!best || d < best.d)) best = { col, d };
  }
  return { lane, bite: best };
}
function sprite(ink, rows, x, y, px, color, alpha, flip = false) {
  rows.forEach((g, r) => { for (let b = 0; b < 8; b++) if ((g >> (flip ? b : 7 - b)) & 1) ink.rect(x + b * px * PAR, y + r * px, px * PAR + 0.6, px + 0.6, { fill: color, alpha }); });
}

export const ram = {
  view(S, prev) {
    const { t, M } = S, c = mazeClock(S);
    const st = track(t, prev, [{ t: M('ram1.q') + 0.3, move: 2.3, rect: R_LEFT, cam: camFit(R_LEFT), radius: 22, bezel: 1, blank: 0, persist: 1, spot: 0, dim: 0, ghost: 0 }]);
    st.beam = -1; st.speed = 0; st.wipe = 0; st.n = S.pic(); st.mazeN = c.n;
    const k = smooth((t - (M('ram1.q') - 1.6)) / 1.2);
    if (k < 1) { st.a = 'live2'; st.b = 'maze'; st.mix = k; } else { st.a = 'maze'; st.b = null; st.mix = 0; }
    // four pictures in a row, each with a different chaser
    const aStrip = S.win(M('ram3.turns') - 0.2, S.t1 - 0.1, 0.6, 0.45);
    st.views = aStrip > 0 ? THUMBS.map((rect, i) => ({ a: `mz${i}`, mazeN: c.group + i, rect, cam: camFit(rect), radius: 10, persist: 1, scan: 0,
      alpha: aStrip * (c.running || i <= c.current ? 1 : 0.25) })) : [];
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, m = S.machine, mz = m.mz, pal = m.pal, R = MAZE.RAM, c = mazeClock(S);
    const [rx, ry, rw, rh] = st.rect, cx = rx + rw / 2, X0 = 1150;
    const { lane, bite } = lastBite(mz.ram);

    // ---------------- part 1: where the pellets live
    const a1 = S.win(M('ram1.q') + 0.6, M('ram3.five') + 0.1, 0.6, 0.5);
    if (a1 > 0) {
      ink.text(L('128 bytes of RAM', '128 Byte RAM'), X0, 226, { size: 30, weight: 600, alpha: a1 });
      ink.text(L('live from the running program', 'live aus dem laufenden Programm'), X0 + 525, 226, { size: 20, color: C.dim, align: 'right', alpha: a1 });
      const cell = 30, pitch = 33, gy = 250;
      ramGrid(S, X0, gy, mz.ram, { cell, gap: 3, k: S.lin('ram1.q', 1.0, 0.6), alpha: a1 });
      // the pellet bytes
      const aB = a1 * S.k('ram1.bits', 0.5);
      for (let i = R.Pellets; i < R.Pellets + 20; i++) {
        const bx = X0 + (i % 16) * pitch, by = gy + Math.floor(i / 16) * pitch, own = Math.floor((i - R.Pellets) / 4) === lane;
        ink.rect(bx - 1, by - 1, cell + 2, cell + 2, { stroke: C.pf, lw: own ? 3 : 1.5, r: 6, alpha: aB * (own ? 1 : 0.7) });
      }
      ink.rect(X0, gy + 8 * pitch + 14, 16, 16, { fill: hexA(C.cpu, 0.5), r: 3, alpha: a1 * S.k('ram1.dots', 0.5) });
      ink.text(L('positions, directions, a counter', 'Positionen, Richtungen, ein Zähler'), X0 + 26, gy + 8 * pitch + 28, { size: 21, color: C.soft, alpha: a1 * S.k('ram1.dots', 0.5) });
      ink.rect(X0 + 380, gy + 8 * pitch + 14, 16, 16, { stroke: C.pf, lw: 2, r: 3, alpha: aB });
      ink.text(L('20 bytes: pellets', '20 Byte: Kekse'), X0 + 406, gy + 8 * pitch + 28, { size: 21, color: C.pf, alpha: aB });

      // one lane's four bytes, bit by bit, in the order they appear on screen
      const by = 606, cw = 17.5, gap = 3, grp = 8 * (cw + gap) - gap, sep = 14;
      for (let g = 0; g < 4; g++) {
        const v = mz.ram[R.Pellets + lane * 4 + g], gx = X0 + g * (grp + sep);
        for (let b = 0; b < 8; b++) {
          const on = g & 1 ? (v >> b) & 1 : (v >> (7 - b)) & 1;          // PF1: high bit first; PF2: low bit first
          const bitX = gx + b * (cw + gap), col = g * 4 + (b >> 1), fresh = bite && bite.col === col && !(b & 1) ? 1 - bite.d / 7 : 0;
          ink.rect(bitX, by, cw, 24, { fill: on ? C.pf : 'rgba(255,255,255,0.05)', r: 3, alpha: aB });
          if (fresh > 0) ink.rect(bitX - 3, by - 3, cw + 6, 30, { stroke: '#ffffff', lw: 2.5, r: 5, alpha: aB * fresh * S.k('ram1.eat', 0.3, -0.5) });
        }
        ink.text(g & 1 ? 'PF2' : 'PF1', gx + grp / 2, by + 50, { size: 19, mono: true, color: C.pf, align: 'center', alpha: aB * S.k('ram1.copy', 0.4) });
      }
      ink.text(L(`lane ${lane + 1}: four bytes, one bit per pellet`, `Bahn ${lane + 1}: vier Byte, ein Bit pro Keks`), X0, by - 16, { size: 21, color: C.soft, alpha: aB });
      ink.text(L('left half', 'linke Hälfte'), X0 + grp + sep / 2, by + 76, { size: 18, color: C.dim, align: 'center', alpha: aB * S.k('ram1.copy', 0.4) });
      ink.text(L('right half', 'rechte Hälfte'), X0 + 3 * grp + 2.5 * sep, by + 76, { size: 18, color: C.dim, align: 'center', alpha: aB * S.k('ram1.copy', 0.4) });

      // the same bits on the screen
      const [, py] = toStage(st, 0, MAZE.laneTop(lane) + MAZE.PELLET_LINE + 1), aC = a1 * S.k('ram1.copy', 0.5);
      ink.poly([[X0 - 14, by + 12], [X0 - 46, by + 12], [X0 - 46, py], [rx + rw + 34, py]], { color: C.pf, lw: 2.5, alpha: aC });
      ink.poly([[rx + rw + 46, py - 9], [rx + rw + 28, py], [rx + rw + 46, py + 9]], { fill: C.pf, close: true, color: null, alpha: aC });
      if (bite && bite.d < 6) {
        const [bx2, by2] = toStage(st, (MAZE.pelletX(bite.col) + 2) * PAR, MAZE.laneTop(lane) + MAZE.PELLET_LINE + 1);
        ink.circle(bx2, by2, 16 + bite.d * 5, { stroke: '#ffffff', lw: 3, alpha: a1 * (1 - bite.d / 6) * S.k('ram1.eat', 0.3, -0.5) });
      }
      // the loop that copies them
      const all = excerpt(m.programs.maze, 'Dots2', 19).filter((l) => l.mn !== 'nop' && !/GRP|Ptr/.test(l.op)).slice(0, 9), notes = {};
      notes[all[2].n] = L('left half', 'linke Hälfte'); notes[all[6].n] = L('right half: after the beam', 'rechte Hälfte: nach dem Strahl');
      codePanel(S, { x: X0, y: 706, w: 700, lines: all, size: 21, alpha: aC, notes, cycles: false, labelCols: 6 });

      // captions under the television
      const cap = (s, a, color = C.ink, size = 30) => ink.text(s, cx, ry + rh + 84, { size, color, align: 'center', alpha: a });
      cap(L('the walls: fixed, in the cartridge', 'die Wände: fest, im Modul'), a1 * S.win('ram1.maze', M('ram1.dots') + 0.1, 0.4, 0.3), C.soft);
      cap(L('the pellets: bits in RAM', 'die Kekse: Bits im RAM'), a1 * S.win('ram1.dots', M('ram1.eat') + 0.1, 0.4, 0.3), C.pf);
      cap(L('eating a pellet = clearing a bit', 'einen Keks fressen = ein Bit löschen'), a1 * S.win('ram1.eat', M('ram2.fb') + 0.1, 0.4, 0.3));
      cap(L('a frame buffer of 1 bit depth and 20 bytes', 'ein Bildspeicher mit 1 Bit Tiefe und 20 Byte'), a1 * S.win('ram2.fb', M('ram2.wide') + 0.1, 0.4, 0.3));
      cap(L('pellets are playfield pixels: 4 color clocks wide', 'Kekse sind Playfield-Pixel: 4 Farbtakte breit'), a1 * S.win('ram2.wide', M('ram3.five') + 0.1, 0.4, 0.3));
      const aW = a1 * S.k('ram2.wide', 0.5), wl = (lane + 2) % 5, [wx0, wy0] = toStage(st, MAZE.pelletX(11) * PAR, MAZE.laneTop(wl) + MAZE.PELLET_LINE), [wx1] = toStage(st, (MAZE.pelletX(11) + 4) * PAR, 0);
      ink.dim(wx0, wy0 - 14, wx1, wy0 - 14, '', { color: '#ffffff', tick: 7, lw: 2.5, alpha: aW, grow: S.k('ram2.wide', 0.5) });
    }

    // ---------------- part 2: five figures, two sprites
    const a2 = S.win(M('ram3.five') - 0.1, S.t1 - 0.1, 0.6, 0.45);
    if (a2 > 0) {
      const px = 5.2, sw = 8 * px * PAR, y0 = 232;
      sprite(ink, SPRITE.hero, X0, y0, px, '#ffffff', a2 * S.k('ram3.five', 0.4));
      for (let k = 0; k < 4; k++) sprite(ink, SPRITE.chaser, X0 + 170 + k * (sw + 26), y0, px, rgb(pal, MAZE.CH_COLOR[k]), a2 * S.k('ram3.five', 0.4, 0.5 + k * 0.12));
      ink.text(L('1 hero', '1 Held'), X0 + sw / 2, y0 + 96, { size: 21, color: C.soft, align: 'center', alpha: a2 * S.k('ram3.five', 0.4) });
      ink.text(L('4 chasers', '4 Verfolger'), X0 + 170 + 2 * (sw + 26) - 13, y0 + 96, { size: 21, color: C.soft, align: 'center', alpha: a2 * S.k('ram3.five', 0.4, 0.6) });
      // the two sprites of the TIA
      const aT = a2 * S.k('ram3.two', 0.5), sy = y0 + 122;
      ink.panel(X0, sy, 130, 52, { alpha: aT, stroke: hexA(C.spr, 0.7) });
      ink.text('GRP0', X0 + 65, sy + 35, { size: 24, mono: true, weight: 600, color: C.spr, align: 'center', alpha: aT });
      ink.panel(X0 + 170, sy, 4 * (sw + 26) - 26, 52, { alpha: aT, stroke: hexA(C.spr, 0.7) });
      ink.text('GRP1', X0 + 170 + 2 * (sw + 26) - 13, sy + 35, { size: 24, mono: true, weight: 600, color: C.spr, align: 'center', alpha: aT });
      ink.text(L('one sprite, four chasers: they take turns', 'ein Sprite, vier Verfolger: sie wechseln sich ab'), X0, sy + 86, { size: 23, color: C.ink, alpha: a2 * S.k('ram3.share', 0.5) });

      // the film strip
      const aS = a2 * S.k('ram3.turns', 0.5, -0.2);
      THUMBS.forEach(([x, y, w, h], i) => {
        const reached = c.running || i <= c.current, now = !c.running && i === c.current, col = rgb(pal, MAZE.CH_COLOR[(c.group + i) & 3]);
        ink.rect(x - 3, y - 3, w + 6, h + 6, { stroke: now ? '#ffffff' : C.line, lw: now ? 3 : 1.5, r: 12, alpha: aS * (reached ? 1 : 0.4) });
        ink.text(L(`picture ${i + 1}`, `Bild ${i + 1}`), x + 4, y + h + 32, { size: 21, color: C.soft, alpha: aS * (reached ? 1 : 0.35) });
        ink.rect(x + w - 150, y + h + 15, 18, 18, { fill: col, r: 3, alpha: aS * (reached ? 1 : 0.35) });
        ink.text(L(`chaser ${((c.group + i) & 3) + 1}`, `Verfolger ${((c.group + i) & 3) + 1}`), x + w - 124, y + h + 32, { size: 21, color: col, alpha: aS * (reached ? 1 : 0.35) });
      });
      const cap = (s, a, color = C.ink) => ink.text(s, cx, ry + rh + 84, { size: 30, color, align: 'center', alpha: a });
      cap(L('5 figures, 2 sprites', '5 Figuren, 2 Sprites'), a2 * S.win('ram3.two', M('ram3.turns') - 0.3, 0.4, 0.3));
      cap(L(`slowed down: ${SLOW} pictures a second`, `verlangsamt: ${SLOW} Bilder pro Sekunde`), a2 * S.win(M('ram3.turns') - 0.2, M('ram3.flicker') + 0.3, 0.4, 0.3), C.beam);
      cap(L('real time: 60 pictures a second, each chaser only 15 times', 'Echtzeit: 60 Bilder pro Sekunde, jeder Verfolger nur 15-mal'), a2 * S.win(M('ram3.flicker') + 0.4, M('ram4.pm') - 0.2, 0.4, 0.3));
      cap(L('Pac-Man for the Atari 2600 (1982) worked the same way.', 'So arbeitete auch Pac-Man für den Atari 2600 (1982).'), a2 * S.k('ram4.pm', 0.5), C.soft);
    }
  },
};
