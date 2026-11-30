// The console: a 6507, a TIA, 128 bytes of RAM in the RIOT chip, and a 4K cartridge.
// It also keeps a trace of which instruction ran at which beam position, which is
// what lets the film show code and beam side by side.
import { CPU } from './cpu.js';
import { TIA, CLOCKS, REG } from './tia.js';
import { assemble } from './asm.js';

export class VCS {
  constructor(source) {
    this.program = assemble(source);
    this.rom = this.program.rom;
    this.ram = new Uint8Array(128);
    this.tia = new TIA();
    this.cpu = new CPU(this);
    this.pending = null;
    this.cycles = 0;                       // CPU cycles since power-on
    this.timerN = 0; this.timerAt = 0; this.interval = 1024;
    this.trace = null;
    this.cpu.reset();
  }
  read(a) {
    a &= 0x1FFF;
    if (a & 0x1000) return this.rom[a & 0xFFF];
    if (!(a & 0x80)) return (a & 0x0F) >= 8 ? 0x80 : 0;            // TIA inputs: nothing pressed, no collisions
    if (!(a & 0x200)) return this.ram[a & 0x7F];
    if ((a & 0x297) === 0x284) return this.intim();                // INTIM
    return 0xFF;                                                   // joysticks at rest, switches up
  }
  write(a, v) {
    a &= 0x1FFF;
    if (a & 0x1000) return;
    if (!(a & 0x80)) { this.pending = { reg: a & 0x3F, v }; return; }   // TIA: lands when the instruction ends
    if (!(a & 0x200)) { this.ram[a & 0x7F] = v; return; }
    if ((a & 0x294) === 0x294) { this.interval = [1, 8, 64, 1024][a & 3]; this.timerN = v; this.timerAt = this.cycles; }
  }
  // RIOT timer: drops by one right after the write, then once per interval; after zero it runs down every cycle
  intim() {
    const e = this.cycles - this.timerAt, n = this.timerN, iv = this.interval;
    if (e < 1) return n;
    const v = n - 1 - Math.floor((e - 1) / iv);
    return v >= 0 ? v : (0xFF - (e - 1 - n * iv)) & 0xFF;
  }
  tick(cycles) { this.tia.advance(cycles * 3); this.cycles += cycles; }

  // one instruction, including the wait if it wrote to WSYNC
  step() {
    const tia = this.tia, pc = this.cpu.pc, line = tia.line, clock = tia.clock, frames = tia.frames;
    const cycles = this.cpu.step();
    this.tick(cycles);
    let halted = 0;
    if (this.pending) {
      const { reg, v } = this.pending; this.pending = null;
      tia.write(reg, v);
      if (reg === REG.WSYNC && tia.clock !== 0) { halted = (CLOCKS - tia.clock) / 3; this.tick(halted); }
    }
    this.lastHalt = halted;
    if (this.trace) this.trace.push({ pc, line, clock, cycles, halted, newFrame: tia.frames !== frames });
    return cycles + halted;
  }

  // run until the TIA has completed one more picture; returns it with the trace of that picture
  runFrame(withTrace = false) {
    const tia = this.tia, start = tia.frames;
    this.trace = withTrace ? [] : null;
    let guard = 0;
    while (tia.frames === start) { this.step(); if (++guard > 200000) throw new Error('program never ends its frame'); }
    const trace = this.trace; this.trace = null;
    return { pixels: tia.done, lines: tia.doneLines, trace };
  }
}
