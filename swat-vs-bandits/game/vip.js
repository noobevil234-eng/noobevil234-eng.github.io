// VIP CONTROLLER: everything about the VIP in VIP Extraction.
//   who it is        one attacker is drawn at the start of each round, first of all somebody who has not had the job for the longest time
//   what he has      a heavy pistol, two smoke grenades and a thick vest. He can't take up rifles, shotguns or machine guns (see Player.may)
//   the aura         teammates close to him move a little faster
//   the flare        a button: his team sees at once where he is and that he wants cover
//   who sees him     his own team sees a gold outline of him through every wall. The others only see him the way they see everybody,
//                    or on their display while one of them has him in sight
// The hub decides who it is, what the vest catches and whether he has been spotted. Everybody else is told (pack / follow).
import * as THREE from 'three';
import { rnd } from './look.js';
import { ATTACK, DEFEND } from './sides.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), a3 = V();

export const AURA = 8, FASTER = 1.12;                                                   // metres; how much faster his teammates move in there
export const VEST = 150, CATCH = .65;                                                    // points of armour, and how much of a hit on the body it takes until it is used up
export const FLARE = 20, CALL = 8;                                                      // seconds between two flares; how long one can be seen
const SPOT = 3, SIGHT = 55, CONE = Math.cos(.72);                                       // spotted: seconds after the last look; how far; how wide a look is

export class VIPController {
  constructor(G, modes) {
    this.G = G;
    this.modes = modes;
    this.id = null;
    this.armour = 0;
    this.lost = false;                                                                  // dead: the round is over
    this.spotted = 0;                                                                   // seconds the defenders still know where he is
    this.history = new Map();                                                           // who has been the VIP, and in which round
    this.ready = 0;                                                                     // seconds until the next flare
    this.call = 0;                                                                      // seconds a flare can still be seen
    this.at = V();                                                                      // where it was fired
    this.look = 0;
    this.outline = new Outline(G);
  }
  // the person himself: you, another player or a computer player
  get body() { const b = this.id ? this.G.match.body(this.id) : null; return b && b === this.G.player && !b.playing ? null : b; }
  get alive() { const b = this.body; return !!b && !b.dead && !!b.av; }

  // ---------- who gets the job (the hub) ----------
  // everybody who attacks may be drawn. Whoever has waited longest goes first; among those who have never had it, real players go before computer players
  choose(round) {
    const G = this.G, P = G.player, list = [...G.actors.values()].filter(a => a.team === ATTACK);
    if (P.playing && P.team === ATTACK) list.push(P);
    const last = b => this.history.get(b.id) ?? (b.brain ? -1 : -2), least = Math.min(...list.map(last)), best = list.filter(b => last(b) === least);
    this.pick(best[Math.floor(rnd(best.length))], round);
  }
  // he has left the game in the middle of a round: somebody else who is still standing takes over
  replace(round) {
    const list = this.modes.alive(ATTACK), real = list.filter(b => !b.brain), l = real.length ? real : list;
    if (!l.length) { this.id = null; this.lost = true; return; }
    this.pick(l[Math.floor(rnd(l.length))], round);
    this.appear();
    if (this.id === this.G.player.id) this.G.player.nextRound(true, true);
  }
  pick(b, round) {
    this.strip();
    this.id = b ? b.id : null;
    this.armour = VEST;
    this.lost = false;
    this.spotted = 0;
    this.ready = this.call = 0;
    if (b) this.history.set(b.id, round);
  }

  // ---------- his looks and his things (everybody) ----------
  appear() {
    const b = this.body;
    this.call = 0;
    if (!b || b === this.G.player) return;                                              // your own things: Player.nextRound
    b.dressAs(4);
    if (b.brain) b.brain.sidearm();
  }
  // back into his own clothes
  strip() {
    this.outline.off();
    const b = this.body;
    if (b && b !== this.G.player) { b.dressAs(null); if (b.brain) b.brain.arm(); }
    this.id = null;
  }
  clear() { this.strip(); this.lost = false; this.call = this.spotted = 0; }

  // ---------- the vest (the hub) ----------
  absorb(amount, part) {
    if (part === 'head' || this.armour <= 0) return amount;
    const caught = Math.min(this.armour, amount * CATCH);
    this.armour -= caught;
    return amount - caught;
  }

  // ---------- the aura ----------
  // how much faster somebody moves right now
  boost(b) {
    const v = this.modes.live && this.alive ? this.body : null;
    if (!v || b === v || b.team !== ATTACK || !b.av) return 1;
    return Math.hypot(b.av.hips.x - v.av.hips.x, b.av.hips.z - v.av.hips.z) < AURA ? FASTER : 1;
  }

