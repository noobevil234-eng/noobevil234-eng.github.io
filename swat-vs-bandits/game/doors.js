// The doors inside a building. Where they hang stands in the map's level file: doors: [{ at: [x, y, z] of the hinge, shut, open: which way the leaf points then
// (an angle, 0 is +z), w, h: how big it is, kind: which part of the model it is }]. They stand open, stop bullets, and nobody can see through them.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), a1 = V(), a2 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), THICK = .032;

export class Door {
  constructor(d, i) { this.i = i; [this.x, this.y, this.z] = d.at; this.shut = d.shut; this.rest = d.open; this.w = d.w; this.h = d.h; this.kind = d.kind; this.turn(d.open); }
  turn(a) { this.a = a; this.s = Math.sin(a); this.c = Math.cos(a); }
  // how far along a ray the leaf is, or t if it is further away than that
  ray(o, d, t) {
    const x = o.x - this.x, y = o.y - this.y, z = o.z - this.z, u = x * this.s + z * this.c, v = x * this.c - z * this.s, du = d.x * this.s + d.z * this.c, dv = d.x * this.c - d.z * this.s; let lo = 0, hi = t, sg = 0; if (Math.abs(dv) < 1e-9) { if (Math.abs(v) > THICK) return t; } else { let a = (-THICK - v) / dv, b = (THICK - v) / dv; if (a > b) [a, b] = [b, a]; lo = Math.max(lo, a); hi = Math.min(hi, b); sg = dv > 0 ? -1 : 1; }
    for (const [p, q, m] of [[u, du, this.w], [y, d.y, this.h]]) { if (Math.abs(q) < 1e-9) { if (p < 0 || p > m) return t; continue; } let a = -p / q, b = (m - p) / q; if (a > b) [a, b] = [b, a]; lo = Math.max(lo, a); hi = Math.min(hi, b); } if (!(lo < hi) || lo <= 0 || lo >= t) return t; Door.hit = [this, sg]; return lo; }
}
export class Doors {
  constructor(G) { this.G = G; this.l = []; this.all = new Map(); }
  move(place) {
    for (const s of this.all.values()) s.group.visible = false; this.l = []; const d = place.level.doors; if (!d || !d.length || !place.parts) return; let s = this.all.get(place); if (!s) { s = this.build(place, d); this.all.set(place, s); } s.group.visible = true; this.l = place.world.doors = s.l; this.set = s; }
  build(place, d) {
    const group = new THREE.Group(), l = d.map((q, i) => new Door(q, i)), kinds = {}; for (const k of new Set(l.map(q => q.kind))) { const own = l.filter(q => q.kind === k); own.forEach((q, i) => { q.slot = i; }); kinds[k] = (place.parts[k] || []).map(o => { const m = new THREE.InstancedMesh(o.geometry, o.material, own.length); m.frustumCulled = false; group.add(m); return m; }); } place.group.add(group); const s = { group, l, kinds }; for (const q of l) this.hang(s, q, place.world); return s; }
  // put one leaf where it is now, in the light that is there
  hang(s, q, W) { const c = new THREE.Color(), li = W.light(q.x + q.s * q.w * .5, q.z + q.c * q.w * .5, a2, q.y + .5); c.setRGB(li.x, li.y, li.z); m1.compose(a1.set(q.x, q.y, q.z), q1.setFromAxisAngle(Y, q.a), a2.set(1, q.h / 2.2, q.w / 1.2)); for (const m of s.kinds[q.kind]) { m.setMatrixAt(q.slot, m1); m.setColorAt(q.slot, c); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
}
