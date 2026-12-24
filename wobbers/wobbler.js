'use strict';
/* The wobbly bots. Your character model on a springy skeleton: 17 weighted points joined by rods.
   Each point is pulled toward the pose the bot wants, softly enough that everything sways.
   Take the pull away and it flops, which is all that dying is. Brain and numbers come from Wobbler.cs. */

const REST = (() => {
  const b = Object.fromEntries(MODELS.wobbler.bones.map(([n, x, y, z]) => [n, [x, y, z]]));
  return [b.hips, b.chest, b.head, [0, 1.75, 0], [0, 1.62, .13],
    b.armL, b.foreL, [-.2388, .678, .068], b.armR, b.foreR, [.2388, .678, .068],
    b.thighL, b.shinL, [-.1085, .095, -.0407], b.thighR, b.shinR, [.1085, .095, -.0407]];
})();
const [HIP, CHEST, NECK, CROWN, FACE, SHO_L, ELB_L, HAND_L, SHO_R, ELB_R, HAND_R, LEG_L, KNEE_L, FOOT_L, LEG_R, KNEE_R, FOOT_R] = REST.keys();
const WEIGHT = [6, 8, 3, 2, 1, 3, 1.6, 1.2, 3, 1.6, 2.6, 4, 3, 2.5, 4, 3, 2.5];
const MUSCLE = [700, 400, 215, 100, 100, 270, 112, 78, 290, 140, 118, 600, 480, 390, 600, 480, 390];
const BOUNCE = [.6, .3, .2, .15, .15, .25, .18, .15, .28, .22, .22, .55, .42, .42, .55, .42, .42]; // lower = keeps swinging for longer
const NECK_TURN = 58 * DEG, NECK_BEND = 48 * DEG; // how far a head can look over its shoulder, and how far it can loll
const BODY_WEIGHT = WEIGHT.reduce((a, b) => a + b);

const span = (a, b) => len(sub(REST[a], REST[b]));
const RODS = [[HIP, CHEST], [HIP, LEG_L], [HIP, LEG_R], [LEG_L, LEG_R], [CHEST, LEG_L], [CHEST, LEG_R], [CHEST, NECK], [CHEST, SHO_L], [CHEST, SHO_R], [SHO_L, SHO_R], [NECK, SHO_L], [NECK, SHO_R],
  [NECK, CROWN], [NECK, FACE], [CROWN, FACE], [SHO_L, ELB_L], [ELB_L, HAND_L], [SHO_R, ELB_R], [ELB_R, HAND_R], [LEG_L, KNEE_L], [KNEE_L, FOOT_L], [LEG_R, KNEE_R], [KNEE_R, FOOT_R]]
  .map(([a, b]) => [a, b, span(a, b), 1])
  .concat([[HIP, NECK], [SHO_L, LEG_L], [SHO_R, LEG_R], [CROWN, CHEST], [FACE, CHEST], [FACE, SHO_L], [FACE, SHO_R]].map(([a, b]) => [a, b, span(a, b), .16]));
const KEEP_APART = [[SHO_L, HAND_L, .24], [SHO_R, HAND_R, .24], [LEG_L, FOOT_L, .36], [LEG_R, FOOT_R, .36], [HAND_L, HIP, .17], [HAND_R, HIP, .17], [KNEE_L, KNEE_R, .11], [FOOT_L, FOOT_R, .11], [KNEE_L, CHEST, .34], [KNEE_R, CHEST, .34], [CROWN, HIP, .5]];
/* The same rods, laid out so that going through all of them five times costs next to nothing: which two points, how long, how much each end gives, and whether it only pushes. */
const PULL = [...RODS.map(r => [...r, 0]), ...KEEP_APART.map(([a, b, l]) => [a, b, l, .5, 1])], PULL_A = Int32Array.from(PULL, r => r[0]), PULL_B = Int32Array.from(PULL, r => r[1]), PULL_L = Float64Array.from(PULL, r => r[2]), PULL_X = Float64Array.from(PULL, ([a, b, , k]) => k * WEIGHT[b] / (WEIGHT[a] + WEIGHT[b])), PULL_Y = Float64Array.from(PULL, ([a, b, , k]) => k * WEIGHT[a] / (WEIGHT[a] + WEIGHT[b])), PULL_M = Uint8Array.from(PULL, r => r[4]);
/* Which parts a bullet can hit: [from, to, radius] */
const PARTS = [[NECK, CROWN, .135], [CHEST, NECK, .175], [HIP, CHEST, .165], [SHO_L, ELB_L, .07], [ELB_L, HAND_L, .06], [SHO_R, ELB_R, .07], [ELB_R, HAND_R, .06], [LEG_L, KNEE_L, .09], [KNEE_L, FOOT_L, .075], [LEG_R, KNEE_R, .09], [KNEE_R, FOOT_R, .075]];
const rel = (a, b) => sub(REST[b], REST[a]);
const L = { hc: rel(HIP, CHEST), cn: rel(CHEST, NECK), nc: rel(NECK, CROWN), nf: rel(NECK, FACE), csl: rel(CHEST, SHO_L), csr: rel(CHEST, SHO_R), sel: rel(SHO_L, ELB_L), ehl: rel(ELB_L, HAND_L), ser: rel(SHO_R, ELB_R), ehr: rel(ELB_R, HAND_R),
  hll: rel(HIP, LEG_L), hlr: rel(HIP, LEG_R), lkl: rel(LEG_L, KNEE_L), kfl: rel(KNEE_L, FOOT_L), lkr: rel(LEG_R, KNEE_R), kfr: rel(KNEE_R, FOOT_R) };
const GUN_IN_HAND = qlook([0, -1, 0], [0, 0, 1]); // a bot's barrel runs along its forearm
const LIMB_PIVOTS = [HIP, CHEST, NECK, SHO_L, ELB_L, SHO_R, ELB_R, LEG_L, KNEE_L, LEG_R, KNEE_R];

const BLUE = [.13, .38, .95], RED = [.88, .13, .1]; // your squad, and everybody else
EDGE.set(BLUE, [.36, .68, 1.15]); EDGE.set(RED, [1.15, .42, .26]);
const RED_OR_BLUE = squad => squad === 0 ? BLUE : RED;

/* Somebody small is drawn, and hit, closer to their feet. The springs underneath never notice. */
const scaled = (w, p) => { const z = sizeOf(w); if (z === 1) return p; const g = w.sole || [w.root[0], w.root[1] - .99, w.root[2]]; return add(g, mul(sub(p, g), z)); };
class Wobbler {
  /* squad 0 is yours. A puppet is moved by someone else's browser: a friend, or the bots of whoever is running the match. */
  constructor(at, yaw, name, squad) {
    Object.assign(this, { name, squad, team: RED_OR_BLUE(squad), yaw, health: 100, alive: true, kills: 0, stagger: 0, flash: 0, deadFor: 0, isPlayer: false, human: false, puppet: false, shots: 0,
      air: false, rise: false, slide: false, hangs: false, tub: false, bounced: 0, landed: true, pace: 3, path: null, leg: 0, pathAt: 0, sign: null, free: 0, side: null, after: null, short: null, ride: null, how: 0, dance: 0, aim: null, live: null, twin: null, spot: null, look: {}, stuck: 0, quiet: 99, down: 0, off: null, tight: false, eyes: new Eyes(), heave: null, seat: null, climbs: false, cheap: false }); giveKit(this);
    this.place(at, yaw);
    this.turn = 0; this.lean = [0, 0]; this.leanV = [0, 0];
    this.stepPhase = Math.random() * TAU; this.seed = Math.random() * 100;
    this.wish = [0, 0, 0]; this.goal = [...at]; this.target = null; this.gun = null;
    this.nextThink = Math.random() * .3; this.nextGoal = 0; this.burstEnd = 0; this.nextBurst = 0;
    this.goalPose = REST.map(() => [0, 0, 0]); this.before = REST.map(() => [0, 0, 0]); this.glance = 0; this.hillHere = this.beltHere = null; this.far = false;
    this.bones = new Float32Array(BONES * 16); this.hat = this.bones.subarray(BONE.head * 16, BONE.head * 16 + 16);
    this.frames();
  }
  get real() { return !!this.twin && this.twin.u >= 1 && this.alive && this.stagger < 1; }
  /* Stand somewhere, straight away */
  place(at, yaw) { this.heave = null; this.root = [at[0], at[1] + .99, at[2]]; this.vel = [0, 0, 0]; this.yaw = yaw; const q = qeuler(0, yaw / DEG, 0); this.p = REST.map(r => add(this.root, qrot(q, sub(r, REST[HIP])))); this.v = REST.map(() => [0, 0, 0]); this.stagger = 0; this.down = 0; if (this.eyes) this.eyes.p = null; }
  /* The floor under a point, and being pushed out of walls. (The giant has its own idea of both.) */
  under(x, z, y) { return this.seat ? -99 : floorAt(x, z, y); }
  keepOut(p, r, low, high) { pushOut(p, r, low, high); }
  aimPoint() { return scaled(this, mix3(this.p[CHEST], this.p[NECK], .45)); }
  head() { return scaled(this, mix3(this.p[NECK], this.p[CROWN], .5)); }

  /* ---------------- brain ---------------- */
  update(match, now, dt) {
    this.flash = Math.max(0, this.flash - dt * 6); this.quiet += dt;
    if (!this.alive) { this.deadFor += dt; return; }
    if (this.puppet) return this.follow(match, now);
    if (this.root[1] < SEA - .6 && !this.ride) this.splash(match);
    if (this.dummy) { this.wish = [0, 0, 0]; this.target = null; if (this.homeYaw !== undefined) this.turn = clamp(angleDelta(this.yaw, this.homeYaw) * 4, -5, 5); return; }
    if (!match.playing && !(this.ride && this.ride.car)) { this.wish = [0, 0, 0]; this.target = null; if (match.party && this.squad === match.party) this.dance = .3; return; }
    if (grooving(this, match) && !this.air && !this.ride) { this.wish = [0, 0, 0]; this.target = null; if (this.stagger < .6) this.dance = .3; return; }
    if (this.air) { // gliding in: head for the squad's landing spot
      const boss = match.bossOf(this), to = flat(sub(boss ? add(boss.root || boss.pos, [Math.sin(this.slot * 2.1) * 3.4, 0, Math.cos(this.slot * 2.1) * 3.4]) : this.landing || this.root, this.root));
      this.wish = len(to) > .6 ? mul(norm(to), Math.min(1, len(to) / 9)) : [0, 0, 0]; this.path = null;
      return;
    }
    if (this.ride && this.ride.car) { if (now >= this.nextThink) { this.nextThink = now + .3; this.seek(match, now); } botDrives(this, match, now, dt); this.shoot(match, now); return; }
    if (this.ride) return this.riding(match, now, dt); this.how = this.heave ? 7 : this.slide ? 3 : 0; this.wits(match, now, dt); if (this.heave) return;
    if (now >= this.nextThink) { this.nextThink = now + .3; this.think(match, now); }
    this.shoot(match, now);
  }

