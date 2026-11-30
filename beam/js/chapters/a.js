// Chapters 0-2: the puzzle (128 bytes), the television, and the missing frame buffer.
import { C, W, H, clamp, lerp, smooth, easeOut, hexA, rgb } from '../gfx/ink.js';
import { BASE, R_BIG, R_LEFT, R_FULL, PIC, RASTER, CL, HB, camFit, camRaster, track, toStage, beamPath, wrap, at, rowOf, wx } from '../stage.js';
import { N, PAR, TOP, LINES } from '../machine.js';
import { ramGrid } from '../widgets.js';

const SWEEP = CL * 34;          // slow-motion sweep: 34 lines per second

// ------------------------------------------------------------------ 0: 128 bytes
export const hook = {
  view(S) {
    const { t, M } = S, ex = M('hook3.exists');
    const st = track(t, { ...BASE, alpha: 0 }, [
      { t: 2.2, move: 1.8, alpha: 1 },
      { t: M('hook1.mem') + 0.6, move: 1.1, rect: R_LEFT, cam: camFit(R_LEFT) },
      { t: M('hook3.nowhere') + 1.3, move: 1.1, rect: R_BIG, cam: camFit(R_BIG) },
      { t: ex + 1.5, move: 1.5, persist: 0, spot: 1, ghost: 0.04, tau: CL * 16 },
    ]);
    st.a = 'live';
    st.n = S.pic();                                       // from "exists" on, one picture: time stands almost still
    st.beam = t >= ex ? wrap(at(rowOf(0), 0) + (t - ex) * SWEEP) : -1;
    st.speed = t >= ex ? SWEEP : 0;
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, [rx, ry, rw, rh] = st.rect, cx = rx + rw / 2;
    ink.text('Atari 2600 · 1977', cx, ry + rh + 84, { size: 28, mono: true, color: C.soft, align: 'center', alpha: S.win('hook1', M('hook1.mem') + 0.2, 0.7, 0.4), track: 4 });

    // right column: the memory
    const X = 1150, aCol = S.win('hook1.mem', M('hook3.nowhere') + 0.9, 0.5, 0.6);
    if (aCol > 0) {
      const pop = 1 + 0.08 * Math.sin(Math.PI * clamp((t - M('hook1.notkb')) / 0.5));
      const w128 = ink.text('128', X, 262, { size: 104 * pop, weight: 600, alpha: aCol * S.k('hook1.mem', 0.4) });
      ink.text(L('bytes of memory', 'Byte Arbeitsspeicher'), X + w128 + 22, 262, { size: 34, color: C.soft, alpha: aCol * S.k('hook1.mem', 0.5, 0.2) });
      ramGrid(S, X, 300, S.machine.live.ram, { k: S.lin('hook1.mem', 1.3, 0.2), alpha: aCol });
      // a sentence that measures itself
      let n = 40, s = '';
      for (let i = 0; i < 4; i++) { s = L(`This sentence alone would fill ${n} of them.`, `Allein dieser Satz würde ${n} davon füllen.`); n = s.length; }
      ink.text(s, X, 668, { size: 23, mono: true, color: C.dim, alpha: aCol * S.k('hook1.notkb', 0.6, 0.5) });

      // one bit per pixel: thirty times the memory
      const kf = S.lin('hook2.fit', 2.6), count = Math.min(30, Math.floor(kf * 30.99)), aFit = aCol * S.k('hook2.fit', 0.4);
      const ask = S.k('hook3.q', 0.5);
      ink.text(L('1 bit per pixel needs', '1 Bit pro Pixel braucht'), X, 748, { size: 26, color: C.soft, alpha: aFit });
      for (let i = 0; i < 30; i++) {
        const bx = X + (i % 10) * 66, by = 772 + Math.floor(i / 10) * 44, ka = smooth(kf * 31 - i);
        const own = i === 0;
        ink.rect(bx, by, 56, 34, { fill: own ? hexA(C.cpu, 0.35) : hexA(C.beam, lerp(0.16, 0.03, ask)), r: 5, alpha: aFit * ka });
        ink.rect(bx + 0.5, by + 0.5, 55, 33, { stroke: own ? C.cpu : C.beam, lw: 1.5, r: 5, dash: own ? [] : [5, 4], alpha: aFit * ka * (own ? 1 : lerp(0.9, 0.5, ask)) });
      }
      ink.text(`${count} × 128 = ${(count * 128).toLocaleString(L('en-US', 'de-DE'))} ${L('bytes', 'Byte')}`, X, 942, { size: 30, mono: true, weight: 500, color: C.beam, alpha: aFit });
    }

    // the picture counted in pixels
    const aPix = S.win('hook2.pic', M('hook3.nowhere') + 0.9, 0.4, 0.6);
    if (aPix > 0) {
      const flash = S.k('hook2.pic', 0.4) * (1 - 0.72 * S.k('hook2.pic', 1.2, 0.8));
      ink.clip(rx, ry, rw, rh, st.radius, () => {
        for (let c = 8; c < 160; c += 8) { const x = toStage(st, c * PAR, 0)[0]; ink.line(x, ry, x, ry + rh, { color: '#ffffff', lw: 1, alpha: aPix * flash * 0.5 }); }
        for (let v = 8; v < 192; v += 8) { const y = toStage(st, 0, v)[1]; ink.line(rx, y, rx + rw, y, { color: '#ffffff', lw: 1, alpha: aPix * flash * 0.5 }); }
      });
      ink.text(`160 × 192 = ${L('30,720 pixels', '30.720 Pixel')}`, cx, ry + rh + 84, { size: 32, mono: true, weight: 500, align: 'center', alpha: aPix });
    }
  },
};

