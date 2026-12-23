'use strict';
/* What's inside the golden crates: a rocket launcher you can jump with, a grapple gun, a disco blaster that makes everybody dance, and a squeaky hammer the size of a door. */
const LEGENDS = ['Rocket', 'Hook', 'Disco', 'Hammer'];
const BANG = { reach: 7.5, damage: 104, self: 14, lift: 12.5 };          // rockets
const GROOVE = { reach: 6.8, seconds: 3.3 };                             // disco balls
const HOOK = { reach: 80, out: 95, pull: 25, most: 4.5, damage: 14 };    // the grapple
const SWING = { wait: .15 };                                             // how long after a click the hammer lands
const DANCES = ['wobble', 'chicken', 'robot', 'windmill'];

/* Everybody in here either belongs to you or doesn't. Works for the giant too. */
const foes = (match, squad) => match.giant && match.giant.up ? [...match.fighters.filter(f => f.squad !== squad), match.giant] : match.fighters.filter(f => f.squad !== squad);

class Legends {
  constructor(match) { this.m = match; this.balls = []; this.swings = []; }

  /* ---------------- rockets and glitter balls ----------------
     Both fly through the same list as grenades, so friends see them too. */
  rocket(g, from, dir, who) { this.shoot('rocket', from, dir, who, 34, who.isPlayer ? .3 : 4); sound('thoomp', from, .9 + Math.random() * .15, 1.4); const m = this.m; m.show.lamps.flash(from, [5, 2.6, .9], 14, .18); for (let k = 0; k < 16; k++) m.dots.push({ p: add(from, mul(dir, -.9)), v: add(mul(dir, -4 - Math.random() * 6), [(Math.random() - .5) * 3, Math.random() * 1.5, (Math.random() - .5) * 3]), life: .5 + Math.random() * .5, age: 0, size: .3 + Math.random() * .5, c: k % 3 ? [.86, .86, .88] : [1, .7, .3], glow: k % 3 ? 0 : 1, g: -.6 }); }
  disco(g, from, dir, who) { this.shoot('glitter', from, dir, who, 27, who.isPlayer ? .3 : 3.5); sound('bless', from, 1.7, .5); sound('whoosh', from, 1.4, .7); this.m.show.lamps.flash(from, [3, 1, 4], 10, .2); }
  shoot(type, from, dir, who, speed, miss) { const d = qrot(qmul(qlook(dir), qeuler((Math.random() - .5) * miss, (Math.random() - .5) * miss, 0)), [0, 0, 1]); this.m.tricks.toss(type, from, mul(d, speed), who); }
  /* One step of flight. False when it has gone off. */
  fly(n, dt) {
    const m = this.m, l = len(n.vel) * dt, d = norm(n.vel); n.age += dt; n.spin += 500 * dt; let best = l + .1, hit = null; const w = castWorld(n.pos, d, best); if (w) { best = w.t; hit = w.n; }
    for (const f of targets(m, n.owner)) if (f.alive) { const h = f.cast(n.pos, d, best); if (h) { best = h.t; hit = mul(d, -1); } }
    if (hit) { n.pos = mad(n.pos, d, Math.max(0, best - .12)); this[n.type === 'rocket' ? 'bang' : 'party'](n); return false; } n.pos = mad(n.pos, d, l); if (n.type === 'glitter') n.vel[1] -= 5 * dt;
    if (n.type === 'rocket') { for (let k = 0; k < 2; k++) m.dots.push({ p: mad(n.pos, d, -.5 - k * l * .5), v: [(Math.random() - .5) * .8, .3, (Math.random() - .5) * .8], life: .7 + Math.random() * .5, age: 0, size: .28 + Math.random() * .3, c: [.88, .87, .9], g: -.5 }); m.dots.push({ p: mad(n.pos, d, -.55), v: mul(d, 20), life: .05, age: 0, size: .5, c: [1, .7, .25], glow: 1 }); if (m.now > (n.hum || 0)) { n.hum = m.now + .16; sound('spray', n.pos, .6, .5); } }
    else m.dots.push({ p: add(n.pos, [(Math.random() - .5) * .4, (Math.random() - .5) * .4, (Math.random() - .5) * .4]), v: [0, .4, 0], life: .5, age: 0, size: .12, c: hueOf(m.now * 2 + Math.random() * .3), glow: 1 });
    return n.age < 4 && n.pos[1] > SEA - 2;
  }
  /* Boom. Your own rocket barely hurts you, but it does throw you a long way. */
  bang(n) {
    const m = this.m, p = n.pos, own = n.owner; sound('cannon', p, .75, 2); sound('Shotgun2', p, .42, 1.6); m.noise = { p, at: m.now }; m.shake(p, 1.3); m.show.word('boom', p, 2.4); m.show.lamps.flash(add(p, [0, 1, 0]), [9, 4.6, 1.5], 26, .7); m.toys.blast(p, 5.8, 13); m.blasts.push({ p, age: 0, r: BANG.reach });
    for (let k = 0; k < 60; k++) { const v = norm([Math.random() - .5, Math.random() * .9 - .1, Math.random() - .5]); m.dots.push({ p: mad(p, v, .4), v: mul(v, 4 + Math.random() * 12), life: .4 + Math.random() * .7, age: 0, size: .35 + Math.random() * .9, c: pick([[1, .75, .25], [1, .45, .15], [.3, .28, .32], [1, .95, .65]]), glow: k % 3 ? 1 : 0, g: 1.5 }); }
    for (const f of m.fighters) {
      if (!f.alive || f.how === 6) continue; const q = f.aimPoint(), d = sub(q, p), l = len(d); if (l > BANG.reach || castWorld(add(p, [0, .3, 0]), norm(add(d, [0, -.3, 0])), l - .6)) continue; const k = 1 - l / BANG.reach, foe = harms(m, own, f), out = norm(flat(add(d, [1e-3, 0, 0])));
      if (m.hosting && (foe || f === own)) m.hurt(f, (foe ? BANG.damage * (own.human ? 1 : .62) : BANG.self) * k, q, mul(norm(add(d, [0, .8, 0])), 40 * k), 1, own); if (!f.alive) { hurl(f, add(mul(out, 9 * k + 3), [0, 8 * k + 4, 0])); continue; }
      if (f === own || (foe && k > .45)) hurl(f, add(mul(out, (f === own ? 9 : 10) * k + 1.5), [0, BANG.lift * (.45 + k * .6), 0])); else if (f.flop && foe) f.flop(.8 + k * .6, mul(norm(add(d, [0, l * .5 + .6, 0])), 80 * k + 15));
    }
    if (m.giant) m.giant.blast(p, BANG.reach + 2, 150, own);
  }
  /* The ball opens up, floats, and nobody near it can stop dancing. */
  party(n) {
    const m = this.m, g = floorAt(n.pos[0], n.pos[2], n.pos[1] + .6), p = [n.pos[0], Math.max(g + .1, n.pos[1] - 1), n.pos[2]]; this.balls.push({ p, age: 0, spin: Math.random() * 360 }); sound('disco', p, 1, 1.5); sound('disco', p, 1.2, 1.2, 1.25); sound('disco', p, .85, 1.3, 2.4); m.show.word('dance', add(p, [0, 1.6, 0]), 1.6); m.show.lamps.flash(add(p, [0, 1.4, 0]), [5, 2, 6], 18, .5);
    for (const f of m.fighters) { if (!f.alive || f.squad === n.owner.squad || !f.landed || f.ride) continue; const q = f.aimPoint(), d = sub(q, add(p, [0, 1, 0])), l = len(d); if (l < GROOVE.reach && !castWorld(add(p, [0, 1.2, 0]), norm(d), l - .5)) groove(f, m, GROOVE.seconds); }
  }

