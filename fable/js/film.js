// The film's clockwork: tempo, era boundaries, captions and display looks.
// Everything is aligned to a 120 BPM grid: one bar lasts two seconds.

export const BEAT = 0.5;
export const BAR = 2;
export const DURATION = 200;

// Era start times in seconds (all on bar lines)
export const T = {
  boot: 0, pong: 2, breaker: 18, shooter: 26, maze: 42,
  nes: 58, snes: 74, dungeon: 90,
  w96: 106, w01: 120, w07: 132, w20: 146, coda: 186, end: DURATION,
};

export const ERAS = [
  { id: 'pong', t: T.pong, year: '1972', title: 'A DOT AND TWO PADDLES' },
  { id: 'breaker', t: T.breaker, year: '1976', title: 'BREAKING OUT' },
  { id: 'shooter', t: T.shooter, year: '1978', title: 'THEY SHOOT BACK' },
  { id: 'maze', t: T.maze, year: '1980', title: 'THE CHASE' },
  { id: 'nes', t: T.nes, year: '1985', title: 'WORLDS THAT SCROLL' },
  { id: 'snes', t: T.snes, year: '1991', title: 'SIXTEEN BITS' },
  { id: 'dungeon', t: T.dungeon, year: '1993', title: "THROUGH THE HERO'S EYES" },
  { id: 'w96', t: T.w96, year: '1996', title: 'The Third Dimension' },
  { id: 'w01', t: T.w01, year: '2001', title: 'Bigger Worlds' },
  { id: 'w07', t: T.w07, year: '2007', title: 'High Definition' },
  { id: 'w20', t: T.w20, year: '2020s', title: 'Go Anywhere' },
];
export const CHAPTERS = ERAS.map((e) => ({ t: e.t, label: `${e.year} · ${e.title}` }));

export function eraAt(t) {
  let cur = ERAS[0];
  for (const e of ERAS) if (t >= e.t) cur = e;
  return cur;
}

// Caption visibility (0..1) for an era: appears shortly after the era starts.
export function captionAlpha(era, t, delay = 1.0, hold = 4.2) {
  const a = t - era.t - delay;
  if (a < 0 || a > hold) return 0;
  return Math.min(1, a / 0.25, (hold - a) / 0.4);
}

// ---- display looks ----------------------------------------------------
// A "look" describes the screen of an era. The post pipeline interpolates
// between looks, so displays evolve as smoothly as the games do.
export const LOOK0 = {
  aspect: 4 / 3, srcW: 256, srcH: 240, pixel: 1,
  curve: 0, scan: 0, mask: 0, chroma: 0, wobble: 0, ghost: 0, mono: 0, flicker: 0,
  bloom: 0, bloomT: 0.6, glow: 0,
  tonemap: 0, exposure: 1, sat: 1, contrast: 1, tintR: 1, tintG: 1, tintB: 1, lift: 0,
  dither: 0, vignette: 0.25, grain: 0.02, letterbox: 0, ambi: 0, fxaa: 0,
};
const L = (o) => ({ ...LOOK0, ...o });

export const LOOKS = {
  // a black-and-white living-room TV on an RF cable
  tv72: L({ curve: 0.2, scan: 0.5, mask: 0.0, mono: 1, wobble: 1, ghost: 0.16, flicker: 0.5, bloom: 0.85, bloomT: 0.3, glow: 0.06, vignette: 0.6, grain: 0.09, ambi: 0.5 }),
  // the same tube with coloured cellophane in front of it
  tv76: L({ curve: 0.2, scan: 0.5, mask: 0.05, wobble: 0.6, ghost: 0.12, flicker: 0.4, bloom: 0.7, bloomT: 0.35, glow: 0.05, vignette: 0.6, grain: 0.07, ambi: 0.6 }),
  arcade78: L({ curve: 0.17, scan: 0.6, mask: 0.25, chroma: 0.6, wobble: 0.15, bloom: 0.75, bloomT: 0.35, glow: 0.04, vignette: 0.55, grain: 0.05, ambi: 0.7 }),
  arcade80: L({ curve: 0.15, scan: 0.6, mask: 0.4, chroma: 0.5, bloom: 0.75, bloomT: 0.35, glow: 0.03, vignette: 0.5, grain: 0.04, ambi: 0.8 }),
  nes85: L({ curve: 0.11, scan: 0.5, mask: 0.3, chroma: 0.8, ghost: 0.08, bloom: 0.5, bloomT: 0.55, vignette: 0.45, grain: 0.035, ambi: 0.7 }),
  snes91: L({ curve: 0.07, scan: 0.38, mask: 0.22, chroma: 0.35, bloom: 0.45, bloomT: 0.6, vignette: 0.4, grain: 0.03, ambi: 0.7, sat: 1.08 }),
  vga93: L({ srcW: 320, srcH: 200, curve: 0.035, scan: 0.22, mask: 0.12, chroma: 0.15, bloom: 0.35, bloomT: 0.6, vignette: 0.35, grain: 0.025, ambi: 0.6 }),
  w96: L({ srcW: 320, srcH: 240, curve: 0.03, scan: 0.2, mask: 0.08, chroma: 0.2, bloom: 0.2, bloomT: 0.8, dither: 5, vignette: 0.32, grain: 0.03, ambi: 0.6 }),
  w01: L({ srcW: 640, srcH: 480, pixel: 0, curve: 0.01, scan: 0.08, bloom: 0.3, bloomT: 0.8, vignette: 0.3, grain: 0.02, ambi: 0.6, sat: 1.05 }),
  w07: L({ aspect: 16 / 9, srcW: 1280, srcH: 720, pixel: 0, tonemap: 1, exposure: 1.0, bloom: 1.0, bloomT: 0.75, sat: 0.72, contrast: 1.1, tintR: 1.06, tintG: 1.0, tintB: 0.9, vignette: 0.5, grain: 0.035, letterbox: 0.0 }),
  w20: L({ aspect: 16 / 9, srcW: 1920, srcH: 1080, pixel: 0, tonemap: 1, exposure: 1.0, bloom: 0.5, bloomT: 1.0, sat: 1.06, contrast: 1.04, vignette: 0.28, grain: 0.012, fxaa: 1 }),
};

export function mixLook(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const o = {};
  for (const key in LOOK0) o[key] = a[key] + (b[key] - a[key]) * k;
  // discrete properties switch at the midpoint
  o.pixel = k < 0.5 ? a.pixel : b.pixel;
  o.srcW = k < 0.5 ? a.srcW : b.srcW; o.srcH = k < 0.5 ? a.srcH : b.srcH;
  o.dither = k < 0.5 ? a.dither : b.dither;
  return o;
}
