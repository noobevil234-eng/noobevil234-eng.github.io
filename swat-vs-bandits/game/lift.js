// The lifts of the office. Each has a cabin that goes up and down between four floors, with one door, towards the gallery.
//
//   Beside each door is a button: press it with your hand and the cabin comes. The little lamps over the door show where it is.
//   Inside are four buttons, one for each floor. You can also just wait: when the doors have closed behind somebody who has not pressed anything,
//   it goes to the next floor by itself.
//   A door does not close on anybody who stands in it.
//
// The hub decides where a cabin goes (Lift.think); everybody else moves theirs the same way and is corrected by what the hub says (Lifts.pack, Lifts.follow).
// Where the shafts are stands in the map's level file: lifts: [{ box: [x, x, z, z] of the cabin, floor: [x, x] where its floor joins the ones outside,
// side: 1 when the door looks towards +x, -1 towards -x, y: [height of each floor], land: [junction in front of the door on each floor], cab: [junction in the cabin on each floor] }]
import * as THREE from 'three';
import { clamp, lerp } from './look.js';
import { ride } from './actors.js';

export const DOORS = 1.5, STAY = 4.5, START = 1.5, PER = 1.75;                           // seconds: to open or close, how long it waits with open doors; a ride: START + PER for every floor
const TOLL = 9, HALF = .75, HEAD = 2.42, WALL = .15, LOOK = .25;                         // what getting in and what getting out costs a computer player who looks for the shortest way (in metres); half a door; the cabin's height; from the cabin's door to the middle of the wall, and to where the wall can be seen
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), a1 = V(), a2 = V(), a3 = V(), m1 = new THREE.Matrix4();
const COLD = new THREE.Color(.16, .15, .12), LIT = new THREE.Color(1.0, .72, .22), GREEN = new THREE.Color(.30, 1.0, .42), DARK = new THREE.Color(.05, .10, .06);

export class Lift {
  constructor(G, d, i) {
    this.G = G; this.i = i; [this.x0, this.x1, this.z0, this.z1] = d.box; [this.f0, this.f1] = d.floor; this.s = d.side; this.m = (this.x0 + this.x1) / 2; this.c = (this.z0 + this.z1) / 2; this.H = d.y; this.n = d.y.length; this.land = d.land; this.cab = d.cab;
    this.front = this.s > 0 ? this.x1 : this.x0; this.half = (this.x1 - this.x0) / 2; this.boxes = Array.from({ length: 9 + this.n * 2 }, () => [0, 0, 0, 0, 0, 0]); this.reset(); }
  // at: the floor it stands on or is on its way to, from: the one it left. k: how much of the way is done, 1 = it stands. door: 0 shut, 1 open. want: what the door is doing. call: a bit for every floor somebody wants
  reset() { this.at = this.from = this.i ? this.n - 1 : 0; this.k = 1; this.door = 0; this.want = 0; this.stay = 0; this.call = 0; this.way = 1; this.old = new Set(); this.y = this.H[this.at]; this.dy = 0; this.told = 0; if (this.hum) { this.hum.stop(); this.hum = null; } this.solid(); }
  get moving() { return this.k < 1; }
  get time() { return START + PER * Math.max(1, Math.abs(this.at - this.from)); }
  // how far the doors on floor f stand open
  open(f) { return this.k >= 1 && this.at === f ? this.door : 0; }
  // the floor something at this height is on
  near_(y) { let b = 0; for (let f = 1; f < this.n; f++) if (Math.abs(this.H[f] - y) < Math.abs(this.H[b] - y)) b = f; return b; }

