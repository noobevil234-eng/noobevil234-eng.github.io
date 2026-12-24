'use strict';
/* You. On a normal screen you see your own floppy wobbler from behind the shoulder, or through its eyes if you'd rather.
   In a headset you're inside it. Walking, gliding, tripping over, and whatever is in each hand. */
const GLIDE = { height: 118, fall: 8, speed: 14, from: [0, -62] }; // from: you start south of the middle, looking north at the Spire and the mountains
const WALK = 3.5, SPRINT = 5.5;

/* Says something the first time only */
const match_say = (you, what) => { const m = app.match; if (m) m.tip(what, what === 'back' ? (input.touch ? 'Your other gun is on your back. Tap \u21C5 to swap' : 'Your other gun is on your back. Press T to swap') : vr.on ? 'Hold it over your right shoulder and let go to hang it on your back' : input.touch ? 'Tap Back to hang your gun on your back' : 'Press T to hang your gun on your back', 3.5); };
class Player {
  constructor() {
    Object.assign(this, { name: 'You', isPlayer: true, human: true, squad: 0, team: BLUE, health: 100, alive: true, kills: 0, shots: 0, landed: false, rise: false, slide: 0, ride: null, how: 1, offer: null, bounced: 0, pos: [GLIDE.from[0], GLIDE.height, GLIDE.from[1]], vel: [0, 0, 0], yaw: 0, pitch: .42, fallSpeed: 0, bob: 0, sink: 0, gun: null, off: null, quiet: 99, look: store.wearing(),
      recoil: new Recoil(), recoil2: new Recoil(), body: new Body(), shove: [0, 0, 0], sprint: 0, glide: 1, bones: null, hands: null, head: null, hold: [0, 0], down: 0, sure: 6, double: null, boomed: 3, gone: false, climb: null, heave: null, breath: CLIMB.breath, aiming: false, zoomed: 1, ask: null, swapAt: 0, floats: false, cried: null });
    giveKit(this); this.pack = new Backpack(this);
  }
  /* Watching yourself from outside? */
  get third() { return !vr.on && app.third; }
  /* Looking down a scope? */
  get scoped() { return !vr.on && this.aiming && !!this.gun && this.gun.sights.length > 0 && this.peeped > .55; }
  /* Where you're looking. In the headset that's your real head, turned by the stick. */
  view() {
    const turn = qaxis([0, 1, 0], this.yaw); if (vr.on) return qmul(turn, vr.head.q);
    return qmul(turn, qmul(qaxis([1, 0, 0], this.pitch - this.recoil.view[0] * DEG * (this.third ? .55 : 1) / Math.max(.8, this.zoomed)), qaxis([0, 0, 1], this.third ? 0 : this.sink * .35)));
  }
  eye() { const z = sizeOf(this); return vr.on ? [this.pos[0], this.pos[1] + vr.head.p[1] * z, this.pos[2]] : [this.pos[0], this.pos[1] + mix(1.65, .3, this.sink) * z, this.pos[2]]; }
  aimPoint() { return this.third && this.down > 0 && this.double ? this.double.aimPoint() : [this.pos[0], this.eye()[1] - .35 * sizeOf(this), this.pos[2]]; }
  /* The camera on a normal screen: over your shoulder, or in your head. */
  cam() {
    const q = this.view(); if (!this.third || this.scoped) { const p = this.eye(), up = this.scoped && this.gun.lift; if (up) { const roof = castWorld(p, [0, 1, 0], up + .15); p[1] += roof ? Math.max(0, roof.t - .15) : up; } return { p, q, far: 0 }; } // a periscope looks from higher up
    const { from, dir } = this.boom(q); return { p: mad(from, dir, this.boomed), q, far: this.boomed };
  }
  get flat() { return !this.alive && this.last === 'squash'; } // squashed: look at it from above, or all you'd see is pillar
  boom(q) { const out = qrot(q, this.flat ? [0, 7, -11] : this.ride ? (this.ride.whale ? [0, 1.9, -7.4] : this.ride.cannon ? [0, 1.5, -6.6] : this.ride.car ? [0, 1.5, this.ride.car.kind === 'truck' ? -9.4 : this.ride.car.C.bike ? -5.6 : -7.4] : [1.5, .5, -5.6]) : !this.landed ? [0, 1.2, -6.2] : screen_.tall ? [.5, .36, -3.4] : [.82, .4, -3.5]), l = len(out); return { from: add(this.pos, [0, (this.landed || this.how === 6 ? 1.6 - this.sink * .6 : 1.2) * (this.ride ? 1 : sizeOf(this)), 0]), dir: mul(out, 1 / l), l }; }

  update(match, now, dt) {
    this.quiet += dt; this.recoil.step(dt); this.recoil2.step(dt); this.sure -= dt;
    if (this.trying && this.trying.scene) return;    // away on the second-chance course
    this.down = Math.max(0, this.down - dt); const low = !this.alive ? 1 : this.down > 0 && !vr.on ? .8 : 0; this.sink = moveTo(this.sink, low, dt * (low && this.alive ? 6 : 2.4));
    if (!this.alive && !vr.on) { // fall over, and look at whoever did it
      if (this.killer) { const d = sub(this.killer.aimPoint(), this.eye()), k = 1 - Math.exp(-3 * dt); this.yaw += angleDelta(this.yaw, Math.atan2(d[0], d[2])) * k; this.pitch += (-Math.atan2(d[1], hyp(d[0], d[2])) - this.pitch) * k; }
      this.holdThings(match, now, dt); this.follow(dt); return;
    }
    this.floats = false; if (this.pos[1] < SEA - 1 && this.alive && !this.ride) this.splash(match);
    if (grooving(this, match)) { input.moveX = input.moveY = 0; input.jump = input.run = input.fire = false; this.rope = null; }
    if (this.alive) { tendKit(this, match, dt); this.pressRunes(match); } { const g = this.gun, can = !!g && !g.legend && !vr.on && this.how !== 6 && this.down <= 0 && !g.ready && !(this.ride && !this.ride.car); if (!can) input.aim = false; this.aiming = can && input.aim; const ease_ = 1 - Math.exp(-13 * dt), S = this.aiming && g.sights.length > 0; this.peeped = mix(this.peeped || 0, S ? 1 : 0, ease_); this.zoomed = mix(this.zoomed, this.aiming ? S ? g.closeUp : 1.3 : 1, ease_); if (S && this.peeped > .995) this.zoomed = g.closeUp; }
    this.move(dt, match); this.how = this.ride ? (this.ride.whale ? 6 : this.ride.cannon ? 5 : this.ride.car ? 8 : 4) : this.climb || this.heave ? 7 : !this.landed ? (this.rise ? 2 : 1) : this.slide ? 3 : 0;
    if (this.alive) { this.gather(match); this.look4(match); if (vr.on) { vr.grab(this, match, now); vr.punch(this, match, now); vr.hammer(this, match, now); } else if (this.down <= 0) this.pickUp(match); }
    this.holdThings(match, now, dt); this.follow(dt);
    if (this.alive && this.down <= 0 && (this.how < 5 || this.how === 8 || (this.how === 7 && vr.on)) && !grooving(this, match)) { if (this.gun) this.shoot(match, now, dt); else if (!vr.on) this.box(match, now); if (vr.on) vr.throwing(this, match); else if (input.nade) this.toss(match); }
    input.nade = false;
  }
  /* The camera swings in when something is behind you, and drifts back out. */
  follow(dt) { if (!this.third) return; const { from, dir, l } = this.boom(this.view()), h = this.flat ? null : castWorld(from, dir, l + .3), most = h ? Math.max(.6, h.t - .32) : l; this.boomed = most < this.boomed ? most : mix(this.boomed, most, 1 - Math.exp(-5 * dt)); }

