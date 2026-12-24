'use strict';
/* One round: who's in it, the pillar ring, what bullets hit, who's out, second chances, and keeping friends in step. */
const NAMES = ['Sprout', 'Mochi', 'Pogo', 'Nugget', 'Bubbles', 'Noodle', 'Biscuit', 'Wiggles', 'Pudding', 'Sir Flops', 'Jelly', 'Dumpling', 'Waffles', 'Tumble', 'Bonk', 'Custard', 'Pickle', 'Muffin', 'Gravy', 'Turnip',
  'Pancake', 'Squish', 'Bongo', 'Crumpet', 'Fidget', 'Giblet', 'Hiccup', 'Jiggles', 'Kipper', 'Lumpy', 'Meatball', 'Nacho', 'Oodles', 'Parsnip', 'Quackers', 'Radish', 'Scooter', 'Toffee', 'Udon', 'Vroom', 'Wobbles', 'Yoyo', 'Zigzag', 'Blobby', 'Cobbler', 'Doodle', 'Egghead', 'Flapjack', 'Goofball', 'Haggis', 'Inky', 'Jumbo', 'Klutz', 'Lollipop', 'Marmite', 'Nibbles', 'Onion', 'Popcorn', 'Ravioli', 'Spud', 'Tater', 'Umbrella', 'Wonky', 'Yam'];
const CONFETTI = [[.13, .38, .95], [.45, .68, 1], [1, .84, .2], [1, 1, 1]];
const BOTS = { sight: 34, aimError: 5.2, react: [.5, 1.2], damageToYou: 1, damageToFriends: 1.1, among: .5, nosy: .3, grenades: .35, twoGuns: .35, comeBack: .3, jumpy: .45, drives: .3 }; // the difficulty settings. among: how hard bots hit each other, nosy: how often they go and look when they hear shots (lower: a round lasts longer). jumpy and drives: how often they take a launch pad, a cannon or a car when they've far to go
/* A new ring of pillars lands every two minutes. Sizes are how far each one reaches. */
const ZONE = { every: 120, sizes: [260, 134, 80, 44, 22, 9], damage: 4 };
const AGAIN = { times: 2, rings: 3, wait: 1.5 }; // second chances: how many you get, and only until this many rings have landed
/* size = people in a squad. A round has as many enemy squads as it takes to fill it up. */
const MODES = { solo: { name: 'Solo', size: 1 }, duo: { name: 'Duo', size: 2 }, squad: { name: 'Squad', size: 4 }, sandbox: { name: 'Sandbox', size: 4, box: true } }; // box: no enemies, no ring, no end (sandbox.js)
const CROWD = 30;
/* What somebody is holding, squeezed into nine letters: both guns, and everything clipped onto them. */
function gunCode(f) {
  const p = new Pack(); for (const g of [f.gun, f.off]) { p.put(g ? GUN_NAMES.indexOf(g.type) + 1 : 0, 5).put(g ? SPOT_PARTS.nose.indexOf(g.nose) + 1 : 0, 4).put(g ? SPOT_PARTS.belly.indexOf(g.belly) + 1 : 0, 4); for (let k = 0; k < STACK; k++) p.put(g && g.tops[k] ? SPOT_PARTS.top.indexOf(g.tops[k]) + 1 : 0, 4); } return p.text;
}
/* And the other way round: put it all in their hands. */
function wearGuns(match, f, code) {
  const u = new Unpack(String(code)), one = () => { const type = GUN_NAMES[u.get(5) - 1], nose = SPOT_PARTS.nose[u.get(4) - 1] || '', belly = SPOT_PARTS.belly[u.get(4) - 1] || '', tops = []; for (let k = 0; k < STACK; k++) { const t = SPOT_PARTS.top[u.get(4) - 1]; if (t) tops.push(t); } return type ? { type, nose, belly, tops } : null; }, a = one(), b = one();
  if ((f.gun ? f.gun.type : '') !== (a ? a.type : '') || (f.off ? f.off.type : '') !== (b ? b.type : '')) { if (a) match.arm(f, a.type, b ? b.type : false); else { for (const g of [f.gun, f.off]) if (g) { const k = match.guns.indexOf(g); if (k >= 0) match.guns.splice(k, 1); } f.gun = f.off = null; } }
  if (f.gun && a) Object.assign(f.gun, { nose: a.nose, belly: a.belly, tops: a.tops }); if (f.off && b) Object.assign(f.off, { nose: b.nose, belly: b.belly, tops: b.tops });
}

