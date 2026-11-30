// Runs the film's cartridges in the simulated console and hands out what the scenes need:
// pictures as textures, the trace of which instruction ran where, and the TIA registers line by line.
import { VCS } from './vcs/vcs.js';
import { ROMS, pokeSunset } from './vcs/roms.js';
import { ntscPalette, CLOCKS, BLANK, SYNC } from './vcs/tia.js';
import { MAZE_SRC, pokeMaze } from './vcs/maze.js';
import { BANNERS } from './vcs/banner.js';

export const LINES = 262, TOP = 40;          // display order: 3 sync, 37 blank, 192 picture, 30 overscan
export const N = CLOCKS * LINES;
export const PAR = 12 / 7;
const PAL = ntscPalette();
const row = (line) => (line + 3) % LINES;    // the simulation counts lines from the end of VSYNC; the film from its start

function toRGBA(pixels, out = new Uint8Array(N * 4)) {
  for (let l = 0; l < LINES; l++) {
    const src = l * CLOCKS, dst = row(l) * CLOCKS * 4;
    for (let c = 0; c < CLOCKS; c++) {
      const v = pixels[src + c], o = dst + c * 4;
      if (v & 1) { out[o] = out[o + 1] = out[o + 2] = 0; out[o + 3] = v === SYNC ? 128 : 0; }
      else { out[o] = PAL[v * 3]; out[o + 1] = PAL[v * 3 + 1]; out[o + 2] = PAL[v * 3 + 2]; out[o + 3] = 255; }
    }
  }
  return out;
}

const REGS = (tia) => ({ colubk: tia.colubk, colupf: tia.colupf, colup0: tia.colup0, colup1: tia.colup1, pf0: tia.pf0, pf1: tia.pf1, pf2: tia.pf2,
  grp0: tia.grp[0], grp1: tia.grp[1], xp0: tia.xp[0], xp1: tia.xp[1], vblank: tia.vblank, vsync: tia.vsync });

// one picture with everything known about how it was made
function record(vcs) {
  const tia = vcs.tia, start = tia.frames, trace = [], regs = new Array(LINES);
  let guard = 0;
  while (tia.frames === start) {
    const pc = vcs.cpu.pc, line = tia.line, clock = tia.clock;
    const cycles = vcs.step() - vcs.lastHalt;
    trace.push({ pc, at: row(line) * CLOCKS + clock, cycles, wait: vcs.lastHalt, src: vcs.program.lineAt[pc], a: vcs.cpu.a, x: vcs.cpu.x, y: vcs.cpu.y });
    const reached = tia.frames !== start ? LINES : tia.line;        // every line the beam has finished gets a snapshot
    for (let l = line; l < reached && l < LINES; l++) regs[row(l)] = REGS(tia);
    if (++guard > 200000) throw new Error('program never ends its frame');
  }
  for (let l = 0; l < LINES; l++) if (!regs[l]) regs[l] = regs[(l + LINES - 1) % LINES] || REGS(tia);
  trace.sort((p, q) => p.at - q.at);
  return { rgba: toRGBA(tia.done), trace, regs, ram: vcs.ram.slice() };
}

export class Machine {
  constructor() {
    this.pal = PAL;
    this.programs = {}; this.shots = {};
    for (const name of Object.keys(ROMS)) {
      const vcs = new VCS(ROMS[name]);
      vcs.runFrame(); vcs.runFrame();
      this.programs[name] = vcs.program;
      if (name === 'sunset') { this.vcs = vcs; pokeSunset(vcs, 600); }
      if (name === 'signed') { this.vcs2 = vcs; pokeSunset(vcs, 600); }
      this.shots[name] = record(vcs);
    }
    this.live = { n: -1, rgba: new Uint8Array(N * 4), ram: new Uint8Array(128), version: 0 };
    this.live2 = { n: -1, rgba: new Uint8Array(N * 4), ram: new Uint8Array(128), version: 0 };      // the signed version of the program
    // the third cartridge: the 48-pixel sprite, in four versions
    for (const [name, src] of Object.entries(BANNERS)) {
      const vcs = new VCS(src); vcs.runFrame(); vcs.runFrame();
      this.programs[`bn_${name}`] = vcs.program; this.shots[`bn_${name}`] = record(vcs);
    }
    // the second cartridge: the maze game
    this.mazeVcs = new VCS(MAZE_SRC); this.mazeVcs.runFrame(); this.mazeVcs.runFrame();
    this.programs.maze = this.mazeVcs.program;
    this.mz = { n: -1, rgba: new Uint8Array(N * 4), ram: new Uint8Array(128), version: 0 };
    this.mzThumb = [0, 1, 2, 3].map(() => ({ n: -1, rgba: new Uint8Array(N * 4), version: 0 }));
    this.custom = new Map();
  }
  // the sunset program's picture number n: boat, birds and sea move with it
  sunsetAt(n, signed = false) {
    const live = signed ? this.live2 : this.live;
    if (n !== live.n) {
      const vcs = signed ? this.vcs2 : this.vcs, tia = vcs.tia, start = tia.frames, regs = live.regs || (live.regs = new Array(LINES));
      pokeSunset(vcs, Math.max(0, n - 1));
      while (tia.frames === start) {
        const line = tia.line; vcs.step();
        const reached = tia.frames !== start ? LINES : tia.line;
        for (let l = line; l < reached && l < LINES; l++) regs[row(l)] = REGS(tia);
      }
      toRGBA(tia.done, live.rgba);
      live.ram.set(vcs.ram); live.n = n; live.version++;
    }
    return live;
  }
  // the same picture with the boat moved to x: only pixels, for smooth sliding
  boatPixels(x, n = 600) {
    const aux = this.aux || (this.aux = { rgba: new Uint8Array(N * 4), version: 0, key: '' });
    const key = `${x}:${n}`;
    if (aux.key !== key) {
      const vcs = this.vcs;
      pokeSunset(vcs, n); vcs.ram[1] = x & 0xFF; vcs.ram[0] = 1;
      toRGBA(vcs.runFrame().pixels, aux.rgba);
      aux.key = key; aux.version++; this.live.n = -1;
    }
    return aux;
  }
  // picture n of the maze game; the thumbnails keep four more pictures at hand
  mazeAt(n, slot = this.mz) {
    if (slot.n !== n) {
      const vcs = this.mazeVcs;
      pokeMaze(vcs, Math.max(0, n - 1));
      toRGBA(vcs.runFrame().pixels, slot.rgba);
      if (slot.ram) slot.ram.set(vcs.ram);
      slot.n = n; slot.version++;
    }
    return slot;
  }
  mazeThumb(i, n) { return this.mazeAt(n, this.mzThumb[i]); }
  // a fully recorded sunset picture with the boat at a chosen position (for the positioning scene)
  boatAt(x, n = 600) {
    const key = `${x}:${n}`;
    if (!this.custom.has(key)) {
      const vcs = new VCS(ROMS.sunset);
      vcs.runFrame(); vcs.runFrame();
      pokeSunset(vcs, n); vcs.ram[1] = x & 0xFF; vcs.ram[0] = 1;       // Frame = 1: the logic leaves the boat where it is
      vcs.runFrame();
      this.custom.set(key, record(vcs));
    }
    return this.custom.get(key);
  }
  // which instruction of a recorded picture is running when the beam is at absolute position p
  static instrAt(trace, p) {
    let lo = 0, hi = trace.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (trace[mid].at <= p) lo = mid; else hi = mid - 1; }
    return lo;
  }
}
