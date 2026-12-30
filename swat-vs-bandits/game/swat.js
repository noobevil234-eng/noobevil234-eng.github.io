// The SWAT team's extra gear: a machine gun with a floppy belt that you load by hand, and bandages you wind round an arm.
import * as THREE from 'three';
import { material, clamp, lerp } from './look.js';
import { Item, REMOTE, MAKE } from './items.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cm = (x, y, z) => new THREE.Vector3(x / 100, y / 100, z / 100), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0), ONE = V(1, 1, 1), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), m1 = new THREE.Matrix4();

export const BELT = 100;                                                                // rounds on a full belt; every link you see stands for two
const LINKS = 50, PITCH = .0126, SEG = PITCH * 2;

// ---------- a belt of rounds: a heavy chain that hangs from one end, swings, lies on the ground, and gets shorter as it is used up ----------
export class Chain {
  constructor(bin, amb, max = LINKS) {
    const m = material(bin.tex.Swat_Kit); m.uniforms.amb.value = amb; this.max = max; this.k = Math.ceil(max / 2) + 1; const o = this.mesh = new THREE.InstancedMesh(bin.geo('LMG_Round').geo, m, max); o.frustumCulled = false; o.matrixAutoUpdate = false; o.updateMatrixWorld = () => { }; o.count = 0;   // rounds are placed in the world, whatever the belt hangs on
    this.P = Array.from({ length: this.k }, () => V()); this.O = this.P.map(() => V()); this.on = false; }
  // p: where it hangs. q: which way the rounds point (their z). out: the way it leaves the gun, or null. n: rounds left. gun: keeps it out of the gun's side
  swing(dt, p, q, out, n, floor, gun) {
    const links = Math.min(this.max, n * this.max / BELT), P = this.P, O = this.O, L = links * PITCH, k = Math.min(this.k, Math.ceil(L / SEG) + 1); if (!(n > 0)) { this.mesh.count = 0; this.on = false; return; }
    if (!this.on) { this.on = true; for (let i = 0; i < this.k; i++) { P[i].copy(p); P[i].y -= i * SEG; if (out) P[i].addScaledVector(out, .02 + i * .002); O[i].copy(P[i]); } }
    t1.copy(p).sub(P[0]); if (t1.lengthSq() > .16) for (let i = 0; i < this.k; i++) { P[i].add(t1); O[i].add(t1); }                        // turned round or came back to life: bring it along
    const steps = Math.max(1, Math.ceil(dt / .0125)), h = Math.min(dt, .05) / steps, hold = out ? 2 : 1, tie = SEG * 1.35;
    for (let s = 0; s < steps; s++) {
      for (let i = hold; i < this.k; i++) { const a = P[i], b = O[i], x = a.x, y = a.y, z = a.z, up = (y - b.y) * .985; a.x += (x - b.x) * .985; a.y += (up > h * .9 ? h * .9 + (up - h * .9) * .5 : up) - 9.8 * h * h; a.z += (z - b.z) * .985; b.set(x, y, z); }
      for (let i = hold; i < this.k; i++) { t2.copy(P[i - 1]).sub(O[i - 1]).sub(t4.copy(P[i]).sub(O[i])).multiplyScalar(.10); P[i].add(t2); }
      P[0].copy(p); O[0].copy(p); if (out) { P[1].copy(p).addScaledVector(out, SEG * .8).y -= SEG * .55; O[1].copy(P[1]); }
      for (let r = 0; r < 9; r++) {
        for (let i = hold; i < this.k; i++) { const a = P[i - 1], b = P[i]; t2.copy(b).sub(a); const d = t2.length() || 1e-6, e = (d - SEG) / d; if (i - 1 < hold) b.addScaledVector(t2, -e); else { a.addScaledVector(t2, e * .5); b.addScaledVector(t2, -e * .5); } }
        for (let i = hold + 1; i < this.k; i++) { const a = P[i - 2], b = P[i]; t2.copy(b).sub(a); const d = t2.length() || 1e-6; if (d < tie) { const e = (d - tie) / d * .25; if (i - 2 >= hold) a.addScaledVector(t2, e); b.addScaledVector(t2, i - 2 >= hold ? -e : -2 * e); } } }
      for (let i = hold; i < this.k; i++) { const a = P[i], f = floor(a.x, a.z, a.y) + .009; if (a.y < f) { a.y = f; const b = O[i]; b.x = lerp(b.x, a.x, .5); b.z = lerp(b.z, a.z, .5); b.y = f; } if (gun) { t2.copy(a).applyMatrix4(gun); if (t2.x < .036 && t2.x > -.02 && t2.y > -.02 && t2.y < .13 && t2.z > -.3 && t2.z < .6) { t2.set(1, 0, 0).transformDirection(gun.b); a.addScaledVector(t2, .006); } } }
    }
    // now lay the rounds along it: each one points the way the one before it did, as far as the bend allows
    t3.set(0, 0, 1).applyQuaternion(q); const c = Math.min(this.max, Math.ceil(links)), M = this.mesh; let w = 0; for (let j = c - 1; j >= 0; j--) { const s = Math.max(0, links - j - .5) * PITCH / SEG, i = Math.min(this.k - 2, Math.floor(s)), f = s - i, a = P[i], b = P[i + 1]; t2.copy(b).sub(a).normalize(); if (f > .5 && i + 2 < this.k && i + 2 <= k) t2.lerp(t4.copy(P[i + 2]).sub(b).normalize(), f - .5).normalize(); t3.addScaledVector(t2, -t3.dot(t2)); if (t3.lengthSq() < 1e-5) t3.set(t2.y, t2.z, t2.x).addScaledVector(t2, -(t2.x * t2.y + t2.y * t2.z + t2.z * t2.x)); t3.normalize(); t4.crossVectors(t2, t3); m1.makeBasis(t4, t2, t3).setPosition(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f); M.setMatrixAt(w++, m1); }
    M.count = w; M.instanceMatrix.needsUpdate = true; }
  // take over the way another belt is hanging
  like(o) { for (let i = 0; i < Math.min(this.k, o.k); i++) { this.P[i].copy(o.P[i]); this.O[i].copy(o.O[i]); } this.on = o.on; }
  free() { this.mesh.removeFromParent(); this.mesh.dispose(); this.mesh.material.dispose(); }
}

