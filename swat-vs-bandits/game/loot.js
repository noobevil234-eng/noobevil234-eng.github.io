// What people leave behind. A body stays where it fell until the same person dies again, and so does everything they had: the gun from their hands lies
// next to them, the ones in their holsters are still in there, and so are the things in their pouch and the radio on their shoulder.
// Anybody may take it all and use it, whatever side they are on.
// Every thing has a number that is the same in everybody's game: sixteen for each body. The hub decides who got something first.
import * as THREE from 'three';
import { clamp, mulberry } from './look.js';
import { remoteItem, build } from './items.js';
import { WORN, HANG, hold, hang } from './actors.js';
import { atShin } from './knife.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), ONE = V(1, 1, 1), a1 = V(), a2 = V(), a3 = V(), q1 = Q(), m1 = new THREE.Matrix4(), r2 = v => Math.round(v * 100), r3 = v => Math.round(v * 1000);
// which of a body's sixteen numbers is what: 0 and 1 the hands, then holsters, pouch, radio and the knife on the shin
export const HIP = 2, BACK = 3, POUCH = 4, RADIO = 12, BLADE = 13, ATTIC = 14;                       // ATTIC: at most this many bodies at a time
const FALLS = 'muskdflghpbwaenjyv';                                                            // these can lie on the ground
// what somebody with this gun carries in the pouch
const POCKET = { m: c => ['w', ...Array(2).fill('g' + (c[4] === '9' ? 0 : c[4]))], k: () => ['w', 'b9'], u: () => ['g3', 'g3', 'y3', 'f0'], s: () => ['h', 'h', 'h', 'y3', 'f0'], d: () => ['y3', 'l0', 'f0'], a: () => ['g4', 'g4', 'e1'], j: () => ['g5', 'g5'] };

export class Loot {
  constructor(G) { this.G = G; this.list = []; this.taken = new Map(); }
  // a hand frame's thing on the ground: number, short code, how full, and where it comes from
  add(id, code, load, p, r, v = V(), w = V()) { const amb = V(.5, .5, .5), skins = this.G.bin.skins(amb), o = remoteItem(this.G.bin, code, skins), t = { id, code, load, o, amb, skins, p, r, v, w, n: 0, t: 0, a: V(), b: V(), rest: false }; o.root.matrixAutoUpdate = false; this.G.scene.add(o.root); this.list.push(t); this.set(t); return t; }
  set(t) { const o = t.o; o.root.matrix.compose(t.p, t.r, ONE); o.root.matrixWorldNeedsUpdate = true; t.a.copy(o.p).applyMatrix4(o.root.matrix); t.b.copy(o.far || o.muzzle || a1.copy(o.p).add(a2.set(0, .04, .06))).applyMatrix4(o.root.matrix); }
  // things fall out of somebody's hands. n: the body's number. Everybody throws the same dice, so they land in about the same place for everybody
  spill(b, n, load, codes, push = V()) {
    const R = mulberry(n * 7919 + 1), r = (a, z) => a + R() * (z - a), av = b.av, W = this.G.world; codes.forEach((code, i) => {
      const v = V(push.x * .3 + r(-.6, .6), 1 + r(0, .8), push.z * .3 + r(-.6, .6)), w = V(r(-4, 4), r(-4, 4), r(-4, 4)); if (!code || !FALLS.includes(code[0]) || !av || this.find(n * 16 + i)) return;
      const t = this.add(n * 16 + i, code, load, V(), Q(), v, w); hold(t.o, av.palm[i], av.handQ[i], av.scale).decompose(t.p, t.r, a1); if (!(W.at(t.p.x, t.p.z, t.p.y) >= 0)) { t.p.x = av.hips.x; t.p.z = av.hips.z; } this.set(t); }); }
  // what the body c still has on it
  dress(c, codes, load) {
    c.has = new Map(); if (c.team > 1 || c.av.m.kind === 'hostage') return; for (const [k, where] of [[HIP, 'hip'], [BACK, 'back']]) { const code = codes[k]; if (!code || !FALLS.includes(code[0])) continue; const o = remoteItem(this.G.bin, code, c.av.skins); o.root.matrixAutoUpdate = false; c.av.group.add(o.root); c.has.set(k, { code, load, o, where }); }
    const gun = codes.find(x => x && POCKET[x[0]]); (gun ? POCKET[gun[0]](gun) : c.team ? ['g3', 'y3', 'f0'] : ['w', 'g0']).forEach((code, i) => c.has.set(POUCH + i, { code, load: 1 })); c.has.set(RADIO, { code: 'r', load: 1 }); if (c.av.shin && !codes.some(x => x && x[0] === 'n')) c.has.set(BLADE, { code: 'n' + (c.team ? 1 : 0), load: 1 }); this.wear(c, 0); }
  // the guns in a body's holsters move along with it
  wear(c, dt) { if (!c.has) return; for (const k of [HIP, BACK]) { const t = c.has.get(k); if (!t) continue; if (!(c.av.still && t.set)) { hang(t.o, c.av, t.where); t.o.root.matrixWorldNeedsUpdate = true; t.set = c.av.still; t.t = 0; } if (t.o.swing && (t.t = (t.t || 0) + dt) < 2) t.o.swing(dt, this.G.world); } }
  body(n) { return this.G.match.corpses.find(c => c.n === n); }
  find(id) { return this.list.find(t => t.id === id) || null; }
  // is this thing still there for the taking?
  there(id) { if (this.find(id)) return true; const c = this.body(id >> 4); return !!(c && c.has && c.has.has(id & 15)); }

