// 1980 — lines of light. A first-person wireframe world drawn like a vector
// monitor: glowing green strokes, a radar sweep and exploding line fragments.
import { Scene2D } from './scene2d.js';
import { mulberry32, clamp, smooth, lerp, easeInCubic } from '../util.js';

const W = 640, H = 480;
export const VEC_START = 38, VEC_END = 52;
const FOV = 360; // focal length in px
const CAM_H = 3;

// --- tiny stroke font (4x6 grid) ---
const SF = {
  '0': [[0, 0, 4, 0, 4, 6, 0, 6, 0, 0], [4, 0, 0, 6]], '1': [[2, 0, 2, 6], [1, 1, 2, 0]], '2': [[0, 0, 4, 0, 4, 3, 0, 3, 0, 6, 4, 6]],
  '3': [[0, 0, 4, 0, 4, 6, 0, 6], [1, 3, 4, 3]], '4': [[0, 0, 0, 3, 4, 3], [4, 0, 4, 6]], '5': [[4, 0, 0, 0, 0, 3, 4, 3, 4, 6, 0, 6]],
  '6': [[4, 0, 0, 0, 0, 6, 4, 6, 4, 3, 0, 3]], '7': [[0, 0, 4, 0, 2, 6]], '8': [[0, 0, 4, 0, 4, 6, 0, 6, 0, 0], [0, 3, 4, 3]],
  '9': [[4, 3, 0, 3, 0, 0, 4, 0, 4, 6]], 'S': [[4, 0, 0, 0, 0, 3, 4, 3, 4, 6, 0, 6]], 'C': [[4, 0, 0, 0, 0, 6, 4, 6]],
  'O': [[0, 0, 4, 0, 4, 6, 0, 6, 0, 0]], 'R': [[0, 6, 0, 0, 4, 0, 4, 3, 0, 3, 4, 6]], 'E': [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3, 3, 3]],
  'N': [[0, 6, 0, 0, 4, 6, 4, 0]], 'M': [[0, 6, 0, 0, 2, 3, 4, 0, 4, 6]], 'Y': [[0, 0, 2, 3, 4, 0], [2, 3, 2, 6]], 'I': [[2, 0, 2, 6], [0, 0, 4, 0], [0, 6, 4, 6]],
  'A': [[0, 6, 0, 2, 2, 0, 4, 2, 4, 6], [0, 3, 4, 3]], 'G': [[4, 1, 4, 0, 0, 0, 0, 6, 4, 6, 4, 3, 2, 3]], 'H': [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]],
  'T': [[0, 0, 4, 0], [2, 0, 2, 6]], 'L': [[0, 0, 0, 6, 4, 6]], 'D': [[0, 0, 3, 0, 4, 2, 4, 4, 3, 6, 0, 6, 0, 0]], 'K': [[0, 0, 0, 6], [4, 0, 0, 3, 4, 6]],
  'V': [[0, 0, 2, 6, 4, 0]], 'W': [[0, 0, 1, 6, 2, 3, 3, 6, 4, 0]],
};
function strokeText(g, s, x, y, size) {
  const k = size / 6;
  for (const ch of s) {
    const segs = SF[ch];
    if (segs) for (const p of segs) {
      g.beginPath();
      g.moveTo(x + p[0] * k, y + p[1] * k);
      for (let i = 2; i < p.length; i += 2) g.lineTo(x + p[i] * k, y + p[i + 1] * k);
      g.stroke();
    }
    x += 6 * k;
  }
}

// --- wireframe models (vertex list, edge list) ---
const MODELS = {
  pyramid: { v: [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [0, 2.2, 0]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]] },
  cube: { v: [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 2, -1], [1, 2, -1], [1, 2, 1], [-1, 2, 1]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] },
  tank: {
    v: [[-1.4, 0, -2], [1.4, 0, -2], [1.4, 0, 2], [-1.4, 0, 2], [-1.1, 0.8, -1.6], [1.1, 0.8, -1.6], [1.1, 0.8, 1.6], [-1.1, 0.8, 1.6],
      [-0.6, 0.8, -0.6], [0.6, 0.8, -0.6], [0.6, 0.8, 0.8], [-0.6, 0.8, 0.8], [-0.4, 1.4, -0.4], [0.4, 1.4, -0.4], [0.4, 1.4, 0.6], [-0.4, 1.4, 0.6],
      [-0.1, 1.15, 0.6], [0.1, 1.15, 0.6], [0, 1.15, 3.2]],
    e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7], [8, 9], [9, 10], [10, 11], [11, 8], [12, 13], [13, 14], [14, 15], [15, 12], [8, 12], [9, 13], [10, 14], [11, 15], [16, 18], [17, 18], [16, 17]],
  },
  saucer: { v: [], e: [] },
};
// build saucer procedurally
(() => {
  const m = MODELS.saucer, n = 10;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; m.v.push([Math.cos(a) * 2, 0, Math.sin(a) * 2]); }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; m.v.push([Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8]); }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; m.v.push([Math.cos(a) * 1.0, -0.3, Math.sin(a) * 1.0]); }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    m.e.push([i, j], [n + i, n + j], [i, n + i], [2 * n + i, 2 * n + j], [i, 2 * n + i]);
  }
})();