// ================================================================== the machine gun: fires from an open bolt, fed by a belt
const LIFT = 1.22;
const leg = s => Q().setFromEuler(new THREE.Euler(-Math.PI / 2 + .05, 0, -s * .541, 'XYZ'));   // folded forwards under the barrel
export class LMG extends Item {
  constructor(bin) {
    super(bin, 'lmg'); this.aim = true; this.heavy = true; this.tilt = .24; this.p.copy(cm(0, -.4, -.2)); this.put('LMG'); this.cover = this.put('LMG_Cover', bin.at('LMG_Cover')); this.knob = this.put('LMG_Bolt', bin.at('LMG_Bolt')); this.tr = this.put('LMG_Trigger', bin.at('LMG_Trigger')); for (const [n, s] of [['LMG_Leg_L', 1], ['LMG_Leg_R', -1]]) this.put(n, bin.at(n)).quaternion.copy(leg(s)); this.k0 = this.knob.position.clone(); this.c0 = this.cover.position.clone(); this.tray = bin.at('Socket_Belt_LMG'); this.muzzleAt = bin.at('Socket_Muzzle_LMG');
    this.n = BELT; this.lid = 0; this.lv = 0; this.wide = 0; this.up = false; this.cocked = false; this.pull = 0; this.kk = 0; this.wait = 0; this.auto = true; this.back = 0; this.travel = .13; this.mag = null; this.clack = false; this.stats = { rpm: 650, kick: 1.45, spread: .008, quiet: false }; this.belt = new Chain(bin, this.amb); this.root.add(this.belt.mesh); this.inv = new THREE.Matrix4(); }
  support() { return { a: V(0, .068, .42), b: V(0, .068, .59), grip: false }; }
  handle() { return this.k0.clone().add(cm(-1.7, .2, -1 - 13 * this.pull)); }
  magSpot() { return null; }
  // the lid over the belt: its hinge is at the front, so its back end comes up
  lidEnd() { const a = this.lid * LIFT; return this.c0.clone().add(V(0, Math.sin(a) * .235 + .012, -Math.cos(a) * .235)); }
  angle(l) { return Math.atan2(l.y - this.c0.y, this.c0.z - l.z); }
  holdLid(l) { this.lid = clamp((this.angle(l) - .05) / LIFT, 0, 1); this.lv = 0; this.held = this.skip = true; this.up = this.lid > .22; }
  // a hand coming down on top of the open lid pushes it shut
  push(l) { if (!this.up || this.lid < .05) return; const r = Math.hypot(l.y - this.c0.y, l.z - this.c0.z); if (Math.abs(l.x) > .11 || r < .07 || r > .36) { this.skip = false; return; } if (this.skip) return; const a = (this.angle(l) - .20) / LIFT; if (a < this.lid && a > -.6 && this.lid - a < .5) { this.lid = Math.max(0, a); this.lv = 0; if (this.lid < .10) this.shut(); } }
  // let go of it just before it closes: the spring does the rest
  shut() { this.up = false; this.lid = Math.max(this.lid, .02); this.lv = 0; }
  open() { this.up = true; const n = this.n; this.n = 0; return n; }
  load(n) { this.n = n; }
  setPull(x) { const w = this.pull; this.pull = x; if (x > .85 && w <= .85) { this.cocked = true; return 'back'; } return ''; }
  letGo() { this.pull = 0; return false; }
  ready() { return this.cocked && this.n > 0 && this.lid < .05 && !this.up; }
  shoot() { this.n--; this.back = 1; if (this.n <= 0) this.cocked = false; }
  drop() { if (this.cocked) { this.cocked = false; return true; } return false; }       // trigger pulled with nothing to fire: the bolt just slams shut
  refill() { this.n = BELT; this.lid = this.lv = this.wide = 0; this.clack = false; this.up = false; this.cocked = true; this.pull = 0; }
  update(dt) {
    this.wait -= dt; this.back = Math.max(0, this.back - dt * 14); this.wide = Math.max(this.wide, this.lid); if (!this.held && (this.up || this.lid > 0)) { const h = Math.min(dt, .03); this.lv += (((this.up ? 1 : -.12) - this.lid) * 190 - this.lv * (this.up ? 13 : 6)) * h; this.lid += this.lv * h; if (this.lid <= 0) { this.clack = this.wide > .05; this.lid = this.lv = this.wide = 0; } } this.held = false;                              // a shut lid lies still and makes no sound
    const s = this.back * .0012;
    this.cover.position.copy(this.c0); this.cover.position.y += s; this.cover.rotation.x = Math.min(1.1, this.lid) * LIFT + s * 3; this.kk = lerp(this.kk, this.pull, Math.min(1, dt * (this.pull ? 60 : 26))); this.knob.position.copy(this.k0); this.knob.position.z -= .13 * this.kk; this.tr.rotation.x = this.trig * .30; this.recoil(dt); }
  swing(dt, W) { const M = this.root.matrixWorld; this.inv.copy(M).invert(); this.inv.b = M; t1.copy(this.tray).applyMatrix4(M); const p = t1.clone(), o = V(1, 0, 0).transformDirection(M); this.belt.swing(dt, p, q1.setFromRotationMatrix(M), o, this.n, (x, z, y) => W.floor(x, z, y), this.inv); }
  code() { return 'k' + Math.ceil(this.n / 12) + (this.lid > .35 ? 1 : 0); }
  dispose() { this.belt.free(); super.dispose(); }
}

