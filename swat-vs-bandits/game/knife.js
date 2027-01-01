// THE KNIVES. Everybody has one on the right shin: the SWAT team a black one with a blue band, the bandits a home-made one with a rag round its handle.
//   Reach down to your right shin and grip: it is in your hand. Let go of it down there and it is back in its sheath; let go anywhere else and it comes back by itself.
//   A cut costs health. A quick cut across somebody's hand or lower arm takes the hand off, higher up the arm: what was in it falls, and he can't hold
//   anything with that side until he starts again. The other hand still works.
// Your own game feels where your blade goes; the hub decides whether an arm comes off (Match.sever), and everybody plays the same (Knives.off).
import * as THREE from 'three';
import { material, clamp, lerp, rnd } from './look.js';
import { Item, MAKE, REMOTE } from './items.js';
import { pointSeg } from './avatar.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), ONE = V(1, 1, 1), a1 = V(), a2 = V(), a3 = V(), q1 = Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();

// where the knife hangs, on the resting body: handle up, blade down along the outside of the right shin
export const SHIN = new THREE.Matrix4().set(-.9826, -.186, 0, -.2524, .186, -.9826, 0, .3920, 0, 0, 1, -.054, 0, 0, 0, 1), LEG = 'RightLowerLeg';
const NAME = ['S', 'B'], LEAN = .46;                                                    // how far it points forwards out of your fist
export const BLADE = [V(0, .070, .001), V(0, .222, -.002)], EDGE = [1.15, 2.4, 2.9, 3.6];   // from the handle to the point; how fast it has to go to cut, and to take off a hand, a lower arm, a whole arm (metres a second)
export const WOUND = { head: 78, body: 44, arm: 20, leg: 28 }, STAB = 1.35;
export const HAND = 1, FOREARM = 2, ARM = 3, SHORT = .44;                               // how much of an arm is gone. SHORT: how much of the upper arm stays when the whole arm is off

export class Knife extends Item {
  constructor(bin, team) { super(bin, 'knife'); this.team = team ? 1 : 0; this.put('Knife_' + NAME[this.team]); this.lean = LEAN; this.wet = 0; this.last = null; this.sp = 0; this.hits = new Map(); this.air = 0; this.cool = 0; }
  code() { return 'n' + this.team + (this.wet > .1 ? 1 : 0); }
  update(dt) { this.wet = Math.max(0, this.wet - dt * .012); this.skins.Knife_Kit.uniforms.gore.value = Math.min(.55, this.wet); }
}
REMOTE.n = (o, code, bin, skins, mesh, one) => { one('Knife_' + NAME[+code[1] ? 1 : 0]); o.lean = LEAN; if (skins.Knife_Kit.uniforms.gore) skins.Knife_Kit.uniforms.gore.value = code[2] === '1' ? .5 : 0; };
MAKE.n = (bin, code) => { const k = new Knife(bin, +code[1]); if (code[2] === '1') k.wet = .5; return k; };

// ---------- the sheath on somebody's leg, with or without the knife in it: one drawing ----------
const packs = new Map();
export function sheath(av, bin, team) {
  const geo = full => { const k = team + '/' + full; if (!packs.has(k)) packs.set(k, bin.weldAt([['Sheath_' + NAME[team], m1.identity().clone()], ...(full ? [['Knife_' + NAME[team], SHIN.clone()]] : [])]).geo); return packs.get(k); };
  const m = new THREE.Mesh(geo(true), av.skins.Knife_Kit); m.name = 'Sheath'; av.wear(m, LEG, new THREE.Matrix4()); if (!av.self) av.small = m; av.shin = full => { if (m.full !== full) { m.full = full; m.geometry = geo(full); } }; m.full = true; }
export const atShin = (av, out) => out.setFromMatrixPosition(m1.fromArray(av.B, av.m.id[LEG] * 16).multiply(SHIN));

