// HOSTAGE RESCUE: the hostage and everybody who has to do with him.
//   Hostage          what everybody knows about him: his state, where he is, who killed him
//   HostageAI        his mind. Only the hub thinks for him, everybody else sees him move like any computer player
//   EscortSystem     untying him (three seconds), "follow me" and "stay here", who leads him, who is to blame when he is hurt
//
// His states:
//   BOUND      tied up on his knees in one of the rooms. Nobody can move him, the defenders can only guard him
//   FOLLOWING  walks behind the attacker who leads him, round corners and through doors, along the same road map the computer players use
//   HOLDING    stays where he is and ducks
//   EXTRACTED  picked up: the attackers have won the round
//   DEAD       the side that killed him has lost the round
import * as THREE from 'three';
import { clamp, lerp, rnd } from './look.js';
import { Brain } from './bots.js';
import { Actor } from './actors.js';
import { ATTACK, DEFEND, HOSTAGE } from './sides.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), e1 = new THREE.Euler(), TURN = Math.PI * 2, near = (a, b) => ((b - a + Math.PI * 3) % TURN) - Math.PI;

export const STATE = { NONE: 0, BOUND: 1, FOLLOWING: 2, HOLDING: 3, EXTRACTED: 4, DEAD: 5 };
export const ID = 'hostage';
export const UNTIE = 3, CALLING = 9;                                                    // seconds to untie him; metres from which he hears you
const CLOSE = 1.25, FAR = 1.9;                                                          // he stops this close to his rescuer, and starts again when he is this far behind

// ---------- what everybody knows about him ----------
export class Hostage {
  constructor(G, modes) { this.G = G; this.modes = modes; this.state = STATE.NONE; this.room = 0; this.killer = -1; this.found = false; }
  get body() { return this.G.actors.get(ID) || null; }
  get free() { return this.state === STATE.FOLLOWING || this.state === STATE.HOLDING; }
  // a room for the next round, not the same one twice in a row (the hub)
  choose(n) { let k = Math.floor(rnd(n)); if (n > 1 && k === this.room) k = (k + 1 + Math.floor(rnd(n - 1))) % n; this.room = k; }
  // put him there, tied up (the hub)
  place(room) {
    this.remove();
    const G = this.G, a = new Actor(G, ID, HOSTAGE);
    a.brain = new HostageAI(G, a, this, room);
    a.tied = true;
    G.actors.set(ID, a);
    this.state = STATE.BOUND;
  }
  remove() { const a = this.body; if (a) { this.G.actors.delete(ID); a.gone(); } this.state = STATE.NONE; this.killer = -1; this.found = false; }
  // whose bullet, fire or drill was it? That side loses the round
  died(killer) { this.killer = killer && killer.team < 2 ? killer.team : DEFEND; this.state = STATE.DEAD; }
  extracted() { this.state = STATE.EXTRACTED; }
  // have the attackers found him yet? Until then only the defenders have a marker on him
  search() {
    if (this.found || !this.body || !this.body.av) return;
    const G = this.G, h = this.body.av.headJ;
    for (const a of this.modes.alive(ATTACK)) if (a.pose.head.distanceTo(h) < 22 && G.world.sees(a.pose.head, h) && !G.smoke.between(a.pose.head, h)) { this.found = true; return; }
  }
  pack() { return [this.state, this.killer, this.found ? 1 : 0]; }
  follow([state, killer, found]) {
    const was = this.state, G = this.G, b = this.body;
    this.state = state; this.killer = killer; this.found = !!found;
    if (was === STATE.BOUND && state === STATE.FOLLOWING && b && b.av) G.snd.play('snip', b.av.hips, { v: 1.2, ref: 2 });
    else if (this.free && was !== state && b && b.av) G.snd.play('grab', b.av.hips, { v: .5, ref: 2 });
  }
}

// ---------- his mind (the hub) ----------
// hands: [left +, up +, forwards +, where the fingers point (3), where the thumb points (3)], counted from his head
const LAP = [[.13, -.62, .20, -.35, -.35, 1, 0, 1, 0], [-.13, -.62, .20, .35, -.35, 1, 0, 1, 0]];
const BACK = [[.045, -.735, -.405, -.25, -1, -.05, 0, .05, 1], [-.045, -.735, -.405, .25, -1, -.05, 0, .05, 1]];
// he can't see anything with that bag on: one hand feels its way forwards, the other one is on the rescuer's back
const FEEL = t => [[.19, -.36 + .03 * Math.sin(t * 2.3), .37 + .05 * Math.sin(t * 1.7), -.1, .25, 1, .8, .6, 0], [-.17, -.30 + .03 * Math.sin(t * 1.9 + 1), .42 + .04 * Math.sin(t * 2.6), .05, .3, 1, -.8, .6, 0]];

