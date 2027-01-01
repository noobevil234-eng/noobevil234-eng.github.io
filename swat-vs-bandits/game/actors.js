// Everybody else: other players and the computer players. Their poses arrive as a short list of numbers and are played back smoothly.
import * as THREE from 'three';
import { material, clamp, lerp } from './look.js';
import { Avatar, ride, rungs } from './avatar.js';
import { remoteItem } from './items.js';
import { bind } from './swat.js';
import { shackle } from './grips.js';
import { SMOKES } from './sides.js';
import { sheath } from './knife.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), ONE = V(1, 1, 1), t1 = V(), t2 = V(), q1 = Q(), q2 = Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
const place = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), Q().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), ONE);

// where things are worn, on the body in the pose it was made in. Left hip: ammo. Right hip and back: guns. Right shoulder: radio.
export const WORN = { Holster: ['Hips', place(-.215, .925, .015, 0, -Math.PI / 2, 0)], Pouch: ['Hips', place(.205, .965, .035, 0, Math.PI / 2 - .25, 0)], Radio: ['Chest', place(-.148, 1.425, .128, -.12, -.16, .06)], Cuffs: ['Chest', place(.085, 1.345, .165, -.06, .12, 0)], Papers: ['Chest', place(.160, 1.468, .118, 0, 0, 0)], Back_Clip: ['Chest', place(-.05, 1.34, -.20, 0, Math.PI, 0)] };
// the third bandit has a sling across his chest, the fourth a scarf: their zip ties hang further out, where you can see them. And a thick coat needs its holster a little further out
const ASIDE = { fur: { Cuffs: ['Chest', place(.121, 1.332, .152, -.06, .42, 0)] }, parka: { Cuffs: ['Chest', place(.150, 1.262, .138, -.04, .72, 0)], Holster: ['Hips', place(-.236, .925, .015, 0, -Math.PI / 2, 0)], Pouch: ['Hips', place(.228, .955, .035, 0, Math.PI / 2 - .25, 0)] } };
export const worn = (m, n) => ASIDE[m.kind] && ASIDE[m.kind][n] || WORN[n];
// how a gun hangs in the hip holster and across the back (grip point first, then which way it points)
export const HANG = { hip: ['Hips', place(-.265, 1.02, -.005, Math.PI / 2 - .10, 0, 0)], back: ['Chest', new THREE.Matrix4().compose(V(-.135, 1.36, -.245), Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, .05, -1).normalize(), V(.86, .50, .02).normalize(), V(.50, -.86, -.04).normalize())), ONE)] };

