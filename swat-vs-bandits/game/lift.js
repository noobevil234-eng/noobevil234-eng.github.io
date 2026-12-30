// The lifts of the office. Each one has a cabin that goes up and down between two floors, and a door on both sides of it: the lower floor lies in front of the
// door towards -x, the upper floor in front of the door towards +x. You walk in on one side and out on the other.
//
//   Beside each door is a button: press it with your hand and the cabin comes.
//   Inside are two buttons, one for each floor. You can also just wait: when the doors have closed behind somebody, it leaves by itself.
//   A door does not close on anybody who stands in it.
//
// The hub decides where a cabin goes (Lift.think); everybody else moves theirs the same way and is corrected by what the hub says (Lifts.pack, Lifts.follow).
// Where the shafts are stands in the map's level file: lifts: [{ box: [x, x, z, z] of the cabin, floor: [x, x] where its floor joins the ones outside,
// y: [lower floor, upper floor], nav: [junction below, in the cabin, above] }]
import * as THREE from 'three';
import { clamp, lerp } from './look.js';
import { ride } from './actors.js';

export const RIDE = 4.2, DOORS = 1.5, STAY = 4.5;                                        // seconds: from floor to floor, to open or close, how long it waits with open doors
const TOLL = 16, HALF = .75, HEAD = 2.42, TOP = 8.2;                                     // what a ride costs a computer player who looks for the shortest way (in metres); half a door; the cabin's height; the end of the shaft
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), a1 = V(), a2 = V(), a3 = V(), m1 = new THREE.Matrix4();
const COLD = new THREE.Color(.16, .15, .12), LIT = new THREE.Color(1.0, .72, .22), GREEN = new THREE.Color(.30, 1.0, .42), DARK = new THREE.Color(.05, .10, .06);

