; "Banner": a 48-pixel picture from two sprites, with one color per line. From the film ONE LINE AT A TIME.
; Atari 2600 (NTSC), 4K, no bank switching.

        processor 6502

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
        lda #3
        sta NUSIZ0
        sta NUSIZ1
        lda #1
        sta VDELP0      ; a second register behind each sprite
        sta VDELP1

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
        lda #54
        ldx #0
        jsr SetX        ; player 0
        lda #62
        ldx #1
        jsr SetX        ; player 1: eight pixels to the right
        lda #78
        ldx #4
        jsr SetX        ; the ball: it will be the mast
        sta WSYNC
        sta HMOVE
Wait:   lda INTIM
        bne Wait
        lda #$08
        sta COLUPF
        ldy #60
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
        lda #$80
        sta COLUBK
        lda #0
        sta PF1

        lda #$0E
        sta COLUPF      ; the ball takes the playfield color: a white mast
        ldx #7
Late:   dex             ; wait until the beam has passed the mast on this line
        bne Late
        lda #2
        sta ENABL       ; ball on: from the next line down it is the mast
        lda #59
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

        sta WSYNC
        lda #$92
        sta COLUBK
        lda #0
        sta GRP0
        sta GRP1
        sta GRP0
        sta ENABL       ; the mast ends here
        lda #$9C
        sta COLUPF
        lda #%11011011
        sta PF2         ; the water line, drawn with the playfield
        ldy #70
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
        .byte $00,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80
        .byte $80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80
        .byte $80,$80,$80,$80,$80,$80,$80,$80,$80,$70,$70,$70,$70,$70,$70,$70
        .byte $70,$70,$70,$72,$72,$72,$72,$72,$72,$72,$72,$72,$72
Cloud:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$60,$F8,$E0,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$18,$7E,$3C,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F380
SeaCol:
        .byte $00,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80
        .byte $80,$80,$80,$80,$80,$80,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90
        .byte $90,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90,$90
        .byte $90,$90,$90,$90,$92,$92,$92,$92,$92,$92,$92,$92,$92,$92,$92,$92
        .byte $92,$92,$92,$92,$92,$92,$92,$92
        org $F400
Wave:
        .byte $00,$00,$00,$00,$49,$00,$00,$00,$00,$00,$00,$00,$00,$92,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$24,$00,$00,$00,$00,$00,$00,$00,$00,$49
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$92,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$24,$00,$00,$00,$00,$00,$00,$00,$00,$49,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$92,$00,$00,$DB,$DB
        org $F480
Small:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$3C,$3C,$7E,$7E,$FF,$FF,$FF,$FF
        .byte $10,$10,$1F,$1F,$1E,$1E,$1E,$1E,$1C,$1C,$1C,$1C,$18,$18,$18,$18
        .byte $10,$10,$10,$10,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F4C0
Color:
        .byte $0E,$0E,$0E,$0E,$0E,$0E,$0E,$0E,$0E,$0E,$0E,$0E,$6A,$6A,$6A,$6A
        .byte $9C,$9C,$9C,$9C,$AC,$AC,$AC,$AC,$BA,$BA,$BA,$BA,$CA,$CA,$CA,$CA
        .byte $DC,$DC,$DC,$DC,$1E,$1E,$1E,$1E,$2C,$2C,$2C,$2C,$3A,$3A,$3A,$3A
        .byte $4A,$4A,$4A,$4A,$46,$46,$46,$46,$46,$46,$46,$46
        org $F500      ; no table may straddle a page: that would cost a cycle
Col0:
        .byte $00,$00,$03,$03,$0F,$0F,$3F,$3F,$00,$00,$00,$00,$0F,$0F,$07,$07
        .byte $03,$03,$01,$01,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F540      ; no table may straddle a page: that would cost a cycle
Col1:
        .byte $FF,$FF,$FF,$FF,$BE,$BE,$FF,$FF,$00,$00,$00,$00,$FF,$FF,$FF,$FF
        .byte $FF,$FF,$FF,$FF,$FF,$FF,$7F,$7F,$3F,$3F,$1F,$1F,$0F,$0F,$00,$00
        .byte $03,$03,$01,$01,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F580      ; no table may straddle a page: that would cost a cycle
Col2:
        .byte $FF,$FF,$FF,$FF,$FB,$FB,$FF,$FF,$00,$00,$00,$00,$FC,$FC,$FC,$FC
        .byte $FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$00,$00
        .byte $FC,$FC,$FC,$FC,$FC,$FC,$7C,$7C,$3C,$3C,$1C,$1C,$0C,$0C,$04,$04
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F5C0      ; no table may straddle a page: that would cost a cycle
Col3:
        .byte $FF,$FF,$FF,$FF,$EF,$EF,$FF,$FF,$00,$00,$00,$00,$3F,$3F,$3F,$3F
        .byte $3F,$3F,$3F,$3F,$3F,$3F,$3F,$3F,$00,$00,$3F,$3F,$3F,$3F,$3F,$3F
        .byte $3F,$3F,$3F,$3F,$00,$00,$3F,$3F,$3F,$3F,$3E,$3E,$3C,$3C,$38,$38
        .byte $30,$30,$20,$20,$40,$40,$78,$78,$7F,$7F,$00,$00
        org $F600      ; no table may straddle a page: that would cost a cycle
Col4:
        .byte $FF,$FF,$FF,$FF,$BE,$BE,$FF,$FF,$00,$00,$00,$00,$FF,$FF,$FF,$FF
        .byte $FF,$FF,$FF,$FF,$FF,$FF,$FF,$FF,$00,$00,$FE,$FE,$FC,$FC,$F8,$F8
        .byte $F0,$F0,$E0,$E0,$00,$00,$80,$80,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F640      ; no table may straddle a page: that would cost a cycle
Col5:
        .byte $00,$00,$C0,$C0,$F0,$F0,$FC,$FC,$00,$00,$00,$00,$FC,$FC,$F8,$F8
        .byte $F0,$F0,$E0,$E0,$C0,$C0,$80,$80,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00

        org $FFFC
        .word Reset
        .word Reset
