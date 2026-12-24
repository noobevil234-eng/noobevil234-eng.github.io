'use strict';
/* Things that throw you about: launch pads, bouncers, cannons, ziplines, conveyor belts and snow.
   And everything that breaks: walls, doors, fences and roofs come apart when you shoot them, blow them up or run straight through. */
const FLY = { cannon: 36, zip: 15, reach: 3, slide: 21, sea: 15, fallsOpen: 10 }; // speeds in metres a second. fallsOpen: drop further than this and your glider opens by itself
const SNOW = { slip: .62, start: .24 };      // how steep snow has to be before you slide whether you like it or not, and how steep when you take a run at it
const CLIFF = 1.25;                          // steeper than this and nobody can climb it
/* How fast you have to run into each kind of thing to go through it, and how much it bothers you: chance of ending up on your face */
const CRASH = { door: { fast: 2.4, trip: .05 }, fence: { fast: 2.4, trip: .14 }, board: { fast: 3, trip: .1 }, wall: { fast: 4.4, trip: .34 }, roof: { fast: 14, trip: 1 } };
let G_PULL = 9.81;                           // how hard the world pulls. Only the sandbox changes it
const liftFor = up => Math.sqrt(2 * 9.81 * up);   // how fast you have to leave the ground to get this high

/* The hill under somebody's feet: which way is up, how steep, and whether it's snow. Null when they're standing on something built. */
function hillAt(p) { if (Math.abs(p[1] - height(p[0], p[2])) > .5) return null; const [x, z] = uphill(p[0], p[2]), s = hyp(x, z); return { x: s > 1e-4 ? x / s : 0, z: s > 1e-4 ? z / s : 0, s, ice: slick(p[0], p[2]) > 0 }; }
/* The pad under somebody's feet, if there is one */
const padAt = p => { for (const q of pads) if (Math.abs(p[1] - q.p[1]) < .5 && hyp(p[0] - q.p[0], p[2] - q.p[2]) < q.r + .15) return q; return null; };
/* How fast to set off sideways so that a hop ends up where a bouncer means you to go (you slow down a little in the air) */
const hopTo = q => { const t = liftFor(q.up) / 9.81 + .45; return mul(q.to, 1.5 / (1 - Math.exp(-1.5 * t))); };
/* The big wheel. It goes by the round's own clock, so friends see every seat in the same place. seats: the floors you stand on. */
const wheelTurn = (w, t) => t * w.speed * DEG, seats = [];
const seatPlace = (w, k, t) => { const a = k / w.n * TAU + wheelTurn(w, t), x = Math.sin(a) * w.R, c = Math.cos(w.yaw * DEG), s = Math.sin(w.yaw * DEG); return [w.p[0] + x * c, w.p[1] - Math.cos(a) * w.R - HANG, w.p[2] - x * s]; };
function turnWheels(t, dt) {
  if (!seats.length) for (const w of wheels) for (let k = 0; k < w.n; k++) seats.push({ w, k, v: [0, 0, 0], solid: { kind: 'box', p: seatPlace(w, k, t), h: [1.12, .08, .92], c: Math.cos(w.yaw * DEG), s: Math.sin(w.yaw * DEG), r: 1.46, seen: 0 } });
  for (const q of seats) { const p = seatPlace(q.w, q.k, t), was = q.solid.p; q.v = dt > 0 && len(sub(p, was)) < 2 ? mul(sub(p, was), 1 / dt) : [0, 0, 0]; dropSolid(q.solid); q.solid.p = p; addSolid(q.solid); }
}
/* How fast the floor itself is moving: a seat on the big wheel, or a conveyor belt */
const beltAt = p => { for (const q of seats) { const s = q.solid; if (Math.abs(p[1] - s.p[1] - s.h[1]) < .4) { const [x, z] = toLocal(s, p[0] - s.p[0], p[2] - s.p[2]); if (Math.abs(x) < s.h[0] && Math.abs(z) < s.h[2]) return [q.v[0], 0, q.v[2]]; } } for (const b of belts) { if (Math.abs(p[1] - b.p[1]) > .35) continue; const dx = p[0] - b.p[0], dz = p[2] - b.p[2], s = Math.sin(b.yaw), c = Math.cos(b.yaw); if (Math.abs(dx * c - dz * s) < b.w / 2 && Math.abs(dx * s + dz * c) < b.l / 2) return [s * b.speed, 0, c * b.speed]; } return null; };
/* The nearest cable you could reach up and grab */
function cableAt(p) {
  let best = null; const hand = [p[0], p[1] + 2.1, p[2]];
  zips.forEach((z, k) => { const d = sub(z.b, z.a), t = sat(dot(sub(hand, z.a), d) / dot(d, d)), far = len(sub(mad(z.a, d, t), hand)); if (far < FLY.reach && (!best || far < best.far)) best = { zip: z, k, t, far, l: len(d) }; }); return best;
}
const cannonAt = p => { let best = null; cannons.forEach((c, k) => { const d = hyp(p[0] - c.p[0], p[2] - c.p[2]); if (d < 2.5 && Math.abs(p[1] - c.p[1]) < 1.6 && (!best || d < best.d)) best = { cannon: c, k, d }; }); return best; };
const SEAT = 1.32, TILT = .55; // how high off its plate you stand in a cannon, and how far above your view it points
const barrelPitch = look => clamp(look - TILT, -1.35, -.12);

