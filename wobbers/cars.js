'use strict';
/* Wobbly cars, monster trucks and motorbikes, parked along the roads. Anybody can hop in, bots too. They're a box on four soft springs, so they lean, bounce and nearly fall over.
   Jump out while it's moving and you keep all of its speed. Hit something hard enough and you'll be leaving through the windscreen. (There is no windscreen.)
   Whoever drives works out where it goes. Everybody else watches. */
/* How your hands sit on a motorbike's grips: palms down, thumbs inward */
const BAR_HOLD = [-1, 1].map(s => { const T = norm([-s * .155, .027, .053]), F0 = [0, -.35, 1], F = norm(mad(F0, T, -dot(F0, T))); return { p: [s * .392, .012, -.05], q: qbasis(cross(T, F), T, F) }; });
const CARS = { // half: half the width and length. axle: how far out the wheels are. seats: where hips go; the first one drives. helm: the steering wheel, or the handlebars
  car:   { name: 'Buggy', half: [.98, 2], tall: 1.02, wheel: .43, axle: [.88, 1.26], power: 17, top: 23, turn: .58, soft: .27, health: 260, seats: [[-.42, .98, .02], [.42, .98, .02], [-.42, 1.02, -.98], [.42, 1.02, -.98]], helm: [-.42, 1.3, .62], radio: [0, 1.17, .78], tip: 58, eye: 1.62 },
  truck: { name: 'Monster truck', half: [1.22, 2.55], tall: 1.75, wheel: .78, axle: [1.18, 1.62], power: 14, top: 19, turn: .56, soft: .42, health: 460, seats: [[-.52, 1.86, .52], [.52, 1.86, .52], [-.55, 1.98, -1.35], [.55, 1.98, -1.35]], helm: [-.52, 2.18, 1.14], radio: [0, 2.03, .98], tip: 58, eye: 1.62 },
  bike:  { name: 'Motorbike', half: [.36, 1.12], tall: .86, wheel: .41, axle: [0, .84], power: 21, top: 27, turn: .5, soft: .2, health: 150, seats: [[0, 1.08, -.3], [0, 1.14, -.82]], helm: [0, 1.28, .42], radio: [0, 1.165, .15], tip: 20, eye: 1.6, bike: true }
};
const CAR_TINTS = [[.96, .3, .26], [.22, .52, .96], [.98, .78, .16], [.3, .78, .42], [.95, .45, .75], [.6, .4, .95], [1, .55, .2], [.35, .85, .88]], CAR_NAMES = Object.keys(CARS);
const CRUNCH = { hurts: 6.5, flies: 12.5, bonks: 4.5 }; // metres a second: when a bump damages the car, throws everybody out, and flattens whoever is in the way
Object.assign(PAINT, { carPaint: [1, 1, 1], carShade: [.78, .78, .8], tyre: [.12, .12, .14], hub: [.85, .86, .9] });

