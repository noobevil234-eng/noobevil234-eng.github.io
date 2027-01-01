// GAME MODE MANAGER: runs every mode that is played in rounds: VIP Extraction, Hostage Rescue, and the ones without two sides (TTT).
//
// It owns the rounds (warm-up, preparation, the fight, the summary), the clock, the round score, the change of sides at half-time, and it decides who has won
// a round. The parts that only one mode needs are in files of their own:
//   vip.js         VIPController      who the VIP is, his weapons and armour, his aura, his flare, the gold outline
//   hostage.js     HostageAI          the hostage himself; EscortSystem: untying him, giving him orders, who hurt him
//   extraction.js  ExtractionZone     the places where they are picked up
//   hud.js         Hud                clock, players alive, icons, distances and progress bars
//   sites.js       SITES              scene setup: where all this stands on each map
// A mode in which people are not simply SWAT against bandits is a SCRIPT, a file of its own that answers the same questions in its own way:
//   ttt.js         Traitors           hidden traitors, a detective, bodies that tell what somebody was
//   rhf.js         Hunt               Run Hide Fight: one killer against people without weapons, and the dead come back as the police
//
// WHO DECIDES: one player's game is the "hub" (the server, see net.js). Only the hub runs `referee`, moves the hostage, counts progress and judges hits.
// Fifteen times a second it sends `pack()` to everybody. All the others only ever call `follow()` with it, and play what they are told.
// Alone, without internet, your own game is the hub.
import { ATTACK, DEFEND } from './sides.js';
import { SITES } from './sites.js';
import { MAPS, MODES } from './choices.js';
import { SIDE } from './match.js';
import { VIPController } from './vip.js';
import { Hostage, EscortSystem, STATE, ASKED } from './hostage.js';
import { Extraction } from './extraction.js';
import { Duties } from './duties.js';
import { Hud } from './hud.js';
import { Fence } from './fence.js';
import { build } from './items.js';
import { pack, unpack } from './actors.js';
import { Traitors } from './ttt.js';
import { Hunt } from './rhf.js';

export { ATTACK, DEFEND };
export const STAGE = { OFF: 0, WARMUP: 1, PREP: 2, LIVE: 3, SUMMARY: 4 };
export const WHY = { NONE: 0, EXTRACTED: 1, WIPED: 2, TIME: 3, VIP: 4, HOSTAGE: 5 };    // why a round is over
export const RULES = {
  warmup: 15, prep: 15, round: 180, summary: 7,                                         // seconds
  wins: 4,                                                                              // best of seven: the first to win four rounds wins the match
  half: 3,                                                                              // after this many rounds the two teams change sides
  heal: 60,                                                                             // wounds close by themselves up to this much health, no further
  punch: .42,                                                                           // how hard computer players hit: with one life a round everybody lives a little longer. For five a side; the more there are, the less one hit counts
  mercy: .62                                                                            // and how much of that the VIP feels
};
const LENGTH = [0, RULES.warmup, RULES.prep, RULES.round, RULES.summary];

export class GameModeManager {
  constructor(G) {
    this.G = G;
    this.kind = 'fifty';                                                                // 'fifty' (the old first to 50 kills), 'vip', 'hostage' or one of the scripts
    this.stage = STAGE.OFF;
    this.clock = 0;
    this.round = 0;                                                                     // 1 to 7
    this.winner = -1;                                                                   // who won the last round, and why
    this.why = WHY.NONE;
    this.vip = new VIPController(G, this);
    this.hostage = new Hostage(G, this);
    this.escort = new EscortSystem(G, this);
    this.zones = new Extraction(G, this);
    this.duties = new Duties(G, this);
    this.fence = new Fence(G);
    this.hud = new Hud(G, this);
    this.scripts = { ttt: new Traitors(G, this), rhf: new Hunt(G, this) };
  }
  // the file that runs this mode, if it has one of its own
  get script() { return this.scripts[this.kind] || null; }
  get own() { return this.on ? this.script : null; }

