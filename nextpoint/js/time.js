// The clock of the film: 96 beats a minute, one stroke of the ball on every second beat.
export const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4;
export const bar = (n, beat = 0) => n * BAR + beat * BEAT;
export const BARS = 84, DURATION = bar(BARS);

// where each part begins, in bars
export const B = { tennis: 0, off1: 10.625, invaders: 13, maze: 20, scroller: 26, off2: 35, map: 37, split: 44, online: 52, off3: 60, today: 62, rally: 70, crane: 75, home: 80, end: BARS };

export const CHAPTERS = [
  { t: 0, year: '1972', name: 'Television game', spec: 'Black and white' },
  { t: bar(B.invaders), year: '1978', name: 'Arcade cabinet', spec: '224 × 256, one bit' },
  { t: bar(B.maze), year: '1980', name: 'Arcade cabinet', spec: '224 × 288, 16 colours' },
  { t: bar(B.scroller), year: '1985', name: 'Home console, 8 bit', spec: '256 × 240, 25 colours' },
  { t: bar(B.map), year: '1991', name: 'Home console, 16 bit', spec: '256 × 224, 256 colours' },
  { t: bar(B.split), year: '1996', name: 'Home console, 32 bit', spec: '320 × 240, 3D' },
  { t: bar(B.online), year: '2004', name: 'PC, online', spec: '1024 × 768' },
  { t: bar(B.today), year: 'Today', name: 'Open world', spec: 'Every pixel you have' },
];