// the hip things of one body type welded into a single drawing that bends with the skeleton
const packs = new Map();
export function gearPack(model, bin, self) {
  const key = self ? model.meshes : model; if (packs.has(key)) return packs.get(key); const P = [], N = [], U = [], J = [], W = [], I = []; let last = 0; for (const n of ['Holster', 'Pouch', ...(model.kind === 'vip' ? [] : ['Back_Clip', ...(self ? [] : [model.team ? 'Ties_Worn' : 'Cuffs_Worn'])]), ...(self ? [] : ['Radio'])]) { last = I.length; const [j, m] = worn(model, WORN[n] ? n : 'Cuffs'), g = bin.geo(n).geo, p = g.attributes.position, nn = g.attributes.normal, u = g.attributes.uv, b = P.length / 3, r = new THREE.Matrix3().setFromMatrix4(m); for (let i = 0; i < p.count; i++) { t1.fromBufferAttribute(p, i).applyMatrix4(m); P.push(t1.x, t1.y, t1.z); t1.fromBufferAttribute(nn, i).applyMatrix3(r); N.push(t1.x, t1.y, t1.z); U.push(u.getX(i), u.getY(i)); J.push(model.id[j], 0, 0, 0); W.push(1, 0, 0, 0); } for (const k of g.index.array) I.push(k + b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const j = new THREE.Uint8BufferAttribute(J, 4); j.gpuType = THREE.IntType; g.setAttribute('joint', j); g.setAttribute('weight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.userData.last = last; packs.set(key, g); return g;
}
// the hostage wears nothing of this, the killer (rhf.js) only the knife; the VIP has smoke grenades on his chest instead of handcuffs
export function dress(av, bin) { if (av.m.kind !== 'hostage') { av.skins = bin.skins(av.amb); sheath(av, bin, av.m.team ? 1 : 0); } if (av.m.kind === 'hostage' || av.m.kind === 'killer') { av.skins ||= bin.skins(av.amb); av.binMesh = n => bin.mesh(n, av.skins); return av; } const g = new THREE.BufferGeometry(), src = gearPack(av.m, bin, av.self); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.boundingSphere = av.sphere; const m = material(bin.tex.Gear_Kit, { joints: av.m.J }); m.uniforms.amb.value = av.amb; m.uniforms.B.value = av.B; const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.frustumCulled = !av.self; av.group.add(o); av.pack = o; av.binMesh = n => bin.mesh(n, av.skins); if (av.m.kind === 'vip') av.cans = SMOKES.map(m => av.wear(bin.mesh('Smoke_Can', av.skins), 'Chest', m)); if (av.self) av.spare = av.m.kind === 'vip' ? av.cans[0] : av.wear(bin.mesh(av.m.team ? 'Ties_Worn' : 'Cuffs_Worn', av.skins), ...worn(av.m, 'Cuffs')); else av.radio = { on: true, get visible() { return this.on; }, set visible(v) { this.on = v; g.setDrawRange(0, v ? Infinity : src.userData.last); } }; return av; }

const R3 = v => Math.round(v * 1000), P5 = v => Math.round(v * 500), quat = (a, q) => { const s = q.w < 0 ? -1 : 1; a.push(R3(q.x * s), R3(q.y * s), R3(q.z * s)); }, unq = (a, i, q) => { const x = a[i] / 1000, y = a[i + 1] / 1000, z = a[i + 2] / 1000; return q.set(x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))).normalize(); };
// Somebody in the cabin of a lift: his height travels counted from its floor, so he stands on it for everybody, however late the news is. y(x, z): height of the cabin here, or null (lift.js)
export { ride, rungs };
// a pose -> a list of numbers, and back
export function pack(p, flags, codes) { const up = ride.y(p.head.x, p.head.z), a = [up === null ? flags : flags | 128, P5(p.head.x), P5(p.head.y - (up || 0)), P5(p.head.z)]; quat(a, p.hq); a.push(R3(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))), Math.round((p.s || 1) * 100)); for (const h of [p.L, p.R]) { a.push(P5(h.p.x - p.head.x), P5(h.p.y - p.head.y), P5(h.p.z - p.head.z)); quat(a, h.q); } a.push(Math.round(p.L.g * 9) * 10 + Math.round(p.R.g * 9), ...codes, Math.round((p.vx || 0) * 50), Math.round((p.vz || 0) * 50)); if (Math.hypot(p.lx || 0, p.lz || 0) > .04) a.push(Math.round(p.lx * 50), Math.round(p.lz * 50)); return a; }
export const blank = floor => ({ head: V(0, 1.66, 0), hq: Q(), yaw: 0, s: 1, vx: 0, vz: 0, floor, L: { p: V(.2, 1, .3), q: Q(), g: .4 }, R: { p: V(-.2, 1, .3), q: Q(), g: .4 } });
export function unpack(a, p) { p.head.set(a[1] / 500, a[2] / 500, a[3] / 500); if (a[0] & 128) p.head.y += ride.y(p.head.x, p.head.z) || 0; unq(a, 4, p.hq); p.yaw = a[7] / 1000; p.s = a[8] / 100; let i = 9; for (const h of [p.L, p.R]) { h.p.set(p.head.x + a[i] / 500, p.head.y + a[i + 1] / 500, p.head.z + a[i + 2] / 500); unq(a, i + 3, h.q); i += 6; } p.L.g = Math.floor(a[21] / 10) / 9; p.R.g = a[21] % 10 / 9; p.vx = a[26] / 50; p.vz = a[27] / 50; p.lx = (a[28] || 0) / 50; p.lz = (a[29] || 0) / 50; return p; }