  /* The small things: shouting, being cursed, picking things up, and what to do with empty hands. */
  wits(match, now, dt) {
    voice.bot(this, match); if (cursed(this, 'hop') && now > this.hopAt && this.stagger < .7) { this.hopAt = now + .55 + Math.random() * .3; this.vel[1] = 3.6; this.root[1] += .06; this.bounced = 1; } if (match.demo) return;
    if (!this.gun) { if (!this.unarmed) this.unarmed = now; if (this.stagger < .8) for (const g of match.guns) if (!g.holder && !g.gold && hyp(g.pos[0] - this.root[0], g.pos[2] - this.root[2]) < 1.3 && Math.abs(g.pos[1] - this.root[1] + .9) < 1.2 && now > this.unarmed + .7) { g.take(this); g.vel = [0, 0, 0]; sound('PistolReload', this.root, 1.5, .4); break; } if (!this.gun && now > this.unarmed + 5) match.arm(this, 'Fingers'); }
    if (this.want && !this.want.gone) { const l = this.want; if (hyp(l.pos[0] - this.root[0], l.pos[2] - this.root[2]) < 1.3 && Math.abs(l.pos[1] - this.root[1] + .8) < 1.6 && l.wanted(this)) { l.give(this, match); this.want = null; } }
  }
  /* Who can I see? Gives back how far away they are. */
  seek(match, now) {
    const before = this.target; this.target = null; let best = BOTS.sight; const here = this.root, near = this.gun && this.gun.reach ? this.gun.reach * .5 : 14; // water guns and pans only work close up
    if (match.fighting) for (const f of match.fighters) {
      if (f.squad === this.squad || !f.alive || !f.landed || f.dummy) continue;
      const to = f.aimPoint(), d = len(sub(to, this.aimPoint()));
      if (d < best && this.canSee(to)) { best = d; this.target = f; }
    }
    const G = match.giant; if (!this.target && G && G.up && match.fighting && len(flat(sub(G.where, here))) < 52 && this.canSee(G.aimPoint())) { best = len(sub(G.nearest(here), here)); if (!near || best < (this.gun && this.gun.reach || 99) + 6) this.target = G; }
    // A moment to react before shooting at somebody new
    if (this.target && this.target !== before) this.nextBurst = Math.max(this.nextBurst, now + mix(...BOTS.react, Math.random())); return best;
  }
  think(match, now) {
    const best = this.seek(match, now), smelly = now < (this.stink || 0); if (smelly) { this.target = null; if (Math.random() < .6) match.puff(add(this.root, [0, .8, 0]), [.6, .9, .3], .2, 1.2); } const here = this.root, near = this.gun && this.gun.reach ? this.gun.reach * .5 : 14, G = match.giant; if (this.want && (this.want.gone || now > this.wantTill)) this.want = null;
    const boss = match.bossOf(this), away = boss ? len(flat(sub(boss.root || boss.pos, here))) : 0; // squads stick together
    this.pace = away > 7 ? 5.2 : 3;
    if (this.after && this.short && !this.target) { // on the way to a pad, a cannon or a car
      if (this.short.car) { const c = this.short.car; if (c.gone || c.driver) { this.goal = this.after; this.after = this.short = null; } else { this.goal = [...c.p]; if (match.cars.near([here[0], here[1] - .99, here[2]], 1.7) === c && c.board(this, 0)) { this.short = null; return; } } } else {
      const d = hyp(this.short.p[0] - here[0], this.short.p[2] - here[2]); if (this.short.cannon && d < 1.9 && Math.abs(here[1] - .99 - this.short.p[1]) < 1.2 && !match.toys.barrels[this.short.k].rider) { this.ride = { cannon: this.short.cannon, k: this.short.k, at: now }; this.short = null; return; } if (d < 1.2 && this.short.pad) this.short = null; }
    }
    const scared = G && G.up && !this.air && len(flat(sub(G.where, here))) < 15, gold = !this.target && !scared && !match.demo && (!boss || !boss.human || away < 12) && match.drops ? match.drops.up.find(d => hyp(d.p[0] - here[0], d.p[2] - here[2]) < (d.landed ? 70 : 45) && hyp(d.p[0] - match.safe.c[0], d.p[2] - match.safe.c[2]) < match.safe.r) : null;
    const car = boss && boss.ride && boss.ride.car, gun = !this.gun && !scared ? this.closest(match.guns, 18, g => !g.holder && !g.gold) || (match.chests && this.closest(match.chests.list, 24, c => !c.opened)) || null : null, stone = this.curses.length && this.souls && !this.target && !match.demo ? match.souls.nearest(here, match.safe) : null; if (!this.want && !this.target && !match.demo && Math.random() < .5) { this.want = this.closest(match.loot, 13, l => (l.kind === 'blessing' || l.kind === 'heal' || l.kind === 'soul') && l.wanted(this)) || (match.chests && Math.random() < .3 ? this.closest(match.chests.list, 14, c => !c.opened) : null); this.wantTill = now + 5; }
    if (car && !car.gone && car.riders.includes(null) && hyp(car.p[0] - here[0], car.p[2] - here[2]) < 26) { this.goal = [...car.p]; this.sign = this.after = null; this.pace = 5.6; if (match.cars.near([here[0], here[1] - .99, here[2]], 2.6) === car) { car.board(this); return; } } // room for one more?
    else if (gun) { this.goal = [...gun.pos]; this.sign = this.after = null; this.pace = 5.2; }
    else if (smelly) { this.goal = add(here, mul(norm(flat(sub(here, this.stinkAt))), 14)); this.sign = this.after = null; this.pace = 5.6; } // that smell!
    else if (scared) { this.goal = add(here, mul(norm(flat(sub(here, G.where))), 14)); this.sign = this.after = null; this.pace = 5.2; } // run!
    else if (match.demo && len(flat(sub(here, RING))) > 5) this.goal = [...RING];          // stay in the picture on the title screen
    else if (len(flat(sub(here, match.safe.c))) > match.safe.r * .85) { this.goal = [...match.safe.c]; this.sign = ['ring', [...match.safe.c]]; this.after = null; this.pace = 5.2; } // get inside the next ring
    else if (this.target) {
      if (boss && away > 17) this.goal = [...(boss.root || boss.pos)];
      else {
      this.sign = null; const to = norm(flat(sub(this.target.aimPoint(), here))), side = mul(cross([0, 1, 0], to), (perlin(now * .3, this.seed) * 2 - 1) * 6);
      this.goal = add(add(here, side), best > near ? mul(to, 5) : best < (match.demo ? 2.6 : 5) ? mul(to, -4) : [0, 0, 0]);
      }
    } else if (this.want) { this.goal = [...this.want.pos]; this.sign = this.after = null; this.nextGoal = now + 2;
    } else if (stone && (!boss || !boss.human)) { this.goal = [...stone.floor]; this.sign = this.after = null; this.nextGoal = now + 3; // that curse has to go
    } else if (gold) { this.goal = [...gold.p]; this.sign = this.after = null; this.pace = 5.2; this.nextGoal = now + 3; // something golden
    } else if (boss) {
      const a = [0, 1, -1, 2.6][this.slot & 3] + boss.yaw, at = boss.root || boss.pos, d = flat(sub(here, at)), ahead = boss.isPlayer && len(d) < 5 ? dot(norm(d), [Math.sin(boss.yaw), 0, Math.cos(boss.yaw)]) : 0;
      this.sign = away > 14 && boss.sign && !boss.isPlayer ? boss.sign : null; this.goal = away > 4 ? add(at, [Math.sin(a) * 3, 0, Math.cos(a) * 3]) : ahead > .88 ? add(here, mul(norm(cross([0, 1, 0], d)), this.slot & 1 ? 2 : -2)) : here; // keep out of your way
    } else if (now > this.nextGoal || len(flat(sub(this.goal, here))) < 3 || this.idle > 10 || (match.noise && match.noise.at > now - .5 && match.noise.at > (this.heard || 0) + 6)) this.roam(match, now, here);
    if (this.target && this.nades.length && this.stagger < .5 && match.fighting) { const type = this.nades[0]; if (type === 'wall' || type === 'back' || type === 'tower' ? this.quiet < 1 && this.health < 65 : best > (match.demo ? 2 : 7) && best < 27 && Math.random() < .16) this.lob(match, best); }
    this.idle = hyp(this.vel[0], this.vel[2]) < .4 ? (this.idle || 0) + 1 : 0; this.wish = this.route(match, now, here);
  }
  /* Which way to walk. To somewhere bots often go, follow the signs. To anywhere else that's not close by, work out a path. Otherwise straight there, round whatever's in the way. */
  route(match, now, here) {
    const to = flat(sub(this.goal, here)), far = len(to), feet = [here[0], here[1] - .99, here[2]]; if (far < .5) { this.path = null; return [0, 0, 0]; }
    const was = this.been, took = was ? now - was[2] : 9; this.been = [here[0], here[2], now]; const nowhere = took < 1 && took > .1 && this.stagger < .5 && !this.air && !this.heave && hyp(here[0] - was[0], here[2] - was[1]) < took * 1.1, pushing = len(this.wish) > .5 && !this.slide && (nowhere || hyp(this.vel[0], this.vel[2]) < .7); this.stuck = pushing ? this.stuck + 1 : Math.max(0, this.stuck - 1);
    if (!match.demo && now > this.free && far > 5) {
      let next = null; const s = this.sign && far > 10 ? signTo(...this.sign) : null;
      if (s) { if (s.done) { next = followSign(s, feet); if (!next) this.free = now + 7; } }                        // no way on foot from here? Then just jump
      else {
        const p = this.path; if ((!p || now > this.pathAt || len(flat(sub(p.goal, this.goal))) > Math.max(4, far * .25)) ) { const goal = [...this.goal]; this.pathAt = now + 2; if (p && len(flat(sub(p.goal, goal))) > Math.max(4, far * .25)) this.path = null; guide.ask(this, feet, goal, list => { this.path = list ? { list, goal } : null; this.leg = 0; this.pathAt = match.now + 5 + Math.random() * 3; }); }
        if (this.path) { const l = this.path.list; for (let k = Math.min(l.length - 1, this.leg + 5); k >= this.leg; k--) if (hyp(l[k][0] - here[0], l[k][2] - here[2]) < 1.5 && Math.abs(l[k][1] - feet[1]) < 2.2) { this.leg = k + 1; break; } next = l[this.leg] || null; if (!next) { this.path = null; if (far > 9) this.free = now + 5; } }
      }
      if (next && this.stuck < 6) { if (next[3]) this.pace = 5.2; const d = flat(sub(next, here)); if (len(d) < 12) return len(d) > .3 ? norm(d) : norm(to); this.path = null; } // [3]: there's a wall in the way, so take a run at it
    }
    if (this.stuck > 2 && !match.demo && now > (this.vaultAt || 0)) { this.vaultAt = now + 1; if (botVault(this, norm(flat(len(this.wish) > .1 ? this.wish : to)))) return this.wish; } // over the top
    if (this.stuck > 5) { this.stuck = 0; this.path = null; const a = Math.random() * TAU; this.free = now + 1.6; this.side = [Math.cos(a), 0, Math.sin(a)]; } // try another way for a moment
    if (now < this.free && this.side) return this.side; this.side = null;
    const w = norm(to), dare = now < this.free; if (!this.blocked(w, dare)) return w;
    for (const a of [40, -40, 80, -80, 130, -130]) { const t = qrot(qeuler(0, a, 0), w); if (!this.blocked(t, dare)) return t; }
    return w;
  }
  /* A long way to go? See if there's a launch pad or a cannon nearby. */
  shortcut(match, here) {
    let best = null, near = 30; const feet = here[1] - .99, try_ = (p, o) => { const d = hyp(p[0] - here[0], p[2] - here[2]); if (d < near && Math.abs(p[1] - feet) < 4) { near = d; best = { p, ...o }; } };
    for (const q of pads) if (!q.bounce || q.up > 12) try_(q.p, { pad: q }); cannons.forEach((c, k) => { if (!match.toys.barrels[k].rider) try_(c.p, { cannon: c, k }); }); return best;
  }
  /* The nearest thing on a list that will do */
  closest(list, far, ok) { let best = null, near = far; const h = this.root; for (const o of list) { const p = o.pos; if (Math.abs(p[0] - h[0]) > near || Math.abs(p[2] - h[2]) > near || Math.abs(p[1] - h[1] + .8) > 2) continue; const d = hyp(p[0] - h[0], p[2] - h[2]); if (d < near && ok(o)) { near = d; best = o; } } return best; }
  /* In a cannon: aim at where we're going, take a breath, and fire. */
  riding(match, now, dt) {
    if (this.ride.whale) { // dancing on the whale's back until it's time to go
      const s = match.whale.seat(this.idx, now), boss = match.bossOf(this), stay = boss && (boss.ride && boss.ride.whale || boss.how === 6); this.deck = Object.assign(this.deck || {}, { p: s.p }); this.how = 6; this.wish = [0, 0, 0]; this.dance = .3; this.yaw += angleDelta(this.yaw, s.yaw) * (1 - Math.exp(-6 * dt)); if (boss && boss.human) { if (!stay && this.ride.at > now + 2) this.ride.at = now + .25 + this.slot * .3; if (stay) this.ride.at = 1e9; } if (now < Math.min(this.ride.at, WHALE.ends + .1 + this.idx * .05)) return;
      const v = match.whale.vel(now); this.goal = this.landing ? [...this.landing] : [...this.goal]; this.ride = this.deck = null; this.dance = 0; this.how = 2; this.fling([v[0] * .8 + (Math.random() - .5) * 5, 8.5 + Math.random() * 3, v[2] * .8 + (Math.random() - .5) * 5]); if (Math.random() < .5) sound('whoosh', this.root, 1.2, .8); return;
    }
    const r = this.ride, p = r.cannon.p, b = match.toys.barrels[r.k], to = flat(sub(this.after || this.goal, p)), far = clamp(len(to), 40, 150), pitch = -mix(1.05, .7, (far - 40) / 110), yaw = Math.atan2(to[0], to[2]); b.rider = this; b.yaw += angleDelta(b.yaw, yaw) * (1 - Math.exp(-5 * dt)); b.pitch += (pitch - b.pitch) * (1 - Math.exp(-5 * dt)); this.live = null; this.tub = true; this.how = 5; this.tubPitch = b.pitch; this.yaw = b.yaw; this.wish = [0, 0, 0];
    if (now < r.at + 1.4) return; const c = Math.cos(b.pitch), v = [Math.sin(b.yaw) * c * FLY.cannon, -Math.sin(b.pitch) * FLY.cannon, Math.cos(b.yaw) * c * FLY.cannon]; this.ride = null; this.tub = false; this.how = 2; match.toys.bang(b, this.root, v); this.fling(v);
  }
  /* Nobody to shoot: head for the last gunfire if it was close, or for the next place on the map. */
  roam(match, now, here) {
    if (match.box) return match.box.hunt(this, now, here);
    this.idle = 0; const reach = g => { const k = standAt(g, 4); return k < 0 ? g : [nav.x[k], nav.y[k], nav.z[k]]; }; // somewhere you can actually stand
    const { c, r } = match.safe, shots = match.noise, inside = (x, z) => hyp(x - c[0], z - c[2]) < r * .82; this.nextGoal = now + 26 + Math.random() * 14; this.heard = now; this.after = null; this.path = null;
    const head = p => { const a = Math.random() * TAU, d = Math.random() * p.r * .7; this.goal = reach([p.x + Math.cos(a) * d, height(p.x, p.z), p.z + Math.sin(a) * d]); this.sign = [p.name, [p.x, height(p.x, p.z), p.z]]; };
    if (shots && now - shots.at < 9 && len(flat(sub(shots.p, here))) < 80 && Math.random() < BOTS.nosy && inside(shots.p[0], shots.p[2])) { const d = q => hyp(q.x - shots.p[0], q.z - shots.p[2]), p = SPOTS.reduce((a, b) => d(a) < d(b) ? a : b); if (d(p) < 40 && hyp(p.x - here[0], p.z - here[2]) > 14) head(p); this.goal = reach(add(shots.p, [(Math.random() - .5) * 8, 0, (Math.random() - .5) * 8])); if (d(p) >= 40) this.sign = null; return; }
    const open = SPOTS.filter(p => inside(p.x, p.z) && hyp(p.x - here[0], p.z - here[2]) > 14);
    if (open.length && Math.random() < .85) head([pick(open), pick(open)].sort((a, b) => hyp(a.x - here[0], a.z - here[2]) - hyp(b.x - here[0], b.z - here[2]))[0]);
    else { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r * .7; this.goal = reach(add(c, [Math.cos(a) * d, 0, Math.sin(a) * d])); this.sign = null; if (this.goal[1] < 0) this.goal = [...c]; }
    if (len(flat(sub(this.goal, here))) > 55 && match.cars && Math.random() < BOTS.drives) { const c = match.cars.near([here[0], here[1] - .99, here[2]], 32); if (c && !c.driver && c.riders.every(r => !r)) { this.after = this.goal; this.goal = [...c.p]; this.short = { p: c.p, car: c }; return; } }
    if (len(flat(sub(this.goal, here))) > 75 && Math.random() < BOTS.jumpy) { const s = this.shortcut(match, here); if (s) { this.after = this.goal; this.goal = [...s.p]; this.sign = null; this.short = s; } }
  }
  /* Throw a grenade so it lands on them. A wall goes up in front instead. */
  lob(match, far) {
    const type = this.nades.shift(), to = this.target.aimPoint(), at = type === 'wall' ? mix3(this.root, to, Math.min(.5, 3.2 / far)) : to, goal = [at[0], floorAt(at[0], at[2], at[1] + .5), at[2]], from = add(this.aimPoint(), [0, .55, 0]), d = sub(goal, from), t = .5 + len(flat(d)) / 24; if (type === 'back') { match.tricks.toss('back', from, [0, 0, 0], this); return; }
    match.tricks.toss(type, from, [d[0] / t, d[1] / t + 6 * t, d[2] / t], this); this.v[HAND_L] = add(this.v[HAND_L], add(mul(norm(d), 12), [0, 7, 0]));
  }
  blocked(d, dare) { const h = castWorld([this.root[0], this.root[1] - .3, this.root[2]], d, 1.6); if (h) return h.n[1] < .6 && !(h.b && h.b.panel && h.b.panel.type !== 'wall'); return !dare && height(this.root[0] + d[0] * 1.6, this.root[2] + d[2] * 1.6) < SEA - .5; } // a wall, or the sea
  canSee(to) { const eye = this.head(), d = sub(to, eye), l = len(d); return !castWorld(eye, mul(d, 1 / l), l); }

