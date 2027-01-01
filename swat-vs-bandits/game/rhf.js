// RUN HIDE FIGHT: one of them is a killer, and all the others have nothing but their hands.
//
//   the others     look like the hostage, a bag over the head and nothing in their pockets. Twenty seconds to run and hide. Doors can be pulled shut and blocked
//                  with whatever stands about; mugs, bricks and chairs can be thrown at him (doors.js, things.js)
//   the killer     has an old carbine (carbine.js) and a knife. He waits while the others run; then he has to find them all. A door that is shut he knocks down,
//                  or he shoots its lock or its hinges off
//   the police     come when the clock is at zero: everybody he has killed until then, in SWAT gear. The more he has killed, the more there are. Whoever dies
//                  after that joins them a few seconds later. A policeman who is shot stays dead
// The killer wins when nobody is left who hides. The others win when he is dead, or when he has not managed it two minutes after the police came.
//
// The hub picks the killer, judges and thinks for the computer players; everybody else is told (pack / follow). See gamemode.js for the questions that are asked here.
import * as THREE from 'three';
import { clamp, lerp, rnd, pick } from './look.js';
import { band, colour, INK } from './bands.js';
import { M4 } from './items.js';
import { Carbine } from './carbine.js';
import { Things } from './things.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), a3 = V(), r2 = v => Math.round(v * 100);

export const KIND = { PREY: 0, KILLER: 1, COP: 2 };
const { PREY, KILLER, COP } = KIND, CLOTHES = [5, 6, null];                              // what each of them wears: the hostage's things, the killer's, his own
const RED = [1, .24, .16], BLUE = [.34, .60, 1], WHITE = [.95, .94, .86], GOLD = [1, .74, .18], DIM = [.27, .29, .30];
export const RULE = {
  rounds: 5, crew: 10,                                                                  // rounds in a match, every time with another killer; how many take part when there are not enough people
  run: 20,                                                                              // seconds to hide before the killer may move
  wait: 200, siege: 100,                                                                // seconds until the police come, and until it is over after that
  back: 8, least: 2,                                                                    // seconds until somebody who dies later comes back as a policeman; there are at least this many of them
  things: 60,                                                                           // how many things lie about
  tough: { gun: .24, thing: .55, knife: .7 },                                           // how much of a hit the killer feels
  claws: { bot: 2.3, gun: 1.25, knife: 2.0 },                                           // how much worse his own hits are
  sharp: [1, 1, .72]                                                                    // how good the computer players are: the hunted, the killer, the police
};

export class Hunt {
  constructor(G, modes) {
    this.G = G; this.modes = modes; this.mixed = false;
    this.length = [0, 8, RULE.run, RULE.wait, 9];                                       // seconds for each stage
    this.rounds = RULE.rounds; this.list = []; const own = this; Object.defineProperty(this.length, 3, { get: () => Math.round((own.set.wait || RULE.wait) * (1 + Math.max(0, own.list.length - RULE.crew) * .05)) });                 // more people take him longer
    this.wins = []; this.had = new Map(); this.home = new Map(); this.tones = new Map(); this.things = new Things(G); this.siren = null; this.clear(); }
  clear() { this.here = false; this.fled = false; this.ping = null; this.pinged = 0; this.pingT = 9; this.look = this.t = this.beat = this.full = 0; this.turn = 0; this.news = null; }
  entry(id) { return this.list.find(e => e.id === id) || null; }
  kind(b) { const e = b && this.entry(b.id); return e ? e.kind : PREY; }
  get mine() { return this.kind(this.G.player); }
  get live() { return this.modes.live; }
  // what is special about this map (sites.js)
  get set() { return this.modes.site && this.modes.site.rhf || {}; }
  // the one all this is about
  get beast() { const e = this.list.find(e => e.kind === KILLER); return e ? this.G.match.body(e.id) : null; }
  alive(k) { return this.list.filter(e => e.kind === k && !e.dead); }

  // ---------- questions ----------
  sharp(a) { const k = this.kind(a), s = this.set.sharp; return k && s ? s[k - 1] : RULE.sharp[k]; }
  wild(a) { return this.kind(a) === KILLER; }
  foe(a, b) { return this.wild(a) !== this.wild(b); }
  pal(a, b) { return !this.wild(a) && !this.wild(b); }
  wants(a, b) { if (!this.live || b.team > 1) return false; const k = this.kind(a); return k === KILLER ? !this.wild(b) : k === COP && this.wild(b); }
  radio(a, b) { return this.kind(a) === COP && this.kind(b) === COP; }
  // only the police may take something from the weapon tables; and before the round begins the killer has to wait
  tables(b) { return this.kind(b) === COP; }
  pace(b) { return this.wild(b) && !this.live && this.modes.stage !== this.modes.STAGE_.SUMMARY ? 0 : 1; }
  get area() { const W = this.G.world, f = this.set.field, l = this.modes.scripts.ttt.area; return !f ? l : W.hunt_ ||= l.filter(p => p[0] > f[0] && p[0] < f[1] && p[1] > f[2] && p[1] < f[3]); }
  spot(b) { return this.modes.scripts.ttt.spot(b); }
  // the killer starts at the far end of the map, the police at the other one, everybody else somewhere in between, well away from him and from each other
  spawns(team, who) {
    const W = this.G.world, k = this.kind(who); if (k === COP) return W.spawn.s; const b = W.spawn.b[0]; if (k === KILLER) return [b]; const t = this.G.match.time, l = this.area; if (!this.used || t - this.usedAt > 1) this.used = []; this.usedAt = t; let best = null, bs = -1;
    for (let i = 0; i < 26; i++) { const p = pick(l), d = Math.min(9 + rnd(3), Math.hypot(b[0] - p[0], b[1] - p[1], ((b[3] || 0) - (p[2] || 0)) * 2) * .5, ...this.used.map(q => Math.hypot(q[0] - p[0], q[1] - p[1], ((q[2] || 0) - (p[2] || 0)) * 2))); if (d > bs) { bs = d; best = p; } } this.used.push(best); return [[best[0], best[1], rnd(Math.PI * 2), best[2]]]; }

