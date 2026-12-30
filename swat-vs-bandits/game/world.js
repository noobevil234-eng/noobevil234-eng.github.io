// The solid world: what stops bullets, where you can stand, how bright it is, and how the computer players find their way.
import { clamp } from './look.js';

const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

// ---------- bullets against walls: a tree of boxes round the city's triangles ----------
class Tree {
  constructor(parts) {
    let n = 0; for (const [, I] of parts) n += I.length / 3; const T = new Float32Array(n * 9); let o = 0;
    for (const [P, I] of parts) for (let i = 0; i < I.length; i++) { const v = I[i] * 3; T[o++] = P[v]; T[o++] = P[v + 1]; T[o++] = P[v + 2]; }
    const C = new Float32Array(n * 3), ix = new Uint32Array(n); for (let i = 0; i < n; i++) { ix[i] = i; for (let a = 0; a < 3; a++) C[i * 3 + a] = (T[i * 9 + a] + T[i * 9 + 3 + a] + T[i * 9 + 6 + a]) / 3; }
    const box = [], kid = [], cnt = [], build = (s, e) => {
      const me = cnt.length; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let i = s; i < e; i++) { const t = ix[i] * 9; for (let k = 0; k < 9; k++) { const a = k % 3, v = T[t + k]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } for (let a = 0; a < 3; a++) { const v = C[ix[i] * 3 + a]; if (v < c[a]) c[a] = v; if (v > c[a + 3]) c[a + 3] = v; } }
      box.push(...b); kid.push(s); cnt.push(e - s); if (e - s <= 6) return me;
      const w = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], a = w[0] > w[1] && w[0] > w[2] ? 0 : w[1] > w[2] ? 1 : 2, m = (c[a] + c[a + 3]) / 2; let i = s, j = e - 1; while (i <= j) { if (C[ix[i] * 3 + a] < m) i++; else { const t = ix[i]; ix[i] = ix[j]; ix[j--] = t; } }
      if (i === s || i === e) i = (s + e) >> 1; cnt[me] = 0; build(s, i); kid[me] = build(i, e); return me;
    }; build(0, n);
    this.T = new Float32Array(n * 9); for (let i = 0; i < n; i++) this.T.set(T.subarray(ix[i] * 9, ix[i] * 9 + 9), i * 9); this.box = new Float32Array(box); this.kid = new Int32Array(kid); this.cnt = new Int32Array(cnt); this.st = new Int32Array(96); this.hit = -1;
  }
  // distance to the first wall along a ray, or `max`; any = stop at the first one found
  ray(ox, oy, oz, dx, dy, dz, max, any = false) {
    const { T, box, kid, cnt, st } = this, ix = 1 / (Math.abs(dx) < 1e-9 ? 1e-9 : dx), iy = 1 / (Math.abs(dy) < 1e-9 ? 1e-9 : dy), iz = 1 / (Math.abs(dz) < 1e-9 ? 1e-9 : dz); let sp = 1, best = max; st[0] = 0; this.hit = -1;
    while (sp) {
      const n = st[--sp], b = n * 6; let t0 = (box[b] - ox) * ix, t1 = (box[b + 3] - ox) * ix, lo = Math.min(t0, t1), hi = Math.max(t0, t1); t0 = (box[b + 1] - oy) * iy; t1 = (box[b + 4] - oy) * iy; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); t0 = (box[b + 2] - oz) * iz; t1 = (box[b + 5] - oz) * iz; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
      if (hi < Math.max(lo, 0) || lo > best) continue; if (!cnt[n]) { st[sp++] = kid[n]; st[sp++] = n + 1; continue; }
      for (let i = kid[n], e = i + cnt[n]; i < e; i++) {
        const t = i * 9, ax = T[t], ay = T[t + 1], az = T[t + 2], e1x = T[t + 3] - ax, e1y = T[t + 4] - ay, e1z = T[t + 5] - az, e2x = T[t + 6] - ax, e2y = T[t + 7] - ay, e2z = T[t + 8] - az, px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-10) continue;
        const iv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * iv; if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * iv; if (v < 0 || u + v > 1) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) * iv; if (d > 1e-4 && d < best) { best = d; this.hit = i; if (any) return best; }
      }
    } return best;
  }
  // which way the wall that was just hit faces, turned towards the shooter
  normal(out, dx, dy, dz) { const t = this.hit * 9, T = this.T; if (t < 0) return out.set(0, 1, 0); const ax = T[t + 3] - T[t], ay = T[t + 4] - T[t + 1], az = T[t + 5] - T[t + 2], bx = T[t + 6] - T[t], by = T[t + 7] - T[t + 1], bz = T[t + 8] - T[t + 2]; out.set(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx).normalize(); if (out.x * dx + out.y * dy + out.z * dz > 0) out.negate(); return out; }
}

