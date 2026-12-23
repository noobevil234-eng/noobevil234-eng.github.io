'use strict';
/* Souls. Bonk somebody and theirs floats out of them. Touch it, and it swoops into your backpack. Take it to one of the stone altars and drop it in the bowl: that lifts one curse.
   Nothing to lift? Then it heals you. */
const SOUL = { most: 5, life: 80, pull: 3.4, heals: 50, reach: 2.7 };
Object.assign(PAINT, { soul: [1, 1, 1], soulEye: [.03, .05, .12] }); const SOUL_TINT = [.42, 1.05, 1.5];
const SOUL_ART = [['ball', [0, .05, 0], [.32, .36, .3], 'soul'], ['cyl', [0, -.07, 0], [.3, .2, .28], 'soul'], ...[0, 60, 120, 180, 240, 300].map(a => ['cone', [Math.sin(a * DEG) * .1, -.21, Math.cos(a * DEG) * .095], [.11, .15, .11], 'soul', [180, 0, 0]])];
const SOUL_FACE = [['ball', [-.06, .08, .138], [.06, .09, .04], 'soulEye'], ['ball', [.06, .08, .138], [.06, .09, .04], 'soulEye'], ['ball', [0, -.015, .148], [.055, .07, .03], 'soulEye']];
/* One little ghost. yaw: which way it's looking. */
function soulScene(out, p, yaw, s, time, k = 1) {
  const q = qeuler(Math.sin(time * 2.3 + p[0]) * 9, yaw / DEG, Math.sin(time * 3.1 + p[2]) * 10), M = meshes.items, stretch = 1 + Math.sin(time * 4 + p[0] * 3) * .07, m = m4(p, q, s); for (let a = 4; a < 7; a++) m[a] *= stretch;
  out.solids.push({ mesh: M.soulBody, m, tint: mul(SOUL_TINT, k), flash: .25, noShadow: true }, { mesh: M.soulFace, m, noShadow: true }); out.dots.push({ p, size: 1.7 * s, c: [.4, .8, 1], a: .42 * k, glow: 1 });
}