  // ---------- the course of a match ----------
  start() { this.list = []; this.wins = []; this.tones.clear(); this.had.clear(); this.home.clear(); this.clear(); }
  // everybody goes back to the side he came from
  stop() {
    const G = this.G, P = G.player, M = G.match, H = this.modes.hud; if (H) { H.mesh.renderOrder = 1010; H.mesh.material.transparent = false; } G.doors.arm(false); this.things.clear(); this.hush(); for (const c of M.corpses) band(c.av, -1); if (P.av) band(P.av, -1);
    for (const a of G.actors.values()) { if (a.av) band(a.av, -1); if (a.look !== a.own) a.dressAs(null); if (a.brain) { a.brain.mind = null; a.brain.job = null; a.brain.thing = a.brain.toss = null; } if (M.hub && a.team < 2) { const t = this.home.get(a.id); if (t !== undefined && t !== a.team) a.setTeam(t); } }
    if (M.hub && P.playing) { const t = this.home.get(P.id); if (t !== undefined && t !== P.team) { P.team = t; P.suit = -1; } } this.list = []; this.wins = []; this.home.clear(); this.clear(); }
  over() { if (this.modes.round < this.rounds) return -1; const s = this.G.match.score; return s[1] > s[0] ? 1 : 0; }
  // computer players take the empty places, whatever side they are on
  fill() { const G = this.G, M = G.match, bots = [...G.actors.values()].filter(a => a.brain && a.team < 2), want = M.crewRoom(Math.max(0, RULE.crew - M.people.length)); if (bots.length < want) M.enlist(0); else if (bots.length > want) { const o = bots.find(a => M.out.has(a.id) && this.kind(a) !== KILLER) || bots.find(a => this.kind(a) !== KILLER) || bots[0]; this.list = this.list.filter(e => e.id !== o.id); M.dismiss(o); } }
  enrol() {
    const G = this.G, all = [...G.actors.values()].filter(a => a.team < 2); if (G.player.playing) all.push(G.player); this.list = this.list.filter(e => all.some(b => b.id === e.id));
    for (const b of all) { if (this.entry(b.id)) continue; if (!this.home.has(b.id)) this.home.set(b.id, b.team); let k = this.tones.get(b.id); if (k === undefined || this.list.some(e => e.tone === k)) { k = colour(i => this.list.some(e => e.tone === i)); this.tones.set(b.id, k); }
      // whoever comes in while a round is being played comes with the police
      const late = this.modes.stage >= this.modes.STAGE_.LIVE; this.list.push({ id: b.id, tone: k, kind: PREY, dead: late, back: late && this.here ? RULE.back : 0 });
      if (late && G.match.hub && !b.brain) { if (b.team !== 0) { if (b === G.player) b.newRound(0); else b.setTeam(0); } if (b === G.player) b.watch(); else if (!b.dead) b.sitOut(); this.full = 0; } } }
  // before a round: who is the killer? Whoever has waited longest is the most likely, and people more than computer players
  choose() {
    this.seed = 1 + Math.floor(rnd(1e6)); this.enrol(); const r = this.modes.round, M = this.G.match, luck = e => rnd(2.2) + Math.min(4, r - (this.had.get(e.id) ?? 0)) * .6 + (M.body(e.id) && !M.body(e.id).brain ? .6 : 0), k = this.list.map(e => [luck(e), e]).sort((a, b) => b[0] - a[0])[0]; for (const e of this.list) { e.kind = PREY; e.dead = false; e.back = 0; } if (k) { k[1].kind = KILLER; this.had.set(k[1].id, r); } this.clear(); this.sides(); }
  // the killer is one side, everybody else the other
  sides() { const P = this.G.player; for (const e of this.list) { const b = this.G.match.body(e.id), t = e.kind === KILLER ? 1 : 0; if (!b || b.team === t) continue; if (b === P) { P.suit = CLOTHES[e.kind]; P.setTeam(t); } else b.setTeam(t); } }

  enter(stage) {
    const G = this.G, M = this.modes, S = M.STAGE_, P = G.player;
    if (stage === S.PREP) {
      this.here = false; this.ping = null; G.doors.arm(false); G.doors.arm(true); const k = this.mine; for (const a of G.actors.values()) if (M.hub && a.brain) this.equip(a); P.empty(CLOTHES[k]); if (k === KILLER && P.playing) { P.back = new Carbine(G.bin); } this.dress(); const L = G.place.level; this.things.scatter(this.seed || 1, { tops: L.tops || [], floor: L.nooks || this.area.map(p => [p[0], p[2] || 0, p[1]]), rooms: this.rooms.map(r => p => this.near(r, { x: p[0], y: p[1], z: p[2] })) }, this.set.things || RULE.things); }
    if (stage >= S.LIVE && !G.doors.armed) { G.doors.arm(true); if (this.news) G.doors.follow(this.news); }                                                                                                                   // you have come in late
    if (stage === S.LIVE) { if (P.playing && !P.dead) for (const h of G.rig.hands) h.buzz(1, this.mine === KILLER ? 420 : 160); this.shown = 5; }
    if (stage === S.SUMMARY) this.hush(2); }
  // what a computer player carries, and what is on his mind
  equip(a) { const B = a.brain, k = this.kind(a); B.job = null; B.thing = B.toss = null; if (k === KILLER) { B.arm(); B.takeUp('j1', 1); a.show(3, ''); } else if (k === PREY) B.empty(); else { B.arm(); a.show(1, B.code); } B.mind = this.mind(); }
  mind() { return { mood: '', t: rnd(.2, 1), room: null, spot: null, stay: 0, late: 0, lost: 0, nerve: Math.random(), door: null, lead: null, seen: -99, cold: 0, face: rnd(6.28), pace: rnd(4.0, 4.8), noise: null, prey: null }; }
  // everybody's clothes and armbands
  dress() { const G = this.G, P = G.player, early = this.modes.stage < this.modes.STAGE_.PREP; if (early) return; for (const e of this.list) { const b = G.match.body(e.id); if (!b) continue; if (b !== P && !(e.kind !== COP && b.dead)) { const l = CLOTHES[e.kind]; if (b.look !== (l ?? b.own)) b.dressAs(l); } if (b.av && !b.dead) band(b.av, e.kind === PREY ? e.tone : -1); } }

