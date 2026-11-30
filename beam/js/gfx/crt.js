// The picture tube. Draws a TIA frame through a movable camera, with what a camera
// in slow motion would see: one beam, scan lines, and phosphor that fades behind the beam.
//
// World coordinates: one unit is the height of one scan line. x = (color clock - 68) * 12/7,
// y = line - 40, so the visible picture spans 274.3 x 192 units and blanking lies outside it.
const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uA, uB;
uniform vec2 uRes;
uniform vec4 uRect;        // x, y, w, h in canvas pixels, y down
uniform float uRadius, uAlpha;
uniform vec3 uCam;         // world position at the centre of the rect, canvas pixels per world unit
uniform float uMix;        // blend from picture A to picture B
uniform float uWipe;       // 1: B replaces A where the beam has already been
uniform float uBeam;       // beam position in color clocks since the top of the frame; <0: no beam
uniform float uTau;        // phosphor decay, in color clocks
uniform float uPersist;    // 1: the eye's view, the whole picture is lit
uniform float uGhost;      // faint preview of what is not lit
uniform float uBlank;      // show the invisible parts of the signal
uniform float uScan;       // scan line structure
uniform float uSpot;       // beam spot strength
uniform float uDim;        // darken the picture (to let overlays read)
uniform vec4 uFocus;       // world rect that stays bright when uDim is on (x0, y0, x1, y1)
out vec4 o;
const float PAR = 12. / 7., CL = 228., LN = 262., TOP = 40., HB = 68.;

vec4 texel(sampler2D s, float c, float l) { return texture(s, (vec2(c, l) + .5) / vec2(CL, LN)); }