/* What you've already been told, remembered in this browser */
const tips = {
  seen: null,
  known(key) { if (!this.seen) { try { this.seen = new Set(JSON.parse(localStorage.getItem('wobbly-tips') || '[]')); } catch { this.seen = new Set(); } } return this.seen.has(key); },
  spent: {}, // a hint that stays up while it's useful, six seconds in all
  hint(key, text, dt) { if (this.known(key)) return ''; if ((this.spent[key] = (this.spent[key] || 0) + (dt || 0)) > 6) this.learn(key); return text; },
  learn(key) { if (this.known(key)) return; this.seen.add(key); try { localStorage.setItem('wobbly-tips', JSON.stringify([...this.seen])); } catch { /* private window */ } }
};
class Match {
  /* { demo: true } for the title screen, or { id, seed, mode, crowd, fill, teams: [how many each squad has, bots included], roster: [[peer, name, which squad], ...], me } from the lobby.
     Real people can be in any squad. Everybody's own squad is number 0 to them, so it's always blue: squad 0 and yours change places. */
  constructor(o) {
    Object.assign(this, { demo: !!o.demo, id: o.id, learn: !!o.learn, lesson: null, now: 0, playing: true, peace: o.demo ? .4 : 56, mode: o.mode, hour: 0, party: null, giant: null, blasts: [], prize: 0, noise: null, place: null, placeEnd: 0, lines: [], slugs: [], dots: [], fighters: [], guns: [], loot: [], left: 0, over: null, slack: 0, message: '', messageEnd: 0, warned: false, squads: 0, ring: null, rising: null, oldRings: [], since: -1, routes: 1 });
    this.tricks = new Tricks(this); this.toys = new Toys(this); this.show = new Show(this); this.legends = new Legends(this); this.cars = new Cars(this); this.souls = new Souls(this);
    const random = o.demo ? Math.random : seeded(o.seed), names = [...NAMES];
    for (let k = names.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [names[k], names[j]] = [names[j], names[k]]; }
    // Where every ring will land is decided at the start, so everyone sees the same one.
    this.path = [{ c: [0, 0, 0], r: ZONE.sizes[0] }];
    for (let k = 1; k < ZONE.sizes.length; k++) {
      const was = this.path[k - 1], r = ZONE.sizes[k]; let c; for (let go = 0; go < 40; go++) { // somewhere with solid ground in the middle
        const a = random() * TAU, d = Math.sqrt(random()) * (k === 1 ? 54 : (was.r - r) * .8); c = add(was.c, [Math.cos(a) * d, 0, Math.sin(a) * d]); if (k < 2 || go > 30) break; const h = height(c[0], c[2]), flat_ = [0, 1, 2, 3, 4, 5].every(j => { const x = c[0] + Math.cos(j) * r * .6, z = c[2] + Math.sin(j) * r * .6; return height(x, z) > .6 && Math.abs(height(x, z) - h) < (k > 3 ? 5 : 12); }); if (h > .8 && h < 24 && flat_) break;
      }
      c[1] = 0; this.path.push({ c, r });
    }
    this.zone = this.safe = this.path[0]; this.step = 0; this.zoneText = '';
    if (!o.demo) { this.whale = new Whale(o.seed); this.drops = new Drops(this, o.seed); this.chests = new Chests(this); const boxed = Chests.choose(loots, random); for (const l of loots) if (boxed.has(l)) this.chests.place(l, random); else this.fill(l, random); signTo('ring', this.path[1].c); for (const p of SPOTS) signTo(p.name, [p.x, height(p.x, p.z), p.z]); } // the way to the ring first: that one matters most

    const join = f => { f.idx = this.fighters.length; f.match = this; f.slot = this.fighters.filter(g => g.squad === f.squad).length; this.fighters.push(f); return f; };
    if (o.demo) {
      ['Rifle', 'Revolver', 'SMG', 'Fingers', 'Water', 'Shotgun', 'SMG'].forEach((type, k) => {
        const a = k / 7 * TAU + .3, x = RING[0] + Math.cos(a) * 3, z = RING[2] + Math.sin(a) * 3;
        const f = this.arm(join(new Wobbler([x, floorAt(x, z, 2) + .1, z], Math.random() * TAU, names[k], k % 2)), type, k === 6); f.look = store.random(.5);
      });
    } else {
      this.ff = o.ff !== 0; const { size } = MODES[o.mode], beside = [[0, 0], [-3.4, 3.6], [3.4, 3.2], [0, 7]].map(([x, z]) => [x + GLIDE.from[0], z + GLIDE.from[1] + 4]), top = GLIDE.height;
      const drop = (x, y, z, yaw, name, squad) => { const f = new Wobbler([x, y - .99, z], yaw, name, squad); f.air = true; f.landed = false; f.vel = [0, -6, 0]; f.look = store.random(.35, random); return join(f); };
      const kit = f => { const type = pick(LOTTERY, random), g = GUNS[type], a = random(), b = random(), c = random(), d = random(), e = random(); this.arm(f, type, !g.pair && a < BOTS.twoGuns ? (g.small && d < .5 ? type : pick(LOTTERY.filter(n => GUNS[n].small && !GUNS[n].pair), () => d)) : false); if (b < BOTS.grenades) f.nades.push(NADE_LOTTERY[Math.floor(c * NADE_LOTTERY.length)]); if (e < .6) { const id = PART_LOTTERY[Math.floor(e / .6 * PART_LOTTERY.length)]; if (f.gun.can(id) && !PARTS_LIST[id].heals) f.gun.snap(id); } return f; };
      const roster = MODES[o.mode].box ? [...o.roster, ...Array(4)].slice(0, 4).map(r => r || ['', '', 0]) : o.roster; // the sandbox always has four places, some of them empty
      const mine = Math.max(0, roster.findIndex(r => r[0] === o.me)), side = r => r[2] | 0, home = side(roster[mine]), num = t => t === home ? 0 : t === 0 ? home : t, sides = Math.max(...roster.map(side)) + 1;
      roster.forEach((r, k) => {
        const [peer, name] = r, p = beside[k % 4];
        if (k === mine) { this.player = join(new Player()); this.player.name = name; this.player.pos = [p[0], top, p[1] - 4]; this.player.peer = peer; this.player.ticket = r[3] || 0; }
        else { const f = drop(p[0], top + 1, p[1] - 4, 0, name, num(side(r))); Object.assign(f, { human: !!peer, puppet: true, peer, ticket: r[3] || 0, look: store.read((net.find(peer) || { presence: {} }).presence.k) }); }
      });
      let taken = 0; if (MODES[o.mode].box) this.box = new Sandbox(this, squad => { const f = drop(0, -400, 0, 0, names.pop() || 'Wobbler ' + this.fighters.length, squad); f.air = false; f.landed = true; return f; }); else for (let t = 0; t < sides; t++) { // bots fill up the squads that want them
        const people = o.roster.filter(r => side(r) === t).length, full = Math.max(people, o.teams ? o.teams[t] | 0 : o.fill ? size : 0); taken += full;
        for (let k = people; k < full; k++) kit(drop(beside[k % 4][0], top + 1 - k * .5, beside[k % 4][1] - 4, 0, names.pop() || 'Wobbler ' + this.fighters.length, num(t)));
      }
      // Every squad of bots picks its own place on the map to land.
      const spots = [...SPOTS]; for (let k = spots.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [spots[k], spots[j]] = [spots[j], spots[k]]; }
      for (let left = this.box ? 0 : (o.crowd || CROWD) - taken, s = 0; left > 0; left -= size, s++) { // everyone's on the whale. Each of them jumps when it passes closest to where they're going
        const p = spots[s % spots.length], a = random() * TAU, far = s >= spots.length ? 22 : p.r * .3, spot = [p.x + Math.cos(a) * far, 0, p.z + Math.sin(a) * far], b = random() * TAU, from = [spot[0] + Math.cos(b) * 30, 0, spot[2] + Math.sin(b) * 30];
        for (let k = 0; k < Math.min(size, left); k++) { const f = kit(drop(from[0] + (k % 2 ? 2 : -2) * (k > 1 ? 1.6 : 1), top - 8 + random() * 14, from[2] + (k > 1 ? 2.5 : -1), -b - Math.PI / 2, names.pop() || 'Wobbler ' + this.fighters.length, sides + s)); f.landing = spot; f.leap = k * .35; }
      }
      if (this.box) { this.box.begin(); this.zoneText = this.learn ? 'Tutorial' : 'Sandbox'; if (this.learn) this.lesson = new Lesson(this); } else for (const f of this.fighters) {
        if (f.isPlayer) { f.ride = { whale: true }; f.pos = this.whale.seat(f.idx, 0).p; continue; } let at = 1e9; if (f.landing) { let near = 1e9; for (let t = 1.4; t < WHALE.ends - .6; t += .25) { const w = this.whale.at(t).p, d = hyp(w[0] - f.landing[0], w[2] - f.landing[2]); if (d < near) { near = d; at = t; } } at = Math.max(1.2, at - 1.2) + f.leap; }
        const s = this.whale.seat(f.idx, 0); f.place(s.p, s.yaw); f.air = false; f.landed = false; f.vel = [0, 0, 0]; f.ride = f.human ? null : { whale: true, at }; f.deck = { p: s.p }; f.how = 6; f.dance = .3;
      }
      this.mercy = BOTS.damageToYou * ({ solo: .95, duo: 1, squad: 1.05 }[o.mode] || .8) * .92; // more help the fewer friends you have
      this.friends = o.roster.length > 1; this.hosting = mine === 0 && !o.late; this.epoch = 0; this.host = o.roster[0][0]; this.heard = performance.now(); this.hits = []; this.hitCount = 0; this.sent = 0; this.byes = 0;
      if (this.lesson) this.say('', 0); else if (this.box) this.say(vr.on ? 'Press X for the toy box' : input.touch ? 'Tap the toy box' : 'Press Z for the toy box', 6); else this.say(vr.on ? 'Press A to jump' : input.touch ? 'Tap the arrow to jump' : 'Press Space to jump', 5);
    }
    if (!this.online) this.hosting = true;
  }
  /* What's waiting at one loot spot. The good spots have better guns, and one in four has a blessing. Anywhere else they're a real find. */
  fill(l, random) {
    for (let k = 0; k < l.n; k++) {
      const a = (k + random() * .5) / l.n * TAU, d = l.n > 1 ? .7 : 0, r = random(), which = random(), q = [l.p[0] + Math.cos(a) * d, l.p[1], l.p[2] + Math.sin(a) * d]; pushOut(q, .3, q[1] + .2, q[1] + 1); q[1] = floorAt(q[0], q[2], l.p[1] + .5); if (q[1] < l.p[1] - .6) { q[0] = l.p[0]; q[1] = l.p[1]; q[2] = l.p[2]; }
      const kind = k === 0 ? (l.best || r < .57 ? 'gun' : r < .67 ? 'ammo' : r < .75 ? 'nade' : r < .85 ? 'part' : r < .985 ? 'heal' : 'blessing') : k === 1 ? (l.best && r < .25 ? 'blessing' : r < .32 ? 'ammo' : r < .5 ? 'nade' : r < .69 ? 'part' : r < .82 ? 'heal' : r < .98 ? 'gun' : 'blessing') : r < .28 ? 'ammo' : r < .5 ? 'nade' : r < .76 ? 'part' : r < .92 ? 'heal' : 'gun';
      if (kind === 'gun') { const g = new Gun(l.best ? FINE_GUNS[Math.floor(which * FINE_GUNS.length)] : pick(LOTTERY, () => which), add(q, [0, .1, 0])); g.lit = true; this.guns.push(g); continue; }
      const list = { nade: NADE_LOTTERY, part: PART_LOTTERY, blessing: LOOSE_GIFTS, ammo: ['ammo'], heal: ['heal'] }[kind]; this.loot.push(new Loot(kind, list[Math.floor(which * list.length)], q));
    }
  }
  /* Is anybody playing with you? In the sandbox they come and go. */
  get online() { return this.box ? net.online && (!this.hosting || net.peers.some(p => !p.far)) : !!this.friends; }
  get fighting() { return this.playing && this.now > this.peace && !(this.box && this.box.world.truce); }
  say(text, seconds) { this.message = text; this.messageEnd = this.now + seconds; }
  /* Something worth explaining once. After that you know it, so it never comes up again. */
  tip(key, text, seconds) { if (this.lesson || tips.known(key)) return false; tips.learn(key); this.say(text, seconds); return true; }
  /* Puts a gun in a wobbler's hand, or one in each. second: the same again, or the name of another one */
  arm(f, type, second) {
    for (const g of [f.gun, f.off]) if (g) { const k = this.guns.indexOf(g); if (k >= 0) this.guns.splice(k, 1); } f.gun = f.off = null;
    const at = f.root || f.pos, g = new Gun(type, at); g.take(f); this.guns.push(g); if (second) { const o = new Gun(second === true ? type : second, at); o.holder = f; f.off = o; this.guns.push(o); } return f;
  }
  shake(pos, k) { const you = this.player; if (!you || calm) return; const d = len(sub(pos, you.pos)); if (d > 60) return; const e = k / (1 + d / 12); if (vr.on) { if (e > .15) vr.buzz(90, e); } else app.quake = Math.min(1, (app.quake || 0) + e); }
  /* Is there a real person in their squad? */
  crewed(f) { return this.fighters.some(g => g.human && g.squad === f.squad); }
  /* Who a bot should stay near: the closest real person in its squad, or else the first of the squad. */
  bossOf(f) {
    if (this.demo || this.box && f.squad) return null;
    let best = null, near = 1e9; for (const g of this.fighters) if (g.human && g.squad === f.squad && g.alive && g !== f) { const d = len(sub(g.root || g.pos, f.root)); if (d < near) { near = d; best = g; } }
    if (best) return best;
    const first = this.fighters.find(g => g.squad === f.squad && g.alive && !g.human); return first === f ? null : first || null;
  }