  // ---------- questions the rest of the game asks ----------
  get on() { return this.stage !== STAGE.OFF; }
  get live() { return this.stage === STAGE.LIVE; }
  get calm() { return this.on && !this.live; }                                          // nobody can be hurt: warm-up, preparation, summary
  get still() { return this.calm && !(this.script && this.stage !== STAGE.SUMMARY); }   // and computer players stand still (in a script they walk about before a round)
  get respawn() { return !this.on; }                                                    // in a round you have one life
  get open() { return !this.on || this.stage === STAGE.WARMUP || this.stage === STAGE.PREP; }   // may computer players come and go now?
  get STAGE_() { return STAGE; }
  get heal() { return this.live ? RULES.heal : 100; }
  // how sharp the computer players of one side are, 1 being normal
  sharp(team, who) { if (this.own) return this.script.sharp(who); const s = this.site[this.kind]; return s && s.sharp && team < 2 ? s.sharp[team] : 1; }
  // can these two hurt each other? Can they help each other (bandages, untying)? Does a computer player shoot at that one? Does b hear a's radio?
  foe(a, b) { const s = this.own; return a !== b && (s ? s.foe(a, b) : a.team !== b.team); }
  pal(a, b) { const s = this.own; return s ? s.pal(a, b) : a.team === b.team; }
  wants(a, b) { const s = this.own; return a !== b && (s ? s.wants(a, b) : a.team !== b.team && b.team < 2); }
  hears(a, b) { const s = this.own; return s ? s.radio(a, b) : a.team === b.team || b.spies(a.team); }
  // every table and every gun is for everybody
  get mixed() { const s = this.own; return !!s && s.mixed; }
  // may this one take something from the weapon tables? And how fast is he, 1 being normal, 0: he has to stay where he is
  tables(b) { const s = this.own; return !s || !s.tables || s.tables(b); }
  pace(b) { const s = this.own; return s && s.pace ? s.pace(b) : 1; }
  get punch() { return !this.on ? 1 : this.script ? RULES.punch : RULES.punch * Math.sqrt(5 / SIDE); }
  get goal() { return this.own ? this.script.rounds : this.on ? RULES.wins : 50; }                                      // what the score boards count up to
  get site() { return SITES[this.mapId] || SITES.city; }
  get mapId() { return MAPS[this.G.place.i].id; }
  get hub() { return this.G.match.hub; }
  // starting places of their own for these modes, if the map has any (sites.js); otherwise the ones in the level file are used
  spawns(team, who) { if (this.own) return this.script.spawns(team, who); const s = this.on && this.site.spawn; return s ? team ? s.defend : s.attack : null; }
  // everybody of one team who is still standing
  alive(team) { return this.G.bodies().filter(b => b.team === team && !b.dead); }

  // ---------- starting and stopping ----------
  // a new match has begun on some map; everybody calls this, the hub then starts the warm-up
  start(kind) {
    this.stop();
    this.kind = kind; if (this.G.match && this.G.match.applyLooks) this.G.match.applyLooks();    // staff looks come off in TTT and Run Hide Fight, and go back on after
    if (kind === 'fifty') return;
    this.round = 0;
    if (this.script) this.script.start();
    else {
      this.vip.history.clear();
      this.zones.build(this.site[kind].zones);
      this.fence.build(this.site.fence);
    }
    if (this.hub) this.enter(STAGE.WARMUP);
  }
  stop() {
    if (this.own) this.script.stop();
    this.stage = STAGE.OFF;
    this.winner = -1;
    this.seen = false;
    this.G.world.gate = 0;
    this.vip.clear();
    this.hostage.remove();
    this.escort.reset();
    this.zones.clear();
    this.duties.reset();
    this.fence.show(false);
    this.hud.hide();
  }
  // this game is only a guest now: forget everything and listen to the hub
  yield() { this.stop(); this.kind = ''; }
  // somebody's number has changed
  rename(old, now) { if (this.own) this.script.rename(old, now); if (this.vip.id === old) this.vip.id = now; if (this.escort.leader === old) this.escort.leader = now; if (this.vip.history.has(old)) { this.vip.history.set(now, this.vip.history.get(old)); this.vip.history.delete(old); } }
  // the hub has gone and this game takes over from it: play the round that was interrupted once more
  takeOver() {
    if (!this.on || this.G.match.phase) return;
    if (this.round > 0) { this.round--; this.nextRound(true); } else this.enter(STAGE.WARMUP);
  }

