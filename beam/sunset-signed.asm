; "Sunset, signed": the same picture with a 48-pixel logo in a band at the bottom. From the film ONE LINE AT A TIME.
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
PF0     = $0D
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

Frame   = $80           ; RAM: all the state the program keeps
BoatX   = $81
BirdX   = $82
BirdTick = $83
Pf2Ptr  = $84
LogoRow = $86
Temp    = $87

        org $F000
Reset:  sei
        cld
        ldx #$FF
        txs
        lda #0
Clear:  sta 0,x         ; clear the TIA registers and all 128 bytes of RAM
        dex
        bne Clear

        lda #1
        sta CTRLPF      ; mirror the playfield
        sta NUSIZ1      ; two copies of player 1: two birds
        lda #20
        sta BoatX
        lda #110
        sta BirdX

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

        jsr Logic       ; the game itself runs while the beam is off screen

Wait:   lda INTIM       ; wait until the timer has run out
        bne Wait

        ldy #168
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
        cpy #12
        bne Line

        jmp Band        ; the last lines belong to the logo
Overscan:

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


        org $F090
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

        org $F0E0       ; keep the timing loop inside one page
SetX:   sta WSYNC       ; start at the left edge of a line
Place:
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

        org $F100       ; the timed loop must not straddle a page: a branch across a page boundary costs a cycle
Band:   sta WSYNC       ; a black band at the bottom: room for the logo
        lda #0
        sta COLUBK
        sta PF1
        sta PF2
        sta GRP0
        sta GRP1
        sta WSYNC       ; one line per object: the call itself costs 10 cycles, which is 30 pixels
        lda #69
        ldx #0
        jsr Place       ; both sprites move to the logo's place
        sta WSYNC
        lda #77
        ldx #1
        jsr Place
        sta WSYNC
        lda #101
        ldx #4
        jsr Place       ; the ball becomes the mast
        sta WSYNC
        sta HMOVE
        lda #3
        sta NUSIZ0      ; three copies of each sprite
        sta NUSIZ1
        lda #1
        sta VDELP0      ; a second register behind each sprite
        sta VDELP1
        lda #$0E
        sta COLUPF      ; a white mast
        lda #2
        sta ENABL
        lda #29
        sta LogoRow
        sta WSYNC
Logo:   ldy LogoRow     ; 76 cycles per pass, exactly one line: no time to wait for the beam
        lda LogoCol,y
        sta COLUP0      ; this line's color
        sta COLUP1
        lda Logo0,y
        sta GRP0        ; byte 1 waits
        lda Logo1,y
        sta GRP1        ; byte 2 waits, byte 1 is on show
        lda Logo2,y
        sta GRP0        ; byte 3 waits, byte 2 is on show
        lda Logo5,y
        sta Temp
        ldx Logo4,y
        lda Logo3,y
        ldy Temp        ; bytes 4, 5 and 6 sit in A, X and Y
        dec LogoRow
        sta GRP1        ; byte 4: the beam is inside the second copy
        stx GRP0        ; byte 5
        sty GRP1        ; byte 6
        sta GRP0        ; push the last byte out
        nop
        nop
        bpl Logo
        lda #0          ; logo done: give the sprites back to boat and birds
        sta GRP0
        sta GRP1
        sta GRP0
        sta ENABL
        sta COLUP0
        sta COLUP1
        sta VDELP0
        sta VDELP1
        sta NUSIZ0
        lda #1
        sta NUSIZ1
        sta CTRLPF
        sta WSYNC
        jmp Overscan

        org $F200