export class HostageAI extends Brain {
  constructor(G, actor, owner, room) { super(G, actor); this.owner = owner; this.x = room.at[0]; this.z = room.at[1]; this.yaw = room.face; this.y = G.world.floor(this.x, this.z); }
  // he has no gun and no plans of his own
  arm() { this.code = ''; this.g = {}; this.ammo = 0; }
  spawn() {
    Object.assign(this, { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, path: [], pi: 0, goal: null, target: null, grip: null, fly: null, freeT: 0, sm: null, down: 1, n: rnd(9), again: 0, busy: 0, unarmed: true });
    this.quit = { kind: 'hostage', t: 1e9 };                                            // never struggles, never picks up a gun, and nobody needs to shout at him
  }
  settle() { }
  think(dt) {
    const G = this.G, a = this.a, H = this.owner, E = G.modes.escort;
    if (a.dead) return;
    this.n += dt;
    a.tied = H.state === STATE.BOUND;
    const g = H.free ? G.grips.on.get(a.id) : null;
    if (this.fly) { const f = this.fly, k = Math.exp(-5.5 * dt); if (H.free) G.world.slide(this, f[0] * dt, f[1] * dt); f[0] *= k; f[1] *= k; if (Math.hypot(f[0], f[1]) < .15) this.fly = null; }
    if (g && g.by.team === ATTACK) { this.held(g, dt); this.pose(false, FEEL(this.n), dt); return; }      // an attacker leads him by the hand
    this.grip = null;
    const L = H.state === FOLLOWING_ && E.leader ? G.match.body(E.leader) : null;
    if (L && !L.dead && L.av) this.after(L, dt); else { this.still(dt); if (H.state === FOLLOWING_) H.state = STATE.HOLDING; }     // the one he followed is gone: he waits for somebody else
    const walking = H.state === FOLLOWING_;
    this.pose(!walking, a.tied ? BACK : walking ? FEEL(this.n) : LAP, dt); }
  still(dt) { const e = Math.min(1, dt * 7); this.vx = lerp(this.vx, 0, e); this.vz = lerp(this.vz, 0, e); this.path = []; this.y += (this.G.world.floor(this.x, this.z) - this.y) * Math.min(1, dt * 12); }
  // keep close behind somebody: straight at him where the way is clear, otherwise along the road map
  after(L, dt) {
    const W = this.G.world, tx = L.av.hips.x, tz = L.av.hips.z, d = this.near(tx, tz);
    if (d < CLOSE) this.going = false; else if (d > FAR) this.going = true;
    let mx = 0, mz = 0;
    if (this.going) {
      this.again -= dt;
      if (this.again <= 0) { this.again = .3; if (W.open(this.x, this.z, tx, tz, .24)) this.path = []; else if (!this.path.length || Math.hypot(this.goal[0] - tx, this.goal[1] - tz) > 1.5) this.go(tx, tz); }
      let to = [tx, tz];
      if (this.path.length) {
        while (this.pi < this.path.length - 1 && this.near(...this.path[this.pi]) < .5) this.pi++;
        for (let k = Math.min(this.path.length - 1, this.pi + 3); k > this.pi; k--) if (W.open(this.x, this.z, ...this.path[k], .26)) { this.pi = k; break; }
        to = this.path[this.pi];
      }
      const l = this.near(...to) || 1, sp = clamp(1.7 + (d - CLOSE) * 1.5, 1.7, 4.7);   // the further behind he is, the faster he runs
      mx = (to[0] - this.x) / l * sp; mz = (to[1] - this.z) / l * sp;
    }
    const e = Math.min(1, dt * 8), px = this.x, pz = this.z;
    this.vx = lerp(this.vx, mx, e); this.vz = lerp(this.vz, mz, e);
    W.slide(this, this.vx * dt, this.vz * dt);
    if (dt > 0) { this.vx = lerp(this.vx, (this.x - px) / dt, .4); this.vz = lerp(this.vz, (this.z - pz) / dt, .4); }
    this.y += (W.floor(this.x, this.z) - this.y) * Math.min(1, dt * 12);
    // stuck behind something? Work out the way again
    this.stuck = this.going && Math.hypot(this.vx, this.vz) < .25 ? (this.stuck || 0) + dt : 0;
    if (this.stuck > .8) { this.stuck = 0; this.go(tx, tz); W.slide(this, rnd(-.2, .2), rnd(-.2, .2)); }
    const want = Math.atan2(tx - this.x, tz - this.z);
    this.yaw += clamp(near(this.yaw, want), -5 * dt, 5 * dt); }
  // head, hands and knees
  pose(kneel, hands, dt) {
    const a = this.a, P = a.pose, m = a.av.m, r = m.rest;
    this.down = clamp((this.down || 0) + (kneel ? 1 : -1) * dt * 2.4, 0, 1);
    const k = this.down * this.down * (3 - 2 * this.down), deep = r[m.id.LeftUpperLeg].y - .085 - m.bone.LeftUpperLeg.len * .985, sway = Math.sin(this.n * 1.6) * .006 + (a.tied ? Math.sin(this.n * 21) * .0025 : 0), lean = kneel ? .05 : .10;
    P.kneel = kneel;
    P.head.set(this.x + Math.sin(this.yaw) * lean, this.y + 1.66 - (kneel ? 0 : .07) - deep * k + sway, this.z + Math.cos(this.yaw) * lean);
    this.arms(hands, dt, kneel ? .35 : .15);
    P.hq.setFromEuler(e1.set(kneel ? -.34 : -.12, this.yaw + Math.sin(this.n * .8) * (kneel ? .20 : .10) + Math.PI, Math.sin(this.n * .53) * .05, 'YXZ'));
    P.yaw = this.yaw; P.vx = this.vx; P.vz = this.vz; P.s = 1; }
}
const FOLLOWING_ = STATE.FOLLOWING;

