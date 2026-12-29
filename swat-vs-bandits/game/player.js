// You: moving, holsters, picking things up, and doing every reload by hand.
import * as THREE from 'three';
import { clamp, lerp, rnd, pick } from './look.js';
import { Avatar } from './avatar.js';
import { M4, SMG, Shotgun, Drill, Bottle, Lighter, Mag, Shell, Part, Radio, ROUNDS, SLOTS, slotOf } from './items.js';
import { WORN, HANG, dress, hang, hold, pack, blank } from './actors.js';
import { UNDER } from './bots.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), a1 = V(), a2 = V(), a3 = V(), q1 = Q(), q2 = Q(), m1 = new THREE.Matrix4(), cm = (x, y, z) => V(x / 100, y / 100, z / 100);
const UNDER_R = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0))), turnBy = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const GUN = { m4: 1, smg: 1, shotgun: 1 };

export class Player {
  constructor(G) {
    this.G = G; this.rig = G.rig; this.id = 'me'; this.team = 0; this.hp = 100; this.dead = false; this.playing = false; this.safe = 0; this.yaw = 0; this.hip = null; this.back = null; this.loose = []; this.pose = blank((x, z) => G.world.floor(x, z)); this.vx = this.vz = 0; this.run = false; this.smooth = false; this.snap = 0; this.deadT = 0; this.flags = 0; this.hurtT = 0; this.gore = 0; this.bumps = 0;
    this.st = [0, 1].map(i => ({ i, item: null, role: null, vp: V(), vq: Q(), curl: .2, wiped: 0 })); this.radio = new Radio(G.bin); this.radio.root.matrixAutoUpdate = false; this.radioIn = null; this.group = new THREE.Group(); G.scene.add(this.group); this.group.add(this.radio.root); this.group.visible = false; this.back0 = V(); this.anchors = { hip: V(), back: V(), pouch: V(), radio: V() };
  }
  // ---------- your own body, without the head ----------
  setTeam(t) {
    this.team = t; if (this.av) { this.av.dispose(); } const G = this.G, look = t * 2 + (this.id.length % 2); this.look = look; const av = this.av = dress(new Avatar(G.models[look], { self: true }), G.bin); this.group.add(av.group); av.onStep = (p, sp) => { if (sp > .8) G.snd.play(sp > 3.6 ? 'run' : 'step', null, { v: clamp(sp * .09, .10, .36), lp: 5000 }); }; this.pouch = new THREE.Group(); av.wear(this.pouch, ...WORN.Pouch); this.pouchKind = '';
    // the wrist gauge: two bars that grow with the score
    const g = new THREE.Group(), arm = wristSpot(av.m); g.add(G.bin.mesh('Wrist_Gauge', av.skins)); this.bars = [0, 1].map(i => { const m = new THREE.Mesh(BAR, G.flat(i ? [.62, .10, .07] : [.12, .34, .66])); m.position.set(-.0215, .0148, i ? .0065 : -.0065); g.add(m); return m; }); av.wear(g, 'LeftLowerArm', arm); av.write();
  }
  enter(team) { this.playing = true; this.group.visible = true; this.setTeam(team); this.reset(); this.spawn(true); }
  reset() { for (const h of this.st) { if (h.item && h.item !== this.radio) h.item.dispose(); h.item = null; h.role = null; } for (const k of ['hip', 'back']) if (this[k]) { this[k].dispose(); this[k] = null; } for (const l of this.loose) l.it.dispose(); this.loose = []; this.radioIn = null; }
  newRound(team) { if (!this.playing) return; this.setTeam(team); this.reset(); this.spawn(true); }
  spawn(fresh) {
    const G = this.G, s = G.freeSpawn(this.team); this.dead = false; this.hp = 100; this.calm = 0; this.safe = 3; this.rig.ducked = false; this.rig.measure(0, fresh); this.rig.put(s[0], G.world.floor(s[0], s[1]), s[1], s[2]); this.px = this.rig.head.x; this.pz = this.rig.head.z; this.yaw = s[2]; this.vx = this.vz = 0; this.av.stand(); G.visor.clear(); G.visor.hurt = 0; this.gore = 0; for (const it of [this.hip, this.back, ...this.st.map(h => h.item)]) if (it && GUN[it.kind]) { if (it.mag) it.mag.n = ROUNDS[it.mag.type]; if (it.kind === 'm4' && it.mag) { it.chamber = true; it.locked = false; } if (it.kind === 'smg' && it.mag) it.cocked = true; if (it.kind === 'shotgun') { it.shell = 'live'; it.open = 0; it.latch = true; } } G.match.tell(['r', this.id, 0]); }
  bodies() { return this.G.bodies().filter(b => b !== this); }

