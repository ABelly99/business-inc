import { type MeshBuilder, VERTEX_STRIDE } from './mesh';
import {
  INST_FS,
  INST_SHADOW_VS,
  INST_VS,
  PART_FS,
  PART_VS,
  SHADOW_FS,
  SHADOW_VS,
  SPRITE_FS,
  SPRITE_VS,
  STATIC_FS,
  STATIC_VS,
} from './shaders';

type RGB = [number, number, number];

export interface Env {
  sun: RGB;
  sunCol: RGB;
  sky: RGB;
  side: RGB;
  gnd: RGB;
  night: number;
  waterA: RGB;
  waterB: RGB;
  grassA: RGB;
  grassB: RGB;
  leafA: RGB;
  leafB: RGB;
  snow: number;
  wet: number;
  cloud: number;
  clear: [number, number, number, number];
}

export const C45 = Math.SQRT1_2;
export const COS30 = Math.cos(Math.PI / 6);
/** screen units per world unit: right = (x-z)*C45, down = (x+z)*KY - y*COS30 */
export const KY = C45 * 0.5;

export interface Cam {
  /** ground point in the middle of the view */
  x: number;
  z: number;
  /** css pixels per world unit */
  zoom: number;
  /** css size of the view */
  w: number;
  h: number;
  /** extra screen offset in css pixels */
  oy?: number;
  ox?: number;
}

export function project(cam: Cam, x: number, y: number, z: number): [number, number] {
  return [
    (x - z - (cam.x - cam.z)) * C45 * cam.zoom + cam.w / 2 + (cam.ox ?? 0),
    ((x + z - (cam.x + cam.z)) * KY - y * COS30) * cam.zoom + cam.h / 2 + (cam.oy ?? 0),
  ];
}
export function unproject(cam: Cam, sx: number, sy: number, y = 0): [number, number] {
  const a = cam.x - cam.z + (sx - cam.w / 2 - (cam.ox ?? 0)) / (C45 * cam.zoom);
  const b = cam.x + cam.z + ((sy - cam.h / 2 - (cam.oy ?? 0)) / cam.zoom + y * COS30) / KY;
  return [(a + b) / 2, (b - a) / 2];
}

const INST_STRIDE = 56;
const SPRITE_STRIDE = 44;
const PART_STRIDE = 28;

export interface Model {
  vb: WebGLBuffer;
  ib: WebGLBuffer;
  n: number;
}

export const KIND = { RIGID: 0, PERSON: 1, TREE: 2 } as const;

/** Many copies of one model, each with its own position, pose and colours. */
export class Batch {
  buf: ArrayBuffer;
  f: Float32Array;
  u: Uint8Array;
  n = 0;
  dirty = true;
  vao: WebGLVertexArrayObject | null = null;
  gb: WebGLBuffer | null = null;
  constructor(
    public model: Model,
    public kind: number,
    public cap: number,
    public shadow = true,
  ) {
    this.buf = new ArrayBuffer(cap * INST_STRIDE);
    this.f = new Float32Array(this.buf);
    this.u = new Uint8Array(this.buf);
  }
  clear() {
    this.n = 0;
    this.dirty = true;
  }
  add(
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    cols: ArrayLike<number>,
    phase = 0,
    amp = 0,
    pose = 0,
    hair = 0,
    outfit = 0,
    item = 0,
  ) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    const o = (i * INST_STRIDE) >> 2;
    const f = this.f;
    f[o] = x;
    f[o + 1] = y;
    f[o + 2] = z;
    f[o + 3] = yaw;
    f[o + 4] = phase;
    f[o + 5] = amp;
    f[o + 6] = pose;
    f[o + 7] = scale;
    const b = i * INST_STRIDE + 32;
    const u = this.u;
    for (let k = 0; k < 5; k++) {
      const c = cols[k] ?? 0xffffff;
      u[b + k * 4] = (c >> 16) & 255;
      u[b + k * 4 + 1] = (c >> 8) & 255;
      u[b + k * 4 + 2] = c & 255;
      u[b + k * 4 + 3] = 255;
    }
    u[b + 20] = hair;
    u[b + 21] = outfit;
    u[b + 22] = item;
    u[b + 23] = 0;
    this.dirty = true;
  }
}