/* ---------------- what they look like ---------------- */
const eyes_ = (x, y, z, r) => [-1, 1].flatMap(s => [['ball', [s * x, y, z], [r * 2, r * 2, r * 1.4], 'eyeWhite'], ['ball', [s * (x - r * .12), y + r * .1, z + r * .55], [r * .95, r * .95, r * .6], 'pupil']]);
const wheelArt = (r, w) => [['cyl', [0, 0, 0], [r * 2, w, r * 2], 'tyre', [0, 0, 90]], ['cyl', [0, 0, 0], [r * 1.18, w + .03, r * 1.18], 'hub', [0, 0, 90]], ...[0, 45, 90, 135].map(a => ['box', [0, 0, 0], [w + .05, r * 1.08, r * .16], 'boxYellow', [a, 0, 0]]), ...[0, 40, 80, 120, 160, 200, 240, 280, 320].map(a => ['box', [0, Math.cos(a * DEG) * r, Math.sin(a * DEG) * r], [w * .96, r * .1, r * .26], 'tyre', [a, 0, 0]])];
const HELM_ART = [...Array(12).keys()].map(k => { const a = k * 30 * DEG; return ['box', [Math.sin(a) * .19, Math.cos(a) * .19, 0], [.112, .034, .034], 'ink', [0, 0, -k * 30]]; }).concat([['box', [0, 0, 0], [.36, .04, .022], 'steel'], ['box', [0, -.09, 0], [.04, .18, .022], 'steel'], ['ball', [0, 0, -.012], [.09, .09, .05], 'boxYellow']]);
const BARS_ART = [['cyl', [0, .02, 0], [.05, .78, .05], 'steel', [0, 0, 90]], ...[-1, 1].flatMap(s => [['cyl', [s * .42, .02, -.03], [.062, .17, .062], 'ink', [0, s * 12, 90]], ['cyl', [s * .3, .06, .02], [.02, .1, .02], 'steel'], ['ball', [s * .33, .19, .02], [.13, .13, .04], 'lens']]), ['cyl', [0, -.42, .28], [.07, .96, .07], 'steel', [-32, 0, 0]], ['ball', [0, .02, .2], [.36, .36, .28], 'eyeWhite'], ['ball', [0, .03, .32], [.18, .18, .1], 'pupil'], ['box', [0, -.38, .36], [.2, .05, .5], 'boxYellow', [14, 0, 0]]];
const CAR_ART = {
  car: { paint: [['box', [0, .58, 0], [1.62, .34, 3.7], 'carPaint'], ['box', [0, .86, 1.34], [1.44, .3, 1.02], 'carPaint', [5, 0, 0]], ['box', [0, .88, -1.6], [1.5, .3, .62], 'carPaint'], ...[-1, 1].flatMap(s => [['box', [s * .8, .92, -.32], [.13, .36, 1.95], 'carShade'], ['ball', [s * .92, .84, 1.27], [.5, .46, 1.24], 'carPaint'], ['ball', [s * .92, .84, -1.27], [.5, .46, 1.24], 'carPaint']])],
    bits: [['box', [0, .72, -.3], [1.5, .1, 2.2], 'ink'], ...[[-.42, 0], [.42, 0], [-.42, -1], [.42, -1]].flatMap(([x, z]) => [['box', [x, .86, z], [.56, .18, .52], 'cream'], ['box', [x, 1.16, z - .27], [.54, .52, .13], 'cream', [-9, 0, 0]], ['box', [x, 1.16, z - .195], [.2, .5, .02], 'boxRed', [-9, 0, 0]]]), ...[-1, 1].flatMap(s => [['cyl', [s * .7, 1.32, -.44], [.075, .98, .075], 'steel'], ['cyl', [s * .7, 1.12, .84], [.05, .5, .05], 'steel', [-24, 0, 0]], ['cyl', [s * .45, .42, -1.95], [.11, .42, .11], 'steel', [90, 0, 0]]]), ['cyl', [0, 1.8, -.44], [.075, 1.46, .075], 'steel', [0, 0, 90]], ['cyl', [0, 1.34, .74], [.05, 1.42, .05], 'steel', [0, 0, 90]], ['box', [0, 1.02, .8], [1.42, .16, .16], 'ink'], ['cyl', [-.42, 1.18, .72], [.04, .3, .04], 'ink', [52, 0, 0]], ['box', [0, .5, 1.92], [1.5, .18, .14], 'steel'], ['box', [0, .5, -1.92], [1.5, .18, .14], 'steel'], ['box', [0, .72, 1.88], [.8, .16, .06], 'ink'], ...[-.27, -.09, .09, .27].map(x => ['box', [x, .745, 1.915], [.13, .1, .03], 'white']), ...eyes_(.44, 1.06, 1.76, .21), ...[-1, 1].map(s => ['ball', [s * .62, .84, -1.92], [.2, .14, .08], 'neonPink'])] },
  truck: { paint: [['box', [0, 1.22, 0], [1.9, .46, 4.7], 'carPaint'], ['box', [0, 1.62, 1.62], [1.7, .4, 1.4], 'carPaint', [4, 0, 0]], ...[-1, 1].flatMap(s => [['box', [s * .94, 1.7, .42], [.13, .5, 1.3], 'carShade'], ['box', [s * .98, 1.72, -1.35], [.12, .54, 2], 'carPaint'], ['ball', [s * 1.18, 1.58, 1.62], [.62, .36, 1.8], 'carPaint'], ['ball', [s * 1.18, 1.58, -1.62], [.62, .36, 1.8], 'carPaint']]), ['box', [0, 1.72, -2.3], [1.9, .54, .12], 'carShade'], ['box', [0, 1.78, -.32], [1.86, .66, .12], 'carShade']],
    bits: [['box', [0, .86, 0], [.7, .34, 3.6], 'ink'], ...[-1, 1].flatMap(s => [['cyl', [0, .78, s * 1.62], [.16, 2.1, .16], 'steel', [0, 0, 90]], ['cyl', [s * .74, 1, s * 1.3], [.09, .8, .09], 'boxYellow', [24, 0, 0]]]), ['box', [0, 1.48, .3], [1.7, .1, 1.3], 'ink'], ['box', [0, 1.48, -1.35], [1.84, .1, 1.9], 'plank'], ...[-.52, .52].flatMap(x => [['box', [x, 1.68, .5], [.62, .24, .56], 'cream'], ['box', [x, 2.04, .2], [.6, .6, .14], 'cream', [-9, 0, 0]], ['box', [x, 1.66, -1.35], [.6, .3, .5], 'wood']]), ...[-1, 1].flatMap(s => [['cyl', [s * .84, 2.34, -.32], [.1, 1, .1], 'steel'], ['cone', [s * .72, 2.06, 2.12], [.16, .74, .16], 'cream', [0, 0, s * -62]], ['cyl', [s * 1.02, 2.3, .06], [.15, 1.5, .15], 'steel'], ['ball', [s * .4, 2.98, -.3], [.24, .24, .2], 'glowWarm']]), ['cyl', [0, 2.84, -.32], [.1, 1.76, .1], 'steel', [0, 0, 90]], ['box', [0, 1.92, 1.02], [1.66, .16, .16], 'ink'], ['cyl', [-.52, 2.06, 1.24], [.045, .3, .045], 'ink', [52, 0, 0]], ['box', [0, 1.1, 2.42], [1.9, .24, .16], 'steel'], ['box', [0, 1.34, 2.36], [1.2, .26, .06], 'ink'], ...[-.42, -.21, 0, .21, .42].map(x => ['cone', [x, 1.4, 2.4], [.15, .15, .05], 'white', [180, 0, 0]]), ...eyes_(.52, 1.96, 2.18, .27)] },
  bike: { paint: [['ball', [0, .92, .16], [.36, .36, .78], 'carPaint'], ['ball', [0, .78, -.92], [.26, .22, .82], 'carPaint'], ['box', [0, .7, -.1], [.2, .24, .9], 'carShade']],
    bits: [['ball', [0, .98, -.42], [.38, .17, .72], 'ink'], ['ball', [0, 1.06, -.86], [.32, .15, .5], 'ink'], ['cyl', [0, .52, .02], [.36, .3, .36], 'steel', [0, 0, 90]], ['cyl', [0, .6, .1], [.24, .36, .24], 'hub', [0, 0, 90]], ...[-1, 1].flatMap(s => [['cyl', [s * .19, .42, -.5], [.1, 1.02, .1], 'steel', [96, 0, 0]], ['box', [s * .15, .52, -.55], [.05, .08, .74], 'steel', [10, 0, 0]], ['cyl', [s * .28, .42, .1], [.045, .22, .045], 'ink', [0, 0, 90]]]), ['ball', [0, .82, -1.3], [.16, .12, .08], 'neonPink']] }
};
const TYRES = { car: wheelArt(.43, .32), truck: wheelArt(.78, .62), bike: wheelArt(.41, .17) };

