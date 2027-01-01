// The fight itself: shots, wounds, deaths, the score, who is on which side, and what is played next.
// phase 0: the fight. 1: somebody has won. 2: everybody is in the station, talking and voting.
// The hub keeps the truth; everyone else asks it.
import * as THREE from 'three';
import { clamp, lerp, rnd, pick, mulberry } from './look.js';
import { Actor, pack } from './actors.js';
import { Brain } from './bots.js';
import { MAPS, MODES } from './choices.js';
import { ATTIC } from './loot.js';
import { TIED, shackle } from './grips.js';
import { REACH, CHANCE, BEHIND } from './orders.js';
import { end } from './knife.js';
import { DOSE } from './needle.js';
import { clean } from './profile.js';
import { ROLES, question, may, deviceId, KICK, MUTE, LOOK_NAMES, LOOK_AT } from './staff.js';
import { SHOW } from './puke.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), a3 = V(), r3 = v => Math.round(v * 1000), r2 = v => Math.round(v * 100);
export const GOAL = 50, SIDE = 10, LEAST = 4;                                                      // kills to win; players per side once the computer has filled up the gaps
export const CHEER = 8, TALK = 120, REVEAL = 4;                                         // seconds: the winners' moment, then talking and voting in the station, then showing what comes next
const ORDER = ['down', 'drop', 'hands'], KINDS = ['m4', 'smg', 'shotgun', 'lmg', 'pistol', 'carbine'], WEAPONS = ['m4', 'smg', 'shotgun', 'drill', 'fire', 'bottle', 'lmg', 'bomb', 'pistol', 'knife', 'carbine', 'thing'];
const HURT = { m4: { head: 88, body: 27, arm: 18, leg: 19 }, smg: { head: 66, body: 23, arm: 15, leg: 16 }, shotgun: { head: 26, body: 16, arm: 9, leg: 10 }, lmg: { head: 92, body: 36, arm: 24, leg: 25 }, pistol: { head: 105, body: 44, arm: 26, leg: 28 }, carbine: { head: 125, body: 48, arm: 28, leg: 30 } };

export class Match {
  constructor(G) { this.G = G; this.score = [0, 0]; this.phase = 0; this.clock = 0; this.hub = true; this.net = null; this.corpses = []; this.nextBot = 1; this.cap = null; this.out = new Set(); this.fillT = 0; this.winner = -1; this.bottles = []; this.time = 0; this.map = this.mode = 0; this.votes = new Map(); this.choice = null; this.odd = 0; this.sure = false; this.serial = 0; this.asked = false; this.names = new Map(); this.nameT = 0; this.roles = new Map(); this.asking = new Map(); this.later = new Map(); this.devs = new Map(); this.wants = new Map(); this.looks = new Map(); this.kicks = new Map(); this.mutes = new Map(); this.muted = new Set(); this.dev = deviceId(); this.bans = new Map(); this.askedBan = new Map(); }      // bans: headsets this hub sent away as banned lately; askedBan: when it last asked the database about one
  // ---------- talking to everybody ----------
  tell(ev, except) { if (!this.net) return; if (this.hub) this.net.cast(ev, except); else this.net.send(ev); }
  body(id) { const p = this.G.player; return p && p.id === id ? p : this.G.actors.get(id); }

  // ---------- shooting ----------
  fire(s, kind, p, d, quiet, mul = 1, spread) { const seed = Math.floor(rnd(1e6)), sp = spread ?? (kind === 'm4' ? .004 : kind === 'smg' ? .012 : .030); this.tell(['s', s.id, KINDS.indexOf(kind), r3(p.x), r3(p.y), r3(p.z), r3(d.x), r3(d.y), r3(d.z), quiet ? 1 : 0, seed, r3(sp)]); this.shot(s, kind, p, d, quiet, seed, sp, mul); }
  // everybody plays the same shot; only the shooter's own copy does damage (mul > 0)
  shot(s, kind, p, d, quiet, seed, spread, mul) {
    const G = this.G, own = s === G.player, R = mulberry(seed), n = kind === 'shotgun' ? 9 : 1, big = kind === 'shotgun' ? 1.5 : kind === 'lmg' ? 1.3 : kind === 'smg' ? .8 : 1; G.fx.muzzle(p, d, big, quiet); const far = p.distanceTo(G.snd.ear), at = own ? null : p; G.snd.play(quiet ? 'quiet' : kind === 'm4' ? 'rifle' : kind, at, { v: own ? (quiet ? .6 : .85) : quiet ? .8 : 1.5, ref: quiet ? 1.6 : 7, roll: 1.0, wob: .025 }); if (!quiet && this.hub) for (const b of G.actors.values()) if (b.brain && G.modes.foe(s, b) && Math.hypot(b.brain.x - p.x, b.brain.z - p.z, (b.brain.y + 1.3 - p.y) * 2) < 38) b.brain.heard = [p.x, p.z, p.y - 1.1];
    const hurt = new Map(), side = a1.set(d.z, 0, -d.x).normalize().clone(), up = V().crossVectors(d, side).normalize(); for (let i = 0; i < n; i++) {
      const an = R() * 6.2832, q = Math.sqrt(R()) * spread, o = V().copy(d).addScaledVector(side, Math.cos(an) * q).addScaledVector(up, Math.sin(an) * q).normalize(); let t = G.world.ray(p, o, 140), hit = null; const wall = t < 140 ? G.world.tree.normal(V(), o.x, o.y, o.z) : null, loose = G.world.tree.loose, leaf = G.world.tree.door;
      for (const b of [...G.bodies(), ...this.corpses]) { if (b === s || !b.av || !b.corpse && (b.dead || b.team > 1 && s.brain || !G.modes.foe(s, b) && !(b.heldBy && G.modes.foe(s, b.heldBy)) || s.brain && G.modes.mixed && !G.modes.wants(s, b))) continue; const h = b.av.hit(p, o, t); if (h && h.t < t) { t = h.t; hit = [b, h]; } }
      const e = p.clone().addScaledVector(o, t), cloth = G.world.through(p, o, t, (u, v) => { const q = p.clone().addScaledVector(o, u), f = v.normal(V(), o.x, o.y, o.z); G.fx.mark(q, f, 'bullet', rnd(.035, .05)); if (i < 2) G.fx.grit(q, f, 1); }); if (i % 3 === 0) G.fx.tracer(p, e); if (hit) { const [b, h] = hit; if (i < 2) G.player.struck(b); if (b.corpse) { b.av.shove(e, o, kind === 'shotgun' ? 2.2 : 3); G.fx.blood(e, o, 5, 2.4, .5); G.fx.behind(e, o, 2, 1); G.fx.wound(b.av, h.joint, e, o.clone().negate()); if (i < 2) G.snd.play('flesh', e, { v: .5 }); continue; } if (mul > 0) { const k = hurt.get(b) || { d: 0, h, e, o, n: 0 }; k.d += HURT[kind][h.part] * mul * Math.pow(.93, cloth) * (kind === 'shotgun' ? clamp(1.5 - t / 16, .25, 1) : clamp(1.15 - t / 130, .6, 1)); k.n++; if (h.part === 'head') { k.h = h; k.e = e; k.o = o; } hurt.set(b, k); } }
      else if (wall) { if (leaf && mul > 0) G.doors.shot(leaf, e); if (!loose) G.fx.mark(e, wall, 'bullet', rnd(.05, .075)); G.fx.grit(e, wall, i < 3 ? 5 : 2); if (Math.random() < .5) G.fx.sparks(e, wall, o, 3); if (i < 2 && e.distanceTo(G.snd.ear) < 22) G.snd.play('wall', e, { v: .7 }); if (i === 0 && kind !== 'shotgun' && Math.random() < .14) G.snd.play('ric', e, { v: .6, ref: 2.5 }); }
      if (!own && i === 0 && G.player && !hit) { const v = a2.copy(G.snd.ear).sub(p), c = clamp(v.dot(o), 0, t), m = a3.copy(p).addScaledVector(o, c).distanceTo(G.snd.ear); if (m < 1.6 && c > 3) G.snd.play('zip', a3.clone(), { v: .9 }); }
    } for (const [b, k] of hurt) this.strike(s, b, Math.round(k.d), k.h, k.e, k.o.clone().negate(), k.o, kind);
  }
  // somebody has been hit: show it here at once, then let the hub count it
  strike(s, v, dmg, h, p, n, dir, weapon) {
    if (this.phase || v.safe > 0 || this.G.modes.calm) return; const lp = v.av.toSkin(h.joint, p, V()), ln = V().copy(n); this.show(s, v, h.part, h.joint, p, n, dir, weapon); if (v === this.G.player && !this.hub) return; const e = ['h', s.id, v.id, dmg, h.part, h.joint, r3(lp.x), r3(lp.y), r3(lp.z), r2(ln.x), r2(ln.y), r2(ln.z), r2(dir.x), r2(dir.y), r2(dir.z), WEAPONS.indexOf(weapon)]; if (this.hub) this.judge(e, s.id); else this.net && this.net.send(e); }
  // blood, sound and flinching where the wound is
  show(s, v, part, joint, p, n, dir, weapon) {
    const G = this.G, me = v === G.player; if (weapon === 'drill') { G.fx.hole(v.av, joint, p, n); G.fx.blood(p, n, 7, 2.6, .5); if (Math.random() < .3) G.fx.behind(p, n, 2.2, 1); if (Math.random() < .5) G.snd.play('wet', p, { v: .5, r: rnd(.9, 1.4), ref: 2 }); v.stun = .5; v.av.flinch(a1.set(rnd(-1, 1), 0, rnd(-1, 1)), 'head', .7); }
    else if (weapon === 'fire') { if (!me) v.av.flinch(a1.set(rnd(-1, 1), 0, rnd(-1, 1)), 'body', .5); }
    else if (weapon === 'thing') { if (!me) { v.stun = Math.max(v.stun || 0, .8); G.snd.play('blow', p, { v: 1.1, ref: 2.6 }); if (part === 'head') { G.fx.blood(p, dir, 5, 1.8, .5); G.fx.wound(v.av, joint, p, n); } if (Math.random() < .7) G.snd.play('hurt', p, { v: .9, ref: 2.4, r: rnd(.86, 1.06) }); } v.av.flinch(dir, part, 1.8); }
    else if (weapon === 'knife') { if (!me) { for (let i = 0; i < 3; i++) G.fx.wound(v.av, joint, a1.copy(p).addScaledVector(dir, (i - 1) * .035).clone(), n); if (Math.random() < .6) G.snd.play('hurt', p, { v: .9, ref: 2.4, r: rnd(.86, 1.08) }); } G.fx.blood(p, dir, 12, 3, .4); G.fx.blood(p, n, 6, 1.8, .6); if (Math.random() < .6) G.fx.behind(p, dir, 2.4, 2); G.snd.play('slice', p, { v: 1, ref: 2.2 }); v.av.flinch(dir, part, 1.2); }
    else { const k = weapon === 'shotgun' || weapon === 'bomb' ? 2 : 1; if (!me) { G.fx.wound(v.av, joint, p, n); if (k > 1) for (let i = 0; i < 3; i++) G.fx.wound(v.av, joint, a1.copy(p).add(a2.set(rnd(-.08, .08), rnd(-.1, .1), rnd(-.08, .08))).clone(), n); } G.fx.blood(p, dir, 9 * k, 3.4, .45); G.fx.blood(p, n, 6 * k, 2, .6); G.fx.behind(p, dir, 3.4, part === 'head' ? 4 : 2 * k); G.snd.play('flesh', p, { v: .9, ref: 2.4 }); if (part === 'head') { G.snd.play('wet', p, { v: .7, ref: 2 }); if (v.team === 0) G.snd.play('helmet', p, { v: .6, ref: 3 }); } else if (!me && Math.random() < .3) G.snd.play('hurt', p, { v: .7, ref: 2, r: rnd(.86, 1.06) }); v.av.flinch(dir, part, k); }
    if (s === G.player && G.player) G.player.splashed(p, weapon); }

