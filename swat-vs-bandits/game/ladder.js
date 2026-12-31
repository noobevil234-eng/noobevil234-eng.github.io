// The iron ladders in the shafts under the city's manholes: the short way between the street and the tunnels.
//
//   Down: walk up to the open hole and keep pushing the stick towards it. Up: walk into the niche below and push towards the rungs.
//   On the ladder pushing the stick forwards takes you where you look: down if you look down, otherwise up. Pulling it back does the opposite.
//   Or do it by hand: grip a rung, pull yourself along it, grip the next one. Over the street the two rails go on as a hoop to hold on to.
//   Nobody falls off. At the top you step out onto the street by yourself.
//
// Everybody moves his own body; the others see it because they get his head and hands anyway, so nothing about ladders goes over the net.
// Where they are stands in the map's level file: ladders: [{ at: [x, z] the middle of the shaft, s: [x, z] which way the rungs are from there, y: [floor below, street],
// lo, hi: the junctions of the road map in front of its two ends }]
import * as THREE from 'three';
import { clamp } from './look.js';
import { rungs } from './actors.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), HALF = .48, OUT = .405;                 // half the width of a shaft; from its middle to the rungs
const PACE = 1.75, STEP = .29, FIRST = .28, TOLL = 5;                                                             // metres a second; from rung to rung; the lowest one; what a ladder costs a computer player who looks for the shortest way, on top of its length

export class Ladders {
  constructor(G) { this.G = G; this.l = []; const o = {}; rungs.at = (x, y, z) => { const l = this.l.length ? this.in(x, z, y) : null; if (!l) return null; o.y = clamp(y - 1.62, l.y0, l.y1); o.x = l.sx; o.z = l.sz; o.y0 = l.y0; return o; }; }
  get on() { return this.l.length > 0; }
  // another map
  move(place) {
    const N = place.world.nav; this.l = (place.level.ladders || []).map((q, i) => ({ i, x: q.at[0], z: q.at[1], sx: q.s[0], sz: q.s[1], y0: q.y[0], y1: q.y[1], lo: q.lo, hi: q.hi, foot: N.p[q.lo], top: N.p[q.hi] })); if (this.l.length) N.toll = new Map(this.l.map(l => [l.lo, TOLL])); }
  // the shaft somebody is in: x, y, z of his head
  in(x, z, y) { for (const l of this.l) if (Math.abs(x - l.x) < HALF && Math.abs(z - l.z) < HALF && y > l.y0 + 1.9 && y < l.y1 + 1.55) return l; return null; }
  click(l, y, own) { this.G.snd.play('ironHit', own ? null : a1.set(l.x + l.sx * OUT, y + .3, l.z + l.sz * OUT).clone(), own ? { v: .10, lp: 1900, r: .8 + Math.random() * .2 } : { v: .28, ref: 1.2, roll: 1.5, lp: 2400, r: .8 + Math.random() * .2 }); }