// ------------------------------------------------------------------ 1: the television
const WIDE = [PIC.w / 2, 64, 6.7];           // the whole width of the picture, lines 7 pixels tall
const V_SIG = 71;                            // the line whose signal is shown
const RASTER_CAM = (() => { const c = camRaster(R_FULL, 120); return [c[0] + 34, c[1], c[2]]; })();
const V_ARROW = 7;                            // the line whose signal is shown

function tvBeam(S) {
  const { t, M, t0 } = S, ex = M('hook3.exists'), b0 = M('tv1.beam'), tA = b0 - 1.0;
  if (t < tA) {                              // finish the sweep so that the beam is in the blank lines when the close-up starts
    const idx0 = at(rowOf(0), 0) + (t0 - ex) * SWEEP, goal = at(3, 0);
    const m = Math.max(1, Math.round((idx0 + SWEEP * (tA - t0) - goal) / N));
    return { beam: idx0 + (goal + m * N - idx0) * (t - t0) / (tA - t0), speed: (goal + m * N - idx0) / (tA - t0) };
  }
  const e1 = M('tv1.end'), n262 = M('tv2.n262'), sixty = M('tv2.sixty');
  const legs = [[tA, b0, 37 * CL + HB], [b0, b0 + 4, 105, 150], [b0 + 4, e1, 150, CL * 6], [e1, n262, CL * 6, CL * 30], [n262, sixty, CL * 30, CL * 70], [sixty, sixty + 2.2, CL * 70, CL * 900]];
  const beam = beamPath(t, at(3, 0), legs);
  const d = 0.01, speed = (beamPath(t + d, at(3, 0), legs) - beam) / d;
  return { beam, speed };
}

