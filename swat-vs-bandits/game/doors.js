// The doors inside a building. Where they hang stands in the map's level file: doors: [{ at: [x, y, z] of the hinge, shut, open: which way the leaf points then
// (an angle, 0 is +z), w, h: how big it is, kind: which part of the model it is, free: squares of the walk grid that are only closed because the leaf stands there
// when it is open, shy: it is only there when doors can move }]. They stop bullets, and nobody can see through them. In most modes they just stand open.
//
// RUN HIDE FIGHT arms them (`arm`): then they have a lock and two hinges, and they move.
//   Take the handle or the edge and pull. A door that is shut keeps the killer out: he has to knock it down (hands, shoulder, gun: a few hard hits), or shoot
//   its lock or both hinges off. Things in front of it (things.js) and a hand on the handle make it hold longer. A door that is down stays down for the round.
// The hub keeps the truth about every door; whoever moves one tells the hub, and the hub tells everybody.
import * as THREE from 'three';
import { clamp, rnd, material } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), Z = V(0, 0, 1), a1 = V(), a2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), THICK = .032, r2 = v => Math.round(v * 100);
const near = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
export const TOUGH = { hits: 3, pile: 2, hold: 2, lock: 2, pin: 2 };                    // blows it takes, more for every thing in front of it (two count) and for a hand on it; bullets for the lock, for each hinge
const HANDLE = [1.02, 1.05], PINS = [.36, 1.86], AJAR = .08, STUCK = .25, WIDE = 1.32;   // where the lock sits, how high the hinges. Angles: not quite shut, as far as it goes with things in front of it, open enough to walk through
const CUE = { OPEN: 1, SHUT: 2, RATTLE: 3, HIT: 4, LOCK: 5, PIN: 6, FALL: 7 };

export class Door {
  constructor(d, i) { this.i = i; [this.x, this.y, this.z] = d.at; this.shut = d.shut; this.rest = d.open; this.arc = near(d.shut, d.open); const n = Math.abs(this.arc); this.ajar = AJAR / n; this.jam = STUCK / n; this.wide = Math.min(.86, WIDE / n); this.fast = 4.1 / n; this.w = d.w; this.h = d.h; this.kind = d.kind; this.free = d.free || []; this.whole(); }
  // like new, and open
  whole() { this.k = 1; this.lock = TOUGH.lock; this.pins = [TOUGH.pin, TOUGH.pin]; this.hits = 0; this.off = 0; this.tip = 0; this.fell = 0; this.shake = 0; this.by = null; this.goal = null; this.to = null; this.turn(this.rest); }
  turn(a) { this.a = a; this.s = Math.sin(a); this.c = Math.cos(a); }
  // k: 1 wide open, 0 shut
  set(k) { this.k = k; this.turn(this.shut + this.arc * k); }
  get latched() { return !this.off && this.lock > 0 && this.k < .02; }
  get fresh() { return this.k === 1 && this.lock === TOUGH.lock && this.pins[0] === TOUGH.pin && this.pins[1] === TOUGH.pin && !this.hits && !this.off; }
  // is there room to walk through here?
  get gap() { return !!this.off || this.k >= this.wide; }
  // a spot seen from the hinge: how far along the leaf, and how far beside it
  local(x, z) { const dx = x - this.x, dz = z - this.z; return [dx * this.s + dz * this.c, dx * this.c - dz * this.s]; }
  // the same for the doorway: along the line where the leaf is when it is shut, and on which side of it
  way(x, z) { const s = Math.sin(this.shut), c = Math.cos(this.shut), dx = x - this.x, dz = z - this.z; return [dx * s + dz * c, dx * c - dz * s]; }
  spot(u, v, out) { const s = Math.sin(this.shut), c = Math.cos(this.shut); return out.set(this.x + s * u + c * v, this.y, this.z + c * u - s * v); }
  // nobody can stand here because of the leaf
  bars(x, z, y) { if (this.off || y !== undefined && Math.abs(y - this.y) > 1.4) return false; const [u, v] = this.local(x, z), e = u < 0 ? -u : u > this.w - .04 ? u - this.w + .04 : 0; return e * e + v * v < .0576; }
  // does the leaf itself stand across the way from a to b?
  across(ax, az, bx, bz, y) { if (Math.abs(y - this.y) > 1.4) return false; const [u, v] = this.local(ax, az), [p, w] = this.local(bx, bz); if (v * w > 0 && Math.min(Math.abs(v), Math.abs(w)) > .2) return false; const k = Math.abs(v - w) < 1e-6 ? 0 : Math.min(1, Math.max(0, v / (v - w))), m = u + (p - u) * k; return m > 0 && m < this.w + .15; }
  // how far along a ray the leaf is, or t if it is further away than that
  ray(o, d, t) {
    if (this.off) return t; const x = o.x - this.x, y = o.y - this.y, z = o.z - this.z, u = x * this.s + z * this.c, v = x * this.c - z * this.s, du = d.x * this.s + d.z * this.c, dv = d.x * this.c - d.z * this.s; let lo = 0, hi = t, sg = 0; if (Math.abs(dv) < 1e-9) { if (Math.abs(v) > THICK) return t; } else { let a = (-THICK - v) / dv, b = (THICK - v) / dv; if (a > b) [a, b] = [b, a]; lo = Math.max(lo, a); hi = Math.min(hi, b); sg = dv > 0 ? -1 : 1; }
    for (const [p, q, m] of [[u, du, this.w], [y, d.y, this.h]]) { if (Math.abs(q) < 1e-9) { if (p < 0 || p > m) return t; continue; } let a = -p / q, b = (m - p) / q; if (a > b) [a, b] = [b, a]; lo = Math.max(lo, a); hi = Math.min(hi, b); } if (!(lo < hi) || lo <= 0 || lo >= t) return t; Door.hit = [this, sg]; return lo; }
}