  // ---------- the stages of a round. Everybody comes through here, the hub first ----------
  enter(stage, clock = (this.script ? this.script.length : LENGTH)[stage]) {
    const G = this.G, M = G.match, P = G.player, X = this.script;
    this.stage = stage;
    this.clock = clock;
    const shut = !X && (stage === STAGE.WARMUP || stage === STAGE.PREP);
    G.world.gate = shut ? this.site.fence : 0;
    this.fence.show(shut);
    this.duties.reset();
    if (stage === STAGE.PREP) {
      // everybody goes back to their own base, with nothing left lying about from the last round
      M.sweep();
      this.hostage.remove();
      for (const a of G.actors.values()) {
        if (a.dead) M.revive(a);
        a.hp = 100;
        if (this.hub && a.brain) { a.brain.arm(); a.brain.spawn(true); }
      }
      if (!X) {
        this.vip.appear();
        this.zones.open();
        this.escort.reset();
        if (P.playing) P.nextRound(this.vip.id === P.id);
        if (this.hub && this.kind === 'hostage') this.hostage.place(this.site.hostage.rooms[this.hostage.room]);
      }
      G.snd.play('bell', null, { v: .35, wob: 0 });
    }
    if (stage === STAGE.LIVE) G.snd.play('horn', null, { v: .6, wob: 0, r: 1.25 });
    if (stage === STAGE.SUMMARY) { if (!X) this.zones.leave(this.why === WHY.EXTRACTED); this.hud.verdict(); G.snd.play('bell', null, { v: .6, wob: 0 }); }
    if (stage === STAGE.WARMUP && P.playing) { if (X) P.empty(); else P.nextRound(false); }
    if (X) X.enter(stage);
  }

  // ---------- the hub's part: the referee ----------
  referee() {
    const M = this.G.match;
    if (M.phase) return;                                                                // the match is won: everybody is on their way to the station
    if (this.stage === STAGE.WARMUP && this.clock <= 0) this.nextRound();
    else if (this.stage === STAGE.PREP && this.clock <= 0) this.enter(STAGE.LIVE);
    else if (this.stage === STAGE.LIVE) this.judge();
    else if (this.stage === STAGE.SUMMARY && this.clock <= 0) {
      const t = this.script ? this.script.over() : M.score.findIndex(s => s >= RULES.wins);
      if (t >= 0) M.finish(t); else this.nextRound();
    }
  }
  // is this round decided? The order matters: a VIP who is picked up in the last second has made it
  judge() {
    if (this.script) { this.script.judge(); return; }
    const V = this.vip, H = this.hostage;
    if (this.zones.done) return this.win(ATTACK, WHY.EXTRACTED);
    if (this.kind === 'vip' && V.lost) return this.win(DEFEND, WHY.VIP);
    if (this.kind === 'hostage' && H.state === STATE.DEAD) return this.win(H.killer === ATTACK ? DEFEND : ATTACK, WHY.HOSTAGE);
    if (!this.alive(DEFEND).length) return this.win(ATTACK, WHY.WIPED);
    if (!this.alive(ATTACK).length) return this.win(DEFEND, WHY.WIPED);
    if (this.clock <= 0) return this.win(DEFEND, WHY.TIME);
  }
  win(team, why) {
    this.G.match.score[team]++;
    this.winner = team;
    this.why = why;
    if (this.script) this.script.won(team);
    if (why === WHY.EXTRACTED && this.kind === 'hostage') this.hostage.extracted();
    this.enter(STAGE.SUMMARY);
  }
  nextRound(again = false) {
    const M = this.G.match;
    this.round++;
    if (this.round === RULES.half + 1 && !again && !this.script) this.swapSides();
    for (let i = 0; i < 12; i++) M.fill(true);                                              // computer players take the empty places before anything is decided
    if (this.kind === 'vip') this.vip.choose(this.round);
    if (this.kind === 'hostage') this.hostage.choose(this.site.hostage.rooms.length);
    if (this.script) this.script.choose(this.round); else this.zones.choose();
    this.winner = -1;
    this.why = WHY.NONE;
    this.enter(STAGE.PREP);
  }
  // half-time: who attacked defends now, and the rounds they have won come along
  swapSides() {
    const G = this.G, M = G.match, P = G.player;
    this.vip.clear();
    this.hostage.remove();
    for (const a of G.actors.values()) if (a.team < 2) { if (a.dead) M.revive(a); a.setTeam(1 - a.team); if (a.brain) { a.brain.arm(); a.brain.spawn(true); } }
    if (P.playing) P.newRound(1 - P.team);
    M.score.reverse();
  }

