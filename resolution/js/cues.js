// When something can be heard: collected from the acts, so that picture and sound cannot drift apart.
import { PADDLE_HITS, WALL_HITS, DOUBLE } from './acts/studio.js';
import { COIN_TIMES, JUMP_TIMES } from './acts/level.js';
import { T } from './time.js';
export const cues = (studio) => ({ paddle: PADDLE_HITS, wall: WALL_HITS, double: DOUBLE, shots: studio.shots.map((s) => s.t0), dead: studio.aliens.map((a) => a.dead).filter((t) => t < T.maze), eat: studio.eatTimes(), coin: COIN_TIMES.filter((t) => t < T.swing), jump: JUMP_TIMES.filter((t) => t < T.swing) });