  /* ---------------- hammers, pans, shields and swords ---------------- */
  lob(g, from, dir, who) { this.m.tricks.toss('pop', from, add(mul(qrot(qmul(qlook(dir), qeuler((Math.random() - .5) * (who.isPlayer ? 1 : 5), (Math.random() - .5) * (who.isPlayer ? 1 : 5), 0)), [0, 0, 1]), 25), [0, 2.6, 0]), who); sound('thoomp', from, 1.1 + Math.random() * .2, 1.2); this.m.show.lamps.flash(from, [3, 1.8, .7], 7, .1); for (let k = 0; k < 6; k++) this.m.dots.push({ p: [...from], v: add(mul(dir, 1 + Math.random() * 3), [(Math.random() - .5) * 1.5, Math.random(), (Math.random() - .5) * 1.5]), life: .5, age: 0, size: .16 + Math.random() * .2, c: [.86, .86, .88], g: -.5 }); }
  swing(g, from, dir, who, show) { if (who.isPlayer && vr.on) return; const off = who.off === g, D = who.double; this.swings.push({ who, g, show, at: this.m.now + SWING.wait }); if (off) who.swing2 = this.m.now; else who.swing = this.m.now; if (D) { D.swing = who.swing; D.swing2 = who.swing2; } sound('whoosh', from, g.melee.wide ? .62 : g.gold ? .75 : 1.05, 1); if (who.flop && !who.isPlayer) { const u = [0, 1, 0], H = off ? HAND_L : HAND_R; who.v[H] = add(who.v[H], add(mul(dir, 9), mul(u, g.melee.bash ? 0 : 8))); } }
  /* Whoever is in front gets it. real: swung by hand in a headset, which hits whatever it touches, harder the faster it's going. */
  smack(who, g, at, dir, real, show, power = 1) {
    const m = this.m, W = g.melee, hits = new Map(), mine = who.aimPoint(), f_ = norm(flat(dir)); let any = false;
    if (!show) for (const f of targets(m, who)) {
      if (!f.alive || !f.landed) continue; const big = f.big, q = big ? f.nearest(real ? at : mine) : f.aimPoint(), d = sub(q, real ? at : mine), l = len(d); if (l > (real ? W.r + .42 : W.reach) + (big ? 1.4 : 0) || (!real && l > .8 && dot(norm(flat(d)), f_) < (W.wide ? -.1 : .25)) || (!real && !big && castWorld(mine, norm(d), l - .4))) continue;
      if (!big && f.gun && [f.gun, f.off].some(o => o && o.guard && o.type === 'Shield') && dot(norm(flat(d)), [Math.sin(f.yaw), 0, Math.cos(f.yaw)]) < -.35 && !g.gold) { sound('clang', q, .8, 1); m.show.word('clang', q, 1.2); if (!f.puppet && f.flop) f.stumble ? f.stumble(.9) : 0; f.shove && f.isPlayer ? f.shove = mad(f.shove, f_, 4) : 0; continue; } // right on the shield
      hits.set(f, { amount: W.damage * power * (who.human ? 1 : .55) * (big ? 1.5 : 1), push: add(mul(f_, g.gold ? 60 : 34 * power), [0, g.gold ? 26 : 12, 0]), part: 1, along: .5, at: q }); any = true;
    }
    const front = real ? at : add(mine, mul(f_, 1.5)), car = m.cars.near(front, .6); if (car && !show) { car.hurt(W.damage * .9 * power, who); if (car.mine) { car.awake = 1.2; car.v = add(car.v, mul(f_, (g.gold ? 9 : 3) * (car.kind === 'truck' ? .5 : 1))); car.rollV += (Math.random() - .5) * 4; } sound('clang', front, .7, .9); }
    if (g.gold) { m.toys.blast(add(front, [0, .1, 0]), real ? .9 : 1.7, 12); if (!real) { const floor = floorAt(front[0], front[2], front[1] + .5); if (Math.abs(floor - front[1]) < 2.2) for (let k = 0; k < 12; k++) { const a = Math.random() * TAU; m.dots.push({ p: [front[0], floor + .1, front[2]], v: [Math.cos(a) * 4, 1 + Math.random(), Math.sin(a) * 4], life: .45, age: 0, size: .32, c: [.84, .8, .7], g: 2 }); } sound('thud', front, .8, .8); m.shake(front, .3); } }
    else if (!show && !real) { const h = castWorld(mine, norm(dir), W.reach * .8); if (h && h.b && h.b.panel) m.toys.chip(h.b.panel, W.damage * 1.3 * power, mad(mine, norm(dir), h.t), norm(dir)); }
    if (g.once && !show && (any || car || (!real && castWorld(mine, norm(dir), W.reach * .75)))) { m.tricks.toss('rocket', add(any ? [...hits.values()][0].at : front, [0, .25, 0]), mul(norm(dir), 3), who); const k = m.guns.indexOf(g); g.drop([0, 0, 0]); if (k >= 0) m.guns.splice(k, 1); if (who.isPlayer) { m.say('Worth it!', 1.6); if (vr.on) vr.pads.forEach((_, h) => vr.pulse(h, 200, 1)); } }
    if (!any) return false; sound(W.noise, front, .9 + Math.random() * .25, 1.5); sound('knock', front, .5, 1.1); m.show.word(W.word, add(front, [0, .3, 0]), 1.2 + power * .5); m.show.lamps.flash(front, [3, 2.6, 1.2], 8, .15); if (who.isPlayer) { if (!m.online) m.show.freeze = .05; render.punch = 1; buzz(120, 1); }
    m.land(hits, { trips: W.wide || W.bash ? .85 : .5, takes: W.takes, hurls: g.gold ? W.throws : 0, gold: g.gold }, who); for (const [f] of hits) if (!g.gold && f.alive && !f.big && !f.puppet) { const v = add(mul(f_, W.throws * power), [0, W.bash ? 4 : 2.5, 0]); if (f.isPlayer) f.shove = add(f.shove, mul(flat(v), 1.4)); else f.vel = add(f.vel, flat(v)); } return true;
  }

