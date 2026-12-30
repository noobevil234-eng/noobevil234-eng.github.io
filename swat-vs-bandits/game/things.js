// THINGS THAT LIE ABOUT (Run Hide Fight): mugs, bricks, chairs. Whoever has no gun picks one up, throws it or hits with it, or piles it up in front of a door.
//
// Every thing has a number of its own for a whole round, so they are ordinary loot (loot.js) as long as they lie somewhere. When somebody throws one it flies
// here, in everybody's game; the thrower's game decides what it hits and where it comes to rest, and tells the others.
// The last one is the killer's: a paper with a heart on it. He has as many as he likes in the strap on his left shoulder; it floats down and hurts nobody.
import * as THREE from 'three';
import { clamp, rnd, mulberry } from './look.js';
import { Item, MAKE, REMOTE } from './items.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), a1 = V(), a2 = V(), a3 = V(), q1 = Q(), q2 = Q(), FLAT = Q().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), r2 = v => Math.round(v * 100), r3 = v => Math.round(v * 1000);

// n: which model. hurt: what a full throw costs, daze: how long it throws somebody off (seconds), snd: how it sounds, frail: it breaks. top, floor: how often it lies on a table and on the ground
export const THINGS = [
  { n: 'Mug', hurt: 13, daze: .5, snd: 'cupHit', frail: 3.4, top: 5 },
  { n: 'Bottle', hurt: 18, daze: .6, snd: 'glass', frail: 3.4, top: 3, floor: 2 },
  { n: 'Brick', hurt: 27, daze: .9, snd: 'brickHit', floor: 5 },
  { n: 'Binder', hurt: 9, daze: .4, snd: 'plasHit', top: 3 },
  { n: 'Keyboard', hurt: 12, daze: .5, snd: 'plasHit', top: 3 },
  { n: 'Phone', hurt: 14, daze: .6, snd: 'plasHit', top: 3 },
  { n: 'Monitor', hurt: 25, daze: 1.0, snd: 'plasHit', top: 2 },
  { n: 'Extinguisher', hurt: 31, daze: 1.2, snd: 'ironHit', floor: 3 },
  { n: 'Chair', hurt: 27, daze: 1.1, snd: 'woodHit', floor: 5 },
  { n: 'Bin', hurt: 14, daze: .7, snd: 'ironHit', floor: 3 },
  { n: 'Note', hurt: 0, daze: 0, snd: 'paperDrop', light: true }
];
export const NOTE = 10, LETTERS = 14;                                                     // so many of his papers lie about at most
export const FIRST = 61000, PAPERS = 62000;                                                              // their numbers start here (TTT's guns have 60000 and more)
const STEP = 1 / 120, CALM = 1.1;
const part = k => 'Thing_' + THINGS[k].n, kind = code => { const k = parseInt(code[1], 36); return THINGS[k] ? k : 0; };

export class Thing extends Item {
  constructor(bin, k) { super(bin, 'thing'); this.k = k; this.put(part(k)); this.last = null; this.cool = 0; }
  code() { return 't' + this.k.toString(36); }
}
REMOTE.t = (o, code, bin, skins, mesh, one) => { const k = kind(code); one(part(k)); o.far = shape(bin, k).c.clone().multiplyScalar(1.7); };
MAKE.t = (bin, code) => new Thing(bin, kind(code));

// how big it is: the box round it, its middle, and how it can come to rest
const shapes = new Map();
export function shape(bin, k) {
  if (shapes.has(k)) return shapes.get(k); const g = bin.geo(part(k)).geo; g.computeBoundingBox(); const { min, max } = g.boundingBox, s = V().subVectors(max, min), c = V().addVectors(min, max).multiplyScalar(.5), l = s.toArray(), sides = [];
  for (let a = 0; a < 3; a++) if (l[a] <= 1.6 * Math.min(l[(a + 1) % 3], l[(a + 2) % 3]) || a === 1 && k === 6) for (const d of [1, -1]) { if (k === 6 && a === 1 && d < 0) continue; sides.push([a, d, d > 0 ? -min.getComponent(a) : max.getComponent(a)]); }          // a side it does not topple over from
  const o = { min, max, s, c, r: clamp(Math.min(...l) / 2, .03, .11), long: Math.max(...l) / 2, sides, up: [1, 1, -min.y] }; shapes.set(k, o); return o; }