  // ---------- news from the rest of the game ----------
  // somebody was hit (hub only): what is left of the damage? 0 means it does not count
  damage(shooter, victim, amount, part, weapon) {
    if (this.script) return this.script.damage(shooter, victim, amount, part, weapon);
    if (victim.team === 2) return shooter.brain ? 0 : amount;                           // computer players never hurt the hostage by accident; people have to watch out
    if (victim.id === this.vip.id) return this.vip.absorb(shooter.brain ? amount * RULES.mercy : amount, part);        // so many of them shoot at him, and he has only one life
    return amount;
  }
  // somebody has died (hub only)
  killed(victim, killer) {
    if (this.script) { this.script.killed(victim, killer); return; }
    if (victim.team === 2) this.hostage.died(killer);
    if (victim.id === this.vip.id) this.vip.lost = true;
  }
  // somebody has left the game (hub only)
  gone(id) {
    if (this.own) { this.script.gone(id); return; }
    if (id === this.vip.id && this.live) this.vip.replace(this.round);
    if (id === this.escort.leader) this.escort.leader = null;
  }
  // ---------- somebody comes in while a round is being played ----------
  // The hub: he gets the place of a computer player who is still alive: where that one stands, his gun, and his part in the round. Best one that is not in the middle of something
  relieve(id) {
    const G = this.G, M = G.match, X = this.own, a = G.actors.get(id);
    if (!this.live || M.phase || !a || a.brain) return;
    if (!a.dead) { const s = G.freeSpawn(a.team, a); this.send(a, s, ''); return; }     // he was here before the round began, but did not know yet
    if (!a.fresh) return;                                                               // you have one life a round: whoever has lost his looks on
    const l = [...G.actors.values()].filter(b => b.brain && !b.dead && b.team < 2 && !b.tied && !b.meek && !b.heldBy && !b.brain.quit && !(b.cut[0] | b.cut[1]) && !G.lifts.inside(b.brain)
      && (X ? X.spare(b) : b.team === a.team && b.id !== this.vip.id && b.id !== this.escort.leader));
    if (!l.length) return;
    const busy = b => (b.brain.target ? 2 : 0) + (b.hp < 60 ? 1 : 0) + Math.random(), o = l.sort((p, q) => busy(p) - busy(q))[0], B = o.brain;
    if (B.thing) B.spill();
    if (B.unhand) B.unhand(true);
    const at = [B.x, B.z, B.yaw, B.y], code = B.unarmed ? '' : B.code, pose = pack(o.pose, 0, ['', '', '', '']);
    if (X) X.relieve(o, a);
    M.dismiss(o);
    M.revive(a);
    unpack(pose, a.pose);
    a.fresh = false;
    if (X) X.dress();
    this.send(a, at, code);
  }
  send(a, s, code) { const r = v => Math.round((v || 0) * 1000); if (this.G.match.net) this.G.match.net.one(a.id, ['n', a.team, r(s[0]), r(s[1]), r(s[2]), r(s[3]), code, this.own ? this.own.role(a) : 0]); }
  // and that is you
  placed([, team, x, z, yaw, y, code, role]) {
    const G = this.G, P = G.player, X = this.own;
    if (!P.playing || !this.live || G.match.phase) return;
    this.asking = 0;
    P.placed = performance.now() + 1500;                                                // an older message about your side may still come in
    if (team !== P.team) P.newRound(team);
    if (X) X.placed(role); else P.nextRound(false, true);
    const it = code ? build(G.bin, String(code), 1) : null;
    if (it) { const k = it.heavy ? 'back' : 'hip'; if (P[k]) P[k].dispose(); P[k] = it; }
    P.spawn(false, false, [x / 1000, z / 1000, yaw / 1000, y / 1000]);
    G.visor.dark = 1;
    for (const h of G.rig.hands) h.buzz(1, 200);
  }
  // buttons on one of your hands
  buttons(i, h, item) {
    if (!this.on || this.script) return;
    if (h.b && !h.was.b && this.vip.id === this.G.player.id) this.vip.press();
    if (h.a && !h.was.a && !(item && item.aim)) this.escort.press();
  }
  // events that travel on their own: ['g', what, ...]
  event(e, from) {
    const what = e[1];
    if (what === 'smoke') this.G.smoke.hear(e, from);
    else if (this.own) this.script.event(e, from);
    else if (what === 'flare') this.vip.hear(e, from);
    else if (what === 'order' && this.hub) this.escort.order(from, ASKED[e[2] | 0] || '');
  }