  /* The day goes faster when people drop out, so the last fight is always under the stars. */
  passTime(dt) { if (this.box) { this.hour = this.box.hour; return; } const all = this.squads || (this.squads = new Set(this.fighters.map(f => f.squad)).size), up = new Set(this.fighters.filter(f => f.alive || f.trying).map(f => f.squad)).size, out = sat((all - up) / Math.max(1, all - 1)), goal = Math.max(this.now * 90 / ZONE.every, out ** 1.35 * 290); this.hour += clamp(goal - this.hour, dt * .5, dt * 3.2); }
  update(dt) {
    this.now += dt; this.step_ = dt; this.fly(dt); if (this.playing && !this.demo) this.passTime(dt); const you = this.player; guide.tend(vr.on ? 3 : slowPhone ? 5 : 12); if (!this.demo) tendSigns(vr.on ? 350 : slowPhone ? 400 : 900);
    if (this.playing) {
      if (!this.demo && !this.box) this.moveRing(dt); if (this.box) this.box.tend(dt); if (this.lesson) this.lesson.tend(dt);
      if (!this.demo && !this.warned && this.fighting) { this.warned = true; }
      if (this.hosting) for (const f of this.fighters) {
        if (f.trying && f.trying !== 'soon' && this.now > f.backAt) { if (f.human) { f.trying = null; this.count(); } else { const r = Math.random(); this.wake(f, r < .45 ? 'cursed' : r < .7 ? 'back' : 'win'); } }
        if (!f.alive) continue;
        const p = f.aimPoint();
        if (f.how !== 6 && !this.box && hyp(p[0] - this.zone.c[0], p[2] - this.zone.c[2]) > this.zone.r + .6) this.hurt(f, ZONE.damage * (1 + this.step * .5) * dt, p, [0, 0, 0], 1, null);
        if (f.health > maxHealth(f)) f.health = maxHealth(f);
        if (!has(f, 'shield')) f.over = 0; // nothing heals by itself: not your health, and not the shield
      }
      if (this.now > this.messageEnd) this.message = '';
    } else if (you && you.trying) you.trying = null;
    if (you && you.trying) this.course(dt);
    if (!this.demo) { if (this.playing && !this.box && !this.giant && this.now > BIG.arrives && this.now < BIG.bored - 30) { this.giant = new Giant(this); this.say('Big Wobble is coming!', 3); sound('giant', this.giant.head(), .85, 4); } if (this.giant) this.giant.tend(dt); this.whale.update(this, dt); this.drops.update(dt); }
    this.legends.update(dt); for (const b of this.blasts) b.age += dt; this.blasts = this.blasts.filter(b => b.age < .55);
    this.left = this.fighters.filter(f => (f.alive || f.trying) && f.squad !== 0 && !f.dummy).length;
    for (const f of this.fighters) f.update(this, this.now, dt);
    // Bodies run at a steady 120 steps a second whatever the screen does.
    this.slack = Math.min(this.slack + dt, .06);
    const bodies = this.fighters.filter(f => !f.isPlayer && f.deadFor < 12), eye = you && (you.alive || !app.watch ? you.pos : app.watch.root), full = vr.on ? 18 - vr.thrift * 5 : bodies.length > 20 ? 34 : 60, none = vr.on ? 72 : bodies.length > 20 ? 78 : 130; this.beat = (this.beat || 0) + 1;
    for (const f of bodies) { const d = eye ? hyp(f.root[0] - eye[0], f.root[2] - eye[2]) : 0; f.far = f.alive && d > full; const was = f.cheap; f.cheap = f.alive && d > none + (was ? -6 : 0) && f.stagger < .9 && !f.deck && !f.ride && !f.twin; if (was && !f.cheap) f.wake_(); } // far away: half the steps is plenty. Very far: hardly any
    if (you && !vr.on && (you.third || you.trying) && you.double) bodies.push(you.double);
    const near = bodies.filter(f => !f.cheap), hazy = bodies.filter(f => f.cheap); if (vr.on) { // a headset has no time to spare: one step a frame close by, and every other frame further off
      this.slack = 0; const n = clamp(Math.round(dt * 72), 1, 4); for (const f of near) if (!f.far) { for (let k = 0; k < n; k++) f.step(dt / n); f.late = 0; } else { f.late = Math.min(.1, (f.late || 0) + dt); f.rests = vr.thrift > 1 ? (this.beat + f.idx) % 3 > 0 : (this.beat + f.idx) % 2 === 0; if (f.rests) continue; f.gap = f.late; const k = Math.ceil(f.late * 34), h = f.late / k; f.late = 0; for (let i = 0; i < k; i++) f.step(h); }
    } while (this.slack >= 1 / 120) { this.slack -= 1 / 120; this.odd = !this.odd; for (const f of near) if (!f.far) f.step(1 / 120); else if (this.odd) f.step(1 / 60); }
    for (const f of hazy) f.drift(dt); for (const f of near) if (!vr.on || !f.far || !f.rests) f.frames(f.far && vr.on ? f.gap : dt); boxing(this, dt); ANTICS.gloves(this, dt); for (const f of hazy) if ((this.beat + f.idx) % 5 === 0) f.frames(dt * 5);
    this.cars.update(dt); this.souls.update(dt); for (const g of this.guns) g.fall(dt); WORK.tidy(dt); for (const l of this.loot) if (l.kind === 'soul' || l.free > 0) l.update(dt, this); if (this.chests) this.chests.update();
    this.toys.update(dt); this.tricks.update(dt); this.show.update(dt); if (this.loot.some(l => l.gone)) this.loot = this.loot.filter(l => !l.gone);
    for (const l of this.lines) l.age += dt;
    this.lines = this.lines.filter(l => l.age < .07);
    for (const s of this.dots) { s.age += dt; s.v = [s.v[0] * .985, s.v[1] - (s.g || 0) * dt, s.v[2] * .985]; s.p = mad(s.p, s.v, dt); }
    this.dots = this.dots.filter(s => s.age < s.life);
    if (this.online) this.talk();
  }