export class Things {
  constructor(G) { this.G = G; this.air = []; this.look = 0; this.serial = 0; }
  // something to throw or to pile up; the killer's papers are not
  mine(t) { return t.id >> 4 >= FIRST && t.code[0] === 't' && t.code[1] !== 'a'; }
  // a fresh paper, straight from his shoulder
  paper() { return (PAPERS + this.serial++) * 16 + 1; }
  letter() { const t = new Thing(this.G.bin, NOTE); t.from = this.paper(); this.G.snd.play('paper', null, { v: .8 }); return t; }
  clear() { for (const f of this.air.splice(0)) this.free(f); this.serial = 0; }
  free(f) { f.root.removeFromParent(); for (const k in f.skins) f.skins[k].dispose(); }

  // ---------- before a round: everybody throws the same dice, so everybody finds the same things. tops: places on tables, floor: places on the ground ----------
  // rooms: tests for places that are sure to get some
  scatter(seed, { tops = [], floor = [], rooms = [] }, n = 46) {
    const G = this.G, R = mulberry(seed * 31 + 7), pool = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, draw = w => { const all = THINGS.reduce((s, t) => s + (t[w] || 0), 0); let x = R() * all; for (let k = 0; k < THINGS.length; k++) if ((x -= THINGS[k][w] || 0) < 0) return k; return 0; };
    const A = pool(tops), B = pool(floor), first = []; for (const r of rooms) { let k = 0; for (const [L, w, m] of [[A, 'top', 2], [B, 'floor', 3]]) for (let i = 0; i < L.length && k < m; i++) if (r(L[i])) { first.push([L.splice(i--, 1)[0], w]); k++; } }
    const more = Math.max(0, n - first.length), up = Math.min(A.length, Math.round(more * (B.length ? .5 : 1))), l = [...first, ...A.slice(0, up).map(p => [p, 'top']), ...B.slice(0, more - up).map(p => [p, 'floor'])];
    this.clear(); l.forEach(([p, w], i) => { const k = draw(w), S = shape(G.bin, k), yaw = (p[3] ?? R() * 6.283) + (R() - .5) * .9, q = Q().setFromAxisAngle(a1.set(0, 1, 0), yaw); if (k === 1 && w === 'floor') { q.multiply(q1.setFromAxisAngle(a1.set(1, 0, 0), Math.PI / 2)); this.settle(k, q, false); } const at = this.stand(k, q, p[0], p[1], p[2]); this.lay((FIRST + i) * 16 + 1, k, at, q); }); }
  // which side of it is up, turned so that it lies flat. Upright only if it is asked for, or if it stands well by itself
  side(k, q, upright) { const S = shape(this.G.bin, k); if (THINGS[k].light) return S.sides.find(s => s[0] === 2 && s[1] < 0) || S.up; const l = upright ? [S.up, ...S.sides] : S.sides; let best = null, bd = -2; for (const s of l) { const y = a1.set(0, 0, 0).setComponent(s[0], s[1]).applyQuaternion(q).y; if (y > bd) { bd = y; best = s; } } return best || S.up; }
  settle(k, q, upright) { const s = this.side(k, q, upright); a1.set(0, 0, 0).setComponent(s[0], s[1]).applyQuaternion(q); q.premultiply(q1.setFromUnitVectors(a1, a2.set(0, 1, 0))); return s; }
  // where its origin is when it lies on something at height y, with its middle over x, z
  stand(k, q, x, y, z) { const S = shape(this.G.bin, k); let s = S.up, bd = -2; for (const o of [S.up, ...S.sides]) { const h = a1.set(0, 0, 0).setComponent(o[0], o[1]).applyQuaternion(q).y; if (h > bd + .01) { bd = h; s = o; } } a2.copy(S.c).applyQuaternion(q); return V(x - a2.x, y + s[2] + .002, z - a2.z); }
  // it lies here now
  lay(id, k, p, q) {
    const G = this.G, L = G.loot; let t = L.find(id); if (t) { t.p.copy(p); t.r.copy(q); } else t = L.add(id, 't' + k.toString(36), 1, p.clone(), q.clone()); t.n = 4; t.t = 9; t.rest = true; L.set(t); G.world.light(p.x, p.z, t.amb, p.y + .1); if (G.match.hub) L.taken.delete(id); if (k === NOTE) { const l = L.list.filter(o => o.id >> 4 >= PAPERS && o.code === t.code).sort((a, b) => a.id - b.id); while (l.length > LETTERS) L.remove(l.shift().id); } return t; }
  // does it stand on the ground (and not on a table), y being the height of the ground?
  low(t, y) { const S = shape(this.G.bin, kind(t.code)); let b = 9; for (const x of [S.min.x, S.max.x]) for (const h of [S.min.y, S.max.y]) for (const z of [S.min.z, S.max.z]) b = Math.min(b, a1.set(x, h, z).applyQuaternion(t.r).y); return t.p.y + b < y + .25; }
  // how many of them lie close to this spot
  near(x, z, y, r) { let n = 0; for (const t of this.G.loot.list) if (this.mine(t) && Math.abs(t.p.y - y) < 1.2 && Math.hypot(t.p.x - x, t.p.z - z) < r) n++; return n; }

