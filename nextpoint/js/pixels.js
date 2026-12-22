// A picture made of numbered colours, as the old machines had it: every pixel is an index
// into a short palette. Sprites, letters and shapes write indices, nothing is ever blended.

const rgb = (h) => (0xff000000 | ((h & 255) << 16) | (h & 0xff00) | (h >> 16)) >>> 0;
export const hex = (s) => rgb(parseInt(s.replace('#', ''), 16));

export class Screen {
  constructor(w, h, palette) {
    this.w = w; this.h = h; this.px = new Uint8Array(w * h);
    this.rgba = new Uint8Array(w * h * 4); this.out = new Uint32Array(this.rgba.buffer);
    this.pal = new Uint32Array(256); this.colours(palette); this.back = null; this.clip = [0, 0, w, h];
  }
  colours(list) { list.forEach((c, i) => { this.pal[i] = typeof c === 'number' ? c : hex(c); }); }
  clear(c = 0) { this.px.fill(c); }
  put(x, y, c) { x |= 0; y |= 0; const [a, b, d, e] = this.clip; if (x >= a && y >= b && x < d && y < e) this.px[x + y * this.w] = c; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.px[(x | 0) + (y | 0) * this.w]; }
  rect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); const [a, b, d, e] = this.clip, x1 = Math.min(d, x + Math.round(w)), y1 = Math.min(e, y + Math.round(h)); x = Math.max(a, x);
    for (let j = Math.max(b, y); j < y1; j++) if (x1 > x) this.px.fill(c, x + j * this.w, x1 + j * this.w);
  }
  // map: replaces the colours of the sprite; add: shifts them into another palette
  sprite(s, x, y, o = {}) {
    x = Math.round(x); y = Math.round(y); const { flip, map, add = 0 } = o, [a, b, d, e] = this.clip;
    for (let j = 0; j < s.h; j++) {
      const v = y + (o.flop ? s.h - 1 - j : j); if (v < b || v >= e) continue;
      for (let i = 0; i < s.w; i++) { const c = s.d[i + j * s.w]; if (!c) continue; const u = x + (flip ? s.w - 1 - i : i); if (u >= a && u < d) this.px[u + v * this.w] = map ? map[c] : c + add; }
    }
  }
  text(str, x, y, c, font = ARCADE, o = {}) {
    x = Math.round(x); y = Math.round(y); if (o.centre) x -= font.width(str) >> 1;
    const pass = (dx, dy, col) => { let u = x; for (const ch of str) { const g = font.glyph(ch); if (g) for (let j = 0; j < g.rows.length; j++) for (let i = 0; i < g.w; i++) if ((g.rows[j] >> (g.w - 1 - i)) & 1) { this.put(u + i + dx, y + j + dy, col); if (o.bold) this.put(u + i + dx + 1, y + j + dy, col); } u += font.step(ch) + (o.bold ? 1 : 0); } return u; };
    if (o.shadow !== undefined) pass(1, 1, o.shadow); x = pass(0, 0, c);
    return x;
  }
  // indices to colours; back[y] replaces colour 0 line by line
  show() {
    const { px, out, pal, w, h, back } = this;
    for (let y = 0, i = 0; y < h; y++) { const b = back ? back[y] : pal[0]; for (let x = 0; x < w; x++, i++) { const c = px[i]; out[i] = c ? pal[c] : b; } }
    return this.rgba;
  }
}

// a sprite from drawn rows; key says which letter is which colour, everything else is transparent
export function sprite(rows, key) {
  const L = rows.trim().split('\n').map((r) => r.trim()), w = Math.max(...L.map((r) => r.length)), h = L.length, d = new Uint8Array(w * h);
  L.forEach((r, j) => [...r].forEach((c, i) => { d[i + j * w] = key[c] || 0; })); return { w, h, d };
}