// Who looks how: three kinds of officer, four kinds of bandit. It depends on somebody's number only, so everybody sees him the same way
export const OUTFITS = [[0, 1, 8], [2, 3, 7, 9]];
export function outfit(id, team) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const l = OUTFITS[team]; return l[h % l.length]; }
export class Actor {
  constructor(G, id, team) { this.G = G; this.id = id; this.hp = 100; this.dead = false; this.buf = []; this.pose = blank((x, z, y) => G.world.floor(x, z, y)); this.pa = blank(this.pose.floor); this.codes = ['', '', '', '']; this.items = [null, null, null, null]; this.flags = 0; this.radio = false; this.wraps = 0; this.safe = 0; this.tied = this.meek = false; this.left = 0; this.cut = [0, 0]; this.drawn = false; this.setTeam(team); }
  setTeam(t) { if (this.team === t && this.av) return; this.team = t; this.look = this.own = t > 1 ? 5 : this.staffLook ?? outfit(this.id, t); if (this.av && !this.dead) this.G.putBack(this.av); this.av = null; this.dead = false; for (let i = 0; i < 4; i++) this.show(i, ''); this.codes = ['', '', '', '']; this.cut[0] = this.cut[1] = 0; this.body(); }
  // has come in while a round was being played, or was dead already: nothing to see of him until he starts again
  sitOut() { this.dead = true; this.hp = 0; this.deadT = 0; if (this.av) this.G.putBack(this.av); this.av = null; }
  // Whoever still has a body gives it back first, with everything on it. Otherwise it would stay where it is for ever, like a statue. dead: he has none any more, it lies about somewhere (match.js)
  body(dead) { if (this.av && !dead) { this.G.grips.drop(this); for (let i = 0; i < 4; i++) this.show(i, ''); this.G.putBack(this.av); } this.av = this.G.takeBody(this.look); this.av.stand(); this.av.onStep = (p, sp) => { if (sp > .8) this.G.snd.play(sp > 3.6 ? 'run' : 'step', p, { v: clamp(sp * .36, .36, 1.5), ref: 1.4, roll: 1.4 }); }; }
  // other clothes for the same person: 4 is the VIP's suit, null his own things again
  // a staff look the hub let them wear: their own clothes from now on (a mode's costume still goes over it)
  setStaffLook(k) { k = k ?? null; if ((this.staffLook ?? null) === k) return; this.staffLook = k; if (!(this.team < 2)) return; const was = this.look === this.own; this.own = k ?? outfit(this.id, this.team); if (was) this.dressAs(null); }
  dressAs(k) { const l = k ?? this.own; if (l === this.look) return; this.look = l; if (this.dead || !this.av) return; this.G.grips.drop(this); const c = [...this.codes]; for (let i = 0; i < 4; i++) this.show(i, ''); this.G.putBack(this.av); this.av = null; this.body(); c.forEach((x, i) => this.show(i, x)); }
  // a new list of numbers came in
  hear(a, now) { const l = this.buf[this.buf.length - 1]; if (l) this.gap = lerp(this.gap || 66, clamp(now - l[0], 40, 250), .08); this.buf.push([now, a]); if (this.buf.length > 12) this.buf.shift(); this.flags = a[0]; this.radio = !!(a[0] & 2); this.wraps = a[0] >> 2 & 3; this.pose.kneel = !!(a[0] & 16); this.tied = !!(a[0] & 32); this.meek = !!(a[0] & 64); this.drawn = !!(a[0] & 4096); if (!(this.safe > 1)) for (const i of [0, 1]) this.cut[i] = Math.max(this.cut[i], a[0] >> 8 + i * 2 & 3); }
  show(i, code) { if (this.codes[i] === code) return; this.codes[i] = code; const was = this.items[i]; if (was && was.recode && code && code[0] === was.kind) { was.recode(code); return; } if (was) { was.root.removeFromParent(); if (was.free) was.free(); } this.items[i] = null; if (code && this.av && !'@#='.includes(code[0])) { const o = this.items[i] = remoteItem(this.G.bin, code, this.av.skins); o.root.matrixAutoUpdate = false; this.av.group.add(o.root); } }
  update(dt, now) {
    if (this.dead) return; const b = this.buf, av = this.av;
    if (b.length && !this.brain) { const at = now - clamp((this.gap || 66) * 1.35 + 30, 115, 230); let k = b.length - 1;                                      // played back a little late, so that there is always a next one to go to
      while (k > 0 && b[k][0] > at) k--; const A = b[k], B = b[Math.min(k + 1, b.length - 1)], f = B[0] > A[0] ? clamp((at - A[0]) / (B[0] - A[0]), 0, 1) : 0; unpack(A[1], this.pose); if (f > 0) { const p = this.pose, q = unpack(B[1], this.pa); if (p.head.distanceToSquared(q.head) < 9) { p.head.lerp(q.head, f); p.hq.slerp(q.hq, f); p.lx = lerp(p.lx, q.lx, f); p.lz = lerp(p.lz, q.lz, f); p.yaw += (((q.yaw - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * f; for (const s of ['L', 'R']) { p[s].p.lerp(q[s].p, f); p[s].q.slerp(q[s].q, f); p[s].g = lerp(p[s].g, q[s].g, f); } } else unpack(B[1], p); } for (let i = 0; i < 4; i++) this.show(i, A[1][22 + i]); }
    this.lean(dt); this.G.world.light(this.pose.head.x, this.pose.head.z, av.amb, this.pose.head.y - .5); av.cut[0] = this.cut[0]; av.cut[1] = this.cut[1]; if (av.shin) av.shin(!this.drawn); av.live(this.pose, dt); this.carry(dt); shackle(av, this.tied ? this.team === 1 ? 'c0' : 'c1' : ''); if (this.safe > 0) this.safe -= dt;
  }
  // somebody you hold yourself is right in front of your hand at once, not only when the news about it has been round
  lean(dt) { const S = this.shift || (this.shift = V()), m = this.mine, p = this.pose; if (this.brain) return; if (m) { this.mine = null; S.set(m.x - p.head.x, 0, m.z - p.head.z); if (S.length() > 1.6) S.setLength(1.6); p.yaw = m.yaw; } else if (S.lengthSq() > 1e-5) S.multiplyScalar(Math.max(0, 1 - dt * 7)); else return; for (const q of [p.head, p.L.p, p.R.p]) q.add(S); }
  // put what they hold and wear where it belongs
  carry(dt) {
    const av = this.av; for (const i of [0, 1]) { const o = this.items[i]; if (!o) continue; hold(o, av.palm[i], av.handQ[i], av.scale); if (o.chuck) { o.a = (o.a || 0) + (o.spin ? dt * 50 : 0); o.chuck.rotation.z = -o.a; } if (o.wick) this.G.fx.flame(t1.copy(o.wick).applyMatrix4(o.root.matrix), o.kind === 'l' ? .055 : .15); o.root.matrixWorldNeedsUpdate = true; }
    for (const [i, k] of [[2, 'hip'], [3, 'back']]) { const o = this.items[i]; if (o) { hang(o, av, k); o.root.matrixWorldNeedsUpdate = true; } } for (const o of this.items) if (o && o.swing) o.swing(dt, this.G.world); for (const i of [0, 1]) bind(av, i, this.wraps >> i & 1); }
  muzzle(out) { const o = this.items[1] && this.items[1].muzzle ? this.items[1] : this.items[0]; return o && o.muzzle ? out.copy(o.muzzle).applyMatrix4(o.root.matrix) : out.copy(this.pose.R.p); }
  gone() { this.G.grips.drop(this); if (!this.dead) this.G.putBack(this.av); for (let i = 0; i < 4; i++) this.show(i, ''); if (this.motor) this.motor.stop(); }
}
// matrix of a thing in a hand, or hanging on the body
export function hold(o, palm, hq, s = 1) { q1.copy(hq); if (o.aim) q1.multiply(q2.setFromAxisAngle(X, -o.tilt)); if (o.turn) q1.multiply(q2.setFromAxisAngle(Y, o.turn)); if (o.lean) q1.multiply(q2.setFromAxisAngle(X, o.lean)); t1.copy(o.p).applyQuaternion(q1); return o.root.matrix.compose(t2.copy(palm).sub(t1), q1, ONE); }
export function hang(o, av, where) { const [j, m] = HANG[where]; o.root.matrix.fromArray(av.B, av.m.id[j] * 16).multiply(m); if (!o.aim) o.root.matrix.multiply(m1.makeRotationX(where === 'hip' ? -Math.PI / 2 + .1 : 0)); return o.root.matrix.multiply(m2.makeTranslation(-o.p.x, -o.p.y, -o.p.z)); }