  // ---------- taking something ----------
  // everything within reach of a hand, each as f(how far away it is, 1 being just out of reach, its number)
  reach(P, f) {
    for (const t of this.list) { if (t.a.distanceToSquared(P) > 1) continue; a1.copy(t.b).sub(t.a); const k = clamp(a2.copy(P).sub(t.a).dot(a1) / Math.max(1e-6, a1.lengthSq()), -.15, 1), d = a1.multiplyScalar(k).add(t.a).distanceTo(P); f(d / .15, t.id, t); }
    for (const c of this.G.match.corpses) { if (!c.has || c.av.hips.distanceToSquared(P) > 1.7) continue; const at = ([j, m], r) => a1.setFromMatrixPosition(m1.fromArray(c.av.B, c.av.m.id[j] * 16).multiply(m)).distanceTo(P) / r, p = this.pocket(c); if (c.has.has(HIP)) f(at(HANG.hip, .17), c.n * 16 + HIP); if (c.has.has(BACK)) f(at(HANG.back, .22), c.n * 16 + BACK); if (p) f(at(WORN.Pouch, .15), c.n * 16 + p); if (c.has.has(RADIO)) f(at(WORN.Radio, .09), c.n * 16 + RADIO); if (c.has.has(BLADE)) f(atShin(c.av, a1).distanceTo(P) / .15, c.n * 16 + BLADE); } }
  pocket(c) { for (let k = POUCH; k < RADIO; k++) if (c.has.has(k)) return k; return 0; }
  // its short code, if it is still there
  code(id) { const t = this.find(id); if (t) return t.code; const c = this.body(id >> 4), h = c && c.has && c.has.get(id & 15); return h ? h.code : ''; }
  // take it away from where it is; what it was comes back
  remove(id) {
    const i = this.list.findIndex(t => t.id === id); if (i >= 0) { const [t] = this.list.splice(i, 1); this.free(t); return t; } const c = this.body(id >> 4), k = id & 15, t = c && c.has && c.has.get(k); if (!t) return null; c.has.delete(k); if (t.o) { t.o.root.removeFromParent(); if (t.o.free) t.o.free(); } if (k === RADIO && c.av.radio) c.av.radio.visible = false; if (k === BLADE && c.av.shin) c.av.shin(false); return t; }
  free(t) { t.o.root.removeFromParent(); if (t.o.free) t.o.free(); for (const k in t.skins) t.skins[k].dispose(); }
  // you take it: you have it at once, and the hub is told. If somebody else was quicker it is taken back out of your hand
  take(id) { const G = this.G, M = G.match, t = this.remove(id); if (!t) return null; const it = build(G.bin, t.code, t.load); if (!it) return null; it.from = id; if (it.kind === 'radio') { const c = this.body(id >> 4); it.team = c ? c.team : -1; } if (M.hub) { this.taken.set(id, G.player.id); M.tell(['l', id, G.player.id]); } else M.tell(['l', id]); return it; }
  // the hub hears that somebody takes something; everybody else hears who got it
  claim(id, by) { const M = this.G.match; if (this.taken.has(id)) { if (this.taken.get(id) !== by && M.net) M.net.one(by, ['l', id, this.taken.get(id)]); return; } this.taken.set(id, by); this.remove(id); M.tell(['l', id, by], by); }
  lost(id, by) { const P = this.G.player; this.remove(id); if (by !== P.id) for (const h of P.st) if (h.item && h.item.from === id) { h.item.dispose(); h.item = null; } }
  // a body is taken away, and everything that belongs to it
  bury(n) { for (const t of this.list.filter(t => t.id >> 4 === n)) this.remove(t.id); const c = this.body(n); if (c && c.has) for (const k of [...c.has.keys()]) this.remove(n * 16 + k); for (const id of this.taken.keys()) if (id >> 4 === n) this.taken.delete(id); }
  clear() { for (const t of this.list.splice(0)) this.free(t); this.taken.clear(); }