  // ================================================================== moving
  move(dt) {
    const r = this.rig, W = this.G.world, [L, R] = r.hands, h = r.head; if (this.px === undefined) { this.px = h.x; this.pz = h.z; }
    // real steps count too, but your head can't go through a wall
    const o = { x: this.px, z: this.pz }; const jump = Math.hypot(h.x - o.x, h.z - o.z); if (jump > 1e-5) { const n = Math.ceil(jump / .12); for (let i = 0; i < n; i++) W.slide(o, (h.x - this.px) / n, (h.z - this.pz) / n); } r.pos.x += o.x - h.x; r.pos.z += o.z - h.z;
    if (L.sc && !L.was.sc) this.run = !this.run; const m = Math.hypot(L.sx, L.sy); let vx = 0, vz = 0; if (m > .15 && !this.dead) { const f = r.facing(), k = Math.min(1, (m - .15) / .75) / m, sp = (this.run ? 4.9 : 3.1) * (r.ducked ? .55 : 1) * (this.stun > 0 ? .3 : 1), x = L.sx * k, y = -L.sy * k; vx = (Math.sin(f) * y - Math.cos(f) * x) * sp; vz = (Math.cos(f) * y + Math.sin(f) * x) * sp; } else this.run = false;
    this.vx = lerp(this.vx, vx, Math.min(1, dt * 12)); this.vz = lerp(this.vz, vz, Math.min(1, dt * 12)); const p = { x: o.x, z: o.z }; if (Math.hypot(this.vx, this.vz) > .02) W.slide(p, this.vx * dt, this.vz * dt); r.pos.x += p.x - o.x; r.pos.z += p.z - o.z; this.px = p.x; this.pz = p.z; r.pos.y += (W.floor(p.x, p.z) - r.pos.y) * Math.min(1, dt * 12); r.place(0);
    // turning: clicks of 45 degrees, or press the right stick for a smooth turn
    if (R.sc && !R.was.sc) this.smooth = !this.smooth; if (this.smooth) { if (Math.abs(R.sx) > .2) r.spin(-R.sx * 2.5 * dt); } else if (Math.abs(R.sx) > .65) { if (!this.snap) { this.snap = 1; r.spin(-Math.sign(R.sx) * Math.PI / 4); } } else if (Math.abs(R.sx) < .35) this.snap = 0; if (R.sy > .8 && Math.abs(R.sx) < .5) r.ducked = true; else if (R.sy < -.8 && Math.abs(R.sx) < .5) r.ducked = false; if (this.stun > 0) this.stun -= dt;
    r.place(0); this.px = r.head.x; this.pz = r.head.z; const want = r.facing(), d = turnBy(this.yaw, want); this.yaw += clamp(Math.abs(d) - .38, 0, 4) * Math.sign(d) * Math.min(1, dt * 12) + d * Math.min(1, dt * 1.6);
  }

  // ================================================================== hands
  spots(name) { return this.anchors[name]; }
  place() { const av = this.av, at = (w, o) => { const [j, m] = w; m1.fromArray(av.B, av.m.id[j] * 16).multiply(m); return o.setFromMatrixPosition(m1); }; at(HANG.hip, this.anchors.hip); at(HANG.back, this.anchors.back); at(WORN.Pouch, this.anchors.pouch); at(WORN.Radio, this.anchors.radio); this.anchors.back.y += .07; }
  toGun(it, p, out) { return out.copy(p).applyMatrix4(m1.copy(it.root.matrixWorld).invert()); }

