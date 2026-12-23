'use strict';
/* Small 3D engine for the Wobbers VR preview.
   It uses Unity's axes (X right, Y up, Z forward) so numbers can be copied straight from the project. */

/* ---------------- maths: vectors are [x,y,z], rotations are [x,y,z,w] ---------------- */
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => clamp(v, 0, 1);
const mix = (a, b, t) => a + (b - a) * t;
const invLerp = (a, b, v) => sat((v - a) / (b - a));
const smoothStep = (a, b, t) => { t = sat(t); t = t * t * (3 - 2 * t); return a + (b - a) * t; };
const moveTo = (v, goal, step) => Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step;
const angleDelta = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const flat = a => [a[0], 0, a[2]];

const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2],
  a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => {
  const t = mul(cross(q, v), 2);
  return add(mad(v, t, q[3]), cross(q, t));
};
const qinv = q => [-q[0], -q[1], -q[2], q[3]];
const qaxis = (ax, rad) => { const s = Math.sin(rad / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(rad / 2)]; };
/* Same order as Unity's Quaternion.Euler, in degrees. */
const qeuler = (x, y, z) => qmul(qmul(qaxis([0, 1, 0], y * DEG), qaxis([1, 0, 0], x * DEG)), qaxis([0, 0, 1], z * DEG));
const qnorm = q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qmix = (a, b, t) => {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return qnorm([mix(a[0], b[0] * s, t), mix(a[1], b[1] * s, t), mix(a[2], b[2] * s, t), mix(a[3], b[3] * s, t)]);
};
/* Shortest turn that takes unit vector a onto unit vector b. */
const qfrom = (a, b) => {
  const d = dot(a, b);
  if (d < -0.9999) {
    let ax = cross([1, 0, 0], a); if (len(ax) < 0.01) ax = cross([0, 1, 0], a);
    return qaxis(norm(ax), Math.PI);
  }
  const c = cross(a, b);
  return qnorm([c[0], c[1], c[2], 1 + d]);
};
const qbasis = (x, y, z) => {
  const tr = x[0] + y[1] + z[2]; let s;
  if (tr > 0) { s = Math.sqrt(tr + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
};
const qlook = (f, up = [0, 1, 0]) => {
  const z = norm(f); let x = cross(up, z);
  if (len(x) < 1e-4) x = cross(Math.abs(z[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], z);
  x = norm(x);
  return qbasis(x, cross(z, x), z);
};

/* 4x4 matrices, column by column. */
const m4 = (p, q, s = 1, out = new Float32Array(16)) => {
  const [x, y, z, w] = q;
  out[0] = (1 - 2 * (y * y + z * z)) * s; out[1] = 2 * (x * y + w * z) * s; out[2] = 2 * (x * z - w * y) * s; out[3] = 0;
  out[4] = 2 * (x * y - w * z) * s; out[5] = (1 - 2 * (x * x + z * z)) * s; out[6] = 2 * (y * z + w * x) * s; out[7] = 0;
  out[8] = 2 * (x * z + w * y) * s; out[9] = 2 * (y * z - w * x) * s; out[10] = (1 - 2 * (x * x + y * y)) * s; out[11] = 0;
  out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1;
  return out;
};
const m4mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const viewMatrix = (p, x, y, z) => new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, p), -dot(y, p), -dot(z, p), 1]);

/* ---------------- the same random numbers and noise that Unity gives ---------------- */
class SystemRandom { // port of .NET's System.Random, so trees and crates land in the same places
  constructor(seed) {
    const M = 2147483647, s = this.s = new Array(56).fill(0);
    let mj = 161803398 - Math.abs(seed), mk = 1;
    s[55] = mj;
    for (let i = 1; i < 55; i++) { const k = (21 * i) % 55; s[k] = mk; mk = mj - mk; if (mk < 0) mk += M; mj = s[k]; }
    for (let k = 1; k < 5; k++) for (let i = 1; i < 56; i++) { s[i] = (s[i] - s[1 + (i + 30) % 55]) | 0; if (s[i] < 0) s[i] += M; }
    this.a = 0; this.b = 21;
  }
  next() {
    const M = 2147483647;
    if (++this.a >= 56) this.a = 1;
    if (++this.b >= 56) this.b = 1;
    let r = this.s[this.a] - this.s[this.b];
    if (r === M) r--;
    if (r < 0) r += M;
    this.s[this.a] = r;
    return r / M;
  }
  int(n) { return Math.floor(this.next() * n); }
}

const PERM = [151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180];
const perlin = (x, y) => {
  x = Math.abs(x); y = Math.abs(y);
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
  x -= Math.floor(x); y -= Math.floor(y);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10), P = i => PERM[i & 255];
  const g = (h, a, b) => { h &= 15; const u = h < 8 ? a : b, v = h < 4 ? b : h === 12 || h === 14 ? a : 0; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
  const u = fade(x), v = fade(y), A = P(X) + Y, B = P(X + 1) + Y;
  const n = mix(mix(g(P(P(A)), x, y), g(P(P(B)), x - 1, y), u), mix(g(P(P(A + 1)), x, y - 1), g(P(P(B + 1)), x - 1, y - 1), u), v);
  return (n + 0.69) / 1.483;
};