  /* ---------------- the ring of pillars ---------------- */
  moveRing(dt) {
    const last = ZONE.sizes.length - 1, lap = Math.min(last, Math.floor(this.now / ZONE.every)), t = this.now - lap * ZONE.every, to = ZONE.every - t;
    if (lap > this.step) { // let go of them
      if (this.ring) this.oldRings.push(this.ring); this.step = lap; this.ring = this.rising || new PillarRing(this.path[lap].c, this.path[lap].r); this.rising = null; if (lap < last) signTo('ring', this.path[lap + 1].c); sound('whoosh', null, .5, .9); 
    }
    this.since = lap ? t : -1; if (this.ring) this.ring.update(t, this, dt); if (lap < last && to < PILLAR.warn) { if (!this.rising) this.rising = new PillarRing(this.path[lap + 1].c, this.path[lap + 1].r); this.rising.update(-to, this, dt); }
    const shut = !lap || t > PILLAR.close, burning = shut && !this.shut; this.shut = shut; if (lap && burning && t < PILLAR.close + 1) sound('beep', null, .6, .8);
    this.zone = this.path[shut ? lap : lap - 1]; this.next = !shut ? this.path[lap] : lap < last ? this.path[lap + 1] : null; this.safe = lap < last && to < 66 ? this.path[lap + 1] : this.path[lap]; // when bots set off for the next ring: it can be a long walk
    this.coming = lap < last && to < PILLAR.warn ? to : 0; if (this.coming && this.marked !== lap) { this.marked = lap; this.say('Get in the gold ring!', 2.6); sound('beep', null, .8, .8); }
    if (shut) for (const r of this.oldRings) r.sink = (r.sink || 0) + dt * 6;
    this.oldRings = this.oldRings.filter(r => { if ((r.sink || 0) < PILLAR.h + 3) return true; r.remove(); return false; });
    const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    this.warn = !shut || !!this.coming; this.zoneText = !shut ? `Gaps shut in ${Math.ceil(PILLAR.close - t)}` : lap >= last ? 'Last ring' : `Pillars ${clock(Math.ceil(to))}`;
  }

  /* One bullet. "show" only draws it, because whoever fired it decides what it hit. */
  /* One bullet leaves a gun. It really flies: it takes a moment to get there, and drops a little on the way. Water and beams are there at once.
     hits: what it runs into straight away. Anything later is found by fly(), below. show: somebody else's shot, so it only has to look right. */
  bullet(from, dir, spread, gun, shooter, show, hits) {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * spread, d = qrot(qmul(qlook(dir), qeuler(Math.sin(a) * r, Math.cos(a) * r, 0)), [0, 0, 1]), v = gun.wet ? 0 : gun.fast || 0;
    if (shooter.human && !gun.wet && gun.nose !== 'silencer') this.noise = { p: from, at: this.now };
    const b = { p: from, d, v, left: gun.reach || (v ? 260 : RANGE), bounce: gun.nose === 'rubber' ? 2 : 0, back: 0, turned: null, past: [], gun, shooter, show, pull: hits }; if (this.travel(b, v ? v * clamp(this.step_ || 0, .002, .05) : 1e9, hits) && v) { this.slugs.push(b); if (this.slugs.length > 260) this.slugs.shift(); }
  }
  /* Bullets that are still in the air */
  fly(dt) {
    if (!this.slugs.length) return; const landed = new Map(); // bullets from the same pull of the trigger that land together count as one hit
    this.slugs = this.slugs.filter(b => { if (!landed.has(b.pull)) landed.set(b.pull, { hits: new Map(), b }); const on = this.travel(b, b.v * dt, landed.get(b.pull).hits), y = b.d[1] * b.v - 9.81 * dt; b.d = [b.d[0] * b.v, y, b.d[2] * b.v]; b.v = len(b.d); b.d = mul(b.d, 1 / b.v); return on; });
    for (const { hits, b } of landed.values()) if (hits.size && !b.show) this.land(hits, b.gun, b.shooter);
  }
  /* Moves a bullet along. False when it's done. */
  travel(b, far, hits) {
    const { gun, shooter, show } = b, E = gun.end_ || NOTHING_ON, horn = gun.nose === 'horn', rubber = gun.nose === 'rubber', rage = shooter.rage > this.now, quiet = gun.nose === 'silencer' && !gun.perfect && !rage; // some blessings light your bullets up, whatever's on the barrel
    for (let n_ = 0; n_ < 12; n_++) {
      const from = b.p, d = b.d, reach = Math.min(b.left, far), w = castWorld(from, d, reach), n = w && w.n; let best = w ? w.t : reach, who = null, hit = null, plate = null;
      for (const f of this.fighters) { if (b.turned ? f === b.turned : !harms(this, shooter, f) || b.past.includes(f)) continue; { const c = sub(f.root || f.pos, from), t = clamp(dot(c, d), 0, reach); if (dot(c, c) - 2 * t * dot(c, d) + t * t > 14) continue; } if (f.gun && f.gun.guard || f.off && f.off.guard || f.backed > this.now) { const g = f.alive && guardHit(f, from, d, best); if (g) { best = g.t; plate = { ...g, f }; who = hit = null; } } const h = f.cast(from, d, best); if (h) { best = h.t; who = f; hit = h; plate = null; } } // without friendly fire, bullets fly past your own squad
      if (this.giant && this.giant.up) { const h = this.giant.cast(from, d, best); if (h) { best = h.t; who = this.giant; hit = h; plate = null; } }
      const end = mad(from, d, best); if (!gun.wet && !(quiet && b.back < 1)) { this.lines.push({ a: from, b: end, age: 0, c: horn ? hueOf(this.now * 1.7 + b.left * .02) : gun.perfect ? [.5, 1.6, 2.4] : rage ? [1.6, 1.2, .3] : E.heals ? [.4, 1.7, .6] : rubber ? [1, .6, .85] : gun.salty ? [1.3, 1.3, 1.35] : gun.cheesy ? [1.4, .95, .15] : [1, .86, .4], beam: true }); if (this.lines.length > 180) this.lines.shift(); }
      if (plate) { // clang! Straight back where it came from, more or less
        sound('clang', end, 1.1 + Math.random() * .5, .8); for (let k = 0; k < 7; k++) this.dots.push({ p: [...end], v: add(mul(plate.n, 2 + Math.random() * 4), [(Math.random() - .5) * 5, Math.random() * 4, (Math.random() - .5) * 5]), life: .3, age: 0, size: .06, c: [1, .85, .4], glow: 1, g: 9 }); if (plate.f.isPlayer) { buzz(30, .6); if (plate.f.double) plate.f.double.stumble(.25); } else if (!plate.f.puppet) plate.f.stumble(.2); if (gun.wet || ++b.back > 2) return false;
        b.left -= best; far -= best; if (b.left < 1) return false; b.d = norm(add(mad(d, plate.n, -2 * dot(d, plate.n)), [(Math.random() - .5) * .16, (Math.random() - .5) * .16, (Math.random() - .5) * .16])); b.p = mad(end, plate.n, .05); b.turned = plate.f; if (far <= 0) return true; continue;
      }
      if (who) {
        if (E.heals) for (let k = 0; k < 4; k++) this.dots.push({ p: [...end], v: [(Math.random() - .5) * 1.6, 1 + Math.random() * 1.6, (Math.random() - .5) * 1.6], life: .7, age: 0, size: .1, c: [.4, 1, .5], glow: 1, g: -1 }); else if (!who.isPlayer) for (let k = 0; k < (gun.wet ? 2 : 5); k++) this.puff(end, gun.smelly ? [.6, .9, .3] : gun.wet ? [.6, .85, 1] : gun.cheesy ? [1, .76, .16] : gun.salty ? [1, 1, 1] : who.team, .055, 2.6);
        if (!who.alive) who.shove && who.shove(hit.part, hit.along, mul(d, gun.push * 1.6));
        else if (!show) {
          const amount = gun.perfect ? 150 : gun.damage * (gun.might || 1) * (this.demo ? .45 : shooter.human ? 1 : who.human ? this.mercy : this.crewed(who) ? BOTS.damageToFriends : BOTS.among) * (hit.part === 0 && !who.isPlayer ? 2 : 1) * (gun.salty && who.health < 60 ? 2 : 1), h = hits.get(who) || { amount: 0, push: [0, 0, 0] };
          hits.set(who, { amount: h.amount + amount, push: add(h.push, mul(d, gun.push)), part: h.part === 0 ? 0 : hit.part, along: hit.along, at: end, pull: b.pull });
        }
        if (horn && !who.big && b.past.length < 5 && b.left - best > 1) { b.past.push(who); b.left -= best; far -= best; b.p = mad(end, d, .02); if (far <= 0) return true; continue; } return false; // a unicorn doesn't stop for anybody
      }
      if (!w || w.t >= reach) { b.p = end; b.left -= reach; return b.left > .5; } // nothing in the way so far
      if (w.b && w.b.panel && !show && !gun.wet && !E.heals) this.toys.chip(w.b.panel, gun.damage, end, d); if (w.b && w.b.car && !gun.wet && !E.heals && w.b.car.mine) { w.b.car.hurt(gun.damage * (gun.might || 1) * .7, shooter); if (Math.random() < .5) sound('knock', end, 1.6, .5); } for (let k = 0; k < 3; k++) this.puff(mad(end, n, .04), E.heals ? [.4, 1, .5] : gun.smelly ? [.6, .9, .3] : gun.wet ? [.6, .85, 1] : gun.cheesy ? [1, .76, .16] : gun.salty ? [1, 1, 1] : [.8, .74, .62], .06, 1.4, n);
      b.left -= best; far -= best; if (b.bounce-- <= 0 || b.left < 1) return false; b.d = norm(mad(d, n, -2 * dot(d, n))); b.p = mad(end, n, .03); sound('boing', b.p, 1.6 + Math.random() * .5, .4); if (far <= 0) return true;
    }
    return false;
  }
  /* What a hit really takes off somebody, once runes and cars have had their say. The same sums as hurt(). */
  worth(f, n, from) { if (f.big) return n; if (from.squad === f.squad && !this.ff && !this.demo) return 0; return n * (has(f, 'skin') ? .65 : 1) * (f.how === 8 && f.ride && f.ride.car ? .8 : 1) * (has(from, 'mighty') ? 1.5 : 1); }
  /* The little box under your gun: what that hit took off, or what they've got left */
  /* (A practice dummy always shows how hard you hit it.) */
  read(f, h, gun, heals) {
    if (gun.belly !== 'count' && gun.belly !== 'pulse') { if (f.dummy) this.show.tally('hurt', f, this.worth(f, h.amount, this.player), h, heals); return; } const full = f.big ? f.most || f.health : maxHealth(f), knew = f.guess && this.now < f.guess.till ? f.guess.v : f.health, n = heals ? Math.min(full - knew, h.amount) : this.worth(f, h.amount, this.player), left = clamp(knew + (heals ? n : -n), 0, 1e9); if (!this.hosting) f.guess = { v: left, till: this.now + .5 };
    if (gun.belly === 'count') { if (n > .4) this.show.tally('hurt', f, n, h, heals); } else this.show.tally('left', f, left, h, heals, left / full);
  }
  /* A healing barrel fixes whoever you hit, friend or not. If a friend is running the match, tell them. */
  nurse(f, h, gun, shooter) {
    if (shooter.isPlayer) { this.read(f, h, gun, true); sound('zing', h.at, 1.5 + Math.random() * .2, .4); } if (f.big || !f.alive) return;
    if (this.hosting) { heal(f, h.amount); if (f.isPlayer) sound('bless', null, 1.7, .3); } else { this.hits.push([++this.hitCount, f.idx, Math.round(h.amount), 0, 0, 0, 0, 16]); if (this.hits.length > 14) this.hits.shift(); }
  }
  /* Everything one trigger pull hit. If a friend is running the match, tell them; they keep the score. */
  land(hits, gun, shooter) {
    const heals = !!(gun.end_ && gun.end_.heals); for (const [f, h] of hits) {
      if (heals) { this.nurse(f, h, gun, shooter); continue; } if (shooter.isPlayer) this.read(f, h, gun);
      if (f.big) { if (shooter.isPlayer) { screenHit(h.part === 0); if (!gun.wet) sound('pop', h.at, h.part === 0 ? .8 : .6, .7); } if (this.hosting) f.take(h.amount, h.push, h.part, h.along, shooter); else { f.flash = Math.min(.8, f.flash + .25); this.hits.push([++this.hitCount, 99, Math.round(h.amount), h.part, ...h.push.map(v => Math.round(v * 10))]); if (this.hits.length > 14) this.hits.shift(); } continue; }
      if (shooter.isPlayer) { screenHit(h.part === 0 || gun.perfect); if (!gun.wet) sound('pop', h.at, h.part === 0 ? 1.5 : 1.1, .5); if (gun.perfect) sound('bless', null, 1.4, .5); }
      if (gun.smelly && f.alive && !f.isPlayer) { f.stink = this.now + 4; f.stinkAt = shooter.aimPoint(); }
      if (gun.trips && f.alive && Math.random() < gun.trips) f.flop(gun.trips > .9 ? 1 : .6, add(mul(norm(h.push), gun.trips > .9 ? 95 : 55), [0, gun.wet ? 30 : 22, 0]));
      const grab_ = f.alive && !f.big && (gun.takes ? Math.random() < gun.takes : (h.part >= 3 && h.part <= 6 && (h.amount > 16 || Math.random() < .2)) || h.amount > 58 && Math.random() < .5) ? 1 : 0; // hit them hard, or on the arm, and they let go
      if (this.hosting) { this.hurt(f, h.amount, h.at, h.push, h.part, shooter, h.along); if (grab_) disarm(f, this, h.push); if (gun.dances && f.alive) groove(f, this, gun.dances); if (gun.hurls) hurl(f, add(mul(norm(flat(h.push)), gun.hurls), [0, gun.hurls * .8, 0])); continue; }
      f.hit(h.amount * .6, h.part, h.along, h.push);
      this.hits.push([++this.hitCount, f.idx, Math.round(h.amount), h.part, ...h.push.map(v => Math.round(v * 10)), grab_ | (gun.hurls || gun.wheels ? 2 : 0) | (gun.dances ? 4 : 0) | (gun.smelly ? 8 : 0)]); if (this.hits.length > 14) this.hits.shift();
    }
  }
  puff(p, c, size, speed, n = [0, .5, 0]) {
    const v = [0, 1, 2].map(k => (Math.random() - .5) * speed + n[k] * speed * .7);
    this.dots.push({ p: [...p], v, life: .35 + Math.random() * .3, age: 0, size: size * (.7 + Math.random() * .8), c, g: 7 });
  }

