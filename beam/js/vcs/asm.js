// A small two-pass 6502 assembler (DASM-flavoured), enough for the film's 4K programs.
//   label:  mnemonic operand   ; comment
//   NAME = expression          org $F000        .byte 1,2,3        .word Reset
// Expressions: $hex %binary decimal, symbols, + - * /, <low >high, * = current address.
import { BY_NAME, BY_CODE, SIZE } from './ops.js';

const BRANCH = new Set(['BCC', 'BCS', 'BEQ', 'BMI', 'BNE', 'BPL', 'BVC', 'BVS']);

function evaluate(src, sym, pc, strict) {
  let i = 0, known = true;
  const ws = () => { while (src[i] === ' ' || src[i] === '\t') i++; };
  const atom = () => {
    ws();
    const c = src[i];
    if (c === '<') { i++; return atom() & 0xFF; }
    if (c === '>') { i++; return (atom() >> 8) & 0xFF; }
    if (c === '-') { i++; return -atom(); }
    if (c === '(') { i++; const v = expr(); ws(); if (src[i] === ')') i++; return v; }
    if (c === '$') { const m = /^\$([0-9a-fA-F]+)/.exec(src.slice(i)); i += m[0].length; return parseInt(m[1], 16); }
    if (c === '%') { const m = /^%([01]+)/.exec(src.slice(i)); i += m[0].length; return parseInt(m[1], 2); }
    if (c === '*') { i++; return pc; }
    let m = /^[0-9]+/.exec(src.slice(i));
    if (m) { i += m[0].length; return parseInt(m[0], 10); }
    m = /^[A-Za-z_.][A-Za-z0-9_.]*/.exec(src.slice(i));
    if (!m) throw new Error(`bad expression "${src}"`);
    i += m[0].length;
    if (!(m[0] in sym)) { if (strict) throw new Error(`unknown symbol ${m[0]}`); known = false; return 0xFFFF; }
    return sym[m[0]];
  };
  const term = () => { let v = atom(); for (;;) { ws(); if (src[i] === '*') { i++; v *= atom(); } else if (src[i] === '/') { i++; v = Math.floor(v / atom()); } else return v; } };
  const expr = () => { let v = term(); for (;;) { ws(); if (src[i] === '+') { i++; v += term(); } else if (src[i] === '-') { i++; v -= term(); } else return v; } };
  const value = expr();
  return { value, known };
}

// operand text -> { mode family, expression }
function operand(mn, text) {
  const t = text.trim();
  if (!t) return { fam: 'imp' };
  if (/^a$/i.test(t)) return { fam: 'acc' };
  if (t[0] === '#') return { fam: 'imm', ex: t.slice(1) };
  let m;
  if ((m = /^\((.+),\s*x\s*\)$/i.exec(t))) return { fam: 'izx', ex: m[1] };
  if ((m = /^\((.+)\)\s*,\s*y$/i.exec(t))) return { fam: 'izy', ex: m[1] };
  if ((m = /^\((.+)\)$/.exec(t))) return { fam: 'ind', ex: m[1] };
  if ((m = /^(.+),\s*x$/i.exec(t))) return { fam: 'x', ex: m[1] };
  if ((m = /^(.+),\s*y$/i.exec(t))) return { fam: 'y', ex: m[1] };
  return { fam: BRANCH.has(mn) ? 'rel' : 'plain', ex: t };
}

function pickMode(mn, op, sym, pc, strict) {
  const modes = BY_NAME[mn];
  if (op.fam === 'imp') return { mode: modes.imp !== undefined ? 'imp' : 'acc', value: 0 };
  if (op.fam === 'acc') return { mode: 'acc', value: 0 };
  const { value, known } = evaluate(op.ex, sym, pc, strict);
  if (op.fam === 'imm' || op.fam === 'izx' || op.fam === 'izy' || op.fam === 'ind' || op.fam === 'rel') return { mode: op.fam, value };
  const [zp, ab] = op.fam === 'x' ? ['zpx', 'abx'] : op.fam === 'y' ? ['zpy', 'aby'] : ['zp', 'abs'];
  const small = known && value >= 0 && value < 0x100;
  return { mode: small && modes[zp] !== undefined ? zp : ab, value };
}