/* ---------------- drawing the breakable things ----------------
   They're baked into big meshes, a block at a time. When one breaks, its own corners are rubbed out of the mesh. */
function buildPanels() {
  const blocks = new Map(); for (const l of panels) { const k = Math.floor(l.p[0] / 42) + ',' + Math.floor(l.p[2] / 42); if (!blocks.has(k)) blocks.set(k, new Geo()); const g = blocks.get(k); l.geo = g; l.from = g.count; for (const p of l.parts) if (!p.ghost) g.shape(p.kind, p.p, qeuler(...p.e), p.s, PAINT[p.col]); l.count = g.count - l.from; }
  return [...blocks.values()];
}
function rubOut(l, back) { if (!l.geo || !l.geo.mesh) return; render.patch(l.geo.mesh, l.from * 9, back ? l.geo.v.subarray(l.from * 9, (l.from + l.count) * 9) : new Float32Array(l.count * 9)); }
/* Everything back the way it was */
function mendAll() { roofs.back(); for (const l of panels) { l.left = l.hp; if (l.home) l.home.gone = 0; if (l.broken) { l.broken = false; for (const s of l.solids) addSolid(s); rubOut(l, true); } } }

const YOKE_ART = [['box', [-.98, 1.15, 0], [.16, 2.3, .5], 'steel'], ['box', [.98, 1.15, 0], [.16, 2.3, .5], 'steel'], ['box', [0, .12, 0], [2.1, .2, .7], 'steel'], ['cyl', [-1.08, 2.2, 0], [.42, .1, .42], 'gold', [0, 0, 90]], ['cyl', [1.08, 2.2, 0], [.42, .1, .42], 'gold', [0, 0, 90]]];
const BARREL_ART = [['cyl', [0, 0, -.95], [1.46, 2, 1.46], 'ink', [90, 0, 0]], ['cyl', [0, 0, .02], [1.72, .28, 1.72], 'boxRed', [90, 0, 0]], ['cyl', [0, 0, .165], [1.3, .01, 1.3], 'black', [90, 0, 0]], ['cyl', [0, 0, -.9], [1.56, .16, 1.56], 'gold', [90, 0, 0]], ['ball', [0, 0, -1.9], [1.46, 1.46, 1], 'ink'], ['cyl', [0, .2, -2.36], [.07, .3, .07], 'sand', [70, 0, 0]]];
const CHAIR_ART = [['box', [0, -1.1, 0], [.07, 2.2, .07], 'steel'], ['box', [0, -2.2, .1], [1.3, .08, .5], 'boxRed'], ['box', [0, -1.86, -.14], [1.3, .6, .07], 'boxRed'], ['cyl', [0, 0, 0], [.3, .12, .3], 'steel', [90, 0, 0]]];
const ALTAR_ART = [['ball', [0, 0, 0], [.62, .62, .62], 'orb'], ['cyl', [0, 0, 0], [1.1, .05, 1.1], 'orbRing', [20, 0, 14]], ['cyl', [0, 0, 0], [.96, .04, .96], 'orbRing', [-34, 0, 30]]];

/* ---------------- one match's worth ---------------- */
class Toys {
  constructor(match) {
    this.m = match; this.bits = []; this.soon = []; this.log = new Uint8Array(Math.ceil(panels.length / 6)); this.code = ''; mendAll();
    this.barrels = cannons.map(c => ({ yaw: c.yaw, pitch: -.7, puff: 0, rider: null })); this.altars = altars.map((a, k) => ({ ...a, at: k, ready: 0 }));
  }

