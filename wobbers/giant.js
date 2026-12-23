'use strict';
/* Big Wobble. Just after the first ring has landed, a wobbler as tall as a block of flats wades out of the sea. Every step flattens whatever is underneath, and now and then it throws itself on its belly.
   It's an ordinary wobbler inside: the same springs, worked out at normal size and in slow motion, then drawn nine times bigger. Everybody can fight it, and whoever does the most gets the prize. */
const BIG = { size: 9.2, time: .46, walk: 1.75, arrives: 146, bored: 452, health: { solo: 1000, duo: 1250, squad: 1550 }, crush: 3.7, near: 9, stomp: 40, dive: { every: 12, from: 7, to: 27, hits: 11, damage: 44 }, coins: 100 };
const PLUM = [.66, .2, .92]; EDGE.set(PLUM, [1, .5, 1.2]);

class Giant extends Wobbler {
  constructor(match) {
    const c = match.path[1].c, a = Math.hypot(c[0], c[2]) > 3 ? Math.atan2(c[0], c[2]) : match.path[1].r, S = BIG.size, x = Math.sin(a) * 214, z = Math.cos(a) * 214; super([x / S, height(x, z) / S, z / S], a + Math.PI, 'Big Wobble', -1);
    Object.assign(this, { big: true, match, idx: 99, team: PLUM, S, up: true, state: 'walk', most: BIG.health[match.mode] || 1000, trips: false, look: { hat: 'crown' }, pace: BIG.walk, slackBig: 0, since: 0, diveAt: match.now + 14, dives: 0, falls: 0, sore: 0, foot: 0, puppet: !match.hosting, drawn: new Float32Array(BONES * 16), aims: null, goalAt: 0, steps: 0, act: '' });
    this.health = this.most; this.walls = Giant.blocks(); this.goal = [c[0], 0, c[2]];
  }
  /* Tall things that don't break, so it can walk round them */
  static blocks() { return Giant.found || (Giant.found = pieces.filter(p => p.solid && !p.ghost && p.s[1] > 9 && Math.max(p.s[0], p.s[2]) < 40 && p.e[0] === 0 && p.e[2] === 0 && p.p[1] - p.s[1] / 2 < height(p.p[0], p.p[2]) + 5).map(p => ({ x: p.p[0], z: p.p[2], r: Math.hypot(p.s[0], p.s[2]) / 2 }))); }

  /* The world through a giant's eyes: a small island with small steps. */
  under(x, z, y) { const S = this.S, X = x * S, Z = z * S, h = height(X, Z); return Math.max(h, Math.min(floorAt(X, Z, h + 4.6), h + 4.6)) / S; }
  keepOut() { bumped.panel = null; bumped.deep = false; }
  aimPoint() { return mul(super.aimPoint(), this.S); }
  head() { return mul(super.head(), this.S); }
  at(k) { return mul(this.p[k], this.S); }
  nearest(q) { let best = null, near = 1e9; for (const p of this.p) { const w = mul(p, this.S), d = len(sub(w, q)); if (d < near) { near = d; best = w; } } return best; }
  cast(o, d, max) { if (!this.up) return null; const S = this.S, h = super.cast(mul(o, 1 / S), d, max / S); return h && { t: h.t * S, part: h.part, along: h.along }; }
  get where() { return mul(this.root, this.S); }

