// A third cartridge for the film: the 48-pixel sprite. Two players, three copies each,
// interleaved, and six bytes written per line while the beam passes through them.
// Four versions of the program show the trick step by step:
//   one:   one player, one copy                  -> one small boat
//   three: one player, three copies              -> three boats
//   six:   two players, three copies each        -> six boats in a row, 48 pixels
//   big:   the registers rewritten mid-line      -> one picture, 48 pixels wide

const hex = (v) => '$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const bytes = (v) => { const out = []; for (let i = 0; i < v.length; i += 16) out.push('        .byte ' + v.slice(i, i + 16).map(hex).join(',')); return out.join('\n'); };

export const BANNER = { X: 57, TOP: 61, ROWS: 30, LINES: 60, SKY: 60, SEA: 71, MAST: 23 };

// the big picture: 48 x 30, one bit per pixel. The mast is not in it: the ball draws the mast, in its own color
function big(x, y) {
  if (y >= 1 && y <= 3 && x >= 25 && x <= 31 - (y - 1) * 3) return 1;                      // pennant
  if (x >= 26 && y >= 4 && y <= 23 && x <= 26 + (y - 4)) return y === 11 || y === 17 ? 0 : 1;   // mainsail with two seams
  if (x <= 21 && y >= 6 && y <= 23 && x >= 21 - (y - 6)) return y === 14 ? 0 : 1;          // jib with one seam
  if (y >= 26 && y <= 29) { const inset = (y - 26) * 2; if (x >= 2 + inset && x <= 45 - inset) return y === 27 && x % 6 === 3 ? 0 : 1; }   // hull with portholes
  return 0;
}
export const BITMAP = Array.from({ length: BANNER.ROWS }, (_, y) => Array.from({ length: 48 }, (_, x) => big(x, y)));
const SMALL = [0b00010000, 0b00010000, 0b00011000, 0b00011000, 0b00011100, 0b00011100, 0b00011110, 0b00011110, 0b00011111, 0b00010000, 0b11111111, 0b11111111, 0b01111110, 0b00111100];

// tables are read with a row counter running from 59 down to 0: entry r describes line 59 - r of the zone
const LAST = BANNER.LINES - 1;
const column = (c) => Array.from({ length: BANNER.LINES }, (_, r) => { const y = (LAST - r) >> 1; let v = 0; for (let b = 0; b < 8; b++) v = (v << 1) | BITMAP[y][c * 8 + b]; return v; });
const small = Array.from({ length: BANNER.LINES }, (_, r) => { const line = LAST - r, y = (line - 24) >> 1; return line >= 24 && y < SMALL.length ? SMALL[y] : 0; });

const SKYCOL = [0x72, 0x70, 0x80, 0x80, 0x80, 0x80];
const ZONE = 0x80;
// one color per row of the big picture: a red pennant, sails in rainbow colors, a white hull
const RAINBOW = [0x4A, 0x3A, 0x2C, 0x1E, 0xDC, 0xCA, 0xBA, 0xAC, 0x9C, 0x6A];
export const rowColor = (y) => (y < 4 ? 0x46 : y < 24 ? RAINBOW[(y - 4) >> 1] : 0x0E);
const colors = Array.from({ length: BANNER.LINES }, (_, r) => rowColor((LAST - r) >> 1));
const sky = [0, ...Array.from({ length: BANNER.SKY }, (_, i) => SKYCOL[Math.min(5, Math.floor((BANNER.SKY - 1 - i) / 10))])];      // index y: line SKY - y
const CLOUD = { 14: 0b00111100, 15: 0b01111110, 16: 0b00011000, 34: 0b11100000, 35: 0b11111000, 36: 0b01100000 };
const cloud = [0, ...Array.from({ length: BANNER.SKY }, (_, i) => CLOUD[BANNER.SKY - 1 - i] || 0)];
const SEACOL = [0x92, 0x92, 0x90, 0x90, 0x90, 0x80, 0x80];
const sea = [0, ...Array.from({ length: BANNER.SEA }, (_, i) => SEACOL[Math.min(6, Math.floor((BANNER.SEA - 1 - i) / 10))])];
const WATERLINE = 0b11011011;
const waveAt = (v) => (v < 2 ? WATERLINE : v % 9 === 4 ? [0b10010010, 0b01001001, 0b00100100][Math.floor(v / 9) % 3] : 0);
const wave = [0, ...Array.from({ length: BANNER.SEA }, (_, i) => waveAt(BANNER.SEA - 1 - i))];