  // ---------- falling, bouncing, lying flat ----------
  update(dt) {
    const G = this.G, W = G.world, P = G.player, free = P.playing && !P.dead ? [0, 1].filter(i => !P.st[i].item && !P.st[i].role) : []; for (const t of this.list) {
      let near = 0; for (const i of free) if (t.a.distanceToSquared(G.rig.hands[i].p) < 1) { a1.copy(t.b).sub(t.a); const k = clamp(a2.copy(G.rig.hands[i].p).sub(t.a).dot(a1) / Math.max(1e-6, a1.lengthSq()), 0, 1); if (a1.multiplyScalar(k).add(t.a).distanceTo(G.rig.hands[i].p) < .15) near = .34; } if (near !== t.glow) { t.glow = near; for (const k in t.skins) t.skins[k].uniforms.glow.value = near; }
      if (t.rest) continue; t.t += dt; const old = t.n; if (t.n < 4 && t.t < 6) {
        t.v.y -= 9.8 * dt; const x = t.p.x + t.v.x * dt, z = t.p.z + t.v.z * dt, f0 = W.floor(t.p.x, t.p.z, t.p.y); if (W.at(x, z, t.p.y) >= 0 && W.at(x, z, t.p.y) < t.p.y + .1) { t.p.x = x; t.p.z = z; } else { t.v.x *= -.3; t.v.z *= -.3; } t.p.y += t.v.y * dt; const f = W.floor(t.p.x, t.p.z, t.p.y) + .035; const l = t.w.length(); if (l > .01) t.r.premultiply(q1.setFromAxisAngle(a1.copy(t.w).divideScalar(l), l * dt));
        if (t.p.y < f && f - f0 < 1) { t.p.y = f; if (!t.n) G.snd.play('drop', t.p, { v: .9, ref: 2 }); t.n++; t.v.y *= -.25; t.v.x *= .5; t.v.z *= .5; t.w.multiplyScalar(.35); t.f = f; }
        if (t.n) { this.flat(t.r, q1); t.r.slerp(q1, Math.min(1, dt * 9 * t.n)); } } else { this.flat(t.r, q1); const k = Math.min(1, dt * 12); t.r.slerp(q1, k); t.p.y += (W.floor(t.p.x, t.p.z, t.p.y) + .035 - t.p.y) * k; if (t.t > 2.4) { t.r.copy(q1); t.rest = true; } }
      this.set(t); W.light(t.p.x, t.p.z, t.amb, t.p.y); if (t.o.swing) t.o.swing(dt, W); } }
  // the way a gun lies: on its side, pointing the way it already did
  flat(r, out) { const up = a1.set(1, 0, 0).applyQuaternion(r).y < 0 ? -1 : 1, f = a2.set(0, 0, 1).applyQuaternion(r); f.y = 0; if (f.lengthSq() < .05) f.set(0, 1, 0).applyQuaternion(r).setY(0); if (f.lengthSq() < 1e-6) f.set(0, 0, 1); f.normalize(); a1.set(0, up, 0); a3.crossVectors(f, a1); return out.setFromRotationMatrix(m1.makeBasis(a1, a3, f)); }

