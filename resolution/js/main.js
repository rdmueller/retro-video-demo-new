import { createGL } from './gfx/gl.js';
import { Renderer } from './gfx/renderer.js';
import { Film } from './film.js';
import { World } from './world/world.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('screen');
const boot = async () => {
  const gl = createGL(canvas), R = new Renderer(gl, canvas), world = await World.make(gl, R.P, () => {}), film = new Film(gl, world); await R.P.ready(); R.init(); world.init();
  const still = (t, n = 6, w = canvas.width, h = canvas.height) => { canvas.width = w; canvas.height = h; R.resize(w, h); R.reset = true; R.frameNo = 0; const s0 = performance.now(); for (let i = n - 1; i >= 0; i--) { const tt = Math.max(0, t - i / 60), s = film.state(tt), p = { cam: film.camera(tt - 1 / 60), model: s.model, t: tt - 1 / 60 }; if (n <= 8) s.blend = 1 / (n - i) > 0.09 ? 1 / (n - i) : 0.09; R.render(s, p, film.world); } const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const e = gl.getError(); return { ms: Math.round((performance.now() - s0) / n), stats: R.stats, err: e }; };
  window.__film = { gl, R, film, still }; window.__ready = true;
};
boot().catch((e) => { window.__error = String(e.stack || e); console.error(e); });