  shoot(match, now) {
    if (!this.gun) { const t = this.target; if (t && t.alive && this.landed && !this.ride && match.fighting && this.stagger < .8 && now > (this.punchAt || 0)) { const from = this.p[SHO_R], a = punchAt(match, this, from, sub(t.aimPoint(), from)); if (a.far < 1.35) { this.punchAt = now + .45 + Math.random() * .5; this.shots++; swingFist(match, this, this, a.dir); } } return; }
    const guns = this.off ? [this.gun, this.off] : [this.gun], reach = this.gun.reach, aiming = this.target && this.target.alive && match.fighting && this.stagger < 1 && !(reach && len(sub(this.target.aimPoint(), this.root)) > reach * .8) && !mateInWay(match, this, this.aimPoint(), this.target.aimPoint());
    for (const g of guns) if (g.ammo === 0) g.reload(now);
    if (aiming && now > this.nextBurst) { this.burstEnd = now + .25 + Math.random() * .45; this.nextBurst = this.burstEnd + .8 + Math.random(); }
    guns.forEach((g, n) => {
      const hand = n || (g.pair && g.turn) ? 0 : 1, from = g.muzzle(hand || n ? g : g.other), dir = aiming ? norm(sub(leadOn(g, from, this.target), from)) : [0, 0, 1];
      if (g.trigger(aiming && (now < this.burstEnd || g.legend === 'swing'), from, dir, BOTS.aimError * (cursed(this.target, 'head') ? .6 : 1) * (cursed(this, 'jitter') || cursed(this, 'turn') ? 1.7 : 1) * (has(this.target, 'small') ? 1.3 : 1), this, match, now)) { this.shots++; g.turn = !g.turn; this.kickback(dir, hand, g); fumble(this, match, .04); if (g.topples && g.holder === this && Math.random() < g.topples) this.flop(.8, add(mul(dir, -85), [0, 45, 0])); }
    });
  }