  update(dt) {
    const m = this.m, now = m.now; for (const s of this.swings) if (now >= s.at && !s.done) { s.done = true; if (s.who.alive && (s.who.gun === s.g || s.who.off === s.g)) this.smack(s.who, s.g, null, s.who.isPlayer ? qrot(s.who.view(), [0, 0, 1]) : [Math.sin(s.who.yaw), 0, Math.cos(s.who.yaw)], false, s.show); } this.swings = this.swings.filter(s => !s.done);
    for (const b of this.balls) { b.age += dt; b.spin += 95 * dt; if (Math.random() < dt * 40) { const a = Math.random() * TAU, r = Math.random() * GROOVE.reach; m.dots.push({ p: add(b.p, [Math.cos(a) * r, .1, Math.sin(a) * r]), v: [0, 1 + Math.random(), 0], life: .8, age: 0, size: .13, c: hueOf(Math.random()), glow: 1 }); } } this.balls = this.balls.filter(b => b.age < GROOVE.seconds + .5);
  }
  scene(out, eye) {
    const t = app.time, M = meshes.items;
    for (const b of this.balls) {
      const up = smoothStep(0, 1, b.age / .35), gone = sat((GROOVE.seconds + .5 - b.age) / .4), s = 1.5 * up * gone, p = add(b.p, [0, .6 + 2.7 * up, 0]); out.solids.push({ mesh: M.mirrorBall, m: m4(p, qeuler(0, b.spin, 0), s) }); out.lines.push({ a: p, b: add(p, [0, 9, 0]), c: [.85, .85, .95], a0: .7 * gone, a1: 0, w: .03 });
      for (let k = 0; k < 14; k++) { const a = (k / 14 * 360 + b.spin * (k % 2 ? 1 : -.7)) * DEG, e = (-52 + (k * 37 % 60)) * DEG, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], h = castWorld(p, d, 11), far = h ? h.t : 11, c = hueOf(k / 14 + t * .15); out.lines.push({ a: mad(p, d, .5), b: mad(p, d, far), c, a0: .75 * gone, a1: .22 * gone, w: .17, tube: true }); if (h) out.dots.push({ p: mad(p, d, far - .06), size: .55, c, a: .8 * gone, glow: 1 }); }
      for (const k of [0, 1]) { const a = t * 3.1 + k * Math.PI; out.lights.push({ p: add(b.p, [Math.cos(a) * 2.4, 1.7, Math.sin(a) * 2.4]), r: 11, c: mul(hueOf(t * .8 + k * .5), 1.5 * gone) }); }
    }
  }
}
/* A colour round the rainbow. h: 0 to 1. */
const hueOf = h => [0, 1 / 3, 2 / 3].map(o => clamp(Math.abs(((h + o) % 1 + 1) % 1 * 6 - 3) - 1, .08, 1));
/* Throw somebody through the air. */
function hurl(f, v) { if (f.isPlayer) { if (f.alive && !f.ride && !(f.trying && f.trying.scene)) { f.landed = true; f.fling(v); } return; } if (f.puppet && f.alive) { f.flop(1, mul(v, 6)); return; } for (const q of f.v) for (let k = 0; k < 3; k++) q[k] = q[k] * .3 + v[k] * (.85 + Math.random() * .3); if (f.alive && !f.ride) f.fling(v); }
/* Nobody can shoot or walk while the music's on. */
function groove(f, m, seconds) { if (has(f, 'skin')) seconds *= .5; f.groove = m.now + seconds; f.step_ = DANCES[(f.idx + f.kills) % DANCES.length]; f.target = null; if (f.isPlayer) { if (f.double) f.double.step_ = f.step_; buzz(200, .6); } }
const grooving = (f, m) => !!f && f.groove > m.now;

