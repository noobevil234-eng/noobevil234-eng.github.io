// WHAT COMES TO PICK SOMEBODY UP: an armoured van (on rail wheels in the subway), a helicopter with a rope, a rope through the ceiling, an evacuation gate.
// extraction.js decides when; this file only moves and sounds them. Each one is built from the parts in assets/rescue.glb.
//   show(on)        it is there this round, or it isn't
//   update(dt, k)   every frame; k is how far the countdown is, 0 to 1
//   leave(taken)    the round is over; taken: somebody has been picked up here
//   solids          boxes [x, y, z, x, y, z] that stop people and bullets while it stands there
import * as THREE from 'three';
import { geometryOf, material, clamp, lerp, rnd } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), Y = V(0, 1, 0);

export class Rescue {
  constructor(G, glb, tex) { this.G = G; this.tex = tex; this.geo = {}; this.pos = {}; glb.g.nodes.forEach(n => { if (n.mesh === undefined) return; this.geo[n.name] = geometryOf(glb, n.mesh); this.pos[n.name] = V(...(n.translation || [0, 0, 0])); }); }
  make(spec, zone) { return new KIND[spec.kind](this, spec, zone); }
}

class Prop {
  constructor(kit, spec, zone) {
    const G = this.G = kit.G, [x, z] = spec.at;
    this.kit = kit; this.spec = spec; this.zone = zone; this.t = rnd(9); this.loops = []; this.quiet = 0; this.gone = false; this.solids = [];
    this.root = new THREE.Group();
    this.root.position.set(x, G.world.floor(x, z, spec.y), z);
    this.root.rotation.y = spec.turn;
    this.mat = material(kit.tex);
    G.world.light(x, z, this.mat.uniforms.amb.value, this.root.position.y + .5);
    G.town.add(this.root); }
  // a part of it, where it sits in the model; lamp = a colour that shines by itself
  part(name, parent = this.root, lamp) { const m = new THREE.Mesh(this.kit.geo[name], lamp ? this.G.flat(lamp) : this.mat); m.position.copy(this.kit.pos[name]); m.name = name; parent.add(m); return m; }
  show(on) { this.on = on; this.gone = false; this.root.visible = on; if (!on) this.hush(); }
  leave() { this.gone = true; }
  // a sound that goes on as long as it is there
  hum(name, p, ref, roll) { if (this.quiet > 0) return null; const l = this.G.snd.around(name, p, ref, roll); if (l) this.loops.push(l); else this.quiet = 1; return l; }
  hush(t = .4) { for (const l of this.loops.splice(0)) l.stop(t); this.engine = null; }
  update(dt) { this.t += dt; this.quiet -= dt; }
  dispose() { this.hush(.1); this.root.removeFromParent(); this.mat.dispose(); }
}
const glow = (m, r, g, b) => m.material.uniforms.c.value.set(r, g, b);

// ---------- the van: its side door is open and faces the zone ----------
class Van extends Prop {
  constructor(kit, spec, zone) {
    super(kit, spec, zone);
    this.car = new THREE.Group(); this.root.add(this.car);
    this.part('Van', this.car);
    this.door = this.part('Van_Door', this.car); this.door0 = this.door.position.clone();
    this.part(spec.kind === 'rail' ? 'Van_Rail' : 'Van_Tyres');
    this.lamps = this.part('Van_Lamps', this.car, [.95, .86, .55]);
    this.beacon = this.part('Van_Beacon', this.car, [.9, .4, .05]);
    const [x, z] = spec.at, y = this.root.position.y;
    this.solids = [[x - 1.06, y, z - 2.62, x + 1.06, y + 2.45, z + 2.62]];
    this.slide = 1; }
  show(on) { super.show(on); this.slide = 1; }
  leave(taken) { super.leave(); this.taken = taken; this.G.snd.play('doorShut', a1.copy(this.root.position).setY(this.root.position.y + 1), { v: 1.3, ref: 4 }); }
  update(dt, k) {
    super.update(dt);
    if (!this.on) return;
    if (!this.engine) { this.engine = this.hum('engine', a1.copy(this.root.position).setY(this.root.position.y + .8), 2.4, 1.5); if (this.engine) this.engine.set(.42, .92, 1); }
    // the engine comes up while somebody gets in, and the whole car trembles a little
    const rev = this.gone ? 1 : k > 0 ? .45 : 0; this.rev = lerp(this.rev || 0, rev, Math.min(1, dt * 1.5));
    if (this.engine) this.engine.set(.42 + .35 * this.rev, .92 + .5 * this.rev, .2);
    this.slide = clamp(this.slide + (this.gone ? -dt * 1.6 : dt * 1.6), 0, 1);
    this.door.position.copy(this.door0); this.door.position.z -= 1.12 * this.slide; this.door.position.x += .07 * Math.min(1, this.slide * 4);
    this.car.position.y = Math.sin(this.t * 31) * .0016 * (1 + this.rev * 2); this.car.rotation.z = Math.sin(this.t * 27) * .0010 * (1 + this.rev * 2);
    const b = (this.t * 1.7) % 1; glow(this.beacon, b < .5 ? 1 : .16, b < .5 ? .50 : .07, b < .5 ? .06 : .01); }
}