export function assemble(source) {
  const sym = {}, rows = [];
  const text = source.split('\n');
  for (let n = 0; n < text.length; n++) {
    const raw = text[n];
    let line = raw.replace(/;.*$/, '').replace(/\s+$/, '');
    const row = { n, raw, label: null, mn: null, op: '', dir: null };
    rows.push(row);
    if (!line.trim()) continue;
    let m;
    if ((m = /^\s*([A-Za-z_.][A-Za-z0-9_.]*)\s*(?:=|\bequ\b)\s*(.+)$/i.exec(line))) { row.dir = 'equ'; row.label = m[1]; row.op = m[2]; continue; }
    if ((m = /^([A-Za-z_.][A-Za-z0-9_.]*):?\s*(.*)$/.exec(line)) && !/^\s/.test(line)) { row.label = m[1]; line = m[2]; } else line = line.trim();
    if (!line) continue;
    m = /^(\.?[A-Za-z]+)\s*(.*)$/.exec(line);
    const word = m[1].toUpperCase();
    if (word === 'ORG' || word === '.ORG') { row.dir = 'org'; row.op = m[2]; }
    else if (word === '.BYTE' || word === 'DC.B' || word === 'BYTE') { row.dir = 'byte'; row.op = m[2]; }
    else if (word === '.WORD' || word === 'DC.W' || word === 'WORD') { row.dir = 'word'; row.op = m[2]; }
    else if (word === 'PROCESSOR' || word === 'SEG') { row.dir = 'skip'; }
    else if (BY_NAME[word]) { row.mn = word; row.op = m[2]; }
    else throw new Error(`line ${n + 1}: unknown instruction "${m[1]}"`);
  }

  const out = new Uint8Array(0x10000), used = new Uint8Array(0x10000);
  for (let pass = 0; pass < 2; pass++) {
    let pc = 0xF000;
    const strict = pass === 1;
    for (const row of rows) {
      try {
        if (row.dir === 'equ') { sym[row.label] = evaluate(row.op, sym, pc, strict).value; continue; }
        if (row.dir === 'org') { pc = evaluate(row.op, sym, pc, true).value; if (row.label) sym[row.label] = pc; continue; }
        if (row.label) sym[row.label] = pc;
        row.addr = pc;
        if (row.dir === 'byte' || row.dir === 'word') {
          const items = row.op.split(',').map((s) => s.trim()).filter(Boolean), w = row.dir === 'word' ? 2 : 1;
          if (strict) {
            items.forEach((s, k) => { const v = evaluate(s, sym, pc, true).value; out[pc + k * w] = v & 0xFF; if (w === 2) out[pc + k * w + 1] = (v >> 8) & 0xFF; });
            for (let k = 0; k < items.length * w; k++) { if (used[pc + k]) throw new Error('data overlaps something assembled earlier'); used[pc + k] = 1; }
          }
          row.size = items.length * w; pc += row.size; continue;
        }
        if (!row.mn) continue;
        const { mode, value } = pickMode(row.mn, operand(row.mn, row.op), sym, pc, strict);
        if (pass === 0) row.mode = mode; else if (mode !== row.mode && !(SIZE[mode] === SIZE[row.mode])) throw new Error('addressing mode changed between passes');
        const code = BY_NAME[row.mn][row.mode];
        if (code === undefined) throw new Error(`${row.mn} has no ${row.mode} mode`);
        row.size = SIZE[row.mode]; row.cycles = BY_CODE[code].cycles;
        if (strict) {
          out[pc] = code;
          if (row.mode === 'rel') { const d = value - (pc + 2); if (d < -128 || d > 127) throw new Error('branch out of range'); out[pc + 1] = d & 0xFF; }
          else if (row.size === 2) out[pc + 1] = value & 0xFF;
          else if (row.size === 3) { out[pc + 1] = value & 0xFF; out[pc + 2] = (value >> 8) & 0xFF; }
          for (let k = 0; k < row.size; k++) { if (used[pc + k]) throw new Error('code overlaps something assembled earlier'); used[pc + k] = 1; }
        }
        pc += row.size;
      } catch (e) { throw new Error(`line ${row.n + 1}: ${e.message}\n  ${row.raw}`); }
    }
  }
  const lineAt = new Int32Array(0x10000).fill(-1);
  for (const row of rows) if (row.mn) lineAt[row.addr] = row.n;
  return { rom: out.slice(0xF000, 0x10000), sym, rows, lineAt, text };
}