export const tv = {
  view(S, prev) {
    const { t, M } = S, b0 = M('tv1.beam'), sixty = M('tv2.sixty'), asym = M('tv3.asym');
    const st = track(t, prev, [
      { t: b0 - 0.2, move: 2.2, rect: R_FULL, radius: 0, bezel: 0, cam: WIDE, tau: CL * 1.4, ghost: 0.13 },
      { t: M('tv1.end') + 0.2, move: 2.4, tau: CL * 12 },
      { t: M('tv2.n262') + 1.3, move: 1.8, cam: RASTER_CAM, blank: 1, tau: CL * 34, ghost: 0.10 },
      { t: sixty + 2.2, move: 1.4, persist: 1, spot: 0 },
      { t: M('tv2.us') + 0.7, move: 0.7, dim: 0.72 },
      { t: asym + 1.3, move: 1.9, cam: [86, V_SIG + 6, 16], blank: 0, dim: 0 },
      { t: M('tv3.horiz') + 0.8, move: 0.8, dim: 0.62 },
    ]);
    st.a = 'live'; st.n = S.pic();
    const b = tvBeam(S);
    st.beam = t < sixty + 3.4 ? wrap(b.beam) : -1; st.speed = t < sixty + 2.2 ? b.speed : 0;
    st.focus = t < asym ? [RASTER.x0, 100, RASTER.x1, 101] : [RASTER.x0, V_SIG, RASTER.x1, V_SIG + 1];
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S;
    // --- the path of the beam
    const aPath = S.win('tv1.l2r', M('tv1.end') + 0.6, 0.5, 0.6);
    if (aPath > 0) {
      const [x0, y0] = toStage(st, 0, V_ARROW), [x1] = toStage(st, PIC.w, V_ARROW), [, y1] = toStage(st, 0, V_ARROW + 1.5), g = S.lin('tv1.l2r', 1.0);
      ink.arrow(x0 + 40, y0 - 10, x1 - 40, y0 - 10, { color: C.beam, lw: 3, grow: g, alpha: aPath, head: 18 });
      ink.line(x1 - 40, y0 + 4, x0 + 40, y1, { color: C.beam, lw: 2, dash: [8, 8], alpha: aPath * S.k('tv1.l2r', 0.5, 1.0), grow: S.lin('tv1.l2r', 0.6, 1.0) });
      ink.text(L('one line', 'eine Zeile'), x0 + 44, y0 - 26, { size: 26, color: C.beam, alpha: aPath * S.k('tv1.l2r', 0.4, 0.3) });
      ink.text(L('and back, with the beam switched off', 'und zurück, mit abgeschaltetem Strahl'), x1 - 44, y1 + 34, { size: 24, color: C.beam, align: 'right', alpha: aPath * S.k('tv1.l2r', 0.4, 1.4) });
    }
    // --- the whole frame, counted
    const aCount = S.win('tv2.n262', M('tv3.asym') + 0.2, 0.5, 0.5);
    if (aCount > 0) {
      const [xr, yt] = toStage(st, RASTER.x1, RASTER.y0), [, yb] = toStage(st, RASTER.x1, RASTER.y1), [xl] = toStage(st, RASTER.x0, 0);
      ink.dim(xr + 34, yt, xr + 34, yb, '', { color: C.beam, grow: S.k('tv2.n262', 0.8), alpha: aCount });
      ink.text(L('262 lines', '262 Zeilen'), xr + 56, (yt + yb) / 2 - 6, { size: 34, weight: 500, color: C.beam, alpha: aCount * S.k('tv2.n262', 0.5, 0.3) });
      ink.text(L('60 pictures', '60 Bilder'), xr + 56, (yt + yb) / 2 + 48, { size: 28, color: C.soft, alpha: aCount * S.k('tv2.sixty', 0.5) });
      ink.text(L('per second', 'pro Sekunde'), xr + 56, (yt + yb) / 2 + 82, { size: 28, color: C.soft, alpha: aCount * S.k('tv2.sixty', 0.5) });
      const [, yl] = toStage(st, 0, 100.5), aUs = aCount * S.k('tv2.us', 0.5);
      ink.line(xl - 190, yl, xl - 14, yl, { color: C.beam, lw: 2, alpha: aUs });
      ink.text(L('1 line', '1 Zeile'), xl - 190, yl - 52, { size: 28, color: C.soft, alpha: aUs });
      ink.text(L('63.6 µs', '63,6 µs'), xl - 190, yl - 14, { size: 34, mono: true, weight: 500, color: C.beam, alpha: aUs });
      ink.text(L('grey: lines and margins the screen never shows', 'grau: Zeilen und Ränder, die der Bildschirm nie zeigt'), (xl + xr) / 2, H - 40, { size: 22, color: C.dim, align: 'center', alpha: aCount * S.k('tv2.n262', 0.6, 1.2) });
    }
    // --- the asymmetry: a grid down the screen, none across it
    const aGrid = S.win('tv3.vert', S.t1 - 0.1, 0.5, 0.45);
    if (aGrid > 0) {
      const v0 = Math.floor(st.cam[1] - H / 2 / st.cam[2]) - 1, v1 = Math.ceil(st.cam[1] + H / 2 / st.cam[2]) + 1, g = S.lin('tv3.vert', 0.9);
      for (let v = v0; v <= v1; v++) {
        const y = toStage(st, 0, v)[1], ka = smooth(g * (v1 - v0 + 4) - (v - v0));
        ink.line(0, y, W * ka, y, { color: C.beam, lw: 1.5, alpha: aGrid * 0.55 });
        if (v >= 0 && v < 192 && v % 2 === 0) ink.text(String(v + 1), 22, y + st.cam[2] / 2, { size: 17, mono: true, color: C.beam, base: 'middle', alpha: aGrid * ka * (1 - 0.6 * S.k('tv3.horiz', 0.5)) });
      }
      const kv = S.k('tv3.vert', 0.5, 0.3) * (1 - S.k('tv3.horiz', 0.4));
      ink.panel(W - 640, 60, 580, 76, { alpha: aGrid * kv });
      ink.text(L('down the screen: lines, fixed by the TV', 'senkrecht: Zeilen, vom Fernseher vorgegeben'), W - 612, 108, { size: 25, color: C.beam, alpha: aGrid * kv });
    }
    // --- one line as a signal
    const aSig = S.win('tv3.horiz', S.t1 - 0.1, 0.6, 0.45);
    if (aSig > 0) {
      const shot = S.machine.live, row = rowOf(V_SIG), px = shot.rgba, base = 330, amp = 190;
      const kw = S.k('tv3.who', 1.0), sweep = Math.max(0, t - M('tv3.who'));
      ink.rect(0, 96, W, 280, { fill: 'rgba(6,8,13,0.88)', alpha: aSig });
      ink.line(0, 376, W, 376, { color: C.line, lw: 1.5, alpha: aSig });
      const lum = (c) => { const o = (row * CL + clamp(Math.floor(c), 0, CL - 1)) * 4; return (0.3 * px[o] + 0.59 * px[o + 1] + 0.11 * px[o + 2]) / 255; };
      const synth = (x) => { const u = x / W, f = 5 + 9 * sweep; return 0.5 + 0.42 * Math.sin(2 * Math.PI * (u * f * (0.35 + 1.3 * u)) - sweep * 1.2); };
      const pts = [], [yl] = [toStage(st, 0, V_SIG)[1]];
      const grow = S.lin('tv3.horiz', 1.4);
      for (let x = 0; x <= W * grow; x += 3) {
        const c = (x - st.rect[0] - st.rect[2] / 2) / st.cam[2] / PAR + st.cam[0] / PAR + HB, f = c - Math.floor(c);
        const e = smooth(clamp((f - 0.35) / 0.3)), y0 = lerp(lum(c), lum(c + 1), e), y = lerp(y0, synth(x), kw);
        pts.push([x, base - y * amp]);
        if (kw > 0) { const g = Math.round(lerp(0, 255, synth(x))); ink.rect(x, yl + 2, 3.2, st.cam[2] - 4, { fill: `rgb(${g},${g},${Math.round(g * 0.92)})`, alpha: aSig * kw }); }
      }
      ink.poly(pts, { color: C.beam, lw: 3, alpha: aSig });
      ink.text(L('across the screen: one continuous signal, no grid', 'waagerecht: ein durchgehendes Signal, kein Raster'), 60, 140, { size: 26, color: C.beam, alpha: aSig * (1 - 0.0 * kw) });
      ink.text(L('brightness', 'Helligkeit'), 60, 178, { size: 20, color: C.dim, alpha: aSig });
      ink.arrow(W - 330, 132, W - 70, 132, { color: C.dim, lw: 2, alpha: aSig, grow: S.lin('tv3.horiz', 0.8, 0.5) });
      ink.text(L('time', 'Zeit'), W - 346, 139, { size: 22, color: C.dim, align: 'right', alpha: aSig });
      ink.text(L('How often it changes is up to whoever sends it.', 'Wie oft es wechselt, bestimmt der Absender.'), W / 2, H - 70, { size: 30, color: C.ink, align: 'center', alpha: aSig * S.k('tv3.who', 0.6, 0.4), bg: true });
    }
  },
};