  /* The gun shoves back: hand first, then the arm, the shoulder and the whole body. Big guns nearly knock you over. */
  kickback(dir, hand = 1, gun = this.gun) {
    const tip = gun && gun.end_ || NOTHING_ON, k = (gun ? gun.kick.body : .3) * (gun && gun.belly === 'balloon' ? .4 : 1) * (has(this, 'steady') ? .3 : 1) * (tip.kick || 1), up = [0, 1, 0], [H, E, S] = hand ? [HAND_R, ELB_R, SHO_R] : [HAND_L, ELB_L, SHO_L], shove = (j, back, lift) => { this.v[j] = add(this.v[j], add(mul(dir, -back * k), mul(up, lift * k * (tip.rise || 1)))); }; if (this.real) return this.twin.body.kick(k * .8, hand ? 1 : -1);
    shove(H, 5.5, 4.2); shove(E, 3.6, 1.6); shove(S, 3, .3); shove(CHEST, 1.3, 0); shove(NECK, 1, 0); shove(CROWN, .3, 0); if (gun && gun.front) { shove(HAND_L, 3.4, 2.6); shove(ELB_L, 1.8, .6); }
    this.vel = mad(this.vel, flat(dir), gun ? -gun.kick.push * .8 : 0); this.stagger = Math.min(.8, this.stagger + Math.max(0, k - .5) * .26); this.turn += k * 1.5;
  }

  /* A puppet: act out the latest news from the browser that controls this wobbler. */
  follow(match, now) {
    const n = this.live; if (!n) return;
    this.target = n.target === 99 ? match.giant : n.target >= 0 ? match.fighters[n.target] || null : null; if (grooving(this, match)) { this.target = null; this.aim = null; this.dance = .3; }
    if (this.human && !grooving(this, match)) { const c = Math.cos(n.pitch); this.aim = [Math.sin(n.yaw) * c, -Math.sin(n.pitch), Math.cos(n.yaw) * c]; if (this.how === 8 && n.face !== undefined) this.aim = [Math.sin(n.face) * c, -Math.sin(n.pitch), Math.cos(n.face) * c]; }
    if (n.gun !== undefined && n.gun !== gunCode(this)) wearGuns(match, this, n.gun); // something new in their hands
    const how = n.how | 0, was = this.how, air = how === 1 || how === 2; if (this.air && !air) this.stagger = .3; Object.assign(this, { how, air, landed: !air && how !== 6, rise: how === 2, slide: how === 3, hangs: how === 4, tub: how === 5, climbs: how === 7 });
    { const c = how === 8 && match.cars.list[n.car >> 2], r = this.ride && this.ride.car; if (c && (r !== c || this.ride.seat !== (n.car & 3))) { if (r) r.riders[this.ride.seat] = null; const k = Math.min(n.car & 3, c.riders.length - 1); if (c.riders[k] && c.riders[k] !== this) c.riders[k].ride = null; c.riders[k] = this; this.ride = { car: c, seat: k, at: now }; if (!k) c.by = this; c.awake = 1.2; } else if (!c && r) { r.riders[this.ride.seat] = null; this.ride = null; } }
    if (this.ride && how !== 6 && how !== 8) this.ride = null;
    if (how === 6) { const s = match.whale.seat(this.idx, now); this.deck = Object.assign(this.deck || {}, { p: s.p }); n.p = add(s.p, [0, .99, 0]); n.v = [0, 0, 0]; n.yaw = s.yaw; this.dance = .3; } else if (this.deck) { this.deck = null; this.dance = 0; }
    if (how === 5 || (was === 5 && how === 2)) { const c = cannonAt([n.p[0], n.p[1] - .99 - SEAT, n.p[2]]) || cannonAt([this.root[0], this.root[1] - 2.3, this.root[2]]); if (c) { const b = match.toys.barrels[c.k]; if (how === 5) { b.rider = this; b.yaw = n.yaw; b.pitch = barrelPitch(n.pitch); this.tubPitch = b.pitch; } else match.toys.bang(b, this.root, [Math.sin(b.yaw) * 20, 20, Math.cos(b.yaw) * 20]); } }
    // Shots we haven't shown yet, a few a frame at most
    let fresh = (n.shots - this.shots + 64) % 64; if (fresh > 12) { this.shots = n.shots; fresh = 0; }
    if (fresh && !this.gun && now > (this.nextShown || 0)) { this.shots = (this.shots + 1) % 64; this.nextShown = now + .2; swingFist(match, this, this, this.aim || (this.target ? norm(sub(this.target.aimPoint(), this.p[SHO_R])) : [Math.sin(this.yaw), 0, Math.cos(this.yaw)])); }
    if (fresh && this.gun && now > (this.nextShown || 0)) {
      this.shots = (this.shots + 1) % 64; this.nextShown = now + .7 / this.gun.rate;
      const odd = this.shots & 1, g = odd && this.off ? this.off : this.gun, hand = odd && (this.off || g.pair) ? 0 : 1, from = g.muzzle(!hand && g.pair ? g.other : g), dir = this.real ? qrot(!hand && g.pair ? g.other.rot : g.rot, [0, 0, 1]) : this.human ? this.aim : this.target ? norm(sub(leadOn(g, from, this.target), from)) : qrot(g.rot, [0, 0, 1]);
      g.shotAt = now; g.shotN++; if (g.legend) { if (g.legend === 'swing') match.legends.swing(g, from, dir, this, true); this.kickback(dir, hand, g); return; }
      if (!g.melee) ANTICS.show(g, match, from, dir); g.flash(match, from, dir); if (!g.melee && !g.wet) WORK.spent(g); for (let k = 0; k < g.pellets * (g.end_.twin ? 2 : 1); k++) match.bullet(from, dir, g.spread * (g.end_.spread || 1) + (this.human ? 0 : BOTS.aimError), g, this, true);
      this.kickback(dir, hand, g);
    }
  }

  /* ---------------- being thrown about ---------------- */
  fling(v) { this.vel = [...v]; this.air = true; this.rise = true; this.landed = false; this.slide = false; this.bounced = 0; this.down = 0; this.stagger = .6; this.root[1] += .15; this.path = null; this.how = 2; if (this.after) { this.goal = this.after; this.after = null; } if (this.goal && !this.human) this.landing = [...this.goal]; }
  launch(q, match) {
    const v = liftFor(q.up), t = v / 9.81; for (const w of this.v) { w[1] = Math.max(w[1], v * .8); }
    if (q.bounce && q.up < 9) { const h = mul(q.to, 1 / (t + .45)); this.vel = [this.vel[0] * .9 + h[0], v, this.vel[2] * .9 + h[2]]; this.root[1] = q.p[1] + 1.06; this.bounced = 1; this.down = 0; this.stagger = Math.min(this.stagger, .7); sound('boing', this.root, .75 + Math.random() * .2, .9); return; }
    this.fling([q.to[0] / (t * .85 + .3), v, q.to[2] / (t * .85 + .3)]); sound('boing', this.root, .5, 1.2); for (let k = 0; k < 10; k++) match.puff(add(q.p, [0, .2, 0]), [.5, .95, 1], .16, 5);
  }
  splash(match) { match.hurt(this, 15, this.aimPoint(), [0, 0, 0], 1, null); if (!this.alive) return; const d = norm(flat(mul(this.root, -1))), up = SEA + 1 - this.root[1]; for (const q of this.p) q[1] += up; this.root[1] += up; this.fling([d[0] * 13, liftFor(FLY.sea), d[2] * 13]); sound('splash', this.root, 1, 1); for (let k = 0; k < 18; k++) match.puff([this.root[0], SEA + .3, this.root[2]], [.8, .93, 1], .2, 7); }

  /* ---------------- body ---------------- */
  /* Go completely floppy for a moment: tripped, blown up, or bowled over. */
  flop(seconds, push) {
    if (!this.alive || this.air || this.down > 0 || this.ride || this.heave || has(this, 'skin')) return; this.down = seconds; this.stagger = 1 + seconds * .9;
    const s = push ? .034 : 0; for (const v of this.v) { for (let k = 0; k < 3; k++) v[k] += (push ? push[k] * s * (.6 + Math.random() * .8) : 0) + (Math.random() - .5) * 1.6; } if (this.onFlop) this.onFlop();
  }
  /* A wobble that nearly has you over */
  stumble(k) { this.stagger = Math.max(this.stagger, .3 + k * .5); for (const j of [CROWN, FACE, HAND_L, HAND_R, ELB_L, ELB_R]) for (let a = 0; a < 3; a++) this.v[j][a] += (Math.random() - .5) * 5 * k; }
  hit(amount, part, along, push) {
    this.stagger = Math.min(.85, this.stagger + amount * .012);
    this.flash = Math.min(1, this.flash + .55); this.quiet = 0; if (this.twin) this.twin.jolt(push, .12);
    this.shove(part, along, push);
  }
  shove(part, along, push) {
    const [a, b] = PARTS[part];
    this.v[a] = mad(this.v[a], push, (1 - along) / WEIGHT[a] * .9);
    this.v[b] = mad(this.v[b], push, along / WEIGHT[b] * .9);
    this.vel = mad(this.vel, push, 1 / BODY_WEIGHT);
  }
  die() { this.heave = this.seat = null; this.climbs = false; this.alive = false; this.health = 0; this.stagger = 1; this.ride = null; this.tub = this.slide = this.hangs = false; }

