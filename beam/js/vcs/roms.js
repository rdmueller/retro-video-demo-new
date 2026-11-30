// The film's cartridges: four 4K programs that build the same picture in four steps.
//   stripes: registers loaded once, never touched again  -> vertical stripes
//   shape:   one playfield register rewritten every line  -> a sun
//   colour:  two colour registers rewritten as well        -> a sunset
//   sunset:  the full scene with sprites, a shimmering sea and a shore
// The tables are computed here; the code around them is plain 6507 assembly.

const MAIN = 168;        // lines drawn by the one-line kernel (sky and sea); 24 more belong to the shore
const HORIZON = 120;
const SUN = { y: 104, r: 46 };
const PAR = 12 / 7;      // one colour clock is this many scan lines wide

const hex = (v) => '$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const rnd = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// half width of the sun on visible line v, in playfield pixels (4 colour clocks each)
const sunHalf = (v) => { const d = v - SUN.y; return Math.abs(d) >= SUN.r ? 0 : Math.round(Math.sqrt(SUN.r * SUN.r - d * d) / (4 * PAR)); };
const SLITS = [[80, 1], [87, 2], [95, 3], [104, 4], [113, 5]];
const inSlit = (v) => SLITS.some(([a, n]) => v >= a && v < a + n);
const centre = (hw) => (0xFF << (8 - Math.max(0, Math.min(8, hw)))) & 0xFF;   // PF2 bits growing out from the screen centre

const SKY = [0x80, 0x82, 0x70, 0x72, 0x62, 0x64, 0x54, 0x56, 0x44, 0x46, 0x34, 0x36, 0x26, 0x28];
const SEA = [0x52, 0x62, 0x60, 0x70, 0x70, 0x80, 0x80, 0x80];
const SUNCOL = [0x1E, 0x1E, 0x1E, 0x1C, 0x2E, 0x2E, 0x3E, 0x3E];
const GLINT = [0x3C, 0x3A, 0x2A, 0x38, 0x28, 0x26];

function skyColour(v) {
  if (v >= HORIZON) return SEA[Math.min(SEA.length - 1, Math.floor((v - HORIZON) / 6))];
  const f = v / (HORIZON / SKY.length), b = Math.floor(f);
  const next = f - b > 0.72 && (v & 1) && b + 1 < SKY.length;     // interleave single lines where two bands meet
  return SKY[next ? b + 1 : b];
}
function pfColour(v) {
  if (v < 34) return 0x48;
  if (v < 58) return 0x3A;
  if (v < HORIZON) return SUNCOL[Math.min(7, Math.floor((v - 58) / 7.75))];
  return GLINT[Math.min(GLINT.length - 1, Math.floor((v - HORIZON) / 8))];
}
const CLOUDS = { 26: 0b00011100, 27: 0b00111111, 28: 0b00001110, 42: 0b11100000, 43: 0b11111000, 44: 0b01110000, 70: 0b00000110, 71: 0b00001111 };
function pf2(v, phase) {
  if (v < HORIZON) return inSlit(v) ? 0 : centre(sunHalf(v));
  const d = v - HORIZON, base = sunHalf(2 * HORIZON - v) - Math.floor(d / 11);
  const flicker = rnd(v, d > 6 ? phase : 0), gap = rnd(v * 7 + 3, phase >> 1);
  if (d > 1 && gap < 0.18 + d * 0.008) return 0;
  return centre(Math.round(base * (0.5 + 0.5 * flicker)));
}
const BOAT = { 127: 0b00010000, 128: 0b00010000, 129: 0b00011000, 130: 0b00011000, 131: 0b00011100, 132: 0b00011100, 133: 0b00011110,
  134: 0b00011110, 135: 0b00011111, 136: 0b00010000, 137: 0b11111111, 138: 0b11111111, 139: 0b01111110, 140: 0b00111100 };
const BIRD = { 50: 0b01100110, 51: 0b10011001 };

// tables are read with Y counting down from MAIN to 1, so entry 0 is padding and entry y describes line MAIN - y
function table(name, fn) {
  const v = [0];
  for (let y = 1; y <= MAIN; y++) v.push(fn(MAIN - y) & 0xFF);
  const rows = [];
  for (let i = 0; i < v.length; i += 16) rows.push('        .byte ' + v.slice(i, i + 16).map(hex).join(','));
  return `${name}:\n${rows.join('\n')}`;
}

