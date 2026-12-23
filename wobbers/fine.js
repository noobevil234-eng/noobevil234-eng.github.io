'use strict';
/* The workshop. Everything you can hold, drive, open or throw is built here out of rounded blocks, turned metal, bent pipe and draped sheets.
   Edges are always a little round, because nothing real has a perfectly sharp one, and that's what catches the light. */

/* What things are made of. The light treats each kind differently (shaders.js). It travels as the length of a corner's normal. */
const STUFF = { clean: .2, salt: .3, glass: .4, cloth: .5, metal: .6, wood: .7, rubber: .8, gloss: .9, plain: 1 }, MADE_OF = {};
const madeOf = (stuff, names) => { for (const n of names.split(' ')) MADE_OF[n] = STUFF[stuff]; };
madeOf('metal', 'steel gunSteel gunmetal gunDark gunChrome brass copper gold iron ironEdge blade bladeEdge tin pipe rust bombBand runeEdge pinSteel'); madeOf('wood', 'wood plank walnut walnutLight chestWood dark'); madeOf('rubber', 'ink polymer polymerWarm tyre'); madeOf('glass', 'lens visor waterIn'); madeOf('salt', 'salt saltDim'); madeOf('gloss', 'squeaky squeakyEnd cream boxRed boxBlue boxYellow boxOrange boxGreen boxTeal purple lilac mint gunOrange gunTeal shellRed beak duck gloveRed hornA hornB toyLime toyPink mustard orange pink lemon lime crop ivory'); madeOf('plain', 'bore cloudy'); madeOf('clean', 'eyeWhite pupil white');
let paintNames = null; const nameOfPaint = c => { if (!paintNames) paintNames = new Map(); if (!paintNames.has(c)) for (const n in PAINT) paintNames.set(PAINT[n], n); return paintNames.get(c); };

const turnedBy = (q, v) => q ? qrot(q, v) : v, SOFT = Math.cos(52 * DEG);
/* A smooth curve through points, "n" steps between each */
const bend = (pts, n, closed) => { const at = k => closed ? pts[(k + pts.length) % pts.length] : pts[clamp(k, 0, pts.length - 1)], out = [], last = closed ? pts.length : pts.length - 1; for (let k = 0; k < last; k++) { const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; for (let i = 0; i < n; i++) { const t = i / n, u = t * t, w = u * t; out.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w))); } } if (!closed) out.push([...pts[pts.length - 1]]); return out; };

/* Letters, five dots tall. Most are three wide; N is four, and M and W are five */
const BLOCK_LETTERS = { A: '75755', B: '65657', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', J: '11157', K: '55655', L: '44447', M: 'hrlhh', N: '9db99', O: '75557', P: '75744', Q: '75573', R: '75765', S: '74717', T: '72222', U: '55557', V: '55552', W: 'hhlrh', X: '55255', Y: '55222', Z: '71247', '!': '22202', '?': '71202', '+': '02720', '-': '00700', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717', 6: '74757', 7: '71111', 8: '75757', 9: '75717', 0: '75557', '<': '12421', '>': '42124' }, wideOf = c => c === 'N' ? 4 : c === 'M' || c === 'W' ? 5 : 3;
class FineGeo extends Geo {
  /* rough: 0 for up close, 1 for across the room, 2 for a long way off */
  constructor(rough = 0, grand = 1) { super(); this.grand = grand; // how big a thing it's part of: a pipe on a truck needs fewer sides than one in your hand
    this.rough = +rough || 0; this.fine = true; this.solids = []; this.k = 1; }
  vert(p, n, c) { const k = this.k; this.v.push(p[0], p[1], p[2], n[0] * k, n[1] * k, n[2] * k, c[0], c[1], c[2]); return this.count++; }
  /* Pick up a paint. Remembers what it's made of. */
  tone(col, shiny) { const c = typeof col === 'string' ? PAINT[col] : col, n = typeof col === 'string' ? col : nameOfPaint(col); this.k = Math.max(c[0], c[1], c[2]) > 1.3 ? 1 : MADE_OF[n] || (shiny === true ? STUFF.metal : STUFF.gloss); return c; }
  at(k) { const o = k * 9, v = this.v; return [v[o], v[o + 1], v[o + 2]]; }
  /* A face between corners that are already there, looking "out" */
  put(ids, out) { const a = this.at(ids[0]); let n = [0, 0, 0]; for (let k = 2; k < ids.length; k++) n = add(n, cross(sub(this.at(ids[k - 1]), a), sub(this.at(ids[k]), a))); if (dot(n, out) < 0) ids = [...ids].reverse(); for (let k = 2; k < ids.length; k++) this.i.push(ids[0], ids[k - 1], ids[k]); }
  /* How many sides something round needs before you can't count them */
  sides(r) { r /= this.grand; return this.rough > 1 ? (r > .3 ? 12 : r > .05 ? 10 : 6) : this.rough ? (r < .012 ? 6 : r < .05 ? 10 : r < .3 ? 14 : 18) : r < .005 ? 8 : r < .012 ? 12 : r < .03 ? 18 : r < .07 ? 26 : r < .13 ? 36 : r < .3 ? 42 : r < 1.2 ? 44 : 56; }
  solid(lo, hi, inside, row) { if (!this.rough) this.solids.push({ lo, hi, inside, row }); }

