// THE VIP'S THINGS: a heavy pistol with a slide and a magazine that really move, and smoke grenades.
//
// Pistol, by hand: the button (A or X) lets the magazine out. Push a new one from your hip pouch up into the grip. Then pull the slide back with the other
// hand and let go, or press the button again if the slide has stayed open.
// Smoke: take one from the middle of your chest, pull the trigger to pull its pin, and throw it. Nobody can see through the cloud, computer players neither.
import * as THREE from 'three';
import { clamp, lerp, rnd } from './look.js';
import { Item, Mag, MAKE, REMOTE, ROUNDS, SLOTS } from './items.js';
import { SHEET } from './fx.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cm = (x, y, z) => V(x / 100, y / 100, z / 100), Q = () => new THREE.Quaternion(), a1 = V(), a2 = V(), q1 = Q();

// ================================================================== the pistol
export const PISTOL_MAG = 'Pistol_Mag';
ROUNDS[PISTOL_MAG] = 9;
SLOTS.Magazine.push(PISTOL_MAG);                                                         // so that a magazine has a short code like all the others
const SLIDE = .042, GRIP = cm(0, -6.4, -3.4), TILT = .20;

export class Pistol extends Item {
  constructor(bin) {
    super(bin, 'pistol');
    this.aim = true;
    this.tilt = TILT;
    this.p.copy(GRIP);
    this.travel = SLIDE;
    this.put('Pistol');
    this.slideMesh = this.put('Pistol_Slide', bin.at('Pistol_Slide'));
    this.slide0 = this.slideMesh.position.clone();
    this.tr = this.put('Pistol_Trigger', bin.at('Pistol_Trigger'));
    this.well = bin.at(PISTOL_MAG);
    this.muzzleAt = bin.at('Socket_Muzzle_Pistol');
    this.mag = { type: PISTOL_MAG, n: ROUNDS[PISTOL_MAG] };
    this.magType = PISTOL_MAG;
    this.chamber = true;                                                                // a round ready to fire
    this.locked = false;                                                                // the slide has stayed open after the last round
    this.pull = 0; this.back = 0; this.wait = 0; this.magIn = 1;
    this.stats = { rpm: 330, kick: 2.1, spread: .006, quiet: false };
    this.showMag();
  }
  showMag() { if (this.magMesh) this.magMesh.removeFromParent(); this.magMesh = this.mag ? this.put(this.mag.type, this.well) : null; }
  // where the other hand can go: round the grip, on the slide, on the magazine
  support() { return { p: cm(2.2, -7.2, .6), grip: true }; }
  handle() { return cm(0, 3.0, -4.6 - 4.2 * Math.max(this.pull, this.locked ? 1 : 0)); }
  magSpot() { return this.mag ? this.well.clone().add(cm(0, -10.2, -2.6)) : null; }
  // pulling the slide back throws out what is in the chamber; letting go feeds the next round
  setPull(x) { const was = this.pull; this.pull = x; if (x > .8 && was <= .8) { const out = this.chamber; this.chamber = false; this.primed = true; return out ? 'eject' : 'back'; } return ''; }
  letGo() { const p = this.primed || this.locked && this.pull > .1; this.primed = false; this.pull = 0; if (p) this.feed(); return p; }
  feed() { if (this.mag && this.mag.n > 0) { this.mag.n--; this.chamber = true; this.locked = false; } else this.locked = !!this.mag; }
  release() { if (!this.locked || !(this.mag && this.mag.n > 0)) return false; this.feed(); return true; }
  ready() { return this.chamber && !this.locked && this.pull < .1; }
  shoot() { this.chamber = false; this.back = 1; this.feed(); }
  update(dt) {
    this.wait -= dt;
    this.back = Math.max(0, this.back - dt * 13);
    const b = this.locked ? 1 : Math.max(this.back > .5 ? (1 - this.back) * 2 : this.back * 2, this.pull);
    this.slideMesh.position.copy(this.slide0);
    this.slideMesh.position.z -= SLIDE * Math.min(1, b);
    this.tr.rotation.x = this.trig * .30;
    if (this.magMesh) { this.magIn = Math.min(1, this.magIn + dt * 9); this.magMesh.position.copy(this.well).add(a1.set(0, -.05, -.0105).multiplyScalar(1 - this.magIn)); }
    this.recoil(dt); }
  code() { return 'a' + (this.mag ? 1 : 0) + (this.locked ? 1 : 0); }
}
// other people's pistol, and one picked up from the ground
REMOTE.a = (o, code, bin, skins, mesh, one) => {
  mesh(bin.weld('a', [['Pistol', V()], ['Pistol_Trigger', bin.at('Pistol_Trigger')]]));
  const s = bin.at('Pistol_Slide'); if (code[2] === '1') s.z -= SLIDE; one('Pistol_Slide', s);
  if (code[1] !== '0') one(PISTOL_MAG, bin.at(PISTOL_MAG));
  Object.assign(o, { p: GRIP.clone(), tilt: TILT, aim: true, muzzle: bin.at('Socket_Muzzle_Pistol') }); };