  // ================================================================== you
  // Called before you walk. vx, vz: where the stick wants to take you, in metres a second. True: you are on a ladder, and that is all the moving there is
  you(P, vx, vz, dt) {
    const r = P.rig, h = r.head, pull = [0, 1].map(i => P.st[i].role).filter(q => q && q.t === 'rung').pop(); let R = P.rung; if (P.heldBy || P.tied > 0 || P.away || P.st.some(h => h.role && h.role.t === 'hold')) { P.rung = null; return false; }                                                          // with somebody in your grip you stay where you are
    if (!R) {
      const push = Math.hypot(vx, vz); let on = pull ? pull.l : null, dir = 0; if (!on && push > .9) for (const l of this.l) { const dx = l.x - h.x, dz = l.z - h.z, d = Math.hypot(dx, dz); if (d > 1.15) continue; const f = r.pos.y; if (Math.abs(f - l.y1) < .35 && d > .3 && (dx * vx + dz * vz) / (d * push) > .72) { on = l; dir = -1; } else if (Math.abs(f - l.y0) < .35 && d < .62 && (l.sx * vx + l.sz * vz) / push > .6) { on = l; dir = 1; } }
      if (!on) return false; R = P.rung = { l: on, dir, y: r.pos.y, n: 0, out: null, in: 0 }; P.vx = P.vz = 0; this.click(on, r.pos.y, true); for (const q of r.hands) q.buzz(.3, 25); }
    const l = R.l; R.in += dt; if (R.out) {                                                       // out on the street: a step aside
      const dx = R.out[0] - h.x, dz = R.out[1] - h.z, d = Math.hypot(dx, dz), s = Math.min(d, 2.6 * dt); if (d > .02) { r.pos.x += dx / d * s; r.pos.z += dz / d * s; } r.pos.y += (l.y1 - r.pos.y) * Math.min(1, dt * 10); r.place(0); P.px = r.head.x; P.pz = r.head.z; P.lx = P.lz = 0; if (d < .06) { r.pos.y = l.y1; P.rung = null; } return true; }
    // your head may lean about a little in the shaft, the rest of you comes along
    const dx = l.x - l.sx * .03 - h.x, dz = l.z - l.sz * .03 - h.z, d = Math.hypot(dx, dz), far = Math.max(0, d - .10), s = Math.min(far, 2.2 * dt); if (far > 0) { r.pos.x += dx / d * s; r.pos.z += dz / d * s; }
    const L = this.G.prefs.sticks(r.hands)[0], m = Math.hypot(L.sx, L.sy); let v = 0; if (pull) { const q = pull.hand, w = pull.y + pull.o - q.p.y; r.pos.y += clamp(w, -2.6 * dt, 2.6 * dt); } else if (m > .15) { if (!R.dir) R.dir = 0; v = (R.dir || -L.sy / m * (a1.set(0, 0, -1).applyQuaternion(r.hq).y < -.42 ? -1 : 1)) * Math.min(1, (m - .15) / .6) * PACE; } else R.dir = 0;                    // dir: the push that brought you here goes on doing what it did until you let go of the stick
    if (d < .55) r.pos.y += v * dt; r.pos.y = clamp(r.pos.y, l.y0, l.y1 + .02); if (r.pos.y < l.y1 - .8) R.low = true; if (Math.abs(r.pos.y - R.y) > STEP) { R.y = r.pos.y; this.click(l, r.pos.y, true); if (!pull) r.hands[R.n++ % 2].buzz(.18, 18); }
    r.place(0); P.px = r.head.x; P.pz = r.head.z; P.lx = P.lz = 0;
    if (r.pos.y >= l.y1 - .06 && v > 0 || pull && R.in > .5 && r.pos.y >= l.y1 - .34 && R.low) { R.out = this.exit(l, vx, vz); for (const i of [0, 1]) if (P.st[i].role && P.st[i].role.t === 'rung') P.drop(i); } else if (r.pos.y <= l.y0 + .01 && v < 0) P.rung = null; return true; }
  // which side of the hole to step out on: where you push, if there is room, otherwise where the road map says
  exit(l, vx, vz) { const W = this.G.world, m = Math.hypot(vx, vz); let best = [l.top[0], l.top[1]], bs = .8; if (m > .5) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = l.x + x * 1.02, b = l.z + z * 1.02, k = (x * vx + z * vz) / m; if (k > bs && Math.abs(W.at(a, b, l.y1) - l.y1) < .25) { bs = k; best = [a, b]; } } return best; }
  // a hand that closes near a rung
  rung(p) { for (const l of this.l) { const dx = p.x - l.x, dz = p.z - l.z, u = dx * l.sx + dz * l.sz, w = dx * -l.sz + dz * l.sx; if (Math.abs(u - OUT) > .17 || Math.abs(w) > .34 || p.y < l.y0 + .1 || p.y > l.y1 + 1.05) continue; if (p.y > l.y1 - .06) { const c = p.y > l.y1 + .80 ? clamp(w, -.12, .12) : w < 0 ? -.21 : .21, at = V(l.x + l.sx * OUT - l.sz * c, Math.min(p.y, l.y1 + .92), l.z + l.sz * OUT + l.sx * c), d = at.distanceTo(p); return d < .16 ? { l, at, y: at.y, d } : null; } const n = Math.round((p.y - l.y0 - FIRST) / STEP), y = clamp(l.y0 + FIRST + n * STEP, l.y0 + FIRST, l.y1 - .12), c = clamp(w, -.15, .15), at = V(l.x + l.sx * OUT - l.sz * c, y, l.z + l.sz * OUT + l.sx * c), d = at.distanceTo(p); return d < .22 ? { l, at, y, d } : null; } return null; }
  hold(P, i, g) { const h = P.rig.hands[i]; P.st[i].role = { t: 'rung', l: g.l, at: g.at, y: g.y, o: h.p.y - g.y, hand: h }; this.click(g.l, g.y, true); }
  // still in reach?
  keep(P, i, r) { const h = P.rig.hands[i]; if (Math.hypot(h.p.x - r.at.x, h.p.z - r.at.z) > .55) P.drop(i); }

  // ================================================================== computer players
  // b: something with x, y, z that walks from junction to junction; p: the one it is heading for. True while it climbs
  bot(b, p, dt) {
    let R = b.rung; if (!R) { if (!p) return false; for (const l of this.l) { const up = p === l.top && b.y < l.y0 + 1, down = p === l.foot && b.y > l.y1 - 1; if (!up && !down) continue; const s = up ? l.foot : l.top; if (Math.hypot(b.x - s[0], b.z - s[1]) > .75) continue; R = b.rung = { l, up, y: b.y, path: b.path }; break; } if (!R) return false; }
    const l = R.l, to = (x, z, v) => { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), s = Math.min(d, v * dt); if (d > 1e-4) { b.x += dx / d * s; b.z += dz / d * s; } return d - s; }; b.stuck = 0; b.vx = b.vz = 0; const goal = R.up ? l.y1 : l.y0;
    if (Math.abs(b.y - goal) > .02) { const off = to(l.x - l.sx * .06, l.z - l.sz * .06, 2.2); if (off < .30) b.y += clamp(goal - b.y, -PACE * dt, PACE * dt); if (Math.abs(b.y - R.y) > STEP * 1.02) { R.y = b.y; this.click(l, b.y, false); } return true; }
    b.y = goal; const e = R.up ? l.top : l.foot; if (to(e[0], e[1], 2.4) < .06) { b.rung = null; if (b.path !== R.path && b.goal) b.go(...b.goal); } return true; }                                  // somebody gave him another way to go while he was in the shaft: look for it again from here
}