  /* One flat face looking "out", whichever order its corners came in. Thin things like this don't fill any space. */
  flat(pts, out, col, shiny) { const c = this.tone(col, shiny); let n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])); if (dot(n, out) < 0) { pts = [...pts].reverse(); n = mul(n, -1); } n = norm(n); const id = pts.map(p => this.vert(p, n, c)); for (let k = 2; k < id.length; k++) this.tri(id[0], id[k - 1], id[k]); }

  /* ---------------- blocks ---------------- */
  /* A block with its edges rubbed round. h: half its size. The flat sides stay flat and the light rolls over the edges. */
  brick(p, q, h, c, b) {
    const m = Math.min(...h); if (b === undefined) b = Math.min(m * (m > .2 ? .16 : .3), .03 + m * .05); if (this.rough || m < .0012) { const k = this.k; super.shape('box', p, q || [0, 0, 0, 1], mul(h, 2), c); this.k = k; } else {
      const id = [], P = v => add(p, turnedBy(q, v)), N = v => turnedBy(q, v), i = [0, 1, 2].map(a => Math.max(0, h[a] - b));
      for (let s = 0; s < 8; s++) { const e = [s & 1 ? 1 : -1, s & 2 ? 1 : -1, s & 4 ? 1 : -1]; for (let a = 0; a < 3; a++) { const v = [e[0] * i[0], e[1] * i[1], e[2] * i[2]], n = [0, 0, 0]; v[a] = e[a] * h[a]; n[a] = e[a]; id.push(this.vert(P(v), N(n), c)); } } const V = (s, a) => id[s * 3 + a];
      for (let a = 0; a < 3; a++) { const u = 1 << (a + 1) % 3, w = 1 << (a + 2) % 3; for (const f of [0, 1 << a]) { const n = [0, 0, 0]; n[a] = f ? 1 : -1; this.put([V(f, a), V(f | u, a), V(f | u | w, a), V(f | w, a)], N(n)); } }
      for (let a = 0; a < 3; a++) { const x = (a + 1) % 3, y = (a + 2) % 3, A = 1 << a, X = 1 << x, Y = 1 << y; for (const f of [0, X, Y, X | Y]) { const n = [0, 0, 0]; n[x] = f & X ? 1 : -1; n[y] = f & Y ? 1 : -1; this.put([V(f, x), V(f | A, x), V(f | A, y), V(f, y)], N(n)); } }
      for (let s = 0; s < 8; s++) this.put([V(s, 0), V(s, 1), V(s, 2)], N([s & 1 ? 1 : -1, s & 2 ? 1 : -1, s & 4 ? 1 : -1]));
    }
    const R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => turnedBy(q, v)), r = [0, 1, 2].map(k => Math.abs(R[0][k]) * h[0] + Math.abs(R[1][k]) * h[1] + Math.abs(R[2][k]) * h[2]); this.solid(sub(p, r), add(p, r), (x, y, z) => { const d = [x - p[0], y - p[1], z - p[2]]; return Math.abs(dot(d, R[0])) <= h[0] && Math.abs(dot(d, R[1])) <= h[1] && Math.abs(dot(d, R[2])) <= h[2]; });
  }

  /* ---------------- anything turned on a lathe ---------------- */
  /* prof: [along, radius] pairs. P(f, u, v) says where a spot goes, N its normal. Sharp corners get a tiny round of "b". */
  lathe(prof, sides, P, N, c, { b = 0, spin = 0, facets = false } = {}) {
    let L = prof.filter((p, k) => !k || hyp(p[0] - prof[k - 1][0], p[1] - prof[k - 1][1]) > 1e-6);
    const dir = (a, z) => { const l = hyp(z[0] - a[0], z[1] - a[1]) || 1; return [(z[0] - a[0]) / l, (z[1] - a[1]) / l, l]; };
    if (b > 0 && !this.rough) { const out = []; L.forEach((p, k) => { if (!k || k === L.length - 1 || p[1] < 1e-6) { out.push(p); return; } const d = dir(L[k - 1], p), e = dir(p, L[k + 1]); if (d[0] * e[0] + d[1] * e[1] > SOFT) { out.push(p); return; } const t = Math.min(b, d[2] * .38, e[2] * .38); out.push([p[0] - d[0] * t, p[1] - d[1] * t], [p[0] + e[0] * t, p[1] + e[1] * t]); }); L = out; }
    const seg = []; for (let k = 1; k < L.length; k++) seg.push(dir(L[k - 1], L[k]));
    const lean = (s, k) => { const o = seg[s], t = seg[k]; let n = [-o[1] * o[2] * o[2], o[0] * o[2] * o[2]]; if (t && o[0] * t[0] + o[1] * t[1] > SOFT) { n = [n[0] - t[1] * t[2] * t[2], n[1] + t[0] * t[2] * t[2]]; } const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l]; }; // corners that aren't sharp share their light, and the longer side has more say
    const ring = []; // where the corners go round: [x, y, light x, light y]
    if (facets) for (let k = 0; k < sides; k++) { const a = spin + k / sides * TAU, z = spin + (k + 1) / sides * TAU, m = (a + z) / 2, e = this.rough ? 0 : .07; for (const t of e ? [e, 1 - e] : [0, 1]) ring.push([mix(Math.cos(a), Math.cos(z), t), mix(Math.sin(a), Math.sin(z), t), Math.cos(m), Math.sin(m)]); } else for (let k = 0; k < sides; k++) { const a = spin + k / sides * TAU, x = Math.cos(a), y = Math.sin(a); ring.push([x, y, x, y]); }
    ring.push(ring[0]); const R = ring.length;
    for (let s = 0; s < seg.length; s++) {
      const [f0, r0] = L[s], [f1, r1] = L[s + 1], n0 = lean(s, s - 1), n1 = lean(s, s + 1), A = [], B = []; if (r0 < 1e-7 && r1 < 1e-7) continue;
      for (const [x, y, u, w] of ring) { A.push(this.vert(P(f0, x * r0, y * r0), N(n0[0], u * n0[1], w * n0[1]), c)); B.push(this.vert(P(f1, x * r1, y * r1), N(n1[0], u * n1[1], w * n1[1]), c)); }
      const i = r1 > r0 ? [A[0], B[0], B[1]] : [A[0], B[0], A[1]], o = [-seg[s][1], seg[s][0]], q = ring[0], n = N(o[0], q[2] * o[1], q[3] * o[1]), t = cross(sub(this.at(i[1]), this.at(i[0])), sub(this.at(i[2]), this.at(i[0]))), up = dot(t, n) > 0 === true;
      for (let k = 0; k < R - 1; k++) { const [a, b_, d, e] = [A[k], B[k], B[k + 1], A[k + 1]]; if (r1 > 1e-7) { if (up) this.i.push(a, b_, d); else this.i.push(a, d, b_); } if (r0 > 1e-7) { if (up) this.i.push(a, d, e); else this.i.push(a, e, d); } }
    }
  }
  turn(list, col, { x = 0, y = 0, z = 0, sides, shiny = true, smooth = true, axis = 'z', spin = 0, ends = true, b, hollow = 0, flip = false } = {}) {
    if (flip || (ends && list[0][0] > list[list.length - 1][0])) list = [...list].reverse(); // always along the axis, never against it
    const c = this.tone(col, shiny), big = Math.max(...list.map(p => p[1])), long = Math.abs(list[list.length - 1][0] - list[0][0]);
    if (this.rough > 1) { if (long < .006 || (big < .012 && long < .06)) return; list = list.filter((p, k) => k === 0 || k === list.length - 1 || Math.abs(p[1] - list[k - 1][1]) > big * .22); } else if (this.rough) { if (long < .003 && big < .02) return; list = list.filter((p, k) => k === 0 || k === list.length - 1 || Math.abs(p[1] - list[k - 1][1]) > big * .07); }
    const n = smooth ? this.sides(big) : sides || 8, P = axis === 'z' ? (f, u, v) => [x + u, y + v, z + f] : axis === 'x' ? (f, u, v) => [x + f, y + u, z + v] : (f, u, v) => [x + u, y + f, z + v], N = axis === 'z' ? (f, u, v) => [u, v, f] : axis === 'x' ? (f, u, v) => [f, u, v] : (f, u, v) => [u, f, v];
    const prof = ends ? [[list[0][0], 0], ...list, [list[list.length - 1][0], 0]] : list; this.lathe(prof, n, P, N, c, { b: b === undefined ? Math.min(.0016, big * .1) : b, spin, facets: !smooth });
    if (!ends && long < .004) return; const rad = f => { if (f < Math.min(list[0][0], list[list.length - 1][0]) || f > Math.max(list[0][0], list[list.length - 1][0])) return 0; let r = 0; for (let k = 1; k < list.length; k++) { const [a, p] = list[k - 1], [e, q] = list[k]; if ((f - a) * (f - e) <= 0) r = Math.max(r, Math.abs(e - a) < 1e-9 ? Math.max(p, q) : mix(p, q, (f - a) / (e - a))); } return r; };
    const F = list.map(p => p[0]), f0 = Math.min(...F), f1 = Math.max(...F), lo = axis === 'z' ? [x - big, y - big, z + f0] : axis === 'x' ? [x + f0, y - big, z - big] : [x - big, y + f0, z - big], hi = axis === 'z' ? [x + big, y + big, z + f1] : axis === 'x' ? [x + f1, y + big, z + big] : [x + big, y + f1, z + big];
    if (hollow) { const d = axis === 'x' ? (X, Y, Z) => [X - x, hyp(Y - y, Z - z)] : axis === 'y' ? (X, Y, Z) => [Y - y, hyp(X - x, Z - z)] : (X, Y, Z) => [Z - z, hyp(X - x, Y - y)]; this.solid(lo, hi, (X, Y, Z) => { const [f, r] = d(X, Y, Z), R = rad(f); return r <= R && r >= R - hollow; }); return; }
    this.solid(lo, hi, axis === 'x' ? (X, Y, Z) => hyp(Y - y, Z - z) <= rad(X - x) : axis === 'y' ? (X, Y, Z) => hyp(X - x, Z - z) <= rad(Y - y) : null, axis === 'z' ? (Y, Z) => { const r = rad(Z - z), d = Y - y, w = r * r - d * d; return w > 0 ? [x - Math.sqrt(w), x + Math.sqrt(w)] : null; } : null);
  }
  /* The simple shapes most things used to be made of, done properly. p = middle, q = turn, s = full size. */
  shape(kind, p, q, s, col) {
    const c = this.tone(col), h = [s[0] / 2, s[1] / 2, s[2] / 2], big = Math.max(...s); if (this.rough > 1 && big < .03 * (kind === 'ball' ? this.grand : 1)) return;
    if (kind === 'box') { this.brick(p, q, h, c); return; }
    const I = [-q[0], -q[1], -q[2], q[3]], P = (f, u, v) => add(p, qrot(q, [u * h[0], f, v * h[2]])), r = Math.max(h[0], h[2]), reach = kind === 'ball' ? Math.max(...h) : hyp(r, h[1]);
    if (kind === 'cyl' || kind === 'cone') {
      const N = (f, u, v) => qrot(q, norm([u / h[0], f / r, v / h[2]])), b = Math.min(.24, Math.min(r * .16, h[1] * .3, .035) / r), H = h[1], cone = kind === 'cone', slope = cone ? .92 : 1, prof = cone ? [[-H, 0], [-H, 1], [H * .9, .05], [H * .965, .032], [H, 0]] : [[-H, 0], [-H, 1], [H, 1], [H, 0]];
      const bev = (list, e) => { if (this.rough) return list; const out = [list[0]]; for (let k = 1; k < list.length - 1; k++) { const [a, m, z] = [list[k - 1], list[k], list[k + 1]], A = [(a[0] - m[0]) / r, a[1] - m[1]], Z = [(z[0] - m[0]) / r, z[1] - m[1]], la = Math.hypot(...A), lz = Math.hypot(...Z); if ((A[0] * Z[0] + A[1] * Z[1]) / (la * lz) < -SOFT || m[1] < .1) { out.push(m); continue; } const t = Math.min(e, la * .4, lz * .4); out.push([m[0] + A[0] / la * t * r, m[1] + A[1] / la * t], [m[0] + Z[0] / lz * t * r, m[1] + Z[1] / lz * t]); } out.push(list[list.length - 1]); return out; };
      const U = (f, u, v) => P(f * r, u, v); this.lathe(bev(prof, b).map(v => [v[0] / r, v[1]]), this.sides(r), U, N, c);
      this.solid(sub(p, [reach, reach, reach]), add(p, [reach, reach, reach]), (x, y, z) => { const d = qrot(I, [x - p[0], y - p[1], z - p[2]]); if (Math.abs(d[1]) > H) return false; const w = cone ? (1 - (d[1] + H) / (2 * H)) * slope + .04 : 1; return hyp(d[0] / h[0], d[2] / h[2]) <= w; });
    } else if (kind === 'ball') {
      const M = Math.max(...h), m = M / this.grand, cols = this.rough > 1 ? 8 : this.rough ? (m < .02 ? 7 : 12) : m < .02 ? 12 : m < .08 ? 18 : m < .4 ? 24 : 30, rows = this.rough > 1 ? 5 : Math.round(cols * .55), id = [];
      for (let a = 0; a <= rows; a++) for (let k = 0; k <= cols; k++) { const th = a / rows * Math.PI, ph = k / cols * TAU, u = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; id.push(this.vert(add(p, qrot(q, [u[0] * h[0], u[1] * h[1], u[2] * h[2]])), qrot(q, norm([u[0] / h[0], u[1] / h[1], u[2] / h[2]])), c)); }
      const w = cols + 1; for (let a = 0; a < rows; a++) for (let k = 0; k < cols; k++) { const o = a * w + k; if (a) this.tri(id[o], id[o + 1], id[o + w + 1]); if (a < rows - 1) this.tri(id[o], id[o + w + 1], id[o + w]); }
      this.solid(sub(p, [M, M, M]), add(p, [M, M, M]), (x, y, z) => { const d = qrot(I, [x - p[0], y - p[1], z - p[2]]); return hyp(d[0] / h[0], d[1] / h[1], d[2] / h[2]) <= 1; });
    } else if (kind === 'plate') { const V = (x, y, z) => add(p, qrot(q, [x * h[0], y * h[1], z * h[2]])), F = (pts, o) => this.flat(pts.map(v => V(...v)), qrot(q, o), col); F([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]); F([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]); F([[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]], [0, -1, 0]); F([[1, -1, 1], [1, 1, 1], [1, 1, -1], [1, -1, -1]], [1, 0, 0]); F([[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]], [-1, 0, 0]);
    } else super.shape(kind, p, q, s, c);
  }
  ball(o, rad, yaw, col) { this.shape('ball', o, qeuler(0, yaw, 0), mul(rad, 2), col); }

  /* ---------------- cut-outs, pipes and sheets ---------------- */
  /* A side view, as [forward, up] points, cut out of a slab "w" thick. Its corners and edges are rounded by "bev". */
  slab(pts, w, col, { x = 0, bev = .0035, shiny = true, soft = true } = {}) {
    const c = this.tone(col, shiny), h = w / 2; if (this.rough) { const Z = pts.map(p => p[0]), Y = pts.map(p => p[1]), long = Math.max(Math.max(...Z) - Math.min(...Z), Math.max(...Y) - Math.min(...Y)); if (this.rough > 1 ? long < .03 || w < .004 : long < .008) return; if (this.rough > 1) bev = 0; else bev = bev > .004 ? bev : 0; }
    let area = 0; pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) pts = [...pts].reverse(); const first = pts;
    if (bev > 0 && soft && !this.rough) { // round the corners you'd see from the side
      const out = [], m = pts.length; pts.forEach((p, k) => { const a = pts[(k + m - 1) % m], z = pts[(k + 1) % m], A = [a[0] - p[0], a[1] - p[1]], Z = [z[0] - p[0], z[1] - p[1]], la = Math.hypot(...A) || 1, lz = Math.hypot(...Z) || 1; if ((A[0] * Z[0] + A[1] * Z[1]) / (la * lz) < -.9) { out.push(p); return; } const t = Math.min(bev * 1.3, la * .36, lz * .36); out.push([p[0] + A[0] / la * t, p[1] + A[1] / la * t], [p[0] + Z[0] / lz * t, p[1] + Z[1] / lz * t]); }); pts = out;
    }
    const n = pts.length, E = pts.map((p, k) => { const q = pts[(k + 1) % n], l = hyp(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, l]; }), b = Math.min(bev, h * .8);
    const share = (k, j) => { const a = E[k], z = E[j]; if (a[0] * z[0] + a[1] * z[1] < SOFT) return [a[0], a[1]]; const u = [a[0] * a[2] * a[2] + z[0] * z[2] * z[2], a[1] * a[2] * a[2] + z[1] * z[2] * z[2]], l = Math.hypot(...u) || 1; return [u[0] / l, u[1] / l]; };
    const inner = b > 0 ? pts.map((p, k) => { const a = E[(k + n - 1) % n], z = E[k], d = Math.max(.45, 1 + a[0] * z[0] + a[1] * z[1]); return [p[0] - b * (a[0] + z[0]) / d, p[1] - b * (a[1] + z[1]) / d]; }) : pts;
    for (let k = 0; k < n; k++) { // the rim, and the round between it and each face
      const j = (k + 1) % n, n0 = share(k, (k + n - 1) % n), n1 = share(k, j), o = [0, E[k][1], E[k][0]], V = (s, p, m) => this.vert([x + s, p[1], p[0]], [0, m[1], m[0]], c), L0 = V(b - h, pts[k], n0), L1 = V(b - h, pts[j], n1), R1 = V(h - b, pts[j], n1), R0 = V(h - b, pts[k], n0); this.put([L0, L1, R1, R0], o);
      if (b > 0) for (const s of [-1, 1]) { const f0 = this.vert([x + s * h, inner[k][1], inner[k][0]], [s, 0, 0], c), f1 = this.vert([x + s * h, inner[j][1], inner[j][0]], [s, 0, 0], c); this.put(s < 0 ? [L0, L1, f1, f0] : [R0, R1, f1, f0], [s, o[1], o[2]]); }
    }
    const face = [-1, 1].map(s => inner.map(p => this.vert([x + s * h, p[1], p[0]], [s, 0, 0], c))), left = inner.map((_, k) => k), cr = (u, v, t) => (v[0] - u[0]) * (t[1] - u[1]) - (v[1] - u[1]) * (t[0] - u[0]);
    const cut = (a, e, d) => { this.put([face[0][a], face[0][e], face[0][d]], [-1, 0, 0]); this.put([face[1][a], face[1][e], face[1][d]], [1, 0, 0]); }, ear = (a, e, d) => { const [p, q, r] = [inner[a], inner[e], inner[d]]; if (cr(p, q, r) <= 1e-12) return false; return !left.some(m => m !== a && m !== e && m !== d && cr(p, q, inner[m]) >= -1e-12 && cr(q, r, inner[m]) >= -1e-12 && cr(r, p, inner[m]) >= -1e-12); }; let stuck = 0;
    while (left.length > 3 && stuck < left.length) { const k = stuck % left.length, a = left[(k + left.length - 1) % left.length], e = left[k], d = left[(k + 1) % left.length]; if (ear(a, e, d)) { cut(a, e, d); left.splice(k, 1); stuck = Math.max(0, stuck - 1); } else stuck++; } if (left.length === 3) cut(...left);
    const Z = first.map(p => p[0]), Y = first.map(p => p[1]); if (w > .0025) this.solid([x - h, Math.min(...Y), Math.min(...Z)], [x + h, Math.max(...Y), Math.max(...Z)], null, (py, pz) => { let on = false; for (let i = 0, j = first.length - 1; i < first.length; j = i++) { const [zi, yi] = first[i], [zj, yj] = first[j]; if (yi > py !== yj > py && pz < (zj - zi) * (py - yi) / (yj - yi) + zi) on = !on; } return on ? [x - h, x + h] : null; });
  }
  /* A block, from corner to corner: [back, bottom, front, top] */
  block(z0, y0, z1, y1, w, col, o) { this.slab([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], w, col, o); }
  /* A bent strip of metal: trigger guards, handles. It curves smoothly through its points. */
  strap(pts, w, t, col, { x = 0, sharp = false, shiny } = {}) { const L = sharp || this.rough > 1 ? pts : bend(pts, this.rough ? 2 : 4), a = [], z = []; L.forEach((p, k) => { const u = L[Math.max(0, k - 1)], v = L[Math.min(L.length - 1, k + 1)], l = hyp(v[0] - u[0], v[1] - u[1]) || 1, n = [-(v[1] - u[1]) / l * t / 2, (v[0] - u[0]) / l * t / 2]; a.push([p[0] + n[0], p[1] + n[1]]); z.push([p[0] - n[0], p[1] - n[1]]); }); this.slab([...a, ...z.reverse()], w, col, { x, bev: Math.min(t, w) * .28, shiny, soft: false }); }
  /* A round pipe, cable or handle bent through points in space. r can change along the way. */
  pipe(pts, r, col, { closed = false, n = 4, sides, shiny, taper } = {}) {
    const c = this.tone(col, shiny), L = bend(pts, this.rough > 1 ? 1 : this.rough ? Math.min(n, 2) : n, closed), m = L.length, S = sides || this.sides(r), rings = []; if (this.rough > 1 && r < .004) return; let up = null;
    const dirAt = k => norm(sub(L[closed ? (k + 1) % m : Math.min(m - 1, k + 1)], L[closed ? (k + m - 1) % m : Math.max(0, k - 1)])); let d0 = dirAt(0); up = norm(cross(d0, Math.abs(d0[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
    for (let k = 0; k < m; k++) { const d = dirAt(k); up = norm(mad(up, d, -dot(up, d))); const s = cross(d, up), R = taper ? r * taper(k / (m - 1)) : r, ring = []; for (let i = 0; i <= S; i++) { const a = i / S * TAU, e = add(mul(up, Math.cos(a)), mul(s, Math.sin(a))); ring.push(this.vert(mad(L[k], e, R), e, c)); } rings.push([ring, d, R]); }
    const tie = (A, B) => { for (let i = 0; i < S; i++) { const o = sub(mix3(this.at(A[i]), this.at(A[i + 1]), .5), mix3(this.at(A[i]), this.at(A[(i + (S >> 1)) % S]), .5)); this.put([A[i], B[i], B[i + 1], A[i + 1]], o); } }; for (let k = 1; k < m; k++) tie(rings[k - 1][0], rings[k][0]); if (closed) tie(rings[m - 1][0], rings[0][0]);
    if (!closed) for (const [k, s] of [[0, -1], [m - 1, 1]]) { const [ring, d, R] = rings[k], e = mul(d, s), tip = this.vert(mad(L[k], e, R * .45), e, c), mid = []; for (let i = 0; i <= S; i++) { const q = this.at(ring[i]), o = norm(sub(q, L[k])); mid.push(this.vert(add(mad(L[k], e, R * .32), mul(o, R * .72)), norm(add(o, mul(e, 1.1))), c)); } for (let i = 0; i < S; i++) { this.put([ring[i], ring[i + 1], mid[i + 1], mid[i]], add(sub(this.at(ring[i]), L[k]), mul(e, R * .5))); this.put([mid[i], mid[i + 1], tip], e); } }
    if (r > .002) for (let k = closed ? 0 : 1; k < m; k++) { const a = L[(k + m - 1) % m], z = L[k], R = r * 1.02 * (taper ? taper(k / (m - 1)) : 1), lo = [0, 1, 2].map(i => Math.min(a[i], z[i]) - R), hi = [0, 1, 2].map(i => Math.max(a[i], z[i]) + R), D = sub(z, a), dd = dot(D, D) || 1; this.solid(lo, hi, (x, y, w) => { const t = sat(((x - a[0]) * D[0] + (y - a[1]) * D[1] + (w - a[2]) * D[2]) / dd); return hyp(x - a[0] - D[0] * t, y - a[1] - D[1] * t, w - a[2] - D[2] * t) <= R; }); }
  }
  /* A curved sheet: f(u, v), each from 0 to 1, says where every spot goes. Both sides show, and it's "thick" through. */
  sheet(f, nu, nv, col, { thick = .002, shiny, edge } = {}) {
    const many = typeof col === 'function', c = this.tone(many ? col(.5, .5) : col, shiny), k0 = this.k; if (this.rough) { nu = Math.max(2, Math.round(nu / (this.rough > 1 ? 4 : 2))); nv = Math.max(2, Math.round(nv / (this.rough > 1 ? 4 : 2))); } const G = [], N = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) G.push(f(i / nu, j / nv)); const id = (i, j) => i * (nv + 1) + j, g = (i, j) => G[id(clamp(i, 0, nu), clamp(j, 0, nv))];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const n = cross(sub(g(i + 1, j), g(i - 1, j)), sub(g(i, j + 1), g(i, j - 1))); N.push(len(n) > 1e-12 ? norm(n) : [0, 1, 0]); }
    if (many) { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], n = N[q[0]], t = this.tone(col((i + .5) / nu, (j + .5) / nv), shiny); for (const s of [1, -1]) this.put(q.map(k => this.vert(mad(G[k], N[k], s * thick / 2), mul(N[k], s), t)), mul(n, s)); } this.k = k0; } else {
      const top = G.map((p, k) => this.vert(mad(p, N[k], thick / 2), N[k], c)), low = G.map((p, k) => this.vert(mad(p, N[k], -thick / 2), mul(N[k], -1), c));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], n = N[q[0]]; this.put(q.map(k => top[k]), n); this.put(q.map(k => low[k]), mul(n, -1)); }
    }
    const rim = edge ? this.tone(edge, shiny) : c, side = (a, b, o) => { const P = [mad(G[a], N[a], thick / 2), mad(G[b], N[b], thick / 2), mad(G[b], N[b], -thick / 2), mad(G[a], N[a], -thick / 2)], n = norm(o), v = P.map(p => this.vert(p, n, rim)); this.put(v, n); };
    for (let i = 0; i < nu; i++) { side(id(i, 0), id(i + 1, 0), sub(g(i, 0), g(i, 1))); side(id(i, nv), id(i + 1, nv), sub(g(i, nv), g(i, nv - 1))); } for (let j = 0; j < nv; j++) { side(id(0, j), id(0, j + 1), sub(g(0, j), g(1, j))); side(id(nu, j), id(nu, j + 1), sub(g(nu, j), g(nu - 1, j))); } this.k = k0;
  }
  /* ---------------- bigger tools ---------------- */
  /* Builds something flat on the bench, then moves, turns and sizes it. A minus size flips it over like a mirror. */
  with(p, e, f, s = 1) {
    const q = !e ? [0, 0, 0, 1] : e.length === 4 ? e : qeuler(...e), S = typeof s === 'number' ? [s, s, s] : s, v0 = this.v.length, i0 = this.i.length, s0 = this.solids.length, v = this.v, back = [-q[0], -q[1], -q[2], q[3]]; f(this);
    for (let o = v0; o < v.length; o += 9) { const a = qrot(q, [v[o] * S[0], v[o + 1] * S[1], v[o + 2] * S[2]]), l = hyp(v[o + 3], v[o + 4], v[o + 5]), n = qrot(q, norm([v[o + 3] / S[0], v[o + 4] / S[1], v[o + 5] / S[2]])); for (let k = 0; k < 3; k++) { v[o + k] = p[k] + a[k]; v[o + 3 + k] = n[k] * l; } }
    if (S[0] * S[1] * S[2] < 0) for (let k = i0; k < this.i.length; k += 3) { const t = this.i[k]; this.i[k] = this.i[k + 1]; this.i[k + 1] = t; }
    for (let k = s0; k < this.solids.length; k++) { const o = this.solids[k], within = o.row ? (x, y, z) => { const r = o.row(y, z); return !!r && x >= r[0] && x <= r[1]; } : o.inside; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let c = 0; c < 8; c++) { const a = add(p, qrot(q, [(c & 1 ? o.hi : o.lo)[0] * S[0], (c & 2 ? o.hi : o.lo)[1] * S[1], (c & 4 ? o.hi : o.lo)[2] * S[2]])); lo = lo.map((w, i) => Math.min(w, a[i])); hi = hi.map((w, i) => Math.max(w, a[i])); } this.solids[k] = { lo, hi, inside: (x, y, z) => { const d = qrot(back, [x - p[0], y - p[1], z - p[2]]); return within(d[0] / S[0], d[1] / S[1], d[2] / S[2]); } }; }
  }
  /* The same thing on both sides */
  pair(f) { f(this); this.with([0, 0, 0], null, f, [-1, 1, 1]); }
  /* A stick with round ends, from a to b. r2: how thick the far end is */
  stick(a, b, r, col, { r2 = r, shiny, flat = 1 } = {}) {
    const d = sub(b, a), l = len(d), was = this.rough, S = this.sides(Math.max(r, r2)), n = was > 1 ? 1 : was ? 2 : 4, list = []; if (was > 1 && r < .003) return; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI / 2; list.push([-Math.cos(t) * r, Math.sin(t) * r]); } for (let k = 0; k <= n; k++) { const t = k / n * Math.PI / 2; list.push([l + Math.sin(t) * r2, Math.cos(t) * r2]); }
    this.rough = 0; this.sides = () => S; this.with(a, qfrom([0, 1, 0], norm(d)), () => this.turn(list, col, { axis: 'y', ends: false, b: 0, shiny }), [1, 1, flat]); delete this.sides; this.rough = was;
  }
  /* A skin wherever f(u, a) says. u: 0 to 1 along it, a: 0 to 1 round it. col can be a paint, or say which paint goes where. axis: which way it mostly runs, for the shade map */
  skin(f, nu, sides, col, { shiny, axis = 'z', open = false, fill = true } = {}) {
    if (this.rough) { const k = this.rough > 1 ? 3 : 1.7; nu = Math.max(3, Math.round(nu / k)); sides = Math.max(6, Math.round(sides / k)); } const many = typeof col === 'function', w = sides + 1, G = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= sides; j++) G.push(f(i / nu, j % sides / sides));
    const at = (i, j) => G[clamp(i, 0, nu) * w + (j % sides + sides) % sides], mid = []; for (let i = 0; i <= nu; i++) { let m = [0, 0, 0]; for (let j = 0; j < sides; j++) m = add(m, at(i, j)); mid.push(mul(m, 1 / sides)); }
    const N = [], mean = mul(mid.reduce((a, m) => add(a, m), [0, 0, 0]), 1 / (nu + 1)); let out = 0; for (let i = 0; i <= nu; i++) for (let j = 0; j <= sides; j++) { const n = cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j))); out += dot(n, sub(at(i, j), mean)); N.push(n); } // which way is out? The way that makes it hold something
    for (let k = 0; k < N.length; k++) N[k] = len(N[k]) < 1e-11 ? null : mul(norm(N[k]), out < 0 ? -1 : 1); for (let i = 0; i <= nu; i++) for (let j = 0; j <= sides; j++) if (!N[i * w + j]) { let n = [0, 0, 0]; for (const e of [i - 1, i + 1]) if (e >= 0 && e <= nu) for (let q = 0; q < sides; q++) if (N[e * w + q]) n = add(n, N[e * w + q]); N[i * w + j] = len(n) > 1e-6 ? norm(n) : [0, 1, 0]; } // where it comes to a point, what's round it decides
    if (many) { for (let i = 0; i < nu; i++) for (let j = 0; j < sides; j++) { const c = this.tone(col((i + .5) / nu, (j + .5) / sides), shiny), q = [i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1]; this.put(q.map(k => this.vert(G[k], N[k], c)), add(N[q[0]], N[q[2]])); } } else { const c = this.tone(col, shiny), id = G.map((p, k) => this.vert(p, N[k], c)); for (let i = 0; i < nu; i++) for (let j = 0; j < sides; j++) { const q = [i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1]; this.put(q.map(k => id[k]), add(N[q[0]], N[q[2]])); } }
    const far = Math.max(1, Math.round(nu * .25)); if (!open) for (const [i, o] of [[0, far], [nu, nu - far]]) { let n = [0, 0, 0]; for (let j = 0; j < sides; j++) n = add(n, cross(sub(at(i, j), mid[i]), sub(at(i, j + 1), mid[i]))); if (len(n) < 1e-12) continue; n = norm(n); if (dot(n, sub(mid[i], mid[o])) < 0) n = mul(n, -1); let r = 0; for (let j = 0; j < sides; j++) r = Math.max(r, len(sub(at(i, j), mid[i]))); if (r < 1e-5) continue; const c = this.tone(many ? col(i ? .999 : .001, .01) : col, shiny), m = this.vert(mid[i], n, c), ring = []; for (let j = 0; j <= sides; j++) ring.push(this.vert(at(i, j), n, c)); for (let j = 0; j < sides; j++) this.put([m, ring[j], ring[j + 1]], n); }
    if (fill && !this.rough) { // for the shade map: how far out the skin is in every direction, ring by ring
      const A = 'xyz'.indexOf(axis), U = (A + 1) % 3, V = (A + 2) % 3, B = 48, R = mid.map((m, i) => { const t = new Float32Array(B).fill(-1); for (let j = 0; j < sides; j++) { const p = at(i, j), q = at(i, j + 1); for (let e = 0; e < 4; e++) { const x = mix(p[U], q[U], e / 4) - m[U], y = mix(p[V], q[V], e / 4) - m[V], b = Math.floor((Math.atan2(y, x) / TAU + 1) * B) % B; t[b] = Math.max(t[b], hyp(x, y)); } } for (let n = 0; n < B; n++) if (t[n] < 0) for (let e = 1; e < B; e++) { const w = t[(n + e) % B] >= 0 ? t[(n + e) % B] : t[(n + B - e) % B]; if (w >= 0) { t[n] = w; break; } } return { a: m[A], u: m[U], v: m[V], t }; });
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of G) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } this.solid(lo, hi, (x, y, z) => { const p = [x, y, z]; for (let i = 0; i < nu; i++) { const a = R[i], b = R[i + 1]; if ((p[A] - a.a) * (p[A] - b.a) > 0) continue; const t = Math.abs(b.a - a.a) < 1e-9 ? 0 : (p[A] - a.a) / (b.a - a.a), du = p[U] - mix(a.u, b.u, t), dv = p[V] - mix(a.v, b.v, t), n = Math.floor((Math.atan2(dv, du) / TAU + 1) * B) % B; if (hyp(du, dv) <= mix(a.t[n], b.t[n], t)) return true; } return false; });
    }
  }
  /* A smooth hull through rings: [z, y, half as wide, half as tall, how square (2 is round, 6 is nearly a box), x]. */
  hull(rings, col, { sides = 24, n = 4, ...o } = {}) { const L = bend(rings.map(r => [r[0], r[1], r[2], r[3], r[4] || 2, r[5] || 0]), n), last = L.length - 1; this.skin((u, a) => { const [z, y, w, h, e, x] = L[Math.round(u * last)] || L[last], t = a * TAU, c = Math.cos(t), s = Math.sin(t), P = v => Math.sign(v) * Math.abs(v) ** (2 / Math.max(1, e)); return [x + Math.max(0, w) * P(s), y + Math.max(0, h) * P(c), z]; }, last, sides, col, o); }
  /* Flat faces between outlines, every outline with the same number of corners. cols: one paint, or one for each side */
  facets(secs, cols, { ends = true, shiny } = {}) {
    const sides_ = [], n = secs[0].length, mid = s => mul(s.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / n), M = secs.map(mid), C = k => Array.isArray(cols) && typeof cols[0] !== 'number' ? cols[k % cols.length] : cols; for (let i = 1; i < secs.length; i++) for (let k = 0; k < n; k++) { const q = [secs[i - 1][k], secs[i][k], secs[i][(k + 1) % n], secs[i - 1][(k + 1) % n]], o = sub(mul(add(add(q[0], q[1]), add(q[2], q[3])), .25), mul(add(M[i - 1], M[i]), .5)); const f = q.filter((p, j) => len(sub(p, q[(j + 1) % 4])) > 1e-6); if (f.length > 2) { this.flat(f, o, C(k), shiny); let n = norm(cross(sub(f[1], f[0]), sub(f[2], f[0]))); if (dot(n, o) < 0) n = mul(n, -1); sides_.push([n, dot(n, f[0])]); } }
    if (ends) for (const [i, j] of [[0, 1], [secs.length - 1, secs.length - 2]]) if (Math.max(...secs[i].map(p => len(sub(p, M[i])))) > 1e-5) this.flat(secs[i], sub(M[i], M[j]), C(0), shiny); const all = secs.flat(), lo = [0, 1, 2].map(a => Math.min(...all.map(p => p[a]))), hi = [0, 1, 2].map(a => Math.max(...all.map(p => p[a]))); this.solid(lo, hi, (x, y, z) => sides_.every(([n, d]) => n[0] * x + n[1] * y + n[2] * z <= d + 1e-5));
  }
  /* A ring of round bar. axis: which way you'd look through it. from, to: only part of the way round, 0 to 1 */
  loop(p, axis, R, r, col, { from = 0, to = 1, tall = R, shiny, sides } = {}) { const full = to - from > .999, m = Math.max(4, Math.round((this.rough > 1 ? 10 : this.rough ? 18 : clamp(22 + R / this.grand * 40, 24, 52)) * (to - from))), pts = []; for (let k = 0; k < (full ? m : m + 1); k++) { const a = (from + (to - from) * k / m) * TAU, c = Math.cos(a) * R, s = Math.sin(a) * tall; pts.push(add(p, axis === 'z' ? [c, s, 0] : axis === 'x' ? [0, s, c] : [c, 0, s])); } this.pipe(pts, r, col, { closed: full, n: 1, shiny, sides }); }
  /* A raised band round something turned. R: how thick that is, h: how far it sticks out */
  band(z, R, w, h, col, o = {}) { this.turn([[z - w / 2, R - h * .4], [z - w / 2 + h * .5, R + h], [z + w / 2 - h * .5, R + h], [z + w / 2, R - h * .4]], col, { ends: false, b: 0, ...o }); }
  /* Wire wound round and round from a to b, like a spring or a rope */
  coil(a, b, R, turns, r, col, { shiny, R2 = R, sides } = {}) { if (this.rough > 1) return; const d = sub(b, a), f = norm(d), u = norm(cross(f, Math.abs(f[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cross(f, u), m = Math.round(turns * (this.rough ? 7 : this.grand > 2 ? 10 : 14)), pts = []; for (let k = 0; k <= m; k++) { const t = k / m, q = t * turns * TAU, e = mix(R, R2, t); pts.push(add(mad(a, d, t), add(mul(u, Math.cos(q) * e), mul(w, Math.sin(q) * e)))); } this.pipe(pts, r, col, { n: 1, shiny, sides: sides || (r < .004 ? 6 : 8) }); }
  /* The round head of a rivet, stuck on facing n */
  stud(p, n, r, col = 'gunSteel') { if (this.rough) return; const c = this.tone(col), u = norm(cross(n, Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cross(n, u), S = r / this.grand > .02 ? 12 : 8, ring = (h, R, t) => Array.from({ length: S + 1 }, (_, k) => { const a = k / S * TAU, e = add(mul(u, Math.cos(a)), mul(w, Math.sin(a))); return this.vert(add(mad(p, n, h * r), mul(e, R * r)), norm(add(mul(e, 1 - t), mul(n, t))), c); }), A = ring(0, 1, .1), B = ring(.42, .72, .55), T = this.vert(mad(p, n, r * .58), n, c); for (let k = 0; k < S; k++) { this.put([A[k], B[k], B[k + 1], A[k + 1]], add(n, sub(this.at(A[k]), p))); this.put([B[k], B[k + 1], T], n); } }
  /* A pair of googly eyes' white part and black dot, or just one. look: where the dot has rolled to */
  googly(p, n, r, look = [.2, -.15], { rim = 'ink', dot: on = true } = {}) { const q = qfrom([0, 0, 1], norm(n)); this.with(p, q, () => { this.turn([[-r * .3, r * 1.1], [r * .12, r * 1.12], [r * .2, r * 1.02]], rim, { shiny: false }); this.shape('ball', [0, 0, r * .1], [0, 0, 0, 1], [r * 2, r * 2, r * .85], 'eyeWhite'); if (on) this.shape('ball', [look[0] * r, look[1] * r, r * .36], [0, 0, 0, 1], [r * 1.05, r * 1.05, r * .5], 'pupil'); }); }
  /* Chunky letters made of little blocks, on a flat face. p: the middle, q: turned which way (0 faces +z) */
  words(text, p, e, size, col, deep = .3) { if (this.rough > 1 || (this.rough && size < .01)) return; const all = [...text], w = all.reduce((a, c) => a + wideOf(c) + 1, -1); this.with(p, e, () => { let x0 = w / 2; for (const ch of all) { const rows = BLOCK_LETTERS[ch], W = wideOf(ch); if (rows) [...rows].forEach((v, y) => { const on = b => b < W && parseInt(v, 32) >> W - 1 - b & 1; for (let b = 0; b < W; b++) if (on(b)) { let e = b; while (on(e + 1)) e++; const run = e - b + 1; this.shape('plate', [(x0 - b - run / 2) * size, (2 - y) * size, 0], [0, 0, 0, 1], [run * size, size, size * deep], col); b = e; } }); x0 -= W + 1; } }); }
  /* The shapes from a list: [kind, middle, size, paint, turn] */
  list(L) { for (const [kind, p, s, col, e] of L) this.shape(kind, p, qeuler(...(e || [0, 0, 0])), s, PAINT[col]); return this; }
}

/* ---------------- shade maps ----------------
   A little block of numbers round each model that says how much stuff is near every spot. From it the light knows which gaps are dark, and which edges stick out enough to be worn.
   They're worked out a few at a time while you play, because each one takes a moment. */
class ShadeMap {
  constructor(solids, size) { this.solids = solids; this.tex = null; this.job = null; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of solids) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], s.lo[a]); hi[a] = Math.max(hi[a], s.hi[a]); } const d = sub(hi, lo).map(v => Math.max(v, .004)), long = Math.max(...d, .01); let h = Math.max(.0032, long / (size || 128)); while ((d[0] / h + 9) * (d[1] / h + 9) * (d[2] / h + 9) > (size ? 1e9 : 15e4)) h *= 1.06; this.h = h; this.grain = d.indexOf(Math.max(...d)); this.n = d.map(v => Math.ceil(v / h) + 9); this.lo = lo.map((v, a) => v - (this.n[a] * h - d[a]) / 2); this.long = long; this.scale = clamp(.85 / (long < 1 ? long : Math.sqrt(long)), .2, 5); }
  /* Works in small steps, so it can stop whenever the frame runs out of time */
  *work(gl) { if (!this.out) yield* this.fill(); this.load(gl); }
  *fill() {
    this.asked = true; const [W, H, D] = this.n, h = this.h, L = this.lo, G = new Float32Array(W * H * D); let spent = 0;
    for (const s of this.solids) {
      const a = [0, 1, 2].map(k => clamp(Math.floor((s.lo[k] - L[k]) / h - .5), 0, this.n[k] - 1)), b = [0, 1, 2].map(k => clamp(Math.ceil((s.hi[k] - L[k]) / h), 0, this.n[k] - 1));
      for (let k = a[2]; k <= b[2]; k++) { const z = L[2] + (k + .5) * h; for (let j = a[1]; j <= b[1]; j++) { const y = L[1] + (j + .5) * h, o = (k * H + j) * W; if (s.row) { const r = s.row(y, z); if (r) for (let i = Math.max(0, Math.round((r[0] - L[0]) / h)), e = Math.min(W, Math.round((r[1] - L[0]) / h)); i < e; i++) G[o + i] = 1; } else for (let i = a[0]; i <= b[0]; i++) if (!G[o + i] && s.inside(L[0] + (i + .5) * h, y, z)) G[o + i] = 1; } if ((spent += (b[0] - a[0] + 1) * (b[1] - a[1] + 1)) > 2500) { spent = 0; yield; } }
    }
    const blur = function* (F, r) { const T = new Float32Array(Math.max(W, H, D)); for (const [n, step, A, sa, B, sb] of [[W, 1, H, W, D, W * H], [H, W, W, 1, D, W * H], [D, W * H, W, 1, H, W]]) { const k = 1 / (2 * r + 1); for (let u = 0; u < B; u++) { for (let v = 0; v < A; v++) { const o = u * sb + v * sa; let sum = 0; for (let i = 0; i < n; i++) T[i] = F[o + i * step]; for (let i = -r; i <= r; i++) sum += i >= 0 && i < n ? T[i] : 0; for (let i = 0; i < n; i++) { F[o + i * step] = sum * k; sum += (i + r + 1 < n ? T[i + r + 1] : 0) - (i - r >= 0 ? T[i - r] : 0); } } if (u % 6 === 5) yield; } } };
    const B = G.slice(), out = new Uint8Array(W * H * D * 2); yield* blur(G, 1); for (let k = 0; k < G.length; k++) out[k * 2] = G[k] * 255 + .5; yield; yield* blur(B, 3); for (let k = 0; k < B.length; k++) out[k * 2 + 1] = B[k] * 255 + .5; this.out = out; yield;
  }
  load(gl) {
    const [W, H, D] = this.n, out = this.out, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + SLOT.uVol); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, W, H, D, 0, gl.RG, gl.UNSIGNED_BYTE, out); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); this.tex = t; this.solids = this.out = null;
  }
}
