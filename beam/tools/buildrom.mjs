#!/usr/bin/env node
// Assembles the film's programs into 4K cartridge images: beam/sunset.bin, beam/maze.bin and beam/banner.bin.
// The same sources run inside the film; these files let you run them in an emulator or on real hardware.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemble } from '../js/vcs/asm.js';
import { ROMS } from '../js/vcs/roms.js';
import { MAZE_SRC } from '../js/vcs/maze.js';
import { BANNERS } from '../js/vcs/banner.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CARTS = [
  { name: 'sunset', src: ROMS.sunset, about: '"Sunset": the program that draws the picture in the film ONE LINE AT A TIME.' },
  { name: 'sunset-signed', src: ROMS.signed, about: '"Sunset, signed": the same picture with a 48-pixel logo in a band at the bottom. From the film ONE LINE AT A TIME.' },
  { name: 'maze', src: MAZE_SRC, about: '"Maze": pellets as bits in RAM, five figures on two sprites. From the film ONE LINE AT A TIME.' },
  { name: 'banner', src: BANNERS.big, about: '"Banner": a 48-pixel picture from two sprites, with one color per line. From the film ONE LINE AT A TIME.' },
];
for (const cart of CARTS) {
  const { rom } = assemble(cart.src);
  const banner = ['; ' + cart.about, '; Atari 2600 (NTSC), 4K, no bank switching.', '', '        processor 6502'].join('\n');
  fs.writeFileSync(path.join(ROOT, cart.name + '.bin'), rom);
  fs.writeFileSync(path.join(ROOT, cart.name + '.asm'), banner + '\n' + cart.src);
  const reset = rom[0xFFC] | (rom[0xFFD] << 8);
  console.log(cart.name + '.bin: ' + rom.length + ' bytes, reset vector $' + reset.toString(16));
}
