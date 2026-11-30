// A second cartridge for the film: a small maze game that shows what a program keeps
// in its 128 bytes. The maze is in ROM. The pellets are 20 bytes of RAM, one bit each,
// copied into the playfield registers line by line. One hero and four chasers share
// the TIA's two sprites: each picture shows the hero and only one of the chasers.
//
// The playfield is asymmetric: PF1 and PF2 are written twice per line, once for the
// left half of the screen and once, timed to the beam, for the right half.

const hex = (v) => '$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const bin = (v) => '%' + (v & 0xFF).toString(2).padStart(8, '0');

export const MAZE = {
  LANES: 5, TOP: 10, LANE_H: 28, WALL_H: 8, PELLET_LINE: 13, SPRITE_LINE: 8, SPRITE_H: 12,
  laneTop: (lane) => 10 + lane * 36,
  // pellet columns: picture x of the left edge of pellet j in the left and the right half
  pelletX: (col) => (col < 8 ? 16 + 8 * col : 96 + 8 * (col - 8)),
  CH_LANE: [1, 3, 0, 4], CH_COLOR: [0xC8, 0x68, 0x38, 0x98], CH_X0: [20, 60, 100, 140], CH_DIR0: [0, 1, 0, 1],
  RAM: { Frame: 0, HeroX: 1, HeroLane: 2, ChX: 3, ChDir: 7, P0Ptr: 11, P1Ptr: 13, Pellets: 16 },
};
const WALLS = [            // PF1 left, PF2 left, PF1 right, PF2 right for the six wall bands
  [0xFF, 0xFF, 0xFF, 0xFF],
  [0xFF, 0x3F, 0xF3, 0xFF],
  [0x3F, 0xFF, 0xFF, 0xFC],
  [0xFF, 0xF3, 0x3F, 0xFF],
  [0xFC, 0xFF, 0xFF, 0x3F],
  [0xFF, 0xFF, 0xFF, 0xFF],
];
const HERO = [0b00111000, 0b01111100, 0b01101111, 0b01101111, 0b01111100, 0b11111100, 0b11111110, 0b11111110, 0b01111100, 0b01111100, 0b00101000, 0b00101000];
const CHASER = [0b10000001, 0b01000010, 0b00111100, 0b01111110, 0b11011011, 0b11011011, 0b11111111, 0b11111111, 0b01111110, 0b01111110, 0b00100100, 0b01000010];

export const SPRITE = { hero: HERO, chaser: CHASER };

// a sprite as a full-height table for one lane: entry y describes visible line 192 - y
function spritePage(rows, lane) {
  const v0 = MAZE.laneTop(lane) + MAZE.SPRITE_LINE, t = new Array(193).fill(0);
  rows.forEach((g, i) => { t[192 - (v0 + i)] = g; });
  const out = [];
  for (let i = 0; i < t.length; i += 16) out.push('        .byte ' + t.slice(i, i + 16).map(hex).join(','));
  return out.join('\n');
}

const SPRITES = `        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser`;
const nops = (n) => Array(n).fill('        nop').join('\n');
const loopEnd = (name, end) => `        dey
        cpy #${end}
        bne ${name}`;

// a band of wall: the same four bytes on every line, straight from the program
const wallBand = (k, end) => `Wall${k}:  sta WSYNC
Wall${k}In:
${SPRITES}
        lda #${bin(WALLS[k][0])}
        sta PF1         ; wall, left half
        lda #${bin(WALLS[k][1])}
        sta PF2
        lda #${bin(WALLS[k][2])}
${nops(5)}
        sta PF1         ; wall, right half
        lda #${bin(WALLS[k][3])}
${nops(3)}
        sta PF2
${loopEnd(`Wall${k}`, end)}`;
// lane lines without pellets
const emptyBand = (name, end) => `${name}: sta WSYNC
${SPRITES}
        lda #0
        sta PF1
        sta PF2
${loopEnd(name, end)}`;
// the two pellet lines of a lane: the playfield comes from RAM
const pelletBand = (k, end) => `Dots${k}:  sta WSYNC       ; wait for the beam
${SPRITES}
        lda Pellets+${4 * k}
        sta PF1         ; pellets, left half: 8 bits from RAM
        lda Pellets+${4 * k + 1}
        sta PF2
        lda Pellets+${4 * k + 2}
${nops(4)}
        sta PF1         ; pellets, right half: the beam has passed the left
        lda Pellets+${4 * k + 3}
${nops(2)}
        sta PF2
${loopEnd(`Dots${k}`, end)}`;