  /* Walking, jumping, falling, gliding, sliding down snow, and being thrown about. */
  move(dt, match) {
    if (vr.on) vr.walk(this); else { const k = 1 / Math.max(.8, this.zoomed) ** .85; this.looked = Math.abs(input.lookX) + Math.abs(input.lookY); this.yaw += input.lookX * k * (cursed(this, 'turn') ? -1 : 1); this.pitch = clamp(this.pitch + input.lookY * k, -1.45, this.third ? 1.2 : 1.45); }
    input.lookX = input.lookY = 0; if (this.ride) return this.riding(dt, match); if (this.rope && match) this.reel(dt, match);
    if (this.down > 0 && this.third && this.double) { // floppy: you go where your body goes
      const D = this.double, h = D.root, floor = floorAt(h[0], h[2], h[1] + .3); this.pos = [h[0], Math.max(floor, h[1] - .99), h[2]]; this.vel = [0, 0, 0]; this.shove = [0, 0, 0]; this.fallSpeed = Math.min(0, D.v[HIP][1]); this.sprint = 0; this.slide = 0; return;
    }
    const now = match ? match.now : 0, dash = this.dashing > now, leaps = has(this, 'jump'), heavy = cursed(this, 'heavy'), wing = has(this, 'air'), m = this.down > 0 ? 0 : Math.min(1, hyp(input.moveX, input.moveY)), look = qrot(this.view(), [0, 0, 1]), yaw = vr.on ? Math.atan2(look[0], look[2]) : this.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
    let y = this.pos[1]; const deep = floorAt(this.pos[0], this.pos[2], y + .42) < SEA - .3 && y < SEA + .2, hill = this.landed && this.fallSpeed <= 0 ? hillAt(this.pos) : null, wish = [input.moveY * s + input.moveX * c, 0, input.moveY * c - input.moveX * s];
    const speed = !this.landed ? GLIDE.speed : (input.run ? SPRINT : WALK) * (deep ? .6 : 1) * (has(this, 'speed') ? 1.45 : 1) * (heavy ? .66 : 1) * (this.gun && this.gun.weighs && !this.stowed ? this.gun.weighs : 1) * (this.aiming ? .7 : 1), ease = !this.landed ? 1 - Math.exp(-(wing || this.jets > .2 ? 4 : this.rise ? .3 : 1.6) * dt) : cursed(this, 'slip') ? 1 - Math.exp(-1.2 * dt) : this.bounced ? 1 - Math.exp(-(wing ? 6 : 1.5) * dt) : this.third ? 1 - Math.exp(-13 * dt) : 1;
    const go = this.down > 0 ? 0 : speed * (!this.landed && wing ? 1.35 : 1), jet = !!match && !!match.box && match.box.own.jet && input.jump && this.down <= 0; if (!input.jump) this.jets = 0;
    if (match && !vr.on && climbStep(this, wish, m, dt, match)) { this.shove = mul(this.shove, Math.exp(-6 * dt)); this.sprint = 0; return; } if (vr.on && this.heave) { climbStep(this, wish, 0, dt, match); return; } if (vr.on && match && vr.climbing(this, match, dt)) { this.sprint = 0; return; }
    if (match && !dash) this.slip(hill, wish, m, dt); if (!this.slide) this.vel = mix3(this.vel, mul(wish, go), ease); this.vel[1] = 0;
    if (hill && !this.slide && hill.s > CLIFF) { const k = this.vel[0] * hill.x + this.vel[2] * hill.z, back = 1.5 + (hill.s - CLIFF) * 4; this.vel[0] -= hill.x * (Math.max(0, k) + back); this.vel[2] -= hill.z * (Math.max(0, k) + back); } // too steep: back down you go
    if (dash) { this.vel = [this.dashTo[0] * DASH.speed, 0, this.dashTo[2] * DASH.speed]; this.fallSpeed = this.dashTo[1] > .05 || !this.landed ? this.dashTo[1] * DASH.speed * .7 : this.fallSpeed; this.dashing_ = true; if (match) dashHits(this, match); } else if (this.dashing_) { this.dashing_ = false; this.vel = mul(this.vel, .5); this.bounced = .5; if (!this.landed) this.rise = this.fallSpeed > 0; }
    this.shove = mul(this.shove, Math.exp(-6 * dt)); this.sprint = mix(this.sprint, input.run && m > .5 && this.landed && !input.fire && !this.slide ? 1 : 0, 1 - Math.exp(-9 * dt)); this.glide = mix(this.glide, this.landed ? 0 : 1, 1 - Math.exp(-7 * dt));
    const belt = this.landed && this.fallSpeed <= 0 ? beltAt(this.pos) : null; if (belt) { this.pos[0] += belt[0] * dt; this.pos[2] += belt[2] * dt; }
    this.pos[0] += (this.vel[0] + this.shove[0]) * dt; this.pos[2] += (this.vel[2] + this.shove[2]) * dt;
    const px = this.pos[0], pz = this.pos[2]; pushOut(this.pos, .27, y + .4, y + 1.75); const bump = hyp(this.pos[0] - px, this.pos[2] - pz), fast = hyp(this.vel[0], this.vel[2]); let through = false; if (match && bumped.panel && bump > fast * dt * .45) { through = match.toys.crash(this, bumped.panel, this.vel); if (through) { this.pos[0] = px; this.pos[2] = pz; } } if (match) match.tricks.hold(this, this.pos);
    if (match && !through && bump > fast * dt * .8 && bump < .5 && (this.slide ? fast > 7 : input.run && m > .9) && this.landed && this.sure < 0) { this.flop(.55, add(mul(norm(flat(this.vel)), -60), [0, 34, 0])); this.slide = 0; } // ran flat out into a wall
    if (bumped.deep && match) { if ((this.sunk = (this.sunk || 0) + dt) > .35) { this.sunk = 0; y = this.pos[1] = floorAt(this.pos[0], this.pos[2], y + 5) + .02; } } else this.sunk = 0; // ended up inside a wall: pop out on top
    const floor = floorAt(this.pos[0], this.pos[2], y + .42), pad = this.fallSpeed <= 0 && y - floor < .3 && match ? padAt([this.pos[0], floor, this.pos[2]]) : null; if (pad) return this.launch(pad, match);
    const down = this.fallSpeed <= 0 && y - floor < (this.landed ? .35 : .05) && !(dash && this.dashTo[1] > .05);
    if (down) {
      if (!this.landed) { this.landed = true; this.rise = false; sound('thud', this.pos, 1, .8); this.body.sagV -= 1.2; if (this.double) this.double.stagger = .55; }
      const fell = this.fallSpeed, hard = this.bounced ? 12.5 : 8.4; this.fallSpeed = 0; this.bounced = 0; this.pos[1] = mix(y, floor, 1 - Math.exp(-22 * dt));
      if (fell < -4) { sound('thud', this.pos, 1.2, .5); this.body.sagV += fell * .13; if (this.double) this.double.stumble(.5); if (match && !leaps && !(hill && hill.ice) && (fell < -hard || (input.run && Math.random() < .1))) this.flop(fell < -hard ? .8 : .45, add(mul(this.vel, 14), [0, 20, 0])); }
      if (input.jump && this.down <= 0) { this.fallSpeed = (leaps ? 8.2 : 5) * (heavy ? .62 : 1); if (this.slide) { this.slide = 0; this.bounced = .5; } if (this.double) this.double.stumble(.35); }
      const was = Math.floor(this.bob / Math.PI); if (!this.slide) this.bob += m * speed * dt * 2.3;
      if (Math.floor(this.bob / Math.PI) !== was) { sound(stepOn(this.pos), this.pos, .9 + Math.random() * .25, .3); if (match && match.playing && input.run && !input.fire && this.sure < 0 && Math.random() < .011) this.flop(.5, add(mul(this.vel, 15), [0, 26, 0])); } // tripped over nothing
    } else {
      this.fallSpeed -= (heavy ? 1.27 : 1) * G_PULL * dt; if (jet) this.jetpack(dt, match); if (this.fallSpeed > 0) this.ceiling(dt); else this.rise = false; if (wing && this.landed && input.jump && this.fallSpeed < -1.7) { this.fallSpeed = -1.7; this.floats = true; }
      if (!this.landed && !this.rise) this.fallSpeed = Math.max(this.fallSpeed, -GLIDE.fall * (wing ? .62 : heavy ? 1.5 : 1));   // gliding in
      else if (match && this.landed && this.fallSpeed < -4.5 && y - floor > FLY.fallsOpen) { this.landed = false; this.rise = false; this.slide = 0; this.bounced = 0; sound('whoosh', null, 1.2, .5); } // a long way down: the glider opens by itself
    }
    this.pos[1] += this.fallSpeed * dt;
    if (this.pos[1] < floor && this.fallSpeed < 0) this.pos[1] = floor;
  }
  /* Hold jump and up you go. A quick press is still a hop. */
  jetpack(dt, match) {
    this.jets = (this.jets || 0) + dt; if (this.jets < .2 || this.pos[1] > 112) return; this.landed = false; this.rise = true; this.fallSpeed = Math.min(8.5, Math.max(-3, this.fallSpeed) + 34 * dt); const back = add(this.pos, [-Math.sin(this.yaw) * .25, 1.05, -Math.cos(this.yaw) * .25]);
    for (let k = 0; k < 2; k++) match.dots.push({ p: add(back, [(Math.random() - .5) * .3, 0, (Math.random() - .5) * .3]), v: [(Math.random() - .5) * 1.5 + this.vel[0] * .5, -6 - Math.random() * 3, (Math.random() - .5) * 1.5 + this.vel[2] * .5], life: .35, age: 0, size: .1 + Math.random() * .14, c: k ? [1, .7, .2] : [1, .4, .1], glow: 1 }); if (match.now > (this.jetAt || 0)) { this.jetAt = match.now + .15; sound('spray', this.pos, .5, .5); if (vr.on) vr.buzz(40, .25); }
  }
  /* Don't go through the floor above */
  ceiling(dt) { const o = [this.pos[0], this.pos[1] + 1.55, this.pos[2]], h = castWorld(o, [0, 1, 0], this.fallSpeed * dt + .35); if (h && h.b) { this.fallSpeed = 0; this.rise = false; sound('thud', this.pos, 1.3, .7); this.body.sagV -= 1; if (this.double) this.double.stumble(.8); } }

