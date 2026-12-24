'use strict';
/* Sandbox: the island is your toy box. No ring, no end, and nobody after you unless you put them there.
   Open the toy box and pick something: guns, attachments, orbs, runes, wobblers, cars, Big Wobble. Or change the world: gravity, speed, the time of day.
   Friends in your room play in the same world. Whoever runs the match looks after the wobblers; the others ask for them. */
const BOX = { foes: 16, mates: 4, dummies: 6, start: [-62, 3, -158], yaw: .91, litter: 46, guns: 26 }; // how many of each kind fit in at once, where you begin, and how much loose stuff may lie about
const STRAW = [.93, .72, .28]; // practice dummies
/* The switches. world: the same for everybody. The others are just for you. by: what each setting stands for */
const WORLD = {
  pull:  { name: 'Gravity', is: ['Normal', 'Low', 'Moon'], by: [1, .42, .16] },
  pace:  { name: 'Speed', is: ['Normal', 'Slow', 'Super slow'], by: [1, .42, .16] },
  hour:  { name: 'Time of day', is: ['Day', 'Sunset', 'Night'], by: [24, 176, 300] },
  truce: { name: 'Enemies', is: ['Fight', 'Peaceful'], by: [0, 1] }
}, WORLD_NAMES = Object.keys(WORLD);
const OWN = {
  jet:   { name: 'Jetpack', tip: 'Hold jump to fly' },
  safe:  { name: 'Can\'t be hurt' },
  ammo:  { name: 'Endless ammo' },
  load:  { name: 'No reloading' }
}, OWN_NAMES = Object.keys(OWN);

/* ---------------- what's in it ---------------- */
const TOY_TABS = [['guns', 'Guns'], ['folk', 'Wobblers'], ['cars', 'Cars'], ['world', 'World'], ['parts', 'Parts'], ['orbs', 'Orbs'], ['runes', 'Runes']];
const TOYS = {
  guns: () => GUN_NAMES.map(n => ({ id: 'gun:' + n, name: GUNS[n].name || n, pic: ['gun', n] })),
  parts: () => PART_NAMES.map(n => ({ id: 'part:' + n, name: PARTS_LIST[n].name, pic: ['item', n] })),
  orbs: () => [...NADE_NAMES.filter(n => NADES[n].chance).map(n => ({ id: 'orb:' + n, name: NADES[n].name, pic: ['item', n] })), { id: 'heal', name: 'Health', pic: ['heart', ''] }, { id: 'soul', name: 'Soul', pic: ['soul', ''] }],
  runes: () => [...BLESSING_NAMES.map(n => ({ id: 'rune:' + n, name: BLESSINGS[n].name, pic: ['rune', n] })), ...CURSE_NAMES.map(n => ({ id: 'curse:' + n, name: CURSES[n].name, pic: ['curse', n] }))],
  folk: () => [['foe', 'Enemy', 1], ['foes', 'Five enemies', 3], ['mate', 'Friend', 1], ['dummy', 'Practice dummy', 1], ['giant', 'Big Wobble', 1], ['clear', 'Clear them away', 0]].map(([id, name, n]) => ({ id, name, pic: ['face', id, n] })),
  cars: () => CAR_NAMES.map(n => ({ id: 'car:' + n, name: CARS[n].name, pic: ['car', n] })),
  world: () => []
};

class Sandbox {
  /* make(squad): a new wobbler who's in the match, but not on the island yet. Everybody's browser makes the same ones. */
  constructor(match, make) {
    this.m = match; this.world = Object.fromEntries(WORLD_NAMES.map(k => [k, 0])); this.ver = 0; this.log = []; this.count = 0; this.heard = new Map(); this.last = 'Fingers'; this.orb = ''; this.pool = { mate: [], foe: [], dummy: [] };
    for (const [kind, n, squad] of [['mate', BOX.mates, 0], ['foe', BOX.foes, 1], ['dummy', BOX.dummies, 2]]) for (let k = 0; k < n; k++) { const f = make(squad); f.kind = kind; f.lives = 9; if (kind === 'dummy') { f.dummy = true; f.team = STRAW; f.name = 'Dummy ' + (k + 1); f.look = {}; } this.pool[kind].push(f); this.away(f); }
    this.seats = match.fighters.slice(0, 4); this.all = [...this.pool.mate, ...this.pool.foe, ...this.pool.dummy]; this.loot = match.loot.length; this.apply();
  }
  /* Everybody stands on the grass, side by side. */
  begin() {
    for (const [k, f] of this.seats.entries()) { if (!f.human) continue; const [x, y, z] = this.place(k); if (f.isPlayer) Object.assign(f, { pos: [x, y, z], ride: null, landed: true, rise: false, how: 0, glide: 0, fallSpeed: 0, yaw: BOX.yaw, pitch: .06, safe: this.own.safe, sure: 3 }); else { f.place([x, y, z], BOX.yaw); Object.assign(f, { air: false, landed: true, ride: null, how: 0 }); } }
    for (const f of this.seats) if (!f.isPlayer && !f.peer) this.away(f); this.fell = [...BOX.start]; this.m.peace = -1; // nobody has to wait
  }
  place(k) { const a = BOX.start, x = a[0] + [0, -2, 2, 4][k], z = a[2] + [0, .8, .8, 0][k]; return [x, floorAt(x, z, height(x, z) + 1), z]; }
  static own = { jet: false, safe: false, ammo: true, load: false };
  static taught = { jet: false, safe: true, ammo: true, load: false }; // in the tutorial
  get own() { return this.m.learn ? Sandbox.taught : Sandbox.own; }
  get pace() { return WORLD.pace.by[this.world.pace]; }
  get hour() { return WORLD.hour.by[this.world.hour]; }
  apply() { G_PULL = 9.81 * WORLD.pull.by[this.world.pull]; }
  /* The match is over for you: the world goes back to normal. */
  end() { G_PULL = 9.81; toys.open(false); }