const EDGE = 120;                                                                        // beyond this line lies the station, a small world of its own
export class World {
  // solid: what stops bullets and looks. soft: what stops only looks, such as the cloth walls of a cubicle
  constructor(level, solid, thin, soft) {
    const w = level.walk, run = bytes(w.run); this.w = w; this.u = w.unit || 1 / 200; this.f = new Uint8Array(w.nx * w.nz); for (let i = 0, o = 0; i < run.length; i += 2) { this.f.fill(run[i + 1], o, o + run[i]); o += run[i]; } if (w.fill) this.spread(); this.thin = thin;
    this.gl = level.gloom; this.g = bytes(level.gloom.rgb); this.nav = level.nav; this.spawn = level.spawn; this.own = this.tree = new Tree(solid); this.veil = soft && soft.length ? new Tree(soft) : null; this.gate = 0; this.things = []; this.lifts = []; this.shut = new Set();                     // tree: the one that was hit last
  }
  annex(w) { this.far = w; }
  // Things that are only there for a while, such as a parked van: boxes [x, y, z, x, y, z] that stop people and bullets.
  // The points of the road map that lie inside one are closed for as long
  block(boxes) { this.things = boxes; this.shut = new Set(); this.nav.p.forEach((p, i) => { if (boxes.some(b => p[0] > b[0] - .32 && p[0] < b[3] + .32 && p[1] > b[2] - .32 && p[1] < b[5] + .32)) this.shut.add(i); }); }
  // the first of those boxes along a ray, if it is nearer than `t`
  boxes(o, d, t, list = this.things) {
    for (const b of list) { let lo = 0, hi = t, ax = -1, sg = 0; for (let k = 0; k < 3; k++) { const p = k ? k === 1 ? o.y : o.z : o.x, v = k ? k === 1 ? d.y : d.z : d.x; if (Math.abs(v) < 1e-9) { if (p < b[k] || p > b[k + 3]) { lo = 1; hi = 0; } continue; } let a = (b[k] - p) / v, c = (b[k + 3] - p) / v, s = -1; if (a > c) { [a, c] = [c, a]; s = 1; } if (a > lo) { lo = a; ax = k; sg = s; } hi = Math.min(hi, c); } if (lo < hi && ax >= 0 && lo < t) { t = lo; const n = [0, 0, 0]; n[ax] = sg; this.tree = { loose: true, normal: out => out.set(...n) }; } } return t; }                       // loose: it will not be there for ever, so no bullet holes in it
  // the same for everything that moves or is only there for a while
  moving(o, d, t) { if (this.things.length) t = this.boxes(o, d, t); for (const l of this.lifts) if (l.near(o, d, t)) t = this.boxes(o, d, t, l.boxes); return t; }
  // every cloth wall between o and the place where a bullet stops: f(how far, which way it faces)
  through(o, d, max, f) { const v = this.veil; if (!v || o.x > EDGE) return 0; let t = 0, n = 0; while (n < 8) { const r = v.ray(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, d.x, d.y, d.z, max - t); if (r >= max - t) break; t += r; f(t, v); t += .004; n++; } return n; }
  // where nobody can stand, things still have to land on something: the height of the nearest floor
  spread() { const { nx, nz } = this.w, g = this.b = this.f.slice(); let q = []; for (let i = 0; i < g.length; i++) if (g[i] !== 255) q.push(i); while (q.length) { const n = []; for (const i of q) { const x = i % nx; for (const k of [x ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (k >= 0 && k < g.length && g[k] === 255) { g[k] = g[i]; n.push(k); } } q = n; } }
  // the lift whose cabin is here, whatever floor it is on
  lift(x, z) { for (const l of this.lifts) if (l.over(x, z)) return l; return null; }
  // height of the floor here, or NaN where nobody can stand
  at(x, z) { if (x > EDGE && this.far) return this.far.floorAt(x, z); return this.floorAt(x, z); }
  // the same for somebody who walks: not through a parked van, and not past the fence before a round has begun
  pass(x, z) { if (this.gate && Math.abs(z) < this.gate && x < EDGE) return NaN; for (const b of this.things) if (x > b[0] - .24 && x < b[3] + .24 && z > b[2] - .24 && z < b[5] + .24) return NaN; for (const l of this.lifts) if (l.bars(x, z)) return NaN; return this.at(x, z); }
  floorAt(x, z) { for (const l of this.lifts) if (l.over(x, z)) return l.y; const w = this.w, i = Math.floor((x - w.x0) / w.cs), j = Math.floor((z - w.z0) / w.cs), v = i < 0 || j < 0 || i >= w.nx || j >= w.nz ? 255 : this.f[j * w.nx + i]; return v === 255 ? NaN : v * this.u; }
  floor(x, z) { const h = this.at(x, z); if (h >= 0) return h; if (!this.b || x > EDGE) return 0; const w = this.w, i = clamp(Math.floor((x - w.x0) / w.cs), 0, w.nx - 1), j = clamp(Math.floor((z - w.z0) / w.cs), 0, w.nz - 1); return this.b[j * w.nx + i] * this.u; }
  // walk from p by dx, dz and glide along whatever is in the way; p has x and z
  slide(p, dx, dz, step = .45) {
    const h0 = this.floor(p.x, p.z), cs = this.w.cs, free = (x, z) => Math.abs(this.pass(x, z) - h0) <= step, go = (x, z) => { if (!free(p.x + x, p.z + z)) return false; p.x += x; p.z += z; return true; }; if (go(dx, dz)) return true;
    let nx = 0, nz = 0; for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) if ((i || j) && !free(p.x + i * cs, p.z + j * cs)) { const d = i * i + j * j; nx -= i / d; nz -= j / d; }
    const l = Math.hypot(nx, nz); if (l > 1e-6) { nx /= l; nz /= l; const k = Math.min(0, dx * nx + dz * nz); dx -= k * nx; dz -= k * nz; }
    return [0, .03, .08].some(q => go(dx + nx * q, dz + nz * q)) || go(dx, 0) || go(0, dz);
  }
  // can you walk in a straight line from a to b?
  open(ax, az, bx, bz, need = 0) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .16); let ph = this.pass(ax, az); if (!(ph >= 0)) return false; const sx = d > .01 ? -(bz - az) / d * need : 0, sz = d > .01 ? (bx - ax) / d * need : 0; for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = this.pass(x, z); if (!(Math.abs(h - ph) <= .42) || need && (!(this.pass(x + sx, z + sz) >= 0) || !(this.pass(x - sx, z - sz) >= 0))) return false; ph = h; } return true; }
  ray(o, d, max, any) { this.tree = o.x > EDGE && this.far ? this.far.own : this.own; const t = this.tree.ray(o.x, o.y, o.z, d.x, d.y, d.z, max, any); return this.things.length || this.lifts.length ? this.moving(o, d, t) : t; }
  // the same for a bomb on its way down: it breaks through ceilings that are marked as thin
  frail(x, y, z) { const t = this.thin; return !!t && y > t.h && t.at.some(f => x > f[0] && x < f[1] && z > f[2] && z < f[3]); }
  fall(o, d, max) { let t = 0; for (let i = 0; i < 12; i++) { const r = this.own.ray(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, d.x, d.y, d.z, max - t); if (r >= max - t) return max; t += r; this.tree = this.own; if (!this.frail(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) return t; t += .02; } return max; }
  // nothing but sky (or a thin ceiling) above this spot?
  sky(x, y, z) { const t = this.thin, r = this.own.ray(x, y, z, 0, 1, 0, 60, !t); return r >= 60 || this.frail(x, y + r, z); }
  sees(a, b) { if (a.x > EDGE && this.far) return this.far.see(a, b); return this.see(a, b); }
  see(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < .05) return true; if (this.own.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - .02, true) < l - .021) return false; if (this.veil && this.veil.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - .02, true) < l - .021) return false; if (!this.things.length && !this.lifts.length) return true; const t = this.tree, ok = this.moving(a, { x: dx / l, y: dy / l, z: dz / l }, l) >= l; this.tree = t; return ok; }
  // baked light at a spot, blended between the four nearest samples
  light(x, z, out) { return x > EDGE && this.far ? this.far.lit(x, z, out) : this.lit(x, z, out); }
  lit(x, z, out) { const g = this.gl, u = clamp(x - g.x0 - .5, 0, g.nx - 1.001), v = clamp(z - g.z0 - .5, 0, g.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = this.g, at = k => { const o = (j * g.nx + i) * 3 + k, q = g.nx * 3; return ((p[o] * (1 - a) + p[o + 3] * a) * (1 - b) + (p[o + q] * (1 - a) + p[o + q + 3] * a) * b) / 255; }; return out.set(at(0), at(1), at(2)); }
  // ---------- the road map ----------
  // the nearest spot somebody can stand on: people lean against walls, over tables and into corners
  snap(x, z) { const cs = this.w.cs; let best = null, bd = 1.1; for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) { const a = x + i * cs, b = z + j * cs, d = Math.hypot(a - x, b - z); if (d < bd && this.pass(a, b) >= 0) { bd = d; best = [a, b]; } } return best; }
  nearest(x, z, see = true) { const P = this.nav.p; let best = -1, bd = 1e9; if (see && !(this.pass(x, z) >= 0)) [x, z] = this.snap(x, z) || [x, z]; for (let i = 0; i < P.length; i++) { if (this.shut.has(i)) continue; const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd && (!see || d > 90 || this.open(x, z, P[i][0], P[i][1]))) { bd = d; best = i; } } return best >= 0 ? best : see ? this.nearest(x, z, false) : 0; }
  // lane: a strip [x, x] this one would rather walk in. nav.toll: junctions that cost extra, because you have to wait there (the cabins of the lifts)
  route(ax, az, bx, bz, lane) {
    const { p: P, l: L, toll: X } = this.nav, s = this.nearest(ax, az), e = this.nearest(bx, bz), G = new Map([[s, 0]]), from = new Map(), H = i => Math.hypot(P[i][0] - P[e][0], P[i][1] - P[e][1]), heap = [[H(s), s]], done = new Set(); let found = s === e;
    while (heap.length) { let k = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[k][0]) k = i; const [, n] = heap[k]; heap[k] = heap[heap.length - 1]; heap.pop(); if (done.has(n)) continue; if (n === e) { found = true; break; } done.add(n); for (const m of L[n]) { if (done.has(m) || this.shut.has(m)) continue; const g = G.get(n) + Math.hypot(P[n][0] - P[m][0], P[n][1] - P[m][1]) * (lane && !(P[m][0] > lane[0] && P[m][0] < lane[1]) ? 1.7 : 1) + (X && X.get(m) || 0); if (g < (G.get(m) ?? 1e9)) { G.set(m, g); from.set(m, n); heap.push([g + H(m), m]); } } }
    if (!found) return []; const o = [[bx, bz]]; for (let n = e; n !== undefined; n = from.get(n)) o.push(P[n]); return o.reverse();
  }
}