// ------------------------------------------------------------------ 2: no frame buffer
const R_FB = [1090, 250, 760, 532];
let thumb = null;
function thumbnail(live) {            // the visible picture as a small canvas, refreshed with the live picture
  if (!thumb) { thumb = { canvas: document.createElement('canvas'), version: -1 }; thumb.canvas.width = 160; thumb.canvas.height = 192; thumb.ctx = thumb.canvas.getContext('2d'); thumb.img = thumb.ctx.createImageData(160, 192); }
  if (thumb.version !== live.version) {
    const d = thumb.img.data, src = live.rgba;
    for (let v = 0; v < 192; v++) for (let x = 0; x < 160; x++) { const o = ((TOP + v) * CL + HB + x) * 4, q = (v * 160 + x) * 4; d[q] = src[o]; d[q + 1] = src[o + 1]; d[q + 2] = src[o + 2]; d[q + 3] = 255; }
    thumb.ctx.putImageData(thumb.img, 0, 0); thumb.version = live.version;
  }
  return thumb.canvas;
}
const probeLine = (S) => {            // the line whose registers are shown
  const { t, M } = S;
  if (t < M('fb3.exactly')) return 135;
  const u = (t - M('fb3.exactly')) / 7.5;
  return Math.round(lerp(135, 30, smooth(u * 2)) + (u > 0.5 ? lerp(0, 150, smooth((u - 0.5) * 2)) : 0));
};

