// 1972 — two paddles, one ball. Starts with a lonely dot, powers on a CRT,
// plays a deterministic rally and finally rotates the court so the left
// paddle becomes the cannon of the next era.
import { Scene2D } from './scene2d.js';
import { mulberry32, clamp, easeInOutCubic, drawPixelText, lerp, smooth } from '../util.js';

const W = 320, H = 240;
const PH = 24, PW = 4, BALL = 4;
const LX = 20, RX = W - 20 - PW;
const SERVE = 5.6, RALLY_END = 19.6;
const DT = 1 / 240;

let SIM = null;
// Deterministic simulation shared by the renderer and the soundtrack.
export function simulatePong() {
  if (SIM) return SIM;
  const rnd = mulberry32(1972);
  const frames = [];
  const events = [];
  let bx = W / 2 - BALL / 2, by = H / 2 - BALL / 2;
  let speed = 170, vx = speed, vy = 60;
  let ly = H / 2, ry = H / 2;
  let sl = 0, sr = 0;
  let pause = 0;
  let errL = 0, errR = 0;
  let missPlan = [{ t: 9.6, side: 'R' }, { t: 14.4, side: 'L' }, { t: 18.6, side: 'R' }];
  let missing = null;
  let alive = true;
  for (let t = SERVE; t <= 22.01; t += DT) {
    const lt = t;
    if (t > RALLY_END) alive = false;
    if (pause > 0) {
      pause -= DT;
      if (pause <= 0 && alive) { // serve
        bx = W / 2 - BALL / 2; by = 40 + rnd() * (H - 80);
        speed = 170; vy = (rnd() * 2 - 1) * 90;
      }
    } else if (alive || bx > 0 && bx < W) {
      bx += vx * DT; by += vy * DT;
      if (by < 2) { by = 2; vy = Math.abs(vy); events.push({ t, type: 'wall' }); }
      if (by > H - 2 - BALL) { by = H - 2 - BALL; vy = -Math.abs(vy); events.push({ t, type: 'wall' }); }
      // paddle collisions
      if (vx < 0 && bx <= LX + PW && bx >= LX - 2 && missing !== 'L') {
        if (by + BALL > ly - PH / 2 && by < ly + PH / 2) {
          const off = clamp((by + BALL / 2 - ly) / (PH / 2), -1, 1);
          speed = Math.min(speed * 1.07, 300);
          vx = speed; vy = off * speed * 0.8; bx = LX + PW;
          events.push({ t, type: 'paddle' });
          errR = (rnd() * 2 - 1) * 6;
        }
      }
      if (vx > 0 && bx + BALL >= RX && bx + BALL <= RX + PW + 2 && missing !== 'R') {
        if (by + BALL > ry - PH / 2 && by < ry + PH / 2) {
          const off = clamp((by + BALL / 2 - ry) / (PH / 2), -1, 1);
          speed = Math.min(speed * 1.07, 300);
          vx = -speed; vy = off * speed * 0.8; bx = RX - BALL;
          events.push({ t, type: 'paddle' });
          errL = (rnd() * 2 - 1) * 6;
        }
      }
      // scoring
      if (bx < -BALL - 4 || bx > W + 4) {
        if (bx > W) sl++; else sr++;
        events.push({ t, type: 'score' });
        missing = null;
        vx = bx > W ? -170 : 170;
        bx = -999; by = -999;
        pause = 1.1;
      }
    }
    // decide planned misses: when the ball heads toward the planned side
    for (const m of missPlan) {
      if (!m.used && t >= m.t && ((m.side === 'R' && vx > 0 && bx > W * 0.55) || (m.side === 'L' && vx < 0 && bx < W * 0.45))) {
        m.used = true; missing = m.side;
      }
    }
    // paddle AI with limited speed; the missing side aims wrong
    const predict = (targetX) => {
      if (bx < -100) return H / 2;
      // simple linear prediction with wall reflections
      const tt = Math.abs((targetX - bx) / (vx || 1));
      let py = by + vy * tt;
      const span = H - 4 - BALL;
      py = ((py - 2) % (2 * span) + 2 * span) % (2 * span);
      if (py > span) py = 2 * span - py;
      return py + 2 + BALL / 2;
    };
    const centerPhase = t > RALLY_END;
    let tl = vx < 0 ? predict(LX) + errL : lerp(ly, H / 2, 0.01);
    let tr = vx > 0 ? predict(RX) + errR : lerp(ry, H / 2, 0.01);
    if (missing === 'L') tl = predict(LX) + (predict(LX) > H / 2 ? -38 : 38);
    if (missing === 'R') tr = predict(RX) + (predict(RX) > H / 2 ? -38 : 38);
    if (centerPhase) { tl = H / 2; tr = H / 2; }
    const maxV = centerPhase ? 70 : 150;
    ly += clamp(tl - ly, -maxV * DT, maxV * DT);
    ry += clamp(tr - ry, -maxV * DT, maxV * DT);
    ly = clamp(ly, PH / 2 + 2, H - PH / 2 - 2); ry = clamp(ry, PH / 2 + 2, H - PH / 2 - 2);
    frames.push([bx, by, ly, ry, sl, sr]);
  }
  SIM = { frames, events, t0: SERVE, dt: DT };
  return SIM;
}

