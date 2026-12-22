import { createGL } from '../../resolution/js/gfx/gl.js';
import { Renderer } from '../../resolution/js/gfx/renderer.js';
import { Tube } from './tube.js';
import { Director } from './director.js';
import { Valley } from './valley.js';
const canvas = document.getElementById('screen');
async function boot() {
  const gl = createGL(canvas), R = new Renderer(gl, canvas), P = R.P, tube = new Tube(gl, P), world = await Valley.make(gl, P, () => {}), film = new Director(tube, R, world); await P.ready(); R.init(); world.init(); await Promise.all(['400', '600'].map((w) => document.fonts.load(`${w} 18px "Plex Sans"`, 'Aa')));
  const still = (t, w, h, n = 6) => { canvas.width = w; canvas.height = h; const s0 = performance.now(); if (t >= 155 && t < 200) film.open(t, 0, n); else film.frame(t); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { ms: performance.now() - s0, err: gl.getError() }; };
  window.__film = { gl, film, still, R, world }; window.__ready = true;
}
boot().catch((e) => { console.error(e); window.__error = String(e.stack || e); });