export class Doors {
  constructor(G) { this.G = G; this.l = []; this.all = new Map(); this.armed = false; this.said = 0; this.dirty = new Set(); }
  move(place) {
    this.arm(false); for (const s of this.all.values()) s.group.visible = false; this.l = []; this.set = null; this.place = place; const d = place.level.doors; if (!d || !d.length) return; let s = this.all.get(place); if (!s) { s = this.build(place, d); this.all.set(place, s); } s.shy = !!d[0].shy; s.group.visible = !s.shy; this.l = s.l; place.world.doors = s.shy ? [] : s.l; this.set = s; }
  build(place, d) {
    const own = place.parts && d.some(q => place.parts[q.kind]) ? place.parts : (this.G.places.find(p => p.parts && p.parts[d[0].kind]) || {}).parts || {}, group = new THREE.Group(), l = d.map((q, i) => new Door(q, i)), kinds = {}, tip = q => [q.x + Math.sin(q.shut) * q.w, q.z + Math.cos(q.shut) * q.w]; for (const q of l) { const t = tip(q); q.mate = l.find(o => o !== q && Math.abs(o.y - q.y) < .5 && Math.hypot(tip(o)[0] - t[0], tip(o)[1] - t[1]) < .35) || null; } for (const k of new Set(l.map(q => q.kind))) { const mine = l.filter(q => q.kind === k); mine.forEach((q, i) => { q.slot = i; }); kinds[k] = (own[k] || []).map(o => { const m = new THREE.InstancedMesh(o.geometry, o.material, mine.length); m.frustumCulled = false; group.add(m); return m; }); }
    // locks and hinges: only to be seen when the doors are armed
    const iron = (n, k) => { const g = this.G.bin.geo(n), m = new THREE.InstancedMesh(g.geo, material(this.G.bin.tex[g.kit]), k); m.material.uniforms.amb.value.set(1, 1, 1); m.frustumCulled = false; m.visible = false; group.add(m); return m; }, s = { group, l, kinds, lock: iron('Door_Lock', l.length), pins: iron('Door_Hinge', l.length * 2) }; place.group.add(group); for (const q of l) this.hang(s, q, place.world); return s; }
  // put one leaf where it is now, in the light that is there
  hang(s, q, W) {
    const c = new THREE.Color(), li = W.light(q.x + q.s * q.w * .5, q.z + q.c * q.w * .5, a2, q.y + .5); c.setRGB(li.x, li.y, li.z); const t = q.off ? q.off * q.tip * (Math.PI / 2 - .02) : 0, j = q.shake > 0 ? Math.sin(q.shake * 60) * q.shake * .035 : 0; q1.setFromAxisAngle(Y, q.a + j); if (t) q1.multiply(q2.setFromAxisAngle(Z, t));
    m1.compose(a1.set(q.x, q.y + (q.off ? .03 * q.tip : 0), q.z), q1, a2.set(1, q.h / 2.2, q.w / 1.2)); for (const m of s.kinds[q.kind]) { m.setMatrixAt(q.slot, m1); m.setColorAt(q.slot, c); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    const put = (m, i, on, y, u) => { a1.set(0, y, u).applyQuaternion(q1).add(a2.set(q.x, q.y, q.z)); m.setMatrixAt(i, m1.compose(a1, q1, a2.setScalar(on ? 1 : 0))); m.setColorAt(i, c); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }; put(s.lock, q.i, q.lock > 0, HANDLE[1], q.w - 1.2 + HANDLE[0]); PINS.forEach((y, n) => put(s.pins, q.i * 2 + n, q.pins[n] > 0, y, 0)); }
  redo(q) { if (this.set) this.hang(this.set, q, this.place.world); }

  // ---------- do they move? ----------
  arm(on) {
    if (on === this.armed || !this.set && on) return; const W = this.place && this.place.world, s = this.set; this.armed = on; this.dirty.clear(); if (!s) return; for (const q of s.l) { q.whole(); for (const [n, v] of q.free) { if (W.decks) W.decks[W.story(q.y + .1)].f[n] = on ? v : 255; else W.f[n] = on ? v : 255; } } W.hatch = on ? this.hatch(W, s) : null; if (s.shy) { s.group.visible = on; W.doors = on ? s.l : []; } s.lock.visible = s.pins.visible = on; for (const q of s.l) this.redo(q); }
  // for every square: the doors that can get there; and for every stretch of the road map: the door it goes through
  hatch(W, s) {
    if (s.hatch) return s.hatch; const w = W.w, at = new Uint8Array(w.nx * w.nz), l = [null], ids = new Map(), N = W.nav, links = new Map(); for (const q of s.l) { const r = q.w + .3; for (let i = Math.floor((q.x - r - w.x0) / w.cs); i <= (q.x + r - w.x0) / w.cs; i++) for (let j = Math.floor((q.z - r - w.z0) / w.cs); j <= (q.z + r - w.z0) / w.cs; j++) { if (i < 0 || j < 0 || i >= w.nx || j >= w.nz) continue; const n = j * w.nx + i, had = l[at[n]] || [], key = [...had.map(o => o.i), q.i].join(); if (!ids.has(key)) { ids.set(key, l.length); l.push([...had, q]); } at[n] = ids.get(key); } }
    N.l.forEach((to, a) => { for (const b of to) { const A = N.p[a], B = N.p[b], q = this.cross(s.l, A[0], A[1], B[0], B[1], A[2]); if (q) links.set(a * 8192 + b, q); } }); return s.hatch = { at, l, links }; }
  // the first of these doors whose doorway lies between a and b
  cross(l, ax, az, bx, bz, y) { for (const q of l) { if (y !== undefined && Math.abs(y - q.y) > 1.6) continue; const [u, v] = q.way(ax, az), [p, w] = q.way(bx, bz); if (v * w > 0 || Math.abs(v - w) < 1e-6) continue; const k = v / (v - w), m = u + (p - u) * k; if (m > -.12 && m < q.w + .12) return q; } return null; }
  // what a door costs somebody who has to go through: the killer has to break it
  toll(B) { const H = this.place && this.place.world.hatch; if (!H) return null; const bad = this.G.modes.own && this.G.modes.own.wild && this.G.modes.own.wild(B.a), memo = new Map(); return (a, b) => { const q = H.links.get(a * 8192 + b); if (!q || q.gap) return 0; if (q.mate && q.mate.gap) return .5; if (!memo.has(q)) { const p = q.k <= q.jam + .02 ? this.pile(q) : 0; memo.set(q, bad ? q.latched || p ? 7 + p * 3 : 1 : p ? 45 : 1.5); } return memo.get(q); }; }

  // ---------- questions ----------
  around(x, z) { const W = this.place && this.place.world, H = W && W.hatch, w = W && W.w; if (!H) return []; const i = Math.floor((x - w.x0) / w.cs), j = Math.floor((z - w.z0) / w.cs); return i < 0 || j < 0 || i >= w.nx || j >= w.nz ? [] : H.l[H.at[j * w.nx + i]] || []; }
  // the things that lie on the ground right in front of it, on either side; two of them count
  heap(q) { const T = this.G.modes.own && this.G.modes.own.things, l = []; if (T) for (const t of this.G.loot.list) { if (!T.mine(t) || Math.hypot(t.p.x - q.x, t.p.z - q.z) > q.w + 1 || t.p.y < q.y - .3 || t.p.y > q.y + 1.0) continue; const [u, v] = q.way(t.a.x, t.a.z); if (u > 0 && u < q.w && Math.abs(v) < .85 && T.low(t, q.y)) l.push([t, v]); } return l; }
  pile(q) { return Math.min(2, this.heap(q).length); }
  held(q) { const b = q.by && this.G.match.body(q.by); return !!b && !b.dead; }
  need(q) { return TOUGH.hits + this.pile(q) * TOUGH.pile + (this.held(q) ? TOUGH.hold : 0); }
  // is somebody in the way of the leaf if it goes to k?
  meets(q, k, but) { const s = Math.sin(q.shut + q.arc * k), c = Math.cos(q.shut + q.arc * k); for (const b of this.G.bodies()) { if (b === but || b.dead || !b.av || Math.abs(b.av.hips.y - q.y - .9) > 1.2) continue; const dx = b.av.hips.x - q.x, dz = b.av.hips.z - q.z, u = dx * s + dz * c, v = dx * c - dz * s; if (u > .05 && u < q.w + .1 && Math.abs(v) < .20) return true; } return false; }
  most(q) { return q.k <= q.jam + .02 && this.pile(q) ? q.jam : 1; }
  wild(b) { const X = this.G.modes.own; return !!(X && X.wild && X.wild(b)); }

  // ---------- your own hand on a door ----------
  // f(how far away, 1 being just out of reach, the door): the handle, or the free edge of the leaf
  reach(P, f) { if (!this.armed) return; for (const q of this.around(P.x, P.z)) { if (q.off || P.y < q.y || P.y > q.y + 2.1) continue; const [u, v] = q.local(P.x, P.z); f(Math.hypot((u - q.w + .10) / .22, v / .20, Math.max(0, Math.abs(P.y - q.y - HANDLE[1]) - .55) / .3), q); } }
  drag(q, h, who, dt) {
    if (q.off) return false; const [u, v] = q.local(h.p.x, h.p.z); if (u < .25 || Math.hypot(u - q.w + .1, v) > .75 && Math.abs(v) > .55) return false; let k = near(q.shut, Math.atan2(h.p.x - q.x, h.p.z - q.z)) / q.arc; if (k < -.35 && q.k > .5) k = 1; if (this.wild(who) && q.latched) { if (Math.abs(k) > .10 && !(this.rattled > this.G.match.time)) { this.rattled = this.G.match.time + .7; this.cue(q, CUE.RATTLE); this.tell(q, CUE.RATTLE); h.buzz(.8, 60); } return true; }
    k = clamp(k, 0, this.most(q)); if (q.latched) { if (k < q.ajar * 1.8) return true; this.shift(q, q.ajar * 1.4, CUE.OPEN); h.buzz(.7, 45); return true; } const step = clamp(k - q.k, -q.fast * 1.3 * dt, q.fast * 1.3 * dt); if (Math.abs(step) < 1e-4) return true; let to = q.k + step; if (this.meets(q, to, who)) return true; if (to < q.ajar * .5) { if (q.lock > 0) { this.shift(q, 0, CUE.SHUT); h.buzz(1, 70); return true; } to = Math.max(0, to); } this.shift(q, to); return true; }
  // walking against a door that is not shut pushes it open or shut
  nudge(x, z, y, dx, dz, dt, who) {
    if (!this.armed) return; for (const q of this.around(x, z)) { if (q.off || q.latched || Math.abs(y - q.y) > 1.4) continue; const [u, v] = q.local(x, z), vn = dx * q.c - dz * q.s; if (u < .05 || u > q.w + .28 || Math.abs(v) > .40 || vn * v >= 0 || Math.abs(vn) < .25) continue; const da = -Math.sign(v) * clamp((.33 - Math.abs(v)) + Math.abs(vn) * dt, 0, 3 * dt) / clamp(u, .4, 1), k = clamp(q.k + da / q.arc, Math.min(q.k, q.ajar), this.most(q)); if (Math.abs(k - q.k) < 1e-4 || this.meets(q, k, who)) continue; this.shift(q, k); } }
  // your own game has moved it
  shift(q, k, cue = 0) { q.set(k); q.to = null; this.redo(q); if (cue) this.cue(q, cue); this.tell(q, cue); }
  // the others hear about it: at once when it matters, otherwise a dozen times a second
  tell(q, cue = 0) { const M = this.G.match; if (!M.net) return; if (cue) { this.dirty.delete(q); M.tell(['g', 'leaf', ...this.row(q), cue]); } else this.dirty.add(q); }
  row(q) { return [q.i, r2(q.k), q.lock, q.pins[0], q.pins[1], q.hits, q.off]; }

  // ---------- breaking them ----------
  // a bullet has hit a leaf at p: did it hit the lock or a hinge?
  shot(q, p) { if (!this.armed || q.off) return; const [u] = q.local(p.x, p.z), y = p.y - q.y; if (u > q.w - .34 && Math.abs(y - HANDLE[1]) < .17) this.hurt(q, 1); else if (u < .44) PINS.forEach((h, n) => { if (Math.abs(y - h) < .15) this.hurt(q, 2 + n); }); }
  // what: 0 a blow, 1 the lock, 2 and 3 the lower and the upper hinge. side: from which side it came; the leaf falls to the other one
  hurt(q, what, side = 0, by = null) {
    const M = this.G.match; if (!M.hub) { M.tell(['g', 'hurt', q.i, what, side]); return; } if (!this.armed || q.off) return; let cue = CUE.HIT; if (what === 0) { q.hits++; if (q.hits >= this.need(q)) { this.fall(q, side || 1); return; } } else if (what === 1) { if (!q.lock) return; if (--q.lock <= 0) { cue = CUE.LOCK; if (q.k < .02) q.set(q.ajar * (this.most(q) < 1 ? 1 : 2)); } } else { const n = what - 2; if (!q.pins[n]) return; q.pins[n]--; if (!q.pins[n]) cue = CUE.PIN; if (!q.pins[0] && !q.pins[1]) { this.fall(q, side || (Math.random() < .5 ? 1 : -1)); return; } }
    this.cue(q, cue); this.redo(q); this.tell(q, cue); if (this.G.modes.own && this.G.modes.own.racket) this.G.modes.own.racket(a1.set(q.x + q.s * .6, q.y + 1, q.z + q.c * .6), 9, q, true); }
  fall(q, side) { q.off = side > 0 ? 1 : -1; q.tip = 0; q.goal = null; this.cue(q, CUE.FALL); this.redo(q); this.tell(q, CUE.FALL); if (this.G.modes.own && this.G.modes.own.racket) this.G.modes.own.racket(a1.set(q.x, q.y + 1, q.z), 14, q, true); }
  // what you hear and see of it
  cue(q, c) {
    const G = this.G, S = G.snd, u = c === CUE.LOCK || c === CUE.RATTLE || c === CUE.OPEN || c === CUE.SHUT ? q.w - .15 : q.w * .5, p = V(q.x + q.s * u, q.y + 1.05, q.z + q.c * u), chips = (n, at = p) => { for (const s of [1, -1]) G.fx.grit(at.clone().add(a2.set(q.c * s * .05, 0, -q.s * s * .05)), V(q.c * s, .2, -q.s * s), n); };
    if (c === CUE.OPEN) S.play('doorOpen', p, { v: 1, ref: 1.8 }); else if (c === CUE.SHUT) { S.play('doorShut', p, { v: 1.1, ref: 2.6 }); const X = G.modes.own; if (X && X.racket) X.racket(p, 2.2, q); } else if (c === CUE.RATTLE) S.play('latch', p, { v: 1, ref: 2, r: .8 });
    else if (c === CUE.HIT) { S.play('doorHit', p, { v: 1.5, ref: 6 }); q.shake = .35; chips(6); } else if (c === CUE.LOCK) { S.play('lockOff', p, { v: 1.4, ref: 5 }); G.fx.sparks(p, a2.set(q.c, .3, -q.s), a2, 8); G.fx.sparks(p, a2.set(-q.c, .3, q.s), a2, 8); chips(8); q.shake = .3; }
    else if (c === CUE.PIN) { const at = V(q.x, q.y + (q.pins[1] ? PINS[0] : PINS[1]), q.z); S.play('lockOff', at, { v: 1.2, ref: 5, r: 1.15 }); G.fx.sparks(at, Y, Y, 8); chips(5, at); q.shake = .3; } else if (c === CUE.FALL) { S.play('doorBreak', p, { v: 1.7, ref: 7 }); chips(16); for (const n of [0, 1]) if (q.pins[n]) q.pins[n] = 0; q.lock = 0; } }

  // ---------- the computer players ----------
  // somebody walks along his path: is there a door in the way? Then this is where he waits, or what he does to it. n: which point of the path he is on
  meet(B, path, n, dt) {
    if (!this.armed || !this.l.length) return null; let ax = B.x, az = B.z, left = B.breach ? 2.8 : 1.5, q = null, g = null; for (let i = n; i < path.length && left > 0 && !q; i++) { const [bx, bz] = path[i], d = Math.hypot(bx - ax, bz - az), k = Math.min(1, left / Math.max(.01, d)), ex = ax + (bx - ax) * k, ez = az + (bz - az) * k; for (const o of new Set([...this.around(ax, az), ...this.around(ex, ez)])) { const m = o.mate; if (o.gap) { if (i === n && !g && m && !m.gap && this.cross([o], ax, az, ex, ez, B.y)) g = o; continue; } if (this.cross([o], ax, az, ex, ez, B.y) && this.through(o, B, path, i)) { if (m && m.gap) { if (i === n) g ||= m; continue; } q = o; break; } if (o.k > o.jam + .02 && o.across(ax, az, ex, ez, B.y)) { q = o; break; } } left -= d; ax = bx; az = bz; }
    if (!q) { B.breach = null; if (!g) return null;
      // one leaf of two is open: through the middle of that one, and on from there
      const v = g.way(B.x, B.z)[1], side = i => g.way(path[i][0], path[i][1])[1]; let j = n; while (j < path.length - 1 && Math.abs(side(j)) < .3) j++; const w = side(j); if (w * v > 0 && Math.abs(v) > .2) { B.pi = j; return null; } const m = g.spot(g.w * .5, w < 0 ? -.35 : .35, a1); return [m.x, m.z]; }
    const wild = this.wild(B.a), jam = this.most(q) < 1; if (!q.latched && !jam || !wild && !jam) { q.goal = 1; B.breach = null; return [B.x, B.z]; }                                 // it only has to be opened
    // something lies in the way: on his side he clears it away, otherwise he has to go somewhere else
    if (!wild) { const v = q.way(B.x, B.z)[1], [t] = this.heap(q).find(h => h[1] * v > 0) || []; if (t) { if ((B.kickT = (B.kickT || 0) - dt) <= 0) { B.kickT = .8; const T = this.G.modes.own.things, d = q.spot(-.9, v < 0 ? -1.3 : 1.3, V()).sub(t.p).setY(0).normalize().multiplyScalar(2.6).setY(1.4); T.toss(B.a, t.id, +t.code[1], t.p.clone(), t.r.clone(), d, true); } return [B.x, B.z]; } B.sick = 25; B.path = []; B.goal = null; if (B.mind) B.mind.out = q; return null; }
    // the killer in front of a door that is shut
    const [u, v] = q.way(B.x, B.z), s = v < 0 ? -1 : 1, at = q.spot(clamp(u, q.w * .55, q.w * .85), s * .80, a1), far = Math.hypot(at.x - B.x, at.z - B.z); let R = B.breach; if (!R || R.q !== q) R = B.breach = { q, how: B.ammo > 5 && !B.unarmed && Math.random() < .42 ? 1 : 0, t: rnd(.5, 1.1) }; R.w = (R.w || 0) + dt; if (far > .28 && !R.near && (R.w < 1.4 || far > .9)) { R.t = Math.max(R.t, .35); return [at.x, at.z]; } R.near = far < .95;
    const e = B.y + 1.5, px = R.how ? q.x + q.s * (q.w - .15) : q.x + q.s * q.w * .6, pz = R.how ? q.z + q.c * (q.w - .15) : q.z + q.c * q.w * .6, py = q.y + (R.how ? HANDLE[1] : 1.2); B.aimAt = [Math.atan2(px - B.x, pz - B.z), Math.atan2(py - e, Math.hypot(px - B.x, pz - B.z))]; R.t -= dt; if (R.t <= 0) { if (R.how && B.ammo > 0 && !B.unarmed && !(B.busy > 0)) { R.t = rnd(.55, .9); B.pop(px, py, pz); } else { R.how = 0; R.t = rnd(.8, 1.15); B.ram = 1; this.hurt(q, 0, s, B.a); } } return [B.x, B.z]; }
  // does this path really go through, or does it only touch the doorway and come back?
  through(q, B, path, i) { const v = q.way(B.x, B.z)[1]; for (let l = 0; i < path.length; i++) { const w = q.way(path[i][0], path[i][1])[1]; if (Math.abs(w) > .45) return w * v <= 0 || Math.abs(v) < .05; if (i && (l += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])) > 4) break; } return i >= path.length ? q.way(...path[path.length - 1])[1] * v < -.01 : true; }
  // the hub moves it: to 1 open, to 0 shut
  swing(q, goal) { if (!q.off) q.goal = goal; }

  // ---------- news ----------
  event(e, from) {
    const M = this.G.match, q = this.l[e[2] | 0]; if (!q || !this.armed) return; if (e[1] === 'hurt') { const b = M.body(from); if (!M.hub || !b || !b.av || b.dead || (e[3] | 0) === 0 && (Math.hypot(b.av.hips.x - q.x, b.av.hips.z - q.z) > 3.2 || q.last > M.time)) return; if (!(e[3] | 0)) q.last = M.time + .3; this.hurt(q, clamp(e[3] | 0, 0, 3), Math.sign(e[4] || 0), b); return; }
    if (e[1] === 'grip') { if (M.hub) q.by = e[3] ? from : q.by === from ? null : q.by; return; }
    const [, , , k, lock, p0, p1, hits, off, cue] = e; if (M.hub) { const b = M.body(from); if (!b || b.dead || q.off || this.wild(b) && q.latched && cue !== CUE.RATTLE) { this.tell(q, 0); return; } q.goal = null; if (cue !== CUE.RATTLE) { q.set(clamp(k / 100, 0, 1)); this.redo(q); } if (cue === CUE.OPEN || cue === CUE.SHUT || cue === CUE.RATTLE) this.cue(q, cue); M.net.cast(['g', 'leaf', ...this.row(q), cue <= 3 ? cue : 0], from); return; }
    this.put(q, [k, lock, p0, p1, hits, off]); if (cue) this.cue(q, cue); }
  // the hub says how it is
  put(q, [k, lock, p0, p1, hits, off]) { const mine = this.G.player.st.some(h => h.role && h.role.t === 'door' && h.role.q === q); q.lock = lock; q.pins[0] = p0; q.pins[1] = p1; q.hits = hits; if (off && !q.off) { q.off = off; q.tip = 0; } if (!off && q.off) q.whole(); if (!mine && !q.off) { if (k === 0 || Math.abs(k / 100 - q.k) < .02) { q.to = null; q.set(k / 100); } else q.to = k / 100; } this.redo(q); }
  // for somebody who has just come in, and now and then for everybody: every door that is not as it was
  pack() { return this.l.filter(q => !q.fresh).map(q => this.row(q)); }
  follow(list) { if (!this.armed) return; const seen = new Set(); for (const [i, ...a] of list) { const q = this.l[i]; if (!q) continue; seen.add(q); if (q.off && a[5]) continue; this.put(q, a); if (q.off && !q.tip) q.tip = .999; } for (const q of this.l) if (!seen.has(q) && !q.fresh && q.to === null && !this.G.player.st.some(h => h.role && h.role.q === q)) { q.whole(); this.redo(q); } }

  // ---------- every frame ----------
  update(dt) {
    if (!this.armed) return; const G = this.G, M = G.match; for (const q of this.l) {
      let was = false; if (q.shake > 0) { q.shake = Math.max(0, q.shake - dt); was = true; } if (q.off && q.tip < 1) { const w = q.tip; q.fell += dt; q.tip = Math.min(1, q.tip + dt * (.25 + q.fell * 3.4)); was = true; if (q.tip === 1 && w < .99) { const p = V(q.x + q.s * .6 + q.c * -q.off * 1.0, q.y + .1, q.z + q.c * .6 - q.s * -q.off * 1.0); G.snd.play('doorFall', p, { v: 1.4, ref: 5 }); for (let i = 0; i < 4; i++) G.fx.grit(p.clone().add(a2.set(rnd(-.5, .5), 0, rnd(-.5, .5))), Y, 4); } }
      if (q.goal !== null && M.hub && !q.off) { const top = q.goal ? this.most(q) : 0, d = clamp(top - q.k, -q.fast * dt, q.fast * dt); if (q.latched && q.goal) { q.set(q.ajar); this.cue(q, CUE.OPEN); this.tell(q, CUE.OPEN); was = true; } else if (Math.abs(d) < 1e-4) q.goal = null; else { let k = q.k + d; if (!q.goal && k < .02 && q.lock > 0) { if (this.meets(q, 0)) { q.goal = null; continue; } k = 0; q.goal = null; q.set(0); this.cue(q, CUE.SHUT); this.tell(q, CUE.SHUT); } else { q.set(k); this.tell(q); } was = true; } }
      if (q.to !== null) { const d = q.to - q.k; q.set(Math.abs(d) < .01 ? q.to : q.k + d * Math.min(1, dt * 14)); if (q.k === q.to) q.to = null; was = true; } if (was) this.redo(q); }
    if (M.hub && (this.tick = (this.tick || 0) - dt) < 0) { this.tick = .5; for (const q of this.l) if (q.by && !this.held(q)) q.by = null; }
    if ((this.said -= dt) <= 0 && this.dirty.size) { this.said = .08; if (M.net) for (const q of this.dirty) M.tell(['g', 'leaf', ...this.row(q), 0]); this.dirty.clear(); }
    this.ram(dt); }
  // you against a door that is shut: a hard blow with a hand or with what you hold, or your shoulder at a run
  ram(dt) {
    const G = this.G, P = G.player; if (!P.playing || P.dead || !this.wild(P)) return; this.cool = (this.cool || 0) - dt; if (this.cool > 0) return; const L = this.around(P.px, P.pz).filter(q => !q.off && q.k < q.wide * .6 && Math.abs(G.rig.pos.y - q.y) < 1.3); for (const q of L) {
      const side = v => v < 0 ? -1 : 1, hit = (v, i, hard) => { this.cool = .42; this.hurt(q, 0, side(v), P); if (i >= 0) G.rig.hands[i].buzz(1, 110); else for (const h of G.rig.hands) h.buzz(1, 130); if (hard) { P.fly = [q.c * side(v) * 1.6, -q.s * side(v) * 1.6]; } }, own = q.local(P.px, P.pz)[1];
      for (const i of [0, 1]) { const h = G.rig.hands[i], it = P.st[i].item, pts = [h.p]; if (it && it.muzzleAt) pts.push(a1.copy(it.muzzleAt).applyMatrix4(it.root.matrixWorld).clone()); for (const p of pts) { const [u, v] = q.local(p.x, p.z), vn = (h.v.x - (P.vx || 0)) * q.c - (h.v.z - (P.vz || 0)) * q.s; if (u > .05 && u < q.w && p.y > q.y + .1 && p.y < q.y + 2.1 && Math.abs(v) < .16 && Math.abs(vn) > 1.25 && vn * own < 0) { hit(own, i, false); return; } } }
      const [u, v] = q.local(P.px, P.pz), want = P.want, vn = want ? want[0] * q.c - want[1] * q.s : 0; if (u > .1 && u < q.w && Math.abs(v) < .40 && vn * v < 0 && Math.abs(vn) > 3.2) { this.cool = .9; hit(v, -1, true); this.cool = .95; return; } } }
}
