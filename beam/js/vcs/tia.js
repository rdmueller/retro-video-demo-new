// TIA video: the Television Interface Adaptor, modelled one colour clock at a time.
// It knows one scan line: 228 colour clocks, 68 of them horizontal blank, 160 visible.
// Everything vertical is the program's business; the TIA only relays VSYNC and VBLANK.
export const CLOCKS = 228, HBLANK = 68, MAXLINES = 320;
export const BLANK = 1, SYNC = 3;            // odd values mark "no picture" in the frame (colours are even)

export const REG = {
  VSYNC: 0x00, VBLANK: 0x01, WSYNC: 0x02, RSYNC: 0x03, NUSIZ0: 0x04, NUSIZ1: 0x05, COLUP0: 0x06, COLUP1: 0x07,
  COLUPF: 0x08, COLUBK: 0x09, CTRLPF: 0x0A, REFP0: 0x0B, REFP1: 0x0C, PF0: 0x0D, PF1: 0x0E, PF2: 0x0F,
  RESP0: 0x10, RESP1: 0x11, RESM0: 0x12, RESM1: 0x13, RESBL: 0x14, GRP0: 0x1B, GRP1: 0x1C, ENAM0: 0x1D, ENAM1: 0x1E,
  ENABL: 0x1F, HMP0: 0x20, HMP1: 0x21, HMM0: 0x22, HMM1: 0x23, HMBL: 0x24, VDELP0: 0x25, VDELP1: 0x26, VDELBL: 0x27,
  HMOVE: 0x2A, HMCLR: 0x2B, CXCLR: 0x2C,
};
const COPIES = [[0], [0, 16], [0, 32], [0, 16, 32], [0, 64], [0], [0, 32, 64], [0]];
const SCALE = [1, 1, 1, 1, 1, 2, 1, 4];

export class TIA {
  constructor() {
    this.frame = new Uint8Array(CLOCKS * MAXLINES).fill(BLANK);   // the picture being drawn
    this.done = new Uint8Array(CLOCKS * MAXLINES).fill(BLANK);    // the last complete picture
    this.doneLines = 262; this.frames = 0;
    this.reset();
  }
  reset() {
    this.clock = 0; this.line = 0; this.vsync = 0; this.vblank = 0; this.wsync = false;
    this.colup0 = 0; this.colup1 = 0; this.colupf = 0; this.colubk = 0; this.ctrlpf = 0;
    this.pf = 0;                      // 20 playfield bits, bit 19 = leftmost
    this.pf0 = 0; this.pf1 = 0; this.pf2 = 0;
    this.grp = [0, 0]; this.grpOld = [0, 0]; this.vdel = [0, 0]; this.refp = [0, 0]; this.nusiz = [0, 0];
    this.xp = [0, 0]; this.xm = [0, 0]; this.xb = 0;            // horizontal positions, 0..159
    this.enam = [0, 0]; this.enabl = 0;
    this.hm = [0, 0, 0, 0, 0];        // P0 P1 M0 M1 BL, signed
    this.hmoveBlank = false;
  }

  packPF() {
    let v = 0;
    for (let i = 0; i < 4; i++) v = (v << 1) | ((this.pf0 >> (4 + i)) & 1);      // PF0: bits 4..7, low bit first
    for (let i = 7; i >= 0; i--) v = (v << 1) | ((this.pf1 >> i) & 1);           // PF1: high bit first
    for (let i = 0; i < 8; i++) v = (v << 1) | ((this.pf2 >> i) & 1);            // PF2: low bit first
    this.pf = v;
  }

  // a register write, taking effect at the current beam position
  write(reg, v) {
    const x = this.clock - HBLANK;
    switch (reg) {
      case REG.VSYNC: {
        const on = (v >> 1) & 1;
        if (this.vsync && !on) this.newFrame();          // the TV starts a new picture when sync ends
        this.vsync = on; break;
      }
      case REG.VBLANK: this.vblank = (v >> 1) & 1; break;
      case REG.WSYNC: this.wsync = true; break;
      case REG.NUSIZ0: this.nusiz[0] = v; break;
      case REG.NUSIZ1: this.nusiz[1] = v; break;
      case REG.COLUP0: this.colup0 = v & 0xFE; break;
      case REG.COLUP1: this.colup1 = v & 0xFE; break;
      case REG.COLUPF: this.colupf = v & 0xFE; break;
      case REG.COLUBK: this.colubk = v & 0xFE; break;
      case REG.CTRLPF: this.ctrlpf = v; break;
      case REG.REFP0: this.refp[0] = (v >> 3) & 1; break;
      case REG.REFP1: this.refp[1] = (v >> 3) & 1; break;
      case REG.PF0: this.pf0 = v; this.packPF(); break;
      case REG.PF1: this.pf1 = v; this.packPF(); break;
      case REG.PF2: this.pf2 = v; this.packPF(); break;
      // "reset" strobes: the object starts wherever the beam is right now (plus the chip's own delay)
      case REG.RESP0: this.xp[0] = x < 0 ? 3 : (x + 5) % 160; break;
      case REG.RESP1: this.xp[1] = x < 0 ? 3 : (x + 5) % 160; break;
      case REG.RESM0: this.xm[0] = x < 0 ? 2 : (x + 4) % 160; break;
      case REG.RESM1: this.xm[1] = x < 0 ? 2 : (x + 4) % 160; break;
      case REG.RESBL: this.xb = x < 0 ? 2 : (x + 4) % 160; break;
      case REG.GRP0: this.grpOld[1] = this.grp[1]; this.grp[0] = v; break;
      case REG.GRP1: this.grpOld[0] = this.grp[0]; this.grp[1] = v; break;
      case REG.ENAM0: this.enam[0] = (v >> 1) & 1; break;
      case REG.ENAM1: this.enam[1] = (v >> 1) & 1; break;
      case REG.ENABL: this.enabl = (v >> 1) & 1; break;
      case REG.HMP0: case REG.HMP1: case REG.HMM0: case REG.HMM1: case REG.HMBL: {
        const n = v >> 4; this.hm[reg - REG.HMP0] = n < 8 ? n : n - 16; break;
      }
      case REG.VDELP0: this.vdel[0] = v & 1; break;
      case REG.VDELP1: this.vdel[1] = v & 1; break;
      case REG.HMOVE: {
        const mv = (p, d) => (((p - d) % 160) + 160) % 160;         // positive values move left
        this.xp[0] = mv(this.xp[0], this.hm[0]); this.xp[1] = mv(this.xp[1], this.hm[1]);
        this.xm[0] = mv(this.xm[0], this.hm[2]); this.xm[1] = mv(this.xm[1], this.hm[3]); this.xb = mv(this.xb, this.hm[4]);
        if (this.clock < HBLANK) this.hmoveBlank = true;             // the famous black comb at the left edge
        break;
      }
      case REG.HMCLR: this.hm.fill(0); break;
    }
  }