  /* ---------------- breaking ---------------- */
  /* A bullet: things wear down before they go. */
  chip(l, amount, at, dir) {
    if (l.broken) return; l.left -= amount; if (l.left <= 0) return this.smash(l, at, mul(dir, 4 + Math.min(9, amount * .12)));
    this.m.puff(at, PAINT[l.parts[0].col], .08, 2); if (Math.random() < .4) sound('knock', at, .8 + Math.random() * .5, .4);
  }
  smash(l, at, push = [0, 0, 0], told) {
    if (l.broken) return; l.broken = true; for (const s of l.solids) dropSolid(s); rubOut(l); roofs.off(l); this.log[l.id / 6 | 0] |= 1 << l.id % 6; this.code = '';
    const you = this.m.player, eye = you ? you.pos : l.p, far = hyp(l.p[0] - eye[0], l.p[2] - eye[2]), heavy = l.type === 'wall' || l.type === 'roof'; sound(heavy ? 'crash' : 'crack', l.p, .85 + Math.random() * .3, heavy ? 1 : .8);
    if (far < 90) { // bits fly
      const most = far < 35 ? 1 : .5; for (const p of l.parts) {
        if (p.ghost || Math.random() > (p.solid ? 1 : most)) continue; const q = qeuler(...p.e), n = p.solid && !told ? [0, 1, 2].map(a => Math.max(1, Math.min(4, Math.round(p.s[a] / (a === 1 ? 1.1 : 1.15))))) : [1, 1, 1], S = p.s.map((v, a) => v / n[a]), kind = p.kind === 'prism' ? [1, .16, 1] : [1, 1, 1];
        for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
          if (this.bits.length > 150) this.bits.shift(); const c = add(p.p, qrot(q, [((i + .5) / n[0] - .5) * p.s[0], ((j + .5) / n[1] - .5) * p.s[1], ((k + .5) / n[2] - .5) * p.s[2]])), d = sub(c, at), near = 1.6 / (1 + dot(d, d) * .35), out = norm(add(d, [0, .3, 0]));
          this.bits.push({ p: c, q, s: S.map((v, a) => v * kind[a]), v: add(add(mul(push, near * (.6 + Math.random() * .7)), mul(out, near * 2.2 * Math.random())), [0, Math.random() * 1.6, 0]), w: [0, 1, 2].map(() => (Math.random() - .5) * 9 * (.4 + near)), c: PAINT[p.col], age: 0, life: 3.4 + Math.random() * 2.2, thick: Math.min(...S) / 2 });
        }
      }
      for (let k = 0; k < 8; k++) this.m.puff(add(l.p, [(Math.random() - .5) * 2, (Math.random() - .5) * 1.5, (Math.random() - .5) * 2]), [.85, .8, .72], .3, 2.5);
    }
    const h = l.home; if (h && l.type !== 'roof' && ++h.gone >= h.need && !h.roof.broken) this.soon.push({ l: h.roof, t: .4 }); // nothing left to hold the roof up
  }
  /* Somebody ran into it. True if they went through. */
  crash(f, l, v, weak = 1) {
    const s = hyp(v[0], v[2]), c = CRASH[l.type]; if (l.broken || s < c.fast * weak) return false; const at = [...(f.root || add(f.pos, [0, 1, 0]))]; this.smash(l, at, mul(norm(flat(v)), 3 + s * .8)); this.m.shake(at, l.type === 'wall' ? .45 : .2); if (l.type === 'wall' || f.isPlayer) this.m.show.word('crash', add(at, [0, .4, 0]), l.type === 'wall' ? 1.3 : .8);
    if (f.isPlayer) buzz(70, .8); if (f.flop && Math.random() < c.trip) f.flop(.55, add(mul(norm(flat(v)), 50), [0, 25, 0])); else if (!f.isPlayer) f.stumble(.7); else { f.body.kick(1, Math.random() < .5 ? 1 : -1); if (f.double) f.double.stumble(.8); } return true;
  }
  /* A bang nearby */
  blast(p, r, k = 11) { for (const l of panels) if (!l.broken) { const d = sub(l.p, p); if (Math.abs(d[0]) > r + 4 || Math.abs(d[2]) > r + 4) continue; const far = Math.max(0, len(d) - (l.type === 'roof' ? 2.6 : 1)); if (far < r) this.smash(l, p, mul(norm(add(d, [0, .6, 0])), k * (1.2 - far / r))); } }
  /* What's broken, as text for friends, and what they've broken */
  get news() { return this.code || (this.code = String.fromCharCode(...[...this.log].map(v => 48 + v))); }
  hear(text) { if (typeof text !== 'string' || text === this.last || text.length > this.log.length + 4) return; this.last = text; for (let k = 0; k < Math.min(text.length, this.log.length); k++) { const more = (text.charCodeAt(k) - 48 & 63) & ~this.log[k]; if (more) for (let b = 0; b < 6; b++) if (more >> b & 1 && panels[k * 6 + b]) { const l = panels[k * 6 + b]; this.smash(l, add(l.p, [Math.random() - .5, 0, Math.random() - .5]), [(Math.random() - .5) * 6, 2, (Math.random() - .5) * 6], true); } } }

  /* A cannon goes off */
  bang(b, at, v) { b.puff = 1; b.rider = null; const d = norm(v); sound('cannon', at, .9 + Math.random() * .2, 1.6); this.m.shake(at, .8); this.m.show.word('boom', at, 1.4); this.m.show.lamps.flash(at, [5, 3, 1.4], 15, .35); this.m.noise = { p: at, at: this.m.now }; for (let k = 0; k < 40; k++) this.m.dots.push({ p: mad(at, d, Math.random()), v: add(mul(d, 3 + Math.random() * 12), [(Math.random() - .5) * 5, (Math.random() - .5) * 5, (Math.random() - .5) * 5]), life: .5 + Math.random() * .7, age: 0, size: .4 + Math.random() * .8, c: k % 3 ? [.8, .8, .82] : [1, .75, .3], glow: k % 3 ? 0 : 1, g: -.5 }); }

  update(dt) {
    if (!this.m.demo) turnWheels(this.m.now, dt); for (const s of this.soon) if ((s.t -= dt) <= 0) this.smash(s.l, add(s.l.p, [Math.random() - .5, 1, Math.random() - .5]), [0, -4, 0]); this.soon = this.soon.filter(s => s.t > 0);
    this.bits = this.bits.filter(b => {
      b.age += dt; if (!b.still) {
        b.v[1] -= G_PULL * dt; b.p = mad(b.p, b.v, dt); const l = len(b.w); if (l > .01) b.q = qnorm(qmul(qaxis(mul(b.w, 1 / l), l * dt), b.q)); const g = floorAt(b.p[0], b.p[2], b.p[1] + .4) + b.thick;
        if (b.p[1] < g) { b.p[1] = g; b.v = [b.v[0] * .55, b.v[1] < -1.5 ? b.v[1] * -.3 : 0, b.v[2] * .55]; b.w = mul(b.w, .5); if (len(b.v) < .25) b.still = true; }
      } return b.age < b.life;
    });
    for (const b of this.barrels) { b.puff = Math.max(0, b.puff - dt * 2.5); if (!b.rider || !b.rider.alive || b.rider.how !== 5) { b.rider = null; b.pitch = mix(b.pitch, -.7, 1 - Math.exp(-1.5 * dt)); } }
    // Altars: step up and take the blessing. A new one appears after a while.
    const now = this.m.now; for (const a of this.altars) if (now >= a.ready && !this.m.demo) for (const f of this.m.fighters) {
      if (!f.alive || (!f.landed && !f.isPlayer)) continue; const p = f.root || f.pos; if (hyp(p[0] - a.p[0], p[2] - a.p[2]) > 1.75 || Math.abs((f.root ? p[1] - .99 : p[1]) - a.p[1]) > 2) continue;
      a.ready = now + 100; sound('bless', a.p, .8, 1.2); for (let k = 0; k < 26; k++) this.m.puff(add(a.p, [0, .4, 0]), k % 2 ? [1, .5, .9] : [1, .9, .5], .14, 5); if (f.human && !f.isPlayer) break;
      this.m.mend(f, 100); for (const id of a.top ? ['mighty', 'phoenix'] : [pick(HIGH.filter(g => !has(f, g))) || 'speed']) { const old = bless(f, id, this.m); if (old && f.isPlayer) { const l = new Loot('blessing', old, [p[0] + Math.random() - .5, floorAt(p[0], p[2], p[1] + .4), p[2] + 1]); l.free = 1; this.m.loot.push(l); } } break;
    }
  }

  /* ---------------- what it looks like ---------------- */
  scene(out, eye, ahead) {
    const t = app.time, M = meshes.items, put_ = (mesh, p, q, extra) => out.solids.push({ mesh, m: m4(p, q), ...extra }), seen = (p, far) => { const d = sub(p, eye); return dot(d, d) < far * far && dot(d, ahead) > -9; };
    if (this.bits.length) out.solids.push({ mesh: render.boxes(this.bits.map(b => { const k = sat((b.life - b.age) * 2.5); return { p: b.p, q: b.q, s: mul(b.s, k), c: b.c }; })) });
    cannons.forEach((c, k) => { if (!seen(c.p, 190)) return; const b = this.barrels[k], q = qaxis([0, 1, 0], b.yaw); put_(M.yoke, c.p, q); put_(M.barrel, add(c.p, qrot(q, [0, 2.2, 0])), qmul(q, qaxis([1, 0, 0], b.pitch)), { flash: b.puff * .3 }); });
    const you = this.m.player; if (you && you.how === 5 && you.ride) { const b = this.barrels[you.ride.k], c = Math.cos(b.pitch), v = [Math.sin(b.yaw) * c * FLY.cannon, -Math.sin(b.pitch) * FLY.cannon, Math.cos(b.yaw) * c * FLY.cannon], from = add(you.ride.cannon.p, [0, 2.2, 0]); for (let k = 1; k < 22; k++) { const s = k * .2 - (calm ? 0 : t % .2 * -1), far = (1 - Math.exp(-.3 * s)) / .3; if (v[1] - 9.81 * s < -7) break; out.dots.push({ p: [from[0] + v[0] * far, from[1] + v[1] * s - 4.905 * s * s, from[2] + v[2] * far], size: .3 + s * .1, c: [1, .92, .4], a: .95, glow: 0 }); } }
    if (!calm) zips.forEach((z, k) => { if (!z.chairs) return; const d = sub(z.b, z.a), l = len(d), n = Math.max(1, Math.round(l / 26)), q = qaxis([0, 1, 0], Math.atan2(d[0], d[2])); for (let i = 0; i < n; i++) { const u = ((i / n + t * 2.4 / l) % 1), p = mad(z.a, d, u); if (seen(p, 130)) put_(M.chair, p, q); } });
    for (const w of wheels) if (seen(w.p, 330)) { const q = qeuler(0, w.yaw, 0), T = this.m.demo ? t : this.m.now; put_(M.bigWheel, w.p, qmul(q, qaxis([0, 0, 1], wheelTurn(w, T)))); for (let k = 0; k < w.n; k++) put_(M['seat' + k % 4], seatPlace(w, k, T), qmul(q, qaxis([0, 0, 1], calm ? 0 : Math.sin(t * 1.1 + k * 2) * .035))); }
    { const n = render.day.night; if (n > .1) for (const b of beacons) for (const s of [0, Math.PI]) { const a = t * .55 + s, d = [Math.sin(a), -.035, Math.cos(a)]; out.lines.push({ a: mad(b.p, d, 1.2), b: mad(b.p, d, 95), c: [1, .88, .6], a0: .34 * n, a1: 0, w: 2.6, tube: true }); } } // the lighthouse sweeps the sky at night
    belts.forEach((b, k) => { if (!b.slide && seen(b.p, 80)) { const q = qaxis([0, 1, 0], b.yaw + (b.speed < 0 ? Math.PI : 0)), u = calm ? 0 : t * Math.abs(b.speed) % 1.5; put_(M['belt' + k], add(b.p, qrot(q, [0, .012, u - .75])), q, { noShadow: true }); } });
    for (const a of this.altars) if (this.m.now >= a.ready && seen(a.p, 170)) { const p = add(a.p, [0, .95 + (calm ? 0 : Math.sin(t * 1.7 + a.at) * .12), 0]); put_(M.altarOrb, p, qeuler(0, t * 50, 0), { tint: a.top ? [2.6, 2, .7] : [2.6, 1, 2] }); this.beam(out, a.p, 'altar', a.top ? 26 : 13, .5, eye); }
  }
  /* A tall soft light over something worth having */
  beam(out, p, kind, h, w, eye, on) { if (this.m.lesson && !this.m.lesson.lit) return; const d = hyp(p[0] - eye[0], p[2] - eye[2]), a = sat((d - 1.4) / 2.5) * sat((150 - d) / 40) * .62; if (a <= .02) return; let l = on && on.beam_; if (!l) { l = { a: [0, 0, 0], b: [0, 0, 0], c: BEAM[kind], a0: 0, a1: 0, w, tube: true }; if (on) on.beam_ = l; } l.a[0] = l.b[0] = p[0]; l.a[1] = p[1] + .05; l.b[1] = p[1] + h; l.a[2] = l.b[2] = p[2]; l.a0 = a; l.w = w; out.lines.push(l); }
}
/* What each colour of light means */
const BEAM = { chest: [1, .78, .3], gun: [1, .8, .22], part: [.72, .42, 1], ammo: [.35, 1, .45], blessing: [1, .4, .8], nade: [1, .52, .2], altar: [1, .55, .95], heal: [1, .55, .6], soul: [.4, .85, 1], car: [1, .95, .5] };