  /* ---------------- wobblers ---------------- */
  /* Out of sight, waiting for a turn */
  away(f) {
    const m = this.m; if (f.ride && f.ride.car) f.ride.car.leave(f); for (const g of [f.gun, f.off]) if (g) { const k = m.guns.indexOf(g); if (k >= 0) m.guns.splice(k, 1); }
    Object.assign(f, { gun: null, off: null, alive: false, away: true, health: 0, over: 0, deadFor: 99, trying: null, target: null, live: null, ride: null, air: false, landed: true, nades: [], curses: [], gifts: ['', '', ''], how: 0 }); f.place([(f.idx - 15) * 3, -400, 0], 0); f.frames();
  }
  /* Somebody new, or the one who's been lying about longest */
  free(kind) { const list = this.pool[kind]; return list.find(f => f.away) || list.filter(f => !f.alive).sort((a, b) => b.deadFor - a.deadFor)[0] || null; }
  put(f, at, yaw) {
    const m = this.m; this.away(f); Object.assign(f, { away: false, alive: true, health: 100, deadFor: 0, quiet: 99, rise: false, slide: false, hangs: false, tub: false, path: null, after: null, short: null, sign: null, want: null, deck: null, dance: 0, lives: 9, heave: null, climbs: false, goal: [...at], home_: [...at], homeYaw: yaw, nextGoal: 0, unarmed: 0, puppet: false, cheap: false, far: false, twin: null, flash: 0, nextBurst: m.now + .8 });
    f.place(at, yaw); f.stagger = .55; for (const v of f.v) v[1] = 2; if (!f.dummy) { m.arm(f, pick(SHOOTERS)); if (Math.random() < .3) f.nades.push(pick(NADE_LOTTERY)); } this.poof(add(at, [0, 1, 0]));
  }
  poof(p, k = 14) { for (let n = 0; n < k; n++) this.m.puff(p, n % 2 ? [1, .85, .3] : [1, 1, 1], .2, 4); sound('coin', p, .8 + Math.random() * .3, .6); }
  /* Enemies come looking for you. */
  hunt(f, now, here) {
    let best = null, near = 1e9; for (const g of this.m.fighters) if (g.alive && g.squad !== f.squad && !g.dummy) { const d = len(sub(g.root || g.pos, here)); if (d < near) { near = d; best = g; } } f.nextGoal = now + 4 + Math.random() * 4; f.after = null; f.path = null; f.sign = null; f.idle = 0;
    const a = Math.random() * TAU, r = best && near > 12 ? 5 : 9, at = best ? best.root || best.pos : f.home_ || here, g = [at[0] + Math.cos(a) * r, 0, at[2] + Math.sin(a) * r]; g[1] = floorAt(g[0], g[2], at[1] + .6); if (g[1] < SEA) return; const k = standAt(g, 4); f.goal = k < 0 ? g : [nav.x[k], nav.y[k], nav.z[k]];
  }