  // ---------- for somebody who comes in late: all the bodies and what lies about ----------
  pack() { const M = this.G.match; return [M.corpses.map(c => [c.id, c.n, c.av.k, c.team, Object.values(c.av.rag).flatMap(q => [r2(q.p.x), r2(q.p.y), r2(q.p.z)]), c.has ? [...c.has].map(([k, t]) => [k, t.code, r2(t.load)]) : []]), this.list.map(t => [t.id, t.code, r2(t.load), r2(t.p.x), r2(t.p.y), r2(t.p.z), r3(t.r.x), r3(t.r.y), r3(t.r.z), r3(t.r.w)])]; }
  unpack([bodies, things]) {
    const G = this.G, M = G.match; for (const [id, n, k, team, P, has] of bodies || []) {
      M.serial = Math.max(M.serial, n | 0); if (this.body(n) || !G.models[k] || !Array.isArray(P)) continue; const av = G.takeBody(k); av.stand(); const p = { head: V(P[0] / 100, P[1] / 100 + .1, P[2] / 100), hq: Q(), yaw: 0, s: 1, vx: 0, vz: 0, floor: (x, z, y) => G.world.floor(x, z, y), L: { p: V(P[0] / 100 + .2, P[1] / 100, P[2] / 100), q: Q(), g: .3 }, R: { p: V(P[0] / 100 - .2, P[1] / 100, P[2] / 100), q: Q(), g: .3 } }; p.head.y = G.world.floor(p.head.x, p.head.z, P[1] / 100 - .5) + 1.66; p.L.p.y = p.R.p.y = p.head.y - .7; av.live(p, .02); const c = M.lay(av, V(), id, n, team); Object.values(av.rag).forEach((q, i) => { q.p.set(P[i * 3] / 100, P[i * 3 + 1] / 100, P[i * 3 + 2] / 100); q.o.copy(q.p); }); av.ragT = 1; c.wet = true; c.has = new Map(); for (const [s, code, load] of has || []) { const t = { code, load: load / 100 }; if (s === HIP || s === BACK) { t.o = remoteItem(G.bin, code, av.skins); t.where = s === HIP ? 'hip' : 'back'; t.o.root.matrixAutoUpdate = false; av.group.add(t.o.root); } c.has.set(s, t); } if (av.radio) av.radio.visible = c.has.has(RADIO); if (av.shin) av.shin(c.has.has(BLADE)); }
    const here = new Set((things || []).map(t => t[0])); for (const t of [...this.list]) if (t.id >> 4 >= 60000 && !here.has(t.id)) this.remove(t.id);                 // guns that lay about from the start, and that somebody has taken since
    for (const [id, code, load, x, y, z, a, b, c, d] of things || []) if (id >> 4 < 60000 && (M.serial = Math.max(M.serial, id >> 4)), !this.find(id)) { const t = this.add(id, code, load / 100, V(x / 100, y / 100, z / 100), Q().set(a / 1000, b / 1000, c / 1000, d / 1000).normalize()); t.n = 4; t.t = 1; if (code[0] === 't') { t.rest = true; G.world.light(t.p.x, t.p.z, t.amb, t.p.y + .1); } } }
}
