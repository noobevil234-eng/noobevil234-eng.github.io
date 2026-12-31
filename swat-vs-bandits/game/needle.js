// THE HEALTH NEEDLE: a syringe on a pistol grip. It is to the bandits what the bandages are to the SWAT team.
//
//   Get one     out of the pouch on your left hip while your other hand is empty, or from the bandits' weapon table. The dead have one in their pouch, too.
//   Use it      press the needle against yourself or a friend and pull the trigger. Three shots empty the glass.
//   Fill it     A or X lets go of the glass. Pull the knob at the back until it clicks, then push a new glass on: while you hold the needle, the pouch gives you one.
//               Or drop it and take out another needle.
//
// The spring rod pushes the piston, so it has to be behind the piston before it can push.
// The hub gives the health (Match.mend, the same message as for the bandages with 2 instead of an arm).
import * as THREE from 'three';
import { clamp, lerp } from './look.js';
import { Item, MAKE, REMOTE } from './items.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cm = (x, y, z) => new THREE.Vector3(x / 100, y / 100, z / 100);

export const DOSES = 3, DOSE = 40;                                                      // shots in a full glass; how much health one of them gives
const WAIT = .95, TRAVEL = .074, FILL = .096, TILT = .26, HELD = cm(0, 0, 5.5);         // seconds between two shots; how far the rod goes; how long the liquid is; how it sits in the hand

// the glass with its needle, the liquid and the piston, on the gun or loose in a hand
class Glass {
  constructor(it) { const b = it.bin; this.root = new THREE.Group(); it.put('Syringe_Vial', null, this.root); this.wet = it.put('Syringe_Fluid', b.at('Syringe_Fluid'), this.root); this.mat = this.wet.material = b.skins(it.amb).Syringe_Kit; this.mat.uniforms.glow.value = .10; this.cork = it.put('Syringe_Piston', b.at('Syringe_Piston'), this.root); this.c0 = this.cork.position.clone(); }
  // k: how much is still in it
  fill(k) { this.wet.visible = k > .01; this.wet.scale.z = Math.max(.01, k); this.cork.position.copy(this.c0); this.cork.position.z += FILL * (1 - k); }
  glow(k) { const u = this.mat.uniforms.glow; u.value = lerp(u.value, .10 + k, .25); }
}

export class Syringe extends Item {
  constructor(bin, n = DOSES) {
    super(bin, 'syringe'); this.aim = true; this.spare = true; this.tilt = TILT; this.travel = TRAVEL; this.stats = { kick: .5 }; this.put('Syringe_Gun'); this.rodMesh = this.put('Syringe_Rod', bin.at('Syringe_Rod')); this.r0 = this.rodMesh.position.clone(); this.tr = this.put('Syringe_Trigger', bin.at('Syringe_Trigger')); this.well = bin.at('Socket_Vial'); this.tip = this.well.clone().add(bin.at('Socket_Needle'));
    this.vial = { n }; this.vialIn = 1; this.rod = this.to = 1 - n / DOSES; this.from = 0; this.pull = 0; this.wait = 0; this.hot = 0; this.showVial(); }
  showVial() { if (this.glass) { this.glass.root.removeFromParent(); this.glass.mat.dispose(); } this.glass = this.vial ? new Glass(this) : null; if (this.glass) { this.glass.root.position.copy(this.well); this.root.add(this.glass.root); this.glass.fill(this.vial.n / DOSES); } }
  support() { return null; }
  // the knob at the back; the glass in front, for the other hand
  handle() { const p = this.r0.clone().add(cm(0, 0, -9.6)); p.z += TRAVEL * this.rod; return p; }
  magSpot() { return this.vial ? this.well.clone().add(cm(0, 0, 5.5)) : null; }
  // pulling the knob: x is how far. All the way back it stays there, otherwise the spring takes it home again
  begin() { this.from = this.rod; }
  setPull(x) { const was = this.rod; this.pull = x; this.rod = this.to = Math.max(0, this.from - x); if (this.rod < .06 && was >= .06) { this.rod = this.to = this.from = 0; return 'back'; } return ''; }
  letGo() { this.pull = 0; if (this.rod > .06) this.to = this.from; return false; }
  release() { return false; }
  get loaded() { return !!this.vial && this.vial.n > 0 && this.rod <= 1 - this.vial.n / DOSES + .04; }
  ready() { return this.wait <= 0 && this.loaded; }
  shoot() { this.vial.n--; this.to = 1 - this.vial.n / DOSES; this.wait = WAIT; this.kick.vr += .35; }
  refill() { this.vial = { n: DOSES }; this.rod = this.to = 0; this.vialIn = 1; this.showVial(); }
  update(dt) {
    this.wait -= dt; if (!this.pull) this.rod += clamp(this.to - this.rod, -dt * 5, dt * (this.vial ? .55 : 5)); this.rodMesh.position.copy(this.r0); this.rodMesh.position.z += TRAVEL * this.rod; this.tr.rotation.x = this.trig * .30;
    if (this.glass) { this.vialIn = Math.min(1, this.vialIn + dt * 9); this.glass.root.position.copy(this.well); this.glass.root.position.z += (1 - this.vialIn) * .05; const full = this.vial.n / DOSES; this.glass.fill(clamp(1 - Math.max(this.rod, 1 - (this.vial.n + (this.wait > 0 ? 1 : 0)) / DOSES), full, 1)); this.glass.glow(.55 * this.hot); } this.recoil(dt); }
  dispose() { super.dispose(); if (this.glass) this.glass.mat.dispose(); }
  code() { return 'y' + (this.vial ? this.vial.n : 9) + Math.round(this.rod * 9); }
}
export class Vial extends Item {
  constructor(bin, n = DOSES) { super(bin, 'vial'); this.n = n; this.p.copy(HELD); this.glass = new Glass(this); this.glass.fill(n / DOSES); this.root.add(this.glass.root); }
  dispose() { super.dispose(); this.glass.mat.dispose(); } code() { return 'v' + this.n; }
}

