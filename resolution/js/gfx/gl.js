// A thin layer over WebGL2: programs with reflected uniforms, render targets, textures.

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('This film needs WebGL2.');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This film needs floating point render targets.');
  gl.getExtension('KHR_parallel_shader_compile');
  gl.emptyVAO = gl.createVertexArray();
  return gl;
}

const FMT = {
  rgba8: (gl) => [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], rgba16f: (gl) => [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rg16f: (gl) => [gl.RG16F, gl.RG, gl.HALF_FLOAT],
  r16f: (gl) => [gl.R16F, gl.RED, gl.HALF_FLOAT], r8: (gl) => [gl.R8, gl.RED, gl.UNSIGNED_BYTE], rg8: (gl) => [gl.RG8, gl.RG, gl.UNSIGNED_BYTE],
  r32f: (gl) => [gl.R32F, gl.RED, gl.FLOAT], rgba32f: (gl) => [gl.RGBA32F, gl.RGBA, gl.FLOAT], r11: (gl) => [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT],
  d24: (gl) => [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], d32f: (gl) => [gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT],
};

export function texture(gl, w, h, fmt, o = {}) {
  const [i, f, t] = FMT[fmt](gl), tex = gl.createTexture(), tgt = o.d ? gl.TEXTURE_3D : gl.TEXTURE_2D;
  gl.bindTexture(tgt, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const type = o.type === 'float' ? gl.FLOAT : t;
  if (o.d) { if (o.data) gl.texImage3D(tgt, 0, i, w, h, o.d, 0, f, type, o.data); else gl.texStorage3D(tgt, o.mips || 1, i, w, h, o.d); }
  else if (o.data !== undefined) gl.texImage2D(tgt, 0, i, w, h, 0, f, type, o.data);
  else gl.texStorage2D(tgt, o.mips || 1, i, w, h);
  const lin = o.filter !== 'nearest';
  gl.texParameteri(tgt, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(tgt, gl.TEXTURE_MIN_FILTER, o.mips || o.gen ? (lin ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_NEAREST) : lin ? gl.LINEAR : gl.NEAREST);
  const wrap = o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(tgt, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(tgt, gl.TEXTURE_WRAP_T, wrap);
  if (o.d) gl.texParameteri(tgt, gl.TEXTURE_WRAP_R, wrap);
  if (o.compare) { gl.texParameteri(tgt, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(tgt, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  if (o.gen) gl.generateMipmap(tgt);
  tex.w = w; tex.h = h; tex.tgt = tgt;
  return tex;
}

// a framebuffer with its textures: target(gl, w, h, ['rgba16f', ...], { depth: 'd32f' })
export function target(gl, w, h, fmts, o = {}) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const tex = fmts.map((f, i) => { const t = texture(gl, w, h, f, o); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
  gl.drawBuffers(fmts.length ? fmts.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
  let depth = null;
  if (o.depth) { depth = typeof o.depth === 'string' ? texture(gl, w, h, o.depth, { filter: o.compare ? 'linear' : 'nearest', compare: o.compare }) : o.depth; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); }
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete ' + st + ' ' + fmts);
  return {
    fb, tex, depth, w, h, 0: tex[0],
    bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); return this; },
    free() { tex.forEach((t) => gl.deleteTexture(t)); if (typeof o.depth === 'string') gl.deleteTexture(depth); gl.deleteFramebuffer(fb); },
  };
}

const FS_VERT = `#version 300 es
out vec2 uv; void main(){ uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;

// Programs are compiled in one go and checked later, so that the driver can work in parallel.
export class Programs {
  constructor(gl) { this.gl = gl; this.list = []; this.shared = {}; }
  make(name, frag, vert, defs = '') {
    const gl = this.gl, head = '#version 300 es\n' + defs + '\n';
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, vert ? head + vert : FS_VERT), fs = sh(gl.FRAGMENT_SHADER, head + frag);
    const id = gl.createProgram(); gl.attachShader(id, vs); gl.attachShader(id, fs);
    (vert ? ATTRIBS : []).forEach((a, i) => gl.bindAttribLocation(id, i, a));
    gl.linkProgram(id);
    const p = new Program(this, name, id, vs, fs, !vert); this.list.push(p); return p;
  }
  async ready(onStep) {
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      if (ext) while (!gl.getProgramParameter(p.id, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 12));
      p.finish(); if (onStep) { onStep((i + 1) / this.list.length); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0)); }
    }
  }
}
// fixed attribute slots, shared by all vertex shaders
export const ATTRIBS = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];

class Program {
  constructor(set, name, id, vs, fs, full) { Object.assign(this, { set, name, id, vs, fs, full, u: null }); }
  finish() {
    if (this.u) return;
    const gl = this.set.gl;
    if (!gl.getProgramParameter(this.id, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(this.vs), gl.getShaderInfoLog(this.fs), gl.getProgramInfoLog(this.id)].filter(Boolean).join('\n');
      throw new Error(`shader ${this.name}: ${log}`);
    }
    this.u = {}; let unit = 0;
    gl.useProgram(this.id);
    const n = gl.getProgramParameter(this.id, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(this.id, i), name = a.name.replace('[0]', ''), loc = gl.getUniformLocation(this.id, a.name);
      this.u[name] = setter(gl, a, loc, () => unit++);
    }
  }
  use(vals) {
    const gl = this.set.gl, sh = this.set.shared; gl.useProgram(this.id);
    for (const k in this.u) { const v = vals && k in vals ? vals[k] : sh[k]; if (v !== undefined && v !== null) this.u[k](v); }
    return this;
  }
  // full-screen pass
  pass(vals) { const gl = this.set.gl; this.use(vals); gl.bindVertexArray(gl.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}

function setter(gl, a, loc, nextUnit) {
  const arr = a.size > 1;
  switch (a.type) {
    case gl.FLOAT: return arr ? (v) => gl.uniform1fv(loc, v) : (v) => gl.uniform1f(loc, v);
    case gl.INT: case gl.BOOL: return (v) => gl.uniform1i(loc, v);
    case gl.FLOAT_VEC2: return (v) => gl.uniform2fv(loc, v);
    case gl.FLOAT_VEC3: return (v) => gl.uniform3fv(loc, v);
    case gl.FLOAT_VEC4: return (v) => gl.uniform4fv(loc, v);
    case gl.INT_VEC2: return (v) => gl.uniform2iv(loc, v);
    case gl.FLOAT_MAT3: return (v) => gl.uniformMatrix3fv(loc, false, v);
    case gl.FLOAT_MAT4: return (v) => gl.uniformMatrix4fv(loc, false, v);
    default: { const unit = nextUnit(); gl.uniform1i(loc, unit); return (t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(t.tgt, t); }; }
  }
}

// vertex array from descriptors: [slot, buffer, size, type, normalized, stride, offset, divisor]
export function vao(gl, attrs, index) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v);
  for (const [slot, buf, size, type = gl.FLOAT, norm = false, stride = 0, off = 0, div = 0] of attrs) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, type, norm, stride, off); gl.vertexAttribDivisor(slot, div);
  }
  if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bindVertexArray(null); return v;
}
export function buffer(gl, data, usage, tgt) { const b = gl.createBuffer(); tgt = tgt || gl.ARRAY_BUFFER; gl.bindBuffer(tgt, b); gl.bufferData(tgt, data, usage || gl.STATIC_DRAW); return b; }
