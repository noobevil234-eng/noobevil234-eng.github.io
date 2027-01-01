// TTT: some of them are traitors, and nobody knows who.
//
// SWAT and bandits are mixed up and wear a colour of their own (bands.js); what they are dressed as says nothing. Everybody starts somewhere else with nothing but
// the knife, and guns lie all over the map. After twenty seconds everybody learns what he is:
//   a traitor      knows the other traitors and has to get rid of everybody else. Only the traitors' radios work, and their knife kills at one stab from behind
//   the detective  wears a suit, so everybody knows him. When he lays his hand on a body he sees the footprints of whoever did it
//   an innocent    has to find out who the traitors are, and stay alive
// Lay an open hand on a body for a second and everybody sees what the dead man was. There is no clock: a round is over when one side is dead.
//
// The hub deals the parts, judges and thinks for the computer players; everybody else is told (pack / follow). Questions the rest of the game asks go
// through gamemode.js: may these two hurt each other (foe), help each other (pal), whom does a computer player shoot at (wants).
import * as THREE from 'three';
import { clamp, rnd, pick, mulberry } from './look.js';
import { band, colour, INK } from './bands.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), a3 = V(), r2 = v => Math.round(v * 100);

export const PART = { INNOCENT: 0, TRAITOR: 1, DETECTIVE: 2 };
const { INNOCENT, TRAITOR, DETECTIVE } = PART, SIGN = ['halo', 'horns', 'lens'], RED = [1, .24, .16], GREEN = [.34, .95, .50], BLUE = [.40, .68, 1], TONE = [GREEN, RED, BLUE], WHITE = [.95, .94, .86], GOLD = [1, .74, .18], DIM = [.27, .29, .30];
export const RULE = {
  rounds: 5, prep: 20,                                                                  // rounds in a match; seconds to find a gun before the parts are dealt
  crew: 10,                                                                             // how many take part when there are not enough people
  guns: 26, more: 14, apart: 5,                                                         // how many guns lie about, how many more when there are more than twelve people, and how far from each other at least
  touch: 1,                                                                             // seconds with your hand on a body
  tell: 4,                                                                              // a computer player who has seen a murder tells the others after this many seconds, if he is still alive
  stab: 7,                                                                              // how much worse a traitor's knife is from behind
  sharp: [.6, 1.9, .85]                                                                // how good the computer players are: innocent, traitor, detective
};
const FIRST = 60000;                                                                    // the guns that lie about have numbers nobody else ever gets (see Match.number)
const RIFLE = ['m0000000', 'm1010100', 'm2101210', 'm3020001', 'm0212100', 'm1301011'], TRAIL = 90;

export class Traitors {
  constructor(G, modes) {
    this.G = G; this.modes = modes; this.mixed = true;                                  // mixed: every table and every gun is for everybody
    this.length = [0, 8, RULE.prep, 0, 9];                                              // seconds for each stage; the round itself has no end
    this.rounds = RULE.rounds; this.list = []; this.wins = []; this.tones = new Map(); this.had = new Map(); this.trail = null; this.clear(); }
  clear() { this.first = new Map(); this.guilt = new Map(); this.steps = new Map(); this.deeds = new Map(); this.quiet = 0; this.t = this.look = this.rec = this.turn = 0; this.near = new Map(); this.hold = [0, 0]; this.told = -1; }
  entry(id) { return this.list.find(e => e.id === id) || null; }
  part(b) { const e = b && this.entry(b.id); return e ? e.part : INNOCENT; }
  get mine() { return this.part(this.G.player); }
  get live() { return this.modes.live; }
  // everybody of one side who is still standing. bad: the traitors
  standing(bad) { return this.list.filter(e => !e.dead && (e.part === TRAITOR) === bad); }

  // ---------- questions ----------
  sharp(a) { return RULE.sharp[this.part(a)]; }
  foe() { return true; }
  pal() { return true; }
  radio(a) { return this.live && this.part(a) === TRAITOR && (this.mine === TRAITOR || this.G.player.st.some(h => h.item && h.item.kind === 'radio' && h.item !== this.G.player.radio && this.stolen(h.item))); }
  // a radio you have taken from a dead traitor works for you, too
  stolen(it) { const c = this.G.loot.body((it.from || 0) >> 4), e = c && this.entry(c.id); return !!e && e.part === TRAITOR; }
  wants(a, b) {
    if (!this.live || !a.brain || !a.brain.mind || b.team > 1) return false; const e = this.entry(a.id), q = this.entry(b.id), m = a.brain.mind; if (!e || !q) return false;
    if (e.part === TRAITOR) return q.part !== TRAITOR && (m.foes.has(b.id) || m.go && m.prey === b.id || this.open(e));
    return m.foes.has(b.id) || q.called && q.part !== DETECTIVE; }
  // a traitor who has nothing to hide any more
  open(e) { return e.called || this.rush || this.standing(false).length <= this.standing(true).length; }
  // where the action is: junctions of the road map that lie flat on a floor, inside the field that sites.js gives (without one: everywhere)
  get area() {
    const W = this.G.world; if (W.area_) return W.area_; const f = this.modes.site.field, D = W.decks, X = W.nav.toll;
    const flat = p => [[.5, 0], [-.5, 0], [0, .5], [0, -.5]].every(([a, b]) => !(Math.abs(W.at(p[0] + a, p[1] + b, p[2]) - p[2]) > .16)), l = W.nav.p.filter((p, i) => !(X && X.has(i)) && !(D && !flat(p)) && !(f && !(p[0] > f[0] && p[0] < f[1] && p[1] > f[2] && p[1] < f[3]))); return W.area_ = l.length > 30 ? l : W.nav.p; }
  // a place of his own for everybody, well away from the ones that have just been given away
  spawns() {
    const t = this.G.match.time, l = this.area; if (!this.used || t - this.usedAt > 1) this.used = []; this.usedAt = t; let best = null, bs = -1;
    for (let i = 0; i < 26; i++) { const p = pick(l), d = Math.min(12 + rnd(3), ...this.used.map(q => Math.hypot(q[0] - p[0], q[1] - p[1], ((q[2] || 0) - (p[2] || 0)) * 2))); if (d > bs) { bs = d; best = p; } } this.used.push(best); return [[best[0], best[1], rnd(Math.PI * 2), best[2]]]; }