// ---------- the same things in other people's hands, and on the ground ----------
function flask(o, bin, one, at) { const up = m => bin.at(m).add(at), v = one('Syringe_Vial', at), w = one('Syringe_Fluid', up('Syringe_Fluid')), c = one('Syringe_Piston', up('Syringe_Piston')), z = c.position.z; return (on, k) => { v.visible = c.visible = on; w.visible = on && k > .01; w.scale.z = Math.max(.01, k); c.position.z = z + FILL * (1 - k); }; }
REMOTE.y = (o, code, bin, skins, mesh, one) => {
  mesh(bin.weld('y', [['Syringe_Gun', V()], ['Syringe_Trigger', bin.at('Syringe_Trigger')]])); const well = bin.at('Socket_Vial'), rod = one('Syringe_Rod', bin.at('Syringe_Rod')), z = rod.position.z, show = flask(o, bin, one, well);
  Object.assign(o, { tilt: TILT, aim: true, far: well.clone().add(cm(0, 0, 9)), recode(c) { o.code = c; const n = +c[1]; show(n !== 9, n === 9 ? 0 : n / DOSES); rod.position.z = z + TRAVEL * (+c[2] || 0) / 9; } }); o.recode(code); };
REMOTE.v = (o, code, bin, skins, mesh, one) => { flask(o, bin, one, V())(true, (+code[1] || 0) / DOSES); o.p.copy(HELD); o.far = cm(0, 0, 17); };
MAKE.y = (bin, code) => { const n = +code[1], x = new Syringe(bin, n === 9 ? 0 : clamp(n || 0, 0, DOSES)); if (n === 9) { x.vial = null; x.showVial(); } return x; };
MAKE.v = (bin, code) => new Vial(bin, clamp(+code[1] || 0, 0, DOSES));

// ---------- how a needle and two spare glasses lie on the bandits' table: [part, matrix] lists that become one picture each ----------
// and how far the guns that lay there before have moved over to make room (metres towards the far edge)
export const ROOM = { Pipe_Shotgun: -.095, Scrap_SMG: -.16 };
export function layout(bin) {
  const M = (t, r) => new THREE.Matrix4().set(...r[0], t[0], ...r[1], t[1], ...r[2], t[2], 0, 0, 0, 1), part = n => [n, new THREE.Matrix4().makeTranslation(bin.at(n))], glass = at => [['Syringe_Vial', new THREE.Matrix4()], part('Syringe_Fluid'), part('Syringe_Piston')].map(([n, m]) => [n, at.clone().multiply(m)]);
  const gun = M([-.5901, .8177, .3274], [[.0956, .0683, .9931], [-.995, .0342, .0934], [-.0276, -.9971, .0712]]), out = [{ what: 'Health_Needle', list: [['Syringe_Gun', gun.clone()], ...['Syringe_Trigger', 'Syringe_Rod'].map(n => { const [, m] = part(n); return [n, gun.clone().multiply(m)]; }), ...glass(gun.clone().multiply(new THREE.Matrix4().makeTranslation(bin.at('Socket_Vial'))))] }];
  for (const [t, r] of [[[-.1047, .816, .2008], [[-.0019, -.9757, -.219], [1, 0, -.0088], [.0086, -.219, .9757]]], [[-.0535, .816, .194], [[.0013, -.9889, .1486], [1, 0, -.0088], [.0087, .1487, .9889]]]]) out.push({ what: 'Needle_Glass', list: glass(M(t, r)) });
  return out; }