  /* Only the browser running the match calls this. */
  hurt(f, amount, point, push, part, from, along = .5, how = '') {
    if (!f.alive || amount <= 0 || !this.playing || f.safe) return; f.last = how; const mate = !!from && from !== f && from.squad !== undefined && from.squad === f.squad; if (mate) { if (!this.ff && !this.demo) return; if (!from.human) amount *= .35; if (from.isPlayer && !f.human && amount > 3 && this.now > (f.moan || 0)) { f.moan = this.now + 3; } }
    if (from && has(f, 'skin')) amount *= .65; if (f.how === 8 && f.ride && f.ride.car && from) amount *= .8; if (from && from !== f && has(from, 'mighty')) amount *= 1.5; if (from && from !== f && from.alive && !mate && has(from, 'vampire')) heal(from, Math.min(amount, f.health) * .35);
    if (amount > .5 && f.over > 0 && from) { const k = Math.min(f.over, amount); f.over -= k; amount -= k; if (k > 2) sound('zing', f.isPlayer ? null : point, 1.7, .3); if (amount <= 0) { f.quiet = 0; f.by = from.idx; if (f.isPlayer) screenHurt(.6, from); return; } }
    f.health = Math.max(0, f.health - amount); if (from && amount > 4) fumble(f, this, .3); f.by = from ? from.idx : -1; if (amount > .5 || !from) f.quiet = 0;
    if (f.isPlayer) { screenHurt(amount, from); if (amount > 1) buzz(60); if (f.double && f.third && amount > 2) f.double.hit(amount, part, along, push); }
    else if (amount > 2) { f.hit(amount, part, along, push); if (!from || !from.isPlayer) sound('pop', point, .9, .35); }
    if (f.health <= 0 && has(f, 'phoenix')) { this.rise(f); return; }
    if (f.health > 0) return;
    if (from && from !== f && !mate) from.kills++;
    this.knockOut(f, from, part, along, push); this.show.word(how === 'squash' ? 'splat' : part === 0 ? 'pow' : 'bonk', f.aimPoint(), from && from.isPlayer ? 1.7 : 1);
    if (this.demo) return; if (from && from.isPlayer && f !== from && !mate) { this.show.scored(); this.show.slowly(part === 0 ? .34 : .16, part === 0 ? .2 : .35); }
    this.count();
  }
  /* Juice and altars. Whoever runs the match keeps everybody's health, so they have to hear about it. False if it did nothing. */
  mend(f, n) { if (!heal(f, n)) return false; if (!this.hosting && f.isPlayer) { f.mendTill = this.now + 1.5; f.mendBy = n; this.hits.push([++this.hitCount, 100, Math.round(n), 0, 0, 0, 0]); if (this.hits.length > 14) this.hits.shift(); } return true; }
  /* The Phoenix rune: one free second chance, on the spot. */
  rise(f) {
    f.health = 60; f.gifts = f.gifts.map(g => g === 'phoenix' ? '' : g); f.burned = (f.burned || 0) + 1; f.quiet = 0; const at = f.aimPoint(); sound('bless', f.isPlayer ? null : at, .7, 1.2); for (let k = 0; k < 40; k++) this.puff(at, k % 2 ? [1, .55, .15] : [1, .85, .3], .22, 7);
    if (f.isPlayer) { this.say('The Phoenix saved you!', 3); hurtGlow = 0; } for (const g of this.fighters) if (g !== f && g.alive && g.flop) { const d = sub(g.root || g.pos, at); if (len(d) < 5) g.flop(.7, mul(norm(add(d, [0, 2, 0])), 60)); }
  }
  /* Is it over for you? Count the squads that still have somebody standing, or on their way back. Every browser does this for its own squad. */
  count() {
    if (!this.playing || this.box) return;
    const standing = new Set(this.fighters.filter(g => g.alive || g.trying).map(g => g.squad));
    if (!standing.has(0)) this.end(Math.max(2, standing.size + 1)); else if (standing.size === 1) this.end(1);
  }
  knockOut(f, from, part = 1, along = .5, push = [0, 0, 0]) {
    if (f.stowed) f.stow(); if (f.pack) { f.pack.spill(this); openChart(false); } if (f.slung) f.slung.drop([Math.random() - .5, 2.4, Math.random() - .5]); f.alive = false; f.health = 0; f.over = 0; if (f.ride && f.ride.car) f.ride.car.leave(f); f.climb = f.heave = null; if (f.isPlayer) { grips.reset(); f.aiming = input.aim = false; } if (!this.demo && this.playing && f.squad !== undefined) { this.souls.out(f); const id = f.gifts.find(g => g && !BLESSINGS[g].big); if (id && f.squad) { const at_ = f.root || f.pos, l = new Loot('blessing', id, [at_[0] + .8, floorAt(at_[0] + .8, at_[2], at_[1] + .5), at_[2]]); this.loot.push(l); } } for (const g of [f.off, f.gun]) if (g) { if (g.bare) { const k = this.guns.indexOf(g); if (k >= 0) this.guns.splice(k, 1); g.drop([0, 0, 0]); } else g.drop([Math.random() - .5, 2, Math.random() - .5]); }
    const at = f.root || f.pos; if (!this.demo && f.squad) this.loot.push(new Loot('ammo', 'ammo', [at[0] + Math.random() - .5, floorAt(at[0], at[2], at[1] + .5), at[2] + Math.random() - .5])); if (!this.demo) for (const n of f.nades.splice(0)) this.loot.push(new Loot('nade', n, [at[0] + Math.random() - .5, floorAt(at[0], at[2], at[1] + .5), at[2] + Math.random() - .5]));
    if (f.isPlayer) f.killer = from; else { f.die(); f.shove(part, along, mul(push, 2.4)); } if (f.isPlayer && f.double) { f.double.die(); f.double.shove(part, along, mul(push, 2.4)); }
    if (this.demo) return;
    const chance = this.box ? f.human : this.playing && f.lives < AGAIN.times && this.step < AGAIN.rings; // a second chance?
    if (f.isPlayer) { if (chance) { f.lives++; f.trying = 'soon'; f.courseAt = this.now + AGAIN.wait; } else f.gone = true; this.say(from ? (from === f ? 'You got yourself!' : from.name + ' got you!') : f.last === 'squash' ? 'Squashed by a pillar!' : f.last === 'giant' ? 'Big Wobble got you!' : f.pos[1] < SEA ? 'The sea got you!' : 'You got burned outside the ring!', chance ? AGAIN.wait : 3); return; }
    if (chance && this.hosting && (f.human || (f.lives < 1 && Math.random() < (this.crewed(f) ? .6 : BOTS.comeBack)))) { f.lives++; f.trying = f.human ? 'friend' : 'bot'; f.backAt = this.now + (f.human ? 36 : 14 + Math.random() * 5); }
    if (from && from.isPlayer && from !== f && !f.squad) this.say('Oops, that was a teammate!', 2);
  }