  /* Snow: run downhill, or step onto something steep, and you're off. Sticks steer a little. */
  slip(hill, wish, m, dt) {
    const v = this.vel, fast = hyp(v[0], v[2]);
    if (!this.slide) {
      if (!hill || !hill.ice || this.down > 0 || (hill.s < SNOW.slip && !(input.run && m > .5 && hill.s > SNOW.start && -(v[0] * hill.x + v[2] * hill.z) > 2.2))) return;
      this.slide = .01; sound('whoosh', null, .8, .5); if (this.double) this.double.stagger = .5;
    }
    this.slide += dt; if (!this.landed) { this.slide = 0; return; } if (this.fallSpeed !== 0) return; if (!hill) hill = { x: 0, z: 0, s: 0, ice: false }; // in the air for a moment: carry on when you come down
    const pull = 9.81 * hill.s / (1 + hill.s * hill.s) * 1.15, rub = hill.ice ? .16 : 1.5, k = Math.exp(-rub * dt), dir = fast > .5 ? [v[0] / fast, v[2] / fast] : [-hill.x, -hill.z], side = wish[0] * dir[1] - wish[2] * dir[0], brake = Math.max(0, -(wish[0] * dir[0] + wish[2] * dir[1]));
    v[0] = (v[0] - hill.x * pull * dt + dir[1] * side * 11 * dt - dir[0] * brake * 6 * dt) * k; v[2] = (v[2] - hill.z * pull * dt - dir[0] * side * 11 * dt - dir[1] * brake * 6 * dt) * k; const now = hyp(v[0], v[2]); if (now > FLY.slide) { v[0] *= FLY.slide / now; v[2] *= FLY.slide / now; }
    if (!calm && Math.random() < dt * now * 2.2 && hill.ice && app.match) app.match.puff(add(this.pos, [(Math.random() - .5) * .5, .1, (Math.random() - .5) * .5]), [.95, .97, 1], .16, 2.4);
    if (this.slide > .5 && now < (hill.ice ? 1.6 : 4.5) && hill.s < SNOW.slip) { this.slide = 0; if (!hill.ice && Math.random() < .35) this.flop(.6, add(mul(v, 18), [0, 24, 0])); } // ran out of hill
  }

  /* Thrown into the air by a pad, a cannon or the sea: you tumble on the way up, and the glider opens on the way down. */
  fling(v) { this.climb = this.heave = null; this.vel = [v[0], 0, v[2]]; this.fallSpeed = v[1]; this.landed = false; this.rise = true; this.slide = 0; this.bounced = 0; this.down = 0; this.ride = null; this.pos[1] += .12; if (this.double) { this.double.down = 0; this.double.stagger = .6; } this.body.kick(1.6, Math.random() < .5 ? 1 : -1); if (!vr.on && !calm) app.quake = Math.max(app.quake, .35); buzz(120, 1); }
  launch(q, match) {
    const v = liftFor(q.up), t = v / 9.81; if (q.bounce && q.up < 9) { this.fallSpeed = v; this.bounced = 1; this.slide = 0; this.vel = add(mul(this.vel, .9), hopTo(q)); this.pos[1] = q.p[1] + .05; this.down = 0; sound('boing', this.pos, .75 + Math.random() * .2, 1.1); buzz(50, .7); if (this.double) { this.double.down = 0; this.double.stumble(.8); } return; }
    this.fling(add(mul(q.to, 1 / (t * .85 + .3)), [0, v, 0])); match.show.word('boing', q.p, 1.2); sound('boing', this.pos, .5, 1.4); sound('whoosh', this.pos, 1.1, 1); for (let k = 0; k < 14; k++) match.puff(add(q.p, [0, .2, 0]), [.5, .95, 1], .16, 5);
  }
  /* The sea spits you out again, back toward the island. */
  splash(match) { match.hurt(this, 15, this.pos, [0, 0, 0], 1, null); if (!this.alive) return; const d = norm(flat(mul(this.pos, -1))); this.pos[1] = SEA; this.fling([d[0] * 13, liftFor(FLY.sea), d[2] * 13]); sound('splash', this.pos, 1, 1.2); for (let k = 0; k < 24; k++) match.puff([this.pos[0], SEA + .3, this.pos[2]], [.8, .93, 1], .2, 7); }