export const fb = {
  view(S, prev) {
    const st = track(S.t, prev, [{ t: S.M('fb1.fb') + 0.2, move: 2.2, rect: R_FB, cam: camFit(R_FB), radius: 20, bezel: 1, dim: 0, blank: 0, persist: 1, spot: 0 }]);
    st.a = 'live'; st.n = S.pic(); st.beam = -1; st.speed = 0;
    return st;
  },
  draw(S, st) {
    const { ink, t, M, L } = S, live = S.machine.live, pal = S.machine.pal;
    const box = (x, y, w, h, title, sub, o = {}) => {
      ink.panel(x, y, w, h, { alpha: o.alpha, stroke: o.stroke });
      ink.text(title, x + w / 2, y + (sub ? h / 2 - 4 : h / 2 + 12), { size: o.size || 34, weight: 600, align: 'center', color: o.color || C.ink, alpha: o.alpha });
      if (sub) ink.text(sub, x + w / 2, y + h / 2 + 32, { size: 22, color: C.dim, align: 'center', mono: true, alpha: (o.alpha ?? 1) * (o.subAlpha ?? 1) });
    };
    const kV = S.k('fb2.vcs', 0.6), kNo = S.k('fb2.noram', 0.6), kR = S.k('fb2.regs', 0.9);
    const aIn = S.k('fb1.fb', 0.6, -0.2);
    const cy = 516;

    // processor
    box(70, cy - 80, 170, 160, 'CPU', '6507', { alpha: aIn, color: C.cpu, subAlpha: kV });
    // frame buffer: fades to a ghost, then leaves
    const aFb = aIn * (1 - kR);
    if (aFb > 0) {
      const x = 300, y = 336, w = 400, h = 360;
      ink.rect(x, y, w, h, { fill: C.panel, r: 14, alpha: aFb * (1 - kNo * 0.8) });
      ink.rect(x + 0.5, y + 0.5, w - 1, h - 1, { stroke: kNo > 0.5 ? C.warn : C.line, lw: 1.5, r: 14, dash: kNo > 0.5 ? [9, 7] : [], alpha: aFb });
      ink.text(L('frame buffer', 'Framebuffer'), x + w / 2, y + 44, { size: 28, weight: 600, align: 'center', alpha: aFb * (1 - kNo) });
      const c = ink.ctx, ix = x + 30, iy = y + 66, iw = 340, ih = 238;
      c.save(); c.globalAlpha = aFb * (1 - kNo) * ink.base; c.imageSmoothingEnabled = false; c.drawImage(thumbnail(live), ix, iy, iw, ih); c.restore();
      for (let i = 1; i < 20; i++) ink.line(ix + i * 17, iy, ix + i * 17, iy + ih, { color: '#000000', lw: 1, alpha: aFb * (1 - kNo) * 0.35 });
      for (let i = 1; i < 14; i++) ink.line(ix, iy + i * 17, ix + iw, iy + i * 17, { color: '#000000', lw: 1, alpha: aFb * (1 - kNo) * 0.35 });
      ink.text(L('the picture, stored byte by byte', 'das Bild, Byte für Byte gespeichert'), x + w / 2, y + h - 22, { size: 21, color: C.dim, align: 'center', alpha: aFb * (1 - kNo) });
      // the read-out: a row in memory and the same row on the screen
      const aRead = aFb * S.k('fb1.reads', 0.5) * (1 - kV);
      if (aRead > 0) {
        const u = ((t - M('fb1.reads')) / 2.4) % 1, ry = iy + u * ih;
        ink.rect(ix, ry - 3, iw, 6, { fill: C.beam, alpha: aRead * 0.9, glow: C.beam });
        const [, ty] = toStage(st, 0, u * 192);
        ink.rect(st.rect[0], ty - 2, st.rect[2], 4, { fill: C.beam, alpha: aRead * 0.9, glow: C.beam });
      }
      ink.text(L('no picture', 'kein Bild'), x + w / 2, y + h / 2 + 10, { size: 40, weight: 600, color: C.warn, align: 'center', alpha: aFb * kNo });
      ink.text(L('to read from', 'zum Auslesen'), x + w / 2, y + h / 2 + 50, { size: 26, color: C.warn, align: 'center', alpha: aFb * kNo });
    }
    // video chip, growing into the register panel
    const vx = lerp(760, 300, kR), vy = lerp(cy - 80, 236, kR), vw = lerp(220, 710, kR), vh = lerp(160, 590, kR);
    ink.panel(vx, vy, vw, vh, { alpha: aIn });
    ink.text(L('video chip', 'Videochip'), vx + vw / 2, vy + vh / 2 + 12, { size: 30, weight: 600, align: 'center', alpha: aIn * (1 - kV) });
    ink.text('TIA', lerp(vx + vw / 2, vx + 30, kR), lerp(vy + vh / 2 + 4, vy + 50, kR), { size: lerp(44, 32, kR), weight: 600, color: C.beam, align: kR > 0.5 ? 'left' : 'center', alpha: aIn * kV });
    ink.text('Television Interface Adaptor', vx + vw / 2, vy + vh / 2 + 40, { size: 15, color: C.dim, align: 'center', alpha: aIn * kV * (1 - kR) });
    ink.text(L('all it knows:', 'alles, was er weiß:'), vx + 100, vy + 50, { size: 22, color: C.dim, alpha: aIn * kR });
    // arrows
    ink.arrow(244, cy, lerp(296, 296, kR), cy, { color: C.dim, lw: 3, alpha: aIn, grow: aIn });
    ink.arrow(704, cy, 756, cy, { color: C.dim, lw: 3, alpha: aFb, grow: aIn });
    ink.arrow(lerp(984, 1014, kR), cy, 1060, cy, { color: C.dim, lw: 3, alpha: aIn, grow: aIn });

    // the registers, with the values of one line of the running program
    if (kR > 0.3) {
      const v = probeLine(S), r = live.regs[TOP + v] || live.regs[TOP], X = 334, aR = aIn * smooth((kR - 0.3) / 0.7);
      const label = (s, x, y, a) => ink.text(s, x, y, { size: 19, mono: true, color: C.dim, alpha: a });
      const note = (s, x, y, a) => ink.text(s, x, y, { size: 21, color: C.soft, alpha: a });
      const sw = (name, val, x, y, a) => { label(name, x, y, a); ink.rect(x, y + 10, 122, 30, { fill: rgb(pal, val), r: 5, alpha: a }); ink.rect(x + 0.5, y + 10.5, 121, 29, { stroke: 'rgba(255,255,255,0.25)', lw: 1, r: 5, alpha: a }); };
      const a1 = aR * S.k('fb2.r1', 0.4), a2 = aR * S.k('fb2.r2', 0.4), a3 = aR * S.k('fb2.r3', 0.4), a4 = aR * S.k('fb2.r4', 0.4), a5 = aR * S.k('fb2.r4', 0.5, 1.6);
      let y = 330;
      sw('COLUBK', r.colubk, X, y, a1); note(L('a background color', 'eine Hintergrundfarbe'), X + 146, y + 32, a1);
      y = 430;
      label('PF0', X, y, a2); ink.bits(X, y + 10, r.pf0 >> 4, 4, { cell: 25, gap: 3, lsbFirst: true, on: C.pf, alpha: a2 });
      label('PF1', X + 128, y, a2); ink.bits(X + 128, y + 10, r.pf1, 8, { cell: 25, gap: 3, on: C.pf, alpha: a2 });
      label('PF2', X + 368, y, a2); ink.bits(X + 368, y + 10, r.pf2, 8, { cell: 25, gap: 3, lsbFirst: true, on: C.pf, alpha: a2 });
      note(L('20 bits of playfield', '20 Bit Playfield'), X, y + 64, a2);
      y = 540;
      label('GRP0', X, y, a3); ink.bits(X, y + 10, r.grp0, 8, { cell: 25, gap: 3, on: C.spr, alpha: a3 });
      label('GRP1', X + 260, y, a3); ink.bits(X + 260, y + 10, r.grp1, 8, { cell: 25, gap: 3, on: C.spr, alpha: a3 });
      note(L('two sprites, 8 bits each', 'zwei Sprites mit je 8 Bit'), X, y + 64, a3);
      y = 650;
      ['ENAM0', 'ENAM1', 'ENABL'].forEach((n, i) => { label(n, X + i * 104, y, a4); ink.bits(X + i * 104, y + 10, 0, 1, { cell: 25, on: C.spr, alpha: a4 }); });
      note(L('two missiles and a ball', 'zwei Missiles und ein Ball'), X, y + 64, a4);
      sw('COLUPF', r.colupf, X + 146 + 252, 330, a5); 
      note(L('plus three more colors, sizes and a few switches', 'dazu drei weitere Farben, Größen und ein paar Schalter'), X, 786, a5);

      // what these registers describe: one line
      const aLine = aIn * S.k('fb3.oneline', 0.6);
      if (aLine > 0) {
        const sx = 300, sy = 852, sw2 = 710, src = live.rgba, row = TOP + v, c = ink.ctx;
        c.save(); c.globalAlpha = aLine * ink.base;
        for (let x = 0; x < 160; x++) { const o = (row * CL + HB + x) * 4; c.fillStyle = `rgb(${src[o]},${src[o + 1]},${src[o + 2]})`; c.fillRect(sx + x * sw2 / 160, sy, sw2 / 160 + 0.6, 30); }
        c.restore();
        ink.rect(sx + 0.5, sy + 0.5, sw2 - 1, 29, { stroke: 'rgba(255,255,255,0.3)', lw: 1, alpha: aLine });
        ink.text(L('= exactly one line', '= genau eine Zeile'), sx, sy + 66, { size: 26, weight: 500, color: C.beam, alpha: aLine });
        const [, ty] = toStage(st, 0, v + 0.5);
        ink.rect(st.rect[0], ty - 2, st.rect[2], 4, { fill: C.beam, alpha: aLine, glow: C.beam });
        ink.poly([[st.rect[0] - 22, ty - 9], [st.rect[0] - 6, ty], [st.rect[0] - 22, ty + 9]], { fill: C.beam, close: true, color: null, alpha: aLine });
        ink.text(L(`line ${v + 1}`, `Zeile ${v + 1}`), st.rect[0] + st.rect[2] / 2, st.rect[1] + st.rect[3] + 70, { size: 26, mono: true, color: C.beam, align: 'center', alpha: aLine });
        ink.text(L('No top. No bottom. Only: now.', 'Kein Oben. Kein Unten. Nur: jetzt.'), st.rect[0] + st.rect[2] / 2, st.rect[1] + st.rect[3] + 118, { size: 28, color: C.ink, align: 'center', alpha: aLine * S.k('fb3.notop', 0.6) });
      }
    }
  },
};