/* ---------------- building meshes ---------------- */
class Geo {
  constructor() { this.v = []; this.i = []; this.count = 0; }
  vert(p, n, c) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]); return this.count++; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /* A flat face from points in order, clockwise when you look at it. */
  face(pts, c) { const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), id = pts.map(p => this.vert(p, n, c)); for (let k = 2; k < id.length; k++) this.tri(id[0], id[k - 1], id[k]); }
  /* One of the simple shapes everything is built from. p = middle, q = turn, s = full size, c = colour. */
  shape(kind, p, q, s, c) {
    const h = [s[0] / 2, s[1] / 2, s[2] / 2], P = (x, y, z) => add(p, qrot(q, [x * h[0], y * h[1], z * h[2]])), N = (x, y, z) => qrot(q, norm([x / h[0], y / h[1], z / h[2]]));
    if (kind === 'box') {
      for (let ax = 0; ax < 3; ax++) for (const e of [1, -1]) {
        const u = (ax + 1) % 3, v = (ax + 2) % 3, at = (a, b) => { const w = [0, 0, 0]; w[ax] = e; w[u] = a; w[v] = b * e; return P(...w); };
        this.face([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], c);
      }
    } else if (kind === 'cyl' || kind === 'cone') {
      const sides = s[0] > 4.9 && s[1] < 1.1 ? 48 : s[0] > 5 ? 22 : s[0] > 1 ? 14 : 8, cone = kind === 'cone', ring = [];
      for (let k = 0; k <= sides; k++) {
        const a = k / sides * TAU, x = Math.cos(a), z = Math.sin(a), n = cone ? qrot(q, norm([x / h[0], .5 / h[1], z / h[2]])) : N(x, 0, z);
        ring.push([this.vert(P(x, -1, z), n, c), this.vert(cone ? P(0, 1, 0) : P(x, 1, z), n, c)]);
      }
      for (let k = 0; k < sides; k++) if (cone) this.tri(ring[k][0], ring[k][1], ring[k + 1][0]); else this.quad(ring[k][0], ring[k][1], ring[k + 1][1], ring[k + 1][0]);
      const caps = cone ? [-1] : [1, -1];
      for (const e of caps) {
        const n = qrot(q, [0, e, 0]), mid = this.vert(P(0, e, 0), n, c), rim = [];
        for (let k = 0; k <= sides; k++) rim.push(this.vert(P(Math.cos(k / sides * TAU), e, Math.sin(k / sides * TAU)), n, c));
        for (let k = 0; k < sides; k++) if (e > 0) this.tri(mid, rim[k + 1], rim[k]); else this.tri(mid, rim[k], rim[k + 1]);
      }
    } else if (kind === 'ball') {
      const z = this.rough ? s[0] > .9 ? this.rough > 1 ? 1 : 0 : s[0] > .5 ? 1 : s[0] > .25 ? 2 : 3 : s[0] > .6 ? 0 : 4, cols = [11, 9, 8, 6, 14][z], rows = [7, 6, 5, 4, 9][z], id = []; // rough: part of the island. 2: gets swapped for a careful one when you're close
      for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) { const th = r / rows * Math.PI, ph = k / cols * TAU, u = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; id.push(this.vert(P(...u), N(...u), c)); }
      const w = cols + 1;
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const a = r * w + k; if (r) this.tri(id[a], id[a + 1], id[a + w + 1]); if (r < rows - 1) this.tri(id[a], id[a + w + 1], id[a + w]); }
    } else if (kind === 'prism') { // a roof: flat underneath, with the ridge running front to back
      const [a, b, e, f, g, i] = [P(-1, -1, -1), P(1, -1, -1), P(0, 1, -1), P(-1, -1, 1), P(1, -1, 1), P(0, 1, 1)];
      this.face([a, e, b], c); this.face([g, i, f], c); this.face([f, i, e, a], c); this.face([b, e, i, g], c); this.face([a, b, g, f], c);
    } else if (kind === 'wedge') { // a ramp: climbs from the back (-z) to the front (+z)
      const [a, b, e, f, g, i] = [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), P(1, 1, 1), P(-1, 1, 1)];
      this.face([a, i, g, b], c); this.face([e, g, i, f], c); this.face([a, b, e, f], c); this.face([b, g, e], c); this.face([a, f, i], c);
    } else if (kind === 'stair') { // the same, with steps: your feet follow the slope through the middle of them
      const n = Math.max(2, Math.round(s[1] / .46)); let y0 = -1;
      for (let k = 0; k < n; k++) { const y = -1 + (k + .5) / n * 2, z = -1 + k / n * 2, z1 = z + 2 / n; this.face([P(-1, y0, z), P(-1, y, z), P(1, y, z), P(1, y0, z)], c); this.face([P(-1, y, z), P(-1, y, z1), P(1, y, z1), P(1, y, z)], c); this.face([P(1, -1, z), P(1, y, z), P(1, y, z1), P(1, -1, z1)], c); this.face([P(-1, -1, z1), P(-1, y, z1), P(-1, y, z), P(-1, -1, z)], c); y0 = y; }
      this.face([P(1, -1, 1), P(1, y0, 1), P(-1, y0, 1), P(-1, -1, 1)], c);
    }
  }
  ball(o, rad, yaw, col) { this.shape('ball', o, qeuler(0, yaw, 0), mul(rad, 2), col); }
}

/* ---------------- drawing (WebGL 2) ----------------
   The programs themselves are in shaders.js. */
const SUN = norm([0.384, 0.743, -0.548]);         // the project's light: rotation 48, -35, 0
const FOG = [0.68, 0.8, 0.92];
/* The time of day. sun: where the light comes from. light, up, down: its colour, the sky's glow from above and the ground's from below.
   far, warm, top: the sky away from the sun, toward it (west says which way that is), and overhead. disc: the sun you can see. moon: where the moon is. night: 0 to 1. haze: mist in the low places. */
const DAYLIGHT = { sun: SUN, light: [1.12, 1.04, .88], up: [.3, .36, .47], down: [.2, .215, .2], far: FOG, warm: FOG, top: [.25, .52, .86], west: [.384, -.548], disc: SUN, moon: [0, -1, 0], night: 0, glow: .3, rim: .16 };

/* The colour round the edge of a wobbler: a brighter version of its team's */
const EDGE = new Map();
const CLEAR = { start: 110, range: 430, max: .88, sky: 0 }; // an ordinary day: how the haze builds up with distance
/* Which of the graphics chip's sockets each picture is plugged into. From 9 up they're for the finishing touches. */
const SLOT = { uShadow: 0, uTex: 1, uShore: 1, uHigh: 2, uFar: 3, uNoise: 4, uPaint: 5, uMirror: 6, uLand: 7, uRipple: 8, uVol: 15 };
const ISLE = 230; // how much of the island the big shadow picture covers, from the middle out