  newFrame() {
    const t = this.done; this.done = this.frame; this.frame = t;
    this.doneLines = this.line; this.frames++;
    this.frame.fill(BLANK);
    this.line = 0;
  }

  player(i, x) {
    const g = this.vdel[i] ? this.grpOld[i] : this.grp[i];
    if (!g) return 0;
    const n = this.nusiz[i] & 7, s = SCALE[n];
    for (const off of COPIES[n]) {
      const d = (((x - this.xp[i] - off) % 160) + 160) % 160;
      if (d < 8 * s) { const b = Math.floor(d / s); if ((g >> (this.refp[i] ? b : 7 - b)) & 1) return 1; }
    }
    return 0;
  }
  missile(i, x) {
    if (!this.enam[i]) return 0;
    const n = this.nusiz[i], w = 1 << ((n >> 4) & 3);
    for (const off of COPIES[n & 7]) if (((((x - this.xm[i] - off) % 160) + 160) % 160) < w) return 1;
    return 0;
  }

  pixel(x) {
    if (this.hmoveBlank && x < 8) return 0;
    const idx = x >> 2, half = idx >= 20;
    const bit = half ? ((this.ctrlpf & 1) ? 39 - idx : idx - 20) : idx;
    const pf = (this.pf >> (19 - bit)) & 1;
    const bl = this.enabl && ((((x - this.xb) % 160) + 160) % 160) < (1 << ((this.ctrlpf >> 4) & 3)) ? 1 : 0;
    const p0 = this.player(0, x) || this.missile(0, x), p1 = this.player(1, x) || this.missile(1, x);
    const pfCol = (this.ctrlpf & 2) && pf ? (half ? this.colup1 : this.colup0) : this.colupf;
    if (this.ctrlpf & 4) { if (pf || bl) return pfCol; if (p0) return this.colup0; if (p1) return this.colup1; return this.colubk; }
    if (p0) return this.colup0;
    if (p1) return this.colup1;
    if (pf || bl) return pfCol;
    return this.colubk;
  }

  // advance the beam by n colour clocks
  advance(n) {
    for (let k = 0; k < n; k++) {
      if (this.line < MAXLINES) {
        const x = this.clock - HBLANK;
        this.frame[this.line * CLOCKS + this.clock] = this.vsync ? SYNC : (x < 0 || this.vblank) ? BLANK : this.pixel(x);
      }
      if (++this.clock === CLOCKS) { this.clock = 0; this.line++; this.wsync = false; this.hmoveBlank = false; }
    }
  }
}

// NTSC palette: 16 hues x 8 luminances. Each hue runs from a dark to a light anchor colour;
// the steps in between follow the brightness curve of the real chip.
const DARK = ['000000', '484800', '7c2c00', '901c00', '940000', '840064', '500084', '140090', '000094', '001c88', '003064', '004030', '004400', '143c00', '303800', '482c00'];
const LIGHT = ['ececec', 'fcfc54', 'ecc860', 'fcbc74', 'fc9090', 'ec8ce0', 'd48cfc', 'bc90fc', '8490fc', '84c8fc', '84e0fc', '84fcd4', '90fc90', 'c8fc84', 'e0ec7c', 'fce070'];
const GREY = [0, 0.314, 0.47, 0.602, 0.72, 0.814, 0.907, 1], STEP = [0, 0.183, 0.344, 0.5, 0.639, 0.767, 0.889, 1];
export function ntscPalette() {
  const pal = new Uint8Array(256 * 3), ch = (h, k) => parseInt(h.slice(k * 2, k * 2 + 2), 16);
  for (let c = 0; c < 256; c++) {
    const hue = c >> 4, f = (hue ? STEP : GREY)[(c >> 1) & 7];
    for (let k = 0; k < 3; k++) pal[c * 3 + k] = Math.round(ch(DARK[hue], k) + (ch(LIGHT[hue], k) - ch(DARK[hue], k)) * f);
  }
  return pal;
}