// ---------- a rope with a loop at its lower end, swinging a little ----------
class Rope {
  constructor(p, top, bottom, parent) {
    const n = this.n = 14; this.top = top; this.bottom = bottom; this.t = rnd(9); this.u = V();
    const I = []; for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = i * 4 + s * 2; I.push(a, a + 1, a + 5, a, a + 5, a + 4); }
    const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array((n + 1) * 12); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { amb: p.mat.uniforms.amb, expo: p.mat.uniforms.expo, haze: p.mat.uniforms.haze, far: p.mat.uniforms.far }, side: THREE.DoubleSide, vertexShader: 'out float y; out float vF; uniform float far; void main(){ y = position.y; vec4 w = modelMatrix*vec4(position, 1.); vF = 1. - exp(-pow(distance(w.xyz, cameraPosition)/far, 1.35)); gl_Position = projectionMatrix*(viewMatrix*w); }', fragmentShader: 'precision highp float; in float y; in float vF; uniform vec3 amb, haze; uniform float expo; out vec4 o; void main(){ float k = step(.5, fract(y*14.)); o = vec4(mix(sqrt(mix(vec3(.10,.075,.045), vec3(.30,.235,.14), k)*(amb*.9 + .06)*expo), haze, vF), 1.); }' }));
    this.mesh.frustumCulled = false; parent.add(this.mesh); this.loop = p.part('Rope_Loop', parent); this.at(0, 0); }
  // where the loop hangs, counted from straight below the top
  at(x, z) { this.u.set(x, 0, z); const { n, P } = this; for (let i = 0; i <= n; i++) { const k = i / n, q = k * k * (1.35 - .35 * k), px = x * q + Math.sin(this.t * 1.9 + k * 5) * .02 * k * (1 - k) * 4, pz = z * q, y = this.top + (this.bottom - this.top) * k, w = .016, o = i * 12; P.set([px - w, y, pz, px + w, y, pz, px, y, pz - w, px, y, pz + w], o); } this.g.attributes.position.needsUpdate = true; this.loop.position.set(x, this.bottom, z); this.loop.rotation.set(-z * .25, this.t * .13, x * .25); }
  update(dt, swing) { this.t += dt; const t = this.t; this.at((Math.sin(t * .83) * .20 + Math.sin(t * 1.37) * .07) * swing, (Math.cos(t * .71) * .16 + Math.sin(t * 1.13) * .08) * swing); }
  dispose() { this.g.dispose(); this.mesh.material.dispose(); }
}

// ---------- the helicopter: it hangs above the roofs, too high to fly into ----------
class Heli extends Prop {
  constructor(kit, spec, zone) {
    super(kit, spec, zone);
    this.high = this.root.position.y + spec.high; this.ground = this.root.position.y;
    this.root.position.y = this.high;
    this.body = new THREE.Group(); this.root.add(this.body);
    this.part('Heli', this.body); this.rotor = this.part('Heli_Rotor', this.body); this.tail = this.part('Heli_Tail', this.body);
    this.lampL = this.part('Heli_Lamp_L', this.body, [.9, .05, .03]); this.lampR = this.part('Heli_Lamp_R', this.body, [.05, .9, .25]);
    this.mat.uniforms.amb.value.set(.62, .60, .50);
    this.rope = new Rope(this, -.95, this.ground + 1.02 - this.high, this.root); this.v = V(); this.off = V(); }
  show(on) { super.show(on); this.off.set(0, 0, 0); this.v.set(0, 0, 0); this.wait = 0; }
  leave(taken) { super.leave(); this.taken = taken; this.wait = taken ? 1.2 : .2; }
  update(dt) {
    super.update(dt);
    if (!this.on) return;
    if (!this.engine) { this.engine = this.hum('heli', a1.copy(this.root.position), 9, 1.15); if (this.engine) this.engine.set(.50, 1, 1.2); }
    this.rotor.rotation.y -= dt * 34; this.tail.rotation.x -= dt * 47;
    if (this.gone && (this.wait -= dt) < 0) { this.v.y = Math.min(7, this.v.y + dt * 2.2); this.v.z = Math.min(15, this.v.z + dt * (this.off.y > 3 ? 4.5 : .6)); this.off.addScaledVector(this.v, dt); if (this.off.y > 45) { this.root.visible = false; this.hush(1); this.on = false; return; } }
    const t = this.t, s = Math.sin(this.spec.turn), c = Math.cos(this.spec.turn), f = this.off.z, [x, z] = this.spec.at;
    this.root.position.set(x + Math.sin(t * .41) * .32 + s * f, this.high + Math.sin(t * .63) * .22 + this.off.y, z + Math.cos(t * .37) * .28 + c * f);
    this.body.rotation.set(Math.sin(t * .52) * .025 + Math.min(.22, this.v.z * .02), Math.sin(t * .23) * .05, Math.sin(t * .47) * .03);
    this.rope.update(dt, 1.5); if (this.engine) { this.engine.move(this.root.position); }
    const b = t % 1.3 < .12 ? 1 : .22; glow(this.lampL, .95 * b, .05 * b, .03 * b); glow(this.lampR, .05 * b, .95 * b, .25 * b);
    // the wind of its blades sweeps dust off the street
    const e = this.G.fx.eye; if (e && !this.gone && Math.hypot(e.x - x, e.z - z) < 26 && Math.random() < dt * 11) { const a = rnd(6.283), q = rnd(.8, 3.4), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (Math.hypot(e.x - px - Math.cos(a) * 1.5, e.z - pz - Math.sin(a) * 1.5) > 2.2) this.G.fx.add({ k: 'dust', x: px, y: this.ground + .1, z: pz, vx: Math.cos(a) * 3.4, vy: 0, vz: Math.sin(a) * 3.4, s: rnd(.5, 1), r: rnd(6.28), n: Math.floor(rnd(97)), u: PUFF[Math.floor(rnd(3))], life: rnd(.7, 1.3) }); } }
  dispose() { super.dispose(); this.rope.dispose(); }
}
const PUFF = [[0, 208, 40, 40], [41, 208, 40, 40], [82, 208, 40, 40]];

