; "Maze": pellets as bits in RAM, five figures on two sprites. From the film ONE LINE AT A TIME.
; Atari 2600 (NTSC), 4K, no bank switching.

        processor 6502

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
        lda #%11111111
        sta PF1
        lda #%11111111
        sta PF2
        ldy #192
        ldx #0
        sta WSYNC
        stx VBLANK      ; beam on
        beq Wall0In

Wall0:  sta WSYNC
Wall0In:
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #%11111111
        sta PF1         ; wall, left half
        lda #%11111111
        sta PF2
        lda #%11111111
        nop
        nop
        nop
        nop
        nop
        sta PF1         ; wall, right half
        lda #%11111111
        nop
        nop
        nop
        sta PF2
        dey
        cpy #182
        bne Wall0
Above0: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #169
        bne Above0
Dots0:  sta WSYNC       ; wait for the beam
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda Pellets+0
        sta PF1         ; pellets, left half: 8 bits from RAM
        lda Pellets+1
        sta PF2
        lda Pellets+2
        nop
        nop
        nop
        nop
        sta PF1         ; pellets, right half: the beam has passed the left
        lda Pellets+3
        nop
        nop
        sta PF2
        dey
        cpy #167
        bne Dots0
Below0: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #154
        bne Below0
Wall1:  sta WSYNC
Wall1In:
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #%11111111
        sta PF1         ; wall, left half
        lda #%00111111
        sta PF2
        lda #%11110011
        nop
        nop
        nop
        nop
        nop
        sta PF1         ; wall, right half
        lda #%11111111
        nop
        nop
        nop
        sta PF2
        dey
        cpy #146
        bne Wall1
Above1: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #133
        bne Above1
Dots1:  sta WSYNC       ; wait for the beam
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda Pellets+4
        sta PF1         ; pellets, left half: 8 bits from RAM
        lda Pellets+5
        sta PF2
        lda Pellets+6
        nop
        nop
        nop
        nop
        sta PF1         ; pellets, right half: the beam has passed the left
        lda Pellets+7
        nop
        nop
        sta PF2
        dey
        cpy #131
        bne Dots1
Below1: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #118
        bne Below1
Wall2:  sta WSYNC
Wall2In:
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #%00111111
        sta PF1         ; wall, left half
        lda #%11111111
        sta PF2
        lda #%11111111
        nop
        nop
        nop
        nop
        nop
        sta PF1         ; wall, right half
        lda #%11111100
        nop
        nop
        nop
        sta PF2
        dey
        cpy #110
        bne Wall2
Above2: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #97
        bne Above2
Dots2:  sta WSYNC       ; wait for the beam
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda Pellets+8
        sta PF1         ; pellets, left half: 8 bits from RAM
        lda Pellets+9
        sta PF2
        lda Pellets+10
        nop
        nop
        nop
        nop
        sta PF1         ; pellets, right half: the beam has passed the left
        lda Pellets+11
        nop
        nop
        sta PF2
        dey
        cpy #95
        bne Dots2
Below2: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #82
        bne Below2
Wall3:  sta WSYNC
Wall3In:
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #%11111111
        sta PF1         ; wall, left half
        lda #%11110011
        sta PF2
        lda #%00111111
        nop
        nop
        nop
        nop
        nop
        sta PF1         ; wall, right half
        lda #%11111111
        nop
        nop
        nop
        sta PF2
        dey
        cpy #74
        bne Wall3
Above3: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #61
        bne Above3
Dots3:  sta WSYNC       ; wait for the beam
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda Pellets+12
        sta PF1         ; pellets, left half: 8 bits from RAM
        lda Pellets+13
        sta PF2
        lda Pellets+14
        nop
        nop
        nop
        nop
        sta PF1         ; pellets, right half: the beam has passed the left
        lda Pellets+15
        nop
        nop
        sta PF2
        dey
        cpy #59
        bne Dots3
Below3: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #46
        bne Below3
Wall4:  sta WSYNC
Wall4In:
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #%11111100
        sta PF1         ; wall, left half
        lda #%11111111
        sta PF2
        lda #%11111111
        nop
        nop
        nop
        nop
        nop
        sta PF1         ; wall, right half
        lda #%00111111
        nop
        nop
        nop
        sta PF2
        dey
        cpy #38
        bne Wall4
Above4: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #25
        bne Above4
Dots4:  sta WSYNC       ; wait for the beam
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda Pellets+16
        sta PF1         ; pellets, left half: 8 bits from RAM
        lda Pellets+17
        sta PF2
        lda Pellets+18
        nop
        nop
        nop
        nop
        sta PF1         ; pellets, right half: the beam has passed the left
        lda Pellets+19
        nop
        nop
        sta PF2
        dey
        cpy #23
        bne Dots4
Below4: sta WSYNC
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #0
        sta PF1
        sta PF2
        dey
        cpy #10
        bne Below4
Wall5:  sta WSYNC
Wall5In:
        lda (P0Ptr),y
        sta GRP0        ; one row of the hero
        lda (P1Ptr),y
        sta GRP1        ; one row of this picture's chaser
        lda #%11111111
        sta PF1         ; wall, left half
        lda #%11111111
        sta PF2
        lda #%11111111
        nop
        nop
        nop
        nop
        nop
        sta PF1         ; wall, right half
        lda #%11111111
        nop
        nop
        nop
        sta PF2
        dey
        cpy #0
        bne Wall5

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

ChStart:    .byte 20, 60, 100, 140
ChWay:      .byte 0, 1, 0, 1
ChLane:     .byte 1, 3, 0, 4
ChColor:    .byte $C8, $68, $38, $98
ColByte:    .byte 0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3
ColMask:    .byte $7F,$DF,$F7,$FD,$FE,$FB,$EF,$BF,$7F,$DF,$F7,$FD,$FE,$FB,$EF,$BF
HeroPage:   .byte >Hero0, >Hero1, >Hero2, >Hero3, >Hero4
ChaserPage: .byte >Chaser0, >Chaser1, >Chaser2, >Chaser3, >Chaser4

        org $F600
Hero0:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$28,$28,$7C,$7C,$FE,$FE,$FC,$7C,$6F,$6F,$7C,$38,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $F700
Hero1:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$28
        .byte $28,$7C,$7C,$FE,$FE,$FC,$7C,$6F,$6F,$7C,$38,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $F800
Hero2:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$28,$28,$7C,$7C,$FE
        .byte $FE,$FC,$7C,$6F,$6F,$7C,$38,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $F900
Hero3:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$28,$28,$7C,$7C,$FE,$FE,$FC,$7C,$6F
        .byte $6F,$7C,$38,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $FA00
Hero4:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$28,$28,$7C,$7C,$FE,$FE,$FC,$7C,$6F,$6F,$7C,$38,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $FB00
Chaser0:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$42,$24,$7E,$7E,$FF,$FF,$DB,$DB,$7E,$3C,$42,$81,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $FC00
Chaser1:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$42
        .byte $24,$7E,$7E,$FF,$FF,$DB,$DB,$7E,$3C,$42,$81,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $FD00
Chaser2:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$42,$24,$7E,$7E,$FF
        .byte $FF,$DB,$DB,$7E,$3C,$42,$81,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $FE00
Chaser3:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$42,$24,$7E,$7E,$FF,$FF,$DB,$DB,$7E
        .byte $3C,$42,$81,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00
        org $FF00
Chaser4:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$42,$24,$7E,$7E,$FF,$FF,$DB,$DB,$7E,$3C,$42,$81,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00

        org $FFFC
        .word Reset
        .word Reset