const EQUATES = `
VSYNC   = $00
VBLANK  = $01
WSYNC   = $02
NUSIZ1  = $05
COLUP0  = $06
COLUP1  = $07
COLUPF  = $08
COLUBK  = $09
CTRLPF  = $0A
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

Frame   = $80           ; RAM: all the state the program keeps
BoatX   = $81
BirdX   = $82
BirdTick = $83
Pf2Ptr  = $84
`;

const RESET = `
        org $F000
Reset:  sei
        cld
        ldx #$FF
        txs
        lda #0
Clear:  sta 0,x         ; clear the TIA registers and all 128 bytes of RAM
        dex
        bne Clear
`;

const SYNC = `
NewFrame:
        lda #2
        sta VSYNC       ; tell the TV: a new picture starts
        sta WSYNC       ; hold the sync signal for three lines
        sta WSYNC
        sta WSYNC
        lda #0
        sta VSYNC
        lda #44         ; a timer covers the 37 blank lines
        sta TIM64T
`;

const WAIT = `
Wait:   lda INTIM       ; wait until the timer has run out
        bne Wait
`;

const OVERSCAN = `
        lda #2
        sta VBLANK      ; beam off
        lda #0
        sta PF0
        sta PF1
        sta PF2
        ldx #30         ; 30 lines of overscan
Over:   sta WSYNC
        dex
        bne Over
        jmp NewFrame
`;

const VECTORS = `
        org $FFFC
        .word Reset
        .word Reset
`;

// ---- 1. stripes: nothing changes from line to line
const STRIPES = `${EQUATES}${RESET}
        lda #$84
        sta COLUBK      ; a background colour
        lda #$1E
        sta COLUPF      ; a playfield colour
        lda #1
        sta CTRLPF      ; mirror the right half
        lda #%01101100
        sta PF1         ; twenty bits of playfield ...
        lda #%11110000
        sta PF2         ; ... loaded once
${SYNC}${WAIT}
        ldy #192
        sta WSYNC
        lda #0
        sta VBLANK      ; beam on
Line:   sta WSYNC       ; wait for the next line
        dey             ; and change nothing
        bne Line
        lda #2
        sta VBLANK
        ldx #30
Over:   sta WSYNC
        dex
        bne Over
        jmp NewFrame
${VECTORS}`;

// ---- 2. shape: PF2 gets a new value on every line
const SHAPE = `${EQUATES}${RESET}
        lda #$84
        sta COLUBK
        lda #$1E
        sta COLUPF
        lda #1
        sta CTRLPF
${SYNC}${WAIT}
        ldy #${MAIN}
        ldx #0
        sta WSYNC
        stx VBLANK
        beq First
Line:   sta WSYNC       ; wait for the beam
First:
        lda Shape,y     ; fetch the bits for this line
        sta PF2         ; hand them to the TIA
        dey
        bne Line
        ldy #${192 - MAIN + 1}
Rest:   sta WSYNC
        lda #0
        sta PF2
        dey
        bne Rest
${OVERSCAN}
        org $F100
${table('Shape', (v) => pf2(v, 0) & (v < HORIZON ? 0xFF : 0))}
${VECTORS}`;

// ---- 3. colour: the same loop also rewrites two colour registers
const COLOUR = `${EQUATES}${RESET}
        lda #1
        sta CTRLPF
${SYNC}${WAIT}
        ldy #${MAIN}
        ldx #0
        sta WSYNC
        stx VBLANK
        beq First
Line:   sta WSYNC       ; wait for the beam
First:
        lda SkyCol,y
        sta COLUBK      ; a new sky colour for this line
        lda PfCol,y
        sta COLUPF      ; a new sun colour
        lda Shape,y
        sta PF2         ; and a new shape
        dey
        bne Line
        ldy #${192 - MAIN + 1}
Rest:   sta WSYNC
        lda #0
        sta PF2
        dey
        bne Rest
${OVERSCAN}
        org $F100
${table('SkyCol', skyColour)}
        org $F200
${table('PfCol', pfColour)}
        org $F300
${table('Shape', (v) => pf2(v, 0))}
${VECTORS}`;