  /* Something within reach that the grab button does: a cable, a cannon, a car, an altar for a soul, or something to swap. */
  look4(match) {
    this.offer = null; if (this.ride || this.down > 0 || this.climb || this.heave) return;
    if (!this.landed) { const z = this.near ? null : cableAt(this.pos); if (z) { this.offer = z; if (input.grab) { this.hopOn(z, match); input.grab = false; } } return; } const stone = match.souls.useful(this) ? match.souls.at(this.pos) : null, car = match.cars.near(this.pos), chest = match.chests ? match.chests.near(this.pos) : null; if (this.near && !vr.on && !stone && !chest && !(car && this.gun && !this.gun.bare)) return;
    const z = cableAt(this.pos), c = cannonAt(this.pos), a = this.ask; this.offer = stone ? { stone } : chest ? { chest } : car ? { car } : c || z || (a && !a.gone ? { swap: a } : null); if (!this.offer || !input.grab) return;
    this.hopOn(this.offer, match); input.grab = false;
  }
  hopOn(o, match = app.match) {
    if (o.chest) { this.offer = null; match.chests.open(o.chest, this); match.tip('chest', vr.on ? 'Reach over your left shoulder to open your backpack' : 'Attachments go in your backpack. Open it to put them on', 4); return; } if (o.stone) { this.offer = null; match.souls.offer(this, o.stone); buzz(60, .8); return; } if (o.swap) { this.offer = null; o.swap.give(this, match, o.swap.kind === 'blessing' ? this.swapAt : -1); this.swapAt = (this.swapAt + 1) % 3; this.ask = null; return; } if (o.car) { this.offer = null; this.slide = 0; this.shove = [0, 0, 0]; this.vel = [0, 0, 0]; if (o.car.board(this)) { buzz(60, .8); if (!match.toldCar) { match.toldCar = true; match.tip('car', vr.on ? 'Grip the wheel. Right trigger goes, left stops, A jumps out' : input.touch ? 'Left thumb drives. Jump to bail out!' : 'WASD drives. Space to bail out!', 4); } } return; }
    this.offer = null; this.slide = 0; this.bounced = 0; this.sprint = 0; this.shove = [0, 0, 0]; sound('click', null, .8, .8); buzz(40, .7);
    if (o.cannon) { this.ride = { cannon: o.cannon, k: o.k, ready: false }; if (!vr.on) this.pitch = -.12; return; }
    const d = sub(o.zip.b, o.zip.a), look = qrot(this.view(), [0, 0, 1]), way_ = o.t < .04 ? 1 : o.t > .96 ? -1 : dot(look, d) >= 0 ? 1 : -1; this.ride = { zip: o.zip, t: o.t, l: o.l, dir: way_, v: 3, hum: 0 };
  }
  riding(dt, match) {
    const r = this.ride; if (r.whale) return this.whaling(dt, match); if (r.car) return this.driving(dt, match); this.landed = true; this.fallSpeed = 0; this.sprint = 0; this.glide = 0;
    if (!this.alive) { this.ride = null; return; }
    if (r.cannon) { // stuffed down a cannon: look where you'd like to go, and pull the trigger
      const p = r.cannon.p, look = qrot(this.view(), [0, 0, 1]), b = match.toys.barrels[r.k], yaw = Math.atan2(look[0], look[2]), pitch = barrelPitch(-Math.asin(clamp(look[1], -1, 1))); b.rider = this; b.yaw += angleDelta(b.yaw, yaw) * (1 - Math.exp(-14 * dt)); b.pitch += (pitch - b.pitch) * (1 - Math.exp(-14 * dt));
      this.vel = [0, 0, 0]; this.pos = [p[0], mix(this.pos[1], p[1] + SEAT, 1 - Math.exp(-14 * dt)), p[2]]; if (vr.on) { if (!r.sat) { r.sat = true; vr.chair = [...vr.head.p]; } const o = vr.sway(this, dt); this.pos[0] += o[0]; this.pos[2] += o[2]; } const fire = vr.on ? vr.pads.some(q => q.trigger > .5) : input.fire; if (!fire) r.ready = true;
      if (fire && r.ready) { const c = Math.cos(b.pitch), v = [Math.sin(b.yaw) * c * FLY.cannon, -Math.sin(b.pitch) * FLY.cannon, Math.cos(b.yaw) * c * FLY.cannon]; this.pos = add([p[0], p[1] + 1.4, p[2]], mul(v, .045)); this.fling(v); this.how = 2; match.toys.bang(b, this.pos, v); this.sure = 5; input.fire = false; return; }
      if (input.grab || input.jump) { input.grab = false; const out = qrot(qaxis([0, 1, 0], b.yaw + Math.PI / 2), [0, 0, 2]); this.ride = null; this.pos = [p[0] + out[0], floorAt(p[0] + out[0], p[2] + out[2], p[1] + 1.5), p[2] + out[2]]; } return;
    }
    const d = sub(r.zip.b, r.zip.a), u = mul(d, r.dir / r.l); r.v = mix(r.v, FLY.zip, 1 - Math.exp(-1.6 * dt)); r.t += r.v * r.dir * dt / r.l; const on = mad(r.zip.a, d, sat(r.t)), goal = [on[0], on[1] - 2.12, on[2]]; r.got = Math.min(1, (r.got || 0) + dt * 2.5); if (vr.on && r.hand !== undefined) { const h = vr.pads[r.hand].p, e = vr.head.p, z = sizeOf(this), o = qrot(qaxis([0, 1, 0], this.yaw), [(h[0] - e[0]) * z, h[1] * z, (h[2] - e[2]) * z]); goal[0] = on[0] - o[0]; goal[1] = on[1] - .06 - o[1]; goal[2] = on[2] - o[2]; } this.pos = mix3(this.pos, goal, vr.on && r.got >= 1 ? 1 : 1 - Math.exp(-(r.t > .05 ? 16 : 9) * dt)); this.vel = mul(u, r.v); if (match && match.now > r.hum) { r.hum = match.now + .22; sound('zip', this.pos, .8 + r.v / FLY.zip * .4, .5); if (vr.on) vr.buzz(30, .25); }
    const block = castWorld([this.pos[0], this.pos[1] + 1, this.pos[2]], norm(flat(u)), .7), end = r.t <= 0 || r.t >= 1 || (block && r.v > 6);
    if (end || input.jump || input.grab) { input.grab = false; this.ride = null; this.vel = mul(flat(u), end ? r.v * .45 : r.v * .8); this.fallSpeed = end ? 1.5 : 3; this.bounced = 1; if (end && this.double) this.double.stumble(1); }
  }

  /* In a car. Your thumb (or your hands on the wheel) steers it, and you look round freely. */
  driving(dt, match) {
    const r = this.ride, c = r.car, s = c.seatOf(r.seat); this.landed = true; this.fallSpeed = 0; this.slide = 0; this.sprint = 0; this.glide = 0; this.bounced = 0; this.down = 0; if (!this.alive || c.gone) { c.leave(this); return; }
    if (r.was === undefined) { if (vr.on) vr.sit(this, c.yaw); else { this.yaw = c.yaw; this.pitch = .12; } } else this.yaw += angleDelta(r.was, c.yaw); r.was = c.yaw;
    if (!vr.on) { r.idle = this.looked > .002 || input.fire || this.aiming ? 0 : (r.idle || 0) + dt; if (r.idle > 1 && c.speed > 2.5) { const k = 1 - Math.exp(-2.6 * dt), way_ = dot(c.v, [Math.sin(c.yaw), 0, Math.cos(c.yaw)]) < -1.5 ? Math.PI : 0; this.yaw += angleDelta(this.yaw, c.yaw + way_) * k; this.pitch += (.12 - this.pitch) * k; } }
    if (r.seat === 0) { if (vr.on) vr.drive(this, c, dt); else { c.gas = Math.abs(input.moveY) < .12 ? 0 : input.moveY; c.turn += (clamp(input.moveX * 1.15, -1, 1) * (cursed(this, 'turn') ? -1 : 1) - c.turn) * (1 - Math.exp(-9 * dt)); } }
    if (vr.on) { const z = sizeOf(this), e = add(add(s.p, qrot(s.q, [0, .66 * z, .1])), vr.sway(this, dt)); this.pos = [e[0], e[1] - vr.head.p[1] * z, e[2]]; } else this.pos = [s.p[0], s.p[1] - .99, s.p[2]]; this.vel = [c.v[0], 0, c.v[2]];
    if (!input.jump && !input.grab) r.ready = true; if (r.ready && (input.jump || input.grab)) { const fly = (input.jump && !vr.on) || c.speed > (vr.on ? 3 : 6); input.jump = input.grab = false; c.leave(this, fly); this.sure = 4; }
  }