  // ---------- who has done what (the hub) ----------
  damage(s, v, amount, part, weapon) {
    if (!this.live) return 0; const R = RULE; if (this.wild(v)) amount *= weapon === 'thing' ? R.tough.thing : weapon === 'knife' ? R.tough.knife : R.tough.gun; if (this.wild(s) && s !== v) amount *= weapon === 'knife' ? R.claws.knife : weapon === 'thing' ? 1 : s.brain ? R.claws.bot : R.claws.gun;
    if (v.brain && v.brain.mind) v.brain.mind.cold = 0; return amount; }
  killed(v, s) { const e = this.entry(v.id); if (!e) return; e.dead = true; if (v.brain) { if (v.brain.thing) v.brain.spill(); v.brain.unhand(true); } if (s && s !== v && s.brain && s.brain.mind && this.kind(s) === KILLER) s.brain.mind.paper = this.G.match.time + .5; if (e.kind === PREY && this.here) e.back = RULE.back; }
  gone(id) { const e = this.entry(id); if (!e) return; if (e.kind === KILLER && this.live) this.fled = true; this.list = this.list.filter(q => q !== e); }
  // a newcomer in the middle of a round: whose place can he have, and what does he become (gamemode.js)
  spare(b) { const e = this.entry(b.id); return !!e && !e.dead && e.kind !== KILLER; }
  role(b) { return this.kind(b); }
  relieve(o, a) { this.list = this.list.filter(e => e.id !== a.id); if (!this.home.has(a.id)) this.home.set(a.id, a.team); const e = this.entry(o.id); this.tones.delete(o.id); this.home.delete(o.id); this.tones.set(a.id, e.tone); e.id = a.id; if (a.team !== 0) { a.setTeam(0); a.sitOut(); } }
  placed(k) { const P = this.G.player; this.asked = this.modes.round; if (k === COP) this.badge(); else { P.empty(CLOTHES[k]); if (k === KILLER) P.back = new Carbine(this.G.bin); } this.shown = 5; }
  rename(old, now) { const e = this.entry(old); if (e) e.id = now; for (const m of [this.tones, this.had, this.home]) if (m.has(old)) { m.set(now, m.get(old)); m.delete(old); } }
  judge() {
    // the killer is dead, or gone, or the police have put handcuffs on him
    const M = this.modes, K = this.alive(KILLER)[0], b = K && this.G.match.body(K.id); if (!K || this.fled || b && b.tied) { M.win(0, 1); return; } if (!this.alive(PREY).length) { M.win(1, 1); return; }
    if (M.clock > 0) return; if (this.here) M.win(0, 3); else this.arrive(); }
  won(team) { this.wins.push(team); }

  // ---------- the police (the hub) ----------
  arrive() {
    const G = this.G, M = G.match; this.here = true; this.modes.clock = RULE.siege; for (const e of this.list) if (e.kind === PREY && e.dead) this.recruit(e);
    for (let n = this.alive(COP).length; n < RULE.least; n++) { const a = M.enlist(0), e = { id: a.id, tone: 0, kind: COP, dead: false, back: 0 }; this.list.push(e); this.recruit(e); } G.snd.play('horn', null, { v: .5, wob: 0, r: 1.5 }); this.pingT = 4; }
  // one of the dead comes back as a policeman
  recruit(e) {
    const G = this.G, b = G.match.body(e.id); e.kind = COP; e.dead = false; e.back = 0; if (!b) return; if (b === G.player) { this.badge(); return; } if (!b.brain) { b.fresh = false; b.dressAs(null); return; }                                    // somebody else's game does it for himself when it hears the news
    b.dressAs(null); G.match.revive(b); b.safe = 1.5; b.brain.arm(); b.brain.spawn(); this.equip(b); G.match.tell(['r', b.id, 0]); }
  // that is you: SWAT gear, and a loaded carbine on your hip
  badge() { const G = this.G, P = G.player; if (!P.playing) return; P.empty(null); const x = new M4(G.bin); x.chamber = true; P.hip = x; for (const h of G.rig.hands) h.buzz(1, 300); G.snd.play('radioOn', null, { v: .7 }); this.shown = 5; }

  // ---------- sounds that go on ----------
  hush(t = .3) { if (this.siren) { this.siren.stop(t); this.siren = null; } }
  // something was loud: a thing that fell, a door that fell shut. The killer's computer player may go and look. own: it was him
  racket(p, sp, q, own) { const M = this.modes; if (!M.hub || !this.live) return; for (const a of this.G.actors.values()) { const B = a.brain, m = B && B.mind; if (!m || a.dead) continue; const d = Math.hypot(p.x - B.x, p.z - B.z, (p.y - B.y - 1) * 2); if (this.wild(a)) { if (!own && d < 7 + sp * 3 && Math.random() < .8) m.noise = { p: [p.x, p.z, this.G.world.decks ? this.G.world.floor(p.x, p.z, p.y) : undefined], t: this.G.match.time }; } else if (q && m.room && m.room.doors.includes(q)) m.alarm = { q, t: this.G.match.time }; } }

