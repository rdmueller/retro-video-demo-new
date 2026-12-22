// Three dimensions without a graphics card, the way the first 3D console did it: corners fall on
// whole pixels, textures are stretched linearly across a triangle, there is no depth buffer, only
// a list of triangles from far to near, and 32 768 colours that are dithered into place.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 8);

export class Raster {
  constructor(w, h) { this.w = w; this.h = h; this.rgba = new Uint8Array(w * h * 4); this.out = new Uint32Array(this.rgba.buffer); this.list = []; this.view = [0, 0, w, h]; }
  // camera: position, yaw, pitch, focal length in pixels; view: the part of the screen it draws into
  camera(p, yaw, pitch, f, view) { this.p = p; this.cy = Math.cos(yaw); this.sy = Math.sin(yaw); this.cp = Math.cos(pitch); this.sp = Math.sin(pitch); this.f = f; this.view = view; this.mx = (view[0] + view[2]) / 2; this.my = (view[1] + view[3]) / 2; this.list.length = 0; }
  // world to camera: x right, y up, z ahead
  eye(q) { const x = q[0] - this.p[0], y = q[1] - this.p[1], z = q[2] - this.p[2], u = x * this.cy - z * this.sy, w = x * this.sy + z * this.cy; return [u, y * this.cp + w * this.sp, w * this.cp - y * this.sp]; }
  screen(e) { return [Math.round(this.mx + e[0] * this.f / e[2]), Math.round(this.my - e[1] * this.f / e[2])]; }
  // a polygon with texture coordinates; shade per corner; bias pushes it towards the viewer in the list
  poly(P, uv, tex, shade, o = {}) {
    const E = P.map((q) => this.eye(q)), n = E.length, near = 0.35; let V = E.map((e, i) => [...e, uv[i][0], uv[i][1], shade[i] ?? shade[0]]);
    if (V.every((v) => v[2] < near)) return; if (V.some((v) => v[2] < near)) { const o2 = []; for (let i = 0; i < V.length; i++) { const a = V[i], b = V[(i + 1) % V.length]; if (a[2] >= near) o2.push(a); if ((a[2] >= near) !== (b[2] >= near)) { const k = (near - a[2]) / (b[2] - a[2]); o2.push(a.map((v, q) => v + (b[q] - v) * k)); } } V = o2; }
    const S = V.map((v) => [...this.screen(v), v[3], v[4], v[5], v[2]]); if (!o.both) { let A = 0; for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length]; A += a[0] * b[1] - b[0] * a[1]; } if (A <= 0) return; }
    let z = 0; for (const e of E) z += e[2]; this.list.push({ z: z / n - (o.bias || 0), S, tex, glow: o.glow || 0 });
  }
  // everything in the list, far things first
  flush(fog) {
    this.list.sort((a, b) => b.z - a.z); this.fog = fog; for (const q of this.list) for (let i = 1; i + 1 < q.S.length; i++) this.tri(q.S[0], q.S[i], q.S[i + 1], q.tex, q.glow); this.tris = this.list.length;
  }
  tri(a, b, c, tex, glow) {
    const [vx0, vy0, vx1, vy1] = this.view, x0 = Math.max(vx0, Math.min(a[0], b[0], c[0])), x1 = Math.min(vx1 - 1, Math.max(a[0], b[0], c[0])), y0 = Math.max(vy0, Math.min(a[1], b[1], c[1])), y1 = Math.min(vy1 - 1, Math.max(a[1], b[1], c[1])), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (!D || x0 > x1 || y0 > y1) return;
    const [f0, f1, fr, fg, fb] = this.fog, fz = glow ? 0 : Math.min(1, Math.max(0, ((a[5] + b[5] + c[5]) / 3 - f0) / (f1 - f0))), t = tex.d, tw = tex.w, th = tex.h, w = this.w, out = this.out;
    for (let y = y0; y <= y1; y++) {
      // where this line enters and leaves the triangle
      let l = 1e9, r = -1e9; for (const [p, q] of [[a, b], [b, c], [c, a]]) { if (p[1] === q[1]) { if (y === p[1]) { l = Math.min(l, p[0], q[0]); r = Math.max(r, p[0], q[0]); } continue; } const k = (y - p[1]) / (q[1] - p[1]); if (k < 0 || k > 1) continue; const x = p[0] + (q[0] - p[0]) * k; if (x < l) l = x; if (x > r) r = x; }
      l = Math.max(x0, Math.ceil(l - 0.5)); r = Math.min(x1, Math.floor(r + 0.5)); if (l > r) continue;
      const e1 = ((l - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, e2 = ((b[0] - a[0]) * (y - a[1]) - (l - a[0]) * (b[1] - a[1])) / D, s1 = (c[1] - a[1]) / D, s2 = -(b[1] - a[1]) / D;
      let u = a[2] + e1 * (b[2] - a[2]) + e2 * (c[2] - a[2]), v = a[3] + e1 * (b[3] - a[3]) + e2 * (c[3] - a[3]), s = a[4] + e1 * (b[4] - a[4]) + e2 * (c[4] - a[4]); const du = s1 * (b[2] - a[2]) + s2 * (c[2] - a[2]), dv = s1 * (b[3] - a[3]) + s2 * (c[3] - a[3]), ds = s1 * (b[4] - a[4]) + s2 * (c[4] - a[4]);
      for (let x = l, i = l + y * w; x <= r; x++, i++, u += du, v += dv, s += ds) {
        const k = ((((u | 0) % tw) + tw) % tw + ((((v | 0) % th) + th) % th) * tw) * 3; if (t[k] === 255 && t[k + 1] === 0 && t[k + 2] === 255) continue; const m = BAYER[(x & 3) + (y & 3) * 4], q = 1 - fz;
        const R = t[k] * s * q + fr * fz + m, G = t[k + 1] * s * q + fg * fz + m, B = t[k + 2] * s * q + fb * fz + m;
        out[i] = 0xff000000 | (five(B) << 16) | (five(G) << 8) | five(R);
      }
    }
  }
  // a plain gradient behind everything
  sky(top, low, y0, y1) { const [vx0, vy0, vx1, vy1] = this.view; for (let y = vy0; y < vy1; y++) { const k = Math.min(1, Math.max(0, (y - y0) / (y1 - y0))); for (let x = vx0, i = vx0 + y * this.w; x < vx1; x++, i++) { const m = BAYER[(x & 3) + (y & 3) * 4]; this.out[i] = 0xff000000 | (five(top[2] + (low[2] - top[2]) * k + m) << 16) | (five(top[1] + (low[1] - top[1]) * k + m) << 8) | five(top[0] + (low[0] - top[0]) * k + m); } } }
  rect(x, y, w, h, [r, g, b]) { x = Math.round(x); y = Math.round(y); const c = 0xff000000 | (b << 16) | (g << 8) | r; for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.out[i + j * this.w] = c; }
  // letters with a gradient and an edge, as every game had them in those years
  text(str, x, y, font, top, low, k = 1) {
    let u = Math.round(x); for (const pass of [0, 1]) { let p = u; for (const ch of str) { const g = font.glyph(ch); if (g) for (let j = 0; j < 7; j++) for (let i = 0; i < g.w; i++) if ((g.rows[j] >> (g.w - 1 - i)) & 1) { if (!pass) this.rect(p + i * k - 1, y + j * k - 1, k + 2, k + 2, [8, 8, 16]); else for (let q = 0; q < k; q++) { const f = (j * k + q) / (7 * k); this.rect(p + i * k, y + j * k + q, k, 1, [0, 1, 2].map((n) => top[n] + (low[n] - top[n]) * f | 0)); } } p += font.step(ch) * k; } if (pass) return p; }
  }
}
const five = (v) => { const q = v <= 0 ? 0 : v >= 255 ? 255 : v & 0xf8; return q | (q >> 5); };

// a small texture from a function of its texels
export const tex = (w, h, f) => { const d = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y); d[(x + y * w) * 3] = Math.max(0, Math.min(255, c[0])); d[(x + y * w) * 3 + 1] = Math.max(0, Math.min(255, c[1])); d[(x + y * w) * 3 + 2] = Math.max(0, Math.min(255, c[2])); } return { w, h, d }; };