/* ---------------- one car ---------------- */
class Car {
  constructor(spot, idx, match) { Object.assign(this, { m: match, idx, home: spot, kind: spot.kind, C: CARS[spot.kind], tint: CAR_TINTS[idx * 5 % CAR_TINTS.length], riders: CARS[spot.kind].seats.map(() => null), solid: null }); this.park(); }
  /* Back to where it started, good as new */
  park() { Object.assign(this, { p: [...this.home.p], yaw: this.home.yaw, v: [0, 0, 0], yawV: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, gas: 0, turn: 0, helm: 0, spin: 0, on: 1, health: this.C.health, fire: 0, gone: 0, by: null, awake: 1, hum: 0, struck: new Map(), sore: 0, wet: false, news: null, quiet: 9, skid: 0 }); this.put(); }
  get q() { return qmul(qaxis([0, 1, 0], this.yaw), qmul(qaxis([1, 0, 0], this.pitch), qaxis([0, 0, 1], this.roll))); }
  at(v) { return add(this.p, qrot(this.q, v)); }
  get speed() { return hyp(this.v[0], this.v[2]); }
  get driver() { return this.riders[0]; }
  /* Something for bullets, feet and other cars to bump into */
  put() { if (this.solid) dropSolid(this.solid); if (this.gone) { this.solid = null; return; } const [w, l] = this.C.half, h = this.C.tall / 2; this.solid = addSolid({ kind: 'box', p: [this.p[0], this.p[1] + h + .12, this.p[2]], h: [w, h, l], c: Math.cos(this.yaw), s: Math.sin(this.yaw), r: hyp(w, l), seen: 0, car: this }); }

  /* Who works out where it goes? Whoever drives, or whoever drove it last while it's still rolling, or the browser that runs the match. */
  get mine() { const m = this.m, d = this.driver || this.by; if (!m.online) return true; if (d && d.human) return !!d.isPlayer; return m.hosting; }