  /* ---------------- putting something in the world ---------------- */
  /* A free spot in front of somebody: far metres ahead, side metres to the right */
  spot(you, far, side = 0) {
    const f = norm(flat(qrot(you.view(), [0, 0, 1]))), r = [f[2], 0, -f[0]], eye = [you.pos[0], you.pos[1] + 1.1, you.pos[2]], d = add(mul(f, far), mul(r, side)), l = len(d), w = castWorld(eye, norm(d), l + .6); let p = add(eye, w ? mul(norm(d), Math.max(1.2, w.t - .9)) : d); pushOut(p, .4, p[1] - .2, p[1] + .8); let y = floorAt(p[0], p[2], you.pos[1] + 2.2);
    for (let k = 0; k < 8 && y < SEA + .3; k++) { p = mix3(p, you.pos, .3); y = floorAt(p[0], p[2], you.pos[1] + 2.2); } return { at: [p[0], Math.max(y, SEA + .3), p[2]], yaw: Math.atan2(f[0], f[2]) };
  }
  /* You want this there. If somebody else runs the match, ask them. */
  ask(what, at, yaw) { if (this.m.hosting) return this.make(what, at, yaw); this.log.push([++this.count, what, ...at.map(v => Math.round(v * 20)), Math.round(yaw * 100)]); if (this.log.length > 6) this.log.shift(); return true; }
  make(what, at, yaw) {
    const m = this.m;
    if (what === 'clear') { for (const f of this.all) if (!f.away) { if (f.alive || f.deadFor < 12) this.poof(f.root, 6); this.away(f); } if (m.giant && m.giant.up) { m.giant.up = false; m.giant.state = 'gone'; this.poof(m.giant.where, 30); } return true; }
    if (what === 'giant') { if (m.giant && (m.giant.up || m.giant.state !== 'gone')) return false; this.big(at, yaw); return true; }
    if (what.startsWith('car:')) return !!CARS[what.slice(4)] && this.bring(what.slice(4), at, yaw); if (!Object.hasOwn(this.pool, what)) return false; const f = this.free(what); if (!f) return false; this.put(f, at, yaw); return true;
  }
  big(at, yaw) { const m = this.m, g = m.giant = new Giant(m), S = g.S, y = height(at[0], at[2]); g.place([at[0] / S, y / S, at[2] / S], yaw + Math.PI); g.goal = [...at]; g.diveAt = m.now + 9; g.frames(); sound('giant', g.head(), .85, 4); m.shake(at, 1); }

  /* ---------------- things for you ---------------- */
  /* id: what you tapped. hand: which one, in a headset. Gives back what to say about it, if anything. */
  press(id, hand) {
    const m = this.m, you = m.player, [what, x, y] = id.split(':'); if (what === 'own') { this.own[x] = !this.own[x]; if (x === 'safe') you.safe = this.own.safe; sound('click', null, this.own[x] ? 1.4 : 1, .7); return this.own[x] && OWN[x].tip ? OWN[x].tip : ''; }
    if (what === 'set') { if (WORLD[x] && WORLD[x].is[+y] !== undefined) { this.world[x] = +y; this.ver++; this.apply(); sound('click', null, 1.2, .7); } return ''; }
    if (what === 'clear') { this.ask('clear', you.pos, 0); return ''; } if (!you.alive || you.trying) return '';
    if (what === 'gun') { this.gun(x, hand); return ''; }
    if (what === 'part') { const g = [you.gun, you.off].find(g => g && (this.on(g, x) || g.can(x))); if (!g) { sound('Empty', null, 1.2, .4); return 'That doesn\'t fit this gun'; } if (this.on(g, x)) g.unsnap(x); else g.snap(x); sound('RifleReload', null, 1.4, .6); buzz(30, .6); return ''; }
    if (what === 'orb') { this.orb = x; you.nades = [x, ...you.nades.filter(n => n !== x)].slice(0, 4); sound('click', null, 1.5, .7); return vr.on ? 'Hold the trigger of an empty hand to take it out' : ''; }
    if (what === 'heal') { you.health = maxHealth(you); if (!m.hosting) m.mend(you, 100); sound('bless', null, 1.5, .6); return ''; } if (what === 'soul') { if (you.souls < SOUL.most) you.souls++; you.pack.touch(); sound('soul', null, 1.4, .8); return ''; }
    if (what === 'rune') { const k = you.gifts.indexOf(x); if (k >= 0) { you.gifts[k] = ''; if (x === 'shield') you.over = 0; sound('click', null, .8, .6); } else { if (x === 'shield') you.shieldAt = -999; bless(you, x, m); } return ''; }
    if (what === 'curse') { const k = you.curses.indexOf(x); if (k >= 0) { you.curses.splice(k, 1); sound('bless', null, 1.1, .7); } else curseWith(you, x, m); return ''; }
    if (what === 'car') { const C = CARS[x]; if (!C) return ''; const s = this.spot(you, C.half[1] + 3.4); return this.ask(id, s.at, s.yaw + Math.PI / 2 + (C.bike ? 0 : .3)) ? '' : 'All of those are being driven'; }
    const far = { foe: 13, foes: 15, mate: 3.4, dummy: 6, giant: 34 }[what]; if (far === undefined) return '';
    if (what === 'foes') { let n = 0; for (let k = 0; k < 5; k++) { const s = this.spot(you, far + (k % 2) * 3, (k - 2) * 4); if (this.ask('foe', s.at, s.yaw + Math.PI)) n++; } return n ? '' : 'That\'s enough enemies for now'; }
    const s = this.spot(you, far); return this.ask(what, s.at, s.yaw + (what === 'mate' ? 0 : Math.PI)) ? '' : what === 'giant' ? 'One Big Wobble is plenty' : 'That\'s enough of those for now';
  }
  on(g, id) { return g.nose === id || g.belly === id || g.tops.includes(id); }
  /* This gun, in your hand, now. The same small one again: one in each hand. */
  gun(type, hand) {
    const m = this.m, you = m.player, K = GUNS[type]; if (!K) return; if (you.stowed) you.stow(); const pair = you.gun && you.gun.type === type && !you.off && K.small && !K.pair, was = you.gun && you.gun.takes_ ? you.gun : null; if (vr.on) { vr.items = [null, null]; vr.braced = false; grips.reset(); }
    m.arm(you, type, pair); you.recoil = new Recoil(); you.recoil2 = new Recoil(); for (const g of [you.gun, you.off]) if (g) { g.was = true; g.wasBy = [true, true]; g.next = m.now + .25; } this.last = type; if (vr.on && hand !== undefined) vr.gunHand = hand; void was; sound('PistolReload', null, 1.2, .6); you.pack.touch();
  }
  /* The one that nobody's using and that's furthest from everybody, brought over and good as new */
  bring(kind, at, yaw) {
    const m = this.m, far = c => c.gone ? 1e9 : Math.min(...m.fighters.filter(f => f.human && f.alive).map(f => len(sub(f.root || f.pos, c.p)))), all = m.cars.list.filter(c => c.kind === kind && !c.riders.some(Boolean)), ours = all.filter(c => c.mine), free = (ours.length ? ours : all).sort((a, b) => far(b) - far(a))[0]; if (!free) return false;
    free.park(); free.p = [at[0], at[1] + .5, at[2]]; free.yaw = yaw; free.awake = 3; free.told = 0; free.put(); this.poof(add(free.p, [0, 1, 0]), 20); return true;
  }

