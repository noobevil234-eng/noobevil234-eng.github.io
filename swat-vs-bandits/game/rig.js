// Your real head and hands. In a headset they come from WebXR; without one (and in tests) from a pretend pair of hands.
import * as THREE from 'three';
import { clamp } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Y = V(0, 1, 0), t = V(), q = Q(), M = new THREE.Matrix4();
const USED = [0, 1, 3, 4, 5, 6];                    // trigger, grip, stick press, A/X, B/Y, thumb rest
const FLIP = Q().setFromAxisAngle(Y, Math.PI), GRIP = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0)));   // controller spaces -> a hand frame: z forwards, y thumb side, x left

class Hand {
  constructor(i) { this.i = i; this.lp = V(i ? .22 : -.22, 1.05, -.32); this.la = Q(); this.lf = Q(); this.p = V(); this.aim = Q(); this.fr = Q(); this.v = V(); this.past = []; this.grip = this.trig = this.sx = this.sy = 0; this.a = this.b = this.sc = false; this.was = { grip: false, a: false, b: false, trig: false, sc: false }; this.ok = false; this.pad = null; }
  buzz(k = .5, ms = 30) { try { const p = this.pad; if (!p) return; const h = p.hapticActuators && p.hapticActuators[0]; if (h && h.pulse) h.pulse(clamp(k, 0, 1), ms); else if (p.vibrationActuator) p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k, 0, 1) }); } catch (_) { } }
}
export class Rig {
  constructor(renderer, camera, scene) { this.r = renderer; this.cam = camera; this.group = new THREE.Group(); this.group.add(camera); scene.add(this.group); this.pos = V(); this.yaw = 0; this.lift = 0; this.low = 0; this.stand = 0; this.kept = []; this.tops = []; this.keptT = 0; this.lh = V(0, 1.6, 0); this.lq = Q(); this.head = V(0, 1.6, 0); this.hq = Q(); this.hands = [new Hand(0), new Hand(1)]; this.sim = null; this.turn = Q(); }
  read(frame) {
    if (this.sim) { const s = this.sim; this.lh.copy(s.head.p); this.lq.copy(s.head.q); this.hands.forEach((h, i) => { const o = s.hands[i]; h.lp.copy(o.p); h.la.copy(o.q); h.lf.copy(o.f || o.q); for (const k of ['grip', 'trig', 'a', 'b', 'sx', 'sy', 'sc', 'menu']) h[k] = o[k] || 0; h.ok = true; h.pad = o.pad || null; }); return true; }
    if (!frame) return false; const ref = this.r.xr.getReferenceSpace(); if (!ref) return false; const v = frame.getViewerPose(ref); if (!v) return false; const p = v.transform.position, o = v.transform.orientation; this.lh.set(p.x, p.y, p.z); this.lq.set(o.x, o.y, o.z, o.w); for (const h of this.hands) h.ok = false;
    // the three-lines button: any button the game does not use, on any controller or other input the headset reports, counts as the menu button
    this.menu = false; for (const s of frame.session.inputSources) if (s.gamepad && s.handedness !== 'left' && s.handedness !== 'right' && s.gamepad.buttons.some(x => x && x.pressed)) this.menu = true;
    // thumb: on the stick, a button or the thumb rest; rest: a finger lying on the trigger
    const now = performance.now(); for (const s of frame.session.inputSources) { if (!s.gripSpace || !s.gamepad || (s.handedness !== 'left' && s.handedness !== 'right')) continue; const h = this.hands[s.handedness === 'right' ? 1 : 0], g = frame.getPose(s.gripSpace, ref), r = frame.getPose(s.targetRaySpace, ref); h.pad = s.gamepad; const b = s.gamepad.buttons, x = s.gamepad.axes, val = i => b[i] ? Math.max(b[i].value, b[i].pressed ? 1 : 0) : 0; h.trig = val(0); h.grip = val(1); h.sc = !!(b[3] && b[3].pressed); h.a = !!(b[4] && b[4].pressed); h.b = !!(b[5] && b[5].pressed); h.menu = b.some((x, i) => x && x.pressed && !USED.includes(i)); h.sx = x[2] || x[0] || 0; h.sy = x[3] || x[1] || 0; const tch = i => !!(b[i] && (b[i].touched || b[i].pressed)); h.thumb = tch(3) || tch(4) || tch(5) || tch(6); h.rest = tch(0); if (!g || !r) continue; h.ok = true; h.lp.copy(g.transform.position); const a = g.transform.orientation, e = r.transform.orientation; h.lf.set(a.x, a.y, a.z, a.w).multiply(GRIP); h.la.set(e.x, e.y, e.z, e.w).multiply(FLIP); h.seen = now; }
    for (const h of this.hands) if (!h.ok && now - (h.seen ?? -1e9) > 350) this.hang(h, now - (h.seen ?? -1e9) > 1500 && frame.session.visibilityState !== 'visible-blurred');
    return true;
  }
  // A controller that is out of sight, asleep on the table, or not there at all: its hand hangs down beside you, instead of staying where it was seen last. gone: and lets go (but not while the headset's own menu is open)
  hang(h, gone) {
    const a = this.facing(this.lq), s = h.i ? -1 : 1, F = V(Math.sin(a), 0, Math.cos(a)), p = V(F.z, 0, -F.x).multiplyScalar(.25 * s).addScaledVector(F, .05).add(this.lh); p.y -= .74; if (h.lp.distanceTo(p) > 1.2) h.lp.copy(p); else h.lp.lerp(p, .12);
    const z = V(F.x * .12, -1, F.z * .12).normalize(), x = V().crossVectors(F, z).normalize(); q.setFromRotationMatrix(M.makeBasis(x, V().crossVectors(z, x), z)); h.lf.slerp(q, .2); h.la.copy(h.lf); if (gone) { h.grip = h.trig = h.sx = h.sy = 0; h.a = h.b = h.sc = h.menu = h.thumb = h.rest = false; } }
  // How tall you are decides how much you are lifted, so all players stand eye to eye (also when sitting down). The only way to duck is to really duck.
  // Only a height you keep for most of a second counts as standing, so jumping changes nothing.
  measure(dt, fresh) {
    const h = this.lh.y, K = this.kept; if (fresh || !this.stand) { this.stand = clamp(h, .7, 2.1); K.length = this.tops.length = this.keptT = 0; }
    this.keptT -= dt; if (this.keptT <= 0) { this.keptT += .1; K.push(h); if (K.length > 8) K.shift(); const held = Math.min(...K), T = this.tops; if (K.length > 7) { T.push(held); if (T.length > 300) T.shift(); } }
    const held = K.length > 7 ? Math.min(h, ...K) : 0; if (held > this.stand + .004) this.stand = Math.min(2.1, this.stand + (held - this.stand) * Math.min(1, dt * 3));
    // ducking: 0 is upright, 1 is a good crouch. On the way down the lift fades, so everybody's hands reach the ground
    const r = h / this.stand; this.low = clamp((.90 - r) / .25, 0, 1); this.lift = (1.66 - this.stand) * clamp((r - .5) / .42, 0, 1);
  }
  // a new life: if you have been sitting down for the last half minute, that is your standing height from now on
  again() { if (this.tops.length > 250) this.stand = clamp(Math.max(...this.tops), .7, 2.1); this.measure(0); }
  place(dt) {
    this.turn.setFromAxisAngle(Y, this.yaw); const up = this.lift, put = (l, o) => o.copy(l).applyQuaternion(this.turn).add(this.pos).add(t.set(0, up, 0)); put(this.lh, this.head); this.hq.copy(this.turn).multiply(this.lq);
    for (const h of this.hands) { q.copy(h.p); const px = h.p.x, py = h.p.y, pz = h.p.z; put(h.lp, h.p); h.aim.copy(this.turn).multiply(h.la); h.fr.copy(this.turn).multiply(h.lf); if (dt > 0) { h.past.push([h.p.x - px, h.p.y - py, h.p.z - pz, dt]); if (h.past.length > 6) h.past.shift(); let x = 0, y = 0, z = 0, d = 0; for (const e of h.past) { x += e[0]; y += e[1]; z += e[2]; d += e[3]; } h.v.set(x / d, y / d, z / d); } }
    this.group.position.set(this.pos.x, this.pos.y + up, this.pos.z); this.group.quaternion.copy(this.turn); if (this.sim) { this.cam.position.copy(this.lh); this.cam.quaternion.copy(this.lq); }
  }
  // which way you face, also when you look at your feet; the angle of (sin, cos)
  facing(quat = this.hq) { const f = t.set(0, 0, -1).applyQuaternion(quat), k = -f.y; const x = f.x, z = f.z; const u = V(0, 1, 0).applyQuaternion(quat); return Math.atan2(x * (1 - Math.abs(k) * .5) + u.x * k, z * (1 - Math.abs(k) * .5) + u.z * k); }
  put(x, y, z, face) { const a = this.facing(this.lq); this.yaw = face - a; this.turn.setFromAxisAngle(Y, this.yaw); t.set(this.lh.x, 0, this.lh.z).applyQuaternion(this.turn); this.pos.set(x - t.x, y, z - t.z); this.place(0); for (const h of this.hands) h.past.length = 0; }
  spin(a) { const x = this.head.x, z = this.head.z; this.yaw += a; this.turn.setFromAxisAngle(Y, this.yaw); t.set(this.lh.x, 0, this.lh.z).applyQuaternion(this.turn); this.pos.x = x - t.x; this.pos.z = z - t.z; for (const h of this.hands) h.past.length = 0; }
  latch() { for (const h of this.hands) { h.was.grip = h.gripped; h.was.a = h.a; h.was.b = h.b; h.was.trig = h.trig > .5; h.was.sc = h.sc; } }
}