  /* On the whale: walk about on the deck, take in the view, and jump when you like. */
  whaling(dt, match) {
    const r = this.ride, now = match.now, w = match.whale.at(now), m = Math.min(1, hyp(input.moveX, input.moveY)), look = qrot(this.view(), [0, 0, 1]), a = (vr.on ? Math.atan2(look[0], look[2]) : this.yaw) - w.yaw, s = Math.sin(a), c = Math.cos(a), seat = match.whale.seat(this.idx, now);
    if (!r.was) { const k = qrot(qinv(w.q), sub(seat.p, w.p)); r.x = k[0]; r.z = k[2]; if (!vr.on) { this.yaw = w.yaw; this.pitch = .3; } else this.yaw += w.yaw; } else this.yaw += angleDelta(r.was, w.yaw); r.was = w.yaw;
    if (vr.on && r.at) { const d = qrot(qinv(w.q), sub(this.pos, r.at)); r.x += d[0]; r.z += d[2]; } // steps you really take
    r.x = clamp(r.x + (input.moveY * s + input.moveX * c) * 3.4 * dt, -3.1, 3.1); r.z = clamp(r.z + (input.moveY * c - input.moveX * s) * 3.4 * dt, -7.2, 4.5); this.pos = add(w.p, qrot(w.q, [r.x, WHALE.deck + .02, r.z])); r.at = [...this.pos]; r.moves = m > .15; if (m > .15) this.bob += m * 3.4 * dt * 2.3;
    this.vel = match.whale.vel(now); this.landed = false; this.fallSpeed = 0; this.sprint = 0; this.glide = 0; this.sure = 6; if (!input.jump && !input.grab) r.ready = true;
    if ((r.ready && (input.jump || input.grab)) || now > WHALE.ends) { input.jump = input.grab = false; const v = this.vel, f = [Math.sin(this.yaw), 0, Math.cos(this.yaw)]; this.ride = null; this.fling([v[0] * .75 + f[0] * 6, 10, v[2] * .75 + f[2] * 6]); this.how = 2; this.vel = [v[0] * .75 + f[0] * 6, 0, v[2] * .75 + f[2] * 6]; sound('whoosh', null, .9, 1.2); match.show.word('boing', this.pos, 1); if (!vr.on) this.pitch = .5; match.tip('steer', 'Steer to the place you want', 4); }
  }

  /* ---------------- the grapple gun ----------------
     The hook flies out. If it bites into the island you're pulled to it for as long as you hold the trigger. If it bites somebody, they come to you. */
  throwHook(match, g, from, dir) {
    let t = HOOK.reach, who = null, hit = null; const w = castWorld(from, dir, t); if (w) t = w.t; for (const f of foes(match, this.squad)) if (f.alive && (f.landed || f.big)) { const h = f.cast(from, dir, t); if (h) { t = h.t; who = f; hit = h; } }
    this.rope = { p: mad(from, dir, t), who, hit, miss: !w && !who, far: t, out: 0, age: 0, bit: false, from: [...from] }; sound('zing', from, 1, 1); sound('thoomp', from, 1.6, .5);
  }
  reel(dt, match) {
    const o = this.rope, held = vr.on ? vr.pads[vr.gunHand].trigger > .4 : input.fire; if (!this.gun || this.gun.legend !== 'hook') { this.rope = null; return; }
    if (!o.bit) {
      o.out += HOOK.out * dt; if (o.out < o.far) return; if (o.miss) { this.rope = null; return; } o.bit = true; sound('clang', o.p, .9 + Math.random() * .2, 1); buzz(30, .7); for (let k = 0; k < 6; k++) match.puff(o.p, [.95, .85, .5], .07, 3);
      if (o.who && !o.who.big) { const f = o.who, me = this.aimPoint(), d = sub(me, f.aimPoint()), l = len(d), n = norm(d), v = add(mul(n, clamp(l * .95, 6, 19)), [0, 5.5 + l * .06, 0]), hits = new Map([[f, { amount: HOOK.damage, push: mul(n, 60), part: 1, along: .5, at: o.p }]]); this.rope.pulled = .5; if (match.hosting) { for (const q of f.v) for (let k = 0; k < 3; k++) q[k] = v[k] * (.9 + Math.random() * .2); f.flop(1.3); f.vel = [...v]; } match.land(hits, this.gun, this); sound('boing', o.p, .7, 1); match.show.word('boing', o.p, 1.3); return; }
      if (o.who) o.big = [Math.floor(Math.random() * 5)];
    }
    o.age += dt; if (o.pulled !== undefined) { o.pulled -= dt; o.p = o.who.aimPoint(); if (o.pulled <= 0) this.rope = null; return; }
    if (o.big && o.who.up) o.p = o.who.at(o.big[0]); const me = add(this.pos, [0, 1.1, 0]), d = sub(o.p, me), l = len(d), n = mul(d, 1 / (l || 1)); if (!held && o.age > .12 || o.age > HOOK.most || (o.big && !o.who.up)) { this.rope = null; if (!this.landed) this.rise = this.fallSpeed > 0; return; }
    if (l < 2.3) { this.rope = null; this.fallSpeed = Math.max(this.fallSpeed * .4, 0) + 5.5; this.vel = mul(this.vel, .45); this.rise = true; return; } // over the top
    if (this.landed) { this.landed = false; this.pos[1] += .15; this.slide = 0; this.bounced = 0; if (this.double) { this.double.down = 0; this.double.stagger = .4; } sound('whoosh', this.pos, 1.3, .7); }
    const k = 1 - Math.exp(-4.2 * dt), v = [this.vel[0], this.fallSpeed, this.vel[2]]; for (let a = 0; a < 3; a++) v[a] += (n[a] * HOOK.pull - v[a]) * k; this.vel = [v[0], 0, v[2]]; this.fallSpeed = v[1] + 9.81 * dt; this.rise = true; if (match.now > (o.hum || 0)) { o.hum = match.now + .2; sound('zip', this.pos, 1.2, .5); }
  }

  /* Go floppy for a moment. The headset never moves your view for you, so in there you only get knocked about. */
  flop(seconds, push = [0, 0, 0]) {
    if (!this.alive || !this.landed || this.down > 0 || this.ride || this.heave || has(this, 'skin') || this.trying) return false;
    this.sure = 5; this.climb = null; sound('boing', null, .9 + Math.random() * .3, .8); buzz(60, .7);
    if (vr.on) { this.body.kick(1.7, Math.random() < .5 ? 1 : -1); this.shove = add(this.shove, mul(flat(push), .03)); return true; }
    this.down = seconds; if (this.third && this.double) { this.double.down = 0; this.double.air = false; this.double.flop(seconds, push); } else this.shove = add(this.shove, mul(flat(push), .05));
    return true;
  }

  /* Orbs, gun parts, juice, runes and souls jump into your pockets when you walk over them. If you'd have to give something up, you're asked first. In a headset you pick runes and parts up yourself. */
  gather(match) {
    this.ask = null; if (this.ride) return; const slow = this.landed && hyp(this.vel[0], this.vel[2]) < 2.6;
    for (const l of match.loot) if (!l.gone && Math.abs(l.pos[0] - this.pos[0]) < 1.2 && Math.abs(l.pos[2] - this.pos[2]) < 1.2 && Math.abs(l.pos[1] - this.pos[1]) < 1.6) { if (vr.on && (l.kind === 'blessing' || l.kind === 'part')) continue; if (l.wanted(this)) l.give(this, match); else if (slow && !this.ask && l.asks(this)) this.ask = l; }
  }
  /* The three rune buttons. Standing over a rune with no room for it, they swap. Otherwise they shout. */
  pressRunes(match) {
    for (const k of [0, 1, 2]) if (input.runes[k]) { input.runes[k] = false; const id = this.gifts[k], a = this.ask; if (a && a.kind === 'blessing' && !a.gone) { a.give(this, match, k); this.ask = null; } else if (id && BLESSINGS[id].shout) voice.use(this, id, match); else if (id) { match.say(`${BLESSINGS[id].name}: ${BLESSINGS[id].tip[0].toLowerCase() + BLESSINGS[id].tip.slice(1)}`, 2.2); sound('click', null, 1.2, .5); } }
    if (input.shout) { input.shout = false; voice.any(this, match); } if (input.stow) { input.stow = false; this.stow(); } if (input.sling) { input.sling = false; this.sling(match.now); } if (input.flick) { input.flick = false; if (this.gun && this.gun.flick() && vr.on) match.say(MODE_NAMES[this.gun.way], 1.2); }
  }
  /* Nearest gun on the ground */
  pickUp(match) {
    this.near = null; let best = 2.4;
    for (const g of match.guns) {
      if (g.holder) continue;
      const d = hyp(g.pos[0] - this.pos[0], g.pos[2] - this.pos[2]);
      if (d < best && Math.abs(g.pos[1] - this.pos[1] - .5) < 1.4) { best = d; this.near = g; }
    }
    if (this.ride || this.climb || this.heave) { this.near = null; input.drop = false; return; } if (this.near && this.offer && (this.offer.stone || this.offer.car || this.offer.chest)) this.near = null; if (this.near && (input.grab || (this.landed && !this.gun && !this.stowed && !this.slung && best < 1.1 && !(this.unarmed && match.now < this.unarmed + .8)))) { this.carry(this.near); this.near = null; }
    else if (input.drop && this.gun) this.gun.drop(add(qrot(this.view(), [0, 0, 4]), [0, 1.5, 0]));
    input.grab = input.drop = false;
  }
  /* Would this one go in your other hand? Nearly anything does. */
  fits(g) { const h = this.gun; return !!h && !this.off && !h.pair && !g.pair && h.legend !== 'hook' && g.legend !== 'hook'; }
  /* Take a gun. You can hold any two, one in each hand. */
  carry(g) {
    if (this.stowed) this.stow();
    const away = () => add(qrot(this.view(), [0, 0, 2]), [0, 1, 0]), second = o => { o.holder = this; o.was = true; this.off = o; this.recoil2 = new Recoil(); };
    if (this.fits(g)) second(g);
    else { if (this.off && g.pair) this.off.drop(away()); if (this.gun && !vr.on && !this.slung && !this.gun.bare) { this.toBack(this.gun); match_say(this, 'back'); } else if (this.gun && !(!vr.on && this.pack && this.pack.addGun(this.gun))) this.gun.drop(away()); if (this.gun) second(g); else g.take(this); this.recoil = new Recoil(); }
    g.wasBy = [true, true]; sound('PistolReload', this.pos, 1.5, .4); if (!g.bare && !this.slung && this.landed) match_say(this, 'hang');
  }

