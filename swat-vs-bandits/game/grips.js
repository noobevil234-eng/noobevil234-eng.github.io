// Taking hold of people, alive or dead: pull them out of the way, push them, hide behind them, tie their hands.
// What somebody holds on to travels with their pose, in the place of the thing in that hand: '@id' is somebody alive, '#number:spot' is a body.
// So everybody sees the same, also those who come in late. A computer player who is held is moved by the hub; a real player who is held is moved by his own game.
import * as THREE from 'three';
import { clamp, lerp, rnd } from './look.js';
import { Item, REMOTE } from './items.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), m1 = new THREE.Matrix4(), ONE = V(1, 1, 1), DOWN = V(0, -1, 0);
export const STRAIN = 9, LOOSE = [2.6, 4.4], TIED = [24, 32];                            // seconds you can hold up a body; seconds until an enemy tears himself loose; seconds until tied hands come free by themselves
const turnBy = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
export const yawOf = b => b.rig ? b.yaw : b.pose.yaw;

export class Grips {
  constructor(G) { this.G = G; this.on = new Map(); }
  // once per frame: who has got hold of whom?
  update() {
    const G = this.G, M = G.match, P = G.player, on = this.on; on.clear(); const alive = (by, i, id, p) => { const v = M.body(id); if (v && !v.dead && v.av && !on.has(id)) on.set(id, { by, i, p }); };
    if (P.playing && !P.dead) P.st.forEach((h, i) => { if (h.role && h.role.t === 'hold') alive(P, i, h.role.id, G.rig.hands[i].p); });
    for (const a of G.actors.values()) { const have = a.pulls || (a.pulls = [null, null]); for (const i of [0, 1]) { const c = a.dead ? '' : a.codes[i] || ''; if (c[0] === '@') alive(a, i, c.slice(1), a.av.palm[i]); let g = have[i]; if (g && (g.code !== c || g.c.gone)) { if (!g.c.gone) g.av.letGo(g); have[i] = g = null; } if (c[0] === '#') { if (!g) { const [n, spot] = c.slice(1).split(':'), b = G.loot.body(+n), q = b && b.av.rag && b.av.rag[spot]; if (q) { g = have[i] = { code: c, c: b, av: b.av, q, at: V().copy(a.av.palm[i]), off: V() }; b.av.pull.push(g); b.av.calm = 0; } } if (g) g.at.copy(a.av.palm[i]); } } }
    for (const b of G.bodies()) { const g = on.get(b.id); b.heldBy = g ? g.by : null; } }
  // the enemy's own man this one is hiding behind, if any
  cover(b) { for (const [id, g] of this.on) if (g.by === b) { const v = this.G.match.body(id); if (v && this.G.modes.foe(v, b)) return v; } return null; }
  drop(a) { for (const g of a.pulls || []) if (g && !g.c.gone) g.av.letGo(g); a.pulls = null; }
}

// How somebody hangs on a hand: worked out once when he is taken hold of. Then `at` says where he has to stand, and which way he looks
export class Hang {
  constructor(g, x, z, yaw) { this.by = g.by.id; this.i = g.i; const dx = g.p.x - x, dz = g.p.z - z, s = Math.sin(yaw), c = Math.cos(yaw); this.x = dx * c - dz * s; this.z = dx * s + dz * c; this.turn = turnBy(yawOf(g.by), yaw); this.t = rnd(...LOOSE); this.shake = 0; }
  same(g) { return this.by === g.by.id && this.i === g.i; }
  at(g, out) { const y = out.yaw = yawOf(g.by) + this.turn, s = Math.sin(y), c = Math.cos(y); out.x = g.p.x - (this.x * c + this.z * s); out.z = g.p.z - (-this.x * s + this.z * c); return out; }
}

// ---------- tied hands: a ring round each forearm and a piece in between ----------
// where on this sleeve the ring sits (its narrowest place near the wrist) and how wide it has to be there
const sizes = new Map();
function size(model, i) {
  const l = sizes.get(model) || [null, null]; sizes.set(model, l); if (l[i]) return l[i]; const s = i ? 'Right' : 'Left', h = model.rest[model.id[s + 'Hand']], y = V().copy(model.rest[model.id[s + 'LowerArm']]).sub(h), L = y.length(); y.divideScalar(L); const x = V(0, 0, 1).addScaledVector(y, -y.z).normalize(), z = V().crossVectors(x, y), geo = model.meshes.find(m => m.name === 'Body').geo, P = geo.attributes.position, I = geo.index.array, tri = []; for (let k = 0; k < I.length; k += 3) { const t = [0, 1, 2].map(q => V().fromBufferAttribute(P, I[k + q])); if (t.some(p => p.distanceTo(h) < .16)) tri.push(t); }
  const ray = new THREE.Ray(), hit = V(); let best = null; for (let t = -.02; t < .075; t += .008) { let r = 0; for (let a = 0; a < 12; a++) { ray.origin.copy(h).addScaledVector(y, t); ray.direction.set(0, 0, 0).addScaledVector(x, Math.cos(a / 6 * Math.PI)).addScaledVector(z, Math.sin(a / 6 * Math.PI)); let b = 0; for (const q of tri) if (ray.intersectTriangle(q[0], q[1], q[2], false, hit)) { const d = hit.distanceTo(ray.origin); if (d < .10) b = Math.max(b, d); } r = Math.max(r, b); } if (!best || r < best.r - .0015) best = { r, t }; }
  return l[i] = { t: best.t / L, k: clamp((best.r + .002) / .0435, .85, 1.7) }; }