export class Sprites {
  buf: ArrayBuffer;
  f: Float32Array;
  u: Uint8Array;
  n = 0;
  constructor(public cap = 1024) {
    this.buf = new ArrayBuffer(cap * SPRITE_STRIDE);
    this.f = new Float32Array(this.buf);
    this.u = new Uint8Array(this.buf);
  }
  add(
    x: number,
    y: number,
    w: number,
    h: number,
    uv: readonly [number, number, number, number],
    alpha = 1,
    tint = 0xffffff,
    rot = 0,
  ) {
    if (this.n >= this.cap) return;
    const o = (this.n * SPRITE_STRIDE) >> 2;
    const f = this.f;
    f[o] = x;
    f[o + 1] = y;
    f[o + 2] = w;
    f[o + 3] = h;
    f[o + 4] = uv[0];
    f[o + 5] = uv[1];
    f[o + 6] = uv[2];
    f[o + 7] = uv[3];
    const b = this.n * SPRITE_STRIDE + 32;
    this.u[b] = (tint >> 16) & 255;
    this.u[b + 1] = (tint >> 8) & 255;
    this.u[b + 2] = tint & 255;
    this.u[b + 3] = Math.max(0, Math.min(255, alpha * 255));
    f[o + 9] = Math.sin(rot);
    f[o + 10] = Math.cos(rot);
    this.n++;
  }
}

export class Particles {
  buf: ArrayBuffer;
  f: Float32Array;
  u: Uint8Array;
  n = 0;
  constructor(public cap = 1200) {
    this.buf = new ArrayBuffer(cap * PART_STRIDE);
    this.f = new Float32Array(this.buf);
    this.u = new Uint8Array(this.buf);
  }
  /** kind: 0 soft, 1 disc, 2 streak, 3 additive glow */
  add(x: number, y: number, z: number, size: number, col: number, alpha: number, kind = 0, stretch = 1) {
    if (this.n >= this.cap) return;
    const o = (this.n * PART_STRIDE) >> 2;
    const f = this.f;
    f[o] = x;
    f[o + 1] = y;
    f[o + 2] = z;
    f[o + 3] = size;
    const b = this.n * PART_STRIDE + 16;
    this.u[b] = (col >> 16) & 255;
    this.u[b + 1] = (col >> 8) & 255;
    this.u[b + 2] = col & 255;
    this.u[b + 3] = Math.max(0, Math.min(255, alpha * 255));
    f[o + 5] = stretch;
    f[o + 6] = kind;
    this.n++;
  }
}

export interface StaticMesh {
  vao: WebGLVertexArrayObject;
  vb: WebGLBuffer;
  ib: WebGLBuffer;
  n: number;
  shadow: boolean;
  alpha: number;
  /** centre and half size, for culling */
  box: [number, number, number, number, number, number] | null;
}

interface Prog {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export class Renderer {
  gl: WebGL2RenderingContext;
  indoor: boolean;
  meshes: StaticMesh[] = [];
  batches: Batch[] = [];
  sprites = new Sprites();
  particles = new Particles();
  atlas: WebGLTexture | null = null;
  /** 64x64 table: height scale, highlight, spare, spare */
  bld = new Float32Array(64 * 64 * 4);
  bldDirty = true;
  shadowSize: number;
  shadows = true;
  /** depth of the view, when the usual one does not fit */
  range = 0;
  lost = false;
  stats = { tris: 0 };
  onRestore: (() => void) | null = null;
  brand: RGB = [1, 1, 1];
  /** atlas rectangles for the logos that can appear on signs, 4 floats each */
  rects = new Float32Array(26 * 4);
  /** area that can cast or receive shadows, used to fit the shadow map */
  bounds = { x0: -100, z0: -100, x1: 100, z1: 100, h: 40 };