  step(dt) {
    const C = this.C, m = this.m; if (this.gone) { if (m.now > this.gone && !m.fighters.some(f => f.alive && len(sub(f.root || f.pos, this.home.p)) < 5)) this.park(); return; }
    if (!this.mine) return this.follow(dt); const drv = this.driver; if (!drv) { this.gas = 0; this.turn *= Math.exp(-3 * dt); }
    if (drv || this.speed > .15 || Math.abs(this.v[1]) > .3 || this.fire) this.awake = 1.2; else this.awake -= dt; if (this.awake <= 0) { this.v = [0, 0, 0]; return; }
    if (this.solid) dropSolid(this.solid);
    for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 90) this.move(Math.min(left, 1 / 90)); this.put(); this.bowl(dt); this.sore = Math.max(0, this.sore - dt); this.tend(dt);
  }
  move(dt) {
    const C = this.C, m = this.m, s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = [s, 0, c], r = [c, 0, -s], q = this.q, v = this.v, n = C.bike ? 2 : 4, K = 9.81 / (n * C.soft), D = C.bike ? 2.6 : 1.05; let up = 0, tip = 0, lean = 0, on = 0, front = 0, back = 0, ice = false; const each = n / 2;
    for (const z of [-1, 1]) for (const x of C.bike ? [0] : [-1, 1]) { // each wheel on its spring
      const o = qrot(q, [x * C.axle[0], 0, z * C.axle[1]]), X = this.p[0] + o[0], Z = this.p[2] + o[2], g = floorAt(X, Z, this.p[1] + .62), low = this.p[1] + o[1]; if (z > 0) front += g / each; else back += g / each; const deep = g - low + C.soft; if (deep <= 0) continue;
      on++; if (g - low > .1) { this.p[1] += (g - low - .1) * .5; if (v[1] < 0) v[1] *= .4; } const vy = v[1] - this.pitchV * z * C.axle[1] + this.rollV * x * C.axle[0], F = clamp(deep * K - vy * D, 0, 60); up += F; tip -= F * z * C.axle[1]; lean += F * x * C.axle[0]; if (g < height(X, Z) + .1 && slick(X, Z)) ice = true;
    }
    const grip = on / n, vf = dot(v, f), vs = dot(v, r); this.on = grip; let a = 0; if (grip) {
      const gas = this.gas; if (gas > 0) a = vf < -.5 ? 24 * gas : C.power * gas * Math.max(0, 1 - vf / C.top); else if (gas < 0) a = vf > .6 ? 26 * gas : 9 * gas * Math.max(0, 1 + vf / 8); a *= grip * (ice ? .55 : 1); a -= vf * (gas ? .06 : .55); if (!gas && Math.abs(vf) < .5) a -= vf * 6; const hill = clamp((front - back) / (2 * C.axle[1]), -1, 1); a -= 9.81 * hill * (this.driver || Math.abs(hill) > .3 ? .85 : 0);
      const slip = vs * (1 - Math.exp(-(ice ? .9 : 5.2) * grip * dt)), wheel = vf * Math.tan(this.turn * C.turn) / (C.axle[1] * 1.55) / (1 + (vf / 15) ** 2 * .9); this.yawV += (wheel - this.yawV) * (1 - Math.exp(-(ice ? 3 : 9) * grip * dt));
      for (let k = 0; k < 3; k += 2) v[k] += f[k] * a * dt - r[k] * slip; if (Math.abs(vs) > 4.5 && m.now > this.skid) { this.skid = m.now + .28; if (!ice) sound('skid', this.p, .85 + Math.random() * .3, .5); for (const x of [-1, 1]) m.puff(this.at([x * C.half[0], .1, -C.axle[1]]), ice ? [.95, .97, 1] : [.8, .78, .75], .4, 1.6); }
    }
    v[1] += (up - G_PULL) * dt; const side = this.yawV * vf; // leaning: back when it speeds up, and out of a bend (a motorbike leans in)
    this.pitchV += (tip / 1.35 - a * (C.bike ? .5 : .62) * grip) * dt; if (C.bike) this.rollV += ((clamp(-side * .062, -.75, .75) + (this.driver ? 0 : .22) - this.roll) * 70 - this.rollV * 8.5) * dt; else this.rollV += (lean / .75 + side * .5 * grip) * dt;
    this.pitchV *= Math.exp(-(grip ? .8 : .25) * dt); if (!C.bike) this.rollV *= Math.exp(-(grip ? .8 : .25) * dt); if (!grip) { this.pitchV += -this.pitch * 1.2 * dt; if (!C.bike) this.rollV += -this.roll * 1.2 * dt; }
    this.pitch = clamp(this.pitch + this.pitchV * dt, -.8, .8); this.roll = clamp(this.roll + this.rollV * dt, -.85, .85); if (Math.abs(this.pitch) > .79) this.pitchV *= -.3; if (Math.abs(this.roll) > .84) this.rollV *= -.3;
    this.yaw += this.yawV * dt; for (let k = 0; k < 3; k++) this.p[k] += v[k] * dt; this.spin += vf / C.wheel * dt; this.helm = mix(this.helm, this.turn, 1 - Math.exp(-14 * dt));
    // Walls: three round bumpers along its length
    const [w, l] = C.half, R = w * .94; for (const z of C.bike ? [-l + R, l - R] : [-l + R, 0, l - R]) {
      const o = [Math.sin(this.yaw) * z, 0, Math.cos(this.yaw) * z], was = [this.p[0] + o[0], this.p[1], this.p[2] + o[2]], p = [...was]; bumped.car = null; pushOut(p, R, this.p[1] + .55, this.p[1] + C.tall + .3); const d = [p[0] - was[0], 0, p[2] - was[2]], far = hyp(d[0], d[2]); if (far < 1e-4) continue; const n_ = mul(d, 1 / far), hit_ = -dot(v, n_);
      if (bumped.panel && hit_ > 2.2 && m.toys && !bumped.panel.broken) { m.toys.smash(bumped.panel, add(p, [0, 1, 0]), mul(norm(flat(v)), 4 + this.speed * .7)); m.shake(p, .35); m.show.word('crash', add(p, [0, 1.6, 0]), 1.2); v[0] *= .9; v[2] *= .9; this.hurt(5, null); continue; }
      if (hit_ > 3 && bumped.panel && !bumped.panel.broken) continue; this.p[0] += d[0]; this.p[2] += d[2]; if (hit_ <= 0) continue; const other = bumped.car; if (other) { other.awake = 1.2; for (const k of [0, 2]) other.v[k] -= n_[k] * hit_ * .55; other.yawV += (Math.random() - .5) * hit_ * .15; }
      for (const k of [0, 2]) v[k] += n_[k] * hit_ * (other ? .8 : 1.32); this.yawV += (o[2] * n_[0] - o[0] * n_[2]) * hit_ * .34; this.crunch(hit_, n_, add(p, mul(n_, -R)));
    }
    if (grip && v[1] < 2) { const pad = padAt([this.p[0], floorAt(this.p[0], this.p[2], this.p[1] + .5), this.p[2]]); if (pad) { const t = liftFor(pad.up) / 9.81; v[1] = Math.min(24, liftFor(pad.up) * .92); for (const k of [0, 2]) v[k] = v[k] * .8 + pad.to[k] / (t + .3) * .8; this.p[1] += .3; this.pitchV += -.8 + Math.random(); this.rollV += (Math.random() - .5) * 2.4; sound('boing', this.p, .42, 1.6); m.show.word('boing', this.p, 1.8); } }
    if (this.p[1] < SEA - .25) { // glug glug
      sound('splash', this.p, .7, 1.4); m.show.word('splash', add(this.p, [0, 1.5, 0]), 1.8); for (let k = 0; k < 40; k++) m.puff([this.p[0], SEA + .3, this.p[2]], [.8, .93, 1], .3, 9); for (const g of [...this.riders]) if (g) this.leave(g, true); this.remove(24);
    }
  }
  /* Hit something */
  crunch(k, n, at) {
    const m = this.m; if (k < 2.5) return; if (this.sore <= 0) { this.sore = .25; sound(k > 7 ? 'crash' : 'knock', at, k > 7 ? .8 : .6, clamp(k / 9, .3, 1.3)); m.shake(at, clamp(k / 16, .1, .9)); if (k > 7) m.show.word('crash', add(at, [0, .9, 0]), 1 + k * .05); for (let j = 0; j < k * 1.6; j++) m.dots.push({ p: [...at], v: [(Math.random() - .5) * 8, Math.random() * 6, (Math.random() - .5) * 8], life: .4, age: 0, size: .07, c: [1, .8, .3], glow: 1, g: 9 }); }
    this.pitchV += Math.min(3, k * .22) * (Math.random() < .8 ? 1 : -1); if (k > CRUNCH.hurts) this.hurt((k - CRUNCH.hurts) * 9, this.driver); if (k > CRUNCH.flies) { const v = mul(n, -k); for (const f of [...this.riders]) if (f) { this.leave(f, true, [v[0] * .95 + this.v[0], 5.5, v[2] * .95 + this.v[2]]); if (m.hosting || f.isPlayer) m.hurt(f, 8, f.aimPoint(), [0, 0, 0], 1, null); } } // out you go
  }
  hurt(k, from) { if (this.gone || this.fire) return; this.health -= k; if (from) this.last = from; if (this.health <= 0) { this.fire = 2.8; sound('siren', this.p, 1.8, .6); for (const f of this.riders) if (f && f.isPlayer) this.m.say('Get out!', 2); } }
  tend(dt) {
    const m = this.m, k = this.health / this.C.health, at = this.C.bike ? [0, .8, 0] : [0, this.C.tall, this.C.axle[1]]; if (k < .4 && !calm && Math.random() < dt * (this.fire ? 60 : 16 * (1 - k))) m.dots.push({ p: this.at(add(at, [(Math.random() - .5) * .8, .1, (Math.random() - .5) * .5])), v: [(Math.random() - .5) + this.v[0] * .4, 2 + Math.random() * 1.6, (Math.random() - .5) + this.v[2] * .4], life: .8 + Math.random() * .6, age: 0, size: .35 + Math.random() * .5, c: this.fire && Math.random() < .7 ? pick([[1, .6, .2], [1, .35, .1]]) : [.3, .28, .3], glow: this.fire ? 1 : 0, g: -1.5 });
    if (this.fire) { this.fire -= dt; if (this.fire <= 0) { const p = add(this.p, [0, .9, 0]), by = this.last || this.driver || m.fighters[0]; for (const f of [...this.riders]) if (f) this.leave(f, true, [(Math.random() - .5) * 8, 11, (Math.random() - .5) * 8]); this.remove(38); m.tricks.burst(p, by, 7.5, 90); m.show.word('boom', add(p, [0, 1, 0]), 2.4); this.rubble(p); } }
  }
  rubble(p) { const T = this.m.toys, c = this.tint; for (let k = 0; k < 14; k++) { if (T.bits.length > 150) T.bits.shift(); const s = [.3 + Math.random() * .6, .08 + Math.random() * .2, .3 + Math.random() * .8]; T.bits.push({ p: add(p, [(Math.random() - .5) * 1.6, Math.random() * .6, (Math.random() - .5) * 2.4]), q: qeuler(Math.random() * 360, Math.random() * 360, 0), s, v: [(Math.random() - .5) * 13, 5 + Math.random() * 9, (Math.random() - .5) * 13], w: [0, 1, 2].map(() => (Math.random() - .5) * 12), c: k % 3 ? c : [.2, .2, .22], age: 0, life: 5 + Math.random() * 3, thick: Math.min(...s) / 2 }); } }
  remove(wait) { this.gone = this.m.now + wait; this.fire = 0; if (this.solid) dropSolid(this.solid); this.solid = null; this.v = [0, 0, 0]; }

  /* Anybody in the way goes flying. */
  bowl() {
    const m = this.m, S = this.speed; if (S < CRUNCH.bonks || !m.playing) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), [w, l] = this.C.half, by = this.driver || this.by, hits = new Map();
    for (const f of m.fighters) {
      if (!f.alive || f.ride || f.how === 6 || f === by || (this.struck.get(f) || 0) > m.now) continue; const q = f.root || add(f.pos, [0, .99, 0]), dx = q[0] - this.p[0], dz = q[2] - this.p[2], dy = q[1] - .99 - this.p[1], x = dx * c - dz * s, z = dx * s + dz * c; if (Math.abs(x) > w + .42 || Math.abs(z) > l + .5 || dy > this.C.tall + .2 || dy < -1.4) continue;
      const to = norm(add(flat(sub(q, this.p)), [1e-3, 0, 0])); if (dot(this.v, to) < 1.5) continue; this.struck.set(f, m.now + .8); const foe = !by || harms(m, by, f), d = norm(flat(this.v)); sound('squash', q, 1.2, .8); m.show.word(S > 11 ? 'pow' : 'bonk', q, 1.4); this.v = mul(this.v, .95); const fly = [this.v[0] * .85 + to[0] * 3, 3.5 + S * .27, this.v[2] * .85 + to[2] * 3];
      if (foe && by) hits.set(f, { amount: clamp((S - 3) * 5.6, 8, 100), push: mul(d, 20), part: 1, along: .5, at: q }); if (!m.online || m.hosting || f.isPlayer) hurl(f, foe ? fly : mul(fly, .6)); else f.flop && f.flop(1, mul(fly, 7));
    }
    if (hits.size && by) m.land(hits, { trips: 0, wheels: true }, by);
  }

  /* ---------------- getting in and out ---------------- */
  seatOf(k) { const s = this.C.seats[k]; return { p: this.at(s), q: this.q }; }
  /* Hop in. The first empty seat, or a given one. */
  board(f, seat = -1) {
    if (this.gone || this.fire || !f.alive || (f.ride && f.ride.car)) return false; if (seat < 0) seat = this.riders.indexOf(null); if (seat < 0 || this.riders[seat]) return false; this.riders[seat] = f; f.ride = { car: this, seat, at: this.m.now }; this.awake = 1.2; if (seat === 0) { this.by = f; this.gas = this.turn = 0; } f.slide = f.isPlayer ? 0 : false; f.climb = null;
    sound('click', f.isPlayer ? null : this.p, .6, .9); if (seat === 0) sound('starter', f.isPlayer ? null : this.p, this.C.bike ? 1.3 : this.kind === 'truck' ? .7 : 1, .9); if (!f.isPlayer) { f.air = f.rise = false; f.landed = true; f.path = null; f.down = 0; f.stagger = .45; }
    return true;
  }
  /* Out you get. fly: keep the speed and go sailing through the air. */
  leave(f, fly, v) {
    const k = this.riders.indexOf(f); if (k >= 0) this.riders[k] = null; f.ride = null; if (k === 0) this.gas = 0; if (!f.alive) return; const S = this.speed; v = v || (fly || S > 5 ? [this.v[0] * 1.08, 6.2 + Math.max(0, this.v[1]) * .8 + S * .07, this.v[2] * 1.08] : null); const out = this.at([this.C.seats[Math.max(0, k)][0] < 0 ? -this.C.half[0] - .5 : this.C.half[0] + .5, .3, this.C.seats[Math.max(0, k)][2]]);
    if (v) { const top = this.at(add(this.C.seats[Math.max(0, k)], [0, .5, 0])); if (f.isPlayer) { f.pos = [top[0], top[1] - .6, top[2]]; f.fling(v); if (S > 9) this.m.show.word('boing', f.pos, 1.3); } else { f.root = [...top]; hurl(f, v); } sound('whoosh', f.isPlayer ? null : top, 1.1, .8); return; }
    const y = floorAt(out[0], out[2], this.p[1] + 1.4); pushOut(out, .3, y + .3, y + 1.6); if (f.isPlayer) { f.pos = [out[0], y, out[2]]; f.vel = [0, 0, 0]; f.fallSpeed = 0; f.landed = true; } else { f.root = [out[0], y + .99, out[2]]; f.vel = [0, 0, 0]; f.path = null; }
  }

  /* Somebody else is driving: go where they say it is, guessing a little ahead. */
  follow(dt) {
    const n = this.news; if (this.solid) dropSolid(this.solid); if (n && n.age < 1.5) { n.age += dt; const a = Math.min(n.age, .3), k = 1 - Math.exp(-12 * dt), goal = mad(n.p, n.v, a); if (len(sub(goal, this.p)) > 9) this.p = [...goal]; else this.p = mix3(this.p, goal, k); this.v = [...n.v]; this.yaw += angleDelta(this.yaw, n.yaw) * k; this.pitch = mix(this.pitch, n.pitch, k); this.roll = mix(this.roll, n.roll, k); this.turn = n.turn; this.helm = mix(this.helm, n.turn, k); this.spin += dot(this.v, [Math.sin(this.yaw), 0, Math.cos(this.yaw)]) / this.C.wheel * dt; this.health = n.health; } else this.v = [0, 0, 0];
    this.put(); this.tend(0);
  }

  scene(out, eye, night) {
    if (this.gone) return; const A = this.art_, p = this.p; if (A && !this.fire && !this.driver && A.x === p[0] && A.y === p[1] && A.z === p[2] && A.yaw === this.yaw && A.pitch === this.pitch && A.roll === this.roll && A.helm === this.helm && A.spin === this.spin && A.health === this.health) { for (const o of A.list) out.solids.push(o); if (len(sub(p, eye)) < 24) radio.carScene(this, out); return; } // parked: exactly the same as last time
    const from = out.solids.length, C = this.C, M = meshes.items, q = this.q, put_ = (mesh, v, r, extra) => out.solids.push({ mesh, m: m4(this.at(v), r ? qmul(q, r) : q), ...extra }), hot = this.fire ? .25 + .25 * Math.sin(app.time * 30) : 0, burnt = mul(this.tint, .45 + .55 * sat(this.health / C.health * 1.6)), sag = .02;
    put_(M['paint_' + this.kind], [0, sag, 0], null, { tint: burnt, flash: hot }); put_(M['bits_' + this.kind], [0, sag, 0], null, { flash: hot }); const steer = this.helm * C.turn, roll = this.spin;
    for (const z of [-1, 1]) for (const x of C.bike ? [0] : [-1, 1]) { const at = [x * C.axle[0] * 1.06, 0, z * C.axle[1]], w = this.at(at), g = this.on ? floorAt(w[0], w[2], this.p[1] + .62) : -99, y = C.wheel + clamp(g - w[1], -.16, .2); put_(M['tyre_' + this.kind], [at[0], y, at[2]], qmul(z > 0 ? qaxis([0, 1, 0], steer * (C.bike ? .8 : 1)) : [0, 0, 0, 1], qaxis([1, 0, 0], roll))); }
    if (C.bike) put_(M.carBars, C.helm, qaxis([0, 1, 0], steer * .8)); else put_(M.carHelm, C.helm, qmul(qaxis([1, 0, 0], 34 * DEG), qaxis([0, 0, 1], -this.helm * 1.9))); this.art_ = { list: out.solids.slice(from), x: p[0], y: p[1], z: p[2], yaw: this.yaw, pitch: this.pitch, roll: this.roll, helm: this.helm, spin: this.spin, health: this.fire ? -1 : this.health }; if (len(sub(this.p, eye)) < 24) radio.carScene(this, out);
    if (this.driver && night > .15) { const f = qrot(q, [0, 0, 1]), a = this.at([0, C.tall, C.half[1]]); out.lights.push({ p: mad(a, f, 5.5), r: 13, c: mul([1.7, 1.5, 1.1], night) }); for (const s of C.bike ? [0] : [-1, 1]) out.dots.push({ p: this.at([s * .46, C.tall, C.half[1] + .1]), size: 1.3, c: [1, .92, .7], a: .5 * night, glow: 1 }); }
  }
}

