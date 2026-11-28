// Outro — everything collapses back into the dot it started with.
import { Scene2D } from './scene2d.js';
import { clamp, smooth, lerp } from '../util.js';

const W = 1280, H = 720;
export const OUTRO_EVENTS = [{ t: 183.6, type: 'paddle' }, { t: 186.0, type: 'paddle' }];

export class OutroScene extends Scene2D {
  constructor() { super(W, H, { smooth: true }); }

  draw(g, t) {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const lx = 140, rx = W - 140;
    let x = W / 2, y = H / 2 - 60;
    if (t > 182.4 && t <= 183.6) x = lerp(W / 2, rx - 14, (t - 182.4) / 1.2);
    else if (t > 183.6 && t <= 186.0) x = lerp(rx - 14, lx + 14, (t - 183.6) / 2.4);
    else if (t > 186.0) x = lerp(lx + 14, W / 2, smooth((t - 186.0) / 1.4));
    if (t > 182.4 && t < 187.4) y += Math.sin((t - 182.4) * 2.1) * 26;
    const appear = smooth((t - 176.6) / 1.2);
    const pulse = 0.85 + 0.15 * Math.sin(t * 4);
    // glow
    const grd = g.createRadialGradient(x, y, 0, x, y, 60);
    grd.addColorStop(0, `rgba(255,255,255,${0.35 * appear})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(x - 60, y - 60, 120, 120);
    g.fillStyle = `rgba(255,255,255,${appear * pulse})`;
    g.fillRect(x - 10, y - 10, 20, 20);
    // paddles
    const pa = smooth((t - 181.8) / 0.8) * (1 - smooth((t - 187.0) / 0.8));
    if (pa > 0) {
      g.fillStyle = `rgba(255,255,255,${pa * 0.9})`;
      const py = (tt) => H / 2 - 60 + Math.sin((tt - 182.4) * 2.1) * 26;
      g.fillRect(lx - 14, py(clamp(t, 185.2, 186.4)) - 60, 14, 120);
      g.fillRect(rx, py(clamp(t, 182.8, 184.0)) - 60, 14, 120);
    }
  }
}