vec4 pick(float c, float l, float idx) {
  vec4 a = texel(uA, c, l);
  if (uMix <= 0. && uWipe <= 0.) return a;
  vec4 b = texel(uB, c, l);
  float k = uMix;
  if (uWipe > 0.) k = max(k, step(idx, uBeam) * uWipe);
  return mix(a, b, k);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 c0 = uRect.xy + uRect.zw * .5;
  vec2 q = abs(px - c0) - uRect.zw * .5 + uRadius;
  float mask = smoothstep(.7, -.7, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRadius);
  if (mask <= 0.) { o = vec4(0.); return; }
  vec2 w = (px - c0) / uCam.z + uCam.xy;
  float clock = w.x / PAR + HB, line = w.y + TOP;
  if (clock < 0. || clock >= CL || line < 0. || line >= LN) { o = vec4(0., 0., 0., mask * uAlpha * .0); return; }
  float ci = floor(clock), li = floor(line), fx = clock - ci, fy = line - li;
  float idx = li * CL + clock;

  // horizontal: the signal is analog, so edges between two color clocks are slightly soft
  float soft = clamp(.75 / (uCam.z * PAR), .06, .5);
  vec4 t = pick(ci, li, idx);
  if (fx < soft && ci > 0.) t = mix(pick(ci - 1., li, idx), t, .5 + .5 * fx / soft);
  else if (fx > 1. - soft && ci < CL - 1.) t = mix(t, pick(ci + 1., li, idx), .5 * (fx - (1. - soft)) / soft);
  float visible = step(.9, t.a);
  vec3 col = t.rgb;

  // vertical: each line is a stripe of light with dark between the lines
  float zoomed = smoothstep(4.5, 8., uCam.z) * uScan;      // below a few pixels per line the stripes would only shimmer
  float stripe = exp(-pow((fy - .5) / .36, 2.) * 1.1);
  float lineMask = mix(1., .12 + 1.05 * stripe, zoomed);

  // phosphor: bright where the beam has just been, fading with age
  float lit = 1.;
  if (uBeam >= 0.) {
    float age = mod(uBeam - idx, CL * LN);
    lit = exp(-age / uTau);
    lit = max(lit, uPersist);
  }
  vec3 picture = col * lineMask * max(lit, uGhost);

  // the parts of the signal a TV never shows
  float sync = step(.4, t.a) * (1. - visible);
  float hatch = .5 + .5 * sin((px.x + px.y) * .55);
  vec3 off = mix(vec3(.075, .088, .125), vec3(.26, .19, .07), sync) * (.72 + .28 * hatch) * uBlank;
  vec3 rgb = mix(off, picture, visible);

  // focus: keep one region bright
  if (uDim > 0.) {
    vec2 d = max(uFocus.xy - w, w - uFocus.zw);
    float inside = 1. - smoothstep(0., 1.5, max(d.x, d.y));
    rgb *= mix(1., mix(1. - uDim, 1., inside), 1.);
  }

  // the beam itself
  if (uBeam >= 0. && uSpot > 0.) {
    float bl = floor(uBeam / CL), bc = uBeam - bl * CL;
    vec2 d = vec2((clock - bc) * PAR, line - (bl + .5));
    float r = max(.42, 2.6 / uCam.z);
    float core = exp(-dot(d, d) / (r * r)), halo = exp(-dot(d, d) / (r * r * 14.));
    float on = texel(uA, floor(bc), bl).a > .9 ? 1. : .0;
    vec3 hot = mix(vec3(1.), col, .25);
    rgb += (hot * core * 1.6 + mix(vec3(.9, .95, 1.), col, .5) * halo * .5) * uSpot * mix(.0, 1., on);
  }
  float a = mask * uAlpha;
  o = vec4(rgb * a, a);
}`;

export class CRT {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl; this.canvas = canvas;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    this.prog = prog; this.u = {};
    for (const n of ['uA', 'uB', 'uRes', 'uRect', 'uRadius', 'uAlpha', 'uCam', 'uMix', 'uWipe', 'uBeam', 'uTau', 'uPersist', 'uGhost', 'uBlank', 'uScan', 'uSpot', 'uDim', 'uFocus']) this.u[n] = gl.getUniformLocation(prog, n);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.tex = new Map();
    this.scale = 1;
  }
  resize(w, h, scale) { this.canvas.width = w; this.canvas.height = h; this.scale = scale; this.gl.viewport(0, 0, w, h); }

  // upload a 228 x 262 RGBA picture under a name; `version` avoids re-uploading unchanged data
  texture(name, rgba, version = 0) {
    const gl = this.gl;
    let t = this.tex.get(name);
    if (!t) {
      t = { id: gl.createTexture(), version: -1 }; this.tex.set(name, t);
      gl.bindTexture(gl.TEXTURE_2D, t.id);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    if (t.version !== version) {
      gl.bindTexture(gl.TEXTURE_2D, t.id);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 228, 262, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      t.version = version;
    }
    return t;
  }
  begin() { const gl = this.gl; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.prog); }

  // v: { a, b, mix, wipe, rect:[x,y,w,h] (stage px), radius, cam:[x,y,zoom], beam, tau, persist, ghost, blank, scan, spot, alpha, dim, focus }
  draw(v) {
    const gl = this.gl, u = this.u, s = this.scale;
    if (!(v.alpha > 0.003)) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(v.a).id); gl.uniform1i(u.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(v.b || v.a).id); gl.uniform1i(u.uB, 1);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform4f(u.uRect, v.rect[0] * s, v.rect[1] * s, v.rect[2] * s, v.rect[3] * s);
    gl.uniform1f(u.uRadius, (v.radius ?? 0) * s); gl.uniform1f(u.uAlpha, v.alpha ?? 1);
    gl.uniform3f(u.uCam, v.cam[0], v.cam[1], v.cam[2] * s);
    gl.uniform1f(u.uMix, v.b ? (v.mix ?? 0) : 0); gl.uniform1f(u.uWipe, v.b ? (v.wipe ?? 0) : 0);
    gl.uniform1f(u.uBeam, v.beam ?? -1); gl.uniform1f(u.uTau, Math.max(1, v.tau ?? 600));
    gl.uniform1f(u.uPersist, v.persist ?? 1); gl.uniform1f(u.uGhost, v.ghost ?? 0);
    gl.uniform1f(u.uBlank, v.blank ?? 0); gl.uniform1f(u.uScan, v.scan ?? 1); gl.uniform1f(u.uSpot, v.spot ?? 0);
    gl.uniform1f(u.uDim, v.dim ?? 0);
    const f = v.focus || [0, 0, 0, 0]; gl.uniform4f(u.uFocus, f[0], f[1], f[2], f[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