  // ---------- the hub's side ----------
  judge(e, from) {
    const [, sid, vid, dmg, part, joint, , , , , , , dx, , dz, w] = e, s = this.body(sid), v = this.body(vid); if (!v || v.dead || this.phase || v.safe > 0 || !s || this.G.modes.calm) return; const own = s !== v && !this.G.modes.foe(s, v); if (own && !(v.heldBy && this.G.modes.foe(v, v.heldBy))) return; const O = this.G.modes, loss = O.on ? O.damage(s, v, clamp(+dmg || 0, 0, 200), part, WEAPONS[w]) : clamp(+dmg || 0, 0, 200); if (!(loss > 0)) return; v.hp = Math.max(0, v.hp - loss * (own ? .5 : 1) * (v.brain && v.brain.code[0] === 'd' ? .5 : 1)); v.calm = 0; const out = ['w', vid, sid, v.hp, ...e.slice(4)]; this.tell(out); if (v.brain && v.team < 2 && !v.brain.target && WEAPONS[w] !== 'bomb' && (dx || dz)) { v.brain.want = 1; v.brain.lastT = 6; v.brain.last = [s.av.hips.x, s.av.hips.z, s.av.hips.y - .6]; v.brain.yaw = Math.atan2(s.av.hips.x - v.brain.x, s.av.hips.z - v.brain.z) + rnd(-.3, .3); } if (v === this.G.player) v.hurtBy(s, part, dx / 100, dz / 100, WEAPONS[w]);
    if (v.hp <= 0) { const side = own ? 1 - v.team : s.team; if (s !== v && !O.on) this.score[side]++; const n = this.number(), b = v.brain, load = b ? (b.g && b.g.mag ? clamp(b.ammo / b.g.mag, 0, 1) : 1) : rnd(.35, 1), codes = b ? ['', b.unarmed ? '' : b.code, '', ''] : [...v.codes]; this.tell(['k', vid, sid, w, dx, dz, part === 'head' ? 1 : 0, n, r2(load), ...codes, r2(v.av.hips.x), r2(v.av.hips.z)]); this.die(v, s, dx / 100, dz / 100, WEAPONS[w], n, load, codes); if (O.on) O.killed(v, s); else if (this.score[side] >= GOAL) this.finish(side); } }
  // the next number for a body, or for a gun that somebody let go of
  number() { return this.serial = this.serial % 50000 + 1; }
  // the blast of a bomb: the hub's own judgement
  blast(s, v, dmg, p, dir) { const j = v.av.m.id.Chest, l = v.av.toSkin(j, p, V()), n = dir.clone().negate(); this.show(s, v, 'body', j, p, n, dir, 'bomb'); this.judge(['h', s.id, v.id, dmg, 'body', j, r3(l.x), r3(l.y), r3(l.z), r2(n.x), r2(n.y), r2(n.z), r2(dir.x), r2(dir.y), r2(dir.z), WEAPONS.indexOf('bomb')], s.id); }
  // ---------- bandages: winding one on gives a good part of your health back. side: which arm or leg, or 2: a shot from the health needle ----------
  patch(s, v, side) { if (this.hub) this.mend(s, v, side); else if (this.net) this.net.send(['p', s.id, v.id, side]); }
  mend(s, v, side) { const t = this.time, shot = side === 2; if (!s || !v || s.dead || v.dead || s !== v && !this.G.modes.pal(s, v) || !(v.hp > 0) || t - ((shot ? v.shotT : s.mendT) ?? -9) < .7 || !s.av || !v.av || s.av.hips.distanceTo(v.av.hips) > 2.6) return; if (shot) v.shotT = t; else s.mendT = t; v.hp = Math.min(100, v.hp + (shot ? DOSE : 60)); this.tell(['p', s.id, v.id, side]); this.bound(s, v, side); }
  bound(s, v, side) { const G = this.G; if (side === 2) { if (v === G.player) G.player.soothed(); if (s !== G.player && v.av) G.snd.play('inject', v.av.hips, { v: 1, ref: .9 }); return; } if (v === G.player) G.player.bound(side); else if (v.brain) v.wraps |= 1 << side; if (s !== G.player && v.av) G.snd.play('tear', v.av.palm[side ? 1 : 0], { v: .9 }); }
  finish(team) { this.tell(['e', 1, team]); this.won(team); }
  won(team) { const P = this.G.player, pr = this.G.profile; if (this.phase !== 1 && P && P.playing && pr) { pr.count('matches'); if (!this.G.modes.script && team === P.team) pr.count('wins'); }
    this.phase = 1; this.clock = CHEER; this.winner = team; this.G.finale(team); }