  /* ---------------- every frame ---------------- */
  tend(dt) {
    const m = this.match, now = m.now; if (this.state === 'gone') return; this.flash = Math.max(0, this.flash - dt * 5); this.sore = Math.max(0, this.sore - dt * 26); this.since += dt; this.puppet = !m.hosting && this.up;
    if (this.state === 'balloon') return this.fly(dt);
    if (this.up && m.hosting && m.playing) this.plan(now, dt); if (!m.playing) this.wish = [0, 0, 0];
    this.slackBig = Math.min(this.slackBig + dt * BIG.time, .05); while (this.slackBig >= 1 / 120) { this.slackBig -= 1 / 120; this.step(1 / 120); this.feel(); } this.frames(dt * BIG.time);
    if (this.state === 'dead' && this.since > 2.6) { this.state = 'balloon'; this.since = 0; this.home = mul(this.p[HIP], this.S); this.mid = [...this.p[HIP]]; sound('raspberry', this.home, 1, 3); }
  }
  /* What to do next. Only the browser that runs the match decides. */
  plan(now, dt) {
    const m = this.match, here = this.where;
    if (this.state === 'windup') { this.wish = [0, 0, 0]; if (this.since > .95) this.leap(); return; }
    if (this.state === 'dive') { if (this.since > 3) this.state = 'down'; return; }
    if (this.state === 'down') { if (this.stagger < .3) { this.state = 'walk'; this.goalAt = 0; } return; }
    const bored = now > BIG.bored || m.step >= 4;
    if (bored) { if (!this.told) { this.told = true; } const d = norm(flat(here[0] || here[2] ? here : [1, 0, 0])); this.goal = mul(d, 280); if (Math.hypot(here[0], here[2]) > 220) { this.up = false; this.state = 'gone'; return; } }
    else if (now > this.goalAt) { // go for whoever's near, or stroll through some houses
      this.goalAt = now + 1.2; const ring = m.safe, open = m.fighters.filter(f => f.alive && f.landed && f.how !== 6 && Math.hypot((f.root || f.pos)[0] - ring.c[0], (f.root || f.pos)[2] - ring.c[2]) < ring.r + 4), rate = f => len(flat(sub(f.root || f.pos, here))) * (f === this.prey ? .7 : 1) + (f.isPlayer ? 12 : 0);
      const f = open.length ? open.reduce((a, b) => rate(a) < rate(b) ? a : b) : null; this.prey = f && rate(f) < 85 ? f : null;
      if (this.prey) this.goal = [...(this.prey.root || this.prey.pos)]; else if (!this.stroll || now > this.strollEnd || len(flat(sub(this.stroll, here))) < 9) { const list = SPOTS.filter(p => Math.hypot(p.x - ring.c[0], p.z - ring.c[2]) < ring.r * .8), p = list.length ? pick(list) : { x: ring.c[0], z: ring.c[2] }; this.stroll = [p.x, 0, p.z]; this.strollEnd = now + 22; this.goal = this.stroll; } else this.goal = this.stroll;
      if (this.prey && now > this.diveAt) { const d = flat(sub(this.prey.root || this.prey.pos, here)), l = len(d), ahead = dot(norm(d), [Math.sin(this.yaw), 0, Math.cos(this.yaw)]); if (l > BIG.dive.from && l < BIG.dive.to && ahead > .75 && height(here[0], here[2]) > -.5) { this.state = 'windup'; this.since = 0; this.act = 'cheer'; this.aims = norm(d); this.far = l; sound('giant', this.head(), 1.15, 3.4); m.say('Belly flop!', 1.8); return; } }
    }
    let d = flat(sub(this.goal, here)); const l = len(d); d = l > 2 ? norm(d) : [0, 0, 0]; for (const b of this.walls) { const o = [here[0] - b.x, 0, here[2] - b.z], q = len(o), near = b.r + 5; if (q < near && q > .1) d = add(d, mul(o, (near - q) / near / q * 3)); } this.wish = len(d) > .1 ? norm(d) : [0, 0, 0]; this.pace = BIG.walk;
  }
  /* Off it goes, face first. */
  leap() {
    const d = this.aims || [Math.sin(this.yaw), 0, Math.cos(this.yaw)], quick = clamp((this.far || 15) / this.S / .72, 1.6, 4.6); this.act = ''; this.state = 'dive'; this.since = 0; this.dives++; this.diveAt = this.match.now + BIG.dive.every; this.stagger = 2.15; this.hitFloor = false; sound('whoosh', this.where, .45, 2.4);
    this.v.forEach((v, k) => { const high = k === CROWN || k === NECK || k === CHEST || k === FACE ? 1.25 : k >= LEG_L ? .8 : 1; for (let a = 0; a < 3; a++) v[a] = d[a] * quick * high; v[1] = 3.1; }); this.vel = mul(d, quick);
  }
  /* Feet and belly hitting the ground */
  feel() {
    if (this.state === 'dive' && this.since > .4 && !this.hitFloor && this.p[CHEST][1] - this.under(this.p[CHEST][0], this.p[CHEST][2]) < .3) { this.hitFloor = true; this.belly(); }
    if (this.state !== 'walk' || this.stagger > .7) return; const n = Math.floor((this.stepPhase - 2.3) / Math.PI), speed = Math.hypot(this.vel[0], this.vel[2]); if (n === this.foot) return; this.foot = n; if (speed > .5) this.tread(n & 1 ? FOOT_R : FOOT_L);
  }
  tread(k) {
    const m = this.match, q = this.at(k), h = height(q[0], q[2]), p = [q[0], Math.max(h, SEA), q[2]], wet = h < SEA - .4, you = m.player, far = you ? len(sub(p, you.pos)) : 99; this.steps++;
    sound('slam', p, .5 + Math.random() * .1, 2.6); if (wet) sound('splash', p, .6, 2); m.shake(p, 1.35); if (this.steps % 3 === 0) m.show.word(wet ? 'splash' : 'stomp', add(p, [0, 1, 0]), 2);
    if (far < 120) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; m.dots.push({ p: add(p, [Math.cos(a) * 1.6, .3, Math.sin(a) * 1.6]), v: [Math.cos(a) * (5 + Math.random() * 3), wet ? 6 + Math.random() * 4 : 1 + Math.random() * 2, Math.sin(a) * (5 + Math.random() * 3)], life: .7 + Math.random() * .5, age: 0, size: .7 + Math.random() * .8, c: wet ? [.8, .93, 1] : [.8, .74, .64], g: wet ? 12 : 2 }); }
    m.toys.blast(add(p, [0, 1.2, 0]), 4.4, 10); this.around(p, BIG.crush, BIG.near, BIG.stomp, 7);
  }
  belly() {
    const m = this.match, q = this.at(CHEST), p = [q[0], Math.max(height(q[0], q[2]), SEA), q[2]]; sound('slam', p, .36, 3.4); sound('crash', p, .6, 2.4); m.shake(p, 2.4); m.show.word('boom', add(p, [0, 3, 0]), 3); m.blasts.push({ p: add(p, [0, .4, 0]), age: 0, r: 17, dust: true }); this.state = 'down';
    for (let i = 0; i < 70; i++) { const a = Math.random() * TAU, k = 6 + Math.random() * 9; m.dots.push({ p: add(p, [Math.cos(a) * 3, .4, Math.sin(a) * 3]), v: [Math.cos(a) * k, 1 + Math.random() * 5, Math.sin(a) * k], life: .8 + Math.random() * .9, age: 0, size: .9 + Math.random() * 1.4, c: [.82, .76, .66], g: 2 }); }
    for (const k of [CHEST, HIP, CROWN, KNEE_L, KNEE_R]) m.toys.blast(add(this.at(k), [0, 1, 0]), k === CHEST ? 8.5 : 5, 14); this.around(p, 4.5, BIG.dive.hits, BIG.dive.damage, 11);
  }
  /* Everybody near the thump: squashed, thrown or knocked over. */
  around(p, crush, near, damage, throws) {
    const m = this.match; for (const f of m.fighters) {
      if (!f.alive || !f.landed || f.ride) continue; const q = f.root ? [f.root[0], f.root[1] - .99, f.root[2]] : f.pos, d = flat(sub(q, p)), l = len(d); if (l > near || Math.abs(q[1] - p[1]) > 5) continue; const k = 1 - Math.max(0, l - crush) / Math.max(.1, near - crush), out = l > .2 ? norm(d) : [1, 0, 0];
      if (l < crush) { if (m.hosting) m.hurt(f, damage, f.aimPoint(), mul(out, 20), 1, null, .5, 'giant'); hurl(f, add(mul(out, throws), [0, throws * .95, 0])); } else if (k > .45) { if (m.hosting && damage > 42) m.hurt(f, damage * k * .5, f.aimPoint(), mul(out, 10), 1, null, .5, 'giant'); if (damage > 42) hurl(f, add(mul(out, throws * k), [0, throws * k * .8, 0])); else if (f.flop) f.flop(.5, add(mul(out, 45), [0, 45, 0])); } else if (f.isPlayer) { if (f.double) f.double.stumble(.7); } else f.stumble(.8);
    }
  }

  /* ---------------- hurting it ---------------- */
  take(amount, push, part, along, from) {
    if (!this.up || amount <= 0) return; const m = this.match, real = amount * (this.stagger >= 1 ? 1.35 : 1) * (from && !from.human ? .5 : 1); this.health -= real; this.sore += real; this.flash = Math.min(.8, this.flash + .22 + real * .004); this.shove(clamp(part | 0, 0, PARTS.length - 1), along, mul(push, .3)); if (from) { from.onBig = (from.onBig || 0) + real; from.kick = m.now; }
    if (this.health <= 0) return this.fall(); if (this.sore > this.most * .26 && this.state === 'walk') this.topple(from);
  }
  /* A lot at once knocks it over. */
  topple(from) { const m = this.match, d = from ? norm(flat(sub(this.where, from.root || from.pos))) : [Math.sin(this.yaw), 0, Math.cos(this.yaw)]; this.sore = 0; this.falls++; this.state = 'dive'; this.since = 0; this.hitFloor = false; this.act = ''; this.stagger = 2; this.diveAt = m.now + BIG.dive.every; this.v.forEach((v, k) => { const high = k === CROWN || k === NECK || k === CHEST || k === FACE ? 1.6 : k >= LEG_L ? -.2 : .8; for (let a = 0; a < 3; a += 2) v[a] += d[a] * 2 * high; v[1] += .8; }); sound('giant', this.head(), .8, 3.4); }
  blast(p, r, damage, from) { if (!this.up || !this.match.hosting) return; const q = this.nearest(p), l = len(sub(q, p)); if (l < r) { const k = Math.min(1, 1.25 * (1 - l / r)); this.take(damage * k, mul(norm(sub(q, p)), 60 * k), 1, .5, from); } }
  fall(told) { // told: who did it, if we only heard about it from the browser that keeps the score
    if (!this.up) return; const m = this.match; this.up = false; this.alive = false; this.health = 0; this.state = 'dead'; this.since = 0; this.act = ''; this.stagger = 1; this.hitFloor = false; sound('giant', this.head(), .62, 3.6); m.show.word('pow', this.head(), 3); m.show.slowly(1.1, .2); m.shake(this.where, 1); for (const v of this.v) v[1] += .7;
    let best = told || null; if (told === undefined) for (const f of m.fighters) if (f.onBig && (!best || f.onBig > best.onBig)) best = f; this.hero = best; const mine = best && best.squad === 0; if (best) for (const f of m.fighters) if (f.squad === best.squad && f.alive && (f.isPlayer || (m.hosting && !f.human))) { f.health = 100; bless(f, 'mighty', { say() {}, tip() {} }); } if (mine) { sound('bless', null, .8, 1.2); store.coins += BIG.coins; store.save(); m.prize = BIG.coins; }
  }
  /* All that air has to go somewhere. */
  fly(dt) {
    const m = this.match, t = this.since, whole = 2.5, u = t / whole; if (u < 1) { const p = this.spotAt(t), was = this.spotAt(t - .02); if (!calm || Math.random() < .3) m.dots.push({ p, v: mul(sub(was, p), 6), life: .8, age: 0, size: 1.6 * (1 - u) + .3, c: [.93, .9, .97] }); return; }
    const p = this.spotAt(whole); this.state = 'gone'; sound('pop', p, .5, 3); sound('bless', this.home, .8, 1.6); m.show.word('pow', p, 3); m.show.lamps.flash(p, [6, 3, 8], 60, 1); for (let k = 0; k < 260; k++) { const v = norm([Math.random() - .5, Math.random() - .4, Math.random() - .5]); m.dots.push({ p: [...p], v: mul(v, 6 + Math.random() * 20), life: 2.5 + Math.random() * 3, age: 0, size: .25 + Math.random() * .25, c: pick([...CONFETTI, PLUM, [1, .4, .7]]), g: 5 }); }
    const at = this.home, spill = k => { const a = k * 1.7, q = [at[0] + Math.cos(a) * 2.6, 0, at[2] + Math.sin(a) * 2.6]; q[1] = floorAt(q[0], q[2], height(q[0], q[2]) + 3); return q; }; ['Rocket', 'Disco', 'Hammer'].forEach((type, k) => { const g = new Gun(type, add(spill(k), [0, 6, 0])); g.lit = true; m.guns.push(g); }); ['vampire', 'airstrike', 'shield'].forEach((id, k) => m.loot.push(new Loot('blessing', id, spill(k + 3)))); m.loot.push(new Loot('ammo', 'ammo', spill(6)), new Loot('nade', 'boom', spill(7)));
  }
  spotAt(t) { const u = Math.max(0, t), w = Math.min(1, u * 1.4); return add(this.home, [Math.sin(u * 7.3) * 9 * w, 1.5 + u * u * 5.6 + Math.abs(Math.sin(u * 5)) * 5 * w, Math.cos(u * 6.1) * 9 * w - 9 * w]); }

  /* ---------------- for friends ---------------- */
  get news() { const r = v => Math.round(v), w = this.where; return [this.up ? 1 : 0, r(w[0] * 10), r(w[2] * 10), r(this.yaw * 100) % 6283, Math.ceil(this.health), this.dives, this.falls, this.state === 'windup' ? 1 : 0, r((this.aims || [0, 0, 0])[0] * 100), r((this.aims || [0, 0, 1])[2] * 100), r((this.far || 12) * 10), this.hero ? this.hero.idx : -1]; }
  hear(n) {
    if (!Array.isArray(n)) return; const v = k => Number(n[k]) || 0, S = this.S, x = v(1) / 10 / S, z = v(2) / 10 / S, was = this.live; if (!v(0)) { if (this.up) { if (v(4) <= 0) this.fall(this.match.fighters[v(11)] || null); else { this.up = false; this.state = 'gone'; } } return; }
    this.health = v(4); const y = this.under(x, z) + .99, age = was ? Math.max(.05, was.age) : 1; this.live = { p: [x, y, z], yaw: v(3) / 100, pitch: 0, target: -1, v: was ? [clamp((x - was.p[0]) / age, -2.5, 2.5) * .6 + was.v[0] * .4, 0, clamp((z - was.p[2]) / age, -2.5, 2.5) * .6 + was.v[2] * .4] : [0, 0, 0], age: 0 };
    this.aims = [v(8) / 100, 0, v(9) / 100]; this.far = v(10) / 10; if (v(7) && this.state === 'walk') { this.state = 'windup'; this.since = 0; this.act = 'cheer'; sound('giant', this.head(), 1.15, 3.4); this.match.say('Belly flop!', 1.8); } if (v(5) > this.dives) { this.dives = v(5) - 1; this.leap(); } if (v(6) > this.falls) { this.falls = v(6) - 1; this.topple(null); } if (this.state === 'down' && this.stagger < .3) this.state = 'walk'; if (this.state === 'dive' && this.since > 3) this.state = 'down';
  }

  scene(out) {
    if (this.state === 'gone') return; let A; if (this.state === 'balloon') { const t = this.since, u = sat(t / 2.5), s = this.S * (1 - u) ** .6 * (1 + Math.sin(t * 40) * .05), q = qeuler(calm ? 0 : t * 760, calm ? 0 : t * 530, 0); A = m4(sub(this.spotAt(t), qrot(q, mul(this.mid, s))), q, s); } else A = m4([0, 0, 0], [0, 0, 0, 1], this.S);
    for (let k = 0; k < BONES; k++) this.drawn.set(m4mul(A, this.bones.subarray(k * 16, k * 16 + 16)), k * 16); out.skins.push({ mesh: meshes.wobbler, bones: this.drawn, team: PLUM, flash: this.flash * .5 }); out.solids.push({ mesh: meshes.items.crown, m: m4mul(A, this.hat) });
  }
}
