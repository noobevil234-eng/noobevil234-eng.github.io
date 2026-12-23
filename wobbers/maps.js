'use strict';
/* Walls and roofs that break change the shadows, and let the sky in. */
const roofs = {
  off(l) { if (typeof render === 'undefined' || !render) return; render.smashed = true; if (l.type === 'roof' && render.maps) render.maps.unroof(l); },
  back() { if (typeof render === 'undefined' || !render) return; render.smashed = true; if (render.maps) render.maps.mend(); }
};

/* Pictures the shaders look things up in. All of them are made when the page opens:
   some noise, and the island seen from straight above: what colour the ground is, how high it is, and what's over your head. */
class Maps {
  constructor(render, world) {
    this.r = render; this.at = [0, -29, 1 / 486]; this.n = 1024; this.high = null; // the middle, and one over how many metres across
    this.survey(world); this.land = grounds.map(g => ({ g, tex: this.floats(g.h, g.n, g.n, 1), at: [g.x, g.z, 1 / g.cell, g.n] }));
  }

  /* ---------------- noise ----------------
     Every picture repeats without a seam. "from" and "to" stretch it so that it uses the whole range. */
  static fbm(n, first, octaves, seed) {
    const out = new Float32Array(n * n), rnd = seeded(seed); let a = 1;
    for (let o = 0, P = first; o < octaves; o++, P *= 2, a *= .5) {
      const g = new Float32Array(P * P); for (let k = 0; k < P * P; k++) g[k] = rnd() * a; const w = n / P;
      for (let y = 0; y < n; y++) { const v = y / w, j = Math.floor(v), f = v - j, fy = f * f * (3 - 2 * f), j0 = j % P * P, j1 = (j + 1) % P * P; for (let x = 0; x < n; x++) { const u = x / w, i = Math.floor(u), e = u - i, fx = e * e * (3 - 2 * e), i1 = (i + 1) % P; out[y * n + x] += mix(mix(g[j0 + i], g[j0 + i1], fx), mix(g[j1 + i], g[j1 + i1], fx), fy); } }
    }
    const s = Float32Array.from(out).sort(), lo = s[n * n * .02 | 0], hi = s[n * n * .98 | 0]; for (let k = 0; k < out.length; k++) out[k] = sat((out[k] - lo) / (hi - lo)); return out;
  }
  /* How far each dot is from the nearest of a handful of scattered points: soap bubbles, or the net of light on the floor of a pool */
  static cells(n, across, seed) {
    const rnd = seeded(seed), pts = Array.from({ length: across * across }, () => [rnd(), rnd()]), out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * across, v = y / n * across, i = Math.floor(u), j = Math.floor(v); let d = 9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = pts[(j + b + across) % across * across + (i + a + across) % across], X = i + a + q[0] - u, Y = j + b + q[1] - v; d = Math.min(d, X * X + Y * Y); } out[y * n + x] = sat(Math.sqrt(d) / .95); } return out;
  }
  static noise(render) {
    const n = 256, b = v => clamp(Math.round(v * 255), 0, 255), A = this.fbm(n, 4, 4, 11), F = this.fbm(n, 32, 3, 23), B = this.fbm(n, 5, 4, 37), W = this.cells(n, 9, 5), S = this.cells(n, 30, 71), H = this.fbm(n, 8, 5, 53), one = new Uint8Array(n * n * 4), two = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[(y + 1) % n * n + x] - H[(y + n - 1) % n * n + x]; one.set([b(A[k]), b(F[k]), b(H[k]), b(B[k])], k * 4); two.set([b(.5 + dx * 4), b(.5 + dy * 4), b(W[k]), b(sat((1 - S[k]) * .75 + F[k] * .25))], k * 4); }
    return [one, two].map(d => render.picture(d, n, { repeat: true, mips: true }));
  }

  floats(d, w, h, channels) { const gl = this.r.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); if (channels === 1) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, d); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, d); const f = channels === 1 ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); return t; }

  /* ---------------- the island from above ---------------- */
  /* One photo from straight up. tall: heights instead of colours. bare: without the leaves on the trees. */
  photo(size, world, { tall = false, bare = false, soil = false } = {}) {
    const r = this.r, gl = r.gl, tex = gl.createTexture(), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(), near = 20, far = 420, k = 2 * this.at[2], u = r.use('survey');
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, tall ? 1 : Math.log2(size) + 1, gl.RGBA8, size, size); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.viewport(0, 0, size, size); gl.clearColor(...(tall ? [0, 0, 0, 0] : [.5, .62, .6, 0])); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(u.uVP, false, m4mul(new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, 2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]), viewMatrix([this.at[0], 300, this.at[1]], [1, 0, 0], [0, 0, 1], [0, -1, 0]))); gl.uniform1f(u.uTall, tall ? 1 : 0); gl.uniform1f(u.uBare, bare ? 1 : 0);
    for (const o of world) { if (soil && !o.noShadow) continue; gl.uniform1f(u.uSoil, o.noShadow ? 1 : 0); r.go(o.mesh); } gl.enable(gl.CULL_FACE); let out = tex;
    if (tall) { const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); out = new Float32Array(size * size); const A = 96 / 255, B = A / 255, C = B / 255; for (let q = 0, j = 0; q < out.length; q++, j += 4) out[q] = px[j] * A + px[j + 1] * B + px[j + 2] * C - 8; gl.deleteTexture(tex); }
    else { gl.activeTexture(gl.TEXTURE1); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.activeTexture(gl.TEXTURE0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(depth); return out;
  }
  /* A soft blur, by averaging along each row and then each column, twice. d is n across and m down. */
  static blur(d, n, m, r) {
    const a = new Float32Array(d), b = new Float32Array(d.length), s = new Float64Array(n), k1 = 1 / (2 * r + 1);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < m; y++) { const o = y * n, end = o + n - 1; let t = a[o] * (r + 1); for (let k = 1; k <= r; k++) t += a[Math.min(o + k, end)]; for (let x = o; x <= end; x++) { b[x] = t * k1; t += a[x + r + 1 > end ? end : x + r + 1] - a[x - r < o ? o : x - r]; } }
      for (let x = 0; x < n; x++) s[x] = b[x] * (r + 1); for (let k = 1; k <= r; k++) { const o = Math.min(k, m - 1) * n; for (let x = 0; x < n; x++) s[x] += b[o + x]; }
      for (let y = 0; y < m; y++) { const o = y * n, on = Math.min(y + r + 1, m - 1) * n, off = Math.max(y - r, 0) * n; for (let x = 0; x < n; x++) { a[o + x] = s[x] * k1; s[x] += b[on + x] - b[off + x]; } }
    }
    return a;
  }
  /* For each spot: the roof over it, how high things are close by and further out, and the ground. */
  survey(world) {
    const n = this.n; this.paint = this.photo(2048, world, { bare: true }); const roof = this.roof = this.photo(n, world, { tall: true, bare: true }), tops = this.tops = this.photo(n, world, { tall: true }); this.floor = this.photo(n, world, { tall: true, soil: true });
    for (let k = 0; k < tops.length; k++) tops[k] += (roof[k] - tops[k]) * .35; // you can see some sky through leaves
    this.first = { roof: new Float32Array(roof), tops: new Float32Array(tops) }; const [g, b] = this.soften(this.tops, this.floor, n, n), d = new Float32Array(n * n * 4); for (let k = 0; k < n * n; k++) { d[k * 4] = this.roof[k]; d[k * 4 + 1] = g[k]; d[k * 4 + 2] = b[k]; d[k * 4 + 3] = this.floor[k]; } this.data = d; this.fresh = null; this.high = this.floats(d, n, n, 4); this.holes = [];
  }
  soften(tops, floor, n, m) { return [[5.5, 4], [15, 16]].map(([most, r]) => { const d = new Float32Array(tops.length); for (let k = 0; k < d.length; k++) { const a = tops[k], b = floor[k] + most; d[k] = a < b ? a : b; } return Maps.blur(d, n, m, r); }); }
  /* A roof has come off (or back on): let the sky in. */
  change(x0, z0, x1, z1, f) {
    const n = this.n, s = this.at[2] * n, X = x => (x - this.at[0]) * s + n / 2, Z = z => (z - this.at[1]) * s + n / 2, a = clamp(Math.floor(X(x0)), 0, n - 1), b = clamp(Math.ceil(X(x1)), 0, n - 1), c = clamp(Math.floor(Z(z0)), 0, n - 1), e = clamp(Math.ceil(Z(z1)), 0, n - 1);
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) f(j * n + i, (i + .5 - n / 2) / s + this.at[0], (j + .5 - n / 2) / s + this.at[1]);
    const pad = 34, A = Math.max(0, a - pad * 2), B = Math.min(n - 1, b + pad * 2), C = Math.max(0, c - pad * 2), E = Math.min(n - 1, e + pad * 2), w = B - A + 1, h = E - C + 1, cut = src => { const o = new Float32Array(w * h); for (let j = 0; j < h; j++) o.set(src.subarray((C + j) * n + A, (C + j) * n + B + 1), j * w); return o; }, [g, l] = this.soften(cut(this.tops), cut(this.floor), w, h);
    const a1 = Math.max(0, a - pad), b1 = Math.min(n - 1, b + pad), c1 = Math.max(0, c - pad), e1 = Math.min(n - 1, e + pad), W = b1 - a1 + 1, H = e1 - c1 + 1, out = new Float32Array(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (c1 + j) * n + a1 + i, q = (c1 + j - C) * w + a1 + i - A, o = (j * W + i) * 4; out[o] = this.roof[k]; out[o + 1] = g[q]; out[o + 2] = l[q]; out[o + 3] = this.floor[k]; }
    const gl = this.r.gl; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.high); gl.texSubImage2D(gl.TEXTURE_2D, 0, a1, c1, W, H, gl.RGBA, gl.FLOAT, out); gl.activeTexture(gl.TEXTURE0);
  }
  /* Called for each roof that breaks. */
  unroof(l) { const p = l.parts.reduce((a, q) => { const r = Math.hypot(q.s[0], q.s[2]) / 2; return [Math.min(a[0], q.p[0] - r), Math.min(a[1], q.p[2] - r), Math.max(a[2], q.p[0] + r), Math.max(a[3], q.p[2] + r)]; }, [1e9, 1e9, -1e9, -1e9]); this.holes.push(p); this.change(...p, (k, x, z) => { const y = floorAt(x, z, 90); if (y < this.roof[k] - .5) { this.roof[k] = y; this.tops[k] = Math.min(this.tops[k], y); } }); }
  mend() { for (const p of this.holes) this.change(...p, k => { this.roof[k] = this.first.roof[k]; this.tops[k] = this.first.tops[k]; }); this.holes = []; }
}