  // ---------- between two rounds: off to the station ----------
  gather() { this.tell(['e', 2]); this.arrive(); }
  arrive() {
    const G = this.G; this.phase = 2; this.clock = TALK; G.modes.stop(); this.votes.clear(); this.choice = null; this.sweep(); for (const a of G.actors.values()) { if (a.dead) this.revive(a); a.hp = 100; if (a.brain) a.brain.settle(); } G.hall.fresh(); G.visor.dark = 1; if (G.player.playing) G.player.newRound(G.player.team); }
  // nothing from the last round stays behind: bodies, bottles, dropped guns, fires, the bomb
  sweep() { const G = this.G; for (const c of [...this.corpses]) this.bury(c); G.loot.clear(); G.knives.clear(); G.smoke.clear(); if (G.modes.own && G.modes.own.things) G.modes.own.things.clear(); for (const b of this.bottles.splice(0)) { b.it.root.removeFromParent(); b.it.dispose(); } for (const f of G.fx.fires.splice(0)) if (f.snd) f.snd.stop(); G.fx.wipe(); G.strike.reset(); G.lifts.reset(); }
  // everybody real who is here
  get people() { const l = [], p = this.G.player; for (const a of this.G.actors.values()) if (!a.brain && !String(a.id).startsWith('bot')) l.push(a.id); if (p && p.playing) l.push(p.id); return l; }
  // one ballot: [map, mode, ready], -1 for nothing chosen yet
  ballot(id, [m, k, r]) { if (this.phase !== 2 || this.choice) return; const ok = (v, l) => Number.isInteger(v) && v >= 0 && v < l.length ? v : -1; this.votes.set(id, [ok(m, MAPS), ok(k, MODES), r ? 1 : 0]); }
  // [who, team, ballot] for everybody
  ballots() { const p = this.G.player; return this.people.map(id => { const b = this.body(id); return [id, b ? b.team : 0, p && id === p.id ? this.G.hall.mine : this.votes.get(id) || [-1, -1, 0]]; }); }
  // most votes win; when it is even, luck decides; and when nobody votes it is something else than last time, if there is anything else
  tally(k, list, last) { const n = list.map(() => 0); for (const [, , b] of this.ballots()) if (b[k] >= 0) n[b[k]]++; const top = Math.max(...n); let l = list.map((_, i) => i).filter(i => n[i] === top); if (!top && l.length > 1) l = l.filter(i => i !== last); return pick(l); }
  station() {
    if (!this.people.length) { this.restart(); return; } if (!this.choice) { if (this.clock > 2 && this.ballots().every(b => b[2][2])) this.clock = 2; if (this.clock <= 0) { const c = [this.tally(0, MAPS, this.map), this.tally(1, MODES, this.mode)]; this.tell(['e', 3, ...c]); this.chosen(c); } } else if (this.clock <= -REVEAL) this.restart(); }
  chosen(c) { this.choice = c; this.clock = Math.min(this.clock, 0); const s = this.G.snd; s.play('bell', null, { v: .5, wob: 0 }); }
  // how black it is in front of your eyes just before you are taken somewhere else
  get fade() { return this.phase === 1 ? clamp(1 - this.clock / .5, 0, 1) : this.phase === 2 && this.choice ? clamp(1 - (this.clock + REVEAL) / .5, 0, 1) : 0; }
  // the computer players' own match makes way for yours
  fresh() { this.cap = null; this.out.clear(); this.phase = 0; this.choice = null; this.score = [0, 0]; this.winner = -1; for (const a of [...this.G.actors.values()]) if (a.brain) { this.G.actors.delete(a.id); a.gone(); } for (const c of [...this.corpses]) this.bury(c); this.G.loot.clear(); this.G.strike.reset(); this.fillT = 0; this.G.modes.stop(); this.G.modes.start(MODES[this.mode].id); }
  restart() { const c = this.choice || [this.map, this.mode]; this.tell(['e', 0, ...c]); this.begin(c); }
  // staff change the map and the mode at once, in the middle of a match (staffmenu.js Match): the same change as after the vote in the station. Only from checked staff,
  // and (but for the owner) not more often than every ten seconds
  move(by, map, mode) { if (!this.hub || !this.role(by) || !Number.isInteger(map) || !Number.isInteger(mode) || !MAPS[map] || !MODES[mode]) return false; const t = performance.now(); if (this.role(by) !== 'owner' && t - (this.movedAt ?? -1e9) < 10e3) return false; this.movedAt = t; this.choice = [map, mode]; this.restart(); return true; }
  // a new round, for everybody
  begin([map, mode]) { const G = this.G; if (!MAPS[map]) map = 0; if (!MODES[mode]) mode = 0; this.phase = 0; this.clock = 0; this.choice = null; this.map = map; this.mode = mode; this.score = [0, 0]; this.winner = -1; this.sweep(); G.modes.stop(); G.setPlace(map); G.visor.dark = G.player.playing ? 1 : 0; if (!this.hub) { G.player.newRound(G.player.team); G.modes.start(MODES[mode].id); return; } for (const a of G.actors.values()) { if (a.dead) { this.revive(a); if (a.brain) this.tell(['r', a.id, 0]); } a.hp = 100; a.safe = 2; if (a.brain) { a.brain.idle = null; a.brain.arm(); a.brain.spawn(); a.show(3, ''); a.show(1, a.brain.code); } } G.player.newRound(G.player.team); this.fillT = 0; G.modes.start(MODES[mode].id); }

