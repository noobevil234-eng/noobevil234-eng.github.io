// The solid world: what stops bullets, where you can stand, how bright it is, and how the computer players find their way.
import { clamp } from './look.js';
import { Door } from './doors.js';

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
  // The walls close to somebody who stands at x, z: what lies between the heights y0 and y1 of every triangle nearby, seen from above. out: outlines, one after the other [corners, x, z, x, z, ...]
  around(x, z, y0, y1, r, out) {
    const { T, box, kid, cnt, st } = this, A = x - r, B = x + r, C = z - r, D = z + r; let sp = 1; st[0] = 0;
    while (sp) {
      const n = st[--sp], b = n * 6; if (box[b] > B || box[b + 3] < A || box[b + 1] > y1 || box[b + 4] < y0 || box[b + 2] > D || box[b + 5] < C) continue; if (!cnt[n]) { st[sp++] = kid[n]; st[sp++] = n + 1; continue; }
      for (let i = kid[n], e = i + cnt[n]; i < e; i++) {
        const t = i * 9; if (Math.min(T[t], T[t + 3], T[t + 6]) > B || Math.max(T[t], T[t + 3], T[t + 6]) < A || Math.min(T[t + 2], T[t + 5], T[t + 8]) > D || Math.max(T[t + 2], T[t + 5], T[t + 8]) < C || Math.min(T[t + 1], T[t + 4], T[t + 7]) > y1 || Math.max(T[t + 1], T[t + 4], T[t + 7]) < y0) continue;
        let p = CUT[0], q = CUT[1], k = 3; for (let j = 0; j < 9; j++) p[j] = T[t + j];
        for (let side = 0; side < 2 && k; side++) { let m = 0; const at = side ? y1 : y0, sg = side ? -1 : 1; for (let j = 0; j < k; j++) { const a = j * 3, c = (j + 1) % k * 3, da = (p[a + 1] - at) * sg, dc = (p[c + 1] - at) * sg; if (da >= 0) { q[m++] = p[a]; q[m++] = p[a + 1]; q[m++] = p[a + 2]; } if (da >= 0 !== dc >= 0) { const f = da / (da - dc); q[m++] = p[a] + (p[c] - p[a]) * f; q[m++] = at; q[m++] = p[a + 2] + (p[c + 2] - p[a + 2]) * f; } } k = m / 3; [p, q] = [q, p]; }
        if (!k) continue; out.push(k); for (let j = 0; j < k; j++) out.push(p[j * 3], p[j * 3 + 2]);
      }
    } return out;
  }
  // which way the wall that was just hit faces, turned towards the shooter
  normal(out, dx, dy, dz) { const t = this.hit * 9, T = this.T; if (t < 0) return out.set(0, 1, 0); const ax = T[t + 3] - T[t], ay = T[t + 4] - T[t + 1], az = T[t + 5] - T[t + 2], bx = T[t + 6] - T[t], by = T[t + 7] - T[t + 1], bz = T[t + 8] - T[t + 2]; out.set(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx).normalize(); if (out.x * dx + out.y * dy + out.z * dz > 0) out.negate(); return out; }
}

// Somebody with the radius r at x, z, between such outlines: true if one of them is in the way; then OUT is the shortest step out of the one that is most in the way
const CUT = [new Float64Array(24), new Float64Array(24)], CLOSE = [], OUT = [0, 0];
function press(L, x, z, r) {
  let worst = 1e-4; for (let k = 0; k < L.length;) {
    const n = L[k++]; let d = 1e9, cx = 0, cz = 0, side = 0, inside = n > 2; for (let i = 0; i < n; i++) { const a = k + i * 2, b = k + (i + 1) % n * 2, ex = L[b] - L[a], ez = L[b + 1] - L[a + 1], px = x - L[a], pz = z - L[a + 1], l = ex * ex + ez * ez, t = l > 1e-12 ? clamp((px * ex + pz * ez) / l, 0, 1) : 0, qx = px - ex * t, qz = pz - ez * t, q = qx * qx + qz * qz; if (q < d) { d = q; cx = qx; cz = qz; } if (inside) { const s = ex * pz - ez * px; if (Math.abs(s) > 1e-9) { if (s * side < 0) inside = false; side = s; } } }
    k += n * 2; d = Math.sqrt(d); const deep = inside && side ? r + d : r - d; if (deep <= worst) continue; worst = deep; if (d < 1e-5) { OUT[0] = deep; OUT[1] = 0; } else { const s = deep / d * (inside && side ? -1 : 1); OUT[0] = cx * s; OUT[1] = cz * s; } }
  return worst > 1e-4; }