// ---------- a hatch in the ceiling with a rope: the way out of the subway ----------
class Hoist extends Prop {
  constructor(kit, spec, zone) {
    super(kit, spec, zone);
    const G = this.G, p = this.root.position, h = G.world.ray(a1.set(p.x, p.y + 1.6, p.z), Y, 12); this.up = h < 12 ? h + 1.6 : spec.high;
    this.top = this.part('Hoist'); this.top.position.y = this.up;
    this.lamp = this.part('Hoist_Lamp', this.top, [1, .93, .70]);
    this.rope = new Rope(this, this.up + .1, 1.02, this.root);
    // daylight falls down the shaft
    const cone = new THREE.CylinderGeometry(.42, 1.25, this.up - .02, 14, 1, true); this.shaft = new THREE.Mesh(cone, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'out vec2 q; out float e; void main(){ q = uv; vec4 v = modelViewMatrix*vec4(position, 1.); vec3 n = normalize(normalMatrix*normal); e = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix*v; }', fragmentShader: 'precision highp float; in vec2 q; in float e; out vec4 o; void main(){ float k = floor((.05 + .95*q.y)*e*e*12.)/12.; o = vec4(vec3(.17, .165, .125)*k, 1.); }' })); this.shaft.position.y = this.up / 2; this.shaft.renderOrder = 30; this.root.add(this.shaft); }
  leave(taken) { super.leave(); this.taken = taken; if (taken) this.G.snd.play('winch', a1.copy(this.root.position).setY(this.root.position.y + 2), { v: 1.2, ref: 3 }); }
  show(on) { super.show(on); this.rope.bottom = 1.02; }
  update(dt) { super.update(dt); if (!this.on) return; if (this.gone && this.taken) this.rope.bottom = Math.min(this.up - .5, this.rope.bottom + dt * .55); this.rope.update(dt, .35); }
  dispose() { super.dispose(); this.rope.dispose(); this.shaft.geometry.dispose(); this.shaft.material.dispose(); }
}

// ---------- the evacuation gate: it goes up in step with the countdown ----------
class Gate extends Prop {
  constructor(kit, spec, zone) {
    super(kit, spec, zone);
    const G = this.G, p = this.root.position, d = a1.set(-Math.sin(spec.turn), 0, -Math.cos(spec.turn)).clone(), t = G.world.ray(a2.set(p.x, p.y + 1.3, p.z), d, 6); if (t < 6) p.addScaledVector(d, t - .03);      // back against the wall
    this.part('Gate'); this.back = this.part('Gate_Back', this.root, [.74, .72, .58]); this.shut = this.part('Gate_Shutter'); this.lamps = this.part('Gate_Lamps', this.root, [.1, .8, .3]); this.y = 0; }
  show(on) { super.show(on); this.y = 0; this.moving = 0; }
  update(dt, k) {
    super.update(dt); if (!this.on) return;
    const want = this.gone ? this.taken ? 1 : 0 : k, was = this.y; this.y += clamp(want - this.y, -dt * .6, dt * .6);
    const go = Math.abs(this.y - was) > dt * .02; if (go && !this.engine) { this.engine = this.hum('gate', a1.copy(this.root.position).setY(this.root.position.y + 2), 2.6, 1.3); } if (this.engine) { this.engine.set(go ? .9 : 0, 1, .08); this.moving = go ? .6 : this.moving - dt; if (this.moving < 0) { this.hush(.1); } }
    this.shut.scale.y = Math.max(.06, 1 - this.y * .94); const b = this.t * (k > 0 ? 3 : 1) % 1 < .55 ? 1 : .25; glow(this.lamps, .10 * b, .85 * b, .32 * b); }
  leave(taken) { super.leave(); this.taken = taken; }
}
const KIND = { van: Van, rail: Van, heli: Heli, hoist: Hoist, gate: Gate };