  step(dt) {
    if (this.alive) this.steer(dt); if (this.real) return; // somebody's own head and hands are in charge (moves.js)
    const limp = !this.alive || this.stagger >= 1, strong = limp ? 0 : 1 - this.stagger, drag = limp ? Math.exp(-dt * .5) : 1, P = this.p, V = this.v, G = this.goalPose, B = this.before, W = this.vel, pull_ = G_PULL;
    if (strong) { // a head that has been spun back to front turns round again
      const n = P[NECK], c = P[CROWN], f = P[FACE], a = G[FACE], b = G[NECK]; let ux = c[0] - n[0], uy = c[1] - n[1], uz = c[2] - n[2]; const l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l; const fx = f[0] - n[0], fy = f[1] - n[1], fz = f[2] - n[2], d = fx * ux + fy * uy + fz * uz, zx = fx - ux * d, zy = fy - uy * d, zz = fz - uz * d;
      if (zx * (a[0] - b[0]) + zy * (a[1] - b[1]) + zz * (a[2] - b[2]) < 0) { const s = norm(cross([ux, uy, uz], [zx, zy, zz])); V[FACE] = mad(V[FACE], s, 90 * dt * (dot(s, sub(a, b)) < 0 ? -1 : 1)); }
    }
    for (let k = 0; k < 17; k++) {
      const p = P[k], v = V[k], w = B[k]; w[0] = p[0]; w[1] = p[1]; w[2] = p[2];
      let ax = 0, ay = -pull_, az = 0; const j = this.jab && this.jab.t < FIST.time && strong > 0 && k === (this.jab.k ? HAND_R : HAND_L) ? this.jab : null;
      if (strong > 0) {
        const g = G[k], K = MUSCLE[k] * strong, D = 2 * BOUNCE[k] * Math.sqrt(MUSCLE[k]) * (.35 + .65 * strong);
        ax = (g[0] - p[0]) * K - (v[0] - W[0]) * D;
        ay += (g[1] - p[1]) * K - (v[1] - W[1]) * D + pull_ * strong;
        az = (g[2] - p[2]) * K - (v[2] - W[2]) * D;
      }
      if (j) { const S = P[j.k ? SHO_R : SHO_L], u = j.t < .05 ? -.12 : .64; ax = (S[0] + j.dir[0] * u - p[0]) * 1500 - (v[0] - W[0]) * 42; ay = (S[1] + j.dir[1] * u - p[1]) * 1500 - (v[1] - W[1]) * 42; az = (S[2] + j.dir[2] * u - p[2]) * 1500 - (v[2] - W[2]) * 42; } // a punch
      v[0] = (v[0] + ax * dt) * drag; v[1] = (v[1] + ay * dt) * drag; v[2] = (v[2] + az * dt) * drag;
      const s = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); if (s > 24) { const c = 24 / s; v[0] *= c; v[1] *= c; v[2] *= c; }
      p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    }
    for (let it = 0; it < 5; it++) for (let i = 0; i < PULL_A.length; i++) {
      const p = P[PULL_A[i]], q = P[PULL_B[i]], l = PULL_L[i], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (PULL_M[i] && d >= l) continue;
      const e = (d - l) / d, x = e * PULL_X[i], y = e * PULL_Y[i]; p[0] += dx * x; p[1] += dy * x; p[2] += dz * x; q[0] -= dx * y; q[1] -= dy * y; q[2] -= dz * y;
    }
    const low = limp || this.big ? 1e9 : this.root[1] - .4; // still standing? Then only what's below the hips can touch the floor
    for (let k = 0; k < 17; k++) {
      const p = P[k], thick = k === CROWN || k === CHEST || k === HIP ? .1 : .05;
      if (limp) { this.keepOut(p, .06, p[1] - .04, p[1] + .04); if (bumped.panel && k <= CROWN && this.match && this.match.toys && !this.puppet) this.match.toys.crash(this, bumped.panel, V[k], 1.7); } // thrown bodies go through things
      const v = V[k], b = B[k], g = p[1] < low ? this.under(p[0], p[2], b[1] + .25) + thick : -1e9, under = p[1] < g, fell = v[1]; if (under) p[1] = g;
      v[0] = (p[0] - b[0]) / dt; v[1] = (p[1] - b[1]) / dt; v[2] = (p[2] - b[2]) / dt;
      if (under && limp) { v[0] *= .86; v[2] *= .86; v[1] = fell < -1.6 ? -fell * .36 : Math.min(0, v[1]); } // limbs bounce when they hit the floor
    }
    this.stiffNeck(); if (!this.alive) this.root = [...P[HIP]];
  }
  /* Necks only turn and bend so far, however hard you've been hit. */
  stiffNeck() {
    if (this.headFits()) return; const p = this.p, up = norm(sub(p[CROWN], p[NECK])), spine = norm(sub(p[NECK], p[CHEST])); let x = norm(sub(p[SHO_R], p[SHO_L])); x = norm(mad(x, spine, -dot(x, spine))); const front = cross(x, spine); let z = sub(p[FACE], p[NECK]); z = norm(mad(z, up, -dot(z, up)));
    if (dot(z, front) > .72 && dot(up, spine) > .78) return; const chest = qbasis(x, spine, front); let r = qmul(qinv(chest), qbasis(cross(up, z), up, z)); if (r[3] < 0) r = r.map(v => -v);
    let turn = 2 * Math.atan2(r[1], r[3]); if (turn > Math.PI) turn -= TAU; else if (turn < -Math.PI) turn += TAU; let bend = qmul(r, qaxis([0, 1, 0], -turn)); if (bend[3] < 0) bend = bend.map(v => -v); const far = 2 * Math.acos(clamp(bend[3], -1, 1)), side = Math.abs(turn); if (side < NECK_TURN && far < NECK_BEND) return;
    if (far > NECK_BEND) bend = qaxis(norm([bend[0], bend[1], bend[2]]), NECK_BEND); const head = qmul(chest, qmul(bend, qaxis([0, 1, 0], clamp(turn, -NECK_TURN, NECK_TURN))));
    for (const [k, l] of [[CROWN, L.nc], [FACE, L.nf]]) { p[k] = add(p[NECK], qrot(head, l)); this.v[k] = mix3(this.v[k], this.v[NECK], .5); }
  }
  /* Is the head on straight enough? Nearly always, so this makes sure of that without any fuss. */
  headFits() {
    const p = this.p, n = p[NECK], c = p[CROWN], h = p[CHEST], l = p[SHO_L], r = p[SHO_R], f = p[FACE]; let ux = c[0] - n[0], uy = c[1] - n[1], uz = c[2] - n[2], sx = n[0] - h[0], sy = n[1] - h[1], sz = n[2] - h[2], x = r[0] - l[0], y = r[1] - l[1], z = r[2] - l[2];
    let k = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= k; uy *= k; uz *= k; k = 1 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); sx *= k; sy *= k; sz *= k; if (ux * sx + uy * sy + uz * sz <= .78) return false;
    k = x * sx + y * sy + z * sz; x -= sx * k; y -= sy * k; z -= sz * k; k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= k; y *= k; z *= k; let a = f[0] - n[0], b = f[1] - n[1], d = f[2] - n[2]; k = a * ux + b * uy + d * uz; a -= ux * k; b -= uy * k; d -= uz * k; k = 1 / (Math.sqrt(a * a + b * b + d * d) || 1);
    return (a * (y * sz - z * sy) + b * (z * sx - x * sz) + d * (x * sy - y * sx)) * k > .72;
  }

  /* Riding on something that moves: everything comes along with it. */
  carry() { const m = this.match || app.match, w = m.whale.at(m.now).p; if (this.deck.was) { const d = sub(w, this.deck.was); if (len(d) < 30) { for (const q of this.p) for (let k = 0; k < 3; k++) q[k] += d[k]; for (let k = 0; k < 3; k++) this.root[k] += d[k]; if (this.eyes) this.eyes.carry(d); } } this.deck.was = w; }

  /* Balance, running and turning. Same springs as Wobbler.cs. */
  steer(dt) {
    this.stagger = moveTo(this.stagger, 0, dt * .9); this.down = Math.max(0, this.down - dt);
    if (this.stagger >= 1) { // floppy: the body leads and the brain follows
      const h = this.p[HIP], hv = this.v[HIP], low = this.under(h[0], h[2], h[1] + .4); this.root = [h[0], Math.max(h[1], low + .22), h[2]]; this.vel = [hv[0], 0, hv[2]]; this.turn = 0; this.lean = [0, 0]; this.leanV = [0, 0]; this.dance = 0; return;
    }
    const s = 1 - this.stagger, r = this.root, v = this.vel;
    const car = this.ride && this.ride.car, now = (this.match || app.match || {}).now || 0; if (car || this.seat) { // sitting in something: it takes the whole body along
      const S = car ? car.seatOf(this.ride.seat) : null; this.seat = S && { q: S.q, kind: car.kind, drives: this.ride.seat === 0, helm: car.helm }; if (S) { const d = this.sat ? sub(S.p, this.sat) : [0, 0, 0]; if (len(sub(S.p, this.p[HIP])) < 5) for (const q of this.p) for (let k = 0; k < 3; k++) q[k] += d[k]; else this.p.forEach((q, k) => { const o = add(S.p, qrot(S.q, sub(REST[k], REST[HIP]))); for (let a = 0; a < 3; a++) q[a] = o[a]; }); this.sat = [...S.p]; this.root = [...S.p]; v[0] = v[1] = v[2] = 0; this.yaw = car.yaw; this.turn = 0; this.stepPhase += dt * (2 + car.speed * .4); const w = Math.sin(this.stepPhase * 3 + this.seed) * car.speed * .0016; this.lean = [w, 0]; this.stagger = Math.min(this.stagger, .6); this.pose(0); return; } this.sat = null; }
    if (this.heave && !this.puppet) { botHeave(this, dt); this.climbs = !!this.heave; if (this.heave) { this.stepPhase += dt * 9; this.yaw += angleDelta(this.yaw, Math.atan2(this.heave.dir[0], this.heave.dir[2])) * .2; this.pose(0); return; } } else if (!this.puppet) this.climbs = false;
    if (this.deck) this.carry(); const g = this.under(r[0], r[2], r[1]), n = this.puppet && this.live;
    const old = [v[0], v[2]];
    if (n && this.real) n.age += dt; else if (n) { // follow the news smoothly, guessing a little ahead
      n.age += dt; const ahead = Math.min(n.age, .25), k = 1 - Math.exp(-(this.tight ? 38 : 11) * dt);
      const goal = [n.p[0] + n.v[0] * ahead, n.p[1], n.p[2] + n.v[2] * ahead];
      if (len(sub(goal, r)) > 5) { const d = sub(goal, r); for (const q of this.p) { q[0] += d[0]; q[1] += d[1]; q[2] += d[2]; } this.root = goal; }
      else for (let j = 0; j < 3; j++) r[j] += (goal[j] - r[j]) * k;
      v[0] += (n.v[0] - v[0]) * k; v[1] = 0; v[2] += (n.v[2] - v[2]) * k;
    } else if (this.deck) { const p = this.deck.p, k = 1 - Math.exp(-14 * dt); r[0] += (p[0] - r[0]) * k; r[1] += (p[1] + .99 - r[1]) * k; r[2] += (p[2] - r[2]) * k; v[0] = v[1] = v[2] = 0; // on the whale
    } else if (this.ride) { const p = this.ride.cannon.p, k = 1 - Math.exp(-12 * dt); r[0] += (p[0] - r[0]) * k; r[1] += (p[1] + SEAT + .99 - r[1]) * k; r[2] += (p[2] - r[2]) * k; v[0] = v[1] = v[2] = 0; // in a cannon
    } else if (this.hang) { const k = 1 - Math.exp(-5 * dt); r[1] += (this.hang - r[1]) * k; v[0] = v[1] = v[2] = 0; // trying on a glider in the store
    } else if (this.air) { // on the way up you tumble; on the way down you hang under the glider
      if (this.rise) { for (const j of [0, 2]) v[j] += (this.wish[j] * GLIDE.speed - v[j]) * .3 * dt; v[1] -= G_PULL * dt; const h = castWorld(r, [0, 1, 0], .9 + v[1] * dt); if (h && h.b) v[1] = 0; if (v[1] <= 0) this.rise = false; }
      else { for (const j of [0, 2]) v[j] += (this.wish[j] * GLIDE.speed - v[j]) * 1.3 * dt; v[1] += (-GLIDE.fall - v[1]) * 3 * dt; }
      r[0] += v[0] * dt; r[1] += v[1] * dt; r[2] += v[2] * dt; pushOut(r, .3, r[1] - .55, r[1] + .7);
      if (!this.rise && r[1] - floorAt(r[0], r[2], r[1]) < 1.1) { this.air = false; this.landed = true; this.stagger = .4; }
    } else if (this.big) { // too heavy to bounce: up and down hills at a steady plod
      let ax = (this.wish[0] * this.pace - v[0]) * 5, az = (this.wish[2] * this.pace - v[2]) * 5; v[0] += ax * s * dt; v[2] += az * s * dt; v[1] = 0; r[1] += (g + .99 - r[1]) * (1 - Math.exp(-(g + .99 > r[1] ? 6 : 9) * dt));
    } else if (r[1] - g < .99 + .35 && !(this.bounced && v[1] > 0)) {
      const feet = [r[0], g, r[2]], pad = this.match && this.match.toys && !this.big && r[1] - g < 1.2 && v[1] < 1 ? padAt(feet) : null; if (pad) return this.launch(pad, this.match);
      if (this.bounced) { this.bounced = 0; if (v[1] < -12.5) this.flop(.7, [v[0] * 14, 20, v[2] * 14]); }
      const lift = clamp(9.81 + (g + .99 - r[1]) * 90 * s - v[1] * 11, 0, 45); v[1] += (lift - 9.81) * dt;
      if (!this.big && (this.glance = this.glance + 1 & 3) === 0) { this.hillHere = hillAt(feet); this.beltHere = beltAt(feet); } // the ground doesn't change that quickly
      const hill = this.hillHere, pace = this.pace * (g < SEA - .3 && !this.big ? .6 : 1) * (has(this, 'speed') ? 1.35 : 1) * (cursed(this, 'heavy') ? .68 : 1), quick = hyp(v[0], v[2]), dash = this.dashing > now; this.slide = !dash && !!hill && hill.ice && (hill.s > SNOW.slip || (this.slide && quick > 3)); const hold = this.slide ? .8 : cursed(this, 'slip') ? 1.6 : 6; if (dash) { v[0] = this.dashTo[0] * DASH.speed * .8; v[2] = this.dashTo[2] * DASH.speed * .8; this.match && dashHits(this, this.match); }
      let ax = dash ? 0 : (this.wish[0] * pace - v[0]) * hold, az = dash ? 0 : (this.wish[2] * pace - v[2]) * hold; const a = hyp(ax, az); if (a > 22) { ax *= 22 / a; az *= 22 / a; }
      if (hill && hill.ice) { const k = 9.81 * hill.s / (1 + hill.s * hill.s) * (this.slide ? 1.6 : .5); ax -= hill.x * k; az -= hill.z * k; } else if (hill && hill.s > CLIFF) { const up = v[0] * hill.x + v[2] * hill.z, k = (Math.max(0, up) + 1.5 + (hill.s - CLIFF) * 4) * 14; ax -= hill.x * k; az -= hill.z * k; }
      v[0] += ax * s * dt; v[2] += az * s * dt; if (quick > FLY.slide) { v[0] *= FLY.slide / quick; v[2] *= FLY.slide / quick; }
      const belt = this.beltHere; if (belt) { r[0] += belt[0] * dt; r[2] += belt[2] * dt; }
    } else { v[1] -= G_PULL * dt; if (v[1] < -4.5 && !this.big && r[1] - g > FLY.fallsOpen + 1) { this.air = true; this.rise = false; this.slide = false; this.landed = false; if (this.goal) this.landing = [...this.goal]; } }
    if (!n && !this.air && !this.hang && !this.ride && !this.deck) {
      r[0] += v[0] * dt; r[1] += v[1] * dt; r[2] += v[2] * dt; const px = r[0], pz = r[2]; this.keepOut(r, .3, r[1] - .55, r[1] + .7); if (bumped.deep) { if ((this.sunk = (this.sunk || 0) + dt) > .35) { this.sunk = 0; r[1] = floorAt(r[0], r[2], r[1] + 4) + 1; for (const q of this.p) q[1] = Math.max(q[1], r[1] - .9); } } else this.sunk = 0; // ended up inside a wall: pop out on top
      if (bumped.panel && this.match && this.match.toys && hyp(r[0] - px, r[2] - pz) > hyp(v[0], v[2]) * dt * .4 && this.match.toys.crash(this, bumped.panel, v, .78)) { r[0] = px; r[2] = pz; } if (this.match && !this.big) this.match.tricks.hold(this, r);
    }

    const face = n ? [Math.sin(n.yaw), 0, Math.cos(n.yaw)] : this.target ? flat(sub(this.target.aimPoint(), r)) : this.wish;
    if (len(face) > .1) this.turn += angleDelta(this.yaw, Math.atan2(face[0], face[2])) * 110 * s * dt;
    this.turn *= Math.exp(-14 * dt); this.yaw += this.turn * dt;

    // The upper body lags when it speeds up or stops, then swings back.
    const speed = this.air ? 0 : hyp(v[0], v[2]), stride = sat(speed / 3); this.dance = Math.max(0, this.dance - dt);
    const foot = Math.floor(this.stepPhase / Math.PI); this.stepPhase += dt * (3 + speed * 2.6);
    if (stride > .5 && Math.floor(this.stepPhase / Math.PI) !== foot) { // every step sends a shudder up the body, and now and then a foot catches
      const e = () => (Math.random() - .5) * stride; this.v[CROWN] = add(this.v[CROWN], [e() * 1.5, stride * .5, e() * 1.5]); this.v[HAND_L] = add(this.v[HAND_L], [e() * 3, e() * 3 + .6, e() * 3]); this.v[ELB_R] = add(this.v[ELB_R], [e() * 1.6, e() * 1.6, e() * 1.6]); this.leanV[0] += e() * .9; this.leanV[1] += e() * .9;
      if (!this.puppet && this.trips !== false && Math.random() < .007 * stride && !(this.match && this.match.demo && this.stagger > .1)) this.flop(.45 + Math.random() * .4, [v[0] * 16, 26, v[2] * 16]);
    }
    const sway = Math.cos(this.stepPhase) * stride * 9, side = [Math.cos(this.yaw), -Math.sin(this.yaw)];
    [0, 1].forEach(k => {
      const push = ((k ? v[2] : v[0]) - old[k]) / dt;
      this.leanV[k] += (-62 * this.lean[k] - 4.2 * this.leanV[k] - push * (this.air ? .2 : 1.15) + side[k] * sway + (1 - stride) * Math.sin(this.stepPhase * (k ? .43 : .31) + this.seed) * 1.3) * dt;
      this.lean[k] = clamp(this.lean[k] + this.leanV[k] * dt, -.6, .6);
    });
    this.pose(stride);
  }

  pose(stride) {
    if (this.cheap) return;
    if (this.air || this.dance > 0 || this.dive || this.slide || this.tub || this.act || this.seat || this.climbs) return this.showOff();
    const G = this.goalPose, still = this.hangs, f = still ? 0 : Math.sin(this.stepPhase), c = still ? 1 : Math.cos(this.stepPhase), limp = this.stagger; if (still) stride = 0;
    const body = qmul(qfrom([0, 1, 0], norm([this.lean[0], 1, this.lean[1]])), qeuler(0, this.yaw / DEG, 0));
    const hips = qmul(body, qeuler(0, f * 9 * stride, 0)), top = qmul(body, qeuler(6 * stride + limp * 14, -f * 13 * stride, 0));
    G[HIP] = [this.root[0], this.root[1] + Math.abs(c) * .035 * stride, this.root[2]];
    G[CHEST] = add(G[HIP], qrot(hips, L.hc)); G[NECK] = add(G[CHEST], qrot(top, L.cn));
    G[CROWN] = add(G[NECK], qrot(body, L.nc)); G[FACE] = add(G[NECK], qrot(body, L.nf));
    G[SHO_L] = add(G[CHEST], qrot(top, L.csl)); G[SHO_R] = add(G[CHEST], qrot(top, L.csr));
    G[LEG_L] = add(G[HIP], qrot(hips, L.hll)); G[LEG_R] = add(G[HIP], qrot(hips, L.hlr));
    const limb = (from, mid, end, l1, l2, base, q1, q2) => { const a = qmul(base, q1), b = qmul(a, q2); G[mid] = add(G[from], qrot(a, l1)); G[end] = add(G[mid], qrot(b, l2)); };
    const step = this.big ? stride * 1.5 : stride, up = this.big ? 46 : 0; // a giant lifts its knees and puts its feet down flat
    limb(LEG_L, KNEE_L, FOOT_L, L.lkl, L.kfl, hips, qeuler(-f * 42 * step - Math.max(0, c) * up * step, 0, 0), qeuler(Math.max(0, up ? c : -c) * (up ? 84 : 60) * step + 4, 0, 0));
    limb(LEG_R, KNEE_R, FOOT_R, L.lkr, L.kfr, hips, qeuler(f * 42 * step - Math.max(0, -c) * up * step, 0, 0), qeuler(Math.max(0, up ? -c : c) * (up ? 84 : 60) * step + 4, 0, 0));
    limb(SHO_L, ELB_L, HAND_L, L.sel, L.ehl, top, qeuler(f * 35 * stride, 0, 0), qeuler(-35 * stride - 8, 0, 0));
    if (this.gun) limb(SHO_R, ELB_R, HAND_R, L.ser, L.ehr, top, qeuler(-25 - f * 15 * stride, 0, 0), qeuler(-50, 0, 0)); else limb(SHO_R, ELB_R, HAND_R, L.ser, L.ehr, top, qeuler(-f * 35 * stride, 0, 0), qeuler(-35 * stride - 8, 0, 0));
    if (still) { // hanging from a cable by one hand, or both if there's nothing to shoot with
      const sw = calm ? 0 : Math.sin(this.stepPhase * .9) * 14; limb(LEG_L, KNEE_L, FOOT_L, L.lkl, L.kfl, hips, qeuler(28 + sw, 0, -6), qeuler(26, 0, 0)); limb(LEG_R, KNEE_R, FOOT_R, L.lkr, L.kfr, hips, qeuler(18 - sw, 0, 6), qeuler(34, 0, 0));
      for (const [S, E, H, l1, l2, s] of this.gun ? [[SHO_L, ELB_L, HAND_L, L.sel, L.ehl, -1]] : [[SHO_L, ELB_L, HAND_L, L.sel, L.ehl, -1], [SHO_R, ELB_R, HAND_R, L.ser, L.ehr, 1]]) { G[E] = add(G[S], [0, len(l1), 0]); G[H] = add(G[E], [-Math.cos(this.yaw) * s * .1, len(l2), Math.sin(this.yaw) * s * .1]); }
    }
    this.arms(top, still);
  }
  /* Which way the gun arm points. A hammer rests over the shoulder, goes up, and comes down hard. */
  armTo(d, g = this.gun, swung = this.swing) {
    if (!g || g.legend !== 'swing') return d; const m = this.match || app.match, t = m && swung !== undefined ? (m.now - swung) / .4 : 9, R = g.rest, f = norm(flat(d)); if (g.melee && g.melee.bash) return f; const top = Math.min(-105, R - 60);
    const a = (t < .3 ? mix(R, top, t / .3) : t < .55 ? mix(top, 64, (t - .3) / .25) : t < 1 ? mix(64, R, smoothStep(0, 1, (t - .55) / .45)) : R) * DEG; return [f[0] * Math.cos(a), -Math.sin(a), f[2] * Math.cos(a)];
  }
  /* Holding a riot shield, it goes out and back when you shove with it. */
  thrust(g, swung) { const m = this.match || app.match, t = m && swung !== undefined && g && g.melee && g.melee.bash ? (m.now - swung) / .34 : 9; return !g || !g.melee || !g.melee.bash ? 1 : t < .35 ? mix(.72, .5, t / .35) : t < .6 ? mix(.5, 1.04, (t - .35) / .25) : t < 1 ? mix(1.04, .72, (t - .6) / .4) : .72; }
  /* What the arms are busy with: aiming, or holding on to a long gun. */
  arms(top, busy) {
    const G = this.goalPose;
    if (this.gun && (this.target || this.aim)) {
      const d = this.armTo(this.target ? norm(sub(this.target.aimPoint(), this.p[SHO_R])) : this.aim), long = this.gun.front > 0 && !this.off && !this.seat, bend = long ? .62 : this.thrust(this.gun, this.swing); // long guns are pulled in to the shoulder
      const hand = add(mad(G[SHO_R], d, (len(L.ser) + len(L.ehr)) * .99 * bend), long ? qrot(top, [-.05, -.03, 0]) : [0, 0, 0]), b = bendLimb(G[SHO_R], hand, len(L.ser), len(L.ehr), qrot(top, [.9, -1, -.2]));
      G[ELB_R] = b.mid; G[HAND_R] = hand;
    }
    const both = this.off || (this.gun && this.gun.pair ? this.gun : null); if (busy) return;
    if (both && (this.target || this.aim)) { // one in each hand
      const d = this.armTo(this.target ? norm(sub(this.target.aimPoint(), this.p[SHO_L])) : this.aim, both, this.swing2), hand = mad(G[SHO_L], d, (len(L.sel) + len(L.ehl)) * .97 * this.thrust(both, this.swing2)), b = bendLimb(G[SHO_L], hand, len(L.sel), len(L.ehl), qrot(top, [-.9, -1, -.2])); G[ELB_L] = b.mid; G[HAND_L] = hand;
    } else if (this.gun && !this.seat && (this.gun.front > 0 || this.gun.ready) && !this.gun.melee) { // the other hand goes to the front of a long gun
      const at = add(this.gun.pos, qrot(this.gun.rot, (h => h.busy ? h.p : add(h.p, [-.006, -.018, -.05]))(this.gun.busy(app.match ? app.match.now : 0)))), b = bendLimb(G[SHO_L], at, len(L.sel), len(L.ehl), qrot(top, [-.7, -1, -.1])); G[ELB_L] = b.mid; G[HAND_L] = at;
    }
  }

  /* Special poses: under the glider, tumbling through the air, sliding on your back, sitting in a cannon, and dancing. */
  showOff() {
    const G = this.goalPose, t = this.stepPhase, air = this.air, beat = t * 2.6, up = Math.sin(beat), hop = Math.abs(Math.cos(beat)), sway = Math.sin(t * 1.7 + this.seed), move = this.act ? this.act : this.dive ? 'dive' : this.seat ? (this.seat.kind === 'bike' ? 'bike' : 'sit') : this.climbs ? 'climb' : air ? (this.rise ? 'tumble' : 'air') : this.slide ? 'slide' : this.tub ? 'tub' : this.step_ && this.groove > ((this.match || app.match || {}).now || 0) ? this.step_ : this.look.dance || 'wobble', yaw = this.seat ? this.seat.q : qeuler(0, this.yaw / DEG, 0), hs = this.seat && this.seat.drives ? this.seat.helm * 20 : 0;
    const D = { // body tilt, chest tilt, hips [across, up], arms [upper, lower] and legs [upper, lower] for left and right
      air: { b: [16 + sway * 5, 0, sway * 8], c: [0, 0, 0], h: [0, 0], aL: [[-168, 0, -14], [-18, 0, 0]], aR: [[-168, 0, 14], [-18, 0, 0]], lL: [[10 + sway * 9, 0, -7], [32, 0, 0]], lR: [[16 - sway * 9, 0, 7], [44, 0, 0]] },
      cheer: { b: [-14, 0, sway * 5], c: [-12, 0, 0], h: [0, -.1 + hop * .03], aL: [[-172, 0, -24 + up * 7], [-8, 0, 0]], aR: [[-172, 0, 24 + up * 7], [-8, 0, 0]], lL: [[-28, 0, -12], [48, 0, 0]], lR: [[-28, 0, 12], [48, 0, 0]] },
      dive: { b: [78 + sway * 6, 0, sway * 16], c: [-14, 0, sway * 8], h: [0, 0], aL: [[-150 + Math.sin(t * 7) * 16, 0, -22], [-12, 0, 0]], aR: [[-150 - Math.sin(t * 7) * 16, 0, 22], [-12, 0, 0]], lL: [[14 + Math.sin(t * 9) * 16, 0, -9], [22, 0, 0]], lR: [[14 - Math.sin(t * 9) * 16, 0, 9], [22, 0, 0]] },
      tumble: { b: [calm ? 20 : t * 95 % 360, 0, sway * 25], c: [14, 0, sway * 20], h: [0, 0], aL: [[Math.sin(t * 6) * 80 - 60, 0, -70], [-30, 0, 0]], aR: [[Math.sin(t * 6 + 2) * 80 - 60, 0, 70], [-30, 0, 0]], lL: [[Math.sin(t * 5) * 45 - 20, 0, -18], [50, 0, 0]], lR: [[Math.sin(t * 5 + 3) * 45 - 20, 0, 18], [50, 0, 0]] },
      slide: { b: [-58 + sway * 4, 0, sway * 9], c: [16, 0, sway * -7], h: [0, -.6], aL: [[-150 + Math.sin(t * 5) * 18, 0, -38], [-25, 0, 0]], aR: [[-150 - Math.sin(t * 5) * 18, 0, 38], [-25, 0, 0]], lL: [[-26 + Math.sin(t * 6) * 9, 0, -9], [16, 0, 0]], lR: [[-26 - Math.sin(t * 6) * 9, 0, 9], [16, 0, 0]] },
      tub: { b: [90 + clamp((this.tubPitch || -.7) / DEG, -77, -8), 0, sway * 3], c: [-10, 0, 0], h: [0, 0], aL: [[-40, 0, -48], [-70, 0, 0]], aR: [[-40, 0, 48], [-70, 0, 0]], lL: [[2, 0, -3], [6, 0, 0]], lR: [[2, 0, 3], [6, 0, 0]] },
      sit: { b: [-8, 0, this.lean[0] * 60], c: [6, 0, this.lean[0] * 90], h: [0, 0], aL: this.seat && !this.seat.drives ? [[-28, 0, -10], [-52, 0, 0]] : [[-62 + hs, 0, 6], [-26, 0, 0]], aR: this.seat && !this.seat.drives ? [[-24, 0, 12], [-56, 0, 0]] : [[-62 - hs, 0, -6], [-26, 0, 0]], lL: [[-80, 0, -7], [74, 0, 0]], lR: [[-80, 0, 7], [74, 0, 0]] },
      bike: { b: [20, 0, this.lean[0] * 40], c: [4, 0, this.lean[0] * 60], h: [0, 0], aL: this.seat && !this.seat.drives ? [[-52, 0, 10], [-40, 0, 0]] : [[-74 + hs * .4, 0, -10], [-16, 0, 0]], aR: this.seat && !this.seat.drives ? [[-52, 0, -10], [-40, 0, 0]] : [[-74 - hs * .4, 0, 10], [-16, 0, 0]], lL: [[-66, 0, -20], [86, 0, 0]], lR: [[-66, 0, 20], [86, 0, 0]] },
      climb: { b: [8, 0, Math.sin(t * 2.2) * 9], c: [-6, 0, Math.sin(t * 2.2) * -6], h: [Math.sin(t * 2.2) * .05, 0], aL: [[-150 + Math.sin(t * 2.2) * 26, 0, -10], [-22 - Math.sin(t * 2.2) * 20, 0, 0]], aR: [[-150 - Math.sin(t * 2.2) * 26, 0, 10], [-22 + Math.sin(t * 2.2) * 20, 0, 0]], lL: [[-42 - Math.sin(t * 2.2) * 30, 0, -14], [70 + Math.sin(t * 2.2) * 18, 0, 0]], lR: [[-42 + Math.sin(t * 2.2) * 30, 0, 14], [70 - Math.sin(t * 2.2) * 18, 0, 0]] },
      wobble: { b: [0, Math.sin(beat / 2) * 22, up * 9], c: [0, 0, up * -16], h: [up * .1, -hop * .09], aL: [[-60 - up * 75, 0, -35], [-55, 0, 0]], aR: [[-60 + up * 75, 0, 35], [-55, 0, 0]], lL: [[-hop * 24, 0, -7], [hop * 48, 0, 0]], lR: [[-hop * 24, 0, 7], [hop * 48, 0, 0]] },
      chicken: { b: [28 + hop * 8, up * 10, 0], c: [-10, 0, 0], h: [0, -.12 - hop * .06], aL: [[10, 0, -58 - hop * 38], [-125, 0, 0]], aR: [[10, 0, 58 + hop * 38], [-125, 0, 0]], lL: [[-52 - Math.max(0, up) * 32, 0, -12], [74, 0, 0]], lR: [[-52 - Math.max(0, -up) * 32, 0, 12], [74, 0, 0]] },
      robot: (() => { const k = Math.floor(t * 1.1) % 4, a = [[-90, -10], [-90, -90], [-10, -90], [0, -90]][k], b = [[0, -90], [-10, -90], [-90, -90], [-90, -10]][k]; return { b: [0, [-24, 24, -24, 24][k], 0], c: [0, [18, -18, 0, 0][k], [6, -6, 6, -6][k]], h: [[-.05, .05, .05, -.05][k], -.02], aL: [[a[0], 0, -12], [a[1], 0, 0]], aR: [[b[0], 0, 12], [b[1], 0, 0]], lL: [[-6, 0, -6], [12, 0, 0]], lR: [[-6, 0, 6], [12, 0, 0]] }; })(),
      windmill: { b: [0, t * 150 % 360, up * 5], c: [0, 0, up * -8], h: [0, -hop * .06], aL: [[0, 0, -90 + up * 34], [-8, 0, 0]], aR: [[0, 0, 90 + up * 34], [-8, 0, 0]], lL: [[-hop * 30, 0, -8], [hop * 54, 0, 0]], lR: [[-(1 - hop) * 30, 0, 8], [(1 - hop) * 54, 0, 0]] }
    }[move];
    const e = v => qeuler(...v), body = qmul(yaw, e(D.b)), place = (from, to, q, l) => { G[to] = add(G[from], qrot(q, l)); }, whole = move === 'windmill' || move === 'tumble' || move === 'slide' || move === 'tub' || move === 'sit' || move === 'bike' || move === 'climb', spin = whole ? body : yaw;
    G[HIP] = add(this.root, move === 'tub' ? qrot(body, [0, .72, 0]) : qrot(yaw, [D.h[0], D.h[1], 0])); const top = qmul(body, e(D.c));
    place(HIP, CHEST, body, L.hc); place(CHEST, NECK, top, L.cn); place(NECK, CROWN, top, L.nc); place(NECK, FACE, top, L.nf);
    place(CHEST, SHO_L, top, L.csl); place(CHEST, SHO_R, top, L.csr); place(HIP, LEG_L, body, L.hll); place(HIP, LEG_R, body, L.hlr);
    const limb = (from, mid, end, l1, l2, base, [q1, q2]) => { const a = qmul(base, e(q1)); place(from, mid, a, l1); place(mid, end, qmul(a, e(q2)), l2); };
    limb(LEG_L, KNEE_L, FOOT_L, L.lkl, L.kfl, air || this.dive ? body : spin, D.lL); limb(LEG_R, KNEE_R, FOOT_R, L.lkr, L.kfr, air || this.dive ? body : spin, D.lR);
    limb(SHO_L, ELB_L, HAND_L, L.sel, L.ehl, top, D.aL); limb(SHO_R, ELB_R, HAND_R, L.ser, L.ehr, top, D.aR); if (move === 'slide' || move === 'sit' || move === 'bike') this.arms(top); else if (air && this.aim && this.gun && !this.gun.bare) this.arms(top, this.gun.front > 0 || this.off ? false : true);
  }

  /* Turn the 17 points into bone positions for the skin, then close the hands round whatever they hold. */
  frames(dt = 1 / 60) {
    const T = this.twin; if (T && T.lead(this, dt)) return;
    { const limp = !this.alive || this.stagger >= 1; let low = 1e9; if (limp) for (const q of this.p) low = Math.min(low, q[1]); this.sole = [this.root[0], limp ? low - .05 : this.seat ? this.root[1] : this.root[1] - .99, this.root[2]]; } // what somebody small shrinks towards
    const p = this.p, across = (a, b, up) => { let x = norm(sub(p[b], p[a])); const y = norm(up); x = norm(mad(x, y, -dot(x, y))); return qbasis(x, y, cross(x, y)); };
    const hips = across(LEG_L, LEG_R, sub(p[CHEST], p[HIP])), chest = across(SHO_L, SHO_R, sub(p[NECK], p[CHEST]));
    const y = norm(sub(p[CROWN], p[NECK])); let z = sub(p[FACE], p[NECK]); z = norm(mad(z, y, -dot(z, y)));
    const limb = (base, a, b, rest) => qmul(qfrom(norm(qrot(base, rest)), norm(sub(p[b], p[a]))), base);
    const aL = limb(chest, SHO_L, ELB_L, L.sel), aR = limb(chest, SHO_R, ELB_R, L.ser), lL = limb(hips, LEG_L, KNEE_L, L.lkl), lR = limb(hips, LEG_R, KNEE_R, L.lkr);
    this.fore = limb(aR, ELB_R, HAND_R, L.ehr);
    const Q = [hips, chest, qbasis(cross(y, z), y, z), aL, limb(aL, ELB_L, HAND_L, L.ehl), aR, this.fore, lL, limb(lL, KNEE_L, FOOT_L, L.kfl), lR, limb(lR, KNEE_R, FOOT_R, L.kfr)];
    const big = cursed(this, 'head') ? 2.1 : 1; if (!this.far) this.eyes.step(p[NECK], Q[2], dt); // nobody sees eyes roll from thirty metres
    Q.forEach((q, k) => { const j = LIMB_PIVOTS[k]; setBone(this.bones, k, p[j], q, k === 2 ? big : 1, k === 2 ? big : 1); }); this.eyes.put(this.bones, p[NECK], Q[2], big); this.headTurn = Q[2];
    const wristR = add(p[ELB_R], qrot(this.fore, sub(PIVOT[BONE.handR], PIVOT[BONE.foreR]))), wristL = add(p[ELB_L], qrot(Q[4], sub(PIVOT[BONE.handL], PIVOT[BONE.foreL]))), g = this.gun;
    if (g) {
      g.rot = this.alive && (!this.air || this.aim) && this.dance <= 0 && (this.target || this.aim) ? qmix(qmul(this.fore, GUN_IN_HAND), qlook(this.armTo(this.target ? sub(this.target.aimPoint(), wristR) : this.aim), qrot(chest, [0, 1, 0])), (g.guard ? .95 : .75) * sat(1 - this.stagger)) : qmul(this.fore, GUN_IN_HAND);
      const h = HOLDS[g.bare ? 'point' : 'grip'][1], q = qmul(g.rot, h.q); g.pos = sub(wristR, qrot(q, sub(PIVOT[BONE.handR], PALM[1]))); poseHand(this.bones, 1, wristR, q, h.close, h.thumb);
      const two = this.off || (g.pair ? g : null), foreL = qmul(Q[4], GUN_IN_HAND);
      if (two) { const rot = (this.target || this.aim) && this.alive && (!this.air || this.aim) ? qmix(foreL, qlook(this.armTo(this.target ? sub(this.target.aimPoint(), wristL) : this.aim, two, this.swing2), qrot(chest, [0, 1, 0])), (two.guard ? .95 : .75) * sat(1 - this.stagger)) : foreL, u = HOLDS[two.bare ? 'point' : 'grip'][0], r = qmul(rot, u.q), at = sub(wristL, qrot(r, sub(PIVOT[BONE.handL], PALM[0]))); poseHand(this.bones, 0, wristL, r, u.close, u.thumb); if (two === g) g.other = { pos: at, rot }; else { two.pos = at; two.rot = rot; } }
      else if (g.front > 0 && this.alive && (!this.air || this.aim) && this.dance <= 0) { const u = HOLDS.under[0]; poseHand(this.bones, 0, wristL, qmix(Q[4], qmul(g.rot, u.q), .8), u.close, u.thumb); } else poseHand(this.bones, 0, wristL, Q[4], .5, [.4, .3]);
    } else { const grip = this.air || this.climbs || (this.seat && this.seat.drives) ? 1 : .35; poseHand(this.bones, 1, wristR, this.fore, grip, [.4, .3]); poseHand(this.bones, 0, wristL, Q[4], grip, [.4, .3]); }
    const tiny = sizeOf(this); if (tiny !== 1) { // small: everything drawn in towards the feet
      const B = this.bones, S = this.sole; for (let k = 0; k < BONES; k++) { const o = k * 16; for (let a = 0; a < 3; a++) { B[o + a] *= tiny; B[o + 4 + a] *= tiny; B[o + 8 + a] *= tiny; B[o + 12 + a] = S[a] + (B[o + 12 + a] - S[a]) * tiny; } } for (const g of [this.gun, this.off]) if (g) { g.pos = scaled(this, g.pos); if (g.other) g.other.pos = scaled(this, g.other.pos); }
    }
    if (T && T.u > 0) T.blend(this);
  }
  /* Too far off to see properly: slide the whole body along and leave the springs alone. */
  drift(dt) { const r = [...this.root]; this.cheap = true; this.steer(dt); const d = sub(this.root, r); for (const q of this.p) for (let k = 0; k < 3; k++) q[k] += d[k]; }
  wake_() { this.cheap = false; if (this.alive && !this.air && !this.ride && !this.deck) this.place([this.root[0], this.root[1] - .99, this.root[2]], this.yaw); }

  /* Where a line first touches the body: { t, part, along } or null. */
  cast(o, d, max) {
    const z = sizeOf(this); if (z !== 1) { const S = this.sole || this.root, h = this.cast_(add(S, mul(sub(o, S), 1 / z)), d, max / z); if (h) h.t *= z; return h; } return this.cast_(o, d, max);
  }
  cast_(o, d, max) {
    const c = sub(this.p[CHEST], o), m = dot(c, d);
    if (m < -1.4 || m - 1.4 > max || dot(c, c) - m * m > 1.96) return null;
    let best = null;
    PARTS.forEach(([a, b, thick], part) => {
      const r = part || !cursed(this, 'head') ? thick : thick * 2.1;
      const u = sub(this.p[b], this.p[a]), w = sub(o, this.p[a]), uu = dot(u, u), ud = dot(u, d), wu = dot(w, u), wd = dot(w, d), den = uu - ud * ud;
      let s = den > 1e-6 ? sat((wu - wd * ud) / den) : 0;
      const t = Math.max(0, s * ud - wd); s = uu ? sat((wu + t * ud) / uu) : 0;
      const g = sub(mad(o, d, t), mad(this.p[a], u, s)), q = dot(g, g);
      if (q > r * r) return;
      const h = Math.max(0, t - Math.sqrt(r * r - q));
      if (h < max && (!best || h < best.t)) best = { t: h, part, along: s };
    });
    return best;
  }
}

/* A dash goes straight through people. */
function dashHits(f, m) {
  const at = f.root || add(f.pos, [0, 1, 0]); if (!f.dashed) f.dashed = new Set(); for (const o of foes(m, f.squad)) { if (!o.alive || !o.landed || o.big || f.dashed.has(o)) continue; const q = o.aimPoint(), d = sub(q, at); if (hyp(d[0], d[2]) > 1.25 || Math.abs(d[1]) > 1.5) continue; f.dashed.add(o); const v = add(mul(f.dashTo, 9), [0, 5, 0]); if (!f.puppet) m.land(new Map([[o, { amount: DASH.hit, push: mul(f.dashTo, 20), part: 1, along: .5, at: q }]]), { trips: 0, takes: .35 }, f); if (o.alive) hurl(o, v); sound('knock', q, .7, 1); m.show.word('bonk', q, 1.2); }
  if (!calm && Math.random() < .8) m.dots.push({ p: add(at, [(Math.random() - .5) * .6, (Math.random() - .5) * 1.2, (Math.random() - .5) * .6]), v: mul(f.dashTo, -3), life: .35, age: 0, size: .3, c: [.7, 1, .35], glow: 1 });
}