  /* Puts the guns and both hands where they belong this frame, then lets the body follow them. */
  holdThings(match, now, dt) {
    for (const g of this.pack ? this.pack.guns : []) g.pos = add(this.pos, [0, 1.1, 0]);
    if (this.slung) { const c = this.body.chest || this.pos, a = this.body.yaw; this.slung.pos = add(c, [-Math.sin(a) * .2, .1, -Math.cos(a) * .2]); }
    if (this.stowed) this.stowed.forEach((g, k) => { if (!g) return; const D = this.third && this.double, c = D ? D.p[CHEST] : this.body.chest || this.pos, yaw = qaxis([0, 1, 0], D ? D.yaw : this.body.yaw); g.pos = add(c, qrot(yaw, [k ? .1 : -.06, .02, -.2])); g.rot = qmul(yaw, qeuler(k ? -52 : 52, 90, 0)); });
    if (this.third && match) return this.lead(); const car = this.ride && this.ride.car, tiny = sizeOf(this);
    const q = this.view(), eye = this.eye(), g = this.gun, two = this.off, air = !this.landed, R = this.recoil, moving = this.landed ? Math.min(1, len(this.vel) / 3.5) : 0; let hands;
    if (vr.on) hands = vr.hands(this, R, now);
    else {
      const at = v => add(eye, qrot(q, v)), tall = screen_.tall, wide = screen_.wide, bx = Math.sin(this.bob) * .012 * moving, by = -Math.abs(Math.cos(this.bob)) * .014 * moving, run = this.sprint;
      const load = o => { const u = WORK.through(o, now); return u < 0 ? 0 : ease(u / .16) * ease((1 - u) / .14); }, fresh = o => 1 - ease((app.time - o.takenAt) / .3), y = tall ? -.215 : -.19, each = two || (g && g.pair) || car, x = Math.min(each ? .19 : .15, wide * (each ? .27 : .2));
      const wheel = s => { const C = car.C, h = C.bike ? BAR_HOLD[s > 0 ? 1 : 0].p : [Math.sin(s * 70 * DEG - car.helm * 1.9) * .19, Math.cos(s * 70 * DEG - car.helm * 1.9) * .19, 0], q = qmul(car.q, C.bike ? qaxis([0, 1, 0], car.helm * C.turn * .8) : qaxis([1, 0, 0], 34 * DEG)); return { p: add(car.at(C.helm), qrot(q, h)), q: qmul(q, C.bike ? BAR_HOLD[s > 0 ? 1 : 0].q : qeuler(-60, s * -30, 0)), style: 'grip' }; };
      // Things to swing lean forward so you can see past them, go back over your shoulder, and come down
      const chop = o => { if (!o.melee) return null; const t = now - o.shotAt; if (o.melee.bash) { const k = t < .06 ? -t / .06 * .3 : t < .15 ? mix(-.3, 1, (t - .06) / .09) : 1 - ease((t - .15) / .25); return { a: 0, z: k * .22, y: k > 0 ? k * .03 : 0, x: 0 }; } const rest = o.type === 'Pan' ? 26 : 40, a = t < .1 ? mix(rest, -38, ease(t / .1)) : t < .19 ? mix(-38, 98, (t - .1) / .09) : mix(98, rest, ease((t - .22) / .3)), hit = t > .1 && t < .5 ? 1 - ease((t - .19) / .3) : 0; return { a, z: hit * .12, y: hit * -.05 + (t < .1 ? ease(t / .1) * .06 : 0), x: hit * -.07 }; };
      const held = (o, s, K, l, e = fresh(o), c = chop(o)) => c ? { p: at([s * (x + (o.melee.bash ? 0 : .07) + c.x) + bx, y - .02 + by + c.y - e * .24, .42 + c.z]), q: qmul(q, qeuler(c.a + e * 40, 0, s * (o.melee.bash ? 0 : -9 + c.x * 220))) } : ({ p: at([s * (x - l * .05) + bx - s * run * .02, y + by + l * (o.front ? .035 : .075) + (o.shakes && o.ready ? Math.sin(now * 42) * .045 * l : 0) - e * .24 - run * .035 + K.up[0] * .0011, .4 + l * .03 - K.back[0] - run * .05]), q: qmul(q, qeuler(-K.up[0] - l * 13 + run * 12 + e * 48, s * (K.side[0] - l * 16 - run * 38 - e * 20), s * (-K.side[0] * 1.3 - l * 20 - run * 10))) });
      if (g) {
        const l = load(g), main = held(g, 1, R, l); g.pos = main.p; g.rot = main.q; let left;
        if (car && !two && !g.pair) left = wheel(-1); else if (each) { const o = two || g; left = held(o, -1, this.recoil2, load(o)); if (two) { two.pos = left.p; two.rot = left.q; } else g.other = { pos: left.p, rot: left.q }; left.style = o.bare ? 'point' : 'grip'; }
        else { const h = g.busy(now); left = { p: add(g.pos, qrot(g.rot, h.p)), q: g.rot, style: g.front && !h.busy ? 'under' : 'cup' }; }
        hands = [left, { p: g.pos, q: g.rot, style: g.bare ? 'point' : 'grip' }];
      } else if (car) hands = [wheel(-1), wheel(1)]; else { // empty hands: up on the glider, or swinging as you run
        const yawQ = qaxis([0, 1, 0], this.yaw), here = v => add([this.pos[0], eye[1] - 1.643, this.pos[2]], qrot(yawQ, v)), sw = Math.sin(this.bob) * moving, a = this.glide;
        hands = [-1, 1].map(s => { const up = add(eye, qrot(yawQ, [s * .2, .2, .3])), low = here([s * .23, 1.12 + Math.max(0, s * sw) * .12 + moving * .1, .3 + s * sw * .2]); return { p: mix3(low, up, a), q: qmul(yawQ, qeuler(mix(-22 - moving * 30, -84, a), s * -12, 0)), style: 'open', close: mix(.35 + moving * .45, 1, a) }; }); if (this.jab) { const j = this.jab, s = j.k ? 1 : -1, u = Math.sin(sat(j.t / FIST.time) ** .7 * Math.PI), o = add(eye, qrot(yawQ, [s * .16 * (1 - u), -.22 - .05 * u, .1 * (1 - u)])); hands[j.k] = { p: mad(o, j.dir, .05 + u * .74), q: qmul(qlook(j.dir), qeuler(0, 0, s * -80)), style: 'open', close: 1 }; }
      }
    }
    this.hands = hands; this.head = { p: eye, q };
    this.bones = this.body.solve({ head: { p: eye, q: vr.on ? q : qmul(qaxis([0, 1, 0], this.yaw), qaxis([1, 0, 0], this.pitch * .6)) }, hands, floor: car ? (vr.on ? car.seatOf(this.ride.seat).p[1] - .47 * tiny : this.eye()[1] - 1.13 * tiny) : this.landed && this.fallSpeed <= .1 ? this.pos[1] : floorAt(this.pos[0], this.pos[2], this.pos[1] + .42), vel: [this.vel[0], this.fallSpeed, this.vel[2]], air: !car && (air || this.pos[1] - floorAt(this.pos[0], this.pos[2], this.pos[1] + .42) > .5), size: (vr.on ? vr.size : 1) * tiny, seen: false, sit: car ? moves.sit(car, this.ride.seat, tiny) : null, floorNear: car ? (x, z, y) => y : (x, z, y) => floorAt(x, z, y + .5) }, dt); if (vr.on) moves.share(this, match);
  }
  /* The wobbler you see when you're watching from behind. It chases you like a puppet on springs. */
  lead() {
    const drives = this.ride && this.ride.car; let D = this.double; if (!D) D = this.double = Object.assign(new Wobbler([...this.pos], this.yaw, this.name, 0), { puppet: true, tight: true, human: true, trips: false });
    if (this.alive && !D.alive) { D.alive = true; D.deadFor = 0; D.place(this.pos, this.yaw); } else if (!this.alive && D.alive) D.die();
    if (D.alive && this.down <= 0 && !drives && len(sub(D.root, add(this.pos, [0, .99, 0]))) > 5) D.place(this.pos, this.yaw); D.ride = drives ? this.ride : null; if (!drives && D.seat) { D.seat = null; D.sat = null; D.stagger = .5; }
    const c = Math.cos(this.pitch), up = !drives && !this.climb && !this.heave && this.landed && this.pos[1] - floorAt(this.pos[0], this.pos[2], this.pos[1] + .42) > .35; if (up) D.stagger = Math.max(D.stagger, .4); // legs flail when you jump
    const on = this.how === 6, dancing = grooving(this, app.match) || (app.match && app.match.party === 0 && this.alive && !app.match.playing); if (on) { D.deck = D.deck || {}; D.deck.p = this.pos; } else if (D.deck) D.deck = null; if ((on && !(this.ride && this.ride.moves)) || dancing) D.dance = .3; else if (on) D.dance = 0; D.step_ = this.step_; D.groove = this.groove;
    Object.assign(D, { dive: false, look: this.look, gifts: this.gifts, curses: this.curses, climbs: this.how === 7, dashing: 0, gun: this.gun, off: this.off, air: this.alive && (!this.landed || this.floats) && !on && !drives, rise: this.rise && !this.floats, slide: this.slide > 0, hangs: this.how === 4, tub: this.how === 5, tubPitch: this.how === 5 && this.ride ? app.match.toys.barrels[this.ride.k].pitch : 0, landed: this.landed || on, aim: this.gun && this.sprint < .6 && (this.how < 5 || this.how === 8) && !dancing ? [Math.sin(this.yaw) * c, -Math.sin(this.pitch), Math.cos(this.yaw) * c] : null });
    const v = on ? [0, 0, 0] : add(this.vel, this.shove), face = this.how === 7 ? Math.atan2(-(this.climb ? this.climb.n[0] : -this.heave.dir[0]), -(this.climb ? this.climb.n[2] : -this.heave.dir[2])) : on ? (this.ride && this.ride.moves ? this.yaw + Math.atan2(input.moveX, input.moveY) : app.match.whale.at(app.match.now).yaw) : this.how !== 3 && (this.gun && this.sprint < .6 || !this.landed || len(this.vel) < .4) ? this.yaw : Math.atan2(this.vel[0], this.vel[2]); // with empty hands you face the way you run, and on snow the way you slide
    D.live = { p: [this.pos[0], this.pos[1] + .99, this.pos[2]], yaw: face, pitch: this.pitch, target: -1, v: [v[0], 0, v[2]], age: 0 };
  }