MAKE.a = (bin, code, load) => { const x = new Pistol(bin); if (code[1] === '0') { x.mag = null; x.chamber = false; x.showMag(); } else x.mag.n = clamp(Math.round(ROUNDS[PISTOL_MAG] * load), 2, ROUNDS[PISTOL_MAG]); return x; };
export const pistolMag = bin => new Mag(bin, PISTOL_MAG, ROUNDS[PISTOL_MAG]);

// ================================================================== the smoke grenade in your hand
export class SmokeCan extends Item {
  constructor(bin) { super(bin, 'smoke'); this.put('Smoke_Can'); this.ring = this.put('Smoke_Pin', bin.at('Smoke_Pin')); this.pin = true; }
  // the pin comes out
  arm() { if (!this.pin) return false; this.pin = false; this.ring.visible = false; return true; }
  code() { return 'e' + (this.pin ? 1 : 0); }
}
REMOTE.e = (o, code, bin, skins, mesh, one) => { one('Smoke_Can'); if (code[1] === '1') one('Smoke_Pin', bin.at('Smoke_Pin')); };
MAKE.e = bin => new SmokeCan(bin);

// ================================================================== flying cans and the clouds they make. The same for everybody
const FUSE = 1.5, LIFE = 15, RADIUS = 3.1, STEP = 1 / 120, r2 = v => Math.round(v * 100);
export class Smoke {
  constructor(G) { this.G = G; this.cans = []; this.clouds = []; }
  // somebody throws one: `tell` is true in the thrower's own game
  toss(p, v, tell) {
    const G = this.G, amb = V(.5, .5, .5), skins = G.bin.skins(amb), root = new THREE.Group();
    if (tell) G.match.tell(['g', 'smoke', r2(p.x), r2(p.y), r2(p.z), r2(v.x), r2(v.y), r2(v.z)]);
    root.add(G.bin.mesh('Smoke_Can', skins));
    G.scene.add(root);
    // the numbers are rounded the way they travel, so the can flies the same way in every game
    this.cans.push({ root, amb, skins, p: V(r2(p.x) / 100, r2(p.y) / 100, r2(p.z) / 100), v: V(r2(v.x) / 100, r2(v.y) / 100, r2(v.z) / 100), t: 0, rest: 0, puff: 0, w: V(5, 1, 3), cloud: null });
    G.snd.play('spoon', p, { v: 1, ref: 2 }); }
  hear(e, from) {
    if (this.G.match.hub) this.G.match.net.cast(e, from);
    const n = e.slice(2, 8).map(x => (+x || 0) / 100);
    if (n.length === 6) this.toss(V(n[0], n[1], n[2]), V(n[3], n[4], n[5]).clampLength(0, 16), false); }
  // is there smoke between these two points?
  between(a, b) {
    for (const c of this.clouds) {
      if (c.t < .7 || c.t > LIFE - 1.5) continue;
      a1.copy(b).sub(a); const k = clamp(a2.copy(c.p).sub(a).dot(a1) / Math.max(1e-6, a1.lengthSq()), 0, 1);
      if (a1.multiplyScalar(k).add(a).distanceTo(c.p) < RADIUS * .72) return true;
    } return false; }
  fly(c) {
    const W = this.G.world; c.v.y -= 9.8 * STEP;
    const l = c.v.length(), d = a1.copy(c.v).divideScalar(l || 1), t = W.ray(c.p, d, l * STEP + .05);
    if (t < l * STEP + .05) {                                                           // bounces off walls and floors
      const n = W.tree.normal(a2, d.x, d.y, d.z), k = c.v.dot(n);
      if (l > 1.2) this.G.snd.play('case', c.p, { v: .9, r: .5, ref: 2 });
      c.v.addScaledVector(n, -1.38 * k).multiplyScalar(.62); c.w.multiplyScalar(.6);
      if (n.y > .7 && c.v.length() < .6) { c.rest = 1; c.v.set(0, 0, 0); }
    } else c.p.addScaledVector(c.v, STEP); }
  update(dt) {
    const G = this.G;
    for (let i = this.cans.length - 1; i >= 0; i--) {
      const c = this.cans[i]; c.t += dt; c.puff += dt;
      if (!c.rest) while (c.puff > STEP) { c.puff -= STEP; if (!c.rest) this.fly(c); }
      if (!c.rest) c.root.rotation.set(c.root.rotation.x + c.w.x * dt, c.root.rotation.y + c.w.y * dt, c.root.rotation.z + c.w.z * dt); else { c.root.rotation.z = lerp(c.root.rotation.z, Math.PI / 2, Math.min(1, dt * 9)); c.root.rotation.x = lerp(c.root.rotation.x, 0, Math.min(1, dt * 9)); }
      c.root.position.copy(c.p); G.world.light(c.p.x, c.p.z, c.amb, c.p.y);
      if (!c.cloud && c.t > FUSE) { c.cloud = this.burst(c); G.snd.play('pop', c.p, { v: 1.4, ref: 4 }); c.hiss = G.snd.hiss && G.snd.hiss(c.p); }
      if (c.cloud) { c.cloud.p.x = c.p.x; c.cloud.p.z = c.p.z; c.cloud.p.y = c.p.y + 1.15; }
      if (c.t > FUSE + LIFE) { if (c.hiss) c.hiss.stop(); c.root.removeFromParent(); for (const k in c.skins) c.skins[k].dispose(); this.cans.splice(i, 1); }
      else if (c.hiss && c.t > FUSE + 6) { c.hiss.stop(1.2); c.hiss = null; }
    }
    // each cloud keeps its puffs going round and round until it thins out
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]; c.t += dt;
      if (c.t > LIFE + 3) { this.clouds.splice(i, 1); continue; }
      c.next -= dt; while (c.next <= 0 && c.t < LIFE - 3.5) { c.next += .115; this.puff(c, rnd(3.2, 4.6)); }
    } }
  burst(can) { const c = { p: can.p.clone().add(V(0, 1.15, 0)), t: 0, next: .05 }; this.clouds.push(c); if (this.clouds.length > 4) this.clouds.shift(); for (let i = 0; i < 12; i++) this.puff(c, rnd(2.6, 4)); return c; }
  puff(c, life) { const a = rnd(6.283), q = Math.sqrt(rnd()) * RADIUS * .82, y = rnd(-.95, 1.15); this.G.fx.add({ k: 'fog', x: c.p.x, y: c.p.y - .7, z: c.p.z, tx: c.p.x + Math.cos(a) * q, ty: c.p.y + y, tz: c.p.z + Math.sin(a) * q, vx: 0, vy: 0, vz: 0, s: rnd(1.7, 2.6), r: rnd(6.283), n: Math.floor(rnd(97)), u: SHEET['puff' + Math.floor(rnd(3))], shade: rnd(.75, 1.1), life }); }
  clear() { for (const c of this.cans.splice(0)) { if (c.hiss) c.hiss.stop(); c.root.removeFromParent(); for (const k in c.skins) c.skins[k].dispose(); } this.clouds.length = 0; }
}