  // n: the number of the body. load, codes: how full the gun was, and what was in the hands and the holsters
  die(v, s, dx, dz, weapon, n, load, codes, at) {
    this.credit(v, s);
    const G = this.G, power = weapon === 'shotgun' ? 5.5 : weapon === 'drill' ? 1.2 : weapon === 'knife' ? 1.6 : weapon === 'thing' ? 2.2 : weapon === 'fire' ? .8 : weapon === 'bomb' ? 8 : 3, push = V(dx * power, weapon === 'bomb' ? 5.2 : weapon === 'shotgun' ? 1.6 : .7, dz * power); if (v.dead) return; const tied = !!v.tied; if (v.left) { G.loot.bury(v.left); v.left = 0; } let av = v.av; if (v === G.player) av = v.die(s, push, weapon); else { v.dead = true; v.hp = 0; v.deadT = 0; for (let i = 0; i < 4; i++) v.show(i, ''); if (v.motor) { v.motor.stop(); v.motor = null; } av.onStep = null; G.snd.play('grab', av.hips, { v: .4 }); }
    // the hub says where he fell: everybody's copy of the body starts from there
    if (at) { const x = at[0] - av.hips.x, z = at[1] - av.hips.z, q = v.pose; if (Math.hypot(x, z) > .12) { for (const p of [q.head, q.L.p, q.R.p]) { p.x += x; p.z += z; } av.settled = false; av.live(q, .01); } }
    this.serial = Math.max(this.serial, n || 0); G.loot.spill({ av }, n, load, codes.slice(0, 2), push); const c = this.lay(av, push, v.id, n, v.team); G.loot.dress(c, codes, load); if (tied) { c.tied = true; av.links.push([av.rag.wr0, av.rag.wr1, .13, 1, 0]); shackle(av, v.team === 1 ? 'c0' : 'c1'); } }
  // a body stays until the same person dies again. id: whose it is
  lay(av, push, id, n, team) { const old = this.corpses.find(c => c.id === id); if (old) this.bury(old); av.onThud = p => this.G.snd.play('thud', p, { v: .8, ref: 2 }); av.fall(push, this.G.world, mulberry((n || 0) * 131 + 7)); const c = { av, t: 0, corpse: true, id, n, team }; this.corpses.push(c); if (this.corpses.length > ATTIC) this.bury(this.corpses.find(c => !this.body(c.id)) || this.corpses[0]); return c; }
  bury(c) { const i = this.corpses.indexOf(c); if (i < 0) return; this.G.loot.bury(c.n); this.corpses.splice(i, 1); c.gone = true; this.G.putBack(c.av); }
  // somebody lets go of what is in their hands, and it falls to the ground
  disarm(v, codes, load) { const n = this.number(); this.tell(['q', v.id, n, r2(load), ...codes]); this.letGo(v, n, load, codes); }
  letGo(v, n, load, codes) { this.serial = Math.max(this.serial, n); if (v.left) this.G.loot.bury(v.left); v.left = n; if (!v.av) return; if (v.show) for (const i of [0, 1]) v.show(i, ''); this.G.loot.spill(v, n, load, codes); }
  // ---------- an order shouted at a computer player who is close by: the hub throws the dice ----------
  order(v, kind, behind) { if (this.hub) this.obey(this.G.player, v, kind, behind); else this.tell(['o', v.id, kind, behind ? 1 : 0]); }
  obey(s, v, kind, behind) {
    const b = v && v.brain, far = s && s.av && v && v.av ? s.av.hips.distanceTo(v.av.hips) : 99; if (this.phase || !b || !s || v.dead || s.dead || !this.G.modes.foe(s, v) || b.quit || v.tied || far > REACH + (s === this.G.player ? .3 : 1.1) || this.time < (b.spoken || 0)) return; b.spoken = this.time + 1.2; const X = this.G.modes.own, ok = !(X && X.wild && X.wild(v)) && Math.random() < (behind ? BEHIND : CHANCE); if (ok) b.giveUp(kind, s); else b.refuse(s);
    if (s === this.G.player) this.G.ear.answer(ok); else if (this.net) this.net.one(s.id, ['o', v.id, ok ? 1 : 0]); }
  // ---------- a blade takes somebody's hand or arm off. side 0 left, 1 right; level: how much of it (knife.js); x, y, z: which way it went, times 100 ----------
  sever(s, v, side, level, d) { const q = [r2(d.x), r2(d.y), r2(d.z)]; if (this.hub) this.lose(s, v, side, level, ...q); else this.tell(['a', v.id, side, level, ...q]); }
  lose(s, v, side, level, x, y, z) {
    side = side ? 1 : 0; level = clamp(level | 0, 1, 3); if (this.phase || !s || !v || s === v || s.dead || v.dead || v.team > 1 || !this.G.modes.foe(s, v) || v.safe > 0 || this.G.modes.calm || !s.av || !v.av || v.cut[side] >= level || s.av.hips.distanceTo(v.av.hips) > 2.8) return;
    const b = v.brain, c = b ? side && !b.unarmed ? b.code : '' : v.codes[side] || '', n = this.number(), load = b && b.g && b.g.mag ? clamp(b.ammo / b.g.mag, 0, 1) : rnd(.35, 1); this.tell(['a', v.id, side, level, x, y, z, s.id, n, r2(load), c]); this.lopped(v, s, side, level, V(x / 100, y / 100, z / 100), n, load, c); }
  lopped(v, s, side, level, d, n, load, code) {
    const G = this.G; this.serial = Math.max(this.serial, n); if (v.dead || !v.av) return; if (code) { if (v.left) G.loot.bury(v.left); v.left = n; G.loot.spill(v, n, load, side ? ['', code] : [code, '']); } if (v.show) v.show(side, ''); G.knives.off(v, side, level, d); if (v === G.player) G.player.maimed(side); else if (v.brain) v.brain.maimed(side, s); if (s === G.player && s !== v) G.player.splashed(end(v.av, side, a1, a2).clone(), 'limb'); if (v.tied && this.hub) this.untie(v); }
  // blood loss: somebody who has lost his gun hand does not last long. It counts for whoever did it
  bleed(v, s, dmg) { const j = v.av.m.id.Chest; this.judge(['h', s.id, v.id, dmg, 'arm', j, 0, 0, 0, 0, 0, 0, 0, 0, 0, WEAPONS.indexOf('knife'), 1], s.id); }
  // ---------- hands on people: pushing, tearing loose, tying and untying. The hub has the last word ----------
  push(id, x, z) { const v = this.body(id), l = Math.hypot(x, z), k = Math.min(l, 4.5) / Math.max(l, .01); if (!v || !(l > 0)) return; x *= k; z *= k; if (v === this.G.player || v.brain) v.brain ? v.brain.shoved(x, z) : v.shoved(x, z); else if (this.hub) this.net && this.net.one(id, ['y', id, r2(x), r2(z)]); else this.tell(['y', id, r2(x), r2(z)]); }
  tearLoose(by, id) { if (by === this.G.player.id) this.G.player.slipped(id); else if (this.hub) this.net && this.net.one(by, ['x', by, id]); else this.tell(['x', by, id]); }
  tie(s, v) {
    if (!this.hub) { this.tell(['c', v.id]); return; } if (this.phase || !s || !v || s.dead || v.dead || v.tied || !this.G.modes.foe(s, v) || v.team > 1 || v.safe > 0 || !s.av || !v.av || s.av.hips.distanceTo(v.av.hips) > 2.4) return; const b = v.brain, n = this.number(), load = b && b.g && b.g.mag ? clamp(b.ammo / b.g.mag, 0, 1) : rnd(.35, 1), codes = b ? ['', b.unarmed ? '' : b.code] : v.codes.slice(0, 2); this.tell(['c', v.id, s.id, n, r2(load), ...codes]); this.bindUp(v, n, load, codes); }
  bindUp(v, n, load, codes) { const G = this.G, me = v === G.player; v.tied = me ? rnd(...TIED) : true; this.letGo(v, n, load, codes); if (v.brain) v.brain.bound(); if (me) v.disarmed(); if (v.av) G.snd.play(v.team === 1 ? 'cuffOn' : 'tieOn', me ? null : v.av.wrist[1], { v: me ? .9 : 1.2, ref: 2.2 }); }
  untie(v) { if (!v || !v.tied) return; if (!this.hub) { this.tell(['u', v.id]); return; } this.tell(['c', v.id, '']); this.loosen(v); }
  loosen(v) { const G = this.G, me = v === G.player; v.tied = me ? 0 : false; if (v.brain) v.brain.freed(); if (v.av) G.snd.play(v.team === 1 ? 'unlock' : 'snip', me ? null : v.av.wrist[1], { v: me ? .8 : 1, ref: 2 }); if (me) for (const h of G.rig.hands) h.buzz(.7, 120); }
  revive(v) { const dead = v.dead; v.dead = v.fresh = false; v.hp = 100; v.wraps = 0; if (v.cut) v.cut[0] = v.cut[1] = 0; v.meek = v.tied = false; if (v.pose) v.pose.kneel = false; v.safe = 2.5; v.stun = 0; if (v.body) v.body(dead); v.buf = []; }

  // ---------- fire bottles ----------
  toss(s, p, v, lit) { this.tell(['t', s.id, r3(p.x), r3(p.y), r3(p.z), r3(v.x), r3(v.y), r3(v.z), lit ? 1 : 0]); this.bottle(s, p, v, lit, true); }
  bottle(s, p, v, lit, real) { const it = this.G.looseBottle(lit); this.bottles.push({ s, p: p.clone(), v: v.clone(), lit, real, it, t: 0, r: V(rnd(6), rnd(6), 0), w: V(rnd(-9, 9), rnd(-3, 3), rnd(-9, 9)) }); }
  smash(b, p, n) { const G = this.G; G.fx.glass(p); G.snd.play('glass', p, { v: 1, ref: 3 }); if (b.lit) this.blaze(p, b.s); }
  blaze(p, s) { const G = this.G, f = G.fx.burn(V(p.x, G.world.floor(p.x, p.z, p.y), p.z), 1.7, 7.5); f.s = s; f.team = s ? s.team : -1; f.snd = G.snd.fire(p); f.tick = 0; G.snd.play('fire', p, { v: 1, ref: 4 }); }

