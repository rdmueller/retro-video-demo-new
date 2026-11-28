// The film's schedule: one place that defines every era, its display look,
// its caption and how it hands over to the next era.
import { FX_DEFAULT } from './compositor.js';

export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 188;

const fx = (o) => ({ ...FX_DEFAULT, ...o });

const CRT_STRONG = { curvature: 0.16, scan: 0.6, mask: 0.3, vignette: 0.55, grain: 0.05, chroma: 0.6 };
const CRT_MED = { curvature: 0.1, scan: 0.45, mask: 0.18, vignette: 0.45, grain: 0.04, chroma: 0.35 };
const CRT_SOFT = { curvature: 0.05, scan: 0.25, mask: 0.08, vignette: 0.35, grain: 0.03, chroma: 0.2 };

export const SEGMENTS = [
  {
    id: 'pong', scene: 'pong', start: 0, end: 22,
    caption: { at: 6.0, dur: 5, year: '1972', title: 'The First Bounce', style: 'pong' },
    fx: fx({ ...CRT_STRONG, srcW: 320, srcH: 240, bloom: 1.1, bloomThreshold: 0.35, persistence: 0.55 }),
  },
  {
    id: 'invaders', scene: 'invaders', start: 22, end: 38, in: { type: 'cut', dur: 0 },
    caption: { at: 23.5, dur: 4.5, year: '1978', title: 'The Arcade Invasion', style: 'arcade' },
    fx: fx({ ...CRT_STRONG, srcW: 320, srcH: 240, bloom: 0.9, bloomThreshold: 0.4, persistence: 0.35 }),
  },
  {
    id: 'vector', scene: 'vector', start: 38, end: 52, in: { type: 'flash', dur: 0.8 },
    caption: { at: 39.2, dur: 4.5, year: '1980', title: 'Lines of Light', style: 'vector' },
    fx: fx({ ...CRT_MED, scan: 0.15, mask: 0.1, srcW: 640, srcH: 480, bloom: 1.8, bloomThreshold: 0.15, bloomRadius: 1.3, persistence: 0.7 }),
  },
  {
    id: 'nes', scene: 'platformer', stage: '8bit', start: 52, end: 70, in: { type: 'mosaic', dur: 1.6 },
    caption: { at: 53.5, dur: 4.5, year: '1985', title: '8-Bit Adventures', style: 'pixel' },
    fx: fx({ ...CRT_MED, srcW: 256, srcH: 240, bloom: 0.35, bloomThreshold: 0.75 }),
  },
  {
    id: 'snes', scene: 'platformer', stage: '16bit', start: 70, end: 86, in: { type: 'wipe', dur: 1.4 },
    caption: { at: 71.2, dur: 4.5, year: '1991', title: 'The 16-Bit Golden Age', style: 'pixel16' },
    fx: fx({ ...CRT_SOFT, srcW: 320, srcH: 224, bloom: 0.35, bloomThreshold: 0.75, saturation: 1.1 }),
  },
  {
    id: 'mode7', scene: 'world', stage: 'mode7', start: 86, end: 98, in: { type: 'spin', dur: 1.6 },
    caption: { at: 87.4, dur: 4.2, year: '1992', title: 'Faking the Third Dimension', style: 'pixel16', pos: 'top' },
    fx: fx({ ...CRT_SOFT, srcW: 256, srcH: 224, bloom: 0.3, bloomThreshold: 0.8, saturation: 1.1 }),
  },
  {
    id: 'flat', scene: 'world', stage: 'flat', start: 98, end: 110, in: { type: 'fade', dur: 1.0 },
    caption: { at: 99.0, dur: 4.2, year: '1993', title: 'Polygons Arrive', style: 'poly', pos: 'top' },
    fx: fx({ ...CRT_SOFT, srcW: 288, srcH: 216, bloom: 0.2, bloomThreshold: 0.85 }),
  },
  {
    id: 'ps1', scene: 'world', stage: 'ps1', start: 110, end: 124, in: { type: 'scan', dur: 1.2 },
    caption: { at: 111.0, dur: 4.2, year: '1996', title: 'Textured Worlds', style: 'ps1' },
    fx: fx({ curvature: 0.03, scan: 0.18, mask: 0.05, vignette: 0.3, grain: 0.025, chroma: 0.15, srcW: 320, srcH: 240, dither: 5, bloom: 0.15, bloomThreshold: 0.9 }),
  },
  {
    id: 'ps2', scene: 'world', stage: 'ps2', start: 124, end: 136, in: { type: 'dissolve', dur: 1.2 },
    caption: { at: 125.0, dur: 4.2, year: '2001', title: 'The Cinematic Age', style: 'ps2' },
    fx: fx({ curvature: 0.0, scan: 0.06, vignette: 0.3, grain: 0.02, srcW: 640, srcH: 480, bloom: 0.55, bloomThreshold: 0.72, saturation: 1.08, letterbox: 0.11 }),
  },
  {
    id: 'hd', scene: 'world', stage: 'hd', start: 136, end: 148, in: { type: 'fade', dur: 1.6 },
    caption: { at: 137.2, dur: 4.2, year: '2007', title: 'High Definition', style: 'hd' },
    fx: fx({ aspect: 16 / 9, vignette: 0.55, grain: 0.03, srcW: 1280, srcH: 720, bloom: 0.9, bloomThreshold: 0.6, bloomRadius: 1.4, aces: 1, exposure: 1.0, saturation: 0.8, contrast: 1.1, tint: [1.06, 1.0, 0.88] }),
  },
  {
    id: 'open', scene: 'world', stage: 'open', start: 148, end: 176, in: { type: 'white', dur: 2.0 },
    caption: { at: 150.0, dur: 5.0, year: '2020s', title: 'Worlds Without Edges', style: 'modern' },
    fx: fx({ aspect: 16 / 9, vignette: 0.3, grain: 0.015, srcW: 1920, srcH: 1080, bloom: 0.55, bloomThreshold: 0.85, bloomRadius: 1.5, aces: 1, exposure: 1.1, saturation: 1.08, contrast: 1.06 }),
  },
  {
    id: 'outro', scene: 'outro', start: 176, end: DURATION, in: { type: 'white', dur: 2.4 },
    caption: null,
    fx: fx({ aspect: 16 / 9, ...CRT_SOFT, curvature: 0, mask: 0, scan: 0, srcW: 1920, srcH: 1080, bloom: 1.0, bloomThreshold: 0.4, persistence: 0.0 }),
  },
];

// Chapter markers for the scrubber.
export const CHAPTERS = SEGMENTS.filter((s) => s.caption).map((s) => ({ t: s.start, label: `${s.caption.year} · ${s.caption.title}` }));

// Free-standing captions that are not tied to an era title.
export const EXTRA_CAPTIONS = [
  { at: 0.9, dur: 3.4, title: 'In the beginning, there was a dot.', style: 'intro' },
  { at: 178.4, dur: 3.6, title: 'From a single dot to worlds without edges.', style: 'intro' },
  { at: 182.4, dur: 5.6, year: 'Half a century of play', title: 'PRESS START', style: 'outro' },
];