// ---------- a fresh belt in your hand
export class Belt extends Item {
  constructor(bin, n = BELT) { super(bin, 'belt'); this.n = n; this.belt = new Chain(bin, this.amb); this.root.add(this.belt.mesh); this.rattle = 0; }
  swing(dt, W) { const M = this.root.matrixWorld; t1.setFromMatrixPosition(M); this.belt.swing(dt, t1.clone(), q1.setFromRotationMatrix(M), null, this.n, (x, z, y) => W.floor(x, z, y)); }
  code() { return 'b' + Math.ceil(this.n / 12); } dispose() { this.belt.free(); super.dispose(); }
}

// ================================================================== a roll of bandage, enough for two arms
const HELD = cm(.6, -5.6, -3.4);
export class Roll extends Item {
  constructor(bin) { super(bin, 'roll'); this.p.copy(HELD); this.uses = 2; this.k = 0; this.idle = 0; this.roll = this.put('Bandage_Roll'); this.tail = this.put('Bandage_Tail'); this.tail.matrixAutoUpdate = false; this.tail.updateMatrixWorld = () => { }; this.tail.visible = false; this.a = 0; }
  // the loose end between the roll and the arm
  strip(from, to) { t1.copy(from).sub(to); const l = t1.length(); this.tail.visible = l > .03 && l < .6; if (!this.tail.visible) return; t1.divideScalar(l); t2.set(1, 0, 0).applyQuaternion(this.root.quaternion); t2.addScaledVector(t1, -t2.dot(t1)); if (t2.lengthSq() < 1e-4) t2.set(t1.y, t1.z, t1.x).addScaledVector(t1, -(t1.x * t1.y + t1.y * t1.z + t1.z * t1.x)); t2.normalize(); t3.crossVectors(t2, t1); this.tail.matrixWorld.makeBasis(t2, t1, t3).scale(V(1, l / .13, 1)).setPosition(from); }
  update(dt) { const s = this.uses > 1 ? 1 - .22 * this.k : .78 - .3 * this.k; this.roll.scale.set(s, 1, s); this.roll.rotation.y = this.a; this.recoil(dt); }
  code() { return 'w'; }
}