SkyCol:
        .byte $00,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80,$80
        .byte $80,$80,$80,$70,$70,$70,$70,$70,$70,$70,$70,$70,$70,$70,$70,$60
        .byte $60,$60,$60,$60,$60,$62,$62,$62,$62,$62,$62,$52,$52,$52,$52,$52
        .byte $52,$28,$28,$28,$28,$28,$28,$28,$28,$28,$26,$26,$26,$26,$26,$26
        .byte $26,$26,$36,$26,$36,$36,$36,$36,$36,$36,$34,$36,$34,$34,$34,$34
        .byte $34,$34,$34,$34,$46,$46,$46,$46,$46,$46,$46,$46,$44,$46,$44,$44
        .byte $44,$44,$44,$44,$56,$44,$56,$56,$56,$56,$56,$56,$56,$56,$54,$54
        .byte $54,$54,$54,$54,$54,$54,$64,$64,$64,$64,$64,$64,$64,$64,$62,$64
        .byte $62,$62,$62,$62,$62,$62,$72,$62,$72,$72,$72,$72,$72,$72,$72,$72
        .byte $70,$70,$70,$70,$70,$70,$70,$70,$82,$70,$82,$82,$82,$82,$82,$82
        .byte $80,$82,$80,$80,$80,$80,$80,$80,$80
        org $F300
BoatGfx:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$3C,$7E,$FF,$FF
        .byte $10,$1F,$1E,$1E,$1C,$1C,$18,$18,$10,$10,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F400
BirdGfx:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$99,$66,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F500
PfCol:
        .byte $00,$26,$26,$26,$26,$26,$26,$26,$26,$28,$28,$28,$28,$28,$28,$28
        .byte $28,$38,$38,$38,$38,$38,$38,$38,$38,$2A,$2A,$2A,$2A,$2A,$2A,$2A
        .byte $2A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3C,$3C,$3C,$3C,$3C,$3C,$3C
        .byte $3C,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E,$3E
        .byte $2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E,$2E
        .byte $1C,$1C,$1C,$1C,$1C,$1C,$1C,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E
        .byte $1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$1E,$3A
        .byte $3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A,$3A
        .byte $3A,$3A,$3A,$3A,$3A,$3A,$3A,$48,$48,$48,$48,$48,$48,$48,$48,$48
        .byte $48,$48,$48,$48,$48,$48,$48,$48,$48,$48,$48,$48,$48,$48,$48,$48
        .byte $48,$48,$48,$48,$48,$48,$48,$48,$48
        org $F600
Clouds:
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$0F,$06,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$70,$F8,$E0,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$0E,$3F,$1C,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F700
Sea0:
        .byte $00,$80,$00,$00,$00,$00,$00,$00,$E0,$C0,$00,$00,$00,$C0,$00,$00
        .byte $00,$E0,$00,$00,$00,$00,$F0,$00,$F0,$F8,$F0,$E0,$E0,$00,$E0,$00
        .byte $00,$FC,$E0,$F0,$F8,$F8,$FC,$F8,$00,$FC,$FE,$00,$F0,$F8,$F0,$F8
        .byte $F8,$FC,$FC,$00,$00,$00,$00,$00,$FE,$FE,$FE,$FE,$FE,$00,$00,$00
        .byte $00,$FE,$FE,$FE,$FE,$FE,$FE,$00,$00,$00,$FE,$FE,$FC,$FC,$FC,$FC
        .byte $00,$00,$FC,$FC,$FC,$FC,$FC,$FC,$00,$FC,$FC,$F8,$F8,$F8,$F8,$F8
        .byte $F8,$F8,$F8,$F0,$F0,$F0,$F0,$F0,$E0,$E0,$E0,$C0,$C0,$80,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F800
Sea1:
        .byte $00,$80,$00,$00,$00,$00,$00,$00,$E0,$C0,$00,$00,$00,$C0,$00,$00
        .byte $00,$C0,$00,$00,$00,$00,$F0,$00,$E0,$F0,$E0,$F0,$F0,$00,$F8,$00
        .byte $00,$F0,$FC,$F0,$F8,$F8,$F8,$F0,$00,$F8,$FE,$00,$F0,$F8,$F0,$F8
        .byte $F8,$FC,$FC,$00,$00,$00,$00,$00,$FE,$FE,$FE,$FE,$FE,$00,$00,$00
        .byte $00,$FE,$FE,$FE,$FE,$FE,$FE,$00,$00,$00,$FE,$FE,$FC,$FC,$FC,$FC
        .byte $00,$00,$FC,$FC,$FC,$FC,$FC,$FC,$00,$FC,$FC,$F8,$F8,$F8,$F8,$F8
        .byte $F8,$F8,$F8,$F0,$F0,$F0,$F0,$F0,$E0,$E0,$E0,$C0,$C0,$80,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00
        org $F900