  // ---------- what the rest of the world asks ----------
  over(x, z) { return x >= this.f0 && x < this.f1 && z >= this.z0 && z < this.z1; }
  // is this spot closed to somebody who walks? The walls of the cabin, and the door as long as it is not open on his floor
  bars(x, z, y) {
    const w = Math.abs(z - this.c), u = this.half - (x - this.m) * this.s; if (u < -.32 || u > this.half * 2 + .3 || w > 1.3) return false;                          // u: how far behind the door
    if (u < .28) return !(w < .50 && this.open(this.near_(y === undefined ? this.y : y)) > .7); return w > .93 || u > this.half * 2 - .30; }
  // does a ray come anywhere near the shaft?
  near(o, d, t) {
    let lo = 0, hi = t; const s = (p, v, a, b) => { if (Math.abs(v) < 1e-9) { if (p < a || p > b) hi = -1; return; } let u = (a - p) / v, w = (b - p) / v; if (u > w) [u, w] = [w, u]; if (u > lo) lo = u; if (w < hi) hi = w; };
    s(o.x, d.x, this.x0 - .3, this.x1 + .3); if (hi >= lo) s(o.z, d.z, this.z0 - .1, this.z1 + .1); if (hi >= lo) s(o.y, d.y, this.H[0] - .2, this.H[this.n - 1] + HEAD + .1); return hi >= lo; }
  // everything about it that stops bullets and looks, as boxes [x, y, z, x, y, z]
  solid() {
    const { x0, x1, z0, z1, c, y, H, s } = this, B = this.boxes; let n = 0; const set = (xa, ya, za, xb, yb, zb) => { const b = B[n++]; b[0] = Math.min(xa, xb); b[1] = ya; b[2] = za; b[3] = Math.max(xa, xb); b[4] = yb; b[5] = zb; }, back = this.front - s * (this.half * 2), a = this.front - s * .06, t = y + 2.36, wings = (x, f, o) => { const d = o * HALF; set(x - .02, f, c - HALF - d, x + .02, f + 2.2, c - d); set(x - .02, f, c + d, x + .02, f + 2.2, c + HALF + d); };
    set(x0, y - .12, z0, x1, y - .005, z1); set(x0, t, z0, x1, t + .06, z1); set(x0, y, z0, x1, t, z0 + .05); set(x0, y, z1 - .05, x1, t, z1); set(back, y, z0, back + s * .06, t, z1);        // floor, roof, side walls, back wall
    set(a, y, z0, this.front, t, c - HALF); set(a, y, c + HALF, this.front, t, z1); wings(this.front - s * .09, y, this.k >= 1 ? this.door : 0);                                                   // beside the door, and the door of the cabin
    for (let f = 0; f < this.n; f++) wings(this.front + s * WALL, H[f], this.open(f)); }                                                                                                     // the doors on each floor

  // ---------- who is inside, who is in the way ----------
  spot(b) { return b === this.G.player ? [b.px, b.pz] : b.brain ? [b.brain.x, b.brain.z] : [b.pose.head.x, b.pose.head.z]; }
  riders() { return this.G.bodies().filter(b => !b.dead && this.over(...this.spot(b))).map(b => b.id); }
  // Six places to stand in a cabin, two rows of three. A computer player keeps his until he is out again: the back ones first, and as far from somebody real as possible
  seat(b) {
    if (b.seat && b.seat.l === this) return b.seat.p; const all = this.G.bodies(), taken = all.filter(q => q.brain && q.brain !== b && q.brain.seat && q.brain.seat.l === this).map(q => q.brain.seat.i), real = all.filter(q => !q.brain && !q.dead && q.team < 2).map(q => this.spot(q)).filter(([x, z]) => Math.hypot(x - this.m, z - this.c) < 3); let best = 0, bs = -9; for (let i = 0; i < 6; i++) { const [x, z] = this.place(i), c = (taken.includes(i) ? -5 : 0) + (i < 3 ? .5 : 0) + Math.min(1.5, ...real.map(q => Math.hypot(q[0] - x, q[1] - z))) * 1.2; if (c > bs) { bs = c; best = i; } }
    b.seat = { l: this, i: best, p: this.place(best) }; return b.seat.p; }
  place(i) { return [this.front - this.s * (i < 3 ? 1.62 : .82), this.c + (i % 3 - 1) * .62]; }
  // may one more computer player get in? Four of them at the most, and fewer when somebody real is in there or on his way in: nobody wants a helmet in his face
  admits(b) { let bots = 0, real = 0; for (const q of this.G.bodies()) { if (q.brain === b || q.dead || q.team > 1) continue; const [x, z] = this.spot(q), up = Math.abs((q.av ? q.av.hips.y - .9 : 0) - this.y) < 1.4; if (q.brain ? q.brain.seat && q.brain.seat.l === this || up && this.over(x, z) : up && (this.over(x, z) || Math.hypot(x - this.front - this.s * .6, z - this.c) < 1)) q.brain ? bots++ : real++; } return bots < (real ? Math.max(1, 4 - real * 2) : 4); }
  inDoor() { return this.G.bodies().some(q => { if (q.dead || !q.av || Math.abs(q.av.hips.y - this.y - .8) > 1.5) return false; const [x, z] = this.spot(q), u = this.half - (x - this.m) * this.s; return u > -.44 && u < .24 && Math.abs(z - this.c) < .62; }); }

