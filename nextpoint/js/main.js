import { createGL, Programs } from '../../resolution/js/gfx/gl.js';
import { Tube } from './tube.js';
import { Director } from './director.js';
const canvas = document.getElementById('screen');
async function boot() {
  const gl = createGL(canvas), P = new Programs(gl), tube = new Tube(gl, P), film = new Director(tube); await P.ready(); await Promise.all(['400', '600'].map((w) => document.fonts.load(`${w} 18px "Plex Sans"`, 'Aa')));
  const still = (t, w, h) => { canvas.width = w; canvas.height = h; film.frame(t); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { err: gl.getError() }; };
  window.__film = { gl, film, still }; window.__ready = true;
}
boot().catch((e) => { console.error(e); window.__error = String(e.stack || e); });