  // ---------- messages ----------
  event(e, from) {
    const G = this.G; if (!Array.isArray(e)) return; const k = e[0]; if (this.hub && k === 'r') { const v = this.body(from); if (e[1] !== from || v && v.fresh && !G.modes.open) return; }                 // somebody who has come in late is not in the round because his own game says so
    if (this.hub && 'str'.includes(k) || this.hub && k === 'f') this.net.cast(e, from);
    if (k === 's') { const s = this.body(e[1]); if (s && s !== G.player) this.shot(s, KINDS[e[2]] || 'm4', V(e[3] / 1000, e[4] / 1000, e[5] / 1000), V(e[6] / 1000, e[7] / 1000, e[8] / 1000).normalize(), !!e[9], e[10], e[11] / 1000, 0); }
    else if (k === 'h' && this.hub) { const v = this.body(e[2]), s = this.body(e[1]); if (!v || !s || e[1] !== from) return; if (!v.dead && !this.phase && !(v.safe > 0) && (G.modes.foe(s, v) || v.heldBy)) this.replay(v, s, e.slice(4)); this.judge(e, from); }
    else if (k === 'w') { const v = this.body(e[1]), s = this.body(e[2]); if (!v) return; v.hp = e[3]; if (s !== G.player && !v.dead) this.replay(v, s, e.slice(4)); if (v === G.player) v.hurtBy(s, e[4], e[12] / 100, e[14] / 100, WEAPONS[e[15]]); }
    else if (k === 'k') { const v = this.body(e[1]), s = this.body(e[2]); if (v) this.die(v, s, e[4] / 100, e[5] / 100, WEAPONS[e[3]], e[7] | 0, (e[8] || 0) / 100, [e[9] || '', e[10] || '', e[11] || '', e[12] || ''], Number.isFinite(e[13]) && [e[13] / 100, e[14] / 100]); }
    else if (k === 'q') { const v = this.body(e[1]); if (v && !this.hub) this.letGo(v, e[2] | 0, (e[3] || 0) / 100, [e[4] || '', e[5] || '']); }
    else if (k === 'l') { if (this.hub) G.loot.claim(e[1] | 0, from); else G.loot.lost(e[1] | 0, e[2]); }
    else if (k === 'o') { if (this.hub) this.obey(this.body(from), this.body(e[1]), ORDER.includes(e[2]) ? e[2] : 'down', !!e[3]); else G.ear.answer(!!e[2]); }
    else if (k === 'a') { const c = String(e[1])[0] === '#' ? G.loot.body(+String(e[1]).slice(1)) : null, d = V((+e[4] || 0) / 100, (+e[5] || 0) / 100, (+e[6] || 0) / 100); if (c) { if (this.hub) this.net.cast(e, from); G.knives.off(c, e[2] ? 1 : 0, clamp(e[3] | 0, 1, 3), d); } else if (this.hub) this.lose(this.body(from), this.body(e[1]), e[2], e[3], +e[4] || 0, +e[5] || 0, +e[6] || 0); else { const v = this.body(e[1]); if (v) this.lopped(v, this.body(e[7]), e[2] ? 1 : 0, clamp(e[3] | 0, 1, 3), d, e[8] | 0, (e[9] || 0) / 100, String(e[10] || '')); } }
    else if (k === 'c') { const v = this.body(e[1]); if (this.hub) this.tie(this.body(from), v); else if (v && e[2]) this.bindUp(v, e[3] | 0, (e[4] || 0) / 100, [e[5] || '', e[6] || '']); else if (v) this.loosen(v); }
    else if (k === 'u') { const v = this.body(e[1]), s = this.body(from); if (this.hub && v && s && (v === s || G.modes.pal(s, v) && s.av && v.av && s.av.hips.distanceTo(v.av.hips) < 2.6)) this.untie(v); }
    else if (k === 'x') { if (e[1] === G.player.id) G.player.slipped(e[2]); else if (this.hub && e[2] === from && this.net) this.net.one(e[1], e); }
    else if (k === 'y') { const x = (+e[2] || 0) / 100, z = (+e[3] || 0) / 100; if (this.hub) this.push(e[1], x, z); else if (e[1] === G.player.id) G.player.shoved(x, z); }
    else if (k === 'z') { if (this.hub) { if (this.net) this.net.one(from, ['z', ...G.loot.pack()]); } else G.loot.unpack(e.slice(1)); }
    else if (k === 'r') { const v = this.body(e[1]); if (v && v !== G.player) this.revive(v); }
    else if (k === 't') { const s = this.body(e[1]); if (s !== G.player) this.bottle(s, V(e[2] / 1000, e[3] / 1000, e[4] / 1000), V(e[5] / 1000, e[6] / 1000, e[7] / 1000), !!e[8], false); }
    else if (k === 'f') { const s = this.body(e[1]); const b = this.bottles.find(x => !x.real && x.s === s); if (b) { b.it.root.removeFromParent(); this.bottles = this.bottles.filter(x => x !== b); } this.smash({ lit: !!e[5], s }, V(e[2] / 1000, e[3] / 1000, e[4] / 1000)); }
    else if (k === 'p') { const s = this.body(e[1]), v = this.body(e[2]), i = e[3] === 2 ? 2 : e[3] ? 1 : 0; if (this.hub) { if (e[1] === from) this.mend(s, v, i); } else if (s && v) { v.hp = Math.min(100, v.hp + (i === 2 ? DOSE : 60)); this.bound(s, v, i); } }
    else if (k === 'g') G.modes.event(e, from);
    else if (k === 'n') { if (this.hub) G.modes.relieve(from); else G.modes.placed(e); }
    else if (k === 'j') { if (this.hub) G.lifts.event(e, from); }
    else if (k === 'b') G.strike.hear(e, from);
    else if (k === 'N') { if (this.hub && typeof e[1] === 'string') { const n = clean(e[1]); if (n.length >= 2 && this.names.get(from) !== n) { this.names.set(from, n); this.namesDue = true; } this.claims(from, !!e[2]); this.known(from, e[3]); this.want(from, e[4]); } }
    else if (k === 'SQ') { if (!this.hub && typeof e[1] === 'string' && G.staff) { const c = e[1]; G.staff.vouch(c).then(r => { if (r && this.net && !this.hub) this.net.send(['SA', c]); }); } }
    else if (k === 'SA') { if (this.hub) this.answered(from, e[1]); }
    else if (k === 'K') { if (this.hub) this.act(from, 'kick', e[1]); }
    else if (k === 'MU') { if (this.hub) this.act(from, e[2] ? 'mute' : 'unmute', e[1]); }
    else if (k === 'RB') { if (this.hub) this.botAct(from, e[1]); }
    else if (k === 'MC') { if (this.hub) this.move(from, e[1], e[2]); }
    else if (k === 'KA') { if (!this.hub && typeof e[1] === 'string') this.kickShow(e[1], e[2] | 0); }
    else if (k === 'KO') { if (!this.hub && G.kickedOut) G.kickedOut(Math.min(KICK, Math.max(1000, +e[1] || KICK)), !!e[2]); }
    else if (k === 'BN') { if (this.hub) this.act(from, 'ban', e[1]); }
    else if (k === 'BD') { if (!this.hub && G.staff && G.staff.role && typeof e[1] === 'string') G.staff.ban(e[1], typeof e[2] === 'string' ? e[2] : ''); }
    else if (k === 'v') { if (this.hub && G.actors.has(from)) this.ballot(from, e.slice(1)); }
    else if (k === 'e' && !this.hub) { this.odd = 0; if (e[1] === 1) this.won(e[2]); else if (e[1] === 2) this.arrive(); else if (e[1] === 3) this.chosen([e[2] | 0, e[3] | 0]); else this.begin([e[2] | 0, e[3] | 0]); }
  }
  replay(v, s, [part, joint, x, y, z, nx, ny, nz, dx, dy, dz, w]) { if (!v.av || !(nx || ny || nz)) return; const p = v.av.fromSkin(joint, a1.set(x / 1000, y / 1000, z / 1000), V()); this.show(s, v, part, joint, p, V(nx / 100, ny / 100, nz / 100), V(dx / 100, dy / 100, dz / 100), WEAPONS[w]); }