  // ---------- every frame ----------
  update(dt) {
    if (!this.on) return;
    if (!this.G.match.phase) this.clock = Math.max(0, this.clock - dt);
    // just come in: the hub may not know you yet, so ask more than once
    if (this.asking && (this.askT -= dt) <= 0) { this.askT = .4; if (this.hub || !this.live || !this.G.player.dead) this.asking = 0; else { this.asking--; this.G.match.tell(['n']); } }
    if (this.script) { this.script.update(dt); if (this.hub) this.referee(); this.hud.update(dt); return; }
    this.fence.update(dt);
    this.zones.update(dt);
    this.vip.update(dt);
    this.escort.update(dt);
    if (this.hub) { this.duties.update(dt); this.referee(); }
    this.hud.update(dt);
  }

  // ---------- what the hub tells everybody, and what everybody makes of it ----------
  pack() {
    if (!this.on) return undefined;
    if (this.script) return [this.stage, Math.round(this.clock * 10), this.round, this.winner, this.why, this.script.pack()];
    return [this.stage, Math.round(this.clock * 10), this.round, this.winner, this.why, ...this.zones.pack(), this.vip.pack(), this.hostage.pack(), this.escort.pack()];
  }
  follow(a) {
    if (!Array.isArray(a)) { if (this.on) this.stop(); return; }
    const [stage, clock, round, winner, why, open, progress, busy, vip, hostage, escort] = a, mode = MODES[this.G.match.mode];
    if (!mode || mode.id === 'fifty') return;                                           // the news about the new match has not come in yet
    if (this.kind !== mode.id) this.start(mode.id);
    this.round = round;
    this.winner = winner;
    this.why = why;
    if (this.script) this.script.follow(open);
    else {
      this.zones.follow(open, progress, busy);
      this.vip.follow(vip);
      this.hostage.follow(hostage);
      this.escort.follow(escort);
    }
    const fresh = stage !== this.stage;
    if (fresh) this.enter(stage, clock / 10); else if (Math.abs(this.clock - clock / 10) > .4) this.clock = clock / 10;
    // you have come in while a round was being played: may you take over from a computer player? If there is none, watch until the next round
    const P = this.G.player;
    if (fresh && (stage === STAGE.LIVE || stage === STAGE.SUMMARY) && P.playing && !P.dead && !this.seen) { P.watch(); this.asking = stage === STAGE.LIVE ? 12 : 0; this.askT = 0; }
    this.seen = true;
  }
}