class Souls {
  constructor(match) { this.m = match; this.flying = []; this.told = false; this.stones = soulStones.map(s => ({ ...s, flare: 0 })); }
  /* Somebody's been bonked: out it comes. */
  out(f) { const at = f.root || f.pos, l = new Loot('soul', 'soul', [at[0], at[1] + (f.root ? 0 : .9), at[2]]); l.v = [(Math.random() - .5) * 2, 4.2, (Math.random() - .5) * 2]; l.free = .8; this.m.loot.push(l); sound('soul', at, .8 + Math.random() * .3, .7); }
  got(you) { const m = this.m; if (!this.told || you.curses.length) { this.told = true; m.tip('soul', you.curses.length ? 'Soul in your backpack! Take it to a stone altar to lift a curse' : 'Soul in your backpack! A stone altar turns it into health', 3.2); } buzz(30, .5); }
  /* Into the backpack with it: one quick swoop round somebody's side to their back, and it's gone */
  stash(f, p) { if (this.m.demo) return; const from = add(p, [0, .55, 0]), to = sub(this.back(f), from), y = f.yaw || 0, right = to[0] * Math.cos(y) - to[2] * Math.sin(y) > 0 ? -1 : 1, l = Math.hypot(to[0], to[2]) || 1; this.flying.push({ p: [...from], from, pack: f, t: 0, side: [Math.cos(y) * right, 0, -Math.sin(y) * right], wide: Math.min(.62, .3 + l * .4) }); }
  back(f) { if (!f.isPlayer) return f.p ? f.p[CHEST] : add(f.root, [0, .4, 0]); const z = sizeOf(f), b = vr.on && f.body.chest, y = b ? f.body.yaw : f.yaw; return add(b || add(f.pos, [0, 1.25 * z, 0]), [-Math.sin(y) * .24 * z, .02, -Math.cos(y) * .24 * z]); }
  /* The stone altar you're standing at, if there is one */
  at(p, reach = SOUL.reach) { return this.stones.find(s => Math.hypot(p[0] - s.p[0], p[2] - s.p[2]) < reach && Math.abs(p[1] - s.floor[1]) < 1.7) || null; }
  nearest(p, inside) { let best = null, near = 1e9; for (const s of this.stones) { if (inside && Math.hypot(s.p[0] - inside.c[0], s.p[2] - inside.c[2]) > inside.r) continue; const d = Math.hypot(p[0] - s.p[0], p[2] - s.p[2]); if (d < near) { near = d; best = s; } } return best; }
  /* Is it worth it? A curse to lift, or some health to get back. */
  useful(f) { return f.souls > 0 && (f.curses.length > 0 || f.health < maxHealth(f) - 5); }
  /* Drop one in the bowl. It comes out of the backpack, or out of your hand (from) when you do it yourself. */
  offer(f, stone, from) { if (f.souls < 1 || !stone) return false; f.souls--; const a = from || this.back(f); this.flying.push({ p: [...a], from: [...a], stone, t: 0, who: f, quick: !!from }); sound('soul', f.isPlayer ? null : stone.p, 1.4, .8); return true; }
  land(s) {
    const { who: f, stone } = s, m = this.m; stone.flare = 1; sound('gong', f.isPlayer ? null : stone.p, 1.5, .6); m.show.lamps.flash(add(stone.p, [0, .8, 0]), [1.4, 4, 5.4], 15, .8);
    for (let k = 0; k < 46; k++) { const a = Math.random() * TAU, v = 1 + Math.random() * 3; m.dots.push({ p: [...stone.p], v: [Math.cos(a) * v, 2 + Math.random() * 7, Math.sin(a) * v], life: .7 + Math.random() * .8, age: 0, size: .18 + Math.random() * .3, c: k % 3 ? [.4, .85, 1] : [1, 1, 1], glow: 1, g: 3 }); }
    if (!f.alive) return; const id = uncurse(f, m); if (id) { m.show.word('free', add(stone.p, [0, 1, 0]), f.isPlayer ? 1.8 : 1); return; } const did = m.mend(f, SOUL.heals); if (f.isPlayer) { sound('bless', null, 1.1, .7); }
  }
  update(dt) {
    const m = this.m; for (const s of this.stones) s.flare = Math.max(0, s.flare - dt * .7);
    this.flying = this.flying.filter(s => {
      if (s.pack) { s.t += dt / .55; const u = Math.min(1, s.t), to = this.back(s.pack), w = Math.sin(u * Math.PI); s.p = add(mad(mix3(s.from, to, u * u * (3 - 2 * u)), s.side, w * s.wide), [0, w * .12, 0]); if (s.t < 1) return true; for (let k = 0; k < 7; k++) m.dots.push({ p: [...to], v: [(Math.random() - .5) * 2, Math.random() * 1.6, (Math.random() - .5) * 2], life: .4, age: 0, size: .09, c: [.5, .9, 1], glow: 1, g: 2 }); return false; }
      s.t += dt / (s.quick ? .28 : .6); const u = Math.min(1, s.t); s.p = add(mix3(s.from, add(s.stone.p, [0, .15, 0]), u * u * (3 - 2 * u)), [0, Math.sin(u * Math.PI) * (s.quick ? .12 : 1.1), 0]); if (s.t < 1) return true; this.land(s); return false; });
    if (m.demo) return; for (const f of m.fighters) if (!f.isPlayer && !f.puppet && f.alive && f.landed && f.souls && m.now > (f.prayed || 0) && this.useful(f)) { const s = this.at([f.root[0], f.root[1] - .99, f.root[2]]); if (s) { f.prayed = m.now + 1.2; this.offer(f, s); } } // bots know how it works too
  }
  scene(out, eye, ahead) {
    const m = this.m, t = app.time, you = m.player, need = you && you.alive && (you.curses.length || you.souls);
    for (const s of this.stones) {
      const d = sub(s.p, eye), far = Math.hypot(d[0], d[2]); if (far > 160 || dot(d, ahead) < -8) continue; const k = .55 + s.flare + (need ? .35 : 0);
      if (far < 90) for (let j = 0; j < 5; j++) { const u = (t * .9 + j * .2) % 1, w = 1 - u; out.dots.push({ p: add(s.p, [Math.sin(t * 5 + j * 2) * .06 * u, .05 + u * (.7 + s.flare * 1.6), Math.cos(t * 4 + j) * .06 * u]), size: (.42 + s.flare * .7) * w + .06, c: [.35, .8, 1], a: .75 * w * Math.min(1, k), glow: 1 }); } // a cold little fire
      if (far < 34) out.lights.push({ p: add(s.p, [0, .7, 0]), r: 7 + s.flare * 8, c: mul([.35, 1.1, 1.5], k * (.9 + .1 * Math.sin(t * 9))) }); if (need) m.toys.beam(out, s.p, 'soul', 20, .45, eye);
    }
    for (const s of this.flying) soulScene(out, s.p, t * 4, s.pack ? .85 * (1 - .75 * Math.min(1, s.t) ** 2) : .75, t, 1.2); // (the ones people carry are in their backpacks, out of sight)
  }
}
/* One lying about, waiting for you */
function match_souls(out, l, time, eye) { const y = .55 + Math.sin(time * 2 + l.spin) * .12, p = add(l.pos, [0, l.v ? 0 : y, 0]), d = sub(eye, p), k = l.age > SOUL.life - 6 && Math.sin(time * 14) > 0 ? .35 : 1; soulScene(out, p, Math.atan2(d[0], d[2]), 1, time, k); const m = app.match; if (m && !l.v) m.toys.beam(out, l.pos, 'soul', 7, .3, eye); }
