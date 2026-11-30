// MOS 6507: a 6502 with 13 address lines and no interrupt pins.
// step() runs one instruction and returns the number of clock cycles it took.
import { BY_CODE } from './ops.js';

const C = 1, Z = 2, I = 4, D = 8, B = 16, U = 32, V = 64, N = 128;

export class CPU {
  constructor(bus) { this.bus = bus; this.a = 0; this.x = 0; this.y = 0; this.sp = 0xFD; this.p = I | U; this.pc = 0; }
  reset() { this.pc = this.bus.read(0xFFFC) | (this.bus.read(0xFFFD) << 8); this.sp = 0xFD; this.p = I | U; }
  nz(v) { this.p = (this.p & ~(N | Z)) | (v & N) | (v ? 0 : Z); return v; }
  push(v) { this.bus.write(0x100 | this.sp, v); this.sp = (this.sp - 1) & 0xFF; }
  pop() { this.sp = (this.sp + 1) & 0xFF; return this.bus.read(0x100 | this.sp); }

  step() {
    const bus = this.bus, op = BY_CODE[bus.read(this.pc)];
    if (!op) throw new Error(`illegal opcode $${bus.read(this.pc).toString(16)} at $${this.pc.toString(16)}`);
    const pc = this.pc, b1 = bus.read((pc + 1) & 0xFFFF), b2 = bus.read((pc + 2) & 0xFFFF);
    this.pc = (pc + op.size) & 0xFFFF;
    let cycles = op.cycles, ea = -1, crossed = false;
    switch (op.mode) {
      case 'imm': ea = (pc + 1) & 0xFFFF; break;
      case 'zp': ea = b1; break;
      case 'zpx': ea = (b1 + this.x) & 0xFF; break;
      case 'zpy': ea = (b1 + this.y) & 0xFF; break;
      case 'abs': ea = b1 | (b2 << 8); break;
      case 'abx': { const base = b1 | (b2 << 8); ea = (base + this.x) & 0xFFFF; crossed = (ea ^ base) > 0xFF; break; }
      case 'aby': { const base = b1 | (b2 << 8); ea = (base + this.y) & 0xFFFF; crossed = (ea ^ base) > 0xFF; break; }
      case 'ind': { const ptr = b1 | (b2 << 8); ea = bus.read(ptr) | (bus.read((ptr & 0xFF00) | ((ptr + 1) & 0xFF)) << 8); break; }
      case 'izx': { const zp = (b1 + this.x) & 0xFF; ea = bus.read(zp) | (bus.read((zp + 1) & 0xFF) << 8); break; }
      case 'izy': { const base = bus.read(b1) | (bus.read((b1 + 1) & 0xFF) << 8); ea = (base + this.y) & 0xFFFF; crossed = (ea ^ base) > 0xFF; break; }
      case 'rel': ea = (this.pc + (b1 < 128 ? b1 : b1 - 256)) & 0xFFFF; break;
    }
    if (op.cross && crossed) cycles++;
    const rd = () => bus.read(ea);
    const branch = (take) => { if (take) { cycles += (ea ^ this.pc) > 0xFF ? 2 : 1; this.pc = ea; } };
    const cmp = (r, v) => { const d = (r - v) & 0x1FF; this.p = (this.p & ~(C | N | Z)) | (r >= v ? C : 0) | (d & N) | ((d & 0xFF) ? 0 : Z); };
    const adc = (v) => {
      const s = this.a + v + (this.p & C);
      this.p = (this.p & ~(C | V)) | (s > 0xFF ? C : 0) | ((~(this.a ^ v) & (this.a ^ s) & 0x80) ? V : 0);
      this.a = this.nz(s & 0xFF);
    };
    const rmw = (f) => { if (op.mode === 'acc') this.a = this.nz(f(this.a)); else bus.write(ea, this.nz(f(rd()))); };
    switch (op.mn) {
      case 'LDA': this.a = this.nz(rd()); break;
      case 'LDX': this.x = this.nz(rd()); break;
      case 'LDY': this.y = this.nz(rd()); break;
      case 'STA': bus.write(ea, this.a); break;
      case 'STX': bus.write(ea, this.x); break;
      case 'STY': bus.write(ea, this.y); break;
      case 'TAX': this.x = this.nz(this.a); break;
      case 'TAY': this.y = this.nz(this.a); break;
      case 'TXA': this.a = this.nz(this.x); break;
      case 'TYA': this.a = this.nz(this.y); break;
      case 'TSX': this.x = this.nz(this.sp); break;
      case 'TXS': this.sp = this.x; break;
      case 'INX': this.x = this.nz((this.x + 1) & 0xFF); break;
      case 'INY': this.y = this.nz((this.y + 1) & 0xFF); break;
      case 'DEX': this.x = this.nz((this.x - 1) & 0xFF); break;
      case 'DEY': this.y = this.nz((this.y - 1) & 0xFF); break;
      case 'INC': rmw((v) => (v + 1) & 0xFF); break;
      case 'DEC': rmw((v) => (v - 1) & 0xFF); break;
      case 'ASL': rmw((v) => { this.p = (this.p & ~C) | (v >> 7); return (v << 1) & 0xFF; }); break;
      case 'LSR': rmw((v) => { this.p = (this.p & ~C) | (v & 1); return v >> 1; }); break;
      case 'ROL': rmw((v) => { const c = this.p & C; this.p = (this.p & ~C) | (v >> 7); return ((v << 1) | c) & 0xFF; }); break;
      case 'ROR': rmw((v) => { const c = this.p & C; this.p = (this.p & ~C) | (v & 1); return (v >> 1) | (c << 7); }); break;
      case 'AND': this.a = this.nz(this.a & rd()); break;
      case 'ORA': this.a = this.nz(this.a | rd()); break;
      case 'EOR': this.a = this.nz(this.a ^ rd()); break;
      case 'ADC': adc(rd()); break;
      case 'SBC': adc(rd() ^ 0xFF); break;
      case 'CMP': cmp(this.a, rd()); break;
      case 'CPX': cmp(this.x, rd()); break;
      case 'CPY': cmp(this.y, rd()); break;
      case 'BIT': { const v = rd(); this.p = (this.p & ~(N | V | Z)) | (v & (N | V)) | ((v & this.a) ? 0 : Z); break; }
      case 'BCC': branch(!(this.p & C)); break;
      case 'BCS': branch(!!(this.p & C)); break;
      case 'BNE': branch(!(this.p & Z)); break;
      case 'BEQ': branch(!!(this.p & Z)); break;
      case 'BPL': branch(!(this.p & N)); break;
      case 'BMI': branch(!!(this.p & N)); break;
      case 'BVC': branch(!(this.p & V)); break;
      case 'BVS': branch(!!(this.p & V)); break;
      case 'JMP': this.pc = ea; break;
      case 'JSR': { const ret = (this.pc - 1) & 0xFFFF; this.push(ret >> 8); this.push(ret & 0xFF); this.pc = ea; break; }
      case 'RTS': { const lo = this.pop(); this.pc = ((lo | (this.pop() << 8)) + 1) & 0xFFFF; break; }
      case 'RTI': { this.p = (this.pop() & ~B) | U; const lo = this.pop(); this.pc = lo | (this.pop() << 8); break; }
      case 'PHA': this.push(this.a); break;
      case 'PLA': this.a = this.nz(this.pop()); break;
      case 'PHP': this.push(this.p | B | U); break;
      case 'PLP': this.p = (this.pop() & ~B) | U; break;
      case 'CLC': this.p &= ~C; break;
      case 'SEC': this.p |= C; break;
      case 'CLD': this.p &= ~D; break;
      case 'SED': this.p |= D; break;
      case 'CLI': this.p &= ~I; break;
      case 'SEI': this.p |= I; break;
      case 'CLV': this.p &= ~V; break;
      case 'NOP': break;
      case 'BRK': { const ret = (pc + 2) & 0xFFFF; this.push(ret >> 8); this.push(ret & 0xFF); this.push(this.p | B | U); this.p |= I; this.pc = bus.read(0xFFFE) | (bus.read(0xFFFF) << 8); break; }
    }
    return cycles;
  }
}
