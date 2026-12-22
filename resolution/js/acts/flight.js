// The way of the hero after the plateau: off the cliff, down the valley, under the bridge,
// over the meadow and the village, to the cape with the lighthouse.
import { T, bar, toWorld } from '../time.js';
import { heroX, heroY } from './level.js';
import { track, v3, lerp, sat, smooth } from '../math.js';

export const CAPE_STAND = [893, 74.0, 268];
const PATH = [[51, -908.3, 232, 0], [52, -894.4, 232, 0], [52.45, -886, 231.5, 0], [53, -871, 217, -1], [53.7, -846, 190, -5], [54.6, -800, 168, -14], [56, -700, 140, -34], [57.4, -590, 112, -44], [58.8, -478, 84, -28], [60, -386, 58, -2],
  [61.2, -300, 34, 14], [62.2, -226, 17, 10], [63.2, -146, 6.5, -4], [64, -86, 4.2, -8], [64.6, -40, 5.0, 0], [65.4, 24, 9, 44], [66.2, 82, 13.5, 128], [66.7, 118, 13.6, 172], [67.2, 160, 12.6, 210], [68, 240, 16.2, 240], [68.9, 336, 31, 253], [70, 470, 58, 290], [71.2, 634, 88, 330], [72.2, 776, 104, 330], [73, 842, 95, 302], [73.7, 883, 79, 276], [74.1, ...CAPE_STAND], [74.6, ...CAPE_STAND]];
const path = track(PATH.map(([b, ...p]) => [bar(b), p]), 'smooth');

export function heroAt(t) { if (t < T.jump) return toWorld([t < T.level ? 0 : heroX(t), t < bar(44) ? heroY(t) : 16, 0]); if (t >= bar(74.1)) return CAPE_STAND.slice(); return path(t); }
// smoothed direction of flight: forward, to the right, bank angle
export function headingAt(t) {
  const h = 0.45, a = heroAt(t - h), b = heroAt(t + h), v = v3.sub(b, a), dir = (u) => { const p = heroAt(u - h), q = heroAt(u + h); return Math.atan2(q[2] - p[2], q[0] - p[0] || 1e-3); }, end = smooth(bar(73.2), bar(74), t);
  const yaw = lerp(dir(t), 0.10, end), l = Math.hypot(v[0], v[2]) || 1, bank = (dir(t + 0.35) - dir(t - 0.35)) * 1.1 * (1 - end);
  return { f: [Math.cos(yaw), 0, Math.sin(yaw)], r: [-Math.sin(yaw), 0, Math.cos(yaw)], yaw, pitch: Math.atan2(v[1], l) * (1 - end), bank, speed: v3.len(v) / (2 * h) };
}