  // ================================================================== the computer players
  job(a, kind, p, r, more) { a.brain.job = { kind, x: p[0], z: p[1], y: this.G.world.decks ? p[2] : undefined, r, bare: this.kind(a) === PREY ? 1 : 0, ...more }; }
  // without a gun: the hunted never have one, the others get theirs back (bots.js)
  fetch(B) { return this.kind(B.a) === PREY; }
  lost(a, m, step) { const B = a.brain; m.lost = B.path.length || B.target ? 0 : (m.lost || 0) + step; return m.lost > 1.6; }
  sees(a, b) { return this.G.world.sees(a1.copy(a.pose.head), a2.copy(b.av.headJ)) || this.G.world.sees(a1, a2.copy(b.av.neck).lerp(b.av.hips, .5)); }
  // what lies behind doors: every part of the road map that is cut off when all doors are shut, unless it is the big one that holds the building together
  get rooms() {
    const W = this.G.world, H = W.hatch, N = W.nav; if (!H) return []; if (H.rooms) return H.rooms; const of = new Int32Array(N.p.length).fill(-1), l = []; for (let i = 0; i < N.p.length; i++) { if (of[i] >= 0) continue; const k = l.length, nodes = [i], doors = new Set(); of[i] = k; for (let j = 0; j < nodes.length; j++) for (const m of N.l[nodes[j]]) { const q = H.links.get(nodes[j] * 8192 + m) || H.links.get(m * 8192 + nodes[j]); if (q) { doors.add(q); continue; } if (of[m] < 0) { of[m] = k; nodes.push(m); } } l.push({ nodes, doors: [...doors] }); }
    const big = l.reduce((a, b) => b.nodes.length > a.nodes.length ? b : a, l[0]); H.of = of; H.all = l; return H.rooms = l.filter(r => r !== big && r.doors.length > 0 && r.doors.length < 4 && r.nodes.length > 2).map(r => { const c = [0, 0, 0]; for (const n of r.nodes) for (let i = 0; i < 3; i++) c[i] += (N.p[n][i] || 0) / r.nodes.length; r.at = c; return r; }); }
  within(r, B) { const N = this.G.world.nav.p; return r.nodes.some(n => Math.abs(N[n][0] - B.x) < 1.3 && Math.abs(N[n][1] - B.z) < 1.3 && Math.abs((N[n][2] || 0) - B.y) < 1.4 && Math.hypot(N[n][0] - B.x, N[n][1] - B.z) < 1.2 && this.G.world.open(B.x, B.z, N[n][0], N[n][1], 0, B.y, N[n][2])); }
  // on which side of a door this room lies
  inner(r, q) { const N = this.G.world.nav.p; let s = 0; for (const n of r.nodes) { const [u, v] = q.way(N[n][0], N[n][1]), d = Math.hypot(u - q.w / 2, v); if (d < 5) s += Math.sign(v) / (d + .3); } return s < 0 ? -1 : 1; }

  // four times a second for every one of them, but never two in the same picture
  think(dt) { const l = [...this.G.actors.values()].filter(a => a.brain && a.brain.mind && !a.dead && a.av); this.t += Math.min(1, dt * l.length / .25); if (this.t < 1 || !l.length) return; this.t -= 1; this.turn = (this.turn + 1) % l.length; this.decide(l[this.turn], .25); }
  decide(a, step) { const B = a.brain, m = B.mind, k = this.kind(a); if (a.tied || B.quit || B.toss) { B.job = null; return; } if (k === KILLER) this.stalk(a, m, step); else if (k === COP) this.raid(a, m, step); else this.hide(a, m, step); }