class Font {
  constructor(table, w, gap, vary) { this.t = {}; this.w = w; this.gap = gap; this.vary = vary; for (const line of table.trim().split('\n')) { const [ch, ...r] = line.trim().split(/\s+/); this.t[ch] = { w, rows: r.map((v) => parseInt(v, 16)) }; } if (vary) for (const g of Object.values(this.t)) { let or = 0; g.rows.forEach((v) => { or |= v; }); const lo = or & -or, hi = 31 - Math.clz32(or || 1), s = 31 - Math.clz32(lo || 1); g.rows = g.rows.map((v) => v >> s); g.w = hi - s + 1; } }
  glyph(c) { return this.t[c] || (this.vary ? null : this.t[c.toUpperCase()]); }
  step(c) { const g = this.glyph(c); return this.vary ? (g ? g.w + this.gap : 4) : this.w + this.gap; }
  width(s) { let n = 0; for (const c of s) n += this.step(c); return n - this.gap; }
}
// capital letters in 8 × 8 cells, two pixels wide where a television smears
export const ARCADE = new Font(`
A 1c 36 63 63 7f 63 63
B 7e 63 63 7e 63 63 7e
C 3e 63 60 60 60 63 3e
D 7c 66 63 63 63 66 7c
E 7f 60 60 7c 60 60 7f
F 7f 60 60 7c 60 60 60
G 3e 63 60 67 63 63 3f
H 63 63 63 7f 63 63 63
I 3f 0c 0c 0c 0c 0c 3f
J 07 03 03 03 03 63 3e
K 63 66 6c 78 6c 66 63
L 60 60 60 60 60 60 7f
M 63 77 7f 6b 63 63 63
N 63 73 7b 6f 67 63 63
O 3e 63 63 63 63 63 3e
P 7e 63 63 7e 60 60 60
Q 3e 63 63 63 6b 66 3d
R 7e 63 63 7e 6c 66 63
S 3e 63 60 3e 03 63 3e
T 3f 0c 0c 0c 0c 0c 0c
U 63 63 63 63 63 63 3e
V 63 63 63 63 36 1c 08
W 63 63 63 6b 7f 77 63
X 63 36 1c 1c 1c 36 63
Y 33 33 33 1e 0c 0c 0c
Z 7f 03 06 1c 30 60 7f
0 1c 32 63 63 63 26 1c
1 0c 1c 3c 0c 0c 0c 3f
2 3e 63 03 1e 30 60 7f
3 3e 63 03 1e 03 63 3e
4 0e 1e 36 66 7f 06 06
5 7f 60 7e 03 03 63 3e
6 1e 30 60 7e 63 63 3e
7 7f 63 06 0c 18 18 18
8 3e 63 63 3e 63 63 3e
9 3e 63 63 3f 03 06 3c
. 00 00 00 00 00 18 18
, 00 00 00 00 18 18 30
' 18 18 30 00 00 00 00
! 0e 0e 0c 18 10 00 30
? 3e 63 03 0e 18 00 18
- 00 00 00 3e 00 00 00
: 00 18 18 00 18 18 00
/ 02 04 08 10 20 40 00
( 0c 18 30 30 30 18 0c
) 30 18 0c 0c 0c 18 30
< 06 0c 18 30 18 0c 06
> 30 18 0c 06 0c 18 30
= 00 00 3e 00 3e 00 00
* 00 22 14 08 14 22 00
© 3c 42 99 a1 99 42 3c`, 7, 1, false);
// both cases, narrow, for the talkative machines of the nineties
export const BOOK = new Font(`
A 0e 11 11 1f 11 11 11
B 1e 11 11 1e 11 11 1e
C 0e 11 10 10 10 11 0e
D 1e 11 11 11 11 11 1e
E 1f 10 10 1e 10 10 1f
F 1f 10 10 1e 10 10 10
G 0e 11 10 17 11 11 0f
H 11 11 11 1f 11 11 11
I 0e 04 04 04 04 04 0e
J 07 02 02 02 02 12 0c
K 11 12 14 18 14 12 11
L 10 10 10 10 10 10 1f
M 11 1b 15 15 11 11 11
N 11 19 15 13 11 11 11
O 0e 11 11 11 11 11 0e
P 1e 11 11 1e 10 10 10
Q 0e 11 11 11 15 12 0d
R 1e 11 11 1e 14 12 11
S 0f 10 10 0e 01 01 1e
T 1f 04 04 04 04 04 04
U 11 11 11 11 11 11 0e
V 11 11 11 11 11 0a 04
W 11 11 11 15 15 1b 11
X 11 11 0a 04 0a 11 11
Y 11 11 0a 04 04 04 04
Z 1f 01 02 04 08 10 1f
a 00 00 0e 01 0f 11 0f
b 10 10 1e 11 11 11 1e
c 00 00 0e 10 10 11 0e
d 01 01 0f 11 11 11 0f
e 00 00 0e 11 1f 10 0e
f 06 08 1c 08 08 08 08
g 00 00 0f 11 11 0f 01 01 0e
h 10 10 16 19 11 11 11
i 04 00 04 04 04 04 04
j 02 00 02 02 02 02 02 12 0c
k 10 10 12 14 18 14 12
l 04 04 04 04 04 04 04
m 00 00 1a 15 15 15 15
n 00 00 16 19 11 11 11
o 00 00 0e 11 11 11 0e
p 00 00 1e 11 11 1e 10 10 10
q 00 00 0f 11 11 0f 01 01 01
r 00 00 16 19 10 10 10
s 00 00 0f 10 0e 01 1e
t 08 08 1c 08 08 08 06
u 00 00 11 11 11 13 0d
v 00 00 11 11 11 0a 04
w 00 00 11 11 15 15 0a
x 00 00 11 0a 04 0a 11
y 00 00 11 11 11 0f 01 01 0e
z 00 00 1f 02 04 08 1f
0 0e 11 13 15 19 11 0e
1 04 0c 04 04 04 04 0e
2 0e 11 01 02 04 08 1f
3 1f 02 04 02 01 11 0e
4 02 06 0a 12 1f 02 02
5 1f 10 1e 01 01 11 0e
6 06 08 10 1e 11 11 0e
7 1f 01 02 04 08 08 08
8 0e 11 11 0e 11 11 0e
9 0e 11 11 0f 01 02 0c
. 00 00 00 00 00 00 04
, 00 00 00 00 00 04 04 08
' 04 04 08 00 00 00 00
! 04 04 04 04 04 00 04
? 0e 11 01 02 04 00 04
- 00 00 00 0e 00 00 00
: 00 00 04 00 00 04 00
… 00 00 00 00 00 00 15`, 5, 1, true);