// pixel-alien outlines from the previous era, as vector shapes
const ALIEN_OUT = [
  [[-6, -4], [-2, -4], [-2, -6], [2, -6], [2, -4], [6, -4], [6, 2], [3, 2], [5, 4], [2, 4], [0, 2], [-2, 4], [-5, 4], [-3, 2], [-6, 2], [-6, -4]],
  [[-6, -2], [-3, -2], [-1, -5], [1, -5], [3, -2], [6, -2], [6, 1], [3, 1], [3, 3], [-3, 3], [-3, 1], [-6, 1], [-6, -2]],
];

let SCRIPT = null;
export function vectorScript() {
  if (SCRIPT) return SCRIPT;
  const rnd = mulberry32(1980);
  const enemies = [
    { type: 'tank', spawn: 1.4, kill: 3.6, x: -10, z: -70, vx: 3, vz: 6 },
    { type: 'saucer', spawn: 2.8, kill: 5.4, x: 18, z: -80, vx: -6, vz: 8, fly: 4 },
    { type: 'tank', spawn: 4.6, kill: 7.4, x: 8, z: -75, vx: -2, vz: 7 },
    { type: 'saucer', spawn: 6.4, kill: 8.8, x: -16, z: -65, vx: 7, vz: 10, fly: 5 },
    { type: 'tank', spawn: 7.8, kill: 10.4, x: 2, z: -80, vx: 0, vz: 9 },
    { type: 'saucer', spawn: 9.6, kill: 11.8, x: 14, z: -60, vx: -5, vz: 6, fly: 3.5 },
  ];
  const events = [];
  for (const e of enemies) {
    e.fire = e.kill - 0.25;
    events.push({ t: VEC_START + e.fire, type: 'laser' });
    events.push({ t: VEC_START + e.kill, type: 'boom' });
    // fragments
    const m = MODELS[e.type];
    e.frags = m.e.map(() => ({ vx: (rnd() - 0.5) * 16, vy: rnd() * 14 + 3, vz: (rnd() - 0.5) * 16, rx: (rnd() - 0.5) * 10, ry: (rnd() - 0.5) * 10 }));
  }
  SCRIPT = { enemies, events };
  return SCRIPT;
}

export class VectorScene extends Scene2D {
  constructor() {
    super(W, H, { smooth: true });
    this.script = vectorScript();
    const rnd = mulberry32(80);
    // horizon mountain ridge (angular), 360 degrees
    this.ridge = [];
    for (let i = 0; i <= 72; i++) this.ridge.push(i % 6 === 0 ? 0.02 + rnd() * 0.03 : 0.03 + rnd() * 0.09 * (1 + Math.sin(i * 0.5)));
    this.volcanoAt = 0.55;
  }

  camAt(lt) {
    const yaw = Math.sin(lt * 0.35) * 0.28 + lt * 0.02;
    const z = -lt * 14;
    return { x: Math.sin(lt * 0.3) * 4, z, yaw };
  }

  project(cam, x, y, z) {
    const dx = x - cam.x, dz = z - cam.z, dy = y - CAM_H;
    const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
    const rx = dx * c - dz * s;
    const rz = dx * s + dz * c; // forward is -z
    if (rz > -0.5) return null;
    const k = FOV / -rz;
    return [W / 2 + rx * k, H * 0.55 - dy * k, -rz];
  }