  // ---------- who plays ----------
  count(team, humans) { let n = 0; for (const a of this.G.actors.values()) if (a.team === team && (humans ? !a.brain : a.brain)) n++; const p = this.G.player; if (humans && p && p.playing && p.team === team) n++; return n; }
  // A newcomer goes to the side with fewer real people. Only when both have the same number does it matter which one he pointed at. back: he was here a moment ago (the hub
  // has left, or his line was cut) and gets his side again
  side(wish, back) { const a = this.count(0, true), b = this.count(1, true); if (back && (wish ? b : a) < SIDE) return wish; return a < b ? 0 : b < a ? 1 : wish === 0 || wish === 1 ? wish : Math.random() < .5 ? 0 : 1; }
  // computer players take the empty places, and make room for people. In a round that is being played nobody comes or goes
  enlist(t) { const id = 'bot' + this.nextBot++, a = new Actor(this.G, id, t); this.G.actors.set(id, a); a.brain = new Brain(this.G, a); a.show(1, a.brain.code); a.safe = 1; return a; }
  dismiss(o) { this.G.actors.delete(o.id); this.out.delete(o.id); o.gone(); }
  fill(now) { if (!now && !this.G.modes.open) return; const X = this.G.modes.own; if (X && X.fill) { X.fill(); return; } for (const t of [0, 1]) { const want = this.room(t, Math.max(0, SIDE - this.count(t, true))), have = this.count(t, false); if (have < want) for (let i = have; i < Math.min(want, have + 2); i++) this.enlist(t); else if (have > want) { const l = [...this.G.actors.values()].filter(a => a.brain && a.team === t), vip = this.G.modes.vip.id, o = l.find(a => this.out.has(a.id)) || l.find(a => a.dead && a.id !== vip) || l.find(a => a.id !== vip) || l[0]; this.dismiss(o); } } }
  // ---------- staff take computer players out (staffmenu.js). cap: how many each side may have; null while nobody has asked ----------
  // Where bots may come and go (first to 50 all the time, the other modes between rounds) the chosen one leaves at once; in a round being played it leaves when the
  // round ends, so no round is won or lost by it. Nobody is left alone: a side with no real people keeps one bot (in First to 50 the owner may take that one too), TTT and Run Hide Fight keep four players in all.
  // The choice holds through new maps and modes, people coming and going and a new hub (it goes out with the hub's news) until staff bring the bots back,
  // or the game goes back to playing alone
  room(t, want) { return this.cap ? Math.max(Math.min(want, this.cap[t]), this.count(t, true) || this.cap[2] && this.G.modes.kind === 'fifty' ? 0 : 1) : want; }
  crewRoom(want) { return this.cap ? Math.max(Math.min(want, this.cap[0] + this.cap[1]), LEAST - this.people.length, 0) : want; }
  botAct(by, x) {
    const G = this.G; if (!this.hub || !this.role(by)) return false;
    if (x === '+') { if (!this.cap) return false; this.cap = null; this.out.clear(); this.fillT = 0; }
    else if (x === '*') { this.cap = [0, 0]; for (const a of G.actors.values()) if (a.brain) this.out.add(a.id); }
    else { const a = typeof x === 'string' && /^bot\d+$/.test(x) ? G.actors.get(x) : null; if (!a || !a.brain || a.team > 1 || this.out.has(x)) return false; let left = 0; for (const b of G.actors.values()) if (b.brain && b.team === a.team && !this.out.has(b.id)) left++; const c = this.cap || [SIDE, SIDE]; c[a.team] = Math.max(0, Math.min(c[a.team], left - 1)); this.cap = c; this.out.add(x); }
    if (this.cap) this.cap[2] = this.role(by) === 'owner' ? 1 : 0;
    this.staffDue = true; if (G.modes.open) for (let i = 0; i < 25; i++) this.fill(true); return true; }
  hearCap(v) { this.cap = Array.isArray(v) && (v.length === 2 || v.length === 3) && v.every(n => Number.isInteger(n) && n >= 0 && n <= SIDE) ? [v[0], v[1], v[2] ? 1 : 0] : null; }
  state(players) { const G = this.G, team = id => { const b = this.body(id); return b ? [b.team, b.dead ? 0 : Math.max(1, Math.round(b.hp))] : [0, 100]; }; return { s: players.map(([id, p]) => [id, p, ...team(id)]), b: [...G.actors.values()].filter(a => a.brain).map(a => [a.id, a.list || (a.list = pack(a.pose, (a.dead ? 1 : 0) | a.wraps << 2 | (a.pose.kneel ? 16 : 0) | (a.tied ? 32 : 0) | (a.meek ? 64 : 0) | a.cut[0] << 8 | a.cut[1] << 10 | (a.drawn ? 4096 : 0), a.codes)), a.team, a.dead ? 0 : Math.max(1, Math.round(a.hp))]), m: [this.score[0], this.score[1], this.phase, ...G.strike.news, Math.round(this.clock * 10) / 10, this.map, this.mode, ...(this.choice || [-1, -1])], ...(this.phase === 2 ? { v: this.ballots().map(([id, , b]) => [id, ...b]) } : {}), ...(G.modes.on ? { g: G.modes.pack() } : {}), ...(G.lifts.on && this.phase !== 2 ? { j: G.lifts.pack() } : {}), ...this.roll(players) }; }
  // ---------- names: everybody tells the hub his own, the hub tells everybody all of them (profile.js, tapes.js) ----------
  roll(players) {
    const P = this.G.player, S = this.G.staff, own = S && S.role; if (this.G.profile) this.names.set(P.id, this.G.profile.name); if (own) { if (this.roles.get(P.id) !== own) { this.roles.set(P.id, own); this.rolesDue = true; } } else if (this.roles.delete(P.id)) this.rolesDue = true; this.want(P.id, own ? S.look : '');
    if (this.mutes.get(this.dev) > performance.now() && !this.muted.has(P.id)) { this.muted.add(P.id); this.staffDue = true; }
    if (!this.namesDue && !this.rolesDue && !this.staffDue && ++this.nameT < 15) return {}; this.nameT = 0; this.namesDue = this.rolesDue = this.staffDue = false; const here = new Set(players.map(p => p[0])); for (const id of [...this.names.keys()]) if (!here.has(id)) this.names.delete(id); for (const id of [...this.roles.keys()]) if (!here.has(id)) this.roles.delete(id); for (const id of [...this.asking.keys()]) if (!here.has(id)) this.asking.delete(id);
    const t = performance.now(), left = m => { const l = []; for (const [d, u] of m) if (u < t) m.delete(d); else l.push([d, Math.round(u - t)]); return l; }, kd = left(this.kicks), md = left(this.mutes); for (const id of [...this.devs.keys()]) if (!here.has(id)) this.devs.delete(id);
    for (const id of [...this.muted]) { const d = id === P.id ? this.dev : this.devs.get(id); if (!here.has(id) || d && !this.mutes.has(d)) this.muted.delete(id); }
    for (const id of [...this.wants.keys()]) if (!here.has(id)) this.wants.delete(id);
    const sl = []; for (const id of this.roles.keys()) { const l = this.wants.get(id); if (l) sl.push([id, l]); } this.hearLooks(sl);          // only people the database said are staff get their look
    for (const id of [...this.out]) if (!this.G.actors.has(id)) this.out.delete(id);
    return { nm: [...this.names], sr: [...this.roles], mu: [...this.muted], kd, md, sl, bc: this.cap ? [...this.cap] : 0 }; }
  hearNames(l) { if (!Array.isArray(l)) return; const m = new Map(); for (const e of l) if (Array.isArray(e) && typeof e[0] === 'string') { const n = clean(e[1]); if (n.length >= 2) m.set(e[0], n); } this.names = m; }
  // ---------- staff: the hub asks each one who says he is staff a fresh question, and believes only the database's answer (staff.js) ----------
  claims(id, yes) {
    const t = performance.now(), a = this.asking.get(id); if (!yes) { this.asking.delete(id); this.later.delete(id); if (this.roles.delete(id)) this.rolesDue = true; return; }
    if (this.roles.has(id) || a && t - a.t < 20000 || t < (this.later.get(id) || 0) || !this.net || !this.G.staff) return; const c = question(); this.asking.set(id, { c, t }); this.net.one(id, ['SQ', c]); }
  async answered(id, c) {
    const a = this.asking.get(id); if (!a || a.c !== c || !this.G.staff) return; const r = await this.G.staff.answer(c); if (this.asking.get(id) !== a || !this.hub) return; this.asking.delete(id);
    if (ROLES.includes(r)) { if (this.roles.get(id) !== r) { this.roles.set(id, r); this.rolesDue = true; } } else this.later.set(id, performance.now() + 60000); }
  // staff looks: what each headset asks to wear (the hub keeps it), and what the hub lets them wear (everybody dresses them so)
  want(id, l) { l = LOOK_NAMES.includes(l) ? l : ''; if (this.wants.get(id) !== l) { this.wants.set(id, l); this.rolesDue = true; } }
  hearLooks(l) { if (!Array.isArray(l)) return; const m = new Map(); for (const e of l) if (Array.isArray(e) && typeof e[0] === 'string' && LOOK_NAMES.includes(e[1])) m.set(e[0], e[1]); this.looks = m; this.applyLooks(); }
  // your own look, as soon as you pick it: alone or as the hub you are your own judge (your role is checked with the database); as a guest you wait for the hub's word
  myLook() { const S = this.G.staff, P = this.G.player; if (this.net && !this.hub) { this.myName(); return; } if (!P) return; const l = S && S.role ? S.look : ''; this.want(P.id, l); if (l) this.looks.set(P.id, l); else this.looks.delete(P.id); this.applyLooks(); }
  // in TTT and Run Hide Fight the parts are secret, or shown by clothes: no mod wears a staff look (or gets a staff gun) there. The owner may; a look is only clothes, never the part
  secret() { const k = this.G.modes && this.G.modes.kind; return k === 'ttt' || k === 'rhf'; }
  applyLooks() { const G = this.G, P = G.player, hide = this.secret(), k = id => hide && this.roles.get(id) !== 'owner' ? null : LOOK_AT[this.looks.get(id)] ?? null; for (const a of G.actors.values()) if (a !== P && !a.brain && a.setStaffLook) a.setStaffLook(k(a.id)); const S = G.staff, mine = hide && !(S && S.role === 'owner') ? null : !this.net || this.hub ? (S && S.role ? LOOK_AT[S.look] ?? null : null) : k(P && P.id); if (P && P.setStaffLook) P.setStaffLook(mine); }
  hearRoles(l) { if (!Array.isArray(l)) return; const m = new Map(); for (const e of l) if (Array.isArray(e) && typeof e[0] === 'string' && ROLES.includes(e[1])) m.set(e[0], e[1]); this.roles = m; }
  // a new hub knows nobody yet, and nobody's word from before counts
  staffReset() { this.roles.clear(); this.asking.clear(); this.later.clear(); this.devs.clear(); this.rolesDue = true; }
  myRole() { this.rolesDue = true; }
  // ---------- kick and mute: staff ask the hub, and the hub does it only for somebody it has checked (claims), and never to the owner unless the owner asks ----------
  // Kicked: sent away and kept out of online games for ten minutes. Muted: everybody's game stops playing that voice, and his own stops sending it. Both are
  // kept by headset (deviceId), so leaving and coming back does not help, and they go out with the hub's news so that the next hub knows them too
  role(id) { return id === this.G.player.id ? this.G.staff && this.G.staff.role || '' : this.roles.get(id) || ''; }
  act(by, what, target) {
    const P = this.G.player, role = this.role(by); if (!role || typeof target !== 'string' || target === by || !this.names.has(target) || !may(role, this.roles.get(target))) return false;
    const dev = target === P.id ? this.dev : this.devs.get(target), t = performance.now();
    if (what === 'kick' || what === 'ban') { const ban = what === 'ban'; this.muted.delete(target); if (ban) this.banNote(by, target, dev); if (this.showing && this.showing.has(target)) return ban; const n = this.number(); (this.showing ||= new Set()).add(target); this.kickShow(target, n); if (this.net) this.net.cast(['KA', target, n]); setTimeout(() => { this.showing.delete(target); this.boot(target, KICK, ban); }, SHOW * 1000); }
    else if (what === 'mute') { if (dev) this.mutes.set(dev, t + MUTE); this.muted.add(target); }
    else if (what === 'unmute') { if (dev) this.mutes.delete(dev); this.muted.delete(target); }
    else return false; this.staffDue = true; return true; }
  // a ban: the hub keeps that headset out of this match at once, and the database keeps it out of every match (staff.js). The staff member who asked writes it
  // there with his own key: the hub itself, or it sends him the headset's id. Without an id (an old version) it is a kick
  banNote(by, target, dev) { if (!dev) return; this.bans.set(dev, performance.now()); const nm = this.names.get(target) || ''; if (by === this.G.player.id) { if (this.G.staff) this.G.staff.ban(dev, nm); } else if (this.net) this.net.one(by, ['BD', dev, nm]); }
  boot(id, ms, ban) { const G = this.G; if (id === G.player.id) { setTimeout(() => G.kickedOut && G.kickedOut(ms, ban), 500); return; } this.names.delete(id); this.namesDue = true; if (!this.net) return; this.net.one(id, ['KO', Math.round(ms), ban ? 1 : 0]); setTimeout(() => { if (this.net && this.net.drop) this.net.drop(id); }, 400); }
  // Everybody sees the kicked player drop on his back and throw up his insides (puke.js) before he is sent away. His own game only shows him the mess on his visor
  kickShow(id, n) {
    const G = this.G, v = this.body(id); if (!v || !v.av || v.dead) return;
    if (v === G.player) { const Z = G.visor; if (Z) { Z.splash(-.3, -.2, 1.4); Z.splash(.35, .1, 1.2); Z.specks(0, 0, 18); Z.hurt = Math.max(Z.hurt || 0, .8); } for (const h of G.rig ? G.rig.hands : []) h.buzz(1, 600); return; }
    v.dead = true; v.hp = 0; v.deadT = 0; for (let i = 0; i < 4; i++) v.show(i, ''); if (v.motor) { v.motor.stop(); v.motor = null; } const av = v.av, y = v.pose.yaw || 0; av.onStep = null;
    const c = this.lay(av, V(-Math.sin(y) * 2.2, .5, -Math.cos(y) * 2.2), id, n, v.team); c.kick = 0; if (G.puke) G.puke.start(c); }
  // a player says which headset he is on: banned ones go again at once (this hub's own list, then the database), muted ones stay muted. A kicked one who opened the game again may play again (so the hub keeps no kicks)
  known(id, dev) { if (!this.hub || typeof dev !== 'string' || !/^[a-z0-9]{12,24}$/.test(dev)) return; this.devs.set(id, dev); const now = performance.now(); if (now - (this.bans.get(dev) ?? -1e9) < 60e3) { this.boot(id, KICK, true); return; } if (this.G.staff && this.G.staff.banned && now - (this.askedBan.get(dev) ?? -1e9) > 60e3) { this.askedBan.set(dev, now); this.G.staff.banned(dev).then(b => { if (b && this.hub && this.devs.get(id) === dev) { this.bans.set(dev, performance.now()); this.boot(id, KICK, true); } }); } const t = performance.now(), m = this.mutes.get(dev); if (m > t && !this.muted.has(id)) { this.muted.add(id); this.staffDue = true; } }
  // the staff menu (menu.js) asks for it
  staffDo(what, id, more) { if (what === 'move') { if (this.hub) return this.move(this.G.player.id, id, more); if (!this.net) return false; this.net.send(['MC', id, more]); return true; } if (what === 'ban') { if (this.hub) return this.act(this.G.player.id, 'ban', id); if (!this.net) return false; this.net.send(['BN', id]); return true; } if (what === 'bot' || what === 'bots' || what === 'back') { const x = what === 'bots' ? '*' : what === 'back' ? '+' : id; if (this.hub) return this.botAct(this.G.player.id, x); if (!this.net) return false; this.net.send(['RB', x]); return true; } if (this.hub) return this.act(this.G.player.id, what, id); if (!this.net) return false; this.net.send(what === 'kick' ? ['K', id] : ['MU', id, what === 'mute' ? 1 : 0]); return true; }
  hearStaff(d) {
    const t = performance.now(), list = l => new Map((Array.isArray(l) ? l : []).slice(0, 300).filter(e => Array.isArray(e) && typeof e[0] === 'string' && Number.isFinite(e[1])).map(e => [e[0], t + Math.min(Math.max(e[1], 0), 30 * 60e3)]));
    if (Array.isArray(d.mu)) this.muted = new Set(d.mu.filter(x => typeof x === 'string').slice(0, 40));  if (d.md) this.mutes = list(d.md); }
  myName() { const pr = this.G.profile; if (pr && this.net && !this.hub) this.net.send(['N', pr.name, this.G.staff && this.G.staff.key ? 1 : 0, this.dev, this.G.staff && this.G.staff.key ? this.G.staff.look : '']); if (pr && this.hub) { this.names.set(this.G.player.id, pr.name); this.namesDue = true; } }
  // your own kills and deaths, for your profile. computer players count as well, the hostage and yourself do not
  credit(v, s) { const P = this.G.player, pr = this.G.profile; if (!pr || !P || !P.playing || v.dead || this.phase) return; if (v === P) pr.count('deaths'); else if (s === P && v.team < 2) pr.count('kills'); }
  // what the hub says about all this. The news about a new phase travels separately, so a short disagreement is normal; somebody who has only just come in goes there at once
  follow([s0, s1, ph, w, n, id, clock, map, mode, c0, c1], v) {
    const G = this.G; if (ph !== this.phase || ph !== 2 && (G.places[map] !== G.place || mode !== this.mode)) { if (this.sure && ++this.odd < 10) return; this.sure = true; this.odd = 0; if (ph === 2) this.arrive(); else { if (ph === 0 || G.places[map] !== G.place || mode !== this.mode) this.begin([map, mode]); if (ph === 1) { this.phase = 1; this.winner = s0 > s1 ? 0 : 1; } } this.clock = clock; } else { this.sure = true; this.odd = 0; }
    this.score[0] = s0; this.score[1] = s1; this.map = map; this.mode = mode; if (ph && Math.abs(clock - this.clock) > .6) this.clock = clock; if (ph === 2) { if (c0 >= 0 && !this.choice) this.choice = [c0, c1]; this.votes = new Map((v || []).map(([i, ...b]) => [i, b])); } G.strike.sync([w, n, id]); }