  // ---------- the hub's part ----------
  // what: 0 to 3 the button beside the door on that floor, 4 to 7 the ones in the cabin
  press(what) {
    const f = what % this.n; if (f === this.at && this.k >= 1) { this.want = 1; this.stay = STAY; } else { this.call |= 1 << f; if (what >= this.n && this.k >= 1) { this.stay = Math.min(this.stay, .4); } } }
  // where to next: on in the same direction as long as somebody wants that, then back
  next(l) {
    const on = f => this.call >> f & 1; for (const w of [this.way, -this.way]) for (let f = this.at + w; f >= 0 && f < this.n; f += w) if (on(f)) { this.way = w; return f; }
    const id = l.find(q => !this.old.has(q)); if (id === undefined) return -1; const b = this.G.match.body(id), w = b && b.team === 1 ? -1 : 1; return this.at + w >= 0 && this.at + w < this.n ? this.at + w : this.at - w; }       // somebody is in there and has not pressed anything: a floor further away from his base
  think(dt) {
    const l = this.riders(); for (const id of this.old) if (!l.includes(id)) this.old.delete(id); if (this.k < 1) return;
    if (this.want) { if (this.door >= 1) { this.stay -= dt; if (this.inDoor()) this.stay = Math.max(this.stay, .7); if (this.stay <= 0) this.want = 0; } }
    else if (this.door > 0) { if (this.inDoor()) { this.want = 1; this.stay = .9; } }
    else if (this.call >> this.at & 1) { this.call &= ~(1 << this.at); this.want = 1; this.stay = STAY; }
    else { const f = this.next(l); if (f >= 0) { this.from = this.at; this.at = f; this.k = 0; this.call &= ~(1 << f); } } }

  // ---------- everybody's part ----------
  move(dt) {
    const was = this.y; if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.time); if (this.k >= 1) { this.want = 1; this.stay = STAY; this.old = new Set(this.riders()); this.ring(); } }
    const e = this.k * this.k * (3 - 2 * this.k); this.y = lerp(this.H[this.from], this.H[this.at], e); this.dy = this.y - was; this.door = this.k < 1 ? 0 : clamp(this.door + (this.want ? 1 : -1) * dt / DOORS, 0, 1); this.sound(); if (this.dy || this.door !== this.shown) { this.shown = this.door; this.solid(); } }
  doorAt(f, out) { return out.set(this.front + this.s * WALL, this.H[f] + 1.2, this.c); }
  ring() { this.G.snd.play('liftBell', this.doorAt(this.at, a1), { v: .5, ref: 1.5, roll: 1.6, wob: 0 }); }
  sound() {
    const S = this.G.snd, on = this.k < 1; if (this.want !== this.said) { if (this.said !== undefined && this.k >= 1) S.play(this.want ? 'liftOpen' : 'liftShut', this.doorAt(this.at, a1), { v: .75, ref: 1.6, roll: 1.6, wob: .02 }); this.said = this.want; }
    if (on && !this.hum) { this.hum = S.around('liftRun', this.mid(a1), 1.3, 1.7); if (this.hum) this.hum.set(.5, 1, .25); } else if (!on && this.hum) { this.hum.stop(.25); this.hum = null; } if (this.hum) this.hum.move(this.mid(a1)); }
  mid(out) { return out.set(this.m, this.y + 1.6, this.c); }
  // the buttons: which one it is (see press) and where
  buttons(f) { const { c, y, H, s, n } = this; for (let i = 0; i < n; i++) f(i, this.front + s * (LOOK + .035), H[i] + 1.12, c - s * 1.07); for (let i = 0; i < n; i++) f(n + i, this.front - s * .097, y + .945 + .165 * i, c + s * 1.005); }
}