  // squeeze: take the nearest thing
  grab(i) {
    const G = this.G, h = this.rig.hands[i], me = this.st[i], ot = this.st[1 - i], o = ot.item, P = h.p; let best = 1, act = null; const try_ = (s, f) => { if (s < best) { best = s; act = f; } };
    if (o && o.aim) { const l = this.toGun(o, P, V()), hd = o.handle && o.handle(), mg = o.magSpot && o.magSpot(), sp = o.support && o.support(); if (hd) try_(l.distanceTo(hd) / .075 * .85, () => { me.role = { t: 'cock', it: o, z: l.z + (o.kind === 'm4' ? .07 * o.pull : 0), len: o.kind === 'm4' ? .07 : .084 }; }); if (mg) try_(l.distanceTo(mg) / .10, () => { me.role = { t: 'mag', it: o, l: mg.clone() }; }); if (sp) { let c; if (sp.a) { const k = clamp((l.z - sp.a.z) / (sp.b.z - sp.a.z), 0, 1); c = sp.a.clone().lerp(sp.b, k); } else c = sp.p.clone(); try_(l.distanceTo(c) / .15, () => { me.role = { t: 'support', it: o, l: c, sp, z: l.z, open: o.open || 0, k: 0 }; }); } }
    const A = this.anchors; if (!this.radioIn && this.radioIn !== 0) try_(P.distanceTo(A.radio) / .14, () => this.take(i, this.radio)); if (this.hip) try_(P.distanceTo(A.hip) / .20, () => { const it = this.hip; this.hip = null; this.take(i, it); }); if (this.back) try_(P.distanceTo(A.back) / .29, () => { const it = this.back; this.back = null; this.take(i, it); }); try_(P.distanceTo(A.pouch) / .19, () => { const it = this.ammo(o); if (it) this.take(i, it); });
    for (const s of G.spots) { if (s.gone > 0) continue; const d = s.near(P); try_(d / .10, () => { s.gone = 1.6; this.take(i, s.make()); }); } for (const l of this.loose) if (l.keep) try_(l.it.root.position.distanceTo(P) / .24, () => { this.loose.splice(this.loose.indexOf(l), 1); this.take(i, l.it); });
    if (act) { act(); h.buzz(.45, 25); if (me.role) G.snd.play('grab', null, { v: .22 }); return; }
    for (const c of G.match.corpses) { const g = c.av.grab(P, .20); if (g) { me.role = { t: 'drag', g }; h.buzz(.5, 40); G.snd.play('grab', null, { v: .3, r: .8 }); return; } }
  }
  // what the pouch on your left hip gives you depends on the gun you have
  ammo(o) { const g = [o, this.hip, this.back].find(x => x && GUN[x.kind]), k = g ? g.kind : this.team ? 'smg' : 'm4', B = this.G.bin; if (k === 'shotgun') return new Shell(B); const t = k === 'smg' ? 'SMG_Mag' : (g && (g.magType || g.cfg.Magazine)) || 'Mag_Polymer'; return new Mag(B, t, ROUNDS[t]); }
  take(i, it) { const me = this.st[i]; me.item = it; me.t = 0; it.hand = i; if (it === this.radio) { this.radioIn = this.st[i]; this.G.snd.play('radioOn', null, { v: .6 }); } else { it.root.matrixAutoUpdate = true; this.group.add(it.root); this.G.snd.play('grab', null, { v: .35 }); } this.rig.hands[i].buzz(.45, 25); }
  store(it) { const A = this.anchors, p = this.rig.hands[it.hand].p; if (!it.aim && !['bottle', 'lighter'].includes(it.kind)) return false; if (!this.hip && p.distanceTo(A.hip) < .23) this.hip = it; else if (!this.back && p.distanceTo(A.back) < .30) this.back = it; else return false; this.G.snd.play('latch', null, { v: .4 }); this.rig.hands[it.hand].buzz(.7, 45); return true; }
  // let go: into a holster, through the air, or down on the ground
  drop(i) {
    const me = this.st[i], h = this.rig.hands[i], G = this.G, r = me.role, it = me.item; me.role = null; if (r) { if (r.t === 'cock') { const was = r.it.pull; if (r.it.letGo()) { G.snd.play('boltHome', null, { v: .7 }); h.buzz(.8, 40); } else if (was > .1) G.snd.play('sel', null, { v: .3 }); } if (r.t === 'drag') { const v = h.v.clone(); r.g.q.o.addScaledVector(v, -1 / 72); r.g.av.letGo(r.g); } return; } if (!it) return; me.item = null; const ot = this.st[1 - i]; if (ot.role && ot.role.it === it) ot.role = null;
    if (it === this.radio) { this.radioIn = 0; this.radioT = 0; this.radioP = it.root.position.clone().setFromMatrixPosition(it.root.matrix); G.snd.play('radioOff', null, { v: .6 }); return; } if (this.store(it)) return; const v = h.v.clone(); if (it.kind === 'bottle' && v.length() > 1.1) { const p = V().setFromMatrixPosition(it.root.matrixWorld), lit = it.lit; it.dispose(); G.match.toss(this, p, v.multiplyScalar(1.25), lit); G.snd.play('whoosh', null, { v: .4 }); return; }
    this.fling(it, v, V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3))); }
  fling(it, v, w, keep) { it.root.matrixAutoUpdate = true; if (keep === undefined) keep = !!it.aim || it.kind === 'bottle' || it.kind === 'lighter'; this.loose.push({ it, v, w, t: 0, keep, hits: 0 }); }

  // buttons on the hand that holds the gun: A or X lets the magazine out (or the bolt home), B or Y switches single shots and automatic
  buttons(i) {
    const h = this.rig.hands[i], me = this.st[i], it = me.item, ot = this.st[1 - i], G = this.G; if (!it) return;
    if (h.a && !h.was.a) { if (it.kind === 'm4' || it.kind === 'smg') { if (it.kind === 'm4' && it.locked && it.mag && it.mag.n > 0) { it.release(); G.snd.play('boltHome', null, { v: .75 }); h.buzz(.8, 40); } else if (it.mag) { const m = new Mag(G.bin, it.mag.type, it.mag.n); it.magType = it.mag.type; it.mag = null; it.showMag(); G.snd.play(it.kind === 'm4' ? 'magOut' : 'smgOut', null, { v: .7 }); h.buzz(.6, 35); const w = m.root; a1.copy(it.well).applyMatrix4(it.root.matrixWorld); w.position.copy(a1); w.quaternion.copy(it.root.quaternion); this.group.add(w); if (ot.role && ot.role.t === 'mag' && ot.role.it === it) { ot.role = null; ot.item = m; m.hand = 1 - i; ot.t = 0; } else this.fling(m, a2.set(0, -1.2, 0).applyQuaternion(it.root.quaternion).clone().add(V(this.vx, 0, this.vz)), V(rnd(-2, 2), 0, rnd(-2, 2))); } } else if (it.kind === 'shotgun' && it.release()) { G.snd.play('latch', null, { v: .6 }); h.buzz(.6, 30); } }
    if (h.b && !h.was.b && it.kind === 'm4') { it.auto = !it.auto; G.snd.play('sel', null, { v: .6 }); h.buzz(.4, 20); }
  }

  // ================================================================== things that click together
  join() {
    const G = this.G; for (const i of [0, 1]) {
      const me = this.st[i], it = me.item, g = this.st[1 - i].item, h = this.rig.hands[i]; if (!it || !g) continue; const top = it.root.matrixWorld;
      if (it.kind === 'mag' && (g.kind === 'm4' || g.kind === 'smg') && !g.mag && (g.kind === 'smg') === (it.type === 'SMG_Mag')) { a1.setFromMatrixPosition(top); this.toGun(g, a1, a2).sub(g.well); a3.set(0, 1, 0).applyQuaternion(it.root.quaternion).applyQuaternion(q1.copy(g.root.quaternion).invert()); if (Math.hypot(a2.x, a2.z) < .060 && a2.y > -.10 && a2.y < .045 && a3.y > .55) { g.mag = { type: it.type, n: it.n }; g.magType = it.type; g.magIn = 0; g.showMag(); it.dispose(); me.item = null; me.role = { t: 'mag', it: g, l: g.magSpot() }; G.snd.play(g.kind === 'm4' ? 'magIn' : 'smgIn', null, { v: .8 }); h.buzz(.9, 50); this.rig.hands[1 - i].buzz(.6, 40); } }
      else if (it.kind === 'shell' && g.kind === 'shotgun' && !g.shell && g.open > .55) { a1.setFromMatrixPosition(top); this.toGun(g, a1, a2).sub(g.breech()); if (Math.hypot(a2.x, a2.y) < .055 && Math.abs(a2.z) < .085) { g.shell = 'live'; it.dispose(); me.item = null; G.snd.play('shellIn', null, { v: .8 }); h.buzz(.8, 45); } }
      else if (it.kind === 'part' && g.kind === 'm4') { a1.setFromMatrixPosition(top); this.toGun(g, a1, a2).sub(g.socket(it.name)); if (a2.length() < .075) { const old = g.fit(it.name); it.dispose(); me.item = null; G.snd.play('fit', null, { v: .9 }); h.buzz(1, 60); if (old) { const p = new Part(G.bin, old); this.group.add(p.root); p.root.position.copy(a1); p.root.quaternion.copy(g.root.quaternion); this.fling(p, V(rnd(-.4, .4), 1.0, rnd(-.4, .4)), V(rnd(-4, 4), rnd(-4, 4), 0)); } } }
      else if (it.kind === 'lighter' && g.kind === 'bottle' && it.on && !g.lit) { a1.copy(it.wick).applyMatrix4(top); a2.copy(g.wick).applyMatrix4(g.root.matrixWorld); if (a1.distanceTo(a2) < .115) { g.heat += this.dt; if (g.heat > .28) { g.lit = true; G.snd.play('ignite', null, { v: .8 }); h.buzz(.6, 60); } } else g.heat = 0; }
    }
  }

  // ================================================================== shooting
  trigger(i, dt) {
    const h = this.rig.hands[i], it = this.st[i].item, G = this.G; if (!it) return; const down = h.trig > .55, fresh = down && !it.down; it.down = h.trig > (it.down ? .38 : .55); it.trig = h.trig;
    if (it.kind === 'm4') { if (down && it.wait <= 0 && (fresh || it.auto && it.go)) { if (it.ready()) { this.bang(i, it); it.go = true; } else if (fresh) { G.snd.play('dry', null, { v: .7 }); it.go = false; } else it.go = false; } if (!down) it.go = false; }
    else if (it.kind === 'smg') { if (down && it.wait <= 0) { if (it.ready()) this.bang(i, it); else if (fresh) { G.snd.play(it.drop() ? 'smgShut' : 'dry', null, { v: .7 }); h.buzz(.4, 20); } } }
    else if (it.kind === 'shotgun') { if (fresh && it.wait <= 0) { if (it.ready()) this.bang(i, it); else G.snd.play('dry', null, { v: .7 }); } }
    else if (it.kind === 'lighter') { if (fresh) { it.on = !it.on; G.snd.play('zippo', null, { v: .8 }); if (it.on) { a1.copy(it.wick).applyMatrix4(it.root.matrixWorld); G.fx.sparks(a1, Y, Y, 6); } h.buzz(.3, 15); } }
    if (it.kind === 'drill') this.drill(i, it, dt);
  }
  bang(i, it) {
    const G = this.G, h = this.rig.hands[i], ot = this.st[1 - i], held = ot.role && ot.role.it === it, s = it.stats; let p = V().copy(it.muzzleAt).applyMatrix4(it.root.matrixWorld); const d = V(0, 0, 1).applyQuaternion(it.root.quaternion); if (!G.world.sees(this.rig.head, p)) { a1.copy(p).sub(this.rig.head); const l = a1.length(); a1.divideScalar(l); const t = G.world.ray(this.rig.head, a1, l); p = this.rig.head.clone().addScaledVector(a1, Math.max(.05, t - .06)); }
    G.match.fire(this, it.kind, p, d, s.quiet, 1, s.spread * (held ? 1 : 1.6)); it.shoot(); it.wait = it.kind === 'shotgun' ? .25 : 60 / s.rpm; const k = s.kick * (held ? 1 : 1.75) * (this.rig.ducked ? .85 : 1), K = it.kick; K.vr += 1.15 * k; K.vy += rnd(-.42, .42) * k; K.vz += .60 * Math.min(k, 2.6); h.buzz(clamp(.55 + s.kick * .16, 0, 1), it.kind === 'shotgun' ? 110 : 38); if (held) this.rig.hands[1 - i].buzz(clamp(.3 + s.kick * .12, 0, 1), it.kind === 'shotgun' ? 90 : 28);
    if (it.kind !== 'shotgun') { const port = it.kind === 'm4' ? cm(-2.6, 3.8, -1.0) : cm(-2.2, 8.8, 24), v = V(-rnd(1.9, 2.7), rnd(1.0, 1.8), -rnd(.1, .8)).applyQuaternion(it.root.quaternion); G.fx.casing(port.applyMatrix4(it.root.matrixWorld), v.add(V(this.vx, 0, this.vz)), it.kind === 'm4' ? 1 : .72); } }

  // ---------- the drill: hold the bit against somebody and it goes in ----------
  drill(i, it, dt) {
    const G = this.G, h = this.rig.hands[i], M = it.root.matrixWorld, tip = V().copy(it.tip).applyMatrix4(M), base = V().copy(it.chuckAt).applyMatrix4(M), d = tip.clone().sub(base).normalize(); it.load = 0; if (it.rpm > .05) h.buzz(.12 + .25 * it.rpm, 24); if (!this.motor && it.rpm > .02) this.motor = G.snd.motor(); it.gore = Math.max(0, it.gore - dt * .012);
    let who = null, hit = null; for (const b of [...this.bodies(), ...G.match.corpses]) { if (!b.av || !b.corpse && (b.dead || b.team === this.team)) continue; for (const f of [1, .6, .25]) { a1.copy(base).lerp(tip, f); const t = b.av.touch(a1, .008); if (t) { who = b; hit = t; break; } } if (who) break; }
    if (who) {
      it.load = 1; if (it.rpm > .28) {
        h.buzz(.65 + rnd(.35), 26); it.gore = Math.min(.92, it.gore + dt * .8); it.tick = (it.tick || 0) - dt; if (it.tick <= 0) {
          it.tick = .11; let e = null; const o = base.clone().addScaledVector(d, -.12), r = who.av.hit(o, d, .5); if (r && r.joint === hit.joint) e = o.addScaledVector(d, r.t); if (!e) { e = tip.clone(); } const ax = V().copy(hit.b).sub(hit.a), k = ax.lengthSq() > 1e-6 ? clamp(a1.copy(e).sub(hit.a).dot(ax) / ax.lengthSq(), 0, 1) : 0, n = V().copy(e).sub(a1.copy(hit.a).addScaledVector(ax, k)).normalize(); e.copy(a1).addScaledVector(n, hit.r * .97);
          if (who.corpse) { G.fx.hole(who.av, hit.joint, e, n); G.fx.blood(e, n, 5, 2, .5); who.av.shove(e, V(rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)), .8); this.splashed(e, 'drill'); if (Math.random() < .4) G.snd.play('wet', e, { v: .4, r: rnd(.9, 1.4) }); } else G.match.strike(this, who, hit.part === 'head' ? 9 : 6, hit, e, n, d, 'drill');
        } }
    } else if (it.rpm > .25) { const l = base.distanceTo(tip), t = G.world.ray(base, d, l); if (t < l) { it.load = 1; h.buzz(.5, 20); const p = base.clone().addScaledVector(d, t), n = G.world.tree.normal(V(), d.x, d.y, d.z); G.fx.sparks(p, n, d, 2); if (Math.random() < .2) G.fx.grit(p, n, 2); if (Math.random() < .03) G.fx.mark(p, n, 'bullet', .05); } }
    if (this.motor) this.motor.set(it.rpm, it.load, tip); }

  // ---------- blood on your face ----------
  splashed(p, weapon) { const r = this.rig, d = p.distanceTo(r.head), far = weapon === 'drill' ? 1.6 : weapon === 'shotgun' ? 3.0 : 2.1; if (d > far || weapon === 'fire' || weapon === 'bottle') return; a1.copy(p).sub(r.head).applyQuaternion(q1.copy(r.hq).invert()); const z = Math.max(.12, -a1.z), x = clamp(a1.x / z, -1.2, 1.2), y = clamp(a1.y / z, -1, 1); if (weapon === 'drill') { this.G.visor.specks(x, y, 4 + Math.round(5 * (1 - d / far))); if (Math.random() < .30) this.G.visor.splash(x + rnd(-.4, .4), y + rnd(-.3, .3), .22 + .35 * (1 - d / far)); } else { const k = (1 - d / far); this.G.visor.splash(x, y, (weapon === 'shotgun' ? .45 : .22) + k * (weapon === 'shotgun' ? .9 : .55)); this.G.visor.specks(x, y, 6); } this.gore = Math.min(.20, this.gore + .02); }
  hurtBy(s, part, dx, dz, weapon) {
    if (this.dead) return; const G = this.G, r = this.rig; this.calm = 0; this.hurtT = 1; const f = r.facing(), k = turnBy(f, Math.atan2(-dx, -dz)), x = clamp(-Math.tan(clamp(k, -1.05, 1.05)) * .75, -1.25, 1.25); if (weapon === 'fire') { G.visor.hurt = Math.max(G.visor.hurt, .5); } else { G.visor.splash(x, part === 'head' ? rnd(.1, .6) : rnd(-.7, .2), weapon === 'shotgun' ? .8 : weapon === 'drill' ? .55 : part === 'head' ? .8 : .42); G.visor.specks(x, 0, 6); } for (const h of r.hands) h.buzz(.9, 70); if (weapon === 'drill') this.stun = .4; G.snd.play('flesh', null, { v: .8 }); if (weapon !== 'fire' || Math.random() < .3) G.snd.play('hurt', null, { v: .55 }); this.gore = Math.min(.22, this.gore + .03); }
  die(s, push, weapon) {
    if (this.dead) return; const G = this.G; this.dead = true; this.hp = 0; this.deadT = 0; for (const i of [0, 1]) { const me = this.st[i]; if (me.role) this.drop(i); const it = me.item; me.item = null; if (it) { if (it === this.radio) this.radioIn = null; else if ((it.aim || it.kind === 'bottle' || it.kind === 'lighter') && !this.hip) this.hip = it; else if (it.aim && !this.back) this.back = it; else it.dispose(); } } if (this.motor) { this.motor.stop(); this.motor = null; } G.visor.splash(0, 0, 1.3); const av = G.takeBody(this.look); av.stand(); G.world.light(this.px, this.pz, av.amb); av.live(this.pose, .02); G.match.lay(av, push); for (const h of this.rig.hands) h.buzz(1, 220); }

  // ================================================================== every frame
  update(dt) {
    if (!this.playing) return; this.dt = dt; const G = this.G, r = this.rig, S = this.st; r.measure(dt); if (this.safe > 0) this.safe -= dt;
    if (this.dead) { this.deadT += dt; G.visor.dark = clamp(this.deadT / .45, 0, 1) * .97; r.place(dt); if (this.deadT > 4.4 && !G.match.phase) this.spawn(false); this.hearts(dt); this.group.visible = false; r.latch(); return; } this.group.visible = true; G.visor.dark = Math.max(0, G.visor.dark - dt * 1.6);
    r.place(dt); this.move(dt); for (const i of [0, 1]) { const h = r.hands[i]; h.gripped = h.grip > (h.was.grip ? .35 : .55); if (h.gripped && !h.was.grip && !S[i].item && !S[i].role) this.grab(i); if (!h.gripped && h.was.grip) this.drop(i); }
    for (const i of [0, 1]) this.buttons(i); G.world.light(r.head.x, r.head.z, a1); const am = a1.clone(); this.av.amb.copy(am); this.radio.amb.copy(am);
    // guns first: where they point decides where the other hand goes
    for (const i of [0, 1]) { const it = S[i].item; if (it) { S[i].t += dt; this.wield(i, it, dt); } } this.join(); for (const i of [0, 1]) { this.roles(i, dt); this.trigger(i, dt); }
    for (const it of [S[0].item, S[1].item, this.hip, this.back]) if (it) { it.amb.copy(am); it.update(dt); } if (this.motor && !S.some(h => h.item && h.item.kind === 'drill')) { this.motor.stop(); this.motor = null; }
    for (const i of [0, 1]) this.show(i, dt); const P = this.pose; P.head.copy(r.head); P.hq.copy(r.hq); P.yaw = this.yaw; P.vx = this.vx; P.vz = this.vz; for (const [k, i] of [['L', 0], ['R', 1]]) { P[k].p.copy(S[i].vp); P[k].q.copy(S[i].vq); P[k].g = S[i].curl; } this.av.live(P, dt); this.av.skin.uniforms.gore.value = this.gore; this.gore = Math.max(0, this.gore - dt * .002); this.place(); this.carry(dt); this.flying(dt); this.wipe(); this.hearts(dt); this.gauge(); r.latch();
  }
  // where a held thing is this frame
  wield(i, it, dt) {
    const h = this.rig.hands[i], root = it.root, ot = this.st[1 - i], r = ot.role; if (it === this.radio) { hold({ root, p: it.p, turn: it.turn }, h.p, h.fr); root.updateMatrixWorld(true); return; }
    if (!it.aim) { root.quaternion.copy(h.fr); root.position.copy(h.p).sub(a1.copy(it.p).applyQuaternion(h.fr)); if (it.kind === 'lighter' && it.on) this.G.fx.flame(a1.copy(it.wick).applyMatrix4(root.matrixWorld), .055); if (it.kind === 'bottle' && it.lit) { this.G.fx.flame(a1.copy(it.wick).applyMatrix4(root.matrixWorld), .15); } root.updateMatrixWorld(true); return; }
    q2.copy(h.aim); if (r && r.it === it && (r.t === 'support' || r.t === 'mag')) { const o = this.rig.hands[1 - i]; r.k = Math.min(1, (r.k || 0) + dt * 7); const loc = r.sp && r.sp.slides ? a3.copy(it.support().p) : a3.copy(r.l); a1.copy(loc).sub(it.p).normalize().applyQuaternion(q2); a2.copy(o.p).sub(h.p); const far = a2.length(); if (far > .05) { q1.setFromUnitVectors(a1, a2.divideScalar(far)); const ang = 2 * Math.acos(clamp(Math.abs(q1.w), 0, 1)); if (ang < 1.15) q2.premultiply(q1.slerp(Q0, 1 - r.k)); else if (r.k >= 1) { ot.role = null; } } }
    const K = it.kick, w = S0(this.st[i].t); q2.multiply(q1.setFromAxisAngle(X, -K.r)).multiply(q1.setFromAxisAngle(Y, K.y)); if (w < 1 && it.lastQ) q2.copy(it.lastQ.clone().slerp(q2, w)); root.quaternion.copy(q2); root.position.copy(h.p).sub(a1.copy(it.p).applyQuaternion(q2)).addScaledVector(a2.set(0, 0, -1).applyQuaternion(q2), K.z); root.updateMatrixWorld(true); }
  // the other hand: pulling handles, sliding the barrel, dragging a body
  roles(i, dt) {
    const me = this.st[i], r = me.role, h = this.rig.hands[i], G = this.G; if (!r) return; if (r.t === 'drag') { r.g.at.copy(h.p); return; } const it = r.it; if (this.st[1 - i].item !== it) { me.role = null; return; } const l = this.toGun(it, h.p, V());
    if (r.t === 'cock') { const e = it.setPull(clamp((r.z - l.z) / r.len, 0, 1)); if (e) { G.snd.play(it.kind === 'm4' ? 'boltBack' : 'smgBolt', null, { v: .75 }); h.buzz(.9, 45); if (e === 'eject') G.fx.casing(cm(-2.6, 3.8, -1).applyMatrix4(it.root.matrixWorld), V(-1.6, 1.2, -.3).applyQuaternion(it.root.quaternion), 1); } if (l.length() > .75) this.drop(i); }
    else if (r.sp && r.sp.slides && (!it.latch || it.open > 0)) { const e = it.slide(r.open + (l.z - r.z) / .17); if (e === 'eject') { const s = new Shell(G.bin); this.group.add(s.root); s.root.position.copy(it.breech().applyMatrix4(it.root.matrixWorld)); s.root.quaternion.copy(it.root.quaternion); this.fling(s, V(-.7, 1.1, -.6).applyQuaternion(it.root.quaternion), V(rnd(-9, 9), rnd(-4, 4), rnd(-9, 9))); G.snd.play('slideOpen', null, { v: .6 }); h.buzz(.6, 30); } else if (e === 'shut') { G.snd.play('slideShut', null, { v: .8 }); h.buzz(1, 50); r.z = l.z; r.open = 0; } else if (e === 'stop') { G.snd.play('sel', null, { v: .6, r: .7 }); h.buzz(.5, 25); } } else if (r.sp && r.sp.slides) { r.z = l.z; r.open = it.open; } }
  // how your hands look
  show(i, dt) {
    const me = this.st[i], h = this.rig.hands[i], it = me.item, r = me.role, k = Math.min(1, dt * 26); let c = clamp(.12 + h.grip * .75, 0, .9); if (it && it !== this.radio) { const g = it.root.quaternion; me.vp.copy(it.p).applyMatrix4(it.root.matrixWorld); me.vq.copy(g); if (it.aim) me.vq.multiply(q1.setFromAxisAngle(X, it.tilt)); else me.vq.copy(h.fr); c = it.kind === 'shell' ? .7 : 1; } else if (it) { me.vp.copy(h.p); me.vq.copy(h.fr); c = .95; }
    else if (r && r.it && r.it.root) { const g = r.it.root; if (r.t === 'cock') { const hd = r.it.handle(); me.vp.copy(hd).applyMatrix4(g.matrixWorld).addScaledVector(a1.set(0, 0, -1).applyQuaternion(h.fr), .055); me.vq.copy(h.fr); c = .8; } else { const loc = r.sp && r.sp.slides ? r.it.support().p : r.l; me.vp.copy(loc).applyMatrix4(g.matrixWorld); me.vq.copy(g.quaternion); if (r.t === 'support' && !r.sp.grip) me.vq.multiply(i ? UNDER_R : UNDER); c = .85; if (me.vp.distanceTo(h.p) > .30 && !(r.k < 1)) this.drop(i); } } else { me.vp.copy(h.p); me.vq.copy(h.fr); } me.curl += (c - me.curl) * k; if (it) it.lastQ = (it.lastQ || Q()).copy(it.root.quaternion); }
  // what hangs on you
  carry(dt) {
    for (const [it, k] of [[this.hip, 'hip'], [this.back, 'back']]) if (it) { if (it.root.parent !== this.group) this.group.add(it.root); hang(it, this.av, k); it.root.matrix.decompose(it.root.position, it.root.quaternion, a1); it.lastQ = null; it.trig = 0; it.down = false; if (it.kind === 'bottle') it.lit = false; if (it.kind === 'lighter') it.on = false; }
    const R = this.radio, G = this.G; if (!this.radioIn) { const [j, m] = WORN.Radio; m1.fromArray(this.av.B, this.av.m.id[j] * 16).multiply(m); if (this.radioIn === 0) { this.radioT += dt * 5; a1.setFromMatrixPosition(m1).lerp(this.radioP, clamp(1 - this.radioT, 0, 1)); m1.setPosition(a1); if (this.radioT >= 1) { this.radioIn = null; G.snd.play('sel', null, { v: .3 }); } } R.root.matrix.copy(m1); R.root.matrixWorldNeedsUpdate = true; } const live = !!this.radioIn; if (live) R.light(1, .10, .05); else if (G.radioTalk) R.light(.15, 1, .2); else R.light(.10, .14, .08); R.amb.copy(this.av.amb);
    // spare magazines or shells showing in the pouch
    const g = [this.st[0].item, this.st[1].item, this.hip, this.back].find(x => x && GUN[x.kind]), kind = g ? (g.kind === 'm4' ? g.magType || g.cfg.Magazine : g.kind === 'smg' ? 'SMG_Mag' : 'Shotgun_Shell') : this.team ? 'SMG_Mag' : 'Mag_Polymer'; if (kind !== this.pouchKind) { this.pouchKind = kind; this.pouch.clear(); for (const x of kind === 'Shotgun_Shell' ? [-4.4, -1.5, 1.5, 4.4] : [-3, 3]) { const m = G.bin.mesh(kind, this.av.skins); if (kind === 'Shotgun_Shell') { m.rotation.x = -Math.PI / 2; m.position.copy(cm(x, 1.2, 0)); } else { m.rotation.set(0, Math.PI / 2, Math.PI); m.position.copy(cm(x, kind === 'SMG_Mag' ? -12.5 : -13.5, 0)); } this.pouch.add(m); } } }
  // dropped things fall, and your guns come back to an empty holster
  flying(dt) { const G = this.G, W = G.world; for (let i = this.loose.length - 1; i >= 0; i--) { const l = this.loose[i], o = l.it.root; l.t += dt; if (l.keep && l.t > .9 && (!this.hip || !this.back)) { this.loose.splice(i, 1); if (!this.hip) this.hip = l.it; else this.back = l.it; G.snd.play('latch', null, { v: .3 }); continue; } if (l.t > (l.keep ? 25 : 8)) { this.loose.splice(i, 1); l.it.dispose(); continue; } if (l.hits < 5) { l.v.y -= 9.8 * dt; o.position.addScaledVector(l.v, dt); q1.setFromAxisAngle(a1.copy(l.w).normalize(), l.w.length() * dt); o.quaternion.premultiply(q1); const f = W.floor(o.position.x, o.position.z) + .03; if (o.position.y < f) { o.position.y = f; if (l.hits === 0) G.snd.play(l.it.kind === 'shell' ? 'case' : 'drop', o.position, { v: .7 }); l.hits++; l.v.y *= -.25; l.v.x *= .5; l.v.z *= .5; l.w.multiplyScalar(.4); } } W.light(o.position.x, o.position.z, l.it.amb); l.it.update(dt); } }
  // rub your hand across your face and the blood comes off
  wipe() { const V_ = this.G.visor; if (V_.amount <= 0) return; q1.copy(this.rig.hq).invert(); for (const i of [0, 1]) { const h = this.rig.hands[i]; a1.copy(this.st[i].vp).sub(this.rig.head).applyQuaternion(q1); const n = V_.wipe(i, a1); this.st[i].wiped += n; if (this.st[i].wiped > 90) { this.st[i].wiped = 0; h.buzz(.28, 22); this.G.snd.play('wipe', null, { v: .7 }); this.gore = Math.min(.24, this.gore + .004); } } }
  hearts(dt) { const V_ = this.G.visor, low = this.dead ? 0 : clamp(1 - this.hp / 55, 0, 1); this.hurtT = Math.max(0, this.hurtT - dt * 2.2); V_.hurt += (Math.max(low * .85, this.hurtT * .55) - V_.hurt) * Math.min(1, dt * 7); this.G.snd.hush(this.dead ? .85 : low * .6); this.beat = (this.beat || 0) - dt * (1 + low); if (low > .15 && this.beat <= 0) { this.beat = .95; this.G.snd.play('heart', null, { v: .9 * low, wob: .01 }); } }
  gauge() { this.bars.forEach((b, i) => { const k = this.G.match.score[i] / 50; b.scale.x = Math.max(.001, k); b.visible = k > 0; }); }
  // for everybody else
  wire() { const c = this.st.map(h => h.item ? h.item.code() : ''); return pack(this.pose, (this.dead ? 1 : 0) | (this.radioIn ? 2 : 0), [c[0], c[1], this.hip ? this.hip.code() : '', this.back ? this.back.code() : '']); }
}
// where a watch sits on this sleeve: feel for the surface from above, then lie flat on it
const spots = new Map();
function wristSpot(model) {
  if (spots.has(model)) return spots.get(model); const e = model.rest[model.id.LeftLowerArm], h = model.rest[model.id.LeftHand], u = V().copy(h).sub(e), L = u.length(); u.divideScalar(L); const w = V(0, 1, 0).addScaledVector(u, -u.y).normalize(), z = V().crossVectors(u, w), geo = model.meshes.find(m => m.name === 'Body').geo, P = geo.attributes.position, I = geo.index.array, c = V().copy(e).addScaledVector(u, L * .74), tri = []; for (let i = 0; i < I.length; i += 3) { const t = [0, 1, 2].map(k => V().fromBufferAttribute(P, I[i + k])); if (t.some(p => p.distanceTo(c) < .13)) tri.push(t); }
  const ray = new THREE.Ray(), hit = V(), top = (x, k) => { ray.origin.copy(c).addScaledVector(u, x).addScaledVector(z, k).addScaledVector(w, .16); ray.direction.copy(w).negate(); let b = 9; for (const t of tri) if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) b = Math.min(b, hit.distanceTo(ray.origin)); return b > 1 ? 0 : .16 - b; }, row = x => Math.max(top(x, -.008), top(x, 0), top(x, .008)), a = row(-.024), b = row(.024), m = row(0), tilt = Math.atan2(b - a, .048), up = Math.max((a + b) / 2, m) - .0005, x = V().copy(u).multiplyScalar(Math.cos(tilt)).addScaledVector(w, Math.sin(tilt)), y = V().crossVectors(z, x).normalize();
  const M = new THREE.Matrix4().makeBasis(x, y, z).setPosition(c.addScaledVector(w, up)); spots.set(model, M); return M; }
const Q0 = Q(), S0 = t => { t = clamp(t / .14, 0, 1); return t * t * (3 - 2 * t); };
const BAR = new THREE.BoxGeometry(.043, .0012, .0085); BAR.translate(.0215, 0, 0);