// ---------- a piece of an arm by itself, cut out of that body's own model. Its cut end is the origin, z runs towards the fingers ----------
const PARTS = [[], ['Hand', 'Fingers', 'Index', 'Thumb'], ['LowerArm', 'Hand', 'Fingers', 'Index', 'Thumb'], ['UpperArm', 'LowerArm', 'Hand', 'Fingers', 'Index', 'Thumb']], AT = ['', 'Hand', 'LowerArm', 'UpperArm'], ROUND = [0, .031, .044, .052], bits = new Map();
export const lost = level => PARTS[Math.min(2, level)];                                // these joints are gone; of the upper arm a short piece always stays
function piece(model, side, level) {
  const key = model.meshes, l = bits.get(key) || {}; bits.set(key, l); const k = side * 4 + level; if (l[k]) return l[k];
  const s = side ? 'Right' : 'Left', on = new Set(PARTS[level].map(n => model.id[s + n])), from = model.rest[model.id[s + AT[level]]], to = model.rest[model.id[s + 'Fingers']], z = V().copy(to).sub(from).normalize(), x = V().crossVectors(Y, z).normalize(), y = V().crossVectors(z, x), R = m1.makeBasis(x, y, z).clone(), inv = R.clone().invert();
  const g = model.meshes.find(m => m.name === 'Body').geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, J = g.attributes.joint, W = g.attributes.weight, I = g.index.array, p = [], n = [], u = [], ix = [], id = new Map(), mine = v => { let w = 0; for (let c = 0; c < 4; c++) if (on.has(J.array[v * 4 + c])) w += W.array[v * 4 + c]; return w; };
  const add = v => { if (id.has(v)) return id.get(v); a1.fromBufferAttribute(P, v).sub(from).applyMatrix4(inv); if (a1.z < 0) a1.z = 0; p.push(a1.x, a1.y, a1.z); a1.fromBufferAttribute(N, v).transformDirection(inv); n.push(a1.x, a1.y, a1.z); u.push(U.getX(v), U.getY(v)); id.set(v, id.size); return id.size - 1; };
  for (let i = 0; i < I.length; i += 3) if (mine(I[i]) + mine(I[i + 1]) + mine(I[i + 2]) > 1.6) ix.push(add(I[i]), add(I[i + 1]), add(I[i + 2]));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix); geo.computeBoundingSphere(); return l[k] = { geo, turn: Q().setFromRotationMatrix(R) }; }

// ---------- what is left of an arm: the joints that are gone shrink to a point (Avatar.bones), and a cap closes it ----------
export function stumps(av) {
  if (!av.cut[0] && !av.cut[1]) { if (av.caps) for (const c of av.caps) c.visible = false; return; }
  if (!av.caps) av.caps = [0, 1].map(() => { const m = av.binMesh('Stump'); m.matrixAutoUpdate = false; m.visible = false; av.group.add(m); return m; });
  av.caps.forEach((c, i) => { const l = av.cut[i]; c.visible = l > 0; if (!l) return; end(av, i, a1, a2); const r = ROUND[l] * av.scale / .04; q1.setFromUnitVectors(Y, a2); c.matrix.compose(a1.addScaledVector(a2, l === HAND ? -.016 : -.004), q1, a3.set(r, r * .8, r)); c.matrixWorldNeedsUpdate = true; }); }
// the end of what is left, and which way it looks
export function end(av, i, p, d) { const l = av.cut[i]; if (l === HAND) { p.copy(av.wrist[i]); d.copy(av.wrist[i]).sub(av.elbow[i]); } else if (l === FOREARM) { p.copy(av.elbow[i]); d.copy(av.elbow[i]).sub(av.shoulder[i]); } else { p.copy(av.shoulder[i]).lerp(av.elbow[i], SHORT); d.copy(av.elbow[i]).sub(av.shoulder[i]); } if (d.lengthSq() < 1e-8) d.set(0, -1, 0); d.normalize(); return p; }

export class Knives {
  constructor(G) { this.G = G; this.bits = []; }
  clear() { for (const b of this.bits.splice(0)) this.free(b); }
  free(b) { b.root.removeFromParent(); b.skin.dispose(); b.cap.material.dispose(); }