  /* ---------------- second chances ---------------- */
  course(dt) {
    const you = this.player;
    if (you.trying === 'soon') { if (this.now < you.courseAt) return; if (this.box) return this.wake(you, 'back'); you.trying = new Course(you.lives, Math.floor(Math.random() * 1e9), you); app.watch = null; hurtGlow = 0; sound('whoosh', null, .6, 1); if (vr.on) vr.settle(); return; }
    const run = you.trying; if (run.stage !== run.told && !run.over) { run.told = run.stage; this.say(STAGES[run.stage].rule, 3.4); if (run.stage) sound('bless', null, .9 + run.stage * .15, .7); } if (run.rumble > .2 && !calm) app.quake = Math.max(app.quake, run.rumble * .6);
    const steer = vr.on ? vr.lean() : input.touch ? [input.moveX, input.moveY] : [input.moveX, input.moveY], end = run.update(steer, dt); input.lookX = input.lookY = 0; if (run.shaken) { run.shaken = 0; app.quake = calm ? 0 : 1; buzz(200, 1); }
    run.act(you, dt); if (!end) return;
    if (vr.on) you.pos = run.was; if (end === 'out') { you.trying = null; you.gone = true; this.say('Out for good', 2); if (this.hosting) this.count(); return; }
    this.wake(you, end);
  }
  /* Back into the match, from the sky. how: 'win' brings a free rune, 'cursed' a curse, and 'back' neither. */
  wake(f, how) {
    const { c, r } = this.safe, a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r * .55, at = this.box ? this.box.landing() : [c[0] + Math.cos(a) * d, GLIDE.height * .62, c[2] + Math.sin(a) * d]; f.trying = null; f.alive = true; f.health = maxHealth(f); f.quiet = 99; f.back++; f.landed = false; f.unarmed = 0; f.rage = f.dashing = f.backed = 0; const curse = how === 'cursed' ? pick(CURSED.filter(c => !cursed(f, c))) : '', gift = how === 'win' ? pick(LOOSE_GIFTS.filter(g => !has(f, g))) : '';
    if (f.isPlayer) {
      Object.assign(f, { rise: false, slide: 0, ride: null, rope: null, groove: 0, bounced: 0, offer: null, pos: at, vel: [0, 0, 0], shove: [0, 0, 0], fallSpeed: -4, sink: 0, down: 0, sure: 6, glide: 1, killer: null, nades: [], ahead: !this.hosting, boomed: 3, yaw: vr.on || this.box ? f.yaw : Math.atan2(c[0] - at[0], c[2] - at[2]), pitch: .4 }); f.body.reset(); app.watch = null; if (vr.on) vr.settle();
      const g = new Gun(this.box ? this.box.last : 'Fingers', at); g.take(f); g.wasBy = [true, true]; this.guns.push(g); if (curse) curseWith(f, curse, this); else if (gift) { bless(f, gift, this); this.say('You\'re back!', 2); } else this.say('You\'re back!', 2); return;
    }
    f.deadFor = 0; f.place([at[0], at[1] - .99, at[2]], a); f.vel = [0, -6, 0]; f.air = true; f.rise = f.slide = false; f.deck = null; f.ride = f.path = f.after = f.sign = null; f.nextGoal = 0; f.target = null; f.landing = [c[0] + Math.cos(a) * d * .5, 0, c[2] + Math.sin(a) * d * .5]; if (curse) curseWith(f, curse, this); else if (gift) bless(f, gift, this);
    if (!f.human) this.arm(f, pick(SHOOTERS)); if (!f.squad) this.say(f.name + ' is back!', 2);
  }