export class PongScene extends Scene2D {
  constructor() {
    super(W, H);
    this.sim = simulatePong();
  }

  frameAt(t) {
    const { frames, t0, dt } = this.sim;
    const i = clamp(Math.floor((t - t0) / dt), 0, frames.length - 1);
    return frames[i];
  }

  draw(g, t) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);

    // Act 1: a lonely dot
    if (t < 4.6) {
      const a = clamp((t - 0.5) / 0.4);
      const pulse = 0.75 + 0.25 * Math.sin(t * 5.0);
      g.fillStyle = `rgba(255,255,255,${a * pulse})`;
      g.fillRect(W / 2 - BALL / 2, H / 2 - BALL / 2, BALL, BALL);
      return;
    }

    // Act 2: CRT power-on reveals the court
    const on = clamp((t - 4.6) / 0.9);
    const band = easeInOutCubic(on);
    const rot = easeInOutCubic(clamp((t - 19.9) / 1.9));
    const fadeOthers = 1 - smooth(clamp((t - 19.9) / 1.2));

    g.save();
    if (on < 1) {
      const bh = Math.max(1, H * band);
      g.beginPath(); g.rect(0, H / 2 - bh / 2, W, bh); g.clip();
    }
    if (rot > 0) {
      g.translate(W / 2, H / 2);
      g.rotate(-Math.PI / 2 * rot);
      const s = lerp(1, 0.75, rot);
      g.scale(s, s);
      g.translate(-W / 2, -H / 2);
    }

    const [bx, by, ly, ry, sl, sr] = t < SERVE ? [W / 2 - 2, H / 2 - 2, H / 2, H / 2, 0, 0] : this.frameAt(t);
    g.fillStyle = `rgba(255,255,255,${fadeOthers})`;
    // centre net
    for (let y = 4; y < H; y += 12) g.fillRect(W / 2 - 1, y, 2, 6);
    // scores
    drawPixelText(g, String(sl), W / 2 - 34, 14, 4, `rgba(255,255,255,${fadeOthers})`, 'center');
    drawPixelText(g, String(sr), W / 2 + 36, 14, 4, `rgba(255,255,255,${fadeOthers})`, 'center');
    // right paddle
    g.fillRect(RX, ry - PH / 2, PW, PH);
    // ball
    if (bx > -50) {
      g.fillStyle = `rgba(255,255,255,${fadeOthers})`;
      g.fillRect(Math.round(bx), Math.round(by), BALL, BALL);
    }
    // left paddle: becomes the cannon
    g.fillStyle = '#fff';
    g.fillRect(LX, ly - PH / 2, PW, PH);
    g.restore();

    // power-on flash line
    if (on > 0 && on < 1) {
      const a = 1 - on;
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(0, H / 2 - 1, W, 2);
    }
  }
}