  // ---------- throwing ----------
  // s: who. real: this is the game that decides what happens to it
  toss(s, id, k, p, q, v, real) {
    const G = this.G, S = shape(G.bin, k), amb = V(.5, .5, .5), skins = G.bin.skins(amb), root = new THREE.Group(); root.add(G.bin.mesh(part(k), skins)); root.matrixAutoUpdate = false; G.scene.add(root); G.loot.remove(id); if (G.match.hub) G.loot.taken.delete(id);
    const l = v.length(), w = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(clamp(l * 1.3, .5, 9)), f = { s, id, k, S, root, skins, amb, q: q.clone(), c: S.c.clone().applyQuaternion(q).add(p), v: v.clone(), w, t: 0, left: 0, hits: 0, real, struck: false }; this.place(f); this.air.push(f);
    if (real && G.match.net) G.match.tell(['g', 'toss', s.id, id, k, r2(p.x), r2(p.y), r2(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w), r2(v.x), r2(v.y), r2(v.z)]); if (THINGS[k].light) { f.v.clampLength(0, 3.2); f.q0 = q.clone(); f.dir = a1.set(1, 0, 0).applyQuaternion(q).setY(0).normalize().clone(); if (f.dir.lengthSq() < .5) f.dir.set(1, 0, 0); } else if (l > 2.5) G.snd.play('whoosh', s === G.player ? null : p, { v: .5, r: .8 }); return f; }
  // out of your own hand, thrown or just let go of
  hurl(it, v) { const M = it.root.matrixWorld; it.root.updateMatrixWorld(true); this.toss(this.G.player, it.from, it.k, V().setFromMatrixPosition(M), it.root.quaternion, v, true); it.dispose(); }
  place(f) { a1.copy(f.S.c).applyQuaternion(f.q); f.root.matrix.compose(a2.copy(f.c).sub(a1), f.q, a3.set(1, 1, 1)); f.root.matrixWorldNeedsUpdate = true; this.G.world.light(f.c.x, f.c.z, f.amb, f.c.y); }
  noise(f, sp, p) { this.G.snd.play(THINGS[f.k].snd, p, { v: clamp(sp / 7, .15, 1.1), ref: 2.4, r: rnd(.9, 1.1) }); this.G.modes.own && this.G.modes.own.racket && this.G.modes.own.racket(p, sp); }
  // it is over: broken, or lying somewhere
  gone(f) { this.free(f); const i = this.air.indexOf(f); if (i >= 0) this.air.splice(i, 1); }
  smash(f, n) { const G = this.G; if (f.k === 1) G.fx.glass(f.c); else G.fx.grit(f.c, n, 9); G.snd.play(THINGS[f.k].snd, f.c, { v: 1, ref: 3 }); if (f.real) G.match.tell(['g', 'bust', f.id]); this.gone(f); }
  rest(f) { if (THINGS[f.k].light) { this.land(f, f.c.y - Math.min(2.5, this.G.world.ray(a2.copy(f.c), a3.set(0, -1, 0), 2.5))); return; } const W = this.G.world, sp = f.v.length(), up = a1.set(0, 1, 0).applyQuaternion(f.q).y > .86 && f.hits < 3; this.settle(f.k, f.q, up); const t = W.ray(a2.copy(f.c), a3.set(0, -1, 0), 2.5), y = t < 2.5 ? f.c.y - t : W.floor(f.c.x, f.c.z, f.c.y), p = this.stand(f.k, f.q, f.c.x, y, f.c.z); this.gone(f); this.lay(f.id, f.k, p, f.q); if (f.real) this.G.match.tell(['g', 'lie', f.id, f.k, r2(p.x), r3(p.y), r2(p.z), r3(f.q.x), r3(f.q.y), r3(f.q.z), r3(f.q.w)]); }