  line3(g, cam, a, b) {
    // near-plane clipping in camera space
    const toCam = (p) => {
      const dx = p[0] - cam.x, dz = p[2] - cam.z;
      const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
      return [dx * c - dz * s, p[1] - CAM_H, dx * s + dz * c];
    };
    let A = toCam(a), B = toCam(b);
    const near = -0.6;
    if (A[2] > near && B[2] > near) return;
    if (A[2] > near) { const t = (near - B[2]) / (A[2] - B[2]); A = [B[0] + (A[0] - B[0]) * t, B[1] + (A[1] - B[1]) * t, near]; }
    if (B[2] > near) { const t = (near - A[2]) / (B[2] - A[2]); B = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, near]; }
    const ka = FOV / -A[2], kb = FOV / -B[2];
    g.moveTo(W / 2 + A[0] * ka, H * 0.55 - A[1] * ka);
    g.lineTo(W / 2 + B[0] * kb, H * 0.55 - B[1] * kb);
  }

  draw(g, t) {
    const lt = t - VEC_START;
    const cam = this.camAt(lt);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round'; g.lineJoin = 'round';
    const green = (a) => `rgba(90,255,140,${a})`;
    const intro = smooth(lt / 1.2);

    // horizon ridge (fixed at infinity, pans with yaw)
    g.strokeStyle = green(0.9 * intro); g.lineWidth = 1.6;
    g.beginPath();
    const hy = H * 0.55;
    let pen = false;
    for (let i = 0; i <= 72; i++) {
      const ang = (i / 72) * Math.PI * 2;
      const rel = ((ang - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(rel) > 1.2) { pen = false; continue; }
      const sx = W / 2 + Math.tan(rel) * FOV;
      const y = hy - this.ridge[i % 72] * H;
      if (!pen) { g.moveTo(sx, y); pen = true; } else g.lineTo(sx, y);
    }
    g.stroke();
    // crescent moon
    {
      const rel = ((1.0 - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const mx = W / 2 + Math.tan(rel) * FOV, my = H * 0.16;
      g.strokeStyle = green(0.8 * intro);
      g.beginPath(); g.arc(mx, my, 22, Math.PI * 0.3, Math.PI * 1.7); g.arc(mx - 9, my, 18, Math.PI * 1.62, Math.PI * 0.38, true); g.stroke();
    }

    // ground grid (perspective, scrolling)
    g.strokeStyle = green(0.35 * intro); g.lineWidth = 1;
    g.beginPath();
    const z0 = Math.floor(cam.z / 10) * 10;
    for (let k = 0; k < 14; k++) {
      const z = z0 - k * 10;
      this.line3(g, cam, [cam.x - 120, 0, z], [cam.x + 120, 0, z]);
    }
    const x0 = Math.floor(cam.x / 10) * 10;
    for (let k = -8; k <= 8; k++) {
      const x = x0 + k * 10;
      this.line3(g, cam, [x, 0, cam.z + 2], [x, 0, cam.z - 140]);
    }
    g.stroke();

    // opening: alien outlines from 1978 fly past the camera
    if (lt < 2.2) {
      g.strokeStyle = green(1 - smooth((lt - 1.6) / 0.6)); g.lineWidth = 1.8;
      for (let i = 0; i < 18; i++) {
        const col = i % 6, row = Math.floor(i / 6);
        const zz = 1 + lt * 3.2 - row * 0.15;
        const k = 1 / Math.max(0.05, 2.4 - zz);
        const cx = W / 2 + (col - 2.5) * 70 * k * 0.6, cy = H * 0.4 + (row - 1) * 50 * k * 0.6;
        const shape = ALIEN_OUT[row % 2];
        const sc = 2.2 * k;
        g.beginPath();
        shape.forEach(([x, y], j) => { const px = cx + x * sc, py = cy + y * sc; if (j === 0) g.moveTo(px, py); else g.lineTo(px, py); });
        g.stroke();
      }
    }

    // enemies
    for (const e of this.script.enemies) {
      if (lt < e.spawn) continue;
      const age = lt - e.spawn;
      const ex = e.x + e.vx * age, ez = cam.z + e.z + e.vz * age * 0.3 + age * 14 * 0.0;
      const ey = e.fly ? e.fly + Math.sin(age * 3) * 0.6 : 0;
      const m = MODELS[e.type];
      const rot = e.type === 'saucer' ? age * 2 : Math.atan2(cam.x - ex, cam.z - ez);
      const c = Math.cos(rot), s = Math.sin(rot);
      const sc = e.type === 'saucer' ? 1.3 : 1.4;
      const tf = (v) => [ex + (v[0] * c - v[2] * s) * sc, ey + v[1] * sc, ez + (v[0] * s + v[2] * c) * sc];
      // Freeze world position at kill time for explosion
      if (lt < e.kill) {
        e._pos = [ex, ey, ez];
        const appear = smooth(age / 0.4);
        g.strokeStyle = e.type === 'saucer' ? `rgba(255,120,120,${appear})` : green(appear);
        g.lineWidth = 1.8;
        g.beginPath();
        for (const [a, b] of m.e) this.line3(g, cam, tf(m.v[a]), tf(m.v[b]));
        g.stroke();
      } else if (lt < e.kill + 1.6) {
        const k = lt - e.kill;
        const fade = 1 - k / 1.6;
        g.strokeStyle = `rgba(200,255,200,${fade})`; g.lineWidth = 1.6;
        g.beginPath();
        m.e.forEach(([a, b], j) => {
          const fr = e.frags[j];
          const off = [fr.vx * k, fr.vy * k - 9 * k * k, fr.vz * k];
          const va = tf(m.v[a]), vb = tf(m.v[b]);
          const mid = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2];
          const ang = fr.rx * k;
          const rotp = (p) => { const dx = p[0] - mid[0], dy = p[1] - mid[1]; return [mid[0] + dx * Math.cos(ang) - dy * Math.sin(ang) + off[0], Math.max(0, mid[1] + dx * Math.sin(ang) + dy * Math.cos(ang) + off[1]), p[2] + off[2]]; };
          this.line3(g, cam, rotp(va), rotp(vb));
        });
        g.stroke();
        // flash ring
        if (k < 0.3) {
          const p = this.project(cam, ...(e._pos || [ex, ey, ez]));
          if (p) { g.strokeStyle = `rgba(255,255,255,${1 - k / 0.3})`; g.beginPath(); g.arc(p[0], p[1], 10 + k * 260, 0, Math.PI * 2); g.stroke(); }
        }
      }
      // lasers
      if (lt >= e.fire && lt < e.kill && e._pos) {
        const p = this.project(cam, ...e._pos);
        if (p) {
          const k = (lt - e.fire) / (e.kill - e.fire);
          g.strokeStyle = 'rgba(180,255,255,0.95)'; g.lineWidth = 2.2;
          for (const sx of [W * 0.2, W * 0.8]) {
            const ax = lerp(sx, p[0], k), ay = lerp(H, p[1], k);
            const bx = lerp(sx, p[0], Math.min(1, k + 0.35)), by = lerp(H, p[1], Math.min(1, k + 0.35));
            g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
          }
        }
      }
    }

    // HUD: crosshair, radar, score
    const hud = smooth((lt - 0.4) / 0.8);
    g.strokeStyle = green(0.9 * hud); g.lineWidth = 1.5;
    const cx = W / 2, cy = H * 0.5;
    g.beginPath();
    g.moveTo(cx - 30, cy); g.lineTo(cx - 10, cy); g.moveTo(cx + 10, cy); g.lineTo(cx + 30, cy);
    g.moveTo(cx, cy - 30); g.lineTo(cx, cy - 12); g.moveTo(cx, cy + 12); g.lineTo(cx, cy + 30);
    g.moveTo(cx - 30, cy - 30); g.lineTo(cx - 30, cy - 20); g.moveTo(cx - 30, cy - 30); g.lineTo(cx - 20, cy - 30);
    g.moveTo(cx + 30, cy - 30); g.lineTo(cx + 30, cy - 20); g.moveTo(cx + 30, cy - 30); g.lineTo(cx + 20, cy - 30);
    g.moveTo(cx - 30, cy + 30); g.lineTo(cx - 30, cy + 20); g.moveTo(cx - 30, cy + 30); g.lineTo(cx - 20, cy + 30);
    g.moveTo(cx + 30, cy + 30); g.lineTo(cx + 30, cy + 20); g.moveTo(cx + 30, cy + 30); g.lineTo(cx + 20, cy + 30);
    g.stroke();
    // radar
    const rx = W / 2, ry = 52, rr = 36;
    g.strokeStyle = `rgba(255,90,90,${0.9 * hud})`;
    g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(rx - rr, ry); g.lineTo(rx + rr, ry); g.moveTo(rx, ry - rr); g.lineTo(rx, ry + rr); g.stroke();
    const sweep = lt * 3.2;
    g.strokeStyle = `rgba(255,140,140,${hud})`;
    g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(sweep) * rr, ry + Math.sin(sweep) * rr); g.stroke();
    for (const e of this.script.enemies) {
      if (lt < e.spawn || lt > e.kill) continue;
      const age = lt - e.spawn;
      const dx = e.x + e.vx * age - cam.x, dz = e.z + e.vz * age * 0.3;
      const bx = rx + clamp(dx / 90, -1, 1) * rr * 0.9, by = ry + clamp(dz / 90, -1, 1) * rr * 0.9;
      g.fillStyle = `rgba(255,200,200,${hud})`; g.fillRect(bx - 1.5, by - 1.5, 3, 3);
    }
    let kills = 0; for (const e of this.script.enemies) if (lt >= e.kill) kills++;
    g.strokeStyle = green(0.95 * hud); g.lineWidth = 1.6;
    strokeText(g, 'SCORE', 30, 24, 16);
    strokeText(g, String(kills * 1000 + 3000).padStart(6, '0'), 30, 48, 16);
    strokeText(g, 'HI 041000', W - 30 - 9 * 16, 24, 16);
    const any = this.script.enemies.some((e) => lt >= e.spawn && lt < e.kill);
    if (any && Math.floor(lt * 3) % 2 === 0) { g.strokeStyle = `rgba(255,90,90,${hud})`; strokeText(g, 'ENEMY IN RANGE', W / 2 - 7 * 14, H * 0.5 + 52, 14); }
    g.globalCompositeOperation = 'source-over';
  }
}