// ---- 4. the full scene
const SUNSET = `${EQUATES}${RESET}
        lda #1
        sta CTRLPF      ; mirror the playfield
        sta NUSIZ1      ; two copies of player 1: two birds
        lda #20
        sta BoatX
        lda #110
        sta BirdX
${SYNC}
        jsr Logic       ; the game itself runs while the beam is off screen
${WAIT}
        ldy #${MAIN}
        lda SkyCol,y
        ldx #0
        sta WSYNC       ; the first visible line begins
        stx VBLANK      ; beam on
        beq Enter

Line:   lda SkyCol,y    ; fetch what the next line needs
        ldx BoatGfx,y
        sta WSYNC       ; sleep until the beam starts a new line
Enter:
        sta COLUBK      ; sky colour
        stx GRP0        ; one row of the boat
        lda BirdGfx,y
        sta GRP1        ; one row of the birds
        lda PfCol,y
        sta COLUPF      ; sun colour
        lda Clouds,y
        sta PF1         ; clouds
        lda (Pf2Ptr),y
        sta PF2         ; sun and its reflection
        dey
        bne Line

        sta WSYNC       ; the shore: three rows, each held for eight lines
        lda #$F0
        sta PF0
        lda #0
        sta COLUPF
        ldx #2
Row:    lda ShoreA,x    ; one row of data ...
        sta PF1
        lda ShoreB,x
        sta PF2
        ldy #8          ; ... repeated for eight lines
Hold:   sta WSYNC
        dey
        bne Hold
        dex
        bpl Row
${OVERSCAN}

Logic:  inc Frame       ; count the pictures
        lda Frame
        and #7
        bne NoBoat
        inc BoatX       ; the boat sails one pixel every eighth picture
        lda BoatX
        cmp #160
        bcc NoBoat
        lda #0
        sta BoatX
NoBoat: dec BirdTick
        bpl NoBird
        lda #2
        sta BirdTick
        dec BirdX       ; the birds fly one pixel every third picture
        lda BirdX
        cmp #$FF
        bne NoBird
        lda #159
        sta BirdX
NoBird: lda Frame       ; pick one of four versions of the sea
        lsr
        lsr
        lsr
        lsr
        and #3
        tax
        lda #0
        sta Pf2Ptr
        lda SeaPage,x
        sta Pf2Ptr+1
        lda BoatX
        ldx #0
        jsr SetX        ; place the boat
        lda BirdX
        ldx #1
        jsr SetX        ; place the birds
        sta WSYNC
        sta HMOVE       ; apply the fine adjustment
        rts

SetX:   sta WSYNC       ; start at the left edge of a line
        sec
Div15:  sbc #15         ; each pass takes 5 cycles: the beam moves 15 pixels
        bcs Div15
        eor #7          ; the remainder becomes the fine adjustment
        asl
        asl
        asl
        asl
        sta HMP0,x
        sta RESP0,x     ; the object starts here, where the beam is now
        rts

SeaPage: .byte >Sea0, >Sea1, >Sea2, >Sea3
ShoreA:  .byte %11111100, %11110000, %11000000
ShoreB:  .byte %00000000, %00000000, %00000000

        org $F200
${table('SkyCol', skyColour)}
        org $F300
${table('BoatGfx', (v) => BOAT[v] || 0)}
        org $F400
${table('BirdGfx', (v) => BIRD[v] || 0)}
        org $F500
${table('PfCol', pfColour)}
        org $F600
${table('Clouds', (v) => CLOUDS[v] || 0)}
        org $F700
${table('Sea0', (v) => pf2(v, 0))}
        org $F800
${table('Sea1', (v) => pf2(v, 1))}
        org $F900
${table('Sea2', (v) => pf2(v, 2))}
        org $FA00
${table('Sea3', (v) => pf2(v, 3))}
${VECTORS}`;

export const ROMS = { stripes: STRIPES, shape: SHAPE, colour: COLOUR, sunset: SUNSET };
export const LAYOUT = { MAIN, HORIZON, SUN, PAR, FIRST_VISIBLE: 37, VISIBLE: 192, LINES: 262 };

// The sunset program's state after n pictures, in closed form: lets the film jump to any moment.
export function pokeSunset(vcs, n) {
  const ram = vcs.ram;
  ram[0] = n & 0xFF;                                        // Frame
  ram[1] = (20 + Math.floor(n / 8)) % 160;                  // BoatX
  const birdSteps = Math.floor((n + 2) / 3);
  ram[2] = (((110 - birdSteps) % 160) + 160) % 160;         // BirdX
  ram[3] = (3 - ((n + 2) % 3 + 1)) & 0xFF;                  // BirdTick
}