  // a sheet of paper: the air holds it, and it swings from side to side on its way down
  float(f) {
    const W = this.G.world; f.sway = (f.sway || 0) + STEP * 4.6; f.v.multiplyScalar(1 - 3.4 * STEP); f.v.y -= 3.1 * STEP; const s = Math.cos(f.sway) * .62 * Math.min(1, f.sway / 2), m = a1.copy(f.v).addScaledVector(f.dir, s), h = Math.hypot(m.x, m.z);
    if (h > .02 && W.ray(f.c, a2.set(m.x / h, 0, m.z / h), h * STEP + .05) < h * STEP + .05) { f.v.x = f.v.z = 0; f.dir.negate(); } else { f.c.x += m.x * STEP; f.c.z += m.z * STEP; }
    if (m.y < 0) { const t = W.ray(f.c, a2.set(0, -1, 0), .03 - m.y * STEP); if (t < .03 - m.y * STEP) { this.land(f, f.c.y - t); return false; } } f.c.y += m.y * STEP;
    // it lies down in the air, with the heart up, and tips the way it swings
    q1.setFromAxisAngle(a2.set(0, 1, 0), Math.atan2(-f.dir.z, f.dir.x)); f.q.copy(q1).multiply(q2.setFromAxisAngle(a2.set(0, 0, 1), -Math.sin(f.sway) * .55)).multiply(FLAT); if (f.t < .55) f.q.slerp(f.q0, 1 - f.t / .55); return true; }
  land(f, y) { q1.setFromAxisAngle(a2.set(0, 1, 0), Math.atan2(-f.dir.z, f.dir.x)); f.q.copy(q1).multiply(FLAT); const p = this.stand(f.k, f.q, f.c.x, y, f.c.z); this.G.snd.play('paperDrop', p, { v: .8, ref: 1.6 }); this.gone(f); this.lay(f.id, f.k, p, f.q); if (f.real) this.G.match.tell(['g', 'lie', f.id, f.k, r2(p.x), r3(p.y), r2(p.z), r3(f.q.x), r3(f.q.y), r3(f.q.z), r3(f.q.w)]); }
  fly(f) {
    if (THINGS[f.k].light) return this.float(f);
    const G = this.G, W = G.world, K = THINGS[f.k]; f.v.y -= 9.8 * STEP; const l = f.v.length(), d = a1.copy(f.v).divideScalar(l || 1).clone(), reach = l * STEP + f.S.r; let t = W.ray(f.c, d, reach);
    // somebody in the way: the thrower's own game decides, everybody else waits for the news
    if (f.real && !f.struck && l > 1.6) for (const b of G.bodies()) { if (b === f.s || b.dead || !b.av || b.safe > 0 || b.av.hips.distanceToSquared(f.c) > 5) continue; const h = b.av.hit(f.c, d, reach + f.S.r * .8); if (!h || h.t > t) continue; f.struck = true; this.blow(f.s, b, f.k, h, f.c.clone().addScaledVector(d, h.t), d, l); f.v.multiplyScalar(-.22); f.v.y += .6; f.w.multiplyScalar(.7); if (K.frail && l > K.frail) { this.smash(f, d.clone().negate()); return false; } return true; }
    if (t >= reach) { f.c.addScaledVector(d, l * STEP); const w = f.w.length(); if (w > .01) f.q.premultiply(q1.setFromAxisAngle(a2.copy(f.w).divideScalar(w), w * STEP)); return true; }
    const n = W.tree.normal(V(), d.x, d.y, d.z), into = -f.v.dot(n); f.hits++; if (into > .9) { this.noise(f, into, f.c); if (into > 3) G.fx.grit(f.c.clone().addScaledVector(d, Math.max(0, t - .01)), n, 3); } if (K.frail && into > K.frail) { this.smash(f, n); return false; }
    f.c.addScaledVector(d, Math.max(0, t - f.S.r)); f.v.addScaledVector(n, into * 1.32).multiplyScalar(.70); f.w.multiplyScalar(.55); if (n.y > .7 && f.v.length() < CALM || f.hits > 14) { this.rest(f); return false; } return true; }
  // it has hit somebody, thrown or swung. sp: how fast
  blow(s, v, k, h, p, d, sp) {
    const G = this.G, K = THINGS[k]; if (!G.modes.foe(s, v)) { G.snd.play('blow', p, { v: .4 }); return false; } const f = clamp((sp - 1.4) / 7, .12, 1.25), dmg = Math.round(K.hurt * f * (h.part === 'head' ? 1.5 : h.part === 'body' ? 1 : .7)); G.match.strike(s, v, dmg, h, p, d.clone().negate(), d.clone(), 'thing'); return true; }