const HEAD = `
VSYNC   = $00
VBLANK  = $01
WSYNC   = $02
NUSIZ0  = $04
NUSIZ1  = $05
COLUP0  = $06
COLUP1  = $07
COLUPF  = $08
COLUBK  = $09
CTRLPF  = $0A
PF1     = $0E
PF2     = $0F
RESP0   = $10
GRP0    = $1B
GRP1    = $1C
ENABL   = $1F
HMP0    = $20
VDELP0  = $25
VDELP1  = $26
HMOVE   = $2A
INTIM   = $284
TIM64T  = $296

Row     = $80           ; which line of the picture
Temp    = $81

        org $F000
Reset:  sei
        cld
        ldx #$FF
        txs
        lda #0
Clear:  sta 0,x
        dex
        bne Clear
        lda #$11
        sta CTRLPF      ; mirrored playfield; ball two color clocks wide
        lda #$0E
        sta COLUP0
        sta COLUP1
`;
const FRAME = `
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
        lda #${BANNER.X - 3}
        ldx #0
        jsr SetX        ; player 0
        lda #${BANNER.X + 8 - 3}
        ldx #1
        jsr SetX        ; player 1: eight pixels to the right
        lda #${BANNER.X + BANNER.MAST - 2}
        ldx #4
        jsr SetX        ; the ball: it will be the mast
        sta WSYNC
        sta HMOVE
Wait:   lda INTIM
        bne Wait
        lda #$08
        sta COLUPF
        ldy #${BANNER.SKY}
        ldx #0
        sta WSYNC
        stx VBLANK
        beq SkyIn
Sky:    sta WSYNC
SkyIn:
        lda SkyCol,y
        sta COLUBK
        lda Cloud,y
        sta PF1
        dey
        bne Sky
        sta WSYNC
        lda #${hex(ZONE)}
        sta COLUBK
        lda #0
        sta PF1
`;
const TAIL = `
        sta WSYNC
        lda #${hex(SEACOL[0])}
        sta COLUBK
        lda #0
        sta GRP0
        sta GRP1
        sta GRP0
        sta ENABL       ; the mast ends here
        lda #$9C
        sta COLUPF
        lda #${'%' + WATERLINE.toString(2).padStart(8, '0')}
        sta PF2         ; the water line, drawn with the playfield
        ldy #${BANNER.SEA - 1}
Sea:    sta WSYNC
        lda SeaCol,y
        sta COLUBK
        lda Wave,y
        sta PF2
        dey
        bne Sea
        sta WSYNC
        lda #2
        sta VBLANK
        lda #0
        sta PF2
        ldx #30
Over:   sta WSYNC
        dex
        bne Over
        jmp NewFrame

        org $F200       ; keep the timing loop inside one page: a branch across a page boundary costs a cycle more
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

        org $F300
SkyCol:
${bytes(sky)}
Cloud:
${bytes(cloud)}
        org $F380
SeaCol:
${bytes(sea)}
        org $F400
Wave:
${bytes(wave)}
        org $F480
Small:
${bytes(small)}
        org $F4C0
Color:
${bytes(colors)}
${[0, 1, 2, 3, 4, 5].map((c) => `        org $F${(0x500 + c * 64).toString(16).toUpperCase()}      ; no table may straddle a page: that would cost a cycle\nCol${c}:\n${bytes(column(c))}`).join('\n')}

        org $FFFC
        .word Reset
        .word Reset
`;

// the plain kernel: every copy shows whatever is in the register
const plain = (two) => `
        ldy #${LAST}
Boat:   sta WSYNC
        lda Small,y
        sta GRP0        ; one row of the boat${two ? '\n        sta GRP1        ; the same row for the second sprite' : ''}
        dey
        bpl Boat
`;
// the 48-pixel kernel: a color and six bytes per line, the last three written while the copies are being drawn
const SIX = `
        lda #$0E
        sta COLUPF      ; the ball takes the playfield color: a white mast
        ldx #7
Late:   dex             ; wait until the beam has passed the mast on this line
        bne Late
        lda #2
        sta ENABL       ; ball on: from the next line down it is the mast
        lda #${LAST}
        sta Row
Big:    ldy Row
        lda Col0,y
        sta GRP0        ; byte 1 waits in the buffer
        sta WSYNC
        lda Color,y
        sta COLUP0      ; this line's color, for both sprites
        sta COLUP1
        lda Col1,y
        sta GRP1        ; byte 2 waits, byte 1 is on show
        lda Col2,y
        sta GRP0        ; byte 3 waits, byte 2 is on show
        lda Col5,y
        sta Temp
        ldx Col4,y
        lda Col3,y
        ldy Temp        ; bytes 4, 5 and 6 sit in A, X and Y
        sta GRP1        ; byte 4: the beam is inside the second copy
        stx GRP0        ; byte 5: nine color clocks later
        sty GRP1        ; byte 6
        sta GRP0        ; push the last byte out of the buffer
        dec Row
        bpl Big
`;

const build = (init, kernel) => `${HEAD}${init}${FRAME}${kernel}${TAIL}`;
export const BANNERS = {
  one: build('', plain(false)),
  three: build('        lda #3\n        sta NUSIZ0      ; three copies, close together\n', plain(false)),
  six: build('        lda #3\n        sta NUSIZ0\n        sta NUSIZ1      ; the second sprite as well\n', plain(true)),
  big: build('        lda #3\n        sta NUSIZ0\n        sta NUSIZ1\n        lda #1\n        sta VDELP0      ; a second register behind each sprite\n        sta VDELP1\n', SIX),
};