// ---------- untying him, leading him, and who is in charge ----------
export class EscortSystem {
  constructor(G, modes) { this.G = G; this.modes = modes; this.reset(); }
  reset() { this.progress = 0; this.leader = null; this.busy = 0; }
  // your hand at his ropes: may you untie him? (you attack, he is still tied up, and the round is on)
  reach(p) {
    const G = this.G, b = this.modes.hostage.body;
    if (!this.modes.live || G.player.team !== ATTACK || this.modes.hostage.state !== STATE.BOUND || !b || b.dead || !b.av) return false;
    return Math.min(b.av.wrist[0].distanceTo(p), b.av.wrist[1].distanceTo(p)) < .30 || !!b.av.touch(p, .07); }
  // may you take hold of him to lead him? Only attackers, and only once he is free
  lead(who) { return this.modes.live && who.team === ATTACK && this.modes.hostage.free; }
  // the button: "follow me" or "stay here"
  press() {
    const G = this.G, P = G.player;
    if (this.modes.kind !== 'hostage' || !this.modes.live || P.dead || P.team !== ATTACK || !this.hears(P)) return;
    for (const h of G.rig.hands) h.buzz(.35, 40);
    G.snd.play('sel', null, { v: .6 });
    if (this.modes.hub) this.order(P.id); else G.match.tell(['g', 'order']); }
  hears(s) { const b = this.modes.hostage.body; return !!b && !b.dead && !!b.av && !!s && !!s.av && !s.dead && this.modes.hostage.free && s.av.hips.distanceTo(b.av.hips) < CALLING; }
  // the hub does what was asked: whoever gives the order leads him from now on; the one he follows already makes him wait
  order(id) {
    const H = this.modes.hostage, s = this.G.match.body(id);
    if (!this.modes.live || !s || s.team !== ATTACK || !this.hears(s)) return;
    if (H.state === STATE.FOLLOWING && this.leader === id) H.follow([STATE.HOLDING, H.killer, 1]); else { this.leader = id; H.follow([STATE.FOLLOWING, H.killer, 1]); } }

  update(dt) {
    const M = this.modes, H = M.hostage, G = this.G;
    if (M.kind !== 'hostage' || !M.hub || !M.live) return;
    H.search();
    const b = H.body;
    if (H.state !== STATE.BOUND || !b || !b.av) { this.progress = 0; return; }
    // somebody at his ropes? What everybody has in their hands comes with their pose, and '=hostage' is a hand on the ropes
    const s = M.alive(ATTACK).find(a => a.codes.includes('=' + ID) && a.av.hips.distanceTo(b.av.hips) < 1.9);
    if (s) {
      this.progress += dt / UNTIE;
      if ((this.busy -= dt) <= 0) { this.busy = .55; G.snd.play('wrap', b.av.hips, { v: 1, ref: 1.8 }); }
      if (this.progress >= 1) { this.progress = 0; this.leader = s.id; b.tied = false; H.found = true; H.follow([STATE.FOLLOWING, H.killer, 1]); }
    } else this.progress = Math.max(0, this.progress - dt); }

  // leading somebody costs a little speed
  slow(b) { return this.modes.live && this.leader === b.id && this.modes.hostage.state === STATE.FOLLOWING ? .92 : 1; }
  pack() { return [Math.round(this.progress * 100), this.leader || '']; }
  follow([progress, leader]) { this.progress = progress / 100; this.leader = leader || null; }
}