  // ---------- one of those who hide ----------
  hide(a, m, step) {
    const G = this.G, B = a.brain, K = this.beast, now = G.match.time, up = K && !K.dead && K.av && this.live, kd = up ? B.near(K.av.hips.x, K.av.hips.z, K.av.hips.y - .9) : 99, sees = up && kd < 28 && this.sees(a, K); if (sees) { m.seen = now; m.at = [K.av.hips.x, K.av.hips.z]; } B.lowT = 0;
    // he is there: throw something, then run; with nowhere to go, throw first
    if (sees && kd < 17) {
      if (B.thing && kd > 1.1 && kd < 5 + m.nerve * 4 && Math.random() < .55) { B.hurl(K); B.job = null; m.mood = 'flee'; m.t = 0; return; }
      if (m.mood !== 'flee' || (m.t -= step) <= 0 || this.lost(a, m, step)) { this.flee(a, m, K); m.mood = 'flee'; m.t = rnd(1.4, 2.6); m.lost = 0; } return; }
    if (m.mood === 'flee') { if (now - m.seen < 3.5 && m.spot && B.near(...m.spot) > 1.2 && !this.lost(a, m, step)) return; m.mood = ''; m.room = m.spot = null; m.cold = 0; }
    // somebody is at the door of this room: get up; the brave ones hold it
    if (m.alarm && now - m.alarm.t < 5 && m.mood === 'sit') { const q = m.alarm.q; if (q.off) { m.alarm = null; if (Math.random() < .5) { m.mood = ''; m.room = m.spot = null; } } else { const s = this.inner(m.room, q), p = q.spot(q.w * .72, s * .62, a3); if (m.nerve > .62 && (!q.by || q.by === a.id)) { this.job(a, 'hold', [p.x, p.z, q.y], .3, { face: [q.x, q.z] }); if (B.near(p.x, p.z, q.y) < .6) q.by = a.id; } else if (B.job) { B.job.low = 0; B.job.face = [q.x, q.z]; } return; } }
    // the way in there is blocked
    if (m.out) { if (m.room && m.room.doors.includes(m.out)) { m.no = m.room; m.noT = now + 25; m.room = m.spot = null; } m.out = null; }
    // a place to hide
    if (!m.room && !m.spot || (m.late -= step) < 0 && m.mood !== 'sit') this.settle(a, m, K); const R = m.room, inside = R && this.within(R, B);
    if (m.mood === 'go') { if (this.lost(a, m, step)) { m.room = m.spot = null; m.lost = 0; return; } if (inside || !R && B.near(...m.spot) < 1.3) { m.mood = R ? 'shut' : 'take'; m.t = 6; m.door = null; } else { this.job(a, 'run', m.spot, .8, { pace: m.pace }); return; } }
    // shut the doors behind him, but wait for the others who are on their way here
    if (m.mood === 'shut') {
      const open = R.doors.filter(q => !q.off && q.k > .02 && G.doors.most(q) === 1), more = this.list.some(e => { const b = e.kind === PREY && !e.dead && e.id !== a.id && G.match.body(e.id); return b && b.brain && b.brain.mind && b.brain.mind.room === R && b.brain.mind.mood === 'go' && b.brain.near(...R.at) < 14; }); if ((m.t -= step) < 0 || !open.length) { m.mood = 'take'; m.t = 7; return; } if (more && m.t > 1.5) { this.job(a, 'wait', m.spot, .8, { pace: 3.4 }); return; }
      const q = open.sort((x, y) => B.near(x.x, x.z, x.y) - B.near(y.x, y.z, y.y))[0], s = this.inner(R, q), p = q.spot(q.w * .7, s * (Math.sign(q.way(q.x + Math.sin(q.rest), q.z + Math.cos(q.rest))[1]) === s ? 1.45 : .75), a3); this.job(a, 'shut', [p.x, p.z, q.y], .35, { pace: 3.8, face: [q.x, q.z] }); if (B.near(p.x, p.z, q.y) < 1.0) { if (q.goal !== 0) G.doors.swing(q, 0); m.t = Math.max(m.t, 1.6); } return; }
    // something to throw, if there is anything near
    if (m.mood === 'take') { if (B.thing || (m.t -= step) < 0) { m.mood = 'sit'; m.stay = rnd(30, 70); return; } let t = m.want ? G.loot.find(m.want) : null; if (!t) { m.want = 0; let bd = 7; for (const q of G.loot.list) { if (!this.things.mine(q)) continue; const d = B.near(q.p.x, q.p.z, q.p.y - .4) + rnd(1.5); if (d < bd && (!R || this.near(R, q.p)) && !this.taken(q.id, a)) { bd = d; t = q; } } if (!t) { m.mood = 'sit'; m.stay = rnd(30, 70); return; } m.want = t.id; } this.job(a, 'take', [t.p.x, t.p.z, B.y], .75, { pace: 3 }); if (B.near(t.p.x, t.p.z) < 1.15) { this.grab(a, t); m.want = 0; m.mood = 'sit'; m.stay = rnd(30, 70); } return; }
    // sit still. After a long time in one place he tries another one
    if (m.mood === 'sit') { if (now - m.seen > 12 && (m.stay -= step) < 0 && kd > 18) { m.mood = ''; m.room = m.spot = null; return; } const q = R && R.doors[0], f = q ? [q.x, q.z] : m.at || null; this.job(a, 'sit', m.spot, .55, { pace: 2.6, low: 1, ...(f ? { face: f } : {}) }); if (B.near(...m.spot) > .8 && this.lost(a, m, step)) m.spot = [B.x, B.z, B.y]; return; }
    m.mood = 'go'; }
  near(r, p) { const N = this.G.world.nav.p; return r.nodes.some(n => Math.hypot(N[n][0] - p.x, N[n][1] - p.z) < 2.2 && Math.abs((N[n][2] || 0) - p.y) < 1.6); }
  taken(id, a) { for (const b of this.G.actors.values()) if (b !== a && b.brain && b.brain.mind && b.brain.mind.want === id) return true; return false; }
  grab(a, t) { const id = t.id, k = parseInt(t.code[1], 36); this.G.loot.claim(id, a.id); a.brain.thing = { id, k }; }
  // where to: a room with a door if there is one, otherwise a corner nobody can see from afar
  settle(a, m, K) {
    const G = this.G, B = a.brain, N = G.world.nav.p, L = this.rooms, k = K && K.av && !K.dead ? K.av.hips : null, full = r => this.list.filter(e => { const b = e.id !== a.id && !e.dead && G.match.body(e.id); return b && b.brain && b.brain.mind && b.brain.mind.room === r; }).length; m.room = null; m.spot = null; m.late = 40; m.lost = 0; m.mood = 'go';
    if (L.length) { let bs = -1e9; for (const r of L) { const whole = r.doors.filter(q => !q.off).length; if (whole < r.doors.length || r === m.no && G.match.time < m.noT) continue; const d = B.near(...r.at), dk = k ? Math.hypot(k.x - r.at[0], k.z - r.at[1], (k.y - .9 - r.at[2]) * 3) : 30, c = -d * .45 + Math.min(26, dk) * .5 - full(r) * 9 - r.doors.length * 2 + rnd(12); if (c > bs) { bs = c; m.room = r; } } }
    if (m.room) { const R = m.room; let bs = -1e9; for (let i = 0; i < 12; i++) { const p = N[pick(R.nodes)], d = Math.min(9, ...R.doors.map(q => Math.hypot(p[0] - q.x, p[1] - q.z))), out = R.doors.some(q => G.world.own.ray(q.x + Math.sin(q.shut) * .6, q.y + 1.3, q.z + Math.cos(q.shut) * .6, ...dir(q.x + Math.sin(q.shut) * .6, q.z + Math.cos(q.shut) * .6, p), dist(q, p) - .3, true) >= dist(q, p) - .3), c = d + (out ? 0 : 5) + rnd(3) - (this.list.some(e => { const b = e.id !== a.id && G.match.body(e.id); return b && b.brain && b.brain.mind && b.brain.mind.spot && Math.hypot(b.brain.mind.spot[0] - p[0], b.brain.mind.spot[1] - p[1]) < .9; }) ? 6 : 0); if (c > bs) { bs = c; m.spot = p; } } return; }
    const l = this.area; let bs = -1e9; for (let i = 0; i < 16; i++) { const p = pick(l), d = B.near(...p), dk = k ? Math.hypot(k.x - p[0], k.z - p[1], (k.y - .9 - (p[2] || 0)) * 3) : 30, c = -Math.abs(d - 14) * .4 + Math.min(34, dk) * .8 - this.bare(p) * 22 + rnd(8); if (c > bs) { bs = c; m.spot = p; } } }
  // how open a place is: how many of some directions you can look far in, 0 to 1
  bare(p) { const W = this.G.world, y = (p[2] ?? W.floor(p[0], p[1], 0)) + 1.1; let n = 0; for (let i = 0; i < 8; i++) { const a = i * .785; if (W.own.ray(p[0], y, p[1], Math.sin(a), 0, Math.cos(a), 9, true) >= 9) n++; } return n / 8; }
  // away from him, round a corner if there is one
  flee(a, m, K) {
    const G = this.G, B = a.brain, W = G.world, l = this.area, k = K.av.hips, ang = Math.atan2(k.x - B.x, k.z - B.z); let best = null, bs = -1e9; for (let i = 0; i < 18; i++) { const p = pick(l), d = B.near(...p); if (d > 34 || d < 4) continue; const dk = Math.hypot(k.x - p[0], k.z - p[1], (k.y - .9 - (p[2] || 0)) * 3), t = Math.abs(((Math.atan2(p[0] - B.x, p[1] - B.z) - ang + 9.4248) % 6.2832) - 3.1416), c = Math.min(30, dk) - d * .35 - (t < .8 ? 14 : t < 1.4 ? 5 : 0) + (W.sees(a1.set(k.x, k.y + .7, k.z), a2.set(p[0], (p[2] ?? k.y - .9) + 1.3, p[1])) ? -8 : 0) + rnd(6); if (c > bs) { bs = c; best = p; } }
    if (best) { m.spot = best; this.job(a, 'flee', best, 1, { fast: 1, pace: 4.9 }); } m.room = null; }