  end(place) {
    if (this.over) return;
    if (this.hosting && this.others()) this.bye = true; // your squad is out, but somebody else is still at it: they'll run the match from here
    this.playing = false; this.message = ''; this.over = { place, at: this.now }; this.party = place === 1 ? 0 : null; if (place === 1) this.show.slowly(1.3, .16); if (this.player.trying) this.player.trying = null;
    if (place === 1) for (let k = 0; k < 160; k++) {
      const p = add(this.player.eye(), qrot(this.player.view(), [(Math.random() - .5) * 5, 2 + Math.random() * 2, 2.5 + Math.random() * 2]));
      this.dots.push({ p, v: [(Math.random() - .5) * 2, Math.random() * 2, (Math.random() - .5) * 2], life: 2 + Math.random() * 2, age: 0, size: .07, c: pick(CONFETTI), g: 1.6 });
    }
  }
  /* Is there a real person in another squad who's still in it? */
  others() { return !!this.online && this.fighters.some(f => { const p = f.human && !f.isPlayer && f.squad !== 0 && (f.alive || f.trying) && net.find(f.peer); return p && p.presence.g === this.id && !p.presence.d; }); }
  /* Leaving: take the walls and pillars out of the world again. */
  clear() { if (this.box) this.box.end(); this.cars.clear(); for (const w of this.tricks.towers) dropSolid(w.solid); this.tricks.towers = []; grips.reset(); for (const r of [this.ring, this.rising, ...this.oldRings]) if (r) r.remove(); for (const w of this.tricks.walls) w.solids.forEach(dropSolid); this.tricks.walls = []; this.ring = this.rising = null; this.oldRings = []; mendAll(); }

  /* ---------------- playing with friends ----------------
     One browser runs the bots and keeps the score. Everybody sends where they are, what they hit, and where their car is.
     If that browser goes quiet for three seconds, or its squad is out, the next person who's still playing takes over.
     All of it has to fit in 4096 letters, sixty wobblers included, so most numbers travel packed (net.js). */
  talk() {
    const t = performance.now(), you = this.player; if (t - (this.awake_ || 0) > 2000) this.woke = t; this.awake_ = t;
    for (const f of this.fighters) {
      if (!f.human || f.isPlayer) continue;
      const p = net.find(f.peer), here = p && p.presence.g === this.id, q = here && p.presence.q;
      if (here) try {
        if (this.box) this.box.hear(p.peer, p.presence.sb); this.tricks.hear(p.presence.tr); this.toys.hear(p.presence.p); if (this.drops) { this.drops.hear(p.presence.dr); this.chests.hear(p.presence.o); } this.cars.hear(p.presence.z); f.kit = readKit(f, p.presence.c); moves.hear(f, p.presence.b); if (this.hosting) this.second(f);
        const y = p.presence.y; if (Array.isArray(y) && y[0] !== f.criedAt) { const id = BLESSING_NAMES[y[1] | 0]; if (f.criedAt !== undefined && id && BLESSINGS[id].shout) voice.heard(f, id); f.criedAt = y[0]; } else if (f.criedAt === undefined) f.criedAt = 0;
      } catch { /* that made no sense: never mind */ }
      if (q) {
        f.seen = t; if (f.live && f.live.tick === q[0]) continue;
        const n = i => tidyNum(q[i]), at = (i, most) => clamp(n(i) / 50, -most, most);
        f.live = { tick: q[0], p: [at(1, 300), clamp(at(2, 300), -20, 260) + .99, at(3, 300)], yaw: n(4) / 100 % TAU, pitch: clamp(n(5) / 100, -1.6, 1.6), gun: String(q[6] || ''), shots: n(7) & 63, how: clamp(n(8) | 0, 0, 8), v: [clamp(n(9) / 10, -60, 60), 0, clamp(n(10) / 10, -60, 60)], car: n(11) | 0, target: -1, age: 0 }; f.look = store.read(p.presence.k); if (f.alive) try { wearSlung(this, f, String(p.presence.u || '').slice(0, 9)); } catch { /* nothing on their back, then */ }
      } else if (this.hosting && t - (f.seen || (f.seen = t)) > (this.box && f.live ? 1500 : 6000) && f.puppet) { // they left, so a bot takes their place
        if (this.box) { this.box.leave(f); continue; }
        f.puppet = false; f.human = false; f.aim = f.twin = null; f.peer = null; f.landed = true; f.air = f.climbs = false; if (f.ride && f.ride.car) f.ride.car.leave(f); if (f.trying) f.trying = 'bot';
      }
    }
    if (this.hosting) {
      if (this.box) this.box.door();
      for (const f of this.fighters) { // friends' hits
        const p = f.human && !f.isPlayer && net.find(f.peer), list = p && p.presence.g === this.id && Array.isArray(p.presence.h) ? p.presence.h : [];
        for (const h of list.slice(0, 16)) {
          if (!Array.isArray(h) || typeof h[0] !== 'number' || !(h[0] > (f.lastHit || 0))) continue;
          f.lastHit = h[0]; const who = this.fighters[h[1]], push = [4, 5, 6].map(i => tidyNum(h[i], -600, 600) / 10), flags = h[7] | 0; if (h[1] === 99) { if (this.giant) this.giant.take(clamp(Number(h[2]) || 0, 0, 160), push, clamp(h[3] | 0, 0, 10), .5, f); continue; }
          if (h[1] === 100) { heal(f, clamp(Number(h[2]) || 0, 0, 100)); continue; } // juice, or an altar
          if (flags & 16) { if (who && who.alive && f.alive) heal(who, clamp(Number(h[2]) || 0, 0, 160)); continue; } if (who && who !== f && who.alive && f.alive && (who.squad !== f.squad || this.ff)) { if (flags & 4) groove(who, this, 1.6); if (flags & 8 && !who.isPlayer) { who.stink = this.now + 4; who.stinkAt = f.aimPoint(); } if (flags & 2 || len(push) > 58) hurl(who, add(mul(norm(flat(push)), 12.5), [0, 9.5, 0])); else if (len(push) > 30) who.flop(.8, mul(norm(push), 85)); this.hurt(who, clamp(Number(h[2]) || 0, 0, 160), who.aimPoint(), push, clamp(h[3] | 0, 0, 10), f); if (flags & 1) disarm(who, this, push); }
        }
      }
      for (const p of net.peers) { const w = p.presence.w; if (this.sane(w) && !w.x && (w.e > this.epoch || w.e === this.epoch && this.first(p.peer, this.player.peer))) this.hosting = false; }  // someone took over while this phone was asleep
    } else this.listen(t);
    if (t - this.sent < 70) return;
    this.sent = t; const r = (v, k) => Math.round(v * k);
    const look = qrot(you.view(), [0, 0, 1]), yaw = vr.on ? Math.atan2(look[0], look[2]) : you.yaw, pitch = vr.on ? -Math.asin(clamp(look[1], -1, 1)) : you.pitch, car = you.ride && you.ride.car ? you.ride.car.idx << 2 | you.ride.seat : -1;
    const out = { g: this.id, q: [r(this.now, 100), ...you.pos.map(v => r(v, 50)), r(yaw, 100) % 6283, r(pitch, 100), gunCode(you), you.shots & 63, you.how, r(you.vel[0], 10), r(you.vel[2], 10), car], h: this.hits, c: kitCode(you), tr: this.tricks.log, p: this.toys.news, dr: this.drops.log, o: this.chests.news, z: this.cars.news(), y: you.cried, d: this.over ? 1 : null, sb: this.box ? this.box.news : null, u: you.slung ? gunCode({ gun: you.slung, off: null }) : '', w: null };
    if (this.hosting) out.w = { i: this.id, e: this.epoch, t: r(this.now, 100), o: this.over ? this.over.place : 0, s: this.score(), b: this.bots(), G: this.giant ? this.giant.news : 0, x: this.bye ? 1 : 0, ...(this.box ? { A: this.box.there, R: this.box.chairs } : {}) };
    if (this.bye && this.hosting && ++this.byes > 3) this.hosting = false; // said it often enough
    net.set(out);
  }
  /* Everybody's health, and what became of them */
  score() { const p = new Pack(); for (const f of this.fighters) p.put(Math.ceil(f.health), 7).put(f.by === undefined || f.by < 0 ? 63 : f.by, 6).put(f.kills, 6).put(f.trying ? 1 : 0, 1).put(f.burned || 0, 2).put(f.last === 'squash' ? 1 : 0, 1).put((f.down_ || 0) & 7, 3).put(f.over || 0, 6); return p.text; }
  /* Where all the bots are and what they're doing. What they're holding goes along a few at a time. */
  bots() {
    const p = new Pack(), list = this.fighters.filter(f => !f.human && f.alive); this.turn_ = ((this.turn_ || 0) + 1) % 4; for (const f of list) {
      const armed = list.length < 21 || f.idx % 4 === this.turn_, how = f.ride ? (f.ride.whale ? 6 : f.ride.car ? 8 : 5) : f.heave ? 7 : f.air ? (f.rise ? 2 : 1) : f.slide ? 3 : 0;
      p.put(f.idx, 6).put((f.root[0] + 255) * 32, 14).put((f.root[1] + 10) * 20, 12).put((f.root[2] + 255) * 32, 14).put(((f.yaw / TAU % 1) + 1) % 1 * 64 % 64, 6).put(f.target ? (f.target.big ? 127 : f.target.idx + 1) : 0, 7).put(f.shots & 63, 6).put(how, 4).put((f.vel[0] + 16) * 4, 7).put((f.vel[2] + 16) * 4, 7).put(f.stagger >= 1 ? 1 : 0, 1).put(armed ? 1 : 0, 1);
      if (how === 8) p.put(f.ride.car.idx << 2 | f.ride.seat, 7); if (armed) p.letters(gunCode(f));
    } return p.text;
  }
  /* A friend on the second-chance course: are they back, or out for good? */
  second(f) {
    const { back, out } = f.kit; if (f.backSeen === undefined) f.backSeen = 0;
    if (back > f.backSeen) { f.backSeen = back; if (!f.alive) { f.trying = null; f.alive = true; f.health = maxHealth(f); f.quiet = 99; f.deadFor = 0; f.lastHit = Math.max(f.lastHit || 0, 0); this.back(f); } }
    else if (out && f.trying) { f.trying = null; this.count(); }
  }
  back(f) { const n = f.live; f.place(n ? [n.p[0], n.p[1] - .99, n.p[2]] : [0, GLIDE.height * .62, 0], 0); f.air = !this.box; f.landed = !!this.box; if (!f.squad && !this.box) this.say(f.name + ' is back!', 2); }