  // ---------- the course of a match ----------
  start() { this.list = []; this.wins = []; this.tones.clear(); this.had.clear(); this.clear(); }
  stop() { for (const b of [...this.G.actors.values(), this.G.player, ...this.G.match.corpses]) if (b && b.av) band(b.av, -1); for (const a of this.G.actors.values()) { if (a.look !== a.own) a.dressAs(null); if (a.brain) a.brain.mind = null; } this.list = []; this.wins = []; this.clear(); if (this.trail) this.trail.hide(); }
  over() { if (this.modes.round < this.rounds) return -1; const s = this.G.match.score; return s[1] > s[0] ? 1 : 0; }
  // the hub, before a round: who takes part, and in which colour
  choose() { this.list = []; this.enrol(); this.list.sort(() => Math.random() - .5); this.seed = 2 * Math.floor(1 + rnd(5e5)) + (this.list.length > 12 ? 0 : 1); }                  // an even seed: there are many of us
  // computer players take the empty places, whatever side they are on
  fill() { const M = this.G.match, all = [...this.G.actors.values()].filter(a => a.team < 2), bots = all.filter(a => a.brain), want = M.crewRoom(Math.max(0, RULE.crew - M.people.length)), n = t => all.filter(a => a.team === t).length; if (bots.length < want) M.enlist(n(1) < n(0) ? 1 : 0); else if (bots.length > want) M.dismiss(bots.find(a => M.out.has(a.id)) || bots.find(a => a.dead) || bots[0]); }
  enrol() {
    const G = this.G, all = [...G.actors.values()].filter(a => a.team < 2); if (G.player.playing) all.push(G.player);
    this.list = this.list.filter(e => all.some(b => b.id === e.id));
    for (const b of all) { if (this.entry(b.id)) continue; let k = this.tones.get(b.id); if (k === undefined || this.list.some(e => e.tone === k)) { k = colour(i => this.list.some(e => e.tone === i) || [...this.tones].some(([id, t]) => t === i && all.some(x => x.id === id))); this.tones.set(b.id, k); } this.list.push({ id: b.id, tone: k, part: INNOCENT, dead: false, found: false, called: false, traced: false }); } }
  // who gets which part: whoever has waited longest is the most likely, and people a little more than computer players
  deal() {
    this.enrol(); const l = this.list, n = l.length, bad = n < 5 ? 1 : n < 9 ? 2 : n < 13 ? 3 : n < 17 ? 4 : 5, r = this.modes.round, G = this.G, wait = (e, k) => r - (this.had.get(e.id + k) ?? 0), luck = (e, k) => rnd(2.4) + Math.min(3, wait(e, k)) * .5 + (G.match.body(e.id) && !G.match.body(e.id).brain ? .35 : 0);
    for (const e of l) Object.assign(e, { part: INNOCENT, dead: false, found: false, called: false, traced: false }); const draw = (k, part, free) => { const e = free.map(e => [luck(e, k), e]).sort((a, b) => b[0] - a[0])[0][1]; e.part = part; this.had.set(e.id + k, r); };
    for (let i = 0; i < bad; i++) draw('t', TRAITOR, l.filter(e => !e.part)); for (let i = 0; i < (n < 5 ? 0 : n < 14 ? 1 : 2); i++) draw('d', DETECTIVE, l.filter(e => !e.part)); }

  enter(stage) {
    const G = this.G, M = this.modes, S = M.STAGE_, P = G.player;
    if (stage === S.PREP) {
      this.clear(); if (this.trail) this.trail.hide(); for (const e of this.list) { e.part = INNOCENT; e.dead = e.found = e.called = e.traced = false; } for (const a of G.actors.values()) { if (a.look !== a.own) a.dressAs(null); if (M.hub && a.brain) { a.brain.empty(); a.brain.mind = this.mind(); } } P.empty(); this.scatter(); }
    if (stage === S.LIVE) { if (M.hub) { this.deal(); for (const a of G.actors.values()) if (a.brain) a.brain.mind = this.mind(); } this.suits(); if (P.playing && !P.dead) { const t = this.mine; G.snd.play(t === TRAITOR ? 'slice' : 'bell', null, { v: .8, r: t === DETECTIVE ? 1.3 : t ? .7 : 1 }); for (const h of G.rig.hands) h.buzz(1, t ? 420 : 160); this.shown = 5; } }
    this.dress(); }
  mind() { return { foes: new Set(), hurt: new Map(), wait: rnd(16, 30), spot: null, stay: rnd(0, 3), late: 0, prey: null, go: false, creep: 0, chase: 0, tell: null, body: 0, t: 0, at: null, pace: rnd(2.5, 3.3) }; }
  // the detective puts on his suit
  suits() { const G = this.G, P = G.player; for (const e of this.list) { if (e.part !== DETECTIVE) continue; const b = G.match.body(e.id); if (!b || b.dead) continue; if (b === P) P.wear(4); else b.dressAs(4); if (b.av && b.av.cans && b !== P) for (const c of b.av.cans) c.visible = false; } }
  // everybody's colour, on the living and on the bodies
  dress() { const G = this.G; for (const e of this.list) { const b = G.match.body(e.id); if (b && b.av && !b.dead) band(b.av, e.tone); } for (const c of G.match.corpses) { const e = this.entry(c.id); band(c.av, e ? e.tone : -1); } }