  // ---------- your own blade, every frame: where it has been since the last one ----------
  wave(i, it, dt) {
    const G = this.G, P = G.player, h = G.rig.hands[i], M = it.root.matrixWorld, a = a1.copy(BLADE[0]).applyMatrix4(M).clone(), b = a2.copy(BLADE[1]).applyMatrix4(M).clone(), L = it.last; it.last = [a, b]; it.cool -= dt; it.air -= dt; if (!L || !(dt > 0)) return;
    const go = V(P.vx * dt, 0, P.vz * dt), va = V().copy(a).sub(L[0]), vb = V().copy(b).sub(L[1]); if (vb.length() > .7) return; const near = Math.max(va.distanceTo(go), vb.distanceTo(go)), sp = near / dt; it.sp = lerp(it.sp, sp, .5);          // your own walking does not count
    if (it.sp > 3.4 && it.air <= 0) { it.air = .32; G.snd.play('whoosh', null, { v: .32, r: 1.55 }); }
    const n = clamp(Math.ceil(Math.max(va.length(), vb.length()) / .03), 1, 12), l = G.match.time, p = V(); let done = false;
    for (const v of [...P.bodies(), ...G.match.corpses]) {
      if (!v.av || !v.corpse && (v.dead || v.team > 1 || !G.modes.foe(P, v)) || v.av.hips.distanceToSquared(b) > 2.6 || (it.hits.get(v) || -9) > l) continue; let hit = null;
      for (let s = 1; s <= n && !hit; s++) for (const f of [1, .75, .5, .25, 0]) { p.copy(L[0]).lerp(a3.copy(L[1]), f).add(a3.copy(va).lerp(vb, f).multiplyScalar(s / n)); hit = this.feel(v.av, p); if (hit) { hit.f = f; break; } }
      if (!hit) continue; const w = V().copy(va).lerp(vb, hit.f).sub(go).divideScalar(dt), q = w.length(); if (q < EDGE[0]) continue; it.hits.set(v, l + .34); done = true; this.cut(i, it, v, hit, p.clone(), w.divideScalar(q), q, V().copy(b).sub(a).normalize()); }
    // against a wall
    if (!done && it.cool <= 0 && it.sp > 1.4) { const d = a3.copy(b).sub(a).clone(), len = d.length(); d.divideScalar(len); const t = G.world.ray(a, d, len); if (t < len) { it.cool = .3; const e = a.clone().addScaledVector(d, t), f = G.world.tree.normal(V(), d.x, d.y, d.z); G.snd.play('knifeHit', e, { v: clamp(it.sp * .25, .3, 1) }); G.fx.sparks(e, f, d, 2); G.fx.grit(e, f, 2); h.buzz(clamp(it.sp * .2, .3, 1), 40); } } }
  // which part of a body is at this point: hands first
  feel(av, p) {
    for (const s of [0, 1]) if (!av.cut[s]) { a1.copy(av.palm[s]).addScaledVector(a2.set(0, 0, 1).applyQuaternion(av.handQ[s]), .035); if (pointSeg(p, av.wrist[s], a1.clone()) < .052) return { part: 'arm', joint: av.m.id[(s ? 'Right' : 'Left') + 'Hand'], side: s, level: HAND, a: av.wrist[s], b: a1.clone(), r: .045 }; }
    const t = av.touch(p, .014); if (!t) return null; if (t.part === 'arm') { const id = av.m.id; t.side = t.joint === id.RightUpperArm || t.joint === id.RightLowerArm ? 1 : 0; const up = t.joint === id.LeftUpperArm || t.joint === id.RightUpperArm, d = a2.copy(t.b).sub(t.a), k = clamp(a1.copy(p).sub(t.a).dot(d) / Math.max(1e-6, d.lengthSq()), 0, 1); t.level = up ? k > .72 ? FOREARM : ARM : k > .5 ? HAND : FOREARM; } return t; }
  // the blade goes through something
  cut(i, it, v, t, p, d, speed, blade) {
    const G = this.G, P = G.player, h = G.rig.hands[i], stab = Math.abs(d.dot(blade)) > .9, ax = V().copy(t.b).sub(t.a), k = ax.lengthSq() > 1e-6 ? clamp(a1.copy(p).sub(t.a).dot(ax) / ax.lengthSq(), 0, 1) : 0, n = V().copy(p).sub(a1.copy(t.a).addScaledVector(ax, k)); if (n.lengthSq() < 1e-6) n.copy(d).negate(); n.normalize(); const at = a1.copy(t.a).addScaledVector(ax, k).addScaledVector(n, (t.r || .05) * .97).clone(), clean = t.part === 'arm' && !stab && speed > EDGE[t.level];
    it.wet = Math.min(.8, it.wet + (clean ? .5 : .22)); h.buzz(clean ? 1 : .8, clean ? 130 : 70);
    if (v.corpse) { G.fx.wound(v.av, t.joint, at, n); G.fx.blood(at, d, 6, 2.4, .5); G.snd.play('slice', at, { v: .8, ref: 2 }); v.av.shove(at, d, 1.2); if (clean && v.team < 2 && v.av.cut[t.side] < t.level) { this.off(v, t.side, t.level, d); G.match.tell(['a', '#' + v.n, t.side, t.level, d.x * 100 | 0, d.y * 100 | 0, d.z * 100 | 0]); } P.splashed(at, 'knife'); return; }
    G.match.strike(P, v, Math.round(WOUND[t.part] * (stab ? STAB : 1) * clamp(.72 + speed * .11, .8, 1.25)), { t: 0, part: t.part, joint: t.joint }, at, n, d, 'knife'); if (clean) G.match.sever(P, v, t.side, t.level, d); }