  // ---------- in your hand: whoever swings it hits with it ----------
  wave(i, it, dt) {
    if (THINGS[it.k].light) return; const G = this.G, P = G.player, h = G.rig.hands[i], S = shape(G.bin, it.k), c = S.c.clone().multiplyScalar(1.35).applyMatrix4(it.root.matrixWorld), o = it.last; it.last = c; it.cool -= dt; if (!o || !(dt > 0) || it.cool > 0) return; const v = V().subVectors(c, o).divideScalar(dt).sub(a3.set(P.vx, 0, P.vz)), sp = v.length(); if (sp < 2.1) return; const d = v.divideScalar(sp);
    for (const b of P.bodies()) { if (b.dead || !b.av || b.safe > 0 || b.av.hips.distanceToSquared(c) > 2.6) continue; const t = b.av.touch(c, S.r + .05) || b.av.touch(a2.copy(c).lerp(o, .5), S.r + .05); if (!t) continue; it.cool = .55; h.buzz(1, 90); const hit = this.blow(P, b, it.k, t, c.clone(), d, sp * 1.15), K = THINGS[it.k]; if (hit && K.frail && sp > K.frail) { const id = it.from, k = it.k; P.st[i].item = null; it.dispose(); if (k === 1) G.fx.glass(c); else G.fx.grit(c, d.clone().negate(), 9); G.snd.play(K.snd, c, { v: 1, ref: 3 }); G.match.tell(['g', 'bust', id, r2(c.x), r2(c.y), r2(c.z), k]); } return; } }

  // ---------- news ----------
  event(e, from) {
    const G = this.G, M = G.match, L = G.loot, [, what, ...a] = e; if (what === 'toss') {
      const [sid, id, k, x, y, z, qx, qy, qz, qw, vx, vy, vz] = a, s = M.body(sid); if (!s || !THINGS[k] || !(id >> 4 >= FIRST)) return; if (M.hub) { if (sid !== from || L.taken.get(id) !== from && !(k === NOTE && id >> 4 >= PAPERS && !L.taken.has(id) && !L.find(id))) return; M.net.cast(e, from); } this.stop(id); this.toss(s, id, k, V(x / 100, y / 100, z / 100), Q().set(qx / 1000, qy / 1000, qz / 1000, qw / 1000).normalize(), V(vx / 100, vy / 100, vz / 100).clampLength(0, 18), false); }
    else if (what === 'lie') { const [id, k, x, y, z, qx, qy, qz, qw] = a; if (!THINGS[k] || !(id >> 4 >= FIRST)) return; if (M.hub) { if (L.taken.has(id)) return; M.net.cast(e, from); } if (G.player.st.some(h => h.item && h.item.from === id)) return; this.stop(id); this.lay(id, k, V(x / 100, y / 1000, z / 100), Q().set(qx / 1000, qy / 1000, qz / 1000, qw / 1000).normalize()); }
    else if (what === 'bust') { const [id, x, y, z, k] = a; if (M.hub) { M.net.cast(e, from); L.taken.delete(id); } const f = this.air.find(q => q.id === id); if (f) this.smash(f, a1.set(0, 1, 0)); else if (THINGS[k]) { const p = V(x / 100, y / 100, z / 100); if (k === 1) G.fx.glass(p); else G.fx.grit(p, V(0, 1, 0), 9); G.snd.play(THINGS[k].snd, p, { v: 1, ref: 3 }); } L.remove(id); } }
  stop(id) { const f = this.air.find(q => q.id === id); if (f) this.gone(f); }

  // ---------- every frame ----------
  update(dt) {
    for (let i = this.air.length - 1; i >= 0; i--) { const f = this.air[i]; f.t += dt; f.left += dt; let on = true; while (on && f.left > STEP) { f.left -= STEP; on = this.fly(f); } if (!on) continue; if (f.t > 9) { this.rest(f); continue; } this.place(f); }
    // far away nobody sees them, and there are many
    if ((this.look -= dt) > 0) return; this.look = .3; const e = this.G.fx.eye; if (!e) return; for (const t of this.G.loot.list) if (this.mine(t)) t.o.root.visible = Math.abs(t.p.y - e.y) < 5 && Math.hypot(t.p.x - e.x, t.p.z - e.z) < 24; }
}