function kernel() {
  const parts = [];
  let v = 0;
  for (let k = 0; k <= MAZE.LANES; k++) {
    const h = k === 0 || k === MAZE.LANES ? 10 : MAZE.WALL_H;
    v += h; parts.push(wallBand(k, 192 - v));
    if (k === MAZE.LANES) break;
    v += MAZE.PELLET_LINE; parts.push(emptyBand(`Above${k}`, 192 - v));
    v += 2; parts.push(pelletBand(k, 192 - v));
    v += MAZE.LANE_H - MAZE.PELLET_LINE - 2; parts.push(emptyBand(`Below${k}`, 192 - v));
  }
  return parts.join('\n');
}

export const MAZE_SRC = `
VSYNC   = $00
VBLANK  = $01
WSYNC   = $02
COLUP0  = $06
COLUP1  = $07
COLUPF  = $08
COLUBK  = $09
REFP0   = $0B
PF0     = $0D
PF1     = $0E
PF2     = $0F
RESP0   = $10
GRP0    = $1B
GRP1    = $1C
HMP0    = $20
HMOVE   = $2A
INTIM   = $284
TIM64T  = $296

Frame    = $80          ; RAM: everything the game remembers
HeroX    = $81
HeroLane = $82
ChX      = $83          ; four chasers: position ...
ChDir    = $87          ; ... and direction
P0Ptr    = $8B
P1Ptr    = $8D
Pellets  = $90          ; 20 bytes: 5 lanes, 4 playfield bytes each, one bit per pellet

        org $F000
Reset:  sei
        cld
        ldx #$FF
        txs
        lda #0
Clear:  sta 0,x
        dex
        bne Clear
        lda #$A6
        sta COLUPF      ; walls and pellets share one color
        lda #$0E
        sta COLUP0
        ldx #3
Init:   lda ChStart,x
        sta ChX,x
        lda ChWay,x
        sta ChDir,x
        dex
        bpl Init
        jsr Refill

NewFrame:
        lda #2
        sta VSYNC
        sta WSYNC
        sta WSYNC
        sta WSYNC
        lda #0
        sta VSYNC
        lda #44
        sta TIM64T
        jsr Logic       ; the game runs while the beam is off screen
Wait:   lda INTIM
        bne Wait
        lda #${bin(WALLS[0][0])}
        sta PF1
        lda #${bin(WALLS[0][1])}
        sta PF2
        ldy #192
        ldx #0
        sta WSYNC
        stx VBLANK      ; beam on
        beq Wall0In

${kernel()}

        sta WSYNC
        lda #2
        sta VBLANK      ; beam off
        lda #0
        sta PF1
        sta PF2
        sta GRP0
        sta GRP1
        ldx #30
Over:   sta WSYNC
        dex
        bne Over
        jmp NewFrame

Logic:  inc Frame
        lda Frame
        and #3
        bne Chase       ; the hero moves every fourth picture
        lda HeroLane
        lsr
        bcs GoLeft      ; odd lanes run right to left
        inc HeroX
        lda HeroX
        cmp #153
        bcc Eat
        bcs NextLane
GoLeft: dec HeroX
        lda HeroX
        cmp #$FF
        bne Eat
NextLane:
        inc HeroLane
        lda HeroLane
        cmp #5
        bcc Turn
        lda #0
        sta HeroLane
        jsr Refill      ; all lanes done: fresh pellets
Turn:   ldx #0
        lda HeroLane
        lsr
        bcc Start
        ldx #152
Start:  stx HeroX

Eat:    lda HeroX       ; is the hero on a pellet?
        sec
        sbc #11
        bcc Chase
        cmp #57
        bcc Column      ; left half
        sbc #80
        bcc Chase
        cmp #57
        bcs Chase
        ora #64         ; right half
Column: tax
        and #7
        bne Chase       ; between two pellets
        txa
        lsr
        lsr
        lsr
        tay             ; pellet column 0..15
        lda HeroLane
        asl
        asl
        clc
        adc ColByte,y
        tax
        lda Pellets,x
        and ColMask,y   ; eating a pellet: clear one bit
        sta Pellets,x

Chase:  lda Frame       ; four chasers, one sprite: they take turns
        and #3
        tax
        lda ChDir,x
        bne ChLeft
        inc ChX,x
        inc ChX,x
        lda ChX,x
        cmp #144
        bcc Show
        lda #1
        sta ChDir,x
        bne Show
ChLeft: dec ChX,x
        dec ChX,x
        lda ChX,x
        cmp #9
        bcs Show
        lda #0
        sta ChDir,x
Show:   lda ChColor,x
        sta COLUP1
        ldy ChLane,x
        lda ChaserPage,y
        sta P1Ptr+1
        ldy HeroLane
        lda HeroPage,y
        sta P0Ptr+1
        tya
        lsr
        lda #0
        bcc Face
        lda #8
Face:   sta REFP0       ; the hero looks where it goes
        lda ChX,x
        ldx #1
        jsr SetX        ; place this picture's chaser
        lda HeroX
        ldx #0
        jsr SetX        ; place the hero
        sta WSYNC
        sta HMOVE
        rts

Refill: ldx #19
Fill:   txa
        lsr
        lda #%10101010
        bcc Even
        lda #%01010101
Even:   sta Pellets,x
        dex
        bpl Fill
        rts

SetX:   sta WSYNC
        sec
Div15:  sbc #15
        bcs Div15
        eor #7
        asl
        asl
        asl
        asl
        sta HMP0,x
        sta RESP0,x
        rts

ChStart:    .byte ${MAZE.CH_X0.join(', ')}
ChWay:      .byte ${MAZE.CH_DIR0.join(', ')}
ChLane:     .byte ${MAZE.CH_LANE.join(', ')}
ChColor:    .byte ${MAZE.CH_COLOR.map(hex).join(', ')}
ColByte:    .byte 0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3
ColMask:    .byte $7F,$DF,$F7,$FD,$FE,$FB,$EF,$BF,$7F,$DF,$F7,$FD,$FE,$FB,$EF,$BF
HeroPage:   .byte >Hero0, >Hero1, >Hero2, >Hero3, >Hero4
ChaserPage: .byte >Chaser0, >Chaser1, >Chaser2, >Chaser3, >Chaser4

${[0, 1, 2, 3, 4].map((l) => `        org ${hex(0xF6 + l)}00\nHero${l}:\n${spritePage(HERO, l)}`).join('\n')}
${[0, 1, 2, 3, 4].map((l) => `        org ${hex(0xFB + l)}00\nChaser${l}:\n${spritePage(CHASER, l)}`).join('\n')}

        org $FFFC
        .word Reset
        .word Reset
`;