export class Lifts {
  constructor(G) { this.G = G; this.l = []; this.all = new Map(); this.busy = [0, 0]; }
  get on() { return this.l.length > 0; }
  // another map: the old ones disappear, the new ones are put up
  move(place) {
    for (const s of this.all.values()) s.group.visible = false; this.l = []; ride.y = () => null; const d = place.level.lifts; if (!d || !place.parts) return; let s = this.all.get(place); if (!s) { s = this.build(place, d); this.all.set(place, s); } s.group.visible = true; this.set = s; this.l = place.world.lifts = s.l; for (const l of s.l) l.reset(); place.world.nav.toll = new Map(d.flatMap(q => q.cab.map(c => [c, TOLL]))); ride.y = (x, z) => { const l = place.world.lift(x, z); return l ? l.y : null; }; }
  reset() { for (const l of this.l) l.reset(); }
  // everything that is there several times is one drawing
  build(place, d) {
    const group = new THREE.Group(), l = d.map((q, i) => new Lift(this.G, q, i)), n = l.length, F = l[0].n, many = (part, k) => (place.parts[part] || []).map(o => { const i = new THREE.InstancedMesh(o.geometry, o.material, k); i.frustumCulled = false; i.renderOrder = o.renderOrder; group.add(i); return i; }), s = { group, l, F, cabin: many('cabin', n), leaf: many('leaf', n * (F * 2 + 2)), plate: many('plate', n * F), rope: many('rope', n) };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec3 c; out vec3 n; void main(){ c = instanceColor; n = normalize(mat3(modelMatrix*instanceMatrix)*normal); gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; in vec3 c; in vec3 n; out vec4 o; void main(){ o = vec4(sqrt(c*(.72 + .28*n.y + .22*abs(n.x))), 1.); }' }), geo = new THREE.CylinderGeometry(.034, .037, .022, 8).rotateZ(Math.PI / 2); s.knob = new THREE.InstancedMesh(geo, mat, n * F * 2); s.lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .06, .06), mat, n * F * (F + 1)); for (const o of [s.knob, s.lamp]) { o.frustumCulled = false; group.add(o); for (let i = 0; i < o.count; i++) o.setColorAt(i, COLD); }
    l.forEach((q, i) => { for (const o of s.plate) for (let f = 0; f < F; f++) o.setMatrixAt(i * F + f, m1.compose(a1.set(q.front + q.s * (LOOK + .024), q.H[f] + 1.12, q.c - q.s * 1.07), q.s > 0 ? q0 : q1, ONE)); }); place.group.add(group); return s; }

  // ---------- once per picture, before anybody moves ----------
  update(dt) { if (!this.on) return; if (this.G.match.hub && !this.G.hall.on) for (const l of this.l) l.think(dt); for (const l of this.l) { l.move(dt); if (l.dy) this.carry(l); } this.touch(dt); this.show(); }
  // whatever lies in a cabin goes along with it (people look at the floor under their own feet)
  carry(l) {
    const G = this.G, d = l.dy, P = G.player, in_ = (x, y, z) => l.over(x, z) && Math.abs(y - l.y - 1) < 1.7; for (const c of G.match.corpses) { const h = c.av.hips; if (!c.av.rag || !in_(h.x, h.y, h.z)) continue; for (const q of Object.values(c.av.rag)) { q.p.y += d; q.o.y += d; } c.av.still = false; c.av.calm = Math.min(c.av.calm || 0, .3); }
    for (const t of G.loot.list) if (in_(t.p.x, t.p.y, t.p.z)) { t.p.y += d; G.loot.set(t); } for (const t of P.loose) { const p = t.it.root.position; if (in_(p.x, p.y, p.z)) p.y += d; } for (const f of G.fx.fires) if (in_(f.p.x, f.p.y, f.p.z)) f.p.y += d; for (const b of G.knives.bits) if (in_(b.p.x, b.p.y, b.p.z)) { b.p.y += d; b.root.position.copy(b.p); } }
  // your hands on the buttons: a finger, a fist or the end of a gun will do
  touch(dt) {
    const G = this.G, P = G.player; if (!P.playing || P.dead || G.hall.on) return; for (const i of [0, 1]) {
      if (P.cut[i]) continue; const h = G.rig.hands[i], tip = a2.set(0, 0, .085).applyQuaternion(h.aim).add(h.p), it = P.st[i].item, end = it && it.muzzleAt ? a3.copy(it.muzzleAt).applyMatrix4(it.root.matrixWorld) : null; let hit = null; for (const l of this.l) { if (Math.abs(h.p.x - l.m) > 2.6 || Math.abs(h.p.z - l.c) > 2.2) continue; l.buttons((w, x, y, z) => { const d = p => Math.hypot((p.x - x) * .8, p.y - y, p.z - z); if (Math.min(d(tip), d(h.p) - .02, end ? d(end) : 9) < .062) hit = [l, w]; }); }
      if (hit && !this.busy[i]) { this.busy[i] = 1; h.buzz(.6, 45); this.push(hit[0], hit[1]); } else if (!hit) this.busy[i] = 0; } }
  push(l, w) { const M = this.G.match; if (M.hub) l.press(w); else { M.tell(['j', l.i, w]); l.told = 1; } this.click(l, w); }
  click(l, w) { l.buttons((k, x, y, z) => { if (k === w) a1.set(x, y, z); }); this.G.snd.play('liftKey', a1.clone(), { v: .7, ref: 1, roll: 1.6 }); }

  // ---------- online: the hub's news 15 times a second, and a guest's hand on a button ----------
  // for each lift: floor, how much of the way is done, how far the door is open, what it is doing, who has called, where it came from
  pack() { return this.l.map(l => [l.at, Math.round(l.k * 100), Math.round(l.door * 100), l.want, l.call, l.from]); }
  follow(d) {
    if (!Array.isArray(d)) return; this.l.forEach((l, i) => { const s = d[i]; if (!s) return; const [at, k, door, want, call, from] = s, K = k / 100; if (at !== l.at || from !== l.from) { l.at = clamp(at | 0, 0, l.n - 1); l.from = clamp(from | 0, 0, l.n - 1); l.k = K; l.want = want; } else if (Math.abs(K - l.k) > .07) l.k = K >= 1 && l.k > .85 ? l.k : lerp(l.k, K, Math.abs(K - l.k) > .3 ? 1 : .25); if (l.k >= 1 && K >= 1) { l.want = want; if (Math.abs(door / 100 - l.door) > .25) l.door = lerp(l.door, door / 100, .4); } l.call = call | 0; }); }
  event([, i, w], from) { const l = this.l[i | 0], b = this.G.match.body(from); w |= 0; if (!l || w < 0 || w >= l.n * 2 || !b || b.dead || !b.pose || Math.hypot(b.pose.head.x - l.m, b.pose.head.z - l.c) > 4) return; l.press(w); this.click(l, w); }

  // ---------- computer players ----------
  inside(b) { return this.l.some(l => l.over(b.x, b.z)); }
  // b: something with x, y, z that walks from junction to junction; p: the one it is heading for. Comes back with where to stand while it has to wait, or null if it can go on
  guide(b, p, dt) {
    if (!p) return null; const P = this.G.world.nav.p, id = String(b.id), mine = (id.length * 7 + (id ? id.charCodeAt(id.length - 1) : 0)) % 3 - 1; for (const l of this.l) {
      const g = l.cab.findIndex(i => P[i] === p), inn = l.over(b.x, b.z), bot = !!b.a; if (!inn && b.seat && b.seat.l === l && Math.hypot(b.x - l.front, b.z - l.c) > 2.4) b.seat = null; if (inn) {
        const f = g >= 0 ? g : l.near_(p[2]); if (l.k >= 1 && l.at === f) { if (g < 0 && !l.want) l.press(l.n + f); if (g >= 0 || l.door > .7) return null; return bot ? l.seat(b) : [l.m, l.c + mine * .45]; } b.asked = (b.asked || 0) - dt; if (b.asked <= 0 && !(l.call >> f & 1) && l.at !== f) { b.asked = .8; l.press(l.n + f); this.click(l, l.n + f); } return bot ? l.seat(b) : [l.m - l.s * .2, l.c + mine * .55]; }
      const full = g >= 0 && bot && l.k >= 1 && l.at === g && !(b.seat && b.seat.l === l) && !l.admits(b); if (g < 0) continue; if (l.open(g) > .7 && !full) { if (bot) l.seat(b); return null; } const a = P[l.land[g]], d = Math.hypot(b.x - a[0], b.z - a[1]); if (d > 2.2) return null; b.asked = (b.asked || 0) - dt; if (b.asked <= 0 && !full && !(l.k < 1 && l.at === g) && !(l.call >> g & 1)) { b.asked = 1.2; l.press(g); this.click(l, g); } return [a[0] + l.s * .25, a[1] + mine * .62]; } return null; }

  // is he in the same cabin as b? Then there is nothing to do for him but to ride along
  shared(b, who) { return this.l.find(l => l.over(b.x, b.z) && l.over(...l.spot(who)) && Math.abs(b.y - l.y) < 1.2) || null; }
  // Somebody who has nowhere to go stands in a cabin or in front of its door, for example because the VIP is in there: on to his place inside, or a step back. A door that somebody
  // stands in never closes. Where he should go, or null
  clear(b) {
    for (const l of this.l) {
      const u = l.half - (b.x - l.m) * l.s, inn = l.over(b.x, b.z); if (u < -.75 || u > l.half * 2 || Math.abs(b.z - l.c) > 1.25) continue; if (inn && (b.seat && b.seat.l === l || l.admits(b))) return l.seat(b);
      if (inn || Math.abs(b.z - l.c) < .8) { const a = this.G.world.nav.p[l.land[l.near_(b.y)]]; return [a[0] + l.s * .35, l.c + (b.z >= l.c ? .95 : -.95)]; } } return null; }

  // ---------- drawing ----------
  show() {
    const s = this.set, F = s.F; this.l.forEach((l, i) => {
      for (const o of s.cabin) { o.setMatrixAt(i, m1.compose(a1.set(l.m, l.y, l.c), l.s > 0 ? q0 : q1, ONE)); o.instanceMatrix.needsUpdate = true; } const top = l.H[F - 1] + 3.6; for (const o of s.rope) { o.setMatrixAt(i, m1.compose(a1.set(l.m, l.y + HEAD + .3, l.c), q0, a2.set(1, Math.max(.05, top - l.y - HEAD - .3), 1))); o.instanceMatrix.needsUpdate = true; }
      let n = i * (F * 2 + 2); const wings = (x, y, k) => { const d = k * HALF; for (const o of s.leaf) { o.setMatrixAt(n, m1.compose(a1.set(x, y, l.c + d), q0, ONE)); o.setMatrixAt(n + 1, m1.compose(a1.set(x, y, l.c - d), q1, ONE)); o.instanceMatrix.needsUpdate = true; } n += 2; }; wings(l.front - l.s * .09, l.y, l.k >= 1 ? l.door : 0); for (let f = 0; f < F; f++) wings(l.front + l.s * WALL, l.H[f], l.open(f));
      let k = i * F * 2; l.buttons((w, x, y, z) => { const f = w % F; s.knob.setMatrixAt(k, m1.makeTranslation(x, y, z)); s.knob.setColorAt(k++, l.call >> f & 1 || l.k < 1 && l.at === f ? LIT : COLD); }); s.knob.instanceMatrix.needsUpdate = s.knob.instanceColor.needsUpdate = true;
      // four small lamps over each door, outside and inside: the one that burns shows which floor the cabin is on
      const here = l.near_(l.y); let j = i * F * (F + 1); const row = (x, y, w) => { for (let f = 0; f < F; f++) { s.lamp.setMatrixAt(j, m1.makeTranslation(x, y, l.c + w * (f - (F - 1) / 2) * .15)); s.lamp.setColorAt(j++, f === here ? GREEN : DARK); } }; for (let f = 0; f < F; f++) row(l.front + l.s * (LOOK + .02), l.H[f] + 2.9, -l.s); row(l.front - l.s * .08, l.y + 2.28, l.s); s.lamp.instanceMatrix.needsUpdate = s.lamp.instanceColor.needsUpdate = true; }); }
}