  /* ---------------- every frame ---------------- */
  tend(dt) {
    const m = this.m, you = m.player, own = this.own; you.safe = own.safe; if (you.alive) { this.fell = [...you.pos]; if (you.gun && !you.gun.bare) this.last = you.gun.type; }
    if (own.ammo || own.load) for (const g of [you.gun, you.off, you.slung, ...you.pack.guns]) if (g && !g.endless && !g.bare) { if (own.ammo) g.spare = Math.max(g.spare, g.mag * 2); if (own.load && !g.ready) { g.ammo = Math.max(g.ammo, g.mag); if (g.out || g.fed) g.settle_(); } } // full magazines, always
    if (own.ammo && this.orb && !you.nades.length && you.alive) you.nades.push(this.orb);
    for (const f of this.all) {
      if (f.away) continue; if (f.dummy && m.hosting) { if (f.alive && f.quiet > 2.4 && f.health < 100) f.health = 100; if (!f.alive && f.deadFor > 2.2) { this.put(f, f.home_, f.homeYaw); continue; } }
      if (!f.alive && f.deadFor > 9) { for (let k = 0; k < 8; k++) m.puff(f.root, [1, 1, 1], .2, 2); this.away(f); }
    }
    this.sweep = (this.sweep || 0) + dt; if (this.sweep < 1) return; this.sweep = 0; // not too much stuff on the ground
    if (m.loot.length > this.loot + BOX.litter) m.loot.splice(this.loot, m.loot.length - this.loot - BOX.litter); const loose = m.guns.filter(g => !g.holder && !g.lit && g.takenAt > 0 && len(sub(g.pos, you.pos)) > 5); if (loose.length > BOX.guns) for (const g of loose.slice(0, loose.length - BOX.guns)) m.guns.splice(m.guns.indexOf(g), 1);
  }
  /* You were knocked out: back you come, floating down onto the same spot. */
  landing() { const p = this.fell || BOX.start, ok = height(p[0], p[2]) > .4, q = ok ? p : BOX.start; return [q[0], Math.max(height(q[0], q[2]), q[1]) + 15, q[2]]; }