  // ---------- the flare ----------
  // you are the VIP and have pressed the button
  press() {
    const G = this.G, P = G.player;
    if (!this.modes.live || P.dead || this.ready > 0) { G.snd.play('sel', null, { v: .4, r: .7 }); return; }
    if (this.modes.hub) this.fire(P); else { this.ready = FLARE; G.match.tell(['g', 'flare']); }
  }
  // the hub fires it, and everybody is told where
  fire(b) {
    if (!b || !b.av || b.dead || this.ready > 0) return;
    const p = b.av.headJ;
    this.G.match.tell(['g', 'flare', Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100)]);
    this.show(p.x, p.y, p.z);
  }
  hear(e, from) {
    if (this.modes.hub) { if (from === this.id) this.fire(this.body); } else if (e.length > 4) this.show(e[2] / 100, e[3] / 100, e[4] / 100);
  }
  show(x, y, z) {
    const G = this.G;
    this.at.set(x, y + .4, z);
    this.ready = FLARE;
    this.call = CALL;
    if (!this.friend) return;                                                           // the other side notices nothing
    G.snd.play('flare', this.at, { v: 1.2, ref: 6 });
    for (let i = 0; i < 16; i++) G.fx.sparks(this.at, a1.set(0, 1, 0), a1, 1);
    if (G.player.playing) for (const h of G.rig.hands) h.buzz(.4, 60);
  }
  // are you on his side? (without a headset on, you watch both)
  get friend() { const P = this.G.player; return !P.playing || P.team === ATTACK; }

  // ---------- has one of the defenders got him in sight? (the hub, five times a second) ----------
  watch() {
    const G = this.G, v = this.body;
    if (!v || !v.av) return;
    for (const d of this.modes.alive(DEFEND)) {
      if (d.brain) { if (d.brain.target === v) this.spotted = SPOT; continue; }
      const eye = d.pose.head, to = a1.copy(v.av.neck).sub(eye), l = to.length();
      if (l > SIGHT) continue;
      a2.set(0, 0, -1).applyQuaternion(d.pose.hq);
      if (to.dot(a2) / Math.max(l, .01) < CONE) continue;
      if (G.world.sees(eye, a3.copy(v.av.neck)) && !G.smoke.between(eye, a3)) this.spotted = SPOT;
    }
  }

  update(dt) {
    const G = this.G, P = G.player;
    if (this.modes.kind !== 'vip') return;
    this.ready = Math.max(0, this.ready - dt);
    this.call = Math.max(0, this.call - dt);
    if (this.modes.hub) {
      this.spotted = Math.max(0, this.spotted - dt);
      if ((this.look -= dt) <= 0 && this.modes.live) { this.look = .2; this.watch(); }
      if (this.modes.live && this.id && !this.body && !this.lost) this.modes.gone(this.id);
    }
    if (this.call > 0 && this.friend && Math.random() < dt * 40) G.fx.sparks(this.at, a1.set(0, .4, 0), a1, 1);
    const b = this.body;
    if (b && b !== P && b.av && !b.dead && this.friend) this.outline.on(b.av); else this.outline.off();
  }

  pack() { return [this.id || '', Math.round(this.armour), this.spotted > 0 ? 1 : 0, this.lost ? 1 : 0]; }
  follow([id, armour, spotted, lost]) {
    if ((id || null) !== this.id) {
      this.strip();
      this.id = id || null;
      if (this.modes.live) { this.appear(); if (this.id === this.G.player.id) this.G.player.nextRound(true, true); }
    }
    this.armour = armour;
    this.spotted = spotted ? 1 : 0;
    this.lost = !!lost;
  }
}

// ---------- the gold line round him ----------
// Drawn in two goes that take no notice of walls: first his shape is marked in the stencil, without any colour;
// then a slightly fatter copy of him is drawn in gold everywhere but there, so only the rim is left.
const VERT = `precision highp float; in uvec4 joint; in vec4 weight; uniform mat4 B[JOINTS]; uniform float fat;
void main(){ mat4 m = weight.x*B[joint.x] + weight.y*B[joint.y] + weight.z*B[joint.z] + weight.w*B[joint.w]; vec4 w = m*vec4(position, 1.);
  float d = distance(w.xyz, cameraPosition); w.xyz += normalize(mat3(m)*normal)*fat*clamp(d*.12, .5, 5.); gl_Position = projectionMatrix*(viewMatrix*w); }`;
class Outline {
  constructor(G) { this.G = G; this.av = null; this.l = []; }
  on(av) {
    if (this.av === av) return;
    this.off();
    this.av = av;
    const skin = av.m.meshes.filter(m => !m.rigid);
    for (const m of skin) for (const rim of [false, true]) {
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, defines: { JOINTS: av.m.J }, vertexShader: VERT, fragmentShader: 'precision highp float; uniform vec3 c; out vec4 o; void main(){ o = vec4(c, 1.); }',
        uniforms: { B: { value: av.B }, fat: { value: rim ? .021 : 0 }, c: { value: V(1, .74, .18) } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, colorWrite: rim,
        stencilWrite: true, stencilRef: 1, stencilFunc: rim ? THREE.NotEqualStencilFunc : THREE.AlwaysStencilFunc, stencilZPass: rim ? THREE.KeepStencilOp : THREE.ReplaceStencilOp
      });
      const o = new THREE.Mesh(m.geo, mat);
      o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = rim ? 89 : 88;
      this.G.scene.add(o);
      this.l.push(o);
    }
  }
  off() { for (const o of this.l) { o.removeFromParent(); o.material.dispose(); } this.l = []; this.av = null; }
}