  // ---------- the killer ----------
  stalk(a, m, step) {
    const G = this.G, B = a.brain, now = G.match.time; if (!this.live) { B.job = null; B.path = []; B.goal = [B.x, B.z, B.y]; return; } if (!B.unarmed && B.code[0] !== 'j') { B.takeUp('j1', 1); a.show(3, ''); } const T = B.target;
    // he has got somebody and nobody else is about: out comes a paper with a heart on it
    if (B.love) { if (T && T.av || (a.stun || 0) > 0) B.unhand(true); else { this.job(a, 'letter', [B.x, B.z, B.y], 3); B.path = []; B.goal = [B.x, B.z, B.y]; return; } } else if (m.paper && now > m.paper && !(T && T.av)) { if (now - m.paper < 5 && !B.slash && !a.cut[0] && !B.unarmed && B.busy <= 0) B.love = { t: 0 }; m.paper = 0; }
    // he has somebody in sight: straight at him, shooting on the way
    if (T && T.av) { m.lead = null; m.prey = T.id; this.job(a, 'chase', this.spot(T), 1.0, { press: 2, pace: 3.9, fast: 1 }); return; }
    if (B.lastT > 0 && B.last) { this.job(a, 'follow', B.last, 1.2, { pace: 4.6 }); if (B.near(...B.last) < 1.4) B.last = null; m.lead = null; return; }
    if (m.noise && now - m.noise.t < 5) { m.lead = m.noise.p; m.noise = null; m.late = 24; m.stay = rnd(.8, 1.6); m.lost = 0; }
    if (m.lead && B.near(...m.lead) > 1.4 && (m.late -= step) > 0 && !this.lost(a, m, step)) { this.job(a, 'stalk', m.lead, 1.2, { pace: 3.9 }); return; }
    if (m.lead) { m.lead = null; m.stay = rnd(.7, 1.8); } if ((m.stay -= step) > 0) { this.job(a, 'stand', [B.x, B.z, B.y], 3); return; }
    // somebody will be about there: not where exactly, but he has a nose for it
    let best = null, bs = -1e9; for (const e of this.list) { if (e.kind === KILLER || e.dead) continue; const b = G.match.body(e.id); if (!b || !b.av) continue; const p = this.spot(b), d = B.near(...p), c = -d * (e.kind === COP ? .6 : 1) + rnd(14) - (e.id === m.prey && now - (m.gaveUp || -99) < 20 ? 18 : 0); if (c > bs) { bs = c; best = [e.id, p]; } } if (!best) { B.job = null; return; } if (m.prey === best[0]) m.gaveUp = now; m.prey = best[0]; const p = best[1], l = this.area.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 5 && Math.abs((q[2] || 0) - (p[2] || 0)) < 1.5); m.lead = l.length && this.alive(PREY).length > 3 ? pick(l) : p; m.late = 26; m.lost = 0; }

  // ---------- the police ----------
  raid(a, m, step) {
    const B = a.brain, K = this.beast; if (!K || K.dead || !K.av || !this.live) { B.job = null; return; } if (B.target === K) { this.job(a, 'attack', this.spot(K), 9, { press: 2, pace: 3.4 }); return; } if (!m.lead || (m.late -= step) < 0 || B.near(...m.lead) < 1.6 || this.lost(a, m, step)) { const p = this.spot(K), l = this.area.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 6 && Math.abs((q[2] || 0) - (p[2] || 0)) < 1.5); m.lead = l.length && Math.random() < .5 ? pick(l) : p; m.late = rnd(3, 5); m.lost = 0; } this.job(a, 'raid', m.lead, 1.3, { fast: 1, pace: 4.4 }); }

  // ================================================================== every frame, for everybody
  update(dt) {
    const G = this.G, P = G.player, M = this.modes, S = M.STAGE_; this.things.update(dt); G.doors.update(dt); if ((this.look -= dt) <= 0) { this.look = .2; if (M.hub) this.enrol(); this.dress(); this.glance(); }
    if (M.hub && this.live) { for (const e of this.list) if (e.dead && e.back > 0 && (e.back -= dt) <= 0) this.recruit(e); this.tips(dt); }
    if (M.hub && M.stage !== S.SUMMARY && M.stage >= S.PREP) this.think(dt);
    // before it starts the killer sees nothing of where the others go
    if (P.playing && !P.dead && M.stage === S.PREP && this.mine === KILLER) G.visor.dark = Math.max(G.visor.dark, clamp((M.clock - .3) * 2, 0, .985));
    this.shown = Math.max(0, (this.shown || 0) - dt); if (this.ping) { this.ping.t -= dt; if (this.ping.t <= 0) this.ping = null; }
    // the siren comes nearer for a few seconds before they are here, and stops soon after
    const near = !this.live || !P.playing ? 0 : !this.here ? clamp((9 - M.clock) / 9, 0, 1) : clamp((M.clock - RULE.siege + 6) / 6, 0, 1); if (near > 0) { if (!this.siren) this.siren = G.snd.loop('siren'); if (this.siren) this.siren.set(.42 * near * near, 1, .2); } else this.hush(1);
    // your heart, when he is close
    const K = this.live && P.playing && !P.dead && this.mine === PREY ? this.beast : null; if (K && !K.dead && K.av) { const h = K.av.hips, d = Math.hypot(h.x - P.px, h.z - P.pz, (h.y - G.rig.pos.y - .9) * 2.2), f = clamp(1 - d / 13, 0, 1); this.beat -= dt; if (f > 0 && this.beat <= 0) { this.beat = lerp(1.05, .42, f); G.snd.play('heart', null, { v: .25 + .75 * f, wob: .01 }); for (const x of G.rig.hands) x.buzz(.12 + .3 * f, 30); } } }
  // the hub tells the police now and then where the killer has been seen; and the killer where somebody breathes, more often when only a few are left
  tips(dt) { if ((this.pingT -= dt) > 0) return; const l = this.alive(PREY), b = this.here ? this.beast : l.length ? this.G.match.body(pick(l).id) : null; this.pingT = this.here ? 9 : l.length < 4 ? 9 : 20; if (!b || b.dead || !b.av) return; const h = b.av.hips; this.pinged++; this.ping = { n: this.pinged, k: this.here ? KILLER : PREY, p: V(h.x, h.y + .9, h.z), t: 4 }; }
  // what is close enough to be worth a sign: something to pick up, a door
  glance() {
    const G = this.G, P = G.player; this.tip = this.leaf = null; if (!P.playing || P.dead || this.modes.stage === this.modes.STAGE_.SUMMARY) return; const e = G.rig.head, k = this.mine; if (k === PREY && !P.st.some(h => h.item)) { let bd = 5; for (const t of G.loot.list) { if (!this.things.mine(t) || Math.abs(t.p.y - G.rig.pos.y) > 1.6) continue; const d = Math.hypot(t.p.x - e.x, t.p.z - e.z); if (d < bd && G.world.sees(e, a1.copy(t.p).setY(t.p.y + .25))) { bd = d; this.tip = t; } } }
    let bd = 2.6; for (const q of G.doors.around(e.x, e.z).length ? G.doors.around(e.x, e.z) : G.doors.l) { if (q.off || Math.abs(q.y - G.rig.pos.y) > 1.3) continue; const d = Math.hypot(q.x + q.s * q.w * .6 - e.x, q.z + q.c * q.w * .6 - e.z); if (d < bd && (k === KILLER ? q.latched || G.doors.most(q) < 1 : k === PREY)) { bd = d; this.leaf = q; } } }

  // ---------- news ----------
  event(e, from) { const w = e[1]; if (w === 'toss' || w === 'lie' || w === 'bust') this.things.event(e, from); else if (w === 'leaf' || w === 'hurt' || w === 'grip') this.G.doors.event(e, from); }
  pack() {
    const g = this.ping, now = this.G.match.time, full = now > this.full; if (full) this.full = now + 1.6; return [this.seed | 0, this.wins.join(''), this.here ? 1 : 0, this.list.map(e => [e.id, e.tone, e.kind, e.dead ? 1 : 0]), g ? [g.n, g.k, r2(g.p.x), r2(g.p.y), r2(g.p.z)] : 0, full ? this.G.doors.pack() : 0]; }
  follow([seed, wins, here, list, g, doors]) {
    const G = this.G, P = G.player, was = this.kind(P); this.seed = seed; this.wins = [...String(wins)].map(Number); this.here = !!here; this.list = list.map(([id, tone, kind, dead]) => ({ id, tone, kind, dead: !!dead, back: 0 })); if (g && g[0] !== this.pinged) { this.pinged = g[0]; this.ping = { n: g[0], k: g[1], p: V(g[2] / 100, g[3] / 100, g[4] / 100), t: 4 }; } if (Array.isArray(doors)) { this.news = doors; G.doors.follow(doors); }
    // you have just become a policeman
    const e = this.entry(P.id); if (e && e.kind === COP && !e.dead && P.dead && P.playing && (was !== COP || this.asked !== this.modes.round)) { this.asked = this.modes.round; this.badge(); } }

  // ================================================================== the display
  strip(H, p, k) {
    const G = this.G, M = this.modes, S = M.STAGE_, P = G.player, me = P.playing && !P.dead, mine = this.mine, live = M.live, s = Math.max(0, Math.ceil(M.clock - .02)), late = live && s <= 20;
    const blind = me && mine === KILLER && M.stage === S.PREP; H.mesh.renderOrder = blind ? 3000 : 1010; H.mesh.material.transparent = blind;                                                                            // he sits in the dark, but he can count
    // the clock: how long you can still hide, then how long until the police come, then how long the killer has left
    H.number(live ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s, p, k, 0, 9, late && s % 2 ? RED : live ? WHITE : GOLD, 'B'); if (M.stage === S.WARMUP) H.put('wait', p, k, 24, 10, GOLD); else if (M.stage === S.PREP) H.put(me && mine === KILLER ? 'lock' : 'run', p, k, 24, 10, me && mine === KILLER ? RED : GOLD); else if (live) H.put('helmet', p, k, 27, 10, this.here ? BLUE : late && s % 2 ? BLUE : DIM);
    if (live && me && this.shown > 0) H.put(mine === KILLER ? 'pot' : mine === COP ? 'helmet' : 'sack', p, k, 0, 32, mine === KILLER ? RED : mine === COP ? BLUE : WHITE, 1.5);
    // a head for everybody: white hides, blue is a policeman, crossed out is dead. The killer stands apart, with what is left of him under it
    const l = this.list.filter(e => e.kind !== KILLER), w = l.length > 12 ? 7 : 9, x0 = -(l.length - 1) / 2 * w; l.forEach((e, i) => { const x = x0 + i * w, c = e.kind === COP ? BLUE : INK[e.tone]; H.put('head', p, k, x, -7, e.dead ? DIM : c); if (e.dead) H.put('cross', p, k, x, -7.5, e.kind === PREY ? BLUE : DIM); if (e.id === P.id && me) for (const s of [-1, 1]) H.bar(p, k, x + s * 4.5 - .5, -7, 1, 8, WHITE); });
    const K = this.beast; if (M.stage >= S.PREP) { const x = x0 - 17; H.put('pot', p, k, x, -4, K && !K.dead ? RED : DIM); if (K && !K.dead && live) H.gauge(p, k, x, -16, 11, 2, K.hp / 100, RED); }
    for (let i = 0; i < this.rounds; i++) H.bar(p, k, (i - (this.rounds - 1) / 2) * 7 - 3, -20, 6, 3, i < this.wins.length ? this.wins[i] ? RED : BLUE : DIM); }
  marks(H, eye) {
    const G = this.G, M = this.modes, S = M.STAGE_, P = G.player, k = -.0029, me = P.playing && !P.dead, mine = this.mine, away = p => Math.max(1, Math.round(eye.distanceTo(p))); if (M.stage < S.PREP || M.stage === S.SUMMARY) return;
    if (this.tip) { const t = this.tip, p = a1.copy(t.p); p.y += .30; const d = eye.distanceTo(p); if (d > .7) H.put('hand', p, k, 0, 7, GOLD, .8); }
    const q = this.leaf; if (q) { if (mine === KILLER && M.live) { const s = q.local(eye.x, eye.z)[1] < 0 ? -1 : 1, at = (u, y) => a2.set(q.x + q.s * u + q.c * s * .07, q.y + y, q.z + q.c * u - q.s * s * .07); if (q.lock > 0) H.put('ring', at(q.w - .16, 1.05), k, 0, 5.5, GOLD, .8); [.36, 1.86].forEach((y, n) => { if (q.pins[n] > 0) H.put('ring', at(.06, y), k, 0, 4.5, WHITE, .6); }); const n = G.doors.need(q); for (let i = 0; i < n; i++) H.bar(at(q.w * .5, 1.45), k, (i - n / 2) * 6, 0, 5, 3, i < q.hits ? RED : DIM); } else if (mine === PREY && !P.st.some(h => h.role)) { const p = a2.set(q.x + q.s * (q.w - .16), q.y + 1.28, q.z + q.c * (q.w - .16)); if (eye.distanceTo(p) > .55) H.put(q.latched ? 'lock' : 'hand', p, k, 0, 7, q.latched ? BLUE : WHITE, .8); } }
    // where he was a moment ago, for the police and for those who only look on; where somebody breathes, for him
    const g = this.ping; if (g && M.live && (g.k === KILLER ? !me || mine === COP : me && mine === KILLER)) { const f = 1 + .25 * Math.sin(H.tick * 8); H.put(g.k === KILLER ? 'pot' : 'sack', g.p, k * f, 0, 9, g.k === KILLER ? RED : WHITE); H.number(away(g.p), g.p, k, 0, -5, WHITE); } }
  score(H, p, k, e) { const w = this.modes.winner, l = this.list, gap = Math.min(14, 190 / l.length); H.put(w ? 'pot' : 'helmet', p, k * e, 0, 34, w ? RED : BLUE, 2.5); l.forEach((q, i) => { const x = (i - (l.length - 1) / 2) * gap; H.put(q.kind === KILLER ? 'pot' : 'head', p, k * e, x, 0, q.kind === KILLER ? RED : q.dead ? INK[q.tone].map(v => v * .4) : INK[q.tone], q.kind === KILLER || gap < 12 ? 1 : 1.4); if (q.dead) H.put('cross', p, k * e, x, 0, DIM, 1.2); if (q.kind === COP) H.put('helmet', p, k * e, x, -13, BLUE); }); }
}
const dist = (q, p) => Math.hypot(p[0] - q.x - Math.sin(q.shut) * .6, p[1] - q.z - Math.cos(q.shut) * .6), dir = (x, z, p) => { const l = Math.hypot(p[0] - x, p[1] - z) || 1; return [(p[0] - x) / l, 0, (p[1] - z) / l]; };