  /* ---------------- friends ---------------- */
  /* What they need to hear: how the world is set, and what you've asked for */
  get news() { return [this.ver, ...WORLD_NAMES.map(k => this.world[k]), this.log]; }
  hear(peer, n) {
    if (!Array.isArray(n)) return; const v = tidyNum(n[0], 0, 1e6); if (v > this.ver) { this.ver = v; WORLD_NAMES.forEach((k, i) => { this.world[k] = clamp(n[i + 1] | 0, 0, WORLD[k].is.length - 1); }); this.apply(); toys.key = ''; }
    const list = n[WORLD_NAMES.length + 1]; if (!Array.isArray(list)) return; let last = this.heard.get(peer) || 0;
    for (const a of list.slice(0, 6)) { if (!Array.isArray(a) || !(a[0] > last) || typeof a[1] !== 'string') continue; last = tidyNum(a[0], 0, 1e6); if (this.m.hosting) this.make(a[1], [2, 3, 4].map(k => tidyNum(a[k], -5000, 5000) / 20), tidyNum(a[5], -1000, 1000) / 100); } this.heard.set(peer, last);
  }
  /* Four places for people. Whoever runs the match gives them out: somebody from your room asks for one from the lobby (party.visit in net.js), and gets it back later if they leave and return. */
  door() {
    for (const p of net.peers) { const w = p.presence.want; if (p.far || !Array.isArray(w) || w[0] !== this.m.id) continue; const f = this.seats.find(f => f.peer === p.peer) || this.seats.find(f => !f.isPlayer && !f.peer); if (f && f.ticket !== w[1]) this.sit(f, p.peer, net.nameOf(p), w[1]); }
  }
  get chairs() { return this.seats.map(f => f.isPlayer ? [net.me, app.name, f.ticket || 0] : f.peer ? [f.peer, f.name, f.ticket || 0] : 0); }
  sits(list) {
    if (!Array.isArray(list)) return; this.seats.forEach((f, k) => { if (f.isPlayer) return; const c = Array.isArray(list[k]) ? list[k] : null; if (c && (f.peer !== c[0] || f.ticket !== c[2])) this.sit(f, String(c[0]), politeName(c[1]), c[2]); else if (!c && f.peer) this.leave(f); });
  }
  sit(f, peer, name, ticket) {
    const m = this.m, back = f.peer === peer; this.away(f); Object.assign(f, { away: false, human: true, puppet: true, peer, name, ticket, alive: true, health: 100, deadFor: 0, lives: 0, back: 0, backSeen: undefined, criedAt: undefined, lastHit: 0, shots: 0, kills: 0, safe: false, seen: performance.now() + 25000, look: store.read((net.find(peer) || { presence: {} }).presence.k) }); f.place(this.place(this.seats.indexOf(f)), BOX.yaw);
    this.heard.delete(peer); const T = m.tricks.heard; if (T) for (const id of [...T]) if (Math.floor(id / 1000) === f.idx + 1) T.delete(id); for (const c of m.cars.list) if (c.gone || len(sub(c.p, c.home.p)) > 1) c.told = m.now + 25; // they don't know yet where the cars have got to
    if (!back) m.say(`${name} is here!`, 2.4); sound('coin', null, 1.2, .5);
  }
  leave(f) { const name = f.name; this.away(f); Object.assign(f, { human: false, peer: '', ticket: 0 }); this.m.say(`${name} left`, 2); }
  /* Who's on the island, for the others' screens: a letter for every six */
  get there() { const p = new Pack(); for (const f of this.all) p.put(f.away ? 0 : 1, 1); return p.text; }
  seen(text) { if (typeof text !== 'string') return; const u = new Unpack(text); for (const f of this.all) { if (!u.left) return; const on = u.get(1); if (!on && !f.away) this.away(f); else if (on && f.away) { f.away = false; f.deadFor = 20; } } }
}