const EDGE = 120, KNEE = .5, SEATS = 14, STEP = .45, BODY = .20, HEAD = .13, LEAN = .46;                                                            // beyond this line lies the station, a small world of its own. KNEE: a floor up to this much above you still counts as the one you stand on
// Some maps have floors one above the other (`decks`). Then every question about a spot needs a height as well: it is answered for the highest floor that is not
// above your knees. In the grids 255 means that nobody can stand there, 254 that there is no floor: look at the one below. Stairs belong to the floor they start from.
export class World {
  // solid: what stops bullets and looks. soft: what stops only looks, such as the cloth walls of a cubicle
  constructor(level, solid, thin, soft) {
    const w = level.walk, grid = b64 => { const run = bytes(b64), f = new Uint8Array(w.nx * w.nz); for (let i = 0, o = 0; i < run.length; i += 2) { f.fill(run[i + 1], o, o + run[i]); o += run[i]; } return f; }; this.w = w; this.u = w.unit || 1 / 200; this.decks = w.floors ? w.floors.map(d => { const f = grid(d.run); return { y: d.y, f, b: this.spread(f) }; }) : null; if (!this.decks) { this.f = grid(w.run); if (w.fill) this.b = this.spread(this.f); } this.thin = thin;
    this.gl = level.gloom; this.g = level.gloom.floors ? null : bytes(level.gloom.rgb); if (this.decks) this.decks.forEach((d, k) => { d.g = bytes(level.gloom.floors[k]); }); this.nav = level.nav; this.bars = level.bars || null; this.spawn = level.spawn; this.own = this.tree = new Tree(solid); this.veil = soft && soft.length ? new Tree(soft) : null; this.gate = 0; this.things = []; this.lifts = []; this.doors = []; this.hatch = null; this.shut = new Set(); this.chart();                     // tree: the one that was hit last
    this.spawn = { s: this.seats(level.spawn.s, level.spawn.b), b: this.seats(level.spawn.b, level.spawn.s) };
  }
  // The level files have six places for each side to start from. Here come more of them, in the same room and an arm's length and a half apart, so that ten people don't stand in each other
  seats(l, others, n = SEATS) {
    const middle = l => [0, 1].map(k => l.reduce((s, q) => s + q[k], 0) / l.length), out = l.map(s => [...s]), y = l[0][3], h0 = this.at(l[0][0], l[0][1], y), mid = middle(l), far = middle(others), room = [], ok = (x, z) => Math.abs(this.at(x, z, y) - h0) < .12; if (!(h0 >= 0)) return out;
    for (let x = mid[0] - 7; x <= mid[0] + 7; x += .5) for (let z = mid[1] - 6; z <= mid[1] + 6; z += .5) { let free = ok(x, z) && Math.hypot(x - far[0], z - far[1]) > Math.hypot(x - mid[0], z - mid[1]) + .8; for (let k = 0; k < 8 && free; k++) free = ok(x + Math.sin(k * Math.PI / 4) * .5, z + Math.cos(k * Math.PI / 4) * .5); if (free && l.some(s => Math.hypot(s[0] - x, s[1] - z) < 4.5 && this.open(x, z, s[0], s[1], .3, y))) room.push([x, z]); }
    while (out.length < n && room.length) { let best = -1, bs = 1.15; room.forEach((p, i) => { const d = Math.min(...out.map(s => Math.hypot(s[0] - p[0], s[1] - p[1]))), c = Math.min(d, 2.2) - Math.hypot(p[0] - mid[0], p[1] - mid[1]) * .06; if (d >= 1.15 && c > bs - 1.15 + .01) { bs = c + 1.15; best = i; } }); if (best < 0) break; const [q] = room.splice(best, 1), near = l.reduce((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) < Math.hypot(b[0] - q[0], b[1] - q[1]) ? a : b); out.push([q[0], q[1], ...near.slice(2)]); }
    return out; }
  annex(w) { this.far = w; }
  // Things that are only there for a while, such as a parked van: boxes [x, y, z, x, y, z] that stop people and bullets.
  // The points of the road map that lie inside one are closed for as long
  block(boxes) { this.things = boxes; this.shut = new Set(); this.nav.p.forEach((p, i) => { if (boxes.some(b => p[0] > b[0] - .32 && p[0] < b[3] + .32 && p[1] > b[2] - .32 && p[1] < b[5] + .32 && this.level(b, p[2]))) this.shut.add(i); }); }
  // is a box in the way of somebody whose feet are at height y?
  level(b, y) { return !this.decks || y === undefined || y > b[1] - 1.6 && y < b[4] - .1; }
  // the first of those boxes along a ray, if it is nearer than `t`
  boxes(o, d, t, list = this.things) {
    for (const b of list) { let lo = 0, hi = t, ax = -1, sg = 0; for (let k = 0; k < 3; k++) { const p = k ? k === 1 ? o.y : o.z : o.x, v = k ? k === 1 ? d.y : d.z : d.x; if (Math.abs(v) < 1e-9) { if (p < b[k] || p > b[k + 3]) { lo = 1; hi = 0; } continue; } let a = (b[k] - p) / v, c = (b[k + 3] - p) / v, s = -1; if (a > c) { [a, c] = [c, a]; s = 1; } if (a > lo) { lo = a; ax = k; sg = s; } hi = Math.min(hi, c); } if (lo < hi && ax >= 0 && lo < t) { t = lo; const n = [0, 0, 0]; n[ax] = sg; this.tree = { loose: true, normal: out => out.set(...n) }; } } return t; }                       // loose: it will not be there for ever, so no bullet holes in it
  // the same for everything that moves or is only there for a while
  moving(o, d, t) { if (this.things.length) t = this.boxes(o, d, t); for (const l of this.lifts) if (l.near(o, d, t)) t = this.boxes(o, d, t, l.boxes); const was = t; for (const q of this.doors) t = q.ray(o, d, t); if (t < was) { const [q, s] = Door.hit; this.tree = { loose: true, door: q, normal: out => out.set(q.c * s, 0, -q.s * s) }; } return t; }
  // every cloth wall between o and the place where a bullet stops: f(how far, which way it faces)
  through(o, d, max, f) { const v = this.veil; if (!v || o.x > EDGE) return 0; let t = 0, n = 0; while (n < 8) { const r = v.ray(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, d.x, d.y, d.z, max - t); if (r >= max - t) break; t += r; f(t, v); t += .004; n++; } return n; }
  // where nobody can stand, things still have to land on something: the height of the nearest floor
  spread(f) { const { nx, nz } = this.w, g = f.slice(), none = this.w.floors ? 254 : 255; let q = []; for (let i = 0; i < g.length; i++) if (g[i] < none) q.push(i); while (q.length) { const n = []; for (const i of q) { const x = i % nx; for (const k of [x ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (k >= 0 && k < g.length && g[k] === 255) { g[k] = g[i]; n.push(k); } } q = n; } return g; }
  // the lift whose cabin is here, whatever floor it is on
  lift(x, z) { for (const l of this.lifts) if (l.over(x, z)) return l; return null; }
  // height of the floor here, or NaN where nobody can stand. y: about where your feet are
  at(x, z, y) { if (x > EDGE && this.far) return this.far.floorAt(x, z); return this.floorAt(x, z, y); }
  // the same for somebody who walks: not through a parked van, and not past the fence before a round has begun
  pass(x, z, y, but) { return this.busy(x, z, y, but) ? NaN : this.at(x, z, y); }
  // is there something in the way here that is not always there?
  busy(x, z, y, but) { if (this.gate && Math.abs(z) < this.gate && x < EDGE) return true; if (this.hatch) { const q = this.barred(x, z, y); if (q && q !== but) return true; } for (const b of this.things) if (x > b[0] - .24 && x < b[3] + .24 && z > b[2] - .24 && z < b[5] + .24 && this.level(b, y)) return true; for (const l of this.lifts) if (l.bars(x, z, y)) return true; return false; }
  // the leaf of a door that stands right here (only while doors can move: doors.js)
  barred(x, z, y) { const H = this.hatch, w = this.w, i = Math.floor((x - w.x0) / w.cs), j = Math.floor((z - w.z0) / w.cs); if (!H || i < 0 || j < 0 || i >= w.nx || j >= w.nz) return null; const l = H.l[H.at[j * w.nx + i]]; if (l) for (const q of l) if (q.bars(x, z, y)) return q; return null; }
  floorAt(x, z, y) { for (const l of this.lifts) if (l.over(x, z)) return l.y; const w = this.w, i = Math.floor((x - w.x0) / w.cs), j = Math.floor((z - w.z0) / w.cs); if (i < 0 || j < 0 || i >= w.nx || j >= w.nz) return NaN; const n = j * w.nx + i; if (!this.decks) { const v = this.f[n]; return v === 255 ? NaN : v * this.u; } const k = this.under(n, y, 'f'); return k < 0 ? NaN : this.decks[k].y + this.decks[k].f[n] * this.u; }
  // which of the floors above each other it is; -1: none
  under(n, y, g) { if (y === undefined) { y = 1e9; if (World.asked) World.asked(); } const D = this.decks, top = y + KNEE; for (let k = D.length - 1; k >= 0; k--) { if (D[k].y > top) continue; const v = D[k][g][n]; if (v === 254) continue; if (v === 255) return -1; if (D[k].y + v * this.u <= top) return k; } return -1; }
  deck(x, z, y) { if (!this.decks) return 0; const w = this.w, i = clamp(Math.floor((x - w.x0) / w.cs), 0, w.nx - 1), j = clamp(Math.floor((z - w.z0) / w.cs), 0, w.nz - 1), k = this.under(j * w.nx + i, y, 'b'); return Math.max(0, k); }
  floor(x, z, y) { const h = this.at(x, z, y); if (h >= 0) return h; if (x > EDGE || !this.b && !this.decks) return 0; const w = this.w, i = clamp(Math.floor((x - w.x0) / w.cs), 0, w.nx - 1), j = clamp(Math.floor((z - w.z0) / w.cs), 0, w.nz - 1), n = j * w.nx + i; if (!this.decks) return this.b[n] * this.u; const k = this.under(n, y, 'b'); return k < 0 ? 0 : this.decks[k].y + this.decks[k].b[n] * this.u; }
  // walk from p by dx, dz and glide along whatever is in the way; p has x and z, y is where the feet are
  slide(p, dx, dz, y, step = .45) {
    const h0 = this.floor(p.x, p.z, y), cs = this.w.cs, but = this.hatch ? this.barred(p.x, p.z, h0) : null, free = (x, z) => Math.abs(this.pass(x, z, h0, but) - h0) <= step, go = (x, z) => { if (!free(p.x + x, p.z + z)) return false; p.x += x; p.z += z; return true; }; if (go(dx, dz)) return true;
    let nx = 0, nz = 0; for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) if ((i || j) && !free(p.x + i * cs, p.z + j * cs)) { const d = i * i + j * j; nx -= i / d; nz -= j / d; }
    const l = Math.hypot(nx, nz); if (l > 1e-6) { nx /= l; nz /= l; const k = Math.min(0, dx * nx + dz * nz); dx -= k * nx; dz -= k * nz; }
    return [0, .03, .08].some(q => go(dx + nx * q, dz + nz * q)) || go(dx, 0) || go(0, dz);
  }
  // ---------- real people ----------
  // The squares of the walking grid are made for the computer players, who need plenty of room on all sides. You get through every gap your shoulders fit in, and right up to
  // walls and tables: where the grid says no, the walls themselves decide. bars: fences and railings, which no bullet cares about [x, z, x, z, y below, y above]
  walls(x, z, y0, y1, r) { CLOSE.length = 0; const L = (x > EDGE && this.far || this).own.around(x, z, y0, y1, r, CLOSE); if (this.bars) for (const b of this.bars) if (b[4] < y1 && b[5] > y0 && Math.min(b[0], b[2]) < x + r && Math.max(b[0], b[2]) > x - r && Math.min(b[1], b[3]) < z + r && Math.max(b[1], b[3]) > z - r) L.push(2, b[0], b[1], b[2], b[3]); return this.veil && x < EDGE ? this.veil.around(x, z, y0, y1, r, L) : L; }
  // the ground right under somebody, also where the grid says no
  sole(x, z, y) { const g = this.at(x, z, y); if (Math.abs(g - y) <= KNEE) return g; const t = (x > EDGE && this.far || this).own.ray(x, y + STEP + .01, z, 0, -1, 0, 1); return t < 1 ? y + STEP + .01 - t : this.floor(x, z, y); }
  // the height of the floor at x, z for somebody who comes from the height h, or NaN if he can't stand there. Squares that are closed count only next to an open one
  room(x, z, h, but) {
    if (this.busy(x, z, h, but)) return NaN; const g = this.at(x, z, h); if (Math.abs(g - h) <= STEP) return g; for (const q of this.doors) if (q.bars(x, z, h)) return NaN;
    let near = false; for (let k = 0; k < 16 && !near; k++) { const a = k * Math.PI / 4, r = k < 8 ? .25 : .5; near = Math.abs(this.at(x + Math.sin(a) * r, z + Math.cos(a) * r, h) - h) <= STEP; } if (!near) return NaN;
    const t = (x > EDGE && this.far || this).own.ray(x, h + STEP + .01, z, 0, -1, 0, STEP * 2); return t < STEP * 2 ? h + STEP + .01 - t : NaN; }
  // Walk from p by dx, dz and glide along whatever is in the way. y: where your feet are, top: how high your head is (you may be a little taller than a low arch). Returns how high your feet are then
  glide(p, dx, dz, y, top) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .07)); dx /= n; dz /= n; let h = this.sole(p.x, p.z, y);
    for (let i = 0; i < n; i++) {
      let x = p.x + dx, z = p.z + dz; const L = this.walls(x, z, h + STEP + .02, clamp(top, h + .7, h + 1.62), BODY + .12); for (let k = 0; k < 8 && L.length && press(L, x, z, BODY); k++) { x += OUT[0]; z += OUT[1]; }
      const f = L.length && press(L, x, z, BODY - .02) ? NaN : this.room(x, z, h, this.hatch ? this.barred(p.x, p.z, h) : null); if (f === f) { p.x = x; p.z = z; h = f; } else if (this.slide(p, dx, dz, h)) h = this.sole(p.x, p.z, h); else break; }
    return h; }
  // Staff flying (player.js): move at any height. Walls in the way push you back; you stay inside the map and on your side of the station's line. false: the way is shut
  fly(p, dx, dz, y0, y1, free) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .07)), w = this.w, far = p.x > EDGE; dx /= n; dz /= n;
    for (let i = 0; i < n; i++) {
      let x = p.x + dx, z = p.z + dz; if ((x > EDGE) !== far) return false;
      if (!far && (x < w.x0 + .5 || z < w.z0 + .5 || x > w.x0 + w.nx * w.cs - .5 || z > w.z0 + w.nz * w.cs - .5)) return false;
      if (free) { p.x = x; p.z = z; continue; } const L = this.walls(x, z, y0, y1, BODY + .12); for (let k = 0; k < 8 && L.length && press(L, x, z, BODY); k++) { x += OUT[0]; z += OUT[1]; }
      if (L.length && press(L, x, z, BODY - .02)) return false; p.x = x; p.z = z; }
    return true; }
  // Your head can be further on than your feet: over a table, over a wall that is low enough. n: [x, z] from your feet to your head, cut down to what is possible; y: how high your head is
  crane(x, z, n, y) {
    let l = Math.hypot(n[0], n[1]); if (l < .004) return; const ux = n[0] / l, uz = n[1] / l; l = Math.min(l, LEAN); l = Math.min(l, Math.max(0, this.ray({ x, y: y - .04, z }, { x: ux, y: 0, z: uz }, l + HEAD, true) - HEAD)); let a = x + ux * l, b = z + uz * l;
    const L = this.walls(a, b, y - .17, y + .10, HEAD + .1); for (let k = 0; k < 6 && L.length && press(L, a, b, HEAD); k++) { a += OUT[0]; b += OUT[1]; } if (L.length && press(L, a, b, HEAD - .02)) n[0] = n[1] = 0; else { n[0] = a - x; n[1] = b - z; } }
  // can you walk in a straight line from a to b? need: how much room there has to be on both sides. ay, by: how high they are. every: how closely to look
  open(ax, az, bx, bz, need = 0, ay, by, every = .16) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / every); let ph = this.pass(ax, az, ay); if (!(ph >= 0)) return false; const sx = d > .01 ? -(bz - az) / d * need : 0, sz = d > .01 ? (bx - ax) / d * need : 0; for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = this.pass(x, z, ph); if (!(Math.abs(h - ph) <= .42) || need && (!(this.pass(x + sx, z + sz, ph) >= 0) || !(this.pass(x - sx, z - sz, ph) >= 0))) return false; ph = h; } return by === undefined || Math.abs(ph - by) < .7; }
  ray(o, d, max, any) { this.tree = o.x > EDGE && this.far ? this.far.own : this.own; const t = this.tree.ray(o.x, o.y, o.z, d.x, d.y, d.z, max, any); return this.things.length || this.lifts.length || this.doors.length ? this.moving(o, d, t) : t; }
  // the same for a bomb on its way down: it breaks through ceilings that are marked as thin
  frail(x, y, z) { const t = this.thin; return !!t && y > t.h && t.at.some(f => x > f[0] && x < f[1] && z > f[2] && z < f[3]); }
  fall(o, d, max) { let t = 0; for (let i = 0; i < 12; i++) { const r = this.own.ray(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, d.x, d.y, d.z, max - t); if (r >= max - t) return max; t += r; this.tree = this.own; if (!this.frail(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) return t; t += .02; } return max; }
  // nothing but sky (or a thin ceiling) above this spot?
  sky(x, y, z) { const t = this.thin, r = this.own.ray(x, y, z, 0, 1, 0, 60, !t); return r >= 60 || this.frail(x, y + r, z); }
  sees(a, b) { if (a.x > EDGE && this.far) return this.far.see(a, b); return this.see(a, b); }
  see(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < .05) return true; if (this.own.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - .02, true) < l - .021) return false; if (this.veil && this.veil.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - .02, true) < l - .021) return false; if (!this.things.length && !this.lifts.length && !this.doors.length) return true; const t = this.tree, ok = this.moving(a, { x: dx / l, y: dy / l, z: dz / l }, l) >= l; this.tree = t; return ok; }
  // baked light at a spot, blended between the four nearest samples
  light(x, z, out, y) { return x > EDGE && this.far ? this.far.lit(x, z, out) : this.lit(x, z, out, y); }
  lit(x, z, out, y) { const g = this.gl, u = clamp(x - g.x0 - .5, 0, g.nx - 1.001), v = clamp(z - g.z0 - .5, 0, g.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = this.decks ? this.decks[this.story(y)].g : this.g, at = k => { const o = (j * g.nx + i) * 3 + k, q = g.nx * 3; return ((p[o] * (1 - a) + p[o + 3] * a) * (1 - b) + (p[o + q] * (1 - a) + p[o + q + 3] * a) * b) / 255; }; return out.set(at(0), at(1), at(2)); }
  // for every junction: how much of the way from the SWAT base to the bandits' base lies behind you there, 0 to 1
  far_(from) { const { p: P, l: L } = this.nav, d = new Float64Array(P.length).fill(1e9), q = [[0, from]]; d[from] = 0; while (q.length) { let k = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[k][0]) k = i; const [g, n] = q[k]; q[k] = q[q.length - 1]; q.pop(); if (g > d[n]) continue; for (const m of L[n]) { const c = g + Math.hypot(P[n][0] - P[m][0], P[n][1] - P[m][1], (P[n][2] || 0) - (P[m][2] || 0)); if (c < d[m] - .01) { d[m] = c; q.push([c, m]); } } } return d; }
  chart() { if (!this.nav.p.length) return; const [a, b] = ['s', 'b'].map(k => { const s = this.spawn[k][0]; return this.far_(this.nearest(s[0], s[1], true, s[3])); }); this.ahead = Array.from(a, (v, i) => v / Math.max(.1, v + b[i])); }
  // on which floor something is that is at height y
  story(y) { const D = this.decks; if (!D) return 0; if (y === undefined && World.asked) World.asked(); let k = D.length - 1; while (k > 0 && D[k].y > y + KNEE) k--; return k; }
  // ---------- the road map ----------
  // which point of a way to walk to: the next one when this one is reached, or when it is close and nothing stands between you and the next
  along(x, z, y, path, i) { while (i < path.length - 1) { const p = path[i], n = path[i + 1], d = Math.hypot(p[0] - x, p[1] - z); if (d > .55 || this.decks && Math.abs(p[2] - y) > 1.4 || d > .09 && !this.lift(p[0], p[1]) && !this.lift(n[0], n[1]) && !this.open(x, z, n[0], n[1], .06, y, n[2], .07)) break; i++; } return i; }
  // the nearest spot somebody can stand on: people lean against walls, over tables and into corners
  snap(x, z, y) { const cs = this.w.cs; let best = null, bd = 1.1; for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) { const a = x + i * cs, b = z + j * cs, d = Math.hypot(a - x, b - z); if (d < bd && this.pass(a, b, y) >= 0 && (!this.lift(a, b) || this.lift(x, z))) { bd = d; best = [a, b]; } } return best; }
  nearest(x, z, see = true, y) { const P = this.nav.p, D = this.decks; let best = -1, bd = 1e9; if (see && !(this.pass(x, z, y) >= 0)) [x, z] = this.snap(x, z, y) || [x, z]; for (let i = 0; i < P.length; i++) { if (this.shut.has(i)) continue; const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2 + (D && y !== undefined ? 6 * (P[i][2] - y) ** 2 : 0); if (d < bd && (!see || d < 90 && this.open(x, z, P[i][0], P[i][1], 0, y, P[i][2]))) { bd = d; best = i; } } return best >= 0 ? best : see ? this.nearest(x, z, false, y) : 0; }
  // the junction to start from, and the way to where it can be seen: in a nook between two desks you have to feel your way out first, square by square
  door(x, z, y) {
    const P = this.nav.p, D = this.decks, l = []; for (let i = 0; i < P.length; i++) if (!this.shut.has(i) && Math.hypot(P[i][0] - x, P[i][1] - z) < 9 && !(D && y !== undefined && Math.abs(P[i][2] - y) > 2.4)) { if (Math.abs(P[i][0] - x) + Math.abs(P[i][1] - z) < .05) return [i, []]; l.push(i); }
    const from = (a, b, h, need, bd = 1e9) => { let best = -1; for (const i of l) { const d = (P[i][0] - a) ** 2 + (P[i][1] - b) ** 2 + (D && h !== undefined ? 6 * (P[i][2] - h) ** 2 : 0); if (d < bd && this.open(a, b, P[i][0], P[i][1], need, h, P[i][2])) { bd = d; best = i; } } return best; };
    const on = []; if (!(this.pass(x, z, y) >= 0)) { const s = this.snap(x, z, y); if (!s) return [this.nearest(x, z, false, y), []]; [x, z] = s; on.push([x, z, y]); } let n = from(x, z, y, .1); if (n >= 0) return [n, on];
    const { cs, x0, z0 } = this.w, i0 = Math.floor((x - x0) / cs), j0 = Math.floor((z - z0) / cs), q = [[i0, j0, this.pass(x, z, y), -1]], seen = new Set([i0 + ',' + j0]), at = c => [x0 + (c[0] + .5) * cs, z0 + (c[1] + .5) * cs, c[2]];
    for (let k = 0; k < q.length && k < 150; k++) { const c = q[k], p = at(c); if ((n = from(...p, .1, 7)) >= 0) { const o = []; for (let m = k; m >= 0; m = q[m][3]) o.push(at(q[m])); return [n, [...on, ...o.reverse()]]; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = c[0] + a, j = c[1] + b, id = i + ',' + j; if (seen.has(id)) continue; seen.add(id); const h = this.pass(x0 + (i + .5) * cs, z0 + (j + .5) * cs, c[2]); if (Math.abs(h - c[2]) <= .42) q.push([i, j, h, k]); } }
    n = from(x, z, y, 0); return [n >= 0 ? n : this.nearest(x, z, true, y), on]; }
  // is a junction in somebody's lane? [x, x], and maybe a third number: -1 only under the ground, 1 only above it
  within(p, l) { return p[0] > l[0] && p[0] < l[1] && (!l[2] || p[2] < -1.4 === l[2] < 0); }
  // lane: a strip [x, x] this one would rather walk in. nav.toll: junctions that cost extra, because you have to wait there (the cabins of the lifts); walk: without those
  // more: f(from, to) what else a stretch costs this one, for example a door that is shut
  route(ax, az, bx, bz, lane, ay, by, walk, more) {
    const { p: P, l: L, toll: X } = this.nav, up = this.decks ? (a, b) => P[a][2] - P[b][2] : () => 0, [s, out] = this.door(ax, az, ay), [e, into] = this.door(bx, bz, by), G = new Map([[s, 0]]), from = new Map(), H = i => Math.hypot(P[i][0] - P[e][0], P[i][1] - P[e][1], up(i, e)), heap = [[H(s), s]], done = new Set(); let found = s === e;
    while (heap.length) { let k = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[k][0]) k = i; const [, n] = heap[k]; heap[k] = heap[heap.length - 1]; heap.pop(); if (done.has(n)) continue; if (n === e) { found = true; break; } done.add(n); for (const m of L[n]) { if (done.has(m) || this.shut.has(m) || walk && X && X.has(m)) continue; const g = G.get(n) + Math.hypot(P[n][0] - P[m][0], P[n][1] - P[m][1], up(n, m)) * (lane && !this.within(P[m], lane) ? 1.7 : 1) + (X && X.get(m) || 0) + (more ? more(n, m) : 0); if (g < (G.get(m) ?? 1e9)) { G.set(m, g); from.set(m, n); heap.push([g + H(m), m]); } } }
    if (!found) return []; const o = [[bx, bz, by], ...into]; for (let n = e; n !== undefined; n = from.get(n)) o.push(P[n]); return [...out, ...o.reverse()];
  }
}