  /* What's under the crosshair: a point in the world. */
  spot(match, c, fwd) {
    const o = mad(c.p, fwd, c.far * .9), h = castWorld(o, fwd, RANGE); let t = h ? h.t : RANGE;
    let by = .09; for (const f of targets(match, this)) if (f.alive) { const k = f.cast(o, fwd, t); if (k) { t = k.t; by = 0; } else if (by && !f.big) { const d = sub(f.aimPoint(), o), l = len(d); if (l < t && l > 4) { const off = Math.acos(clamp(dot(d, fwd) / l, -1, 1)); if (off < by) { by = off; t = l; } } } } // aiming just in front of somebody? Then that's how far away you mean
    return mad(o, fwd, Math.max(t, 2.5));
  }
  /* Nothing in your hands? Then they're fists. Each swing is a real one: it only hurts if it gets there. */
  box(match, now) {
    if (!input.fire || this.ride || this.climb || this.heave || now < (this.punchAt || 0)) return; const look = qrot(this.view(), [0, 0, 1]), from = add(this.pos, [0, 1.38 * sizeOf(this), 0]), a = punchAt(match, this, from, look); this.punchAt = now + FIST.every; this.shots++;
    swingFist(match, this, this.third ? this.double : null, a.dir); if (a.far > .8 && this.fallSpeed === 0 && this.landed) { this.shove = add(this.shove, mul(norm(flat(a.dir)), a.far < 3 ? Math.min(4.5, a.far * 2.4) : .8)); } if (a.far < 3) this.yaw += angleDelta(this.yaw, Math.atan2(a.dir[0], a.dir[2])) * .35;
  }
  /* Hangs a gun you're holding on your back. */
  toBack(g) { if (!g || g.bare || this.slung) return false; if (this.gun === g) { this.gun = this.off; this.off = null; this.recoil = this.recoil2; this.recoil2 = new Recoil(); } else if (this.off === g) this.off = null; this.slung = g; g.holder = this; g.ready = 0; g.left = 0; g.lit = false; input.aim = false; sound('RifleReload', null, .75, .5); return true; }
  /* The Back button: puts your gun there, takes it out again, or swaps the two. */
  sling(now) {
    if (vr.on || !this.alive || this.climb || this.heave) return; if (this.stowed) this.stow(); const old = this.slung, g = this.gun && !this.gun.bare ? this.gun : null; if (!old && !g) return; this.slung = null; if (g) this.toBack(g); else if (this.gun) this.gun.drop([0, 0, 0]);
    if (old) { if (this.gun && !this.fits(old)) this.gun.drop(add(qrot(this.view(), [0, 0, 2]), [0, 1, 0])); if (this.gun) { this.off = this.gun; this.recoil2 = this.recoil; } old.holder = this; this.gun = old; this.recoil = new Recoil(); old.was = true; old.wasBy = [true, true]; old.next = Math.max(old.next, now + .25); sound('PistolReload', null, 1.3, .5); } else this.unarmed = now;
  }
  /* Guns on your back, fists out. And the other way round. */
  stow() { if (this.stowed) { const [g, o] = this.stowed; this.stowed = null; if (!this.gun) { this.gun = g.holder === this ? g : null; this.off = o && o.holder === this ? o : null; } for (const x of [g, o]) if (x) { x.was = true; x.wasBy = [true, true]; } sound('click', null, 1, .7); return; } if (!this.gun || vr.on) return; this.stowed = [this.gun, this.off]; this.gun = this.off = null; input.aim = false; sound('click', null, .8, .7); }
  shoot(match, now, dt) {
    const guns = this.off ? [this.gun, this.off] : [this.gun], held = input.fire || this.forced; if (input.reload) for (const g of guns) g.reload(now); input.reload = false;
    let fwd, to; if (!vr.on) { const c = this.cam(); fwd = qrot(c.q, [0, 0, 1]); const help = input.touch ? this.assist(match, c.p, fwd, dt) : null; to = help || this.spot(match, c, fwd); if (help) fwd = norm(sub(help, c.p)); }
    guns.forEach((g, n) => {
      if (g.holder !== this) return; // (a big gun can knock itself out of your hands)
      for (const h of vr.on ? (g.pair ? [0, 1] : [n ? 1 - vr.gunHand : vr.gunHand]) : [n || (g.pair && g.turn) ? 0 : 1]) {
        const at = g.pair && !h && g.other ? g.other : g, from = g.muzzle(at), dir = vr.on ? qrot(at.rot, [0, 0, 1]) : g.nose === 'periscope' && !this.scoped ? fwd : norm(sub(to, from)), each = vr.on && g.pair;
        if (each) g.was = g.wasBy[h]; const way = dir, shot = g.trigger(vr.on ? (vr.pads[h].trigger > .5 && !vr.taken(h) && !vr.pads[h].hush) || !!this.forced : held, from, way, this.landed && this.fallSpeed === 0 ? 0 : vr.on ? .35 : 1, this, match, now); if (each) g.wasBy[h] = g.was; if (!shot) continue;
        this.shots++; g.turn = !g.turn; const k = g.kick, side = h ? 1 : -1, float = (g.belly === 'balloon' ? .35 : 1) * (has(this, 'steady') ? .3 : 1) * (g.loose(this) ? 1.55 : 1) * (this.aiming ? .8 : 1) * (g.way === 'both' ? 1.6 : 1) * (g.end_.kick || 1), rise = g.end_.rise || 1, steady = (vr.on && vr.braced ? .45 : 1) * float;
        (n || (g.pair && !h) ? this.recoil2 : this.recoil).shot(k, steady, rise, rise * (g.end_.kick || 1)); this.shove = mad(this.shove, norm(flat(dir)), -k.push * float * (vr.on ? .5 : 1)); if (n || (g.pair && !h)) this.recoil.view[1] += k.view * 13 / .546 * float * rise;
        if (this.third && this.double) this.double.kickback(dir, h, g); else this.body.kick(k.body * float * (vr.on && vr.braced ? .75 : 1), side);
        if (!vr.on) { this.pitch = Math.max(-1.45, this.pitch - k.climb * DEG * float * rise); this.yaw += (Math.random() - .42) * k.climb * DEG * .8 * float; }
        this.launchBy(g, dir, float, match); if (g.legend === 'swing' && (n || (g.pair && !h)) && this.double) this.double.swing2 = now; fumble(this, match, .07);
        if (g.topples && g.holder === this && !this.ride && Math.random() < g.topples * (has(this, 'steady') ? .2 : 1)) this.flop(.7, add(mul(dir, -80), [0, 40, 0]));
        buzz(k.body > 1 ? 40 : g.auto ? 9 : 18, k.buzz);
      }
    });
  }
  /* Point something heavy at the floor, and it takes you with it. Holding it in both hands calms it down. */
  launchBy(g, dir, float, match) {
    const k = g.kick.push * float * (vr.on && vr.braced ? .4 : 1); if (g.legend || k < 1 || this.ride || dir[1] > -.42) return; const up = k * -dir[1] * 2.5, air = this.fallSpeed !== 0 || !this.landed, room = this.landed ? 9.5 : 12;
    this.fallSpeed = Math.min(room, Math.max(this.fallSpeed, air ? -1 : 0) * .55 + up); this.pos[1] += .04; const back = mul(flat(dir), -k * 2.1); this.vel = add(this.vel, back); this.shove = [0, 0, 0]; if (this.landed) this.bounced = .5; else this.rise = true; this.climb = null; if (this.double) this.double.stumble(.5);
    for (let j = 0; j < 7; j++) { const a = Math.random() * TAU; match.puff([this.pos[0], this.pos[1] + .1, this.pos[2]], [.85, .8, .7], .16, 3, [Math.cos(a), .2, Math.sin(a)]); }
  }
  toss(match) {
    const g_ = this.gun && this.gun.belly === 'launcher' ? this.gun : this.off && this.off.belly === 'launcher' ? this.off : null; if (g_ && !vr.on) { this.lob(match, g_); return; }
    const type = this.nades.shift(); if (!type) return; const c = this.cam(), fwd = qrot(c.q, [0, 0, 1]), yaw = qaxis([0, 1, 0], this.yaw);
    match.tricks.toss(type, add(this.eye(), qrot(yaw, [-.24, -.05, .42])), add(add(mul(fwd, 15), [0, 3.8, 0]), mul(this.vel, .6)), this); sound('whoosh', null, 1.5, .4);
    if (this.third && this.double) { const D = this.double; D.v[HAND_L] = add(D.v[HAND_L], add(mul(fwd, 13), [0, 6, 0])); D.v[ELB_L] = add(D.v[ELB_L], [0, 5, 0]); }
  }