/* ---------------- how they look ---------------- */
const ROCKET_ART = [['cyl', [0, 0, 0], [.2, .56, .2], 'white', [90, 0, 0]], ['cone', [0, 0, .42], [.21, .3, .21], 'boxRed', [90, 0, 0]], ['cyl', [0, 0, -.24], [.215, .09, .215], 'boxRed', [90, 0, 0]], ['cyl', [0, 0, -.32], [.15, .1, .15], 'ink', [90, 0, 0]], ...[0, 90, 180, 270].map(a => ['box', [Math.sin(a * DEG) * .15, Math.cos(a * DEG) * .15, -.22], [.02, .16, .2], 'boxRed', [0, 0, -a]]), ...[-1, 1].flatMap(s => [['ball', [s * .075, .085, .19], [.1, .1, .1], 'eyeWhite'], ['ball', [s * .085, .1, .225], [.05, .05, .05], 'pupil']]), ['box', [0, -.03, .245], [.12, .02, .1], 'ink']];
const mirror = (r, y = 0, z = 0) => { const list = []; for (let j = 0; j < 7; j++) { const th = (j + .5) / 7 * Math.PI, n = Math.max(4, Math.round(12 * Math.sin(th))); for (let k = 0; k < n; k++) { const ph = k / n * 360 + j * 11; list.push(['box', [Math.sin(ph * DEG) * Math.sin(th) * r, y + Math.cos(th) * r, z + Math.cos(ph * DEG) * Math.sin(th) * r], [r * .46, r * .4, r * .1], ['mirrorA', 'mirrorB', 'mirrorC', 'mirrorD'][(k * 7 + j * 3) % 4], [th / DEG - 90, ph, 0]]); } } list.push(['ball', [0, y, z], [r * 1.9, r * 1.9, r * 1.9], 'ink']); return list; };
Object.assign(PAINT, { mirrorA: [.92, .94, 1], mirrorB: [.62, .66, .78], mirrorC: [1.5, 1.45, 1.7], mirrorD: [.8, .74, .95], squeaky: [.96, .22, .25], squeakyEnd: [1, .86, .25] });
const MIRROR_ART = [...mirror(.5), ['cyl', [0, .54, 0], [.12, .12, .12], 'steel']], GLITTER_ART = mirror(.16);
NADES.rocket.art = ROCKET_ART; NADES.glitter.art = GLITTER_ART;
Object.assign(GUN_ART, {
  Rocket: [['box', [0, 0, -.01], [.045, .13, .06], 'ink', [14, 0, 0]], ['cyl', [0, .13, .08], [.2, 1.02, .2], 'boxGreen', [90, 0, 0]], ['cyl', [0, .13, .52], [.25, .12, .25], 'gold', [90, 0, 0]], ['cyl', [0, .13, .585], [.17, .02, .17], 'black', [90, 0, 0]], ['cone', [0, .13, -.52], [.32, .26, .32], 'gold', [90, 0, 0]], ['cyl', [0, .13, .28], [.212, .1, .212], 'cream', [90, 0, 0]], ['cyl', [0, .13, -.12], [.212, .1, .212], 'cream', [90, 0, 0]], ['box', [0, .02, .3], [.04, .14, .05], 'ink'], ['box', [-.12, .2, .12], [.05, .09, .16], 'ink'], ['cyl', [-.12, .2, .21], [.06, .02, .06], 'glowPad', [90, 0, 0]], ...[-1, 1].flatMap(s => [['ball', [s * .1, .19, .47], [.1, .1, .1], 'eyeWhite'], ['ball', [s * .115, .2, .505], [.05, .05, .05], 'pupil']])],
  Hook: [['box', [0, 0, -.01], [.042, .13, .06], 'ink', [14, 0, 0]], ['box', [0, .1, .08], [.09, .1, .34], 'teal'], ['cyl', [0, .1, .06], [.2, .12, .2], 'gold', [0, 0, 90]], ['cyl', [0, .1, .06], [.15, .135, .15], 'cream', [0, 0, 90]], ['cyl', [0, .11, .3], [.075, .2, .075], 'steel', [90, 0, 0]], ['cyl', [0, .11, .4], [.11, .05, .11], 'gold', [90, 0, 0]], ['ball', [0, .11, .44], [.06, .06, .06], 'glowPad'], ...[0, 120, 240].map(a => ['box', [Math.sin(a * DEG) * .05, .11 + Math.cos(a * DEG) * .05, .485], [.018, .03, .13], 'steel', [Math.cos(a * DEG) * -26, Math.sin(a * DEG) * 26, 0]])],
  Disco: [['box', [0, 0, -.01], [.045, .13, .06], 'cream', [14, 0, 0]], ['cyl', [0, .12, .06], [.17, .4, .17], 'purple', [90, 0, 0]], ...['neonPink', 'gold', 'neonBlue', 'neonGreen'].map((c, k) => ['cyl', [0, .12, -.06 + k * .075], [.182, .028, .182], c, [90, 0, 0]]), ['cone', [0, .12, .32], [.36, .22, .36], 'gold', [-90, 0, 0]], ...mirror(.13, .12, .4), ['box', [0, .02, .2], [.04, .1, .05], 'cream']],
  Hammer: [['cyl', [0, .32, 0], [.05, 1.12, .05], 'squeakyEnd'], ['cyl', [0, -.2, 0], [.07, .1, .07], 'boxBlue'], ['cyl', [0, .05, 0], [.062, .22, .062], 'boxBlue'], ['cyl', [0, 1.04, 0], [.46, .5, .46], 'squeaky', [90, 0, 0]], ...[-1, 1].flatMap(s => [.3, .37, .44].map((z, k) => ['cyl', [0, 1.04, s * z], [k % 2 ? .5 : .44, .07, k % 2 ? .5 : .44], 'squeakyEnd', [90, 0, 0]])), ...[-1, 1].map(s => ['cyl', [0, 1.04, s * .49], [.5, .05, .5], 'cream', [90, 0, 0]]), ['ball', [-.1, 1.2, .1], [.14, .14, .14], 'eyeWhite'], ['ball', [-.13, 1.22, .13], [.07, .07, .07], 'pupil'], ['ball', [.1, 1.2, .1], [.14, .14, .14], 'eyeWhite'], ['ball', [.13, 1.22, .13], [.07, .07, .07], 'pupil']]
});