// ---------- the same things in other people's hands
REMOTE.k = (o, code, bin, skins, mesh, one) => {
  if (!bin.merged.has('k')) { const at = n => m1.clone().compose(bin.at(n), Q(), ONE); bin.merged.set('k', bin.weldAt([['LMG', new THREE.Matrix4()], ['LMG_Bolt', at('LMG_Bolt')], ['LMG_Trigger', at('LMG_Trigger')], ...[['LMG_Leg_L', 1], ['LMG_Leg_R', -1]].map(([n, s]) => [n, new THREE.Matrix4().compose(bin.at(n), leg(s), ONE)])])); }
  mesh(bin.merged.get('k')); const cover = one('LMG_Cover', bin.at('LMG_Cover')), belt = new Chain(bin, skins.Swat_Kit.uniforms.amb.value, 36), tray = bin.at('Socket_Belt_LMG'), inv = new THREE.Matrix4(); o.root.add(belt.mesh); Object.assign(o, { p: cm(0, -.4, -.2), tilt: .24, aim: true, muzzle: bin.at('Socket_Muzzle_LMG'), a: 0, recode(c) { o.code = c; o.n = +c[1] * 12.5; o.open = c[2] === '1'; }, free: () => belt.free(),
    swing(dt, W, M = o.root.matrix) { o.a = lerp(o.a, o.open ? 1 : 0, Math.min(1, dt * 12)); cover.rotation.x = o.a * LIFT; inv.copy(M).invert(); inv.b = M; belt.swing(dt, V().copy(tray).applyMatrix4(M), Q().setFromRotationMatrix(M), V(1, 0, 0).transformDirection(M), o.n, (x, z, y) => W.floor(x, z, y), inv); } }); o.recode(code); };
REMOTE.b = (o, code, bin, skins) => { const belt = new Chain(bin, skins.Swat_Kit.uniforms.amb.value, 36); o.root.add(belt.mesh); Object.assign(o, { recode(c) { o.code = c; o.n = +c[1] * 12.5; }, free: () => belt.free(), swing(dt, W, M = o.root.matrix) { belt.swing(dt, V().setFromMatrixPosition(M), Q().setFromRotationMatrix(M), null, o.n, (x, z, y) => W.floor(x, z, y)); } }); o.recode(code); };
REMOTE.w = (o, code, bin, skins, mesh, one) => { one('Bandage_Roll'); o.p.copy(HELD); };
MAKE.k = (bin, code, load) => { const x = new LMG(bin); x.n = clamp(Math.round(BELT * load), 6, BELT); x.cocked = true; return x; }; MAKE.b = (bin, code, load) => new Belt(bin, clamp(Math.round(BELT * load), 6, BELT)); MAKE.w = bin => new Roll(bin);

// ================================================================== the wound-up bandage on somebody's forearm
const cuffs = new Map(), WIDE = .062;
// made to measure: every corner of the bandage is moved to just outside the sleeve, wherever the folds and pads are
function cuff(model, i, src) {
  const l = cuffs.get(model) || [null, null]; cuffs.set(model, l); if (l[i]) return l[i]; const s = i ? 'Right' : 'Left', e = model.rest[model.id[s + 'LowerArm']], h = model.rest[model.id[s + 'Hand']], y = V().copy(h).sub(e), L = y.length(); y.divideScalar(L); const x = V(0, 0, 1).addScaledVector(y, -y.z).normalize(), z = V().crossVectors(x, y), mid = V().copy(e).addScaledVector(y, L * .40), body = model.meshes.find(m => m.name === 'Body').geo, P = body.attributes.position, I = body.index.array, tri = []; for (let k = 0; k < I.length; k += 3) { const t = [0, 1, 2].map(q => V().fromBufferAttribute(P, I[k + q])); if (t.some(p => p.distanceTo(mid) < .16)) tri.push(t); }
  const ray = new THREE.Ray(), hit = V(), out = (a, v) => { ray.origin.copy(mid).addScaledVector(y, v); ray.direction.set(0, 0, 0).addScaledVector(x, Math.cos(a)).addScaledVector(z, Math.sin(a)); let b = 0; for (const t of tri) if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) { const d = hit.distanceTo(ray.origin); if (d < .105) b = Math.max(b, d); } return b; };
  const geo = src.clone(), G = geo.attributes.position; for (let k = 0; k < G.count; k++) { const u = G.getX(k), v = G.getY(k), w = G.getZ(k), a = Math.atan2(w, u), r0 = Math.hypot(u, w), n = []; for (const da of [-.34, -.17, 0, .17, .34]) for (const dv of [-.012, 0, .012]) n.push(out(a + da, v + dv)); const r = Math.max(...n) * .75 + n.reduce((p, q) => p + q, 0) / n.length * .25 + (r0 > .044 ? .0045 : .001); G.setXYZ(k, Math.cos(a) * r, v, Math.sin(a) * r); } geo.computeBoundingSphere();
  return l[i] = { m: new THREE.Matrix4().makeBasis(x, y, z), mid, y, geo }; }