// The game's logic again, in JavaScript: the state after n pictures. It lets the film jump to any moment.
export function mazeState(n) {
  const s = { frame: 0, heroX: 0, heroLane: 0, chX: [...MAZE.CH_X0], chDir: [...MAZE.CH_DIR0], pellets: new Uint8Array(20) };
  const refill = () => { for (let i = 0; i < 20; i++) s.pellets[i] = i & 1 ? 0x55 : 0xAA; };
  const MASK = [0x7F, 0xDF, 0xF7, 0xFD, 0xFE, 0xFB, 0xEF, 0xBF];
  refill();
  for (let f = 1; f <= n; f++) {
    s.frame = f & 0xFF;
    if (!(s.frame & 3)) {
      let moved = true;
      if (s.heroLane & 1) { s.heroX = (s.heroX - 1) & 0xFF; if (s.heroX === 0xFF) moved = false; }
      else { s.heroX++; if (s.heroX >= 153) moved = false; }
      if (!moved) {
        s.heroLane++;
        if (s.heroLane >= 5) { s.heroLane = 0; refill(); }
        s.heroX = s.heroLane & 1 ? 152 : 0;
      }
      let a = s.heroX - 11, col = -1;
      if (a >= 0) { if (a < 57) col = a; else { a -= 80; if (a >= 0 && a < 57) col = a | 64; } }
      if (col >= 0 && !(col & 7)) { const c = col >> 3; s.pellets[s.heroLane * 4 + (c >> 2)] &= MASK[c & 7]; }
    }
    const k = s.frame & 3;
    if (s.chDir[k]) { s.chX[k] -= 2; if (s.chX[k] < 9) s.chDir[k] = 0; } else { s.chX[k] += 2; if (s.chX[k] >= 144) s.chDir[k] = 1; }
  }
  return s;
}
export function pokeMaze(vcs, n) {
  const s = mazeState(n), ram = vcs.ram, R = MAZE.RAM;
  ram[R.Frame] = s.frame; ram[R.HeroX] = s.heroX; ram[R.HeroLane] = s.heroLane;
  for (let k = 0; k < 4; k++) { ram[R.ChX + k] = s.chX[k]; ram[R.ChDir + k] = s.chDir[k]; }
  ram.set(s.pellets, R.Pellets);
  return s;
}