/* ---------------- all of them ---------------- */
class Cars {
  constructor(match) { this.m = match; this.list = match.demo ? [] : garage.map((s, k) => new Car(s, k, match)); this.engine = null; }
  clear() { for (const c of this.list) { if (c.solid) dropSolid(c.solid); c.solid = null; } this.quiet(); }
  /* One within reach, with room */
  near(p, reach = 1.5) { let best = null, close = reach; for (const c of this.list) { if (c.gone || c.fire || !c.riders.includes(null)) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = p[0] - c.p[0], dz = p[2] - c.p[2], x = Math.max(0, Math.abs(dx * k - dz * s) - c.C.half[0]), z = Math.max(0, Math.abs(dx * s + dz * k) - c.C.half[1]), d = hyp(x, z); if (d < close && Math.abs(p[1] - c.p[1]) < 2.2) { close = d; best = c; } } return best; }
  blast(p, r, damage, by) { for (const c of this.list) { if (c.gone) continue; const d = sub(add(c.p, [0, .7, 0]), p), l = len(d); if (l > r + 1.5) continue; const k = 1 - l / (r + 1.5); if (c.mine) { c.awake = 1.2; const o = norm(flat(add(d, [1e-3, 0, 0]))), g = c.kind === 'truck' ? .55 : c.C.bike ? 1.5 : 1; c.v = add(c.v, [o[0] * 9 * k * g, 6.5 * k * g, o[2] * 9 * k * g]); c.rollV += (Math.random() - .5) * 7 * k; c.pitchV += (Math.random() - .5) * 5 * k; c.hurt(damage * k * .8, by); } } }
  /* Fields push and pull cars as well. out: speed added away from p. */
  shove(p, r, out, up) { for (const c of this.list) { if (c.gone || !c.mine) continue; const d = sub(c.p, p), l = hyp(d[0], d[2]); if (l > r) continue; const k = (1 - l / r) * (c.kind === 'truck' ? .5 : 1); c.awake = 1.2; c.v[0] += d[0] / (l || 1) * out * k; c.v[2] += d[2] / (l || 1) * out * k; c.v[1] += up * k; } }
  update(dt) {
    for (const c of this.list) { c.riders.forEach((f, k) => { if (f && (!f.alive || !f.ride || f.ride.car !== c)) { c.riders[k] = null; if (f.ride && f.ride.car === c) f.ride = null; } }); c.step(dt); } this.humm();
  }
  /* What friends need to hear about the cars we look after, packed small. */
  news() {
    const p = new Pack(), now = this.m.now; for (const c of this.list) { if (!c.mine) continue; if (c.gone ? now > (c.told || 0) : c.awake > 0) c.told = c.gone ? c.gone : now + 1.6; else if (now > (c.told || 0)) continue; if (c.gone && c.gone - now < 1) continue;
      p.put(c.idx, 5).put(c.gone ? 1 : 0, 1).put((c.p[0] + 255) * 32, 14).put((c.p[1] + 10) * 20, 12).put((c.p[2] + 255) * 32, 14).put(((c.yaw / TAU % 1) + 1) % 1 * 512 % 512, 9).put((c.pitch + 1) * 31, 6).put((c.roll + 1) * 31, 6).put((c.v[0] + 32) * 8, 9).put((c.v[1] + 25) * 5, 8).put((c.v[2] + 32) * 8, 9).put((c.turn + 1) * 7, 4).put(c.health / c.C.health * 31, 5).put(c.fire ? 1 : 0, 1); } return p.text;
  }
  hear(text) {
    if (typeof text !== 'string' || !text) return; for (const u = new Unpack(text); u.left >= 103;) {
      const c = this.list[u.get(5)], gone = u.get(1), n = { p: [u.get(14) / 32 - 255, u.get(12) / 20 - 10, u.get(14) / 32 - 255], yaw: u.get(9) / 512 * TAU, pitch: u.get(6) / 31 - 1, roll: u.get(6) / 31 - 1, v: [u.get(9) / 8 - 32, u.get(8) / 5 - 25, u.get(9) / 8 - 32], turn: u.get(4) / 7 - 1, health: u.get(5) / 31, fire: u.get(1), age: 0 }; if (!c || c.mine) continue; n.health *= c.C.health; const key = text.length + n.p.join() + n.yaw; if (c.heardKey === key) continue; c.heardKey = key;
      if (gone && !c.gone) { const m = this.m; for (const f of [...c.riders]) if (f) c.leave(f, true); if (n.p[1] < SEA + .4) { sound('splash', c.p, .7, 1.4); m.show.word('splash', add(c.p, [0, 1.5, 0]), 1.8); } else { m.tricks.burst(add(c.p, [0, .9, 0]), c.by || m.fighters[0], 7.5, 90); c.rubble(add(c.p, [0, .9, 0])); } c.remove(38); } else if (!gone) { if (c.gone) c.park(); c.news = n; c.awake = 1.2; c.fire = n.fire ? Math.max(c.fire, .5) : 0; }
    }
  }
  /* The engine you can hear: yours, or the closest one with somebody in it */
  humm() {
    if (!audio || !takes.engine) return; const you = this.m.player; let c = you && you.ride && you.ride.car, near = 70; if (!c && you) for (const o of this.list) if (o.driver && !o.gone) { const d = len(sub(o.p, you.pos)); if (d < near) { near = d; c = o; } } if (!c || muted || !this.m.playing || app.paused) return this.quiet();
    if (!this.engine) { const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = takes.engine[0]; s.loop = true; s.loopStart = (s.buffer.lead || 0) + .04; s.loopEnd = s.loopStart + 2; /* two seconds of a real engine, round and round */ g.gain.value = 0; s.connect(g); g.connect(audio.out); s.start(); this.engine = { s, g }; } const mine = you.ride && you.ride.car === c, k = c.speed / c.C.top, t = audio.currentTime; this.engine.s.playbackRate.setTargetAtTime((c.C.bike ? 1.25 : c.kind === 'truck' ? .6 : .9) * (.7 + k * 1.3 + Math.abs(c.gas) * .25), t, .08); this.engine.g.gain.setTargetAtTime((mine ? .34 : .5 / (1 + (near / 11) ** 1.5)) * (.55 + Math.abs(c.gas) * .45), t, .08);
  }
  quiet() { if (this.engine) { const e = this.engine; this.engine = null; try { e.g.gain.setTargetAtTime(0, audio.currentTime, .06); e.s.stop(audio.currentTime + .4); } catch { /* already quiet */ } } }
  scene(out, eye, ahead) { const n = render.day.night; for (const c of this.list) { if (c.gone) continue; const d = sub(c.p, eye), far = dot(d, d); if (far > 150 * 150 || (dot(d, ahead) < -9 && far > 144) || (vr.on && beside(d, ahead, 6))) continue; c.scene(out, eye, n); if (far > 60 && !c.driver && this.m.player && this.m.player.alive && !this.m.player.ride) this.m.toys.beam(out, add(c.p, [0, c.C.tall + .3, 0]), 'car', 8, .3, eye, c); } }
}