export function shackle(av, kind) {
  let s = av.irons; if (!kind) { if (s) for (const m of s.l) m.visible = false; return; } if (!s || s.kind !== kind) { if (s) for (const m of s.l) m.removeFromParent(); const [r, c] = kind === 'c0' ? ['Cuff_Ring', 'Cuff_Chain'] : ['Tie_Loop', 'Tie_Block']; s = av.irons = { kind, l: [r, r, c].map(n => { const m = av.binMesh(n); m.matrixAutoUpdate = false; av.group.add(m); return m; }) }; }
  const [A, B, C] = s.l, Z0 = size(av.m, 0), Z1 = size(av.m, 1), L = a1.copy(av.wrist[0]).lerp(av.elbow[0], Z0.t).clone(), R = a1.copy(av.wrist[1]).lerp(av.elbow[1], Z1.t).clone(), X = a1.copy(L).sub(R), d = Math.max(.02, X.length()); X.divideScalar(d); const put = (m, p, side, arm, k) => { a2.copy(arm).normalize(); a3.copy(X).multiplyScalar(side).addScaledVector(a2, -a2.dot(X) * side); if (a3.lengthSq() < 1e-4) a3.set(a2.y, a2.z, a2.x); a3.normalize(); a4.crossVectors(a3, a2); m.matrix.makeBasis(a3.multiplyScalar(k), a2.multiplyScalar(k), a4.multiplyScalar(k)).setPosition(p); m.matrixWorldNeedsUpdate = true; m.visible = true; };
  put(A, L, 1, V().copy(av.elbow[0]).sub(av.wrist[0]), Z0.k); put(B, R, -1, V().copy(av.elbow[1]).sub(av.wrist[1]), Z1.k); a2.copy(av.elbow[0]).sub(av.wrist[0]).add(av.elbow[1]).sub(av.wrist[1]); a2.addScaledVector(X, -a2.dot(X)).normalize(); a4.crossVectors(X, a2); const gap = clamp((d - .087 * (Z0.k + Z1.k)) / .042, .30, 6); C.matrix.makeBasis(a3.copy(X), a2, a4).scale(a1.set(gap, 1, 1)).setPosition(V().copy(L).add(R).multiplyScalar(.5)); C.matrixWorldNeedsUpdate = true; C.visible = true; }

// ---------- the pair in your hand: one ring in the fist, the other one dangling from the chain ----------
// p: where the chain hangs, in the world; the lower part swings about it
function dangle(o, dt, M, stiff) {
  const p = a1.copy(o.pivot).applyMatrix4(M), q = o.dq.setFromRotationMatrix(M), way = o.way || (o.way = V().copy(DOWN)), v = o.sway || (o.sway = V()); if (!o.last) o.last = p.clone(); const h = clamp(dt, .001, .03); a2.copy(p).sub(o.last).divideScalar(h); o.last.copy(p); a3.copy(a2).sub(o.lastV || a2); o.lastV = (o.lastV || V()).copy(a2); a4.copy(DOWN); if (stiff) a4.applyQuaternion(q);
  v.addScaledVector(a4.sub(way), (stiff ? 420 : 95) * h).addScaledVector(a3, -.55).multiplyScalar(Math.max(0, 1 - (stiff ? 15 : 5) * h)); if (v.length() > 14) v.setLength(14); way.addScaledVector(v, h).normalize();
  // into the hand's own frame: the lower part points along `way`, and keeps its flat side the way the upper one has it
  a2.copy(way).applyQuaternion(q.invert()); a3.set(0, 0, 1).addScaledVector(a2, -a2.z); if (a3.lengthSq() < .01) a3.set(1, 0, 0).addScaledVector(a2, -a2.x); a3.normalize(); a4.crossVectors(a2, a3); o.low.matrix.makeBasis(a2, a4.negate(), a3).setPosition(o.pivot); o.low.matrixWorldNeedsUpdate = true; }
// ring in the hand, chain and second ring below it
function pair(o, kind, add) { const cuffs = kind === 'c0', r = cuffs ? 'Cuff_Ring' : 'Tie_Loop', top = add(r, o.root), low = o.low = new THREE.Group(); top.matrixAutoUpdate = false; top.matrix.makeBasis(V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1)); low.matrixAutoUpdate = false; o.root.add(low); const c = add(cuffs ? 'Cuff_Chain' : 'Tie_Block', low), b = add(r, low); for (const m of [c, b]) m.matrixAutoUpdate = false; c.matrix.makeTranslation(cuffs ? .022 : .016, 0, 0); b.matrix.makeTranslation(cuffs ? .132 : .091, 0, 0); o.dq = Q(); o.pivot = V(0, cuffs ? -.088 : -.060, 0); low.matrix.makeBasis(V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)).setPosition(o.pivot); }
export class Cuffs extends Item {
  constructor(bin, team) { super(bin, 'cuffs'); this.side = team ? 1 : 0; pair(this, 'c' + this.side, (n, p) => this.put(n, null, p)); this.p.set(0, .040, 0); this.k = 0; }
  swing(dt) { dangle(this, dt, this.root.matrixWorld, this.side); }
  code() { return 'c' + this.side; }
}
REMOTE.c = (o, code, bin, skins, mesh, one) => { pair(o, code, (n, p) => one(n, null, p)); o.p.set(0, .040, 0); o.swing = dt => dangle(o, dt, o.root.matrix, code === 'c1'); };