export class Lift {
  constructor(G, d, i) { this.G = G; this.i = i; [this.x0, this.x1, this.z0, this.z1] = d.box; [this.f0, this.f1] = d.floor; this.m = (this.x0 + this.x1) / 2; this.c = (this.z0 + this.z1) / 2; this.H = d.y; this.nav = d.nav; this.boxes = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0, 0]); this.reset(); }
  // at: the floor it stands on or is on its way to. k: how much of the way is done, 1 = it stands. door: 0 shut, 1 open. want: what the door is doing
  reset() { this.at = 0; this.k = 1; this.door = 0; this.want = 0; this.stay = 0; this.call = [false, false]; this.old = new Set(); this.y = this.H[0]; this.dy = 0; this.told = 0; if (this.hum) { this.hum.stop(); this.hum = null; } this.solid(); }
  get moving() { return this.k < 1; }
  // how far the doors towards floor f stand open
  open(f) { return this.k >= 1 && this.at === f ? this.door : 0; }

  // ---------- what the rest of the world asks ----------
  over(x, z) { return x >= this.f0 && x < this.f1 && z >= this.z0 && z < this.z1; }
  // is this spot closed to somebody who walks? The walls of the cabin, and a door as long as it is not open
  bars(x, z) {
    const w = Math.abs(z - this.c); if (x < this.x0 - .32 || x > this.x1 + .32 || w > 1.3) return false; const low = x < this.m, edge = low ? x - this.x0 : this.x1 - x;
    if (edge < .28) return !(w < .50 && this.open(low ? 0 : 1) > .7); return w > .93; }
  // does a ray come anywhere near the shaft?
  near(o, d, t) {
    let lo = 0, hi = t; const s = (p, v, a, b) => { if (Math.abs(v) < 1e-9) { if (p < a || p > b) hi = -1; return; } let u = (a - p) / v, w = (b - p) / v; if (u > w) [u, w] = [w, u]; if (u > lo) lo = u; if (w < hi) hi = w; };
    s(o.x, d.x, this.x0 - .3, this.x1 + .3); if (hi >= lo) s(o.z, d.z, this.z0 - .1, this.z1 + .1); if (hi >= lo) s(o.y, d.y, this.H[0] - .2, this.H[1] + HEAD + .1); return hi >= lo; }
  // everything about it that stops bullets and looks, as boxes [x, y, z, x, y, z]
  solid() {
    const { x0, x1, z0, z1, c, y, H } = this, B = this.boxes, set = (i, ...v) => { for (let k = 0; k < 6; k++) B[i][k] = v[k]; }, a = x0 + .06, b = x1 - .06, t = y + 2.36;
    set(0, a, y - .12, z0, b, y - .005, z1); set(1, a, t, z0, b, t + .06, z1); set(2, a, y, z0, b, t, z0 + .05); set(3, a, y, z1 - .05, b, t, z1);        // floor, roof, side walls
    let n = 4; for (const [x, f] of [[a, 0], [b - .06, 1]]) { set(n++, x, y, z0, x + .06, t, c - HALF); set(n++, x, y, c + HALF, x + .06, t, z1); const d = this.open(f) * HALF; set(n++, x + .01, y, c - HALF - d, x + .05, y + 2.2, c - d); set(n++, x + .01, y, c + d, x + .05, y + 2.2, c + HALF + d); }      // beside the doors, and the doors of the cabin
    for (const [x, f] of [[x0 - .17, 0], [x1 + .13, 1]]) { const d = this.open(f) * HALF; set(n++, x, H[f], c - HALF, x + .04, H[f] + 2.2, c - d); set(n++, x, H[f], c + d, x + .04, H[f] + 2.2, c + HALF); }                                                             // the doors on each floor
  }

  // ---------- who is inside, who is in the way ----------
  spot(b) { return b === this.G.player ? [b.px, b.pz] : b.brain ? [b.brain.x, b.brain.z] : [b.pose.head.x, b.pose.head.z]; }
  riders() { return this.G.bodies().filter(b => !b.dead && this.over(...this.spot(b))).map(b => b.id); }
  inDoor() { const l = this.at === 0, a = l ? this.x0 - .42 : this.x1 - .24, b = l ? this.x0 + .24 : this.x1 + .42; return this.G.bodies().some(q => { if (q.dead) return false; const [x, z] = this.spot(q); return x > a && x < b && Math.abs(z - this.c) < .62; }); }

  // ---------- the hub's part ----------
  // what: 0 and 1 the buttons beside the doors below and above, 2 and 3 the ones in the cabin for the lower and the upper floor
  press(what) {
    const f = what & 1, here = f === this.at && this.k >= 1; if (here) { this.want = 1; this.stay = STAY; } else { this.call[f] = true; if (what > 1 && this.k >= 1) { this.stay = 0; if (this.want && !this.inDoor()) this.want = 0; } } }
  think(dt) {
    const l = this.riders(); for (const id of this.old) if (!l.includes(id)) this.old.delete(id); if (this.k < 1) return;
    if (this.want) { if (this.door >= 1) { this.stay -= dt; if (this.inDoor()) this.stay = Math.max(this.stay, .7); if (this.stay <= 0) this.want = 0; } }
    else if (this.door > 0) { if (this.inDoor()) { this.want = 1; this.stay = .9; } }
    else if (this.call[this.at]) { this.call[this.at] = false; this.want = 1; this.stay = STAY; }
    else if (this.call[1 - this.at] || l.some(id => !this.old.has(id))) { this.at = 1 - this.at; this.k = 0; this.call[this.at] = false; } }

  // ---------- everybody's part ----------
  move(dt) {
    const was = this.y; if (this.k < 1) { this.k = Math.min(1, this.k + dt / RIDE); if (this.k >= 1) { this.want = 1; this.stay = STAY; this.old = new Set(this.riders()); this.ring(); } }
    const e = this.k * this.k * (3 - 2 * this.k); this.y = lerp(this.H[1 - this.at], this.H[this.at], e); this.dy = this.y - was; this.door = this.k < 1 ? 0 : clamp(this.door + (this.want ? 1 : -1) * dt / DOORS, 0, 1); this.sound(); if (this.dy || this.door !== this.shown) { this.shown = this.door; this.solid(); } }
  doorAt(f, out) { return out.set(f ? this.x1 + .15 : this.x0 - .15, this.H[f] + 1.2, this.c); }
  ring() { this.G.snd.play('liftBell', this.doorAt(this.at, a1), { v: .55, ref: 1.6, roll: 1.5, wob: 0 }); }
  sound() {
    const S = this.G.snd, on = this.k < 1; if (this.want !== this.said) { if (this.said !== undefined && this.k >= 1) S.play(this.want ? 'liftOpen' : 'liftShut', this.doorAt(this.at, a1), { v: .8, ref: 1.7, roll: 1.5, wob: .02 }); this.said = this.want; }
    if (on && !this.hum) { this.hum = S.around('liftRun', this.mid(a1), 1.5, 1.5); if (this.hum) this.hum.set(.55, 1, .25); } else if (!on && this.hum) { this.hum.stop(.2); this.hum = null; } if (this.hum) this.hum.move(this.mid(a1)); }
  mid(out) { return out.set(this.m, this.y + 1.6, this.c); }
  // the buttons: where, for whom ('press' code)
  buttons(f) { const { x0, x1, c, y, H } = this, a = x0 + .06 + .085, b = x1 - .06 - .085; f(0, x0 - .30 - .035, H[0] + 1.12, c + 1.07); f(1, x1 + .30 + .035, H[1] + 1.12, c - 1.07); for (const [x, z] of [[a, c + .955 - .05], [b, c - .955 + .05]]) { f(2, x, y + 1.065, z); f(3, x, y + 1.245, z); } }
}