/* ---------------- bots behind the wheel ---------------- */
function botDrives(f, m, now, dt) {
  const r = f.ride, c = r.car, seat = c.seatOf(r.seat); f.how = 8; f.root = [...seat.p]; f.vel = [...c.v]; f.yaw = c.yaw; const boss = m.bossOf(f);
  if (c.fire && c.fire < 1.6 + f.idx % 3 * .3) return c.leave(f, true); if (r.seat !== 0) { const d = c.driver; if ((!d && now > r.at + 1.5) || (!d && c.speed < 1 && now > r.at + .8)) return c.leave(f); return; } // passengers come along, and get out when the driver does
  if (!m.playing) { c.gas = -1; return; } const goal = f.after || f.goal, far = hyp(goal[0] - c.p[0], goal[2] - c.p[2]); r.think = r.think || 0;
  if (now > r.think) { r.think = now + .25; const list = f.path && f.path.goal && hyp(f.path.goal[0] - goal[0], f.path.goal[2] - goal[2]) < 3 ? f.path : null; r.next = null; const s = f.sign && far > 12 ? signTo(...f.sign) : null, here = [c.p[0], c.p[1], c.p[2]]; if (s && s.done) { let q = here; for (let k = 0; k < 3; k++) { const n = followSign(s, q); if (!n) break; q = [n[0], n[1], n[2]]; if (hyp(q[0] - here[0], q[2] - here[2]) > 7) break; } if (q !== here) r.next = q; } else if (!list) { const to = [...goal]; guide.ask(f, here, to, l => { f.path = l ? { list: l, goal: to } : null; f.leg = 0; }); }
    if (!r.next && f.path) { const l = f.path.list; for (let k = l.length - 1; k >= f.leg; k--) if (hyp(l[k][0] - here[0], l[k][2] - here[2]) < 5) { f.leg = k + 1; break; } r.next = l[Math.min(l.length - 1, f.leg)]; } if (!r.next) r.next = goal; }
  const t = f.target, close = t && t.alive && len(sub(t.aimPoint(), c.p)); const aim = close && close < 26 && close > 4 && !t.big ? t.aimPoint() : r.next || goal, dx = aim[0] - c.p[0], dz = aim[2] - c.p[2], off = angleDelta(c.yaw, Math.atan2(dx, dz)); // see somebody? drive at them
  if (r.back > now) { c.gas = -1; c.turn = r.backTurn; } else { c.turn = clamp(off * 1.7, -1, 1); c.gas = Math.abs(off) > 1.9 ? -.8 : clamp(1.05 - Math.abs(off) * .55 - (c.speed > 12 && Math.abs(off) > .5 ? .8 : 0), -.5, 1) * (far < 16 ? .5 : 1); r.slow = c.speed < 1.2 ? (r.slow || 0) + dt : 0; if (r.slow > 1.3) { r.slow = 0; r.tries = (r.tries || 0) + 1; r.back = now + 1.1; r.backTurn = off > 0 ? -1 : 1; if (r.tries > 2) return c.leave(f); } }
  if (close && close < 26 && now > (r.honk || 0)) { r.honk = now + 1.4 + Math.random() * 2; sound('horn', c.p, c.kind === 'truck' ? .7 : 1 + c.idx % 4 * .12, 1); m.show.word('honk', c.at([0, c.C.tall + 1, 1]), .9); }
  if (far < 9 || (now > r.at + 26) || (boss && !boss.ride && boss !== f && Math.random() < dt * .3) || (close && close < 9 && c.speed < 4 && now > r.at + 4)) { f.sign = f.path = null; f.nextGoal = 0; c.leave(f, c.speed > 7); }
}