  private pStatic!: Prog;
  private pShadow!: Prog;
  private pInst!: Prog;
  private pInstSh!: Prog;
  private pSprite!: Prog;
  private pPart!: Prog;
  private bldTex!: WebGLTexture;
  private blank!: WebGLTexture;
  private shTex!: WebGLTexture;
  private shFbo!: WebGLFramebuffer;
  private quadB!: WebGLBuffer;
  private spB!: WebGLBuffer;
  private spV!: WebGLVertexArrayObject;
  private ptB!: WebGLBuffer;
  private ptV!: WebGLVertexArrayObject;
  private vp = new Float32Array(16);
  private svp = new Float32Array(16);
  /** what the shadow map was drawn for, so that it can serve more than one frame */
  private shot = { x: 1e9, z: 0, zoom: 0, w: 0, h: 0, oy: 0, sun: [0, 0, 0] as RGB, age: 0, bias: 0.05 };

  constructor(
    public canvas: HTMLCanvasElement,
    o: { indoor?: boolean; shadow?: number; alpha?: boolean; preserve?: boolean } = {},
  ) {
    this.indoor = !!o.indoor;
    this.shadowSize = o.shadow ?? 2048;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: !!o.alpha,
      premultipliedAlpha: true,
      depth: true,
      stencil: false,
      preserveDrawingBuffer: !!o.preserve,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    for (let i = 0; i < 64 * 64; i++) this.bld[i * 4] = 1;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.init();
      this.lost = false;
      this.onRestore?.();
    });
    this.init();
  }

  private init() {
    const gl = this.gl;
    this.meshes = [];
    this.batches = [];
    this.pStatic = this.prog(STATIC_VS, STATIC_FS);
    this.pShadow = this.prog(SHADOW_VS, SHADOW_FS);
    this.pInst = this.prog(INST_VS, INST_FS);
    this.pInstSh = this.prog(INST_SHADOW_VS, SHADOW_FS);
    this.pSprite = this.prog(SPRITE_VS, SPRITE_FS);
    this.pPart = this.prog(PART_VS, PART_FS);

    this.shot.x = 1e9;
    this.bldTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.bldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 64, 64, 0, gl.RGBA, gl.FLOAT, this.bld);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.bldDirty = true;

    this.blank = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

    this.shTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.quadB = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadB);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    this.spV = gl.createVertexArray()!;
    this.spB = gl.createBuffer()!;
    gl.bindVertexArray(this.spV);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadB);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spB);
    this.iattr(1, 4, gl.FLOAT, false, SPRITE_STRIDE, 0);
    this.iattr(2, 4, gl.FLOAT, false, SPRITE_STRIDE, 16);
    this.iattr(3, 4, gl.UNSIGNED_BYTE, true, SPRITE_STRIDE, 32);
    this.iattr(4, 2, gl.FLOAT, false, SPRITE_STRIDE, 36);

    this.ptV = gl.createVertexArray()!;
    this.ptB = gl.createBuffer()!;
    gl.bindVertexArray(this.ptV);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadB);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptB);
    this.iattr(1, 4, gl.FLOAT, false, PART_STRIDE, 0);
    this.iattr(2, 4, gl.UNSIGNED_BYTE, true, PART_STRIDE, 16);
    this.iattr(3, 2, gl.FLOAT, false, PART_STRIDE, 20);
    gl.bindVertexArray(null);
  }

  private iattr(loc: number, n: number, type: number, normalized: boolean, stride: number, off: number) {
    const gl = this.gl;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, type, normalized, stride, off);
    gl.vertexAttribDivisor(loc, 1);
  }

  private prog(vs: string, fs: string): Prog {
    const gl = this.gl;
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram()!;
    const v = mk(gl.VERTEX_SHADER, vs);
    const f = mk(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(
        `shader: ${gl.getShaderInfoLog(v) ?? ''}\n${gl.getShaderInfoLog(f) ?? ''}\n${gl.getProgramInfoLog(p) ?? ''}`,
      );
    }
    const u: Prog['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  /** Is a box inside the clip volume of an orthographic matrix? */
  private seen(m: Float32Array, b: StaticMesh['box']): boolean {
    if (!b) return true;
    for (let k = 0; k < 2; k++) {
      const c = m[k] * b[0] + m[4 + k] * b[1] + m[8 + k] * b[2] + m[12 + k];
      const e = Math.abs(m[k]) * b[3] + Math.abs(m[4 + k]) * b[4] + Math.abs(m[8 + k]) * b[5];
      if (c - e > 1 || c + e < -1) return false;
    }
    return true;
  }

  addMesh(b: MeshBuilder, o: { shadow?: boolean; alpha?: number; box?: [number, number, number, number, number, number] } = {}): StaticMesh {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    const vb = gl.createBuffer()!;
    const ib = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, b.vertexData(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.indexData(), gl.STATIC_DRAW);
    const S = VERTEX_STRIDE;
    const A = (l: number, n: number, t: number, norm: boolean, o2: number) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, t, norm, S, o2);
    };
    A(0, 3, gl.FLOAT, false, 0);
    A(1, 4, gl.BYTE, true, 12);
    A(2, 2, gl.FLOAT, false, 16);
    A(3, 4, gl.UNSIGNED_BYTE, true, 24);
    A(4, 4, gl.UNSIGNED_BYTE, true, 28);
    A(5, 4, gl.UNSIGNED_BYTE, false, 32);
    A(6, 2, gl.UNSIGNED_SHORT, false, 36);
    A(7, 2, gl.UNSIGNED_SHORT, false, 40);
    gl.bindVertexArray(null);
    const q = o.box;
    const m: StaticMesh = {
      vao,
      vb,
      ib,
      n: b.ni,
      shadow: o.shadow ?? true,
      alpha: o.alpha ?? 1,
      box: q ? [(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, (q[3] - q[0]) / 2, (q[4] - q[1]) / 2, (q[5] - q[2]) / 2] : null,
    };
    this.meshes.push(m);
    return m;
  }
  removeMesh(m: StaticMesh | null) {
    if (!m) return;
    const i = this.meshes.indexOf(m);
    if (i >= 0) this.meshes.splice(i, 1);
    this.gl.deleteVertexArray(m.vao);
    this.gl.deleteBuffer(m.vb);
    this.gl.deleteBuffer(m.ib);
  }

  model(b: MeshBuilder): Model {
    const gl = this.gl;
    const vb = gl.createBuffer()!;
    const ib = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, b.vertexData(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.indexData(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    return { vb, ib, n: b.ni };
  }
  addBatch(model: Model, kind: number, cap: number, shadow = true): Batch {
    const gl = this.gl;
    const b = new Batch(model, kind, cap, shadow);
    b.vao = gl.createVertexArray();
    b.gb = gl.createBuffer();
    gl.bindVertexArray(b.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, model.vb);
    const S = VERTEX_STRIDE;
    const A = (l: number, n: number, t: number, norm: boolean, o: number) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, t, norm, S, o);
    };
    A(0, 3, gl.FLOAT, false, 0);
    A(1, 4, gl.BYTE, true, 12);
    A(3, 4, gl.UNSIGNED_BYTE, true, 24);
    A(7, 4, gl.UNSIGNED_BYTE, false, 40);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.ib);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.gb);
    gl.bufferData(gl.ARRAY_BUFFER, b.buf.byteLength, gl.DYNAMIC_DRAW);
    this.iattr(8, 4, gl.FLOAT, false, INST_STRIDE, 0);
    this.iattr(9, 4, gl.FLOAT, false, INST_STRIDE, 16);
    for (let k = 0; k < 5; k++) this.iattr(10 + k, 4, gl.UNSIGNED_BYTE, true, INST_STRIDE, 32 + k * 4);
    this.iattr(15, 4, gl.UNSIGNED_BYTE, false, INST_STRIDE, 52);
    gl.bindVertexArray(null);
    this.batches.push(b);
    return b;
  }

  /** Remove all scene content but keep the programs and context. */
  clearScene() {
    for (const m of [...this.meshes]) this.removeMesh(m);
    const gl = this.gl;
    const seen = new Set<WebGLBuffer>();
    for (const b of this.batches) {
      gl.deleteVertexArray(b.vao);
      gl.deleteBuffer(b.gb);
      if (!seen.has(b.model.vb)) {
        seen.add(b.model.vb);
        gl.deleteBuffer(b.model.vb);
        gl.deleteBuffer(b.model.ib);
      }
    }
    this.batches = [];
  }

  setAtlas(src: HTMLCanvasElement | ImageBitmap) {
    const gl = this.gl;
    if (!this.atlas) this.atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private camMatrix(cam: Cam) {
    const m = this.vp;
    const kx = (2 / cam.w) * C45 * cam.zoom;
    const ky = (2 / cam.h) * KY * cam.zoom;
    const kh = (2 / cam.h) * COS30 * cam.zoom;
    const R = this.range || (this.indoor ? 60 : 2200);
    m[0] = kx;
    m[1] = -ky;
    m[2] = -0.6124 / R;
    m[3] = 0;
    m[4] = 0;
    m[5] = kh;
    m[6] = -0.5 / R;
    m[7] = 0;
    m[8] = -kx;
    m[9] = -ky;
    m[10] = -0.6124 / R;
    m[11] = 0;
    m[12] = -(cam.x - cam.z) * kx + (2 * (cam.ox ?? 0)) / cam.w;
    m[13] = (cam.x + cam.z) * ky - (2 * (cam.oy ?? 0)) / cam.h;
    m[14] = (0.6124 * (cam.x + cam.z)) / R;
    m[15] = 1;
  }

  /** Fit an orthographic light camera around what is visible. Returns the world size of one texel. */
  private sunMatrix(cam: Cam, L: RGB): number {
    const b = this.bounds;
    const f: RGB = [-L[0], -L[1], -L[2]];
    let r: RGB = [-f[2], 0, f[0]];
    const rl = Math.hypot(r[0], r[2]) || 1;
    r = [r[0] / rl, 0, r[2] / rl];
    const u: RGB = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const D = (p: RGB, a: RGB) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2];
    const range = (pts: RGB[]) => {
      let x0 = 1e9;
      let x1 = -1e9;
      let y0 = 1e9;
      let y1 = -1e9;
      let z0 = 1e9;
      let z1 = -1e9;
      for (const p of pts) {
        const X = D(p, r);
        const Y = D(p, u);
        const Z = D(p, f);
        x0 = Math.min(x0, X);
        x1 = Math.max(x1, X);
        y0 = Math.min(y0, Y);
        y1 = Math.max(y1, Y);
        z0 = Math.min(z0, Z);
        z1 = Math.max(z1, Z);
      }
      return [x0, x1, y0, y1, z0, z1];
    };
    const view: RGB[] = [];
    for (const [sx, sy] of [
      [0, 0],
      [cam.w, 0],
      [0, cam.h],
      [cam.w, cam.h],
    ]) {
      for (const y of [0, b.h]) {
        const [x, z] = unproject(cam, sx, sy, y);
        view.push([x, y, z]);
      }
    }
    const box: RGB[] = [];
    for (const x of [b.x0, b.x1]) for (const y of [0, b.h]) for (const z of [b.z0, b.z1]) box.push([x, y, z]);
    const V = range(view);
    const B = range(box);
    let x0 = Math.max(V[0], B[0]);
    let x1 = Math.min(V[1], B[1]);
    let y0 = Math.max(V[2], B[2]);
    let y1 = Math.min(V[3], B[3]);
    if (x1 <= x0 || y1 <= y0) {
      x0 = 0;
      x1 = 1;
      y0 = 0;
      y1 = 1;
    }
    // Quantise the window so shadow edges do not crawl while panning.
    // The margin covers the frames in which the map is used again although the camera moves.
    const span = Math.max(x1 - x0, y1 - y0);
    const step = 2 ** (Math.ceil(Math.log2(span * (this.indoor ? 1.02 : 1.06)) * 4) / 4);
    const texel = step / this.shadowSize;
    const cx = Math.floor((x0 + x1) / 2 / texel) * texel;
    const cy = Math.floor((y0 + y1) / 2 / texel) * texel;
    const h = step / 2;
    const zn = B[4] - 10;
    const zf = B[5] + 10;
    const m = this.svp;
    for (let i = 0; i < 3; i++) {
      m[i * 4] = r[i] / h;
      m[i * 4 + 1] = u[i] / h;
      m[i * 4 + 2] = (2 * f[i]) / (zf - zn);
      m[i * 4 + 3] = 0;
    }
    m[12] = -cx / h;
    m[13] = -cy / h;
    m[14] = -(zf + zn) / (zf - zn);
    m[15] = 1;
    return texel;
  }

  private light(p: Prog, e: Env, time: number) {
    const gl = this.gl;
    const u = p.u;
    gl.uniform3fv(u.uSun, e.sun);
    gl.uniform3fv(u.uSunCol, e.sunCol);
    gl.uniform3fv(u.uSky, e.sky);
    gl.uniform3fv(u.uSide, e.side);
    gl.uniform3fv(u.uGnd, e.gnd);
    gl.uniform1f(u.uNight, e.night);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uSnow, e.snow);
    gl.uniform1f(u.uWet, e.wet);
    gl.uniform1f(u.uShadowOn, this.shadows ? 1 : 0);
    gl.uniform1f(u.uCloud, e.cloud);
    gl.uniform1i(u.uShadow, 1);
    gl.uniform2f(u.uShTexel, 1 / this.shadowSize, 1 / this.shadowSize);
    if (u.uIndoor) gl.uniform1f(u.uIndoor, this.indoor ? 1 : 0);
  }

  /** The city is large: its shadows are drawn every second frame, unless the sun or the camera moves fast. */
  private staleShadow(cam: Cam, e: Env): boolean {
    const s = this.shot;
    if (this.indoor || s.age >= 1 || cam.w !== s.w || cam.h !== s.h) return true;
    const px = Math.hypot(cam.x - s.x, cam.z - s.z) * cam.zoom;
    if (px > cam.w * 0.05 || Math.abs(cam.zoom / s.zoom - 1) > 0.02 || Math.abs((cam.oy ?? 0) - s.oy) > 12) return true;
    return Math.abs(e.sun[0] - s.sun[0]) + Math.abs(e.sun[1] - s.sun[1]) + Math.abs(e.sun[2] - s.sun[2]) > 0.004;
  }

  render(cam: Cam, e: Env, time: number) {
    if (this.lost) return;
    const gl = this.gl;
    this.stats.tris = 0;
    this.camMatrix(cam);
    if (this.bldDirty) {
      gl.bindTexture(gl.TEXTURE_2D, this.bldTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 64, gl.RGBA, gl.FLOAT, this.bld);
      this.bldDirty = false;
    }
    for (const b of this.batches) {
      if (b.dirty && b.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.gb);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.u, 0, b.n * INST_STRIDE);
      }
      b.dirty = false;
    }

    if (this.shadows && !this.staleShadow(cam, e)) this.shot.age++;
    else if (this.shadows) {
      const texel = this.sunMatrix(cam, e.sun);
      Object.assign(this.shot, { x: cam.x, z: cam.z, zoom: cam.zoom, w: cam.w, h: cam.h, oy: cam.oy ?? 0, sun: [...e.sun], age: 0, bias: Math.max(this.indoor ? 0.004 : 0.03, texel * 1.4) });
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      gl.useProgram(this.pShadow.p);
      gl.uniformMatrix4fv(this.pShadow.u.uSVP, false, this.svp);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bldTex);
      gl.uniform1i(this.pShadow.u.uBld, 0);
      for (const m of this.meshes) {
        if (!m.shadow || !this.seen(this.svp, m.box)) continue;
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
      }
      gl.useProgram(this.pInstSh.p);
      gl.uniformMatrix4fv(this.pInstSh.u.uSVP, false, this.svp);
      gl.uniform1f(this.pInstSh.u.uTime, time);
      for (const b of this.batches) {
        if (!b.n || !b.shadow) continue;
        gl.uniform1i(this.pInstSh.u.uKind, b.kind);
        gl.bindVertexArray(b.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, b.model.n, gl.UNSIGNED_INT, 0, b.n);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    const bias = this.shot.bias;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...e.clear);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bldTex);

    const S = this.pStatic;
    gl.useProgram(S.p);
    gl.uniformMatrix4fv(S.u.uVP, false, this.vp);
    gl.uniformMatrix4fv(S.u.uSVP, false, this.svp);
    gl.uniform1i(S.u.uBld, 0);
    gl.uniform1f(S.u.uBias, bias);
    this.light(S, e, time);
    gl.uniform3fv(S.u.uGrassA, e.grassA);
    gl.uniform3fv(S.u.uGrassB, e.grassB);
    gl.uniform3fv(S.u.uWaterA, e.waterA);
    gl.uniform3fv(S.u.uWaterB, e.waterB);
    gl.uniform3fv(S.u.uBrand, this.brand);
    gl.uniform1f(S.u.uAlpha, 1);
    gl.uniform4fv(S.u['uRects[0]'], this.rects);
    gl.uniform1i(S.u.uTex, 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas ?? this.blank);
    gl.activeTexture(gl.TEXTURE0);
    for (const m of this.meshes) {
      if (m.alpha < 1 || !this.seen(this.vp, m.box)) continue;
      this.stats.tris += m.n / 3;
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
    }

    const I = this.pInst;
    gl.useProgram(I.p);
    gl.uniformMatrix4fv(I.u.uVP, false, this.vp);
    gl.uniformMatrix4fv(I.u.uSVP, false, this.svp);
    gl.uniform1f(I.u.uBias, bias);
    gl.uniform3fv(I.u.uLeafA, e.leafA);
    gl.uniform3fv(I.u.uLeafB, e.leafB);
    this.light(I, e, time);
    for (const b of this.batches) {
      if (!b.n) continue;
      gl.uniform1i(I.u.uKind, b.kind);
      gl.uniform1i(I.u.uKind2, b.kind);
      gl.bindVertexArray(b.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, b.model.n, gl.UNSIGNED_INT, 0, b.n);
    }

    // glass and other see-through surfaces
    gl.enable(gl.BLEND);
    if (this.meshes.some((m) => m.alpha < 1)) {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(S.p);
      for (const m of this.meshes) {
        if (m.alpha >= 1) continue;
        gl.uniform1f(S.u.uAlpha, m.alpha);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
      }
      gl.depthMask(true);
    }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.particles.n) {
      const P = this.pPart;
      gl.useProgram(P.p);
      gl.depthMask(false);
      gl.uniformMatrix4fv(P.u.uVP, false, this.vp);
      gl.uniform2f(P.u.uPx, (2 * cam.zoom) / cam.w, (2 * cam.zoom) / cam.h);
      gl.bindVertexArray(this.ptV);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ptB);
      gl.bufferData(gl.ARRAY_BUFFER, this.particles.u.subarray(0, this.particles.n * PART_STRIDE), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.particles.n);
      gl.depthMask(true);
    }
    if (this.sprites.n && this.atlas) {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.pSprite.p);
      gl.uniform2f(this.pSprite.u.uView, cam.w, cam.h);
      gl.bindTexture(gl.TEXTURE_2D, this.atlas);
      gl.uniform1i(this.pSprite.u.uTex, 0);
      gl.bindVertexArray(this.spV);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spB);
      gl.bufferData(gl.ARRAY_BUFFER, this.sprites.u.subarray(0, this.sprites.n * SPRITE_STRIDE), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.sprites.n);
    }
    gl.bindVertexArray(null);
  }
}