Sea2:
        .byte $00,$00,$00,$80,$00,$C0,$00,$00,$E0,$00,$00,$E0,$00,$C0,$C0,$00
        .byte $00,$E0,$E0,$C0,$00,$E0,$00,$E0,$F0,$00,$00,$00,$F8,$E0,$F0,$E0
        .byte $00,$00,$00,$F0,$F8,$F8,$00,$FC,$FC,$F8,$FE,$00,$F0,$F8,$00,$F8
        .byte $F8,$FC,$FC,$00,$00,$00,$00,$00,$FE,$FE,$FE,$FE,$FE,$00,$00,$00
        .byte $00,$FE,$FE,$FE,$FE,$FE,$FE,$00,$00,$00,$FE,$FE,$FC,$FC,$FC,$FC
        .byte $00,$00,$FC,$FC,$FC,$FC,$FC,$FC,$00,$FC,$FC,$F8,$F8,$F8,$F8,$F8
        .byte $F8,$F8,$F8,$F0,$F0,$F0,$F0,$F0,$E0,$E0,$E0,$C0,$C0,$80,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00
        org $FA00
Sea3:
        .byte $00,$00,$00,$80,$00,$80,$00,$00,$C0,$00,$00,$E0,$00,$E0,$E0,$00
        .byte $00,$E0,$E0,$E0,$00,$E0,$00,$E0,$E0,$00,$00,$00,$F8,$F0,$F8,$F0
        .byte $00,$00,$00,$F8,$F0,$F8,$00,$F0,$FC,$F8,$FE,$00,$F0,$F8,$00,$F8
        .byte $F8,$FC,$FC,$00,$00,$00,$00,$00,$FE,$FE,$FE,$FE,$FE,$00,$00,$00
        .byte $00,$FE,$FE,$FE,$FE,$FE,$FE,$00,$00,$00,$FE,$FE,$FC,$FC,$FC,$FC
        .byte $00,$00,$FC,$FC,$FC,$FC,$FC,$FC,$00,$FC,$FC,$F8,$F8,$F8,$F8,$F8
        .byte $F8,$F8,$F8,$F0,$F0,$F0,$F0,$F0,$E0,$E0,$E0,$C0,$C0,$80,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00

        org $FB00
LogoCol:
        .byte $0E,$0E,$0E,$0E,$0E,$0E,$6A,$6A,$9C,$9C,$AC,$AC,$BA,$BA,$CA
        .byte $CA,$DC,$DC,$1E,$1E,$2C,$2C,$3A,$3A,$4A,$4A,$46,$46,$46,$46
Logo0:
        .byte $E1,$0F,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
Logo1:
        .byte $F1,$C7,$0F,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
Logo2:
        .byte $F1,$E3,$C3,$0F,$00,$00,$07,$07,$03,$03,$01,$01,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
Logo3:
        .byte $FF,$FF,$6D,$FF,$00,$00,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$FC,$7C
        .byte $00,$3C,$3C,$1C,$1C,$0C,$0C,$04,$04,$00,$00,$00,$00,$00,$00
Logo4:
        .byte $FF,$FF,$B6,$FF,$00,$00,$7F,$7F,$7F,$7F,$7F,$7F,$00,$7F,$7E
        .byte $7E,$7C,$7C,$00,$78,$70,$70,$60,$60,$40,$40,$C0,$E0,$F0,$00
Logo5:
        .byte $80,$C0,$C0,$F0,$00,$00,$E0,$E0,$C0,$C0,$80,$80,$00,$00,$00
        .byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00

        org $FFFC
        .word Reset
        .word Reset