export class Lifts {
  constructor(G) { this.G = G; this.l = []; this.all = new Map(); this.busy = [0, 0]; }
  get on() { return this.l.length > 0; }
  // another map: the old ones disappear, the new ones are put up
  move(place) {
    for (const s of this.all.values()) s.group.visible = false; this.l = []; ride.y = () => null; const d = place.level.lifts; if (!d || !place.parts) return; let s = this.all.get(place); if (!s) { s = this.build(place, d); this.all.set(place, s); } s.group.visible = true; this.set = s; this.l = place.world.lifts = s.l; for (const l of s.l) l.reset(); place.world.nav.toll = new Map(d.map(q => [q.nav[1], TOLL])); ride.y = (x, z) => { const l = place.world.lift(x, z); return l ? l.y : null; }; }
  reset() { for (const l of this.l) l.reset(); }
  // everything that is there several times is one drawing
  build(place, d) {
    const group = new THREE.Group(), l = d.map((q, i) => new Lift(this.G, q, i)), n = l.length, many = (part, k) => (place.parts[part] || []).map(o => { const i = new THREE.InstancedMesh(o.geometry, o.material, k); i.frustumCulled = false; group.add(i); return i; }), s = { group, l, cabin: many('cabin', n), leaf: many('leaf', n * 8), plate: many('plate', n * 2), rope: many('rope', n) };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec3 c; out vec3 n; void main(){ c = instanceColor; n = normalize(mat3(modelMatrix*instanceMatrix)*normal); gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; in vec3 c; in vec3 n; out vec4 o; void main(){ o = vec4(sqrt(c*(.72 + .28*n.y + .22*abs(n.x))), 1.); }' }), geo = new THREE.CylinderGeometry(.034, .037, .022, 8).rotateZ(Math.PI / 2); s.knob = new THREE.InstancedMesh(geo, mat, n * 6); s.lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .06, .06), mat, n * 8); for (const o of [s.knob, s.lamp]) { o.frustumCulled = false; group.add(o); for (let i = 0; i < o.count; i++) o.setColorAt(i, COLD); }
    l.forEach((q, i) => { for (const o of s.plate) { o.setMatrixAt(i * 2, m1.compose(a1.set(q.x0 - .30 - .024, q.H[0] + 1.12, q.c + 1.07), q0, ONE)); o.setMatrixAt(i * 2 + 1, m1.compose(a1.set(q.x1 + .30 + .024, q.H[1] + 1.12, q.c - 1.07), q1, ONE)); } }); place.group.add(group); return s; }

  // ---------- once per picture, before anybody moves ----------
  update(dt) { if (!this.on) return; if (this.G.match.hub && !this.G.hall.on) for (const l of this.l) l.think(dt); for (const l of this.l) { l.move(dt); if (l.dy) this.carry(l); } this.touch(dt); this.show(); }
  // whatever lies in a cabin goes along with it (people look at the floor under their own feet)
  carry(l) {
    const G = this.G, d = l.dy, P = G.player; for (const c of G.match.corpses) { const h = c.av.hips; if (!c.av.rag || !l.over(h.x, h.z)) continue; for (const q of Object.values(c.av.rag)) { q.p.y += d; q.o.y += d; } c.av.still = false; c.av.calm = Math.min(c.av.calm || 0, .3); }
    for (const t of G.loot.list) if (l.over(t.p.x, t.p.z)) { t.p.y += d; G.loot.set(t); } for (const t of P.loose) { const p = t.it.root.position; if (l.over(p.x, p.z)) p.y += d; } for (const f of G.fx.fires) if (l.over(f.p.x, f.p.z)) f.p.y += d; }
  // your hands on the buttons: a finger, a fist or the end of a gun will do
  touch(dt) {
    const G = this.G, P = G.player; if (!P.playing || P.dead || G.hall.on) return; for (const i of [0, 1]) {
      const h = G.rig.hands[i], tip = a2.set(0, 0, .085).applyQuaternion(h.aim).add(h.p), it = P.st[i].item, end = it && it.muzzleAt ? a3.copy(it.muzzleAt).applyMatrix4(it.root.matrixWorld) : null; let hit = null; for (const l of this.l) { if (Math.abs(h.p.x - l.m) > 2.4 || Math.abs(h.p.z - l.c) > 2.2) continue; l.buttons((w, x, y, z) => { const d = p => Math.hypot((p.x - x) * .8, p.y - y, p.z - z); if (Math.min(d(tip), d(h.p) - .02, end ? d(end) : 9) < .062) hit = [l, w]; }); }
      if (hit && !this.busy[i]) { this.busy[i] = 1; h.buzz(.6, 45); this.push(hit[0], hit[1]); } else if (!hit) this.busy[i] = 0; } }
  push(l, w) { const M = this.G.match; if (M.hub) l.press(w); else { M.tell(['j', l.i, w]); l.told = 1; } this.click(l, w); }
  click(l, w) { l.buttons((k, x, y, z) => { if (k === w) a1.set(x, y, z); }); this.G.snd.play('liftKey', a1.clone(), { v: .7, ref: 1, roll: 1.6 }); }

  // ---------- online: the hub's news 15 times a second, and a guest's hand on a button ----------
  // for each lift: floor, how much of the way is done, how far the door is open, what it is doing, who has called
  pack() { return this.l.map(l => [l.at, Math.round(l.k * 100), Math.round(l.door * 100), l.want, (l.call[0] ? 1 : 0) + (l.call[1] ? 2 : 0)]); }
  follow(d) {
    if (!Array.isArray(d)) return; this.l.forEach((l, i) => { const s = d[i]; if (!s) return; const [at, k, door, want, call] = s, K = k / 100; if (at !== l.at) { l.at = at; l.k = K; l.want = want; } else if (Math.abs(K - l.k) > .07) l.k = K >= 1 && l.k > .85 ? l.k : lerp(l.k, K, Math.abs(K - l.k) > .3 ? 1 : .25); if (l.k >= 1 && K >= 1) { l.want = want; if (Math.abs(door / 100 - l.door) > .25) l.door = lerp(l.door, door / 100, .4); } l.call = [!!(call & 1), !!(call & 2)]; }); }
  event([, i, w], from) { const l = this.l[i | 0], b = this.G.match.body(from); w |= 0; if (!l || w < 0 || w > 3 || !b || b.dead || !b.pose || Math.hypot(b.pose.head.x - l.m, b.pose.head.z - l.c) > 4) return; l.press(w); this.click(l, w); }

  // ---------- computer players ----------
  // b: something with x, y, z that walks from junction to junction; p: the one it is heading for. Comes back with where to stand while it has to wait, or null if it can go on
  guide(b, p, dt) {
    if (!p) return null; const G = this.G, P = G.world.nav.p; for (const l of this.l) {
      const cab = P[l.nav[1]], inn = l.over(b.x, b.z), to = p === cab; if (inn && !to) { const f = G.world.floor(p[0], p[1]) > (l.H[0] + l.H[1]) / 2 ? 1 : 0; if (l.open(f) > .7) return null; b.asked = (b.asked || 0) - dt; if (b.asked <= 0 && l.k >= 1 && l.at !== f && l.old.has(b.id)) { b.asked = 1.5; l.press(2 + f); } return [l.m + (f ? .35 : -.35), l.c]; }
      if (!to || inn) continue; const f = b.y > (l.H[0] + l.H[1]) / 2 ? 1 : 0; if (l.open(f) > .7) return null; const a = P[l.nav[f ? 2 : 0]], d = Math.hypot(b.x - a[0], b.z - a[1]); if (d > 2.2) return null; b.asked = (b.asked || 0) - dt; if (b.asked <= 0 && !(l.k < 1 && l.at === f) && !l.call[f]) { b.asked = 1.2; l.press(f); this.click(l, f); } return [a[0] + (f ? .25 : -.25), a[1] + ((String(b.id).length * 7 + (b.id ? String(b.id).charCodeAt(String(b.id).length - 1) : 0)) % 3 - 1) * .62]; } return null; }

  // ---------- drawing ----------
  show() {
    const s = this.set; this.l.forEach((l, i) => {
      for (const o of s.cabin) { o.setMatrixAt(i, m1.makeTranslation(l.m, l.y, l.c)); o.instanceMatrix.needsUpdate = true; } for (const o of s.rope) { o.setMatrixAt(i, m1.compose(a1.set(l.m, l.y + HEAD + .3, l.c), q0, a2.set(1, Math.max(.05, TOP - l.y - HEAD - .3), 1))); o.instanceMatrix.needsUpdate = true; }
      let n = i * 8; const wings = (x, y, f) => { const d = l.open(f) * HALF; for (const o of s.leaf) { o.setMatrixAt(n, m1.compose(a1.set(x, y, l.c + d), q0, ONE)); o.setMatrixAt(n + 1, m1.compose(a1.set(x, y, l.c - d), q1, ONE)); o.instanceMatrix.needsUpdate = true; } n += 2; }; wings(l.x0 + .09, l.y, 0); wings(l.x1 - .09, l.y, 1); wings(l.x0 - .15, l.H[0], 0); wings(l.x1 + .15, l.H[1], 1);
      let k = i * 6; l.buttons((w, x, y, z) => { const on = w > 1 ? l.k < 1 && l.at === w - 2 || l.call[w - 2] : l.call[w] || l.k < 1 && l.at === w; s.knob.setMatrixAt(k, m1.makeTranslation(x, y, z)); s.knob.setColorAt(k++, on ? LIT : COLD); }); s.knob.instanceMatrix.needsUpdate = s.knob.instanceColor.needsUpdate = true;
      // two small lamps over each door, outside and inside: the lower or the upper one burns, depending on where the cabin is
      const top = l.y > (l.H[0] + l.H[1]) / 2 ? 1 : 0; let j = i * 8; for (const [x, y] of [[l.x0 - .32, l.H[0] + 2.42], [l.x1 + .32, l.H[1] + 2.42], [l.x0 + .13, l.y + 2.28], [l.x1 - .13, l.y + 2.28]]) for (const f of [0, 1]) { s.lamp.setMatrixAt(j, m1.makeTranslation(x, y + (f ? .045 : -.045), l.c + (x > l.m ? -.42 : .42))); s.lamp.setColorAt(j++, f === top ? GREEN : DARK); } s.lamp.instanceMatrix.needsUpdate = s.lamp.instanceColor.needsUpdate = true; }); }
}