  update(dt) {
    const G = this.G; this.time += dt; for (const c of [...this.corpses]) { c.t += dt; if (c.t > .25 && !c.wet && c.av.calm > .1) { c.wet = true; G.fx.pool(V(c.av.neck.x, G.world.floor(c.av.neck.x, c.av.neck.z, c.av.neck.y), c.av.neck.z)); } if (c.tired > 0) c.tired -= dt; if (c.strain > 0 && c.av.pull.length === 0) c.strain -= dt * 1.4; if (!c.av.still) { G.world.light(c.av.hips.x, c.av.hips.z, c.av.amb, c.av.hips.y); if (c.tied) shackle(c.av, c.team === 1 ? 'c0' : 'c1'); } c.av.limp(dt); G.loot.wear(c, dt); if (c.kick !== undefined && (c.kick += dt) > 11) this.bury(c); else if (this.body(c.id)) c.lost = 0; else if ((c.lost = (c.lost || 0) + dt) > 45) this.bury(c); }
    if (!this.hub && this.net && !this.asked && this.net.ready) { this.asked = true; this.net.send(['z']); }                             // just come in: which bodies are lying about here?
    // thrown bottles: the thrower's game decides where one lands, everybody else waits for the news
    for (let i = this.bottles.length - 1; i >= 0; i--) {
      const b = this.bottles[i], drop = () => { b.it.root.removeFromParent(); b.it.dispose(); this.bottles.splice(i, 1); }; b.t += dt; if (b.stop) { if (b.t > b.stop + 1.5) drop(); continue; } b.v.y -= 9.8 * dt; const l = b.v.length(), d = a1.copy(b.v).divideScalar(l || 1).clone(); let t = G.world.ray(b.p, d, l * dt + .06), hit = t < l * dt + .06, who = null;
      if (b.real) for (const o of G.bodies()) { if (o === b.s || o.dead) continue; const h = o.av.hit(b.p, d, l * dt + .06); if (h && h.t < t) { t = h.t; hit = true; who = [o, h]; } }
      b.p.addScaledVector(d, hit ? Math.max(0, t - .03) : l * dt); b.r.addScaledVector(b.w, dt); b.it.root.position.copy(b.p); b.it.root.rotation.set(b.r.x, b.r.y, b.r.z); b.it.root.updateMatrix(); G.world.light(b.p.x, b.p.z, b.it.amb, b.p.y); if (b.lit) G.fx.flame(a2.copy(b.it.wick).applyMatrix4(b.it.root.matrix), .17); if (!hit && b.t < 6) continue;
      if (!b.real) { b.stop = b.t; continue; } this.tell(['f', b.s.id, r3(b.p.x), r3(b.p.y), r3(b.p.z), b.lit ? 1 : 0]); if (who && G.modes.foe(b.s, who[0])) this.strike(b.s, who[0], 18, who[1], b.p.clone(), d.clone().negate(), d, 'bottle'); this.smash(b, b.p.clone()); drop();
    }
    // standing in a fire hurts, whoever lit it
    for (const f of G.fx.fires) { if (f.snd && f.t > f.life - .6) { f.snd.stop(); f.snd = null; } if (!this.hub) continue; f.tick -= dt; if (f.tick > 0) continue; f.tick = .3; for (const b of G.bodies()) { if (b.dead || b.safe > 0 || Math.hypot(b.av.hips.x - f.p.x, b.av.hips.z - f.p.z) > f.r || Math.abs(b.av.hips.y - f.p.y - .8) > 1.7) continue; if (G.modes.calm) continue; const s = f.s && G.modes.foe(f.s, b) ? f.s : b; this.judge(['h', s.id, b.id, 7, 'body', b.av.m.id.Hips, 0, 950, 0, 0, 100, 0, 0, 100, 0, 4], s.id); } }
    if (this.phase) this.clock -= dt; if (!this.hub) return; this.fillT -= dt; if (this.fillT <= 0) { this.fillT = .4; this.fill(); }
    if (this.phase === 1 && this.clock <= 0) { if (this.net && (this.net.going || this.net.merge())) return; if (this.people.length) this.gather(); else this.restart(); }                 // everybody goes on in a bigger server, if there is one with room for all of them
    else if (this.phase === 2) this.station();
    for (const a of G.actors.values()) { if (a.safe > 0 && a.brain) a.safe -= dt; if (!a.brain) { a.calm = (a.calm || 0) + dt; if (!a.dead && a.calm > 5 && a.hp < G.modes.heal) a.hp = Math.min(G.modes.heal, a.hp + dt * 14); continue; } a.list = null; if (a.dead) { a.deadT += dt; if (a.deadT > 4.5 && !this.phase && G.modes.respawn) { this.revive(a); a.brain.arm(); a.brain.spawn(); a.codes[1] = ''; a.show(1, a.brain.code); this.tell(['r', a.id, 0]); } continue; } a.calm = (a.calm || 0) + dt; if (a.calm > 6 && a.hp < G.modes.heal && a.team < 2) a.hp = Math.min(G.modes.heal, a.hp + dt * 10); a.brain.think(dt); }
    const p = G.player; if (p && p.playing && !p.dead) { p.calm = (p.calm || 0) + dt; if (p.calm > 5 && p.hp < G.modes.heal) p.hp = Math.min(G.modes.heal, p.hp + dt * 14); }
  }
}