/* ---------------- the box itself: on the page, and as a board in a headset ---------------- */
const toys = {
  tab: 'guns', shown: false, slid: 0, room: [0, 0], key: '', pics: new Map(), wait: [], said: '', saidTill: 0, page: 0, panel: null, at: null, lead: 1, hand: 1,
  get box() { return app.match && app.mode === 'play' && !app.match.lesson ? app.match.box : null; },
  list() { return this.made && this.made[0] === this.tab ? this.made[1] : (this.made = [this.tab, TOYS[this.tab]()])[1]; },
  /* Is this one in use? Then it's lit up. */
  lit(id) { const m = app.match, you = m && m.player, [w, x] = id.split(':'); return !you ? false : w === 'gun' ? [you.gun, you.off].some(g => g && g.type === x) : w === 'part' ? [you.gun, you.off].some(g => g && m.box.on(g, x)) : w === 'orb' ? you.nades.includes(x) : w === 'rune' ? you.gifts.includes(x) : w === 'curse' ? you.curses.includes(x) : false; },
  press(id, hand) { const B = this.box; if (!B) return; const say = B.press(id, hand); this.said = say || ''; this.saidTill = performance.now() + 2600; this.key = ''; if (say && !vr.on) app.match.say(say, 2.4); },

  /* A picture of something, made when there's time: a couple a frame */
  picture(kind, x, n) {
    const key = kind + ':' + x, have = this.pics.get(key); if (have) return have; const c = document.createElement('canvas'); c.width = c.height = 176; this.pics.set(key, c); c.busy = true; this.wait.push(() => this.drawPicture(c, kind, x, n)); return c;
  },
  drawPicture(c, kind, x, n) {
    const g = c.getContext('2d'), copy = p => g.drawImage(p, 0, 0, 176, 176); c.busy = false;
    if (kind === 'gun') this.snap(g, meshes.guns[x], GUNS[x].melee ? qmul(qaxis([0, 0, 1], -42 * DEG), qeuler(0, x === 'Pan' || x === 'Shield' ? 190 : -90, 0)) : qeuler(0, -90, 0), tintOf(new Gun(x, [0, 0, 0]))); else if (kind === 'item') this.snap(g, meshes.items[x], qeuler(12, -58, 0)); else if (kind === 'soul') copy(bag.picture('soul', ''));
    else if (kind === 'rune') { g.fillStyle = '#24305a'; g.beginPath(); g.arc(88, 88, 70, 0, TAU); g.fill(); drawRune(g, x, 88, 88, 92); }
    else if (kind === 'curse') { g.fillStyle = '#e02b1c'; g.beginPath(); g.arc(88, 88, 70, 0, TAU); g.fill(); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(88 + s * 25, 78, 19, 23, 0, 0, TAU); g.fill(); } g.fillStyle = '#141c3a'; for (const s of [-1, 1]) { g.beginPath(); g.arc(88 + s * 20, 84, 9, 0, TAU); g.fill(); } g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = '#141c3a'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(88 + s * 44, 44); g.lineTo(88 + s * 14, 56); g.stroke(); } }
    else if (kind === 'heart') { g.fillStyle = '#ff5a6e'; g.beginPath(); g.moveTo(88, 146); g.bezierCurveTo(30, 104, 22, 80, 24, 62); g.bezierCurveTo(28, 26, 72, 24, 88, 56); g.bezierCurveTo(104, 24, 148, 26, 152, 62); g.bezierCurveTo(154, 80, 146, 104, 88, 146); g.fill(); g.fillStyle = 'rgb(255 255 255 / .75)'; g.beginPath(); g.ellipse(56, 62, 13, 9, -.7, 0, TAU); g.fill(); }
    else if (kind === 'face') this.face(g, x, n);
    else if (kind === 'car') { const out = [], C = CARS[x], I = meshes.items, put_ = (mesh, p, extra) => out.push({ mesh, m: m4(p, [0, 0, 0, 1]), ...extra }); put_(I['paint_' + x], [0, 0, 0], { tint: CAR_TINTS[CAR_NAMES.indexOf(x) * 2 + 1] }); put_(I['bits_' + x], [0, 0, 0]); for (const z of [-1, 1]) for (const s of C.bike ? [0] : [-1, 1]) put_(I['tyre_' + x], [s * C.axle[0] * 1.06, C.wheel, z * C.axle[1]]); if (C.bike) put_(I.carBars, C.helm); else put_(I.carHelm, C.helm); const big = { car: .76, truck: 1.02, bike: .54 }[x]; const shot = document.createElement('canvas'); shot.width = shot.height = 176; render.snapshot(shot, { solids: out, skins: [], cam: { p: [4.6 * big, 3.3 * big, 6.2 * big], at: [0, C.tall * .75, 0], fov: 34 } }); copy(shot); this.fresh = true; }
    if (bag.fresh) { bag.fresh = false; this.fresh = true; }
  },
  /* One thing by itself, filling the picture */
  snap(g, mesh, q, tint) { if (!mesh || !mesh.c) return; const c = document.createElement('canvas'), at = qrot(q, mesh.c); c.width = c.height = 176; render.snapshot(c, { solids: [{ mesh, m: m4([0, 0, 0], q), tint }], skins: [], cam: { p: add(at, mul(norm([0, .16, -1]), mesh.r * 3.5)), at, fov: 30 } }); g.drawImage(c, 0, 0); this.fresh = true; },
  /* A wobbler's head, or a few of them */
  face(g, x, n) {
    const col = { foe: '#e02b1c', foes: '#e02b1c', mate: '#1f5eea', dummy: '#eebb48', giant: '#a833eb', clear: '#7d88a8' }[x], one = (X, Y, r) => { g.fillStyle = col; g.beginPath(); g.ellipse(X, Y, r * .8, r, 0, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X + s * r * .33, Y - r * .12, r * .31, 0, TAU); g.fill(); g.fillStyle = '#141c3a'; g.beginPath(); g.arc(X + s * r * .33 + r * .07 * s, Y - r * .02, r * .15, 0, TAU); g.fill(); } };
    if (x === 'clear') { g.lineWidth = 20; g.lineCap = 'round'; g.strokeStyle = '#e02b1c'; g.beginPath(); g.moveTo(52, 52); g.lineTo(124, 124); g.moveTo(124, 52); g.lineTo(52, 124); g.stroke(); return; }
    if (n > 1) { one(48, 78, 38); one(128, 78, 38); one(88, 100, 50); } else one(88, 92, 66); if (x === 'giant') { g.fillStyle = '#ffd42e'; g.beginPath(); g.moveTo(50, 44); g.lineTo(46, 6); g.lineTo(70, 26); g.lineTo(88, 0); g.lineTo(106, 26); g.lineTo(130, 6); g.lineTo(126, 44); g.fill(); }
  },
  /* The next few pictures. True if there were any. */
  develop() { let n = 0; while (this.wait.length && n < (vr.on ? 1 : 2)) { this.wait.shift()(); n++; } if (n) this.stamp = (this.stamp || 0) + 1; return n > 0; },

  /* ---------------- on the page ---------------- */
  open(on) {
    const was = this.shown; this.shown = !!on && !!this.box && !vr.on; $('toybox').hidden = !this.shown; document.body.classList.toggle('toys', this.shown); if (this.shown) { const b = $('toybox').getBoundingClientRect(), v = $('view'); this.room = b.left > 9 ? [-b.width / v.clientWidth, 0] : [0, b.height / v.clientHeight]; openChart(false); letGo(); if (app.locked) freeMouse(); this.key = ''; this.draw(); sound('RifleReload', null, 1.1, .35); }
    else if (was && app.mode === 'play' && !app.paused && !input.touch && !vr.on && app.match.player.alive) catchMouse();
  },
  /* How far the picture moves aside, so that the box isn't in front of you */
  shift() { this.slid += ((this.shown ? 1 : 0) - this.slid) * .22; return this.slid > .004 ? mul([...this.room, 0], this.slid) : null; },
  draw() {
    const B = this.box; if (!B) return; const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; }, key = this.tab + JSON.stringify([B.world, B.own]) + this.list().map(t => this.lit(t.id) ? 1 : 0).join(''); if (key === this.key) return; const same = this.drawn === this.tab; this.key = key; this.drawn = this.tab;
    for (const b of $('toyTabs').children) if (b.dataset.tab) b.setAttribute('aria-selected', String(b.dataset.tab === this.tab)); const box = $('toyList'), top = box.scrollTop;
    if (this.tab === 'world') {
      const row = (name, list) => { const r = el('div', 'toyRow'), b = el('div', 'toySet'); r.append(el('b', '', name)); for (const [t, id, on] of list) { const x = el('button', '', t); x.dataset.toy = id; x.setAttribute('aria-pressed', String(on)); b.append(x); } r.append(b); return r; };
      box.className = 'rows'; box.replaceChildren(...OWN_NAMES.map(k => row(OWN[k].name, [['Off', 'own:' + k, !B.own[k]], ['On', 'own:' + k, B.own[k]]])), ...WORLD_NAMES.map(k => row(WORLD[k].name, WORLD[k].is.map((t, i) => [t, `set:${k}:${i}`, B.world[k] === i]))));
    } else { box.className = ''; box.replaceChildren(...this.list().map(t => { const b = el('button', 'toy' + (this.lit(t.id) ? ' on' : '')), c = this.picture(...t.pic); b.dataset.toy = t.id; b.append(c, el('span', '', t.name)); return b; })); }
    box.scrollTop = same ? top : 0;
  },
  /* Runs with every frame of the match on a normal screen */
  tend() { put('toyOpen', 'hidden', !this.box); if (!this.shown) return; if (!this.box || app.paused || !app.match.player.alive) return this.open(false); if (this.develop() && this.fresh) { this.fresh = false; drawScene(); } this.draw(); },
  bind() {
    $('toyTabs').replaceChildren(...TOY_TABS.map(([k, name]) => { const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.dataset.tab = k; b.textContent = name; return b; }));
    $('toyTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { this.tab = b.dataset.tab; this.key = ''; this.draw(); } });
    $('toyList').addEventListener('click', e => { const b = e.target.closest('[data-toy]'); if (!b || b.getAttribute('aria-pressed') === 'true') return; this.press(b.dataset.toy); this.draw(); });
    $('toyClose').addEventListener('click', () => this.open(false)); $('toyOpen').addEventListener('click', () => this.open(!this.shown));
  },

  /* ---------------- in a headset ---------------- */
  toggle(you) { if (this.at) { this.at = null; return; } app.chart = false; const look = norm(flat(qrot(you.view(), [0, 0, 1]))), eye = you.eye(); this.at = sub(mad(add(eye, [0, -.12, 0]), look, .92), you.pos); this.look = look; this.from = [...you.pos]; this.key = ''; sound('RifleReload', null, 1.1, .4); },
  paint() {
    const B = this.box, list = this.list(), rows = 3, across = 7, each = rows * across, pages = Math.max(1, Math.ceil(list.length / each)), page = this.page % pages, some = list.slice(page * each, page * each + each), pics = some.map(t => this.picture(...t.pic)); if (!this.panel) this.panel = new Panel(1240, 800, 1.14); const said = performance.now() < this.saidTill ? this.said : '';
    this.panel.paint([this.tab, page, vr.hot, JSON.stringify([B.world, B.own]), list.map(t => this.lit(t.id) ? 1 : 0).join(''), this.stamp, said].join('|'), (c, b) => {
      b.plate(0, 0, 1240, 800, 50, '#141c3a'); b.plate(12, 12, 1216, 776, 42, '#1b2650'); TOY_TABS.forEach(([k, name], i) => b.button('tab:' + k, 32 + i * 150, 30, 142, 66, name, { size: 27, on: k === this.tab })); b.button('close', 1086, 30, 122, 66, 'Close', { size: 27, fill: '#3a477a' });
      if (this.tab === 'world') {
        OWN_NAMES.forEach((k, i) => { const x = 32 + i % 2 * 594, y = 120 + Math.floor(i / 2) * 104; b.button('own:' + k, x, y, 582, 92, `${OWN[k].name}: ${B.own[k] ? 'on' : 'off'}`, { size: 38, on: B.own[k] }); });
        WORLD_NAMES.forEach((k, i) => { const y = 344 + i * 100, W = WORLD[k], w = 850 / W.is.length; b.text(W.name, 40, y + 44, 38, '#fff'); W.is.forEach((t, n) => b.button(`set:${k}:${n}`, 350 + n * w, y, w - 12, 88, t, { size: 34, on: B.world[k] === n })); });
      } else some.forEach((t, i) => { const x = 32 + i % across * 170, y = 114 + Math.floor(i / across) * 200, on = this.lit(t.id); b.plate(x, y, 160, 190, 22, vr.hot === t.id ? '#ffe98f' : '#dbe7fb', on ? '#ffd42e' : null); if (!pics[i].busy) c.drawImage(pics[i], x + 14, y + 3, 132, 132); this.label(b, t.name, x + 80, y + 163); b.spots.push({ id: t.id, x, y, w: 160, h: 190 }); });
      if (pages > 1) b.button('more', 1000, 722, 208, 58, `More ${page + 1}/${pages}`, { size: 28 }); b.text(said || (this.tab === 'world' ? 'Point and pull the trigger' : this.tab === 'folk' || this.tab === 'cars' ? 'They show up in front of you' : 'Point and pull the trigger. X closes the toy box'), 40, 752, 28, said ? '#ffd42e' : '#c9d6f7', 'left', TEXT, 500, pages > 1 ? 940 : 1150);
    });
  },
  /* A name under a picture, on two lines if it has to be */
  label(b, name, x, y) {
    b.g.font = `700 22px ${TEXT}`; if (b.g.measureText(name).width < 150 || !name.includes(' ')) return b.text(name, x, y, 22, '#141c3a', 'center', TEXT, 700, 150);
    const w = name.split(' '), half = k => Math.max(w.slice(0, k).join(' ').length, w.slice(k).join(' ').length); let at = 1; for (let k = 2; k < w.length; k++) if (half(k) < half(at)) at = k; b.text(w.slice(0, at).join(' '), x, y - 11, 21, '#141c3a', 'center', TEXT, 700, 150); b.text(w.slice(at).join(' '), x, y + 11, 21, '#141c3a', 'center', TEXT, 700, 150);
  },
  /* Shows it in front of you and lets either hand point at it, just like the backpack */
  board(you, S, at, turn) {
    if (!this.box) { this.at = null; return; } for (const pad of vr.pads) if (this.at) pad.hush = true; if (!this.at) return; if (!you.alive || len(sub(you.pos, this.from)) > 3.5) { this.at = null; return; }
    const p0 = add(you.pos, this.at), V = vr; if (this.panel) this.panel.put(p0, qlook(this.look)); let shown = null; if (this.panel) V.pads.forEach((pad, k) => { const p = at(pad.p), d = qrot(qmul(turn, pad.q), [0, 0, 1]), a = this.panel.aim(p, d); if (pad.trigger > .3 && a) this.lead = k; if (a && (!shown || k === this.lead)) shown = { k, p, d, a }; });
    const was = V.hot; V.hot = shown && shown.a.spot ? shown.a.spot.id : null; if (shown) { const { k, p, d, a } = shown; S.lines.push({ a: mad(p, d, .06), b: mad(p, d, a.t), c: a.spot ? [1, .83, .18] : [.8, .9, 1], a0: .9, a1: .9, w: .006 }); S.dots.push({ p: mad(p, d, a.t - .01), size: .02, c: [1, 1, 1], a: 1, glow: 0 }); if (V.hot && V.hot !== was) V.tick(k); }
    V.pads.forEach((pad, k) => { const on = pad.trigger > .55, press = on && !pad.pull; pad.pull = on; if (press && shown && shown.k === k && V.hot) { V.tick(k); const [w, x] = V.hot.split(':'); if (w === 'close') this.at = null; else if (w === 'tab') { this.tab = x; this.page = 0; } else if (w === 'more') this.page++; else this.press(V.hot); } });
    if (!this.at) return; this.develop(); this.paint(); this.panel.put(p0, qlook(this.look)); S.panels.push(this.panel.scene());
  }
};