  /* Two browsers that both think they run the match? Then it's whoever comes first in the list. */
  first(a, b) { const at = id => this.fighters.findIndex(f => f.peer === id); return at(a) < at(b); }
  /* Can this be news from whoever runs the match? Not if its clock is way off, unless it's yours that stood still. */
  sane(w) { return !!w && w.i === this.id && Number.isInteger(w.e) && w.e >= 0 && w.e < 1e4 && Number.isFinite(w.t) && typeof w.s === 'string' && typeof w.b === 'string' && (!this.lastNews && !this.hosting || performance.now() - (this.woke || 0) < 5000 || w.e < this.epoch + 5 && Math.abs(w.t / 100 - this.now) < 8); }
  /* Catch up with the browser that runs the match. */
  listen(t) {
    let best = null;
    let boss = ''; for (const p of net.peers) { const w = p.presence.w; if (this.sane(w) && (!best || w.e > best.e || w.e === best.e && this.first(p.peer, boss))) { best = w; boss = p.peer; } }
    if (best && best !== this.lastNews) {
      if (!this.lastNews || best.t !== this.lastNews.t) this.heard = t;
      this.lastNews = best; this.epoch = tidyNum(best.e, 0, 1e4);
      const late = tidyNum(best.t, 0, 4e5) / 100 - this.now; if (Math.abs(late) > 1) this.now += late; else this.now += late * .1;
      if (this.box) { this.box.seen(best.A); this.box.sits(best.R); } for (const u = new Unpack(typeof best.b === 'string' ? best.b : ''); u.left > 80;) {
        const f = this.fighters[u.get(6)], p = [u.get(14) / 32 - 255, u.get(12) / 20 - 10, u.get(14) / 32 - 255], yaw = u.get(6) / 64 * TAU, target = u.get(7), shots = u.get(6), how = Math.min(8, u.get(4)), v = [u.get(7) / 4 - 16, 0, u.get(7) / 4 - 16], flop = u.get(1), armed = u.get(1), car = how === 8 ? u.get(7) : -1, gun = armed ? u.letters(9) : f && f.live ? f.live.gun : undefined; if (!f || f.isPlayer) continue;
        f.puppet = true; if (f.human) { f.human = false; f.aim = null; } f.live = { p, yaw, pitch: -.3, target: target === 127 ? 99 : target - 1, shots, how, v, gun, car, age: 0 }; if (flop && f.stagger < .6 && f.alive) f.flop(.6);
      }
      { const u = new Unpack(typeof best.s === 'string' ? best.s : ''); for (const f of this.fighters) {
        if (u.left < 32) break; const hp = Math.min(100, u.get(7)), by = u.get(6), kills = u.get(6), trying = u.get(1), burned = u.get(2), squash = u.get(1), dropped = u.get(3), over = u.get(6), from = this.fighters[by] || null, lost = f.health - hp;
        if (burned > (f.burned || 0)) { f.burned = burned; if (f.isPlayer) { this.rise(f); f.burned = burned; } } f.last = squash ? 'squash' : ''; f.kills = kills; f.over = over;
        if (f.isPlayer) { if (this.dropped === undefined) this.dropped = dropped; if (dropped !== this.dropped) { this.dropped = dropped; const had = f.down_; disarm(f, this, [Math.random() - .5, 0, Math.random() - .5]); f.down_ = had; } } else f.trying = trying ? f.trying || (f.human ? 'friend' : 'bot') : null;
        if (f.isPlayer && f.ahead) { if (hp <= 0) continue; f.ahead = false; }                       // you're back, but they haven't heard yet
        if (!f.alive) { if (hp > 0 && !f.isPlayer) { f.alive = true; f.health = hp; f.deadFor = 0; this.back(f); } continue; }
        if (lost <= 0) { f.health = hp; continue; } if (f.isPlayer && this.now < (f.mendTill || 0) && lost <= f.mendBy + 2) continue; // they haven't heard about the juice yet either
        if (f.isPlayer) { screenHurt(lost, lost > 2 ? from : null); if (lost > 2) { buzz(60); f.quiet = 0; if (f.double && f.third) f.double.hit(lost, 1, .5, [0, 0, 0]); } } else if (lost > 2 && from !== this.player) f.hit(lost, 1, .5, [0, 0, 0]);
        f.health = hp; if (hp <= 0) this.knockOut(f, from);
      } }
      if (this.box && Array.isArray(best.G) && best.G[0] && (!this.giant || !this.giant.up && this.giant.state === 'gone')) this.giant = new Giant(this); if (best.G && this.giant) this.giant.hear(best.G);
      if (best.o === 1) { const f = this.fighters.find(f => f.peer === boss); this.end(f && f.squad ? 2 : 1); } // they've won
      this.count(); if (best.x) this.heard = -1e9;
    }
    if (t - this.heard > (this.lastNews && this.now > 12 ? 3000 : 8000) && this.playing) { // (everybody's busy in the first few seconds)
      // Quiet for too long, or they're out. The first person who is still playing takes over.
      const awake = this.fighters.filter(f => { if (f.isPlayer) return true; const p = f.human && f.live && net.find(f.peer); return p && p.presence.g === this.id && !p.presence.d && Date.now() - p.updatedAt < 2000; });
      if (awake[0] && awake[0].isPlayer) { this.hosting = true; this.epoch++; for (const f of this.fighters) { if (!f.human && !f.isPlayer) { f.puppet = false; f.landed = !f.air; } if (f.trying && !f.isPlayer && !(f.backAt > this.now)) f.backAt = this.now + (f.human ? 30 : 6); const p = f.human && !f.isPlayer && net.find(f.peer), h = p && p.presence.h; if (Array.isArray(h)) for (const x of h) if (Array.isArray(x) && x[0] > (f.lastHit || 0)) f.lastHit = x[0]; } // the hits they've sent so far were counted by somebody else already
         this.count(); }
    }
  }
}