// k: how much of it is on, from the wrist towards the elbow
export function bind(av, i, k) {
  const W = av.wraps || (av.wraps = [null, null]); let g = W[i]; if (!g) { if (!(k > 0)) return; const o = av.binMesh('Bandage_Wrap'), local = new THREE.Matrix4(), c = cuff(av.m, i, o.geometry); o.geometry = c.geo; av.wear(o, (i ? 'Right' : 'Left') + 'LowerArm', local); g = W[i] = { o, local, c, k: -1 }; } if (g.k === k) return; g.k = k; g.o.visible = k > 0; if (!(k > 0)) return; const s = .16 + .84 * k, c = g.c; g.local.copy(c.m).scale(t1.set(1, s, 1)).setPosition(t2.copy(c.mid).addScaledVector(c.y, WIDE * (1 - s))); }

// ---------- how the gear lies on its table: [part, matrix] lists that become one picture each
export function layout(bin, floor) {
  const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), Q().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), ONE), out = [], place = (at, l) => l.map(([n, m]) => [n, at.clone().multiply(m)]), part = n => [n, new THREE.Matrix4().compose(bin.at(n), Q(), ONE)];
  // standing on its legs, the muzzle to the left, the belt hanging down in front of it and lying on the planks
  const at = M(.30, floor + .0505, -.17, -.160, -Math.PI / 2, 0), gun = place(at, [['LMG', M(0, 0, 0)], ...['LMG_Cover', 'LMG_Bolt', 'LMG_Trigger', 'LMG_Leg_L', 'LMG_Leg_R'].map(part)]), c = new Chain(bin, V()), rounds = (n, p, q, o, inv) => { c.on = true; for (let i = 0; i < c.k; i++) { c.P[i].copy(p).addScaledVector(o, i * SEG * .8); c.P[i].x += Math.max(0, i - 6) * SEG * .35; c.P[i].y -= i * SEG * .2; c.O[i].copy(c.P[i]); } for (let i = 0; i < 260; i++) c.swing(1 / 60, p, q, o, n, () => floor, inv); const l = []; for (let i = 0; i < c.mesh.count; i++) { const m = new THREE.Matrix4(); c.mesh.getMatrixAt(i, m); l.push(['LMG_Round', m]); } return l; };
  const tray = bin.at('Socket_Belt_LMG').applyMatrix4(at), o = V(1, 0, 0).transformDirection(at), inv = at.clone().invert(); inv.b = at; out.push({ what: 'LMG', box: gun, list: [...gun, ...rounds(72, tray, Q().setFromRotationMatrix(at), o, inv)] });
  // two spare belts stretched out flat, and three rolls of bandage
  for (const [k, z] of [[0, .22], [1, .335]]) { const l = []; for (let i = 0; i < 48; i++) { const x = -.70 + i * PITCH, w = Math.sin(i * .17 + k * 2) * .012, s = Math.cos(i * .17 + k * 2) * .012 * .17 / PITCH; l.push(['LMG_Round', M(x, floor + .008, z + w, 0, -Math.atan(s), 0)]); } out.push({ what: 'Belt', list: l }); }
  for (const [x, z, r] of [[.36, .26, .4], [.49, .21, 1.9], [.60, .31, 3.1]]) out.push({ what: 'Bandage', list: [['Bandage_Roll', M(x, floor + .037, z, 0, r, 0)]] });
  c.free(); return out; }