// ================================================================== computer players
// A bandit who is hurt takes a shot as soon as there is a quiet moment. When somebody real on his side is badly hurt and not far away, he goes over and gives him one.
// B: his Brain. B.dose: what his left hand is doing with the needle { t: how long already, v: who gets it }; B.nurse: the one he is on his way to
const QUIET = 1.4, AGAIN = [9, 15], FAR = 11, BAD = 55, HURT = 62, TIMES = [.36, .98, 1.75, 2.15];                 // the hand is at the pouch, the needle is in, it comes out again, all over
const X = V(1, 0, 0), Y = V(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
export function tend(B, T, dt) {
  const G = B.G, a = B.a, M = G.match, D = B.dose; if (a.team !== 1 || B.mind) return;
  if (T || B.unarmed || B.slash || B.love || B.grip || B.rung || B.toss || B.busy > 0 || a.cut[0] || G.modes.calm || B.job && B.job.kind === 'untie') { if (D) { B.dose = null; B.doseT = 3; a.show(0, ''); } B.nurse = null; return; }
  if (!D) {
    if ((B.doseT = (B.doseT ?? 4) - dt) > 0) return; const feet = b => [b.av.hips.x, b.av.hips.z, b.av.hips.y - .9]; let v = B.nurse ? M.body(B.nurse) : null;
    if (v && (v.dead || !v.av || v.hp > BAD + 10 || (B.nurseT -= dt) < 0)) { v = B.nurse = null; B.doseT = 4; return; }
    if (!v && !B.job) for (const b of G.bodies()) { if (b.brain || b.dead || !b.av || b.hp > BAD || !G.modes.pal(a, b) || B.near(...feet(b)) > FAR) continue; if ([...G.actors.values()].some(o => o.brain && !o.dead && (o.brain.nurse === b.id || o.brain.dose && o.brain.dose.v === b))) continue; v = b; B.nurse = b.id; B.nurseT = 8; B.askN = 0; break; }
    if (v) { const f = feet(v); if (B.near(...f) > .82) { if ((B.askN -= dt) <= 0) { B.askN = .5; B.go(...f); } return; } B.path = []; B.goal = [B.x, B.z, B.y]; B.nurse = null; B.dose = { t: 0, v }; }
    else if (a.hp < HURT && (a.calm || 0) > QUIET) B.dose = { t: 0, v: a }; else B.doseT = .3; return; }
  const was = D.t; D.t += dt; if (D.v !== a) { B.hold = Math.max(B.hold, .1); if (!D.v.av || D.v.dead || D.t < TIMES[1] && B.near(D.v.av.hips.x, D.v.av.hips.z) > 1.7) D.t = Math.max(D.t, TIMES[2]); }
  if (was < TIMES[0] && D.t >= TIMES[0]) { a.show(0, 'y30'); G.snd.play('grab', a.av.palm[0], { v: .4 }); }
  if (was < TIMES[1] && D.t >= TIMES[1] && D.t < TIMES[2]) { a.show(0, 'y23'); M.mend(a, D.v, 2); }
  if (D.t >= TIMES[3]) { a.show(0, ''); B.dose = null; B.doseT = AGAIN[0] + Math.random() * (AGAIN[1] - AGAIN[0]); } }
// where his left hand is while he does it. p: the pose that is just being written, pouch: how his pouch hangs [joint, matrix]
export function handle(B, p, pouch) {
  const D = B.dose, a = B.a, av = a.av, t = D.t, v = D.v.av && !D.v.dead ? D.v : a, s = p.yaw, F = t1.set(Math.sin(s), 0, Math.cos(s)), [j, m] = pouch, hip = t2.setFromMatrixPosition(m1.fromArray(av.B, av.m.id[j] * 16).multiply(m)), out = V(), at = V(), z = V();
  if (v === a) { at.copy(av.hipJ[1]).lerp(av.knee[1], .32).addScaledVector(F, .07); z.set(-F.z * .85, -.42, F.x * .85).addScaledVector(F, -.12).normalize(); } else { const k = v.av.shoulder[0].distanceToSquared(av.neck) < v.av.shoulder[1].distanceToSquared(av.neck) ? 0 : 1; at.copy(v.av.shoulder[k]).lerp(v.av.elbow[k], .45); z.copy(at).sub(av.neck); z.y -= .10; z.normalize(); }
  const x = t3.crossVectors(Y, z).normalize(), q = q1.setFromRotationMatrix(m1.makeBasis(x, V().crossVectors(z, x), z)), e = ease((t - TIMES[0]) / (TIMES[1] - TIMES[0] - .06)) * (1 - ease((t - TIMES[2]) / (TIMES[3] - TIMES[2]))), k = ease(t / TIMES[0]) * (1 - ease((t - TIMES[2] - .2) / .2));
  out.copy(at).sub(V(0, .0788, .365 - .02).applyQuaternion(q)); hip.lerp(out, e); p.L.p.lerp(hip, k); p.L.q.slerp(q.multiply(new THREE.Quaternion().setFromAxisAngle(X, TILT)), k * Math.max(.3, e)); p.L.g = 1; }
