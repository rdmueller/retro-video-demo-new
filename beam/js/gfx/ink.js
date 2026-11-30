// Drawing tools for the diagrams: a 1920 x 1080 stage on a 2D canvas, with a small
// vocabulary of shapes so that every chapter speaks the same visual language.
export const W = 1920, H = 1080;
export const C = {
  bg: '#090c13', ink: '#eef1f7', soft: '#b9c1d1', dim: '#7f8aa0', faint: '#3b4459', line: '#252d40', panel: 'rgba(15,19,29,0.90)',
  beam: '#ffc65c',      // the beam, time, the color clock
  cpu: '#5fd0ff',       // the processor and its cycles
  pf: '#ff78c6',        // playfield
  spr: '#9fe870',       // sprites
  warn: '#ff6b62',
};
export const SANS = '"Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = '"Plex Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const easeOut = (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); };
export const easeIn = (k) => { k = clamp(k); return k * k * k; };
export const easeInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const back = (k) => { k = clamp(k); const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
export const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
export const rgb = (pal, c) => `rgb(${pal[c * 3]},${pal[c * 3 + 1]},${pal[c * 3 + 2]})`;

// older browsers lack roundRect; a plain rectangle is a fine stand-in
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
}

export class Ink {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.scale = 1; this.base = 1; }
  resize(w, h, scale) { this.canvas.width = w; this.canvas.height = h; this.scale = scale; }
  begin() { const c = this.ctx; c.setTransform(this.scale, 0, 0, this.scale, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = 1; this.base = 1; }
  // every drawing call multiplies its own alpha with this one
  alpha(a) { this.base = clamp(a); }
  font(o) { return `${o.weight || 400} ${o.size || 30}px ${o.mono ? MONO : SANS}`; }

  text(str, x, y, o = {}) {
    const a = (o.alpha ?? 1) * this.base; if (a <= 0.004) return 0;
    const c = this.ctx;
    c.font = this.font(o); c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic';
    if (o.track) c.letterSpacing = `${o.track}px`;
    if (o.bg) {                      // a dark plate behind text that sits on top of the picture
      const w = c.measureText(str).width, size = o.size || 30, padX = size * 0.42, al = o.align || 'left';
      const x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x, yc = (o.base === 'middle') ? y : y - size * 0.34;
      c.globalAlpha = a * 0.86; c.fillStyle = o.bg === true ? 'rgba(7,9,14,1)' : o.bg;
      c.beginPath(); c.roundRect(x0 - padX, yc - size * 0.72, w + 2 * padX, size * 1.44, size * 0.3); c.fill();
    }
    c.globalAlpha = a; c.fillStyle = o.color || C.ink;
    if (o.shadow) { c.shadowColor = o.shadow; c.shadowBlur = o.blur ?? 12; }
    c.fillText(str, x, y);
    if (o.shadow) { c.shadowColor = 'transparent'; c.shadowBlur = 0; }
    if (o.track) c.letterSpacing = '0px';
    c.globalAlpha = 1;
    return c.measureText(str).width;
  }
  measure(str, o = {}) { const c = this.ctx; c.font = this.font(o); if (o.track) c.letterSpacing = `${o.track}px`; const w = c.measureText(str).width; if (o.track) c.letterSpacing = '0px'; return w; }

  path(x, y, w, h, r = 0) {
    const c = this.ctx; c.beginPath();
    if (r > 0 && c.roundRect) c.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); else c.rect(x, y, w, h);
  }
  rect(x, y, w, h, o = {}) {
    const a = (o.alpha ?? 1) * this.base; if (a <= 0.004) return;
    const c = this.ctx; c.globalAlpha = a; this.path(x, y, w, h, o.r || 0);
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = o.blur ?? 18; }
    if (o.fill) { c.fillStyle = o.fill; c.fill(); }
    if (o.glow) { c.shadowColor = 'transparent'; c.shadowBlur = 0; }
    if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw || 2; c.setLineDash(o.dash || []); c.stroke(); c.setLineDash([]); }
    c.globalAlpha = 1;
  }
  line(x0, y0, x1, y1, o = {}) {
    const a = (o.alpha ?? 1) * this.base; if (a <= 0.004) return;
    const c = this.ctx, k = o.grow ?? 1; if (k <= 0) return;
    c.globalAlpha = a; c.strokeStyle = o.color || C.dim; c.lineWidth = o.lw || 2; c.lineCap = o.cap || 'butt'; c.setLineDash(o.dash || []);
    if (o.dashOffset) c.lineDashOffset = o.dashOffset;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(lerp(x0, x1, k), lerp(y0, y1, k)); c.stroke();
    c.setLineDash([]); c.lineDashOffset = 0; c.globalAlpha = 1;
  }
  poly(pts, o = {}) {
    const a = (o.alpha ?? 1) * this.base; if (a <= 0.004 || pts.length < 2) return;
    const c = this.ctx; c.globalAlpha = a; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    if (o.close) c.closePath();
    if (o.fill) { c.fillStyle = o.fill; c.fill(); }
    if (o.color || !o.fill) { c.strokeStyle = o.color || C.dim; c.lineWidth = o.lw || 2; c.lineJoin = 'round'; c.setLineDash(o.dash || []); c.stroke(); c.setLineDash([]); }
    c.globalAlpha = 1;
  }
  circle(x, y, r, o = {}) {
    const a = (o.alpha ?? 1) * this.base; if (a <= 0.004) return;
    const c = this.ctx; c.globalAlpha = a; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = o.blur ?? 18; }
    if (o.fill) { c.fillStyle = o.fill; c.fill(); }
    if (o.glow) { c.shadowColor = 'transparent'; c.shadowBlur = 0; }
    if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw || 2; c.stroke(); }
    c.globalAlpha = 1;
  }
  // an arrow that can grow from its tail
  arrow(x0, y0, x1, y1, o = {}) {
    const k = o.grow ?? 1; if (k <= 0) return;
    const ex = lerp(x0, x1, k), ey = lerp(y0, y1, k), ang = Math.atan2(y1 - y0, x1 - x0), hd = o.head || 14, col = o.color || C.dim;
    this.line(x0, y0, ex - Math.cos(ang) * hd * 0.6, ey - Math.sin(ang) * hd * 0.6, { ...o, grow: 1, color: col });
    this.poly([[ex, ey], [ex - Math.cos(ang - 0.42) * hd, ey - Math.sin(ang - 0.42) * hd], [ex - Math.cos(ang + 0.42) * hd, ey - Math.sin(ang + 0.42) * hd]], { fill: col, close: true, alpha: o.alpha, color: null });
  }
  // a dimension line: |<---- label ---->|
  dim(x0, y0, x1, y1, label, o = {}) {
    const k = o.grow ?? 1; if (k <= 0) return;
    const col = o.color || C.beam, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ang = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(ang), ny = Math.cos(ang), t = o.tick ?? 9;
    const ax = lerp(mx, x0, k), ay = lerp(my, y0, k), bx = lerp(mx, x1, k), by = lerp(my, y1, k);
    this.line(ax, ay, bx, by, { color: col, lw: o.lw || 2, alpha: o.alpha });
    this.line(ax - nx * t, ay - ny * t, ax + nx * t, ay + ny * t, { color: col, lw: o.lw || 2, alpha: o.alpha });
    this.line(bx - nx * t, by - ny * t, bx + nx * t, by + ny * t, { color: col, lw: o.lw || 2, alpha: o.alpha });
    if (label) {
      const off = o.off ?? 16, side = o.side ?? -1, vertical = Math.abs(Math.sin(ang)) > 0.7;
      const tx = mx + nx * off * side, ty = my + ny * off * side;
      this.text(label, tx, ty, { size: o.size || 26, weight: o.weight || 500, color: o.textColor || col, mono: o.mono, alpha: (o.alpha ?? 1) * smooth(k * 1.5 - 0.3),
        align: vertical ? (nx * side > 0 ? 'left' : 'right') : 'center', base: vertical ? 'middle' : (ny * side > 0 ? 'top' : 'alphabetic') });
    }
  }
  panel(x, y, w, h, o = {}) {
    this.rect(x, y, w, h, { fill: o.fill || C.panel, r: o.r ?? 14, alpha: o.alpha });
    this.rect(x + 0.5, y + 0.5, w - 1, h - 1, { stroke: o.stroke || C.line, lw: 1.5, r: o.r ?? 14, alpha: o.alpha });
  }
  // clip to a rounded rect while drawing
  clip(x, y, w, h, r, fn) { const c = this.ctx; c.save(); this.path(x, y, w, h, r); c.clip(); fn(); c.restore(); }

  // a register as a row of bit cells. `on` colors a set bit, `k` reveals the cells one after another
  bits(x, y, value, n, o = {}) {
    const cell = o.cell || 30, gap = o.gap ?? 4, a = o.alpha ?? 1;
    for (let i = 0; i < n; i++) {
      const bit = o.lsbFirst ? (value >> i) & 1 : (value >> (n - 1 - i)) & 1;
      const ka = o.k === undefined ? 1 : smooth(o.k * (n + 2) - i);
      const cx = x + i * (cell + gap);
      this.rect(cx, y, cell, o.h || cell, { fill: bit ? (o.on || C.pf) : 'rgba(255,255,255,0.045)', r: 4, alpha: a * ka });
      this.rect(cx + 0.5, y + 0.5, cell - 1, (o.h || cell) - 1, { stroke: bit ? hexA('#ffffff', 0.35) : C.faint, lw: 1, r: 4, alpha: a * ka });
    }
    return n * (cell + gap) - gap;
  }
}