  // ---------- an arm or a hand comes off (everybody). v: a person or a body ----------
  off(v, side, level, d) {
    const G = this.G, av = v.av; if (!av || av.cut[side] >= level) return; const m = av.m, s = side ? 'Right' : 'Left', b = piece(m, side, level), j = m.id[s + AT[level]], amb = V().copy(av.amb), skin = material(m.tex, { gore: true }), cap = G.bin.mesh('Stump', { [G.bin.geo('Stump').kit]: G.bin.skins(amb)[G.bin.geo('Stump').kit] });
    // it starts where it was, and flies off the way the blade went
    const root = new THREE.Group(), p = V().copy(level === HAND ? av.wrist[side] : level === FOREARM ? av.elbow[side] : av.shoulder[side]), q = Q().copy(av.Q[j]).multiply(b.turn); skin.uniforms.amb.value = amb; skin.uniforms.gore.value = .12; root.add(new THREE.Mesh(b.geo, skin), cap); const r = ROUND[level] / .04; cap.quaternion.setFromAxisAngle(X, -Math.PI / 2); cap.scale.set(r, r * .8, r); cap.position.z = .004; root.scale.setScalar(av.scale); G.scene.add(root);
    const D = V(d.x, d.y, d.z); if (D.lengthSq() < .01) D.set(rnd(-1, 1), .4, rnd(-1, 1)); D.normalize(); this.bits.push({ root, skin, cap, amb, p, q, v: V(D.x * 1.7 + rnd(-.4, .4), 1.5 + Math.max(0, D.y) * .8, D.z * 1.7 + rnd(-.4, .4)), w: V(rnd(-9, 9), rnd(-6, 6), rnd(-9, 9)), n: 0, t: 0, half: [.10, .20, .34][level - 1] }); if (this.bits.length > 10) this.free(this.bits.shift());
    if (v.cut) v.cut[side] = level; av.cut[side] = level; const e = end(av, side, V(), a2); G.snd.play('limb', e, { v: 1.3, ref: 3 }); G.fx.blood(e, D, 26, 4.2, .45, 1.2); G.fx.blood(e, a2.clone(), 16, 3, .4); G.fx.behind(e, D, 3.6, 5); av.spurt = [av.spurt ? av.spurt[0] : 0, av.spurt ? av.spurt[1] : 0]; av.spurt[side] = 9; if (v !== G.player && !v.corpse) { G.snd.play('hurt', av.headJ, { v: 1.2, ref: 3, r: rnd(.9, 1.1) }); av.flinch(D, 'body', 1.6); } }

  // ---------- every frame ----------
  update(dt, avatars) {
    const G = this.G, W = G.world; for (const av of avatars) if (av.spurt) for (const i of [0, 1]) { let t = av.spurt[i]; if (!(t > 0) || !av.cut[i]) continue; const was = t; t = av.spurt[i] = t - dt; const e = end(av, i, V(), a2), d = a2.clone(); if (t > 5.8) { if (Math.floor(t * 5.5) !== Math.floor(was * 5.5)) G.fx.blood(e, d, 5, 1.2 + 2.2 * Math.abs(Math.sin(t * 8)), .22); } else if (Math.floor(t * 2.6) !== Math.floor(was * 2.6)) G.fx.blood(e, a3.set(d.x * .3, -.5, d.z * .3), 1, .7, .3, .8); }
    for (let k = this.bits.length - 1; k >= 0; k--) {
      const b = this.bits[k]; b.t += dt; if (b.t > 60) { this.bits.splice(k, 1); this.free(b); continue; } if (b.rest) continue;
      b.v.y -= 9.8 * dt; const x = b.p.x + b.v.x * dt, z = b.p.z + b.v.z * dt, y = b.p.y; if (W.at(x, z, y) >= 0 && W.at(x, z, y) < y + .15) { b.p.x = x; b.p.z = z; } else { b.v.x *= -.3; b.v.z *= -.3; } b.p.y += b.v.y * dt; const l = b.w.length(); if (l > .05) b.q.premultiply(q1.setFromAxisAngle(a1.copy(b.w).divideScalar(l), l * dt)); const f = W.floor(b.p.x, b.p.z, y) + .036;
      if (b.p.y < f) { b.p.y = f; if (!b.n) { G.snd.play('limbDrop', b.p, { v: .9, ref: 2 }); G.fx.pool(V(b.p.x, f - .03, b.p.z)); } b.n++; b.v.y *= -.22; b.v.x *= .55; b.v.z *= .55; b.w.multiplyScalar(.4); }
      if (b.n) { a1.set(0, 0, 1).applyQuaternion(b.q); a1.y = 0; if (a1.lengthSq() < 1e-4) a1.set(0, 0, 1); a1.normalize(); a2.set(1, 0, 0).applyQuaternion(b.q).y > 0 ? a2.set(0, 1, 0) : a2.set(0, -1, 0); a3.crossVectors(a1, a2); b.q.slerp(q1.setFromRotationMatrix(m2.makeBasis(a2, a3, a1)), Math.min(1, dt * 7 * b.n)); if (b.n > 4 || b.t > 4) b.rest = b.t > 3; } else if (Math.random() < dt * 24) G.fx.blood(b.p, a1.set(0, -1, 0), 1, .6, .5, .8);
      b.root.position.copy(b.p); b.root.quaternion.copy(b.q); W.light(b.p.x, b.p.z, b.amb, b.p.y); } }
}