  // ---------- the guns that lie about. Everybody throws the same dice (the seed), so they lie in the same places for everybody ----------
  scatter() {
    const G = this.G, W = G.world, R = mulberry(this.seed), l = this.area, at = [], many = ((this.modes.site.ttt || RULE).guns) + (this.seed % 2 ? 0 : RULE.more); for (let i = 0; i < 1500 && at.length < many; i++) { const p = l[Math.floor(R() * l.length)]; if (at.every(q => Math.hypot(q[0] - p[0], q[1] - p[1], ((q[2] || 0) - (p[2] || 0)) * 2) > RULE.apart)) at.push(p); }
    at.forEach((p, i) => { const k = R(), code = k < .27 ? 'a10' : k < .50 ? 'u1' : k < .67 ? 's0' : k < .93 ? RIFLE[Math.floor(R() * RIFLE.length)] : k < .97 ? 'k90' : 'd00', yaw = R() * Math.PI * 2, x = p[0] + (R() - .5) * .3, z = p[1] + (R() - .5) * .3, ok = W.at(x, z, p[2]) >= 0, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, R() < .5 ? Math.PI / 2 : -Math.PI / 2, 'YXZ')), t = G.loot.add((FIRST + i) * 16 + 1, code, 1, V(ok ? x : p[0], W.floor(p[0], p[1], p[2]) + .035, ok ? z : p[1]), q); t.n = 4; t.t = 1; }); }
  // is it one of those?
  free(t) { return t.id >> 4 >= FIRST; }
  // a computer player without a gun looks for one
  fetch(B, dt) {
    const G = this.G, m = B.mind; if (!m) return; B.fetchT = (B.fetchT || 0) - dt; let t = m.gun ? G.loot.find(m.gun) : null;
    if (!t) { m.gun = 0; if (B.fetchT > 0) return; B.fetchT = rnd(.5, 1); const mine = [...G.actors.values()].filter(a => a.brain && a !== B.a && a.brain.mind).map(a => a.brain.mind.gun); let bs = 60; for (const q of G.loot.list) { if (!'musa'.includes(q.code[0]) || mine.includes(q.id)) continue; const d = B.near(q.p.x, q.p.z, q.p.y) * (q.code[0] === 'a' ? 1.35 : 1) + rnd(5); if (d < bs) { bs = d; t = q; } } if (!t) { this.stroll(B.a, m, dt); return; } m.gun = t.id; B.go(t.p.x, t.p.z, t.p.y); }
    if (B.near(t.p.x, t.p.z, t.p.y) < .8) { const { code, load } = t; G.loot.claim(t.id, B.a.id); m.gun = 0; B.takeUp(code, load); return; }
    if (!B.path.length && B.fetchT <= 0) { B.fetchT = .8; B.go(t.p.x, t.p.z, t.p.y); if (!B.path.length) m.gun = 0; } }

  // ---------- who has done what (the hub) ----------
  // a hit. Whoever hits somebody that has not hit him before is the one who started it, and everybody who sees it draws his conclusions
  damage(s, v, amount, part, weapon) {
    if (!this.live) return 0; const t = this.G.match.time, me = this.entry(s.id), it = this.entry(v.id); if (!me || !it || s === v) return amount;
    if (weapon === 'knife' && me.part === TRAITOR && it.part !== TRAITOR && v.av && s.av) { const y = v.rig ? v.yaw : v.pose.yaw, x = s.av.hips.x - v.av.hips.x, z = s.av.hips.z - v.av.hips.z, l = Math.hypot(x, z) || 1; if ((x * Math.sin(y) + z * Math.cos(y)) / l < -.2) amount *= RULE.stab; }
    const answer = t - (this.first.get(v.id + '>' + s.id) ?? -99) < 12, key = s.id + '>' + v.id; if (!answer) { this.first.set(key, t); if (!this.guilt.has(s.id)) this.guilt.set(s.id, new Set()); this.guilt.get(s.id).add(v.id); }
    if (v.brain && v.brain.mind && !(me.part === TRAITOR && it.part === TRAITOR)) { const m = v.brain.mind, h = (m.hurt.get(s.id) || 0) + amount; m.hurt.set(s.id, h); if (h > 34 || s.brain) this.blame(v, s.id); }          // one stray bullet is forgiven
    // whoever shoots at somebody who has started a fight himself may have a reason: nobody holds it against him
    const row = (this.guilt.get(v.id) || { size: 0 }).size > 0; if (!answer) for (const e of this.list) { const w = e.dead ? null : this.G.match.body(e.id); if (!w || !w.brain || w === s || w === v || !w.brain.mind || w.tied || !this.sees(w, s, v)) continue; const m = w.brain.mind;
      if (e.part === TRAITOR) { if (it.part === TRAITOR && me.part !== TRAITOR && (this.open(e) || this.watching(w, s) < 1)) m.foes.add(s.id); continue; }
      const h = (m.hurt.get(key) || 0) + amount; m.hurt.set(key, h); if (h < 40 && !s.brain) continue; if (m.foes.has(v.id) || it.called || me.part === DETECTIVE) m.foes.add(v.id); else if (!row) this.blame(w, s.id); }
    return amount; }
  // he knows now what that one is, and will tell the others in a moment
  blame(w, id) { const m = w.brain.mind, e = this.entry(w.id); m.foes.add(id); if (e.part !== TRAITOR && !m.tell) m.tell = { id, t: RULE.tell + rnd(2) }; }
  // did he see it? He has to look that way, and nothing may be in between
  sees(w, ...who) { const eye = a1.copy(w.pose.head); return who.some(b => { if (!b.av) return false; const h = b.av.headJ, x = h.x - eye.x, z = h.z - eye.z, d = Math.hypot(x, z, h.y - eye.y); if (d > 34) return false; const y = w.pose.yaw; return (d < 5 || (x * Math.sin(y) + z * Math.cos(y)) / Math.max(.1, Math.hypot(x, z)) > -.1) && this.G.world.sees(eye, a2.copy(h)) && !this.G.smoke.between(eye, a2); }); }
  // who has a in sight, of those who are no traitors?
  eyes(a) { const l = new Set(); for (const e of this.standing(false)) { const w = e.id === a.id ? null : this.G.match.body(e.id); if (w && w.av && !w.dead && w.av.headJ.distanceTo(a.av.headJ) < 32 && this.G.world.sees(w.av.headJ, a.av.headJ)) l.add(e.id); } return l; }
  // how many of them could see it if a did something to b now. mine: who can see a, if that is known already
  watching(a, b, mine = this.eyes(a)) { if (!b || !b.av) return mine.size; const l = this.eyes(b); for (const id of mine) l.add(id); l.delete(b.id); return l.size; }
  killed(v, s) {
    const e = this.entry(v.id), M = this.G.match; if (!e) return; e.dead = true; this.quiet = 0; this.deeds.set(v.id, { by: s ? s.id : v.id, t: M.time });
    // it was a traitor: whoever shot at him had a good reason
    if (e.part === TRAITOR) for (const [id, set] of this.guilt) { if (!set.delete(v.id) || set.size) continue; const q = this.entry(id); if (q && q.part !== TRAITOR) { q.called = false; for (const a of this.G.actors.values()) if (a.brain && a.brain.mind) { a.brain.mind.foes.delete(id); if (a.brain.mind.tell && a.brain.mind.tell.id === id) a.brain.mind.tell = null; } } } }
  gone(id) { const e = this.entry(id); if (e) { e.dead = true; e.found = true; } }
  // a newcomer in the middle of a round: whose place can he have, and what does he become (gamemode.js)
  spare(b) { const e = this.entry(b.id); return !!e && !e.dead && !e.called && e.part !== DETECTIVE; }
  role(b) { return this.part(b); }
  relieve(o, a) { this.list = this.list.filter(e => e.id !== a.id); this.rename(o.id, a.id); for (const m of [this.steps, this.guilt]) if (m.has(o.id)) { m.set(a.id, m.get(o.id)); m.delete(o.id); } for (const d of this.deeds.values()) if (d.by === o.id) d.by = a.id; }
  placed(part) { this.G.player.reset(); this.greet = part; }
  rename(old, now) { const e = this.entry(old); if (e) e.id = now; if (this.tones.has(old)) { this.tones.set(now, this.tones.get(old)); this.tones.delete(old); } }
  judge() { if (!this.standing(true).length) this.modes.win(0, 1); else if (!this.standing(false).length) this.modes.win(1, 1); }
  won(team) { this.wins.push(team); }
  // everybody hears that this one is a traitor
  call(id) { const e = this.entry(id); if (e && !e.dead) e.called = true; }

  // somebody has his hand on a body
  examine(n, by) {
    const G = this.G, c = G.loot.body(n), e = c && this.entry(c.id), w = by && this.entry(by.id); if (!this.live || !e || !w || w.dead || !by.av || by.av.hips.distanceTo(c.av.hips) > 3.2) return; e.found = true;
    if (w.part !== DETECTIVE || e.traced) return; e.traced = true; const d = this.deeds.get(c.id), l = d && d.by !== c.id ? this.follows(d, c) : []; if (l.length < 2) return;
    if (by.brain) { if (Math.random() < .75) this.blame(by, d.by); } else if (by === G.player) this.prints(l); else if (G.match.net) G.match.net.one(by.id, ['g', 'trail', ...l.flatMap(p => [r2(p[0]), r2(p[1]), r2(p[2])])]); }
  // from the body to where the killer stood, and on along the way he went from there
  follows(d, c) {
    const l = this.steps.get(d.by) || [], o = [], W = this.G.world; let first = l.findIndex(q => q[0] > d.t - 1.2); if (first < 0) first = l.length - 1; if (first < 0) return []; const [, sx, sz, sy] = l[first], h = c.av.hips, R = W.route(h.x, h.z, sx, sz, null, W.floor(h.x, h.z, h.y), sy, true);
    let a = R[0]; for (const b of R.slice(1)) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .8); for (let i = 0; i < n && o.length < TRAIL / 2; i++) { const k = i / n, x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k; o.push([x, z, W.floor(x, z, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k + .2)]); } a = b; }
    for (const [, x, z, y] of l.slice(first)) o.push([x, z, y]); return o.slice(0, TRAIL); }
  prints(l) { if (!this.trail) this.trail = new Prints(this.G); this.trail.lay(l); this.G.snd.play('bell', null, { v: .4, r: 1.6 }); }

  // ---------- what the computer players do. The innocent ones walk about, look at bodies and hunt whoever they know about; a traitor waits until he is alone with somebody ----------
  job(a, kind, p, r, more) { a.brain.job = { kind, x: p[0], z: p[1], y: this.G.world.decks ? p[2] : undefined, r, ...more }; }
  // there is no way to where he wants to go, for example because somebody has just gone up in the lift with it
  lost(a, m, step) { m.lost = a.brain.path.length || a.brain.target ? 0 : (m.lost || 0) + step; return m.lost > 1.6; }
  // where somebody stands. Whoever is in a lift will come out where the cabin stops next
  spot(b) { const h = b.av.hips, W = this.G.world, l = W.lift(h.x, h.z); return l ? W.nav.p[l.land[l.at]] : [h.x, h.z, W.floor(h.x, h.z, h.y)]; }
  // twice a second for every one of them, but never two in the same picture
  think(dt) {
    const G = this.G, l = [...G.actors.values()].filter(a => a.brain && a.brain.mind && !a.dead && a.av); if (this.live) { this.quiet += dt; const people = this.watched || G.match.people.some(id => { const e = this.entry(id); return e && !e.dead; }); this.rush = !people && this.quiet > 12; }                                     // nobody real is left to watch: get on with it
    this.t += Math.min(1, dt * l.length / .5); if (this.t < 1 || !l.length) return; this.t -= 1; this.turn = (this.turn + 1) % l.length; this.decide(l[this.turn], .5); }
  decide(a, step) {
    const B = a.brain, m = B.mind, e = this.entry(a.id); if (!this.live) { if (B.unarmed) B.job = null; else this.stroll(a, m, step); return; }
    if (!e || a.tied || B.quit) { B.job = null; return; } if (m.tell && (m.tell.t -= step) <= 0) { this.call(m.tell.id); m.tell = null; } for (const id of m.foes) { const q = this.entry(id); if (!q || q.dead) m.foes.delete(id); } if (B.unarmed) { B.job = null; return; }
    if (e.part === TRAITOR) this.scheme(a, m, e, step); else this.search(a, m, e, step); }
  // walk to him; only now and then, find out where he is by now
  hunt(a, m, b, step, r = 6) { m.chase -= step; if (!m.at || m.chase <= 0 || m.who !== b.id) { m.who = b.id; m.chase = rnd(1.4, 2.6); m.at = this.spot(b); } this.job(a, 'hunt', m.at, a.brain.target === b ? r : 1.2, { fast: 1 }); }                    // behind a wall he does not stop until he sees him
  nearest(a, l) { let best = null, bd = 1e9; for (const b of l) { if (!b || b.dead || !b.av || b === a) continue; const d = a.brain.near(b.av.hips.x, b.av.hips.z, b.av.hips.y - .9); if (d < bd) { bd = d; best = b; } } return best; }
  search(a, m, e, step) {
    const G = this.G, M = G.match, B = a.brain, foe = this.nearest(a, [...m.foes, ...this.list.filter(q => q.called && !q.dead && q.part !== DETECTIVE).map(q => q.id)].map(id => M.body(id))); if (foe && B.near(...this.spot(foe)) < 60) { m.body = 0; this.hunt(a, m, foe, step); return; }
    const sherlock = e.part === DETECTIVE; if (!m.body && (m.t -= step) <= 0) { m.t = 1; let bd = sherlock ? 60 : 18; for (const c of M.corpses) { const q = this.entry(c.id); if (!q || (sherlock ? q.traced : q.found)) continue; const d = B.near(c.av.hips.x, c.av.hips.z, c.av.hips.y); if (d < bd && (sherlock && q.found || d < 3 || G.world.sees(a.pose.head, a1.copy(c.av.hips).setY(c.av.hips.y + .25)))) { bd = d; m.body = c.n; m.feel = 0; m.late = 25; m.lost = 0; } } }
    if (m.body) { const c = G.loot.body(m.body), q = c && this.entry(c.id); if (!q || (sherlock ? q.traced : q.found) || (m.late -= step) < 0 || B.near(c.av.hips.x, c.av.hips.z, c.av.hips.y) > 1.6 && this.lost(a, m, step)) m.body = 0; else { const p = this.spot(c); this.job(a, 'check', p, 1, { face: [p[0], p[1]] }); if (B.near(...p) < 1.5 && (m.feel += step) >= 2) { this.examine(m.body, a); m.body = 0; m.stay = rnd(1, 3); m.spot = null; } return; } }
    // a shot somewhere: some go and see what it was, others keep away
    if (B.heard) { const h = B.heard; B.heard = null; if (Math.random() < .35 && B.near(...h) < 40) { m.spot = h; m.stay = 0; m.late = 20; m.hurry = 1; } } this.stroll(a, m, step); }
  scheme(a, m, e, step) {
    const G = this.G, M = G.match, B = a.brain, foe = this.nearest(a, [...m.foes].map(id => M.body(id))); if (foe) { this.hunt(a, m, foe, step); return; }
    const l = this.standing(false).map(q => M.body(q.id)); if (this.open(e)) { const v = this.nearest(a, l); if (v) this.hunt(a, m, v, step); return; }
    if ((m.wait -= step) > 0) { m.prey = null; m.go = false; this.stroll(a, m, step); return; }
    let v = m.prey ? M.body(m.prey) : null; if (m.prey && (!v || v.dead)) { m.prey = null; m.go = false; m.creep = 0; m.wait = rnd(8, 18); m.spot = null; m.stay = 0; this.away(a, m); return; }
    // the longer nothing has happened, the less he minds being seen
    const dare = Math.floor(Math.max(0, this.quiet - 20) / 22); if (!v) { let bs = 1e9; const mine = this.eyes(a), close = l.filter(b => b && !b.dead && b.av && !(b.safe > 0)).map(b => [B.near(...this.spot(b)), b]).filter(q => q[0] < 55).sort((x, y) => x[0] - y[0]).slice(0, 4); for (const [d, b] of close) { const n = this.watching(a, b, mine), c = d + Math.max(0, n - dare) * 30 + rnd(8); if (c < bs) { bs = c; v = b; } } if (!v) { this.stroll(a, m, step); return; } m.prey = v.id; m.late = 24; m.go = false; m.creep = 0; }
    const p = this.spot(v), d = B.near(...p), y = v.rig ? v.yaw : v.pose.yaw, back = d > .1 && ((B.x - p[0]) * Math.sin(y) + (B.z - p[1]) * Math.cos(y)) / d < -.15; if ((m.late -= step) < 0) { m.prey = null; m.go = false; m.wait = rnd(5, 10); return; }
    // alone with him: some creep up from behind with the knife, which nobody hears; whoever is noticed doing so shoots
    if (!m.go && d < 15 && G.world.sees(a.pose.head, v.av.headJ) && this.watching(a, v) <= dare) {
      if (!m.creep) { m.creep = Math.random() < .6 && !a.cut[0] ? 1 : 2; m.late = 14; } if (m.creep === 1 && !back && d < 5) m.creep = Math.random() < .5 ? 2 : 1; if (m.creep === 2) m.go = true; else if (d < 1.45 && back) { B.stab(v); m.creep = 0; m.late = 4; return; } }
    this.hunt(a, m, v, m.creep === 1 ? 9 : step, m.go ? 4 : m.creep === 1 ? .7 : 7); if (!m.go) { B.job.fast = 0; B.job.pace = m.creep === 1 ? 4.3 : 3.4; } }
  // just walking about: a while in one place, then on to the next; now and then towards somebody else
  stroll(a, m, step) {
    const B = a.brain, l = this.area; if (m.spot && B.near(...m.spot) > 1.4 && (m.late -= step) > 0 && !this.lost(a, m, step)) { this.job(a, 'stroll', m.spot, 1, { pace: m.hurry ? 4.2 : m.pace }); return; }
    if (m.spot) { m.spot = null; m.hurry = 0; m.stay = rnd(.5, 4.5); } if ((m.stay -= step) > 0) { this.job(a, 'stand', [B.x, B.z, B.y], 4); return; }
    let to = null; if (Math.random() < .3) { const o = pick(this.list.filter(e => !e.dead && e.id !== a.id)), b = o && this.G.match.body(o.id); if (b && b.av && B.near(...this.spot(b)) < 45) to = this.spot(b); } if (!to) { let bs = -1e9; for (let i = 0; i < 9; i++) { const p = pick(l), c = -Math.abs(B.near(...p) - 18) * .5 + rnd(14); if (c > bs) { bs = c; to = p; } } } m.spot = to; m.late = 26; m.lost = 0; }
  away(a, m) { let bs = -1; for (let i = 0; i < 10; i++) { const p = pick(this.area), d = a.brain.near(...p); if (d > bs && d < 40) { bs = d; m.spot = p; } } m.late = 20; m.hurry = 1; }

  // ---------- every frame, for everybody ----------
  update(dt) {
    const G = this.G, P = G.player, M = this.modes, S = M.STAGE_; if ((this.look -= dt) <= 0) { this.look = .2; if (M.hub && M.stage < S.LIVE) this.enrol(); this.dress(); this.glance(); }
    if (M.hub) { if (M.stage !== S.SUMMARY) this.think(dt); if (this.live && (this.rec -= dt) <= 0) { this.rec = .35; this.tread(); } }
    if (this.greet !== undefined && P.playing && !P.dead) { const t = this.greet; this.greet = undefined; G.snd.play(t ? 'slice' : 'bell', null, { v: .8, r: t ? .7 : 1 }); for (const h of G.rig.hands) h.buzz(1, t ? 420 : 160); this.shown = 5; }
    this.shown = Math.max(0, (this.shown || 0) - dt); if (this.trail) this.trail.update(dt); if (P.playing && !P.dead && this.live) this.feel(dt); }
  // the hub remembers where everybody has walked for the last minute and a half
  tread() { const t = this.G.match.time; for (const b of this.G.bodies()) { if (b.dead || b.team > 1 || !b.av) continue; let l = this.steps.get(b.id); if (!l) this.steps.set(b.id, l = []); const [x, z, y] = this.spot(b), q = l[l.length - 1]; if (q && Math.hypot(q[1] - x, q[2] - z) < .75) { continue; } l.push([t, x, z, y]); while (l.length && t - l[0][0] > 100) l.shift(); } }
  // your open hand on somebody's chest: after a second you know, and so does everybody
  feel(dt) {
    const G = this.G, P = G.player, wise = this.mine === DETECTIVE; for (const i of [0, 1]) {
      const h = G.rig.hands[i], me = P.st[i]; let c = null; if (!me.item && !me.role && !h.gripped && !P.cut[i] && !(P.tied > 0)) for (const q of G.match.corpses) { const e = this.entry(q.id); if (!e || (wise ? e.traced && e.found : e.found)) continue; const k = a1.copy(q.av.neck).lerp(q.av.hips, .35), d = Math.min(k.distanceTo(h.p), q.av.headJ.distanceTo(h.p)); if (d < .30) { c = q; break; } }
      if (!c || this.on === c.n) { if (!c) { this.hold[i] = 0; if (this.on && !this.hold[1 - i]) this.on = 0; } continue; } this.hold[i] += dt; h.buzz(.12 + .5 * Math.min(1, this.hold[i] / RULE.touch), 20); this.at = [c, this.hold[i] / RULE.touch];
      if (this.hold[i] >= RULE.touch) { this.hold[i] = .01; this.on = c.n; this.at = null; h.buzz(1, 160); if (this.modes.hub) this.examine(c.n, P); else G.match.tell(['g', 'seek', c.n]); } } if (this.at && !(this.hold[0] > .02 || this.hold[1] > .02)) this.at = null; }
  // which of the things that carry a sign can you see right now?
  glance() {
    const G = this.G, eye = G.player.playing ? G.rig.head : G.fx.eye; this.near.clear(); if (!eye) return; for (const b of G.bodies()) if (!b.dead && b.av && b !== G.player && eye.distanceTo(b.av.headJ) < 45 && G.world.sees(eye, b.av.headJ)) this.near.set(b.id, 1);
    for (const c of G.match.corpses) if (eye.distanceTo(c.av.hips) < 18 && G.world.sees(eye, a1.copy(c.av.hips).setY(c.av.hips.y + .3))) this.near.set(c.n, 1);
    this.gun = null; const P = G.player; if (P.playing && !P.dead && !P.hip && !P.back && !P.st.some(h => h.item && h.item.aim)) { let bd = 26; for (const t of G.loot.list) { if (!'muska'.includes(t.code[0])) continue; const d = Math.hypot(t.p.x - eye.x, t.p.z - eye.z) + Math.abs(t.p.y - G.rig.pos.y) * 5; if (d < bd) { bd = d; this.gun = t; } } } }

  // ---------- news ----------
  event(e, from) { if (e[1] === 'seek') { if (this.modes.hub) this.examine(e[2] | 0, this.G.match.body(from)); } else if (e[1] === 'trail') { const l = []; for (let i = 2; i + 2 < e.length; i += 3) l.push([e[i] / 100, e[i + 1] / 100, e[i + 2] / 100]); this.prints(l); } }
  pack() { return [this.seed | 0, this.wins.join(''), this.list.map(e => [e.id, e.tone, e.part, (e.dead ? 1 : 0) | (e.found ? 2 : 0) | (e.called ? 4 : 0) | (e.traced ? 8 : 0)])]; }
  follow([seed, wins, list]) { this.seed = seed; this.wins = [...String(wins)].map(Number); const was = this.list; this.list = list.map(([id, tone, part, f]) => ({ id, tone, part, dead: !!(f & 1), found: !!(f & 2), called: !!(f & 4), traced: !!(f & 8) })); this.was_ = was; }
  // sounds that go with the news, for everybody
  chime() { let n = 0; for (const e of this.list) n += (e.found ? 1 : 0) + (e.called ? 100 : 0); if (this.told >= 0 && n !== this.told && this.live) { const c = Math.floor(n / 100) - Math.floor(this.told / 100); if (c > 0) this.G.snd.play('horn', null, { v: .22, r: 1.9, wob: 0 }); else if (n % 100 > this.told % 100) this.G.snd.play('bell', null, { v: .35, r: 1.25, wob: 0 }); } this.told = n; }

  // ---------- the display ----------
  strip(H, p, k) {
    const G = this.G, M = this.modes, S = M.STAGE_, P = G.player, live = M.live, me = P.playing && !P.dead, bad = me && this.mine === TRAITOR, l = this.list, w = l.length > 12 ? 7 : 9, all = !me || M.stage === S.SUMMARY; this.chime();
    if (live) { if (me) { const big = this.shown > 0 ? 2 : 1; H.put(SIGN[this.mine], p, k, 0, 11 * big, TONE[this.mine], big); } } else { H.number(Math.ceil(Math.max(0, M.clock - .02)), p, k, 0, 9, GOLD, 'B'); if (M.stage === S.PREP) H.put('lock', p, k, 20, 10, GOLD); else if (M.stage === S.WARMUP) H.put('wait', p, k, 20, 10, GOLD); }
    // a head for everybody. Crossed out: his body has been found (and in which colour: what he was). Traitors know more
    l.forEach((e, i) => { const x = (i - (l.length - 1) / 2) * w, known = e.found || all, out = e.dead && (known || bad), hot = e.called && !out && H.tick * 3 % 1 < .5; H.put('head', p, k, x, -5, out ? DIM : hot ? WHITE : INK[e.tone]); if (e.id === P.id && me) for (const s of [-1, 1]) H.bar(p, k, x + s * 4.5 - .5, -5, 1, 8, WHITE);                       // the one between the two lines is you
      if (out) H.put('cross', p, k, x, -5.5, known ? TONE[e.part] : DIM); if (!out && (e.part === DETECTIVE || (bad || all) && e.part) && M.stage >= S.LIVE) H.bar(p, k, x - 2.5, -14, 5, 2, TONE[e.part]); });
    // the rounds of this match
    for (let i = 0; i < this.rounds; i++) H.bar(p, k, (i - (this.rounds - 1) / 2) * 7 - 3, -19, 6, 3, i < this.wins.length ? TONE[this.wins[i] ? TRAITOR : INNOCENT] : DIM);
    if (this.at) { H.put('hand', p, k, -35, -25, WHITE); H.gauge(p, k, 4, -28, 60, 4, this.at[1], WHITE); } }
  marks(H, eye) {
    const G = this.G, M = this.modes, S = M.STAGE_, P = G.player, k = -.0029, me = P.playing && !P.dead, all = !me || M.stage === S.SUMMARY, bad = me && this.mine === TRAITOR, away = p => Math.max(1, Math.round(eye.distanceTo(p)));
    if (this.gun && M.stage !== S.SUMMARY) { const t = this.gun, p = a1.copy(t.p); p.y += .34; if (eye.distanceTo(p) > 1.3) { H.put('gun', p, k, 0, 7, GOLD); H.number(away(p), p, k, 0, -3, WHITE); } }
    if (M.stage < S.LIVE) return;
    for (const e of this.list) {
      const b = G.match.body(e.id); if (!b || b === P || b.dead || !b.av) continue; const h = b.av.headJ, d = eye.distanceTo(h), see = this.near.has(b.id), show = all ? e.part || see : bad && e.part === TRAITOR || see && (e.part === DETECTIVE || e.called); if (!show || d < 1.1) continue; const p = a2.set(h.x, h.y + .40 + d * .012, h.z);
      const known = all || e.part === DETECTIVE || bad && e.part === TRAITOR; H.put(known ? SIGN[e.part] : 'alarm', p, k, 0, 9, known ? TONE[e.part] : GOLD); if (known && !see) H.number(away(h), p, k, 0, -4, WHITE); }
    for (const c of G.match.corpses) { const e = this.entry(c.id); if (!e || !this.near.has(c.n) || this.at && this.at[0] === c) continue; const p = a3.copy(c.av.neck).lerp(c.av.hips, .4), d = eye.distanceTo(p); p.y += .42 + d * .01; if (e.found) { H.put(SIGN[e.part], p, k, 0, 7, TONE[e.part]); if (me && this.mine === DETECTIVE && !e.traced && d < 9) H.put('hand', p, k, 0, 20, BLUE); } else if (d < 9 && me) H.put('hand', p, k, 0, 7, WHITE); } }
  score(H, p, k, e) { const w = this.modes.winner, l = this.list, gap = Math.min(14, 190 / l.length); H.put(w ? 'horns' : 'halo', p, k * e, 0, 34, TONE[w ? TRAITOR : INNOCENT], 2.5); l.forEach((q, i) => { const x = (i - (l.length - 1) / 2) * gap; H.put('head', p, k * e, x, 0, q.dead ? INK[q.tone].map(v => v * .4) : INK[q.tone], gap < 12 ? 1 : 1.4); if (q.dead) H.put('cross', p, k * e, x, 0, DIM, 1.2); H.put(SIGN[q.part], p, k * e, x, -13, TONE[q.part]); }); }
}

