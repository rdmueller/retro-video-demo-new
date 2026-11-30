#!/usr/bin/env node
// Assembles the film's main program into a 4K cartridge image: beam/sunset.bin.
// The same source runs inside the film; this file lets you run it in an emulator or on real hardware.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemble } from '../js/vcs/asm.js';
import { ROMS } from '../js/vcs/roms.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { rom, sym } = assemble(ROMS.sunset);
const banner = [
  '; "Sunset": the program that draws the picture in the film ONE LINE AT A TIME.',
  '; Atari 2600 (NTSC), 4K, no bank switching.',
  '',
  '        processor 6502',
].join('\n');
fs.writeFileSync(path.join(ROOT, 'sunset.bin'), rom);
fs.writeFileSync(path.join(ROOT, 'sunset.asm'), banner + '\n' + ROMS.sunset);
const reset = rom[0xFFC] | (rom[0xFFD] << 8);
console.log('sunset.bin: ' + rom.length + ' bytes, reset vector $' + reset.toString(16) + ', tables from $' + sym.SkyCol.toString(16));
