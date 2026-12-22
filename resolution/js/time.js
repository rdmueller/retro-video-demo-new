// The clock of the film. Everything hangs on bars and beats, so picture and score share one grid.
export const BPM = 108, BEAT = 60 / BPM, BAR = BEAT * 4;
export const bar = (n, beat = 0) => n * BAR + beat * BEAT;
export const BARS = 84, DURATION = bar(BARS);

// space: one "pixel" of the early games is a cube of 12.5 cm. The studio stands on the later plateau.
export const PX = 0.125, ORIGIN = [-1200, 230, 0];
export const toWorld = (p) => [ORIGIN[0] + p[0] * PX, ORIGIN[1] + p[1] * PX, ORIGIN[2] + p[2] * PX];
export const toPx = (w) => [(w[0] - ORIGIN[0]) / PX, (w[1] - ORIGIN[1]) / PX, (w[2] - ORIGIN[2]) / PX];

export const T = {
  paddles: bar(0, 2), rally: bar(1), tilt: bar(3), smash: bar(12), swarm: bar(14, 2), fire: bar(15, 2), chain: bar(19), maze: bar(20, 1), dive: bar(22, 2), rise: bar(26),
  lift: bar(28), level: bar(30), split: bar(38), swing: bar(44), poly: bar(46, 2), jump: bar(52), light: bar(54), open: bar(58), climb: bar(74), space: bar(77), dot: bar(81), end: DURATION,
};

export const CHAPTERS = [
  { t: 0, year: '1972', name: 'One dot', line: 'One lit square. Everything starts here.' },
  { t: T.smash, year: '1978', name: 'The swarm', line: 'Double it. Twelve times.' },
  { t: T.maze, year: '1980', name: 'The maze', line: 'Add colour, and somewhere to hide.' },
  { t: T.lift, year: '1985', name: 'The world', line: 'Add a sky, and somewhere to go.' },
  { t: T.split, year: '1991', name: 'Sixteen bits', line: 'Split every cube in eight.' },
  { t: T.swing, year: '1996', name: 'The third dimension', line: 'Add depth, and start again from few.' },
  { t: T.jump, year: '2004', name: 'Light and water', line: 'Then double. And double.' },
  { t: T.open, year: 'Today', name: 'The open world', line: 'Until nobody sees the squares.' },
  { t: T.climb, year: '', name: '', line: '' },
];