  /* The tube under the barrel: fires an orb a long way. Out of orbs? It makes a small boom ball of its own now and then. */
  lob(match, g) {
    const now = match.now, own = !this.nades.length; if (own && now < (g.brew || 0)) { sound('Empty', null, 1.2, .5); match.say(`Next orb in ${Math.ceil(g.brew - now)}`, 1); return; } if (own) g.brew = now + 9; const type = own ? 'boom' : this.nades.shift(), dir = vr.on ? qrot(g.rot, [0, 0, 1]) : qrot(this.cam().q, [0, 0, 1]);
    match.tricks.toss(type, add(g.pos, qrot(g.rot, [0, g.under[0] - .05, g.under[1] + .25])), add(mul(dir, 27), [0, 2.4, 0]), this); sound('thoomp', null, 1.3, .9); this.recoil.shot(GUNS.Shotgun.kick, .5); buzz(60, .9); if (this.third && this.double) this.double.kickback(dir, 1, { kick: { body: 1, push: .5 } });
  }

  /* Thumbs are clumsy, so on a phone the view leans gently toward a bot that's nearly in the middle. */
  assist(match, eye, fwd, dt) {
    let best = .11 / Math.max(.6, this.zoomed) ** .7, goal = null, who = null;
    for (const f of foes(match, this.squad)) {
      if (!f.alive) continue;
      const to = sub(f.aimPoint(), eye), d = len(to), dir = mul(to, 1 / d), off = Math.acos(clamp(dot(dir, fwd), -1, 1));
      if (d < 60 && off < best && !castWorld(eye, dir, d)) { best = off; goal = dir; who = f; }
    }
    if (!goal) return null;
    const pull = (input.fire ? 5.5 : 1.6) * dt;
    this.yaw += clamp(angleDelta(this.yaw, Math.atan2(goal[0], goal[2])), -.06, .06) * pull;
    this.pitch += clamp(-Math.asin(goal[1]) - this.pitch, -.06, .06) * pull;
    if (best >= .035) return null; const at = leadOn(this.gun, eye, who); return mix3(mad(eye, fwd, len(sub(at, eye))), at, .75); // the exact spot, a little ahead of anybody who's running
  }

  cast(o, d, max) {
    if (!this.alive) return null; if (this.third && (this.down > 0 || (this.ride && this.ride.car)) && this.double) return this.double.cast(o, d, max);
    const z = sizeOf(this), a = add(this.pos, [0, .3 * z, 0]), u = [0, Math.max(.3 * z, this.eye()[1] - this.pos[1] - .45 * z), 0], uu = dot(u, u), w = sub(o, a), ud = dot(u, d), wu = dot(w, u), wd = dot(w, d), den = uu - ud * ud;
    let s = den > 1e-6 ? sat((wu - wd * ud) / den) : 0; const t = Math.max(0, s * ud - wd); s = sat((wu + t * ud) / uu);
    const g = sub(mad(o, d, t), mad(a, u, s)), q = dot(g, g), R = .0625 * z * z; if (q < R && t < max) return { t: Math.max(0, t - Math.sqrt(R - q)), part: 1, along: .5 };
    if (!cursed(this, 'head')) return null; const c = add(this.eye(), [0, .12, 0]), to = sub(c, o), k = dot(to, d), r = len(sub(to, mul(d, k))); return r < .34 && k > 0 && k < max ? { t: k, part: 0, along: .5 } : null; // that enormous head
  }
}