// ---------- footprints that only the detective sees: they appear one after the other, the way the killer went ----------
class Prints {
  constructor(G) {
    this.G = G; const P = [], I = [], quad = (x0, x1, z0, z1, a, b) => { const o = P.length / 3; P.push(x0, 0, z0, x1, 0, z0, x1 - a, 0, z1, x0 + b, 0, z1); I.push(o, o + 2, o + 1, o, o + 3, o + 2); }; quad(-.045, .045, .02, .15, .012, .012); quad(-.036, .036, -.12, -.02, 0, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = G.flat([.25, .62, 1.25]); m.side = THREE.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.vertexShader = 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }';
    this.mesh = new THREE.InstancedMesh(g, m, TRAIL * 2); this.mesh.frustumCulled = false; this.mesh.visible = false; G.scene.add(this.mesh); this.n = this.t = 0; }
  lay(l) {
    const W = this.G.world, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0); let n = 0; for (let i = 0; i + 1 < l.length && n < TRAIL * 2; i++) { const [x, z, y] = l[i], [u, w, v] = l[i + 1], d = Math.hypot(u - x, w - z); if (d < .1 || d > 3) continue; const yaw = Math.atan2(u - x, w - z), s = n % 2 ? 1 : -1; q.setFromAxisAngle(up, yaw + s * .1); const px = (x + u) / 2 + Math.cos(yaw) * .1 * s, pz = (z + w) / 2 - Math.sin(yaw) * .1 * s, h = W.floor(px, pz, Math.max(y, v)); if (Math.abs(h - y) > 1.2) continue; M.compose(a1.set(px, h + .018, pz), q, a2.set(1.15, 1, 1.15)); this.mesh.setMatrixAt(n++, M); } this.n = n; this.t = 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = 0; this.mesh.visible = n > 0; }
  update(dt) { if (!this.mesh.visible) return; this.t += dt; const from = Math.max(0, Math.floor((this.t - 34) * 14)); this.mesh.count = clamp(Math.floor(this.t * 14), 0, this.n); if (from > 0) this.mesh.visible = this.t < 36; }
  hide() { this.mesh.visible = false; }
}