class Renderer {
  constructor(canvas, look = 'epic') {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2.');
    this.canvas = canvas; this.quality = 1; this.level = 3; this.sets = {}; this.setLook(look);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); // Unity's winding
    this.day = DAYLIGHT; this.bloom = true; this.punch = 0; this.grey = 1;
    this.shadowSize = 2048; this.near = this.shadowMap(gl.DEPTH_COMPONENT24); this.shadowTex = this.near.tex; this.far = { maps: null, now: 0 };
    this.dyn = this.mesh(new Float32Array(9 * 6144), null, gl.DYNAMIC_DRAW); this.bare = gl.createVertexArray();
    const q = [[-.5, -.5], [-.5, .5], [.5, .5], [.5, -.5]].flatMap(([x, y]) => [x, y, 0, x + .5, .5 - y, 0, 0, 0, 0]);
    this.quad = this.mesh(new Float32Array(q), [0, 1, 2, 0, 2, 3]);
    this.IDENT = m4([0, 0, 0], [0, 0, 0, 1]); this.shades = []; this.chores = []; { const t = this.noShade = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + SLOT.uVol); gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0); } [this.noiseTex, this.rippleTex] = Maps.noise(this);
  }

  /* ---------------- programs ---------------- */
  /* Makes every program for one look, all at once so the phone can work on them side by side. Kept, so changing back is instant. */
  id_(key, lite) { return key + (LOOKS[key].n ? ['', '-', '='][+lite] : ''); }
  /* Gets a look's programs going without waiting for them, so changing to it later is quick. */
  begin(key, lite) {
    const id = this.id_(key, lite); this.soon = this.soon || {}; if (this.sets[id] || this.soon[id]) return; const gl = this.gl, src = shadersFor(key, lite), made = this.soon[id] = [];
    for (const name in src) { const p = gl.createProgram(), parts = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((type, k) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + src[name][k]); gl.compileShader(s); gl.attachShader(p, s); return s; }); ['aP', 'aN', 'aC', 'aI', 'aW'].forEach((a, k) => gl.bindAttribLocation(p, k, a)); gl.linkProgram(p); made.push([name, p, parts]); }
  }
  /* Are they done? (A browser that can't say gets the benefit of the doubt.) */
  done(key, lite) { const id = this.id_(key, lite), made = this.soon && this.soon[id], x = this.along === undefined ? this.along = this.gl.getExtension('KHR_parallel_shader_compile') : this.along; return this.sets[id] ? true : !made ? false : !x || made.every(([, p]) => this.gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)); }
  programs(key, lite) {
    const id = this.id_(key, lite); if (this.sets[id]) return this.sets[id]; this.begin(key, lite); const gl = this.gl, made = this.soon[id], set = this.sets[id] = {}; delete this.soon[id];
    for (const [name, p, parts] of made) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${key} ${name}: ${parts.map(s => gl.getShaderInfoLog(s) || '').join('\n')} ${gl.getProgramInfoLog(p)}`);
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let k = 0; k < n; k++) { const nm = gl.getActiveUniform(p, k).name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, nm); }
      gl.useProgram(p); for (const nm in SLOT) if (u[nm]) gl.uniform1i(u[nm], SLOT[nm]); set[name] = { p, u };
    }
    this.cur = null; return set;
  }
  setLook(key = this.look) { this.look = LOOKS[key] ? key : 'epic'; this.kind = LOOKS[this.look]; this.progs = this.programs(this.look, this.vr ? 2 : this.level < 2 ? 1 : 0); this.cur = null; }
  /* How many extras: 3 is everything, 1 is the least. */
  setLevel(n) { const lite = this.level < 2; this.level = n; if (lite !== (n < 2)) this.setLook(); }
  /* Does something in the plain look, for the map and the pictures in the store. */
  plainly(f) { const was = this.look; this.setLook('off'); try { return f(); } finally { this.setLook(was); } }
  use(name) { const s = this.progs[name]; if (this.cur !== s) { this.gl.useProgram(s.p); this.cur = s; } return s.u; }

  /* ---------------- meshes and pictures ---------------- */
  /* data: 9 floats a corner (position, normal, colour). skin: {bi, bw} for characters. */
  mesh(data, index, usage, skin) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 36, k * 12); }
    if (skin) {
      for (const [slot, arr] of [[3, skin.bi], [4, skin.bw]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(slot);
        if (slot === 3) gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 0, 0); else gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      }
    }
    const ibo = index ? gl.createBuffer() : null; if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW); }
    gl.bindVertexArray(null);
    return { vao, vbo, ibo, n: index ? index.length : 0 };
  }
  geo(g) {
    const m = g.fine ? this.squeeze(g) : this.mesh(new Float32Array(g.v), g.i), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let k = 0; k < g.v.length; k += 9) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], g.v[k + a]); hi[a] = Math.max(hi[a], g.v[k + a]); }
    m.c = mix3(lo, hi, .5); m.r = len(sub(hi, lo)) / 2; m.top = hi[1]; if (g.parts) m.parts = g.parts; if (g.fine) { m.fine = true; m.triangles = g.i.length / 3; } return m; // a ball around it, to skip what can't be seen
  }
  /* Things from the workshop have a lot of corners, so each one is squeezed: 20 bytes instead of 36. Colours go up to 3, for things that glow. */
  squeeze(g) {
    const gl = this.gl, v = g.v, n = v.length / 9, b = new ArrayBuffer(n * 20), F = new Float32Array(b), I = new Int8Array(b), U = new Uint32Array(b), q = c => Math.max(0, Math.min(1023, Math.round(c * 341))); for (let k = 0; k < n; k++) { const o = k * 9; F[k * 5] = v[o]; F[k * 5 + 1] = v[o + 1]; F[k * 5 + 2] = v[o + 2]; for (let a = 0; a < 3; a++) I[k * 20 + 12 + a] = Math.round(v[o + 3 + a] * 127); U[k * 5 + 4] = (q(v[o + 6]) | q(v[o + 7]) << 10 | q(v[o + 8]) << 20) >>> 0; }
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); for (let k = 0; k < 3; k++) gl.enableVertexAttribArray(k); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_INT_2_10_10_10_REV, true, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); const tiny = n < 65536; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tiny ? new Uint16Array(g.i) : new Uint32Array(g.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vbo, n: g.i.length, kind: tiny ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
  }
  /* The good versions of a model get made when there's a moment, one at a time, so nothing has to wait for them. m: the far-off one. shape(rough) makes the others. */
  later(m, shape, more) { m.jobs = [() => { m.mid = this.geo(shape(1)); m.mid.shade = m.shade; }, () => { const g = shape(0); m.full = this.geo(g); m.shade = m.mid.shade = m.full.shade = g.shade || (g.solids.length ? new ShadeMap(g.solids) : null); if (more) more(g, m); }]; this.chores.push(m); return m; }
  /* Trees and rocks near you get swapped for careful ones, made one at a time while you walk up to them, and thrown away again once you've left. */
  garden(scene, e) {
    const D = this.gardenD = this.vr ? 22 : this.level < 2 ? 26 : 38, gl = this.gl; let next = null; for (const o of scene.solids) { if (!o.careful) continue;
      if (!o.lo) { o.lo = [1e9, 1e9]; o.hi = [-1e9, -1e9]; for (const s of o.careful) for (const k of [0, 1]) { o.lo[k] = Math.min(o.lo[k], s.p[k * 2] - 1.5); o.hi[k] = Math.max(o.hi[k], s.p[k * 2] + 1.5); } }
      o.d = Math.hypot(Math.max(o.lo[0] - e[0], 0, e[0] - o.hi[0]), Math.max(o.lo[1] - e[2], 0, e[2] - o.hi[1]), Math.max(0, e[1] - o.mesh.top - 6));
      if (o.near) { if (o.d > D + 45) { gl.deleteVertexArray(o.near.vao); gl.deleteBuffer(o.near.vbo); gl.deleteBuffer(o.near.ibo); o.near = null; } } else if (o.d < D + 28) { if (!o.work) { const g = new Geo(), W = o.work = { little: true, jobs: o.careful.map(s => () => growOne(g, s)) }; W.jobs.push(() => { o.near = this.geo(g); o.work = null; }); this.chores.push(W); } if (!next || o.d < next.d) next = o; }
    }
    if (next) this.hurry(next.work); // the closest one first
  }
  /* Somebody's looking right at it */
  hurry(m) { const k = this.chores.indexOf(m); if (k > 0) { this.chores.splice(k, 1); this.chores.unshift(m); } }
  finish_(m) { if (!m.jobs) return; while (m.jobs.length) m.jobs.shift()(); m.jobs = null; const k = this.chores.indexOf(m); if (k >= 0) this.chores.splice(k, 1); }
  /* A few milliseconds of that work: one model, then shade maps with whatever time is left */
  tend(ms) {
    const t0 = performance.now(), end = t0 + ms; if (this.chores.length && (this.chores[0].little || (this.odd_ = !this.odd_))) do { const m = this.chores[0]; m.jobs.shift()(); if (!m.jobs.length) { m.jobs = null; this.chores.shift(); } } while (this.chores.length && this.chores[0].little && performance.now() - t0 < ms * .5);
    while (this.shades.length && performance.now() < end) { const s = this.shades[0]; if (!s.tex) { s.job = s.job || s.work(this.gl); s.job.next(); } if (s.tex) { s.job = null; this.shades.shift(); } }
  }
  /* One that can't wait, for the small pictures */
  now_(m) { this.finish_(m); const s = m.shade; if (!s || s.tex) return; s.job = s.job || s.work(this.gl); while (!s.tex) s.job.next(); s.job = null; }
  /* Changes part of a mesh that's already with the graphics chip. from: which number to start at. */
  patch(mesh, from, data) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, data); }
  /* Lots of loose boxes in one go: { p, q, s: size, c }. Used for flying bits of wall. */
  boxes(list) {
    const most = 160, d = this.heapData || (this.heapData = new Float32Array(most * 216)); let o = 0; list = list.slice(-most);
    if (!this.heap) { const index = []; for (let k = 0; k < most * 6; k++) index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); this.heap = this.mesh(d, index, this.gl.DYNAMIC_DRAW); }
    for (const b of list) { const A = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => qrot(b.q, v)); for (let ax = 0; ax < 3; ax++) for (const e of [1, -1]) { const N = A[ax], U = A[(ax + 1) % 3], V = A[(ax + 2) % 3], h = b.s[ax] / 2 * e, w = b.s[(ax + 1) % 3] / 2, l = b.s[(ax + 2) % 3] / 2 * e; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let k = 0; k < 3; k++) { d[o + k] = b.p[k] + N[k] * h + U[k] * w * i + V[k] * l * j; d[o + 3 + k] = N[k] * e; d[o + 6 + k] = b.c[k]; } o += 9; } } }
    this.patch(this.heap, 0, d.subarray(0, o)); return { vao: this.heap.vao, n: list.length * 36 };
  }
  /* A picture made with 2D drawing, used for signs and buttons in the headset. */
  texture(canvas, tex) {
    const gl = this.gl, t = tex || gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0); return t;
  }
  /* A square picture from numbers: four bytes a dot. */
  picture(data, n, { repeat = false, mips = false } = {}) {
    const gl = this.gl, t = gl.createTexture(), side = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, side], [gl.TEXTURE_WRAP_T, side]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); return t;
  }
  shadowMap(format) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, format, this.shadowSize, this.shadowSize);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); return { tex, fb };
  }

  /* A little picture taken from somewhere else in the world, for the screen on a periscope. */
  lens(scene, time, p, q, fov = 34, size = 256) {
    const gl = this.gl; if (!this.lensFb) { this.lensTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.lensTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
      this.lensFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.lensFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.lensTex, 0); const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.lensFb); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); const near = .08, far = 500, f = 1 / Math.tan(fov * DEG / 2), kept = this.vp;
    this.view({ ...scene, panels: [], simple: true, lines: scene.lines.filter(l => !l.beam) }, time, p, q, new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (far - near), 1, 0, 0, -2 * far * near / (far - near), 0]), 0, 0, size, size); this.vp = kept; this.solid(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return this.lensTex;
  }

  /* Every picture's fourth channel holds what shines. Before a picture is used as a picture, fill that back in. */
  solid() { const gl = this.gl; gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true); }

  resize() {
    const c = this.canvas, r = Math.min(window.devicePixelRatio || 1, 2) * this.quality;
    const w = Math.max(1, Math.round(c.clientWidth * r)), h = Math.max(1, Math.round(c.clientHeight * r));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }

  /* ---------------- the finishing touches ---------------- */
  /* Somewhere to draw before them: the picture itself, small copies for the glow and the rays, and what the sea reflects. */
  stage(W, H) {
    const gl = this.gl, ink = !!this.kind.edges; let S = this.post; if (S && S.W === W && S.H === H && S.ink === ink) return S; if (S) S.free();
    const made = [], keep = (kind, x) => { made.push([kind, x]); return x; }, target = (w, h, deep) => {
      const tex = keep('Texture', gl.createTexture()), fb = keep('Framebuffer', gl.createFramebuffer()); w = Math.max(1, w | 0); h = Math.max(1, h | 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (deep) { const d = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { tex, fb, w, h }; };
    const many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), fb = keep('Framebuffer', gl.createFramebuffer()), part = (format, spot) => { const r = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, r); };
    part(gl.RGBA8, gl.COLOR_ATTACHMENT0); if (ink) part(gl.RGBA8, gl.COLOR_ATTACHMENT1); part(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    S = this.post = { W, H, fb, ink, whole: target(W, H), face: ink ? target(W, H) : null, near: [target(W / 4, H / 4), target(W / 4, H / 4)], wide: [target(W / 10, H / 10), target(W / 10, H / 10)], ray: this.progs.rays ? [target(W / 4, H / 4), target(W / 4, H / 4)] : null, glass: null, target, free() { for (const [k, x] of made) gl['delete' + k](x); } };
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!ok) { S.free(); this.post = null; this.bloom = false; } return this.post;
  }
  /* Draws one full rectangle with a program. to: where, or null for the screen. textures: name -> texture. */
  pass(name, to, textures, set) {
    const gl = this.gl, u = this.use(name); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : this.canvas.width, to ? to.h : this.canvas.height); let k = 9;
    for (const n in textures) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, textures[n]); gl.uniform1i(u[n], k++); } if (set) set(u); gl.bindVertexArray(this.bare); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  finish(S, time) {
    const gl = this.gl, copy = (spot, to) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.fb); gl.readBuffer(spot); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb); gl.blitFramebuffer(0, 0, S.W, S.H, 0, 0, S.W, S.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
    copy(gl.COLOR_ATTACHMENT0, S.whole); if (S.ink) copy(gl.COLOR_ATTACHMENT1, S.face); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, S.ink ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT] : [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); const [a, b] = S.near, [c, d] = S.wide, blur = (from, to, x, y) => this.pass('blur', to, { uTex: from.tex }, u => gl.uniform2f(u.uOne, x / from.w, y / from.h));
    this.pass('bright', a, { uTex: S.whole.tex }, u => gl.uniform2f(u.uOne, 2 / S.W, 2 / S.H)); blur(a, b, 1, 0); blur(b, a, 0, 1); blur(a, c, 1.5, 0); blur(c, d, 0, 1); blur(d, c, 1.6, 0); blur(c, d, 0, 1.6);
    const ray = S.ray && this.level > 1 ? this.rays(S) : [0, 0, 0, 0], pics = { uTex: S.whole.tex, uA: a.tex, uB: d.tex }; if (S.ink) pics.uN = S.face.tex; if (S.ray) pics.uR = S.ray[1].tex;
    this.pass('finish', null, pics, u => { gl.uniform1f(u.uPunch, this.punch); gl.uniform1f(u.uGrey, this.grey); const k = S.W / S.H; gl.uniform2f(u.uShape, k > 1 ? 1 : k * 1.25, k > 1 ? 1 / Math.min(k, 1.6) : 1); gl.uniform2f(u.uOne, 1 / S.W, 1 / S.H); gl.uniform4fv(u.uRay, ray); gl.uniform1f(u.uT, time); });
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
  }
  /* Rays of light: whatever is bright round the sun gets smeared away from it, and anything in front leaves a gap. */
  rays(S) {
    const gl = this.gl, day = this.day, d = day.disc, vp = this.vp, w = vp[3] * d[0] + vp[7] * d[1] + vp[11] * d[2]; if (w <= .05 || d[1] < -.06) return [0, 0, 0, 0];
    const x = (vp[0] * d[0] + vp[4] * d[1] + vp[8] * d[2]) / w * .5 + .5, y = (vp[1] * d[0] + vp[5] * d[1] + vp[9] * d[2]) / w * .5 + .5, off = Math.max(0, Math.abs(x - .5) - .5, Math.abs(y - .5) - .5), k = sat(1 - off / .3) * (1 - day.night) * mix(1, .5, sat(d[1] * 2)); if (k < .02) return [0, 0, 0, 0];
    this.pass('rays', S.ray[0], { uTex: S.whole.tex }, u => { gl.uniform2f(u.uTo, x, y); gl.uniform1f(u.uStep, .075); gl.uniform1f(u.uFirst, 1); }); this.pass('rays', S.ray[1], { uTex: S.ray[0].tex }, u => { gl.uniform2f(u.uTo, x, y); gl.uniform1f(u.uStep, .0066); gl.uniform1f(u.uFirst, 0); });
    const l = Math.max(...day.light, .01); return [...mix3(day.light.map(v => v / l), [1, 1, 1], .3), k * .95];
  }

  /* A normal screen: one view that fills the canvas. */
  draw(scene, time) {
    const gl = this.gl, { cam } = scene;
    if (gl.isContextLost()) return;
    this.resize();
    const W = this.canvas.width, H = this.canvas.height, near = .05, far = 1100, fy = 1 / Math.tan(cam.fov * DEG / 2), fx = fy * H / W, proj = new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (far + near) / (far - near), 1, 0, 0, -2 * far * near / (far - near), 0]);
    this.shadows(scene, time); if (scene.lens) scene.lens(); const S = this.bloom ? this.stage(W, H) : null; if (S) this.mirror(scene, time, cam.p, cam.q, proj, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, S ? S.fb : null); this.inked = !!(S && S.ink); if (this.inked) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    this.view(scene, time, cam.p, cam.q, proj, 0, 0, W, H); this.inked = false; if (S) this.finish(S, time);
  }

  /* The island photographed from straight above, as a 2D canvas. span: how many metres across. */
  aerial(solids, span, size) { return this.plainly(() => {
    const gl = this.gl, was = this.vp, tex = gl.createTexture(), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size); gl.activeTexture(gl.TEXTURE0);
    const scene = { solids, skins: [], lines: [], dots: [], focus: [0, 0, 0], shadowRadius: span * .56, plain: true, day: DAYLIGHT, fog: { ...CLEAR, start: 5000 } }, near = 20, far = 420, k = 2 / span; this.shadows(scene, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.viewport(0, 0, size, size); gl.clearColor(.2, .5, .74, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); this.view(scene, 0, [0, 300, 0], qlook([0, -1, 0], [0, 0, 1]), new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, 2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]), 0, 0, size, size);
    this.solid(); const px = new Uint8Array(size * size * 4), c = document.createElement('canvas'); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(depth); gl.deleteTexture(tex); this.vp = was;
    c.width = c.height = size; const g = c.getContext('2d'), img = g.createImageData(size, size); for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); g.putImageData(img, 0, 0); return c;
  }); }
  /* A small picture of something on its own, copied into a 2D canvas. */
  snapshot(canvas, { cam, solids, skins }) { for (const o of solids) this.now_(o.mesh); this.plainly(() => {
    const gl = this.gl, S = Math.min(canvas.width, this.canvas.width, this.canvas.height), near = .05, far = 60, f = 1 / Math.tan(cam.fov * DEG / 2), scene = { solids, skins, lines: [], dots: [], focus: [0, 0, 0], shadowRadius: 3, plain: true, day: DAYLIGHT };
    this.shadows(scene, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, S, S); gl.viewport(0, 0, S, S); gl.clearColor(.85, .9, .98, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    this.view(scene, 0, cam.p, qlook(sub(cam.at, cam.p)), new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (far - near), 1, 0, 0, -2 * far * near / (far - near), 0]), 0, 0, S, S); gl.disable(gl.SCISSOR_TEST);
    canvas.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - S, S, S, 0, 0, canvas.width, canvas.height);
  }); }

  /* ---------------- shadows ---------------- */
  /* A square of ground c metres round the middle, seen from the sun. */
  fromSun(sun, focus, R, D) {
    const lz = mul(sun, -1), lx = norm(cross([0, 1, 0], lz)), ly = cross(lz, lx), texel = 2 * R / this.shadowSize, snap = v => Math.round(v / texel) * texel; // moved in whole texels so edges don't shimmer
    const c = add(add(mul(lx, snap(dot(focus, lx))), mul(ly, snap(dot(focus, ly)))), mul(lz, dot(focus, lz))), svp = m4mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, 1 / D, 0, 0, 0, 0, 1]), viewMatrix(c, lx, ly, lz));
    return { c, lx, ly, svp, sh: m4mul(new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]), svp) };
  }
  /* scene: { solids:[{mesh,m,tint,flash,noShadow}], skins:[{mesh,bones,team,flash,shade}], still: the part of solids that never moves, sea, zone:{c,r}, dots:[], lines:[], panels:[], lights:[{p,r,c}], push:[{p,r}], day, focus, shadowRadius } */
  shadows(scene, time) {
    if (!scene.plain) { this.garden(scene, scene.head || (scene.cam ? scene.cam.p : scene.focus)); if (this.shades.length || this.chores.length) this.tend(this.vr ? 1.3 : 3); } const gl = this.gl, R = scene.shadowRadius || 30, day = scene.day || this.day, { c, lx, ly, svp, sh } = this.fromSun(day.sun, scene.focus, R, 110); this.sh = sh;
    const start = fb => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0 + SLOT.uNoise); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); gl.activeTexture(gl.TEXTURE0); };
    start(this.near.fb); gl.clear(gl.DEPTH_BUFFER_BIT);
    let u = this.use('solidDepth'); gl.uniformMatrix4fv(u.uVP, false, svp); gl.uniform1f(u.uT, time);
    for (const o of scene.solids) {
      if (o.noShadow) continue;
      if (o.m && o.mesh.c) { const d = [o.m[12] - c[0], o.m[13] - c[1], o.m[14] - c[2]], far = R + (len(o.mesh.c) + o.mesh.r) * 2; if (Math.abs(dot(d, lx)) > far || Math.abs(dot(d, ly)) > far) continue; }
      if (!o.m && o.mesh.c) { const d = sub(o.mesh.c, c); if (Math.abs(dot(d, lx)) > R + o.mesh.r || Math.abs(dot(d, ly)) > R + o.mesh.r) continue; }
      gl.uniformMatrix4fv(u.uM, false, o.m || this.IDENT); if (o.mesh.parts && !(o.near && !o.hard && o.d < 12)) this.go(o.mesh, o.mesh.parts[this.vr ? 5 : 6]); else this.go(o.near && !o.hard && o.d < 12 ? o.near : o.mesh.r > .8 && o.mesh.r < 2.2 && o.mesh.mid || o.mesh); // the tiniest bits don't need a shadow
    }
    u = this.use('skinDepth'); gl.uniformMatrix4fv(u.uVP, false, svp);
    for (const o of scene.skins) { gl.uniformMatrix4fv(u.uB, false, o.shade || o.bones); this.go(o.mesh); }

    /* And the whole island's, for everything further off. It's drawn a few meshes at a time into a spare picture and swapped in when that's done, so it never holds a frame up. */
    const F = this.far; if (scene.still && this.kind.n) {
      if (!F.maps) F.maps = [this.shadowMap(gl.DEPTH_COMPONENT16), this.shadowMap(gl.DEPTH_COMPONENT16)];
      if (!F.work && (!F.sun || dot(F.sun, day.sun) < .99999 || this.smashed)) { this.smashed = false; F.work = { ...this.fromSun(day.sun, [0, 5, -8], ISLE, 300), sun: [...day.sun], k: 0, fresh: true }; }
      const W = F.work; if (W) {
        const all = !F.sun || dot(F.sun, W.sun) < .995, list = scene.still; start(F.maps[1 - F.now].fb); if (W.fresh) { gl.clear(gl.DEPTH_BUFFER_BIT); W.fresh = false; }
        u = this.use('solidDepth'); gl.uniformMatrix4fv(u.uVP, false, W.svp); gl.uniform1f(u.uT, time); gl.uniformMatrix4fv(u.uM, false, this.IDENT); let some = all ? 1e9 : 9; for (; W.k < list.length && some > 0; W.k++) if (!list[W.k].noShadow) { const w = list[W.k].mesh; this.go(w, w.parts ? w.parts[3] : w.n); some--; }
        if (W.k >= list.length) { F.now = 1 - F.now; F.sun = W.sun; F.sh = W.sh; F.work = null; }
      }
    }
    gl.enable(gl.CULL_FACE);
  }

  /* ---------------- one eye ---------------- */
  /* Which things are in the picture at all? */
  frustum(vp) {
    const planes = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([r, e]) => { const q = [0, 1, 2, 3].map(k => vp[k * 4 + 3] + e * vp[k * 4 + r]), l = Math.hypot(q[0], q[1], q[2]); return q.map(v => v / l); });
    return (m, M) => {
      let c = m.c, r = m.r; if (M) { c = [0, 1, 2].map(a => M[a] * m.c[0] + M[4 + a] * m.c[1] + M[8 + a] * m.c[2] + M[12 + a]); r *= Math.max(Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6]), Math.hypot(M[8], M[9], M[10])); }
      for (const q of planes) if (q[0] * c[0] + q[1] * c[1] + q[2] * c[2] + q[3] < -r) return false; return true; };
  }
  /* Everything about the light that the programs need to know, for one eye. */
  light(scene, time, eye, vp) {
    const gl = this.gl, haze = scene.fog || CLEAR, day = scene.day || this.day, far_ = haze.c || day.far, warm = haze.c || day.warm, isle = !!(scene.sea && this.maps), F = this.far, on = isle && F.sh ? 1 : 0;
    // The four lights that matter most from here
    const lamps = (scene.lights || []).map(l => { const d = sub(l.p, eye); return { l, k: Math.max(...l.c) * l.r * l.r / (dot(d, d) + 30) }; }).sort((a, b) => b.k - a.k).slice(0, 4).filter(q => q.k > .02), lp = new Float32Array(16), lc = new Float32Array(12); lamps.forEach(({ l }, k) => { lp.set([...l.p, l.r], k * 4); lc.set(l.c, k * 3); });
    const west = Math.hypot(day.west[0], day.west[1]) || 1, skyward = k => { gl.uniform3fv(k.uFogC, far_); gl.uniform3fv(k.uFogW, warm); gl.uniform3fv(k.uTop, day.top); gl.uniform2f(k.uWest, day.west[0] / west, day.west[1] / west); gl.uniform3fv(k.uDisc, day.disc); gl.uniform1f(k.uNight, day.night); gl.uniform1f(k.uT, time); };
    const plug = (slot, tex) => { gl.activeTexture(gl.TEXTURE0 + SLOT[slot]); gl.bindTexture(gl.TEXTURE_2D, tex); }; plug('uShadow', this.near.tex); plug('uNoise', this.noiseTex); plug('uRipple', this.rippleTex); if (this.maps) { plug('uHigh', this.maps.high); plug('uPaint', this.maps.paint); } if (F.maps) plug('uFar', F.maps[F.now].tex); else plug('uFar', this.near.tex); gl.activeTexture(gl.TEXTURE0);
    const common = k => { gl.uniformMatrix4fv(k.uVP, false, vp); gl.uniformMatrix4fv(k.uSh, false, this.sh); gl.uniform3fv(k.uEye, eye); skyward(k); gl.uniform3f(k.uFog, haze.start, haze.range, haze.max); gl.uniform1f(k.uShadowOn, 1);
      gl.uniform3fv(k.uSun, day.sun); gl.uniform3fv(k.uSunC, day.light); gl.uniform3fv(k.uUp, day.up); gl.uniform3fv(k.uDown, day.down); gl.uniform1f(k.uGlow, day.glow); gl.uniform1i(k.uLn, lamps.length); gl.uniform4fv(k.uLp, lp); gl.uniform3fv(k.uLc, lc);
      gl.uniform1f(k.uFarOn, on); if (on) gl.uniformMatrix4fv(k.uFh, false, F.sh); gl.uniform1f(k.uIsle, isle ? 1 : 0); gl.uniform1f(k.uHaze_, isle && !haze.c ? day.haze || 0 : 0); if (this.maps) gl.uniform3fv(k.uMap, this.maps.at); };
    return { day, haze, far_, common, skyward };
  }
  /* Things from the workshop. The further off they are (the fewer dots they cover), the simpler they get. */
  crafted(list, common, seen, eye, px) {
    const gl = this.gl, u = this.use('fine'), [low, high] = this.vr ? [60, 210] : [36, 130]; common(u); gl.activeTexture(gl.TEXTURE0 + SLOT.uVol); let bound = null;
    for (const o of list) {
      if (!seen(o.mesh, o.m)) continue; const M = o.m || this.IDENT, c = o.mesh.c, s = Math.max(Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6])), d = Math.max(.05, Math.hypot(M[0] * c[0] + M[4] * c[1] + M[8] * c[2] + M[12] - eye[0], M[1] * c[0] + M[5] * c[1] + M[9] * c[2] + M[13] - eye[1], M[2] * c[0] + M[6] * c[1] + M[10] * c[2] + M[14] - eye[2])), size = (o.mesh.size || o.mesh.r) * s / d * px;
      const F = o.mesh, mesh = size < low ? F : size < high ? F.mid || F : F.full || F.mid || F, hurry = size > low && F.jobs && !F.soon && (F.soon = true, this.hurry(F)), S = o.mesh.shade, on = S && S.tex && size > 26, ask = S && !S.asked && size > 60 && (S.asked = this.shades.push(S)), T = on ? S.tex : this.noShade; if (T !== bound) { gl.bindTexture(gl.TEXTURE_3D, T); bound = T; }
      if (on) { gl.uniform3fv(u.uVolO, S.lo); gl.uniform3f(u.uVolS, 1 / (S.n[0] * S.h), 1 / (S.n[1] * S.h), 1 / (S.n[2] * S.h)); } gl.uniform4f(u.uFine, on ? 1 : 0, sat((size - 24) / 90), S ? S.h : .005, S ? S.scale : 1); gl.uniform1f(u.uGrain, S ? S.grain === 1 ? 1 : S.grain === 0 ? 2 : 0 : 0);
      gl.uniformMatrix4fv(u.uM, false, M); gl.uniform3fv(u.uTint, o.tint || [1, 1, 1]); gl.uniform1f(u.uFlash, o.flash || 0); this.go(mesh);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  /* What the sea reflects: the island again, upside down and smaller. Only when there was sea to see last time. */
  mirror(scene, time, eye, turn, proj, S) {
    const gl = this.gl; S.shown = false; if ((!this.vr && this.level < 3) || !scene.sea || !this.progs.mirror || this.kind.n === 4 || eye[1] < SEA + .15) return;
    if (this.asked && gl.getQueryParameter(this.asked, gl.QUERY_RESULT_AVAILABLE)) { this.seaSeen = gl.getQueryParameter(this.asked, gl.QUERY_RESULT); this.asked = null; } if (this.seaSeen === 0 || this.seaSeen === false) return;
    if (!S.glass) { S.glass = S.pond ? S.target(S.pond, S.pond, true) : S.target(S.W / 2, S.H / 2, true); gl.activeTexture(gl.TEXTURE0); } const E = [eye[0], 2 * SEA - eye[1], eye[2]], X = qrot(turn, [1, 0, 0]), Y = qrot(turn, [0, 1, 0]), Z = qrot(turn, [0, 0, 1]);
    const vp = m4mul(m4mul(proj, viewMatrix(eye, X, Y, Z)), new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * SEA, 0, 1])), seen = this.frustum(vp); // the world flipped over at the water line
    const a = .05; vp[2] = -vp[3]; vp[6] = a - vp[7]; vp[10] = -vp[11]; vp[14] = -a * (SEA - .04) - vp[15]; // and nothing that's under water
    gl.activeTexture(gl.TEXTURE0 + SLOT.uMirror); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, S.glass.fb); gl.viewport(0, 0, S.glass.w, S.glass.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.frontFace(gl.CCW);
    const px = proj[5] * S.glass.h / 2, { common } = this.light(scene, time, E, vp); let u = this.use('mirror'); common(u);
    const away = (x, z) => Math.hypot(x - E[0], z - E[2]); for (const o of scene.solids) { if (this.vr && o.m && (o.mesh.r < 1.4 || away(o.m[12], o.m[14]) > 70)) continue; if (o.mesh.top !== undefined && !o.m && o.mesh.top < SEA + .2 || (o.mesh.c && !seen(o.mesh, o.m))) continue; gl.uniformMatrix4fv(u.uM, false, o.m || this.IDENT); gl.uniform3fv(u.uTint, o.mesh.fine ? mul(o.tint || [1, 1, 1], 3) : o.tint || [1, 1, 1]); gl.uniform1f(u.uFlash, o.flash || 0); this.go(o.mesh, this.vr && o.mesh.parts ? o.mesh.parts[2] : this.part(o.mesh, E, px)); } // a headset mirrors the big shapes only: the waves hide the rest
    u = this.use('mirrorSkin'); common(u); for (const o of scene.skins) { if (this.vr && away(o.bones[4] + o.bones[12], o.bones[6] + o.bones[14]) > 25) continue; gl.uniformMatrix4fv(u.uB, false, o.bones); gl.uniform3fv(u.uTeam, o.team); this.go(o.mesh); }
    gl.frontFace(gl.CW); gl.bindFramebuffer(gl.FRAMEBUFFER, null); S.shown = true;
  }
  /* One eye: where it is, how it's turned, and its lens. */
  view(scene, time, eye, turn, proj, x, y, W, H) {
    const gl = this.gl, X = qrot(turn, [1, 0, 0]), Y = qrot(turn, [0, 1, 0]), Z = qrot(turn, [0, 0, 1]), vp = this.vp = m4mul(proj, viewMatrix(eye, X, Y, Z)), seen = this.frustum(vp), { day, haze, far_, common, skyward } = this.light(scene, time, eye, vp), px = proj[5] * H / 2, full = this.kind.n > 0; gl.viewport(x, y, W, H);
    let u = this.use('skin'); common(u); gl.uniform3f(u.uTint, 1, 1, 1); gl.uniform1f(u.uRim, day.rim);
    for (const o of scene.skins) { gl.uniformMatrix4fv(u.uB, false, o.bones); gl.uniform3fv(u.uTeam, o.team); gl.uniform3fv(u.uEdge, o.edge || EDGE.get(o.team) || o.team); gl.uniform1f(u.uFlash, o.flash || 0); this.go(o.mesh); }
    if (this.progs.hull && !this.inked && !scene.simple && this.kind.n !== 4) { u = this.use('hull'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, eye); gl.cullFace(gl.FRONT); for (const o of scene.skins) { gl.uniformMatrix4fv(u.uB, false, o.bones); this.go(o.mesh); } gl.cullFace(gl.BACK); }
    u = this.use('solid'); common(u);
    const made = []; for (const o of scene.solids) { if (o.mesh.fine) { made.push(o); continue; } if (o.mesh.c && !seen(o.mesh, o.m)) continue; gl.uniformMatrix4fv(u.uM, false, o.m || this.IDENT); gl.uniform3fv(u.uTint, o.tint || [1, 1, 1]); gl.uniform1f(u.uFlash, o.flash || 0); gl.uniform1f(u.uStill, o.m || !o.mesh.c ? 0 : 1); if (o.near && o.d < this.gardenD * (o.hard ? .75 : 1)) this.go(o.near); else this.go(o.mesh, scene.plain ? o.mesh.n : this.part(o.mesh, eye, px)); }
    if (made.length) this.crafted(made, common, seen, eye, px);
    if (scene.sea && full && this.maps && !scene.simple && this.level > 0) this.grass(scene, common, scene.head || eye, Z);
    if (scene.sea) { u = this.use('sea'); common(u); gl.uniform1f(u.uSpan, this.shoreSpan || 1); const S = this.vr ? this.pair : this.post, glass = !scene.simple && S && S.shown && (this.vr || W === S.W); gl.uniform3f(u.uGlass, 1 / W, 1 / H, glass ? 1 : 0); if (glass) { if (u.uGlassM) gl.uniformMatrix4fv(u.uGlassM, false, S.glassM); gl.activeTexture(gl.TEXTURE0 + SLOT.uMirror); gl.bindTexture(gl.TEXTURE_2D, S.glass.tex); }
      if (!full) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shoreTex || null); } gl.activeTexture(gl.TEXTURE0); const ask = full && !scene.simple && !this.asked && (this.vr ? !this.eyeNo : W === this.canvas.width); if (ask) { this.query = this.query || gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, this.query); } this.go(scene.sea); if (ask) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); this.asked = this.query; } }
    gl.depthMask(false); gl.disable(gl.CULL_FACE);
    if (!scene.plain) { u = this.use('sky'); gl.depthFunc(gl.LEQUAL);
    gl.uniformMatrix4fv(u.uP, false, proj); gl.uniform3fv(u.uX, X); gl.uniform3fv(u.uY, Y); gl.uniform3fv(u.uZ, Z); skyward(u); gl.uniform4f(u.uHaze, ...far_, haze.sky); gl.uniform3fv(u.uMoon, day.moon);
    gl.bindVertexArray(this.bare); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); }
    const plain = () => gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE), shining = () => gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); shining();
    gl.enable(gl.BLEND);
    for (const w of scene.walls || []) { // see-through rings: { c, r, low, high, col }
      u = this.use('zone'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform4f(u.uZone, w.c[0], 0, w.c[2], w.r); gl.uniform2f(u.uTall, w.low, w.high); gl.uniform4f(u.uCol, ...w.col); gl.uniform1f(u.uT, time);
      this.go(this.zoneMesh);
    }
    if (scene.ghosts && scene.ghosts.length && !scene.simple) { u = this.use('ghost'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, eye); gl.depthFunc(gl.GREATER); gl.enable(gl.CULL_FACE); for (const o of scene.ghosts) { gl.uniformMatrix4fv(u.uB, false, o.bones); gl.uniform4f(u.uCol, ...o.col); this.go(o.mesh); } gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LESS); } // hurt enemies, for the Hunt rune
    if (scene.sea && full && this.maps && !scene.simple && !scene.fog && this.level > 1) { plain(); u = this.use('motes'); common(u); gl.uniform1f(u.uPx, px); gl.bindVertexArray(this.bare); gl.drawArrays(gl.POINTS, 0, 700); shining(); }
    if (scene.lines.length) this.ribbons(scene.lines, eye, vp, px);
    if (scene.dots.length) {
      const some = scene.dots.length > 1800 ? scene.dots.slice(-1800) : scene.dots, list = [...some.filter(s => !s.glow), ...some.filter(s => s.glow)], n = list.length, dull = n - some.reduce((a, s) => a + (s.glow ? 1 : 0), 0), d = new Float32Array(n * 9);
      for (let k = 0; k < n; k++) { const s = list[k]; d.set([s.p[0], s.p[1], s.p[2], s.size, s.a, s.glow || 0, s.c[0], s.c[1], s.c[2]], k * 9); }
      u = this.use('dots'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uPx, px);
      gl.bindVertexArray(this.dyn.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); if (dull) { plain(); gl.drawArrays(gl.POINTS, 0, dull); } if (n > dull) { shining(); gl.drawArrays(gl.POINTS, dull, n - dull); }
    }
    if (scene.panels && scene.panels.length && !this.crisp) { plain();
      u = this.use('panel'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1i(u.uTex, 1); gl.activeTexture(gl.TEXTURE1);
      for (const o of scene.panels) { if (o.top) gl.disable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.uniformMatrix4fv(u.uM, false, o.m); gl.uniform1f(u.uA, o.a === undefined ? 1 : o.a); this.go(this.quad); if (o.top) gl.enable(gl.DEPTH_TEST); }
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.bindVertexArray(null);
  }
  /* A patch of grass that goes where you go. The blades stay put: only which ones are drawn changes. */
  grass(scene, common, head, ahead) {
    const land = this.maps.land.find(({ at: [x, z, s, n] }) => head[0] > x && head[2] > z && head[0] < x + (n - 1) / s && head[2] < z + (n - 1) / s); if (!land || head[1] > 60) return;
    const gl = this.gl, sides = this.vr ? [[], [44, 34], [66, 50]][this.extras().grass] : this.level < 2 ? [64, 40] : this.small ? (this.level > 2 ? [104, 76] : [84, 56]) : [140, 110], f = norm(flat(ahead)), u = this.use('grass'); common(u); gl.uniform4fv(u.uGrid, land.at); const push = new Float32Array(32); (scene.push || []).slice(0, 8).forEach((q, k) => push.set([q.p[0], q.p[2], q.r, q.p[1]], k * 4)); gl.uniform4fv(u.uPush, push);
    gl.activeTexture(gl.TEXTURE0 + SLOT.uLand); gl.bindTexture(gl.TEXTURE_2D, land.tex); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.bare);
    sides.forEach((side, k) => { const gap = k ? .2 : .4, R = side * gap / 2; gl.uniform4f(u.uPlot, side, gap, head[0] + f[0] * R * .55, head[2] + f[2] * R * .55); gl.uniform1f(u.uSeed, k); gl.drawArrays(gl.TRIANGLES, 0, side * side * 12); }); gl.enable(gl.CULL_FACE); // thinner far away, and twice as thick round your feet
  }
  go(mesh, n = mesh.n) { if (!n) return; const gl = this.gl; gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, n, mesh.kind || gl.UNSIGNED_INT, 0); }
  /* How much of a block of the island is worth drawing from here: leaves out pieces that would be smaller than a few dots. px: how many dots a metre is, a metre away */
  part(m, eye, px, dots = !this.vr ? 4.5 : this.crisp ? 1.6 : 9) { if (!m.parts) return m.n; const least = Math.max(0, Math.hypot(m.c[0] - eye[0], m.c[1] - eye[1], m.c[2] - eye[2]) - m.r) * dots / px; let n = m.n; for (let k = PART_SIZES.length - 1; k >= 0 && PART_SIZES[k] <= least; k--) n = m.parts[k]; return n; }

  /* Tracer lines: thin strips that turn to face you and never get thinner than a pixel and a half. A "tube" is a beam of light: as wide at the end, with soft edges. */
  ribbons(lines, eye, vp, px) {
    const gl = this.gl, d = [];
    for (const l of lines) {
      const dir = sub(l.b, l.a), side = norm(cross(dir, sub(mix3(l.a, l.b, .5), eye)));
      const wide = (p, w) => Math.max(w, 1.6 * len(sub(p, eye)) / px) / 2;
      const a1 = mad(l.a, side, wide(l.a, l.w || .03)), a2 = mad(l.a, side, -wide(l.a, l.w || .03)), end = l.tube ? l.w : .01, b1 = mad(l.b, side, wide(l.b, end)), b2 = mad(l.b, side, -wide(l.b, end)), t = l.tube ? 1 : 0;
      for (const [p, a, e] of [[a1, l.a0, 1], [a2, l.a0, -1], [b1, l.a1, 1], [b1, l.a1, 1], [a2, l.a0, -1], [b2, l.a1, -1]]) d.push(p[0], p[1], p[2], a, e, t, l.c[0], l.c[1], l.c[2]);
      if (d.length > 9 * 6000) break;
    }
    const u = this.use('lines'); gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.bindVertexArray(this.dyn.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); gl.drawArrays(gl.TRIANGLES, 0, d.length / 9);
  }
}

const unpack = (text, Type) => { const s = atob(text), b = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) b[k] = s.charCodeAt(k); return new Type(b.buffer); };
