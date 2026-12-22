'use strict';
/* Climbing. On a screen: run at a wall and hold jump, and your wobbler scrabbles up it for as long as its arms last. Ledges within reach get grabbed by themselves.
   In a headset you do it with your own hands: squeeze the grip on anything solid and pull. A pan, a sword or a gun hooked over an edge holds you up as well. */
const CLIMB = { speed: 2.9, breath: 3.4, reach: 1.95, near: .62, rest: 1.6 }; // breath: seconds of climbing before your arms give out

/* Is there something to climb right in front? dir: level, pointing at it. */
function wallAhead(p, dir, y = 1.1, far = CLIMB.near) { const h = castWorld([p[0], p[1] + y, p[2]], dir, far + .27); return h && Math.abs(h.n[1]) < .5 && -dot(h.n, dir) > .35 ? h : null; }
/* The top edge of what's in front, if there's room to stand on it: [x, y, z] or null. from and to: how high above your feet it may be. */
function ledgeAt(p, dir, from, to) {
  for (const d of [.55, .85]) {
    const x = p[0] + dir[0] * d, z = p[2] + dir[2] * d, top = floorAt(x, z, p[1] + to); if (top < p[1] + from) continue; const q = [x, top, z]; pushOut(q, .24, top + .35, top + 1.6); if (Math.hypot(q[0] - x, q[2] - z) > .3) continue; const y = floorAt(q[0], q[2], top + .3); if (Math.abs(y - top) > .35) continue;
    const up = castWorld([p[0], p[1] + 1.2, p[2]], [0, 1, 0], Math.max(.1, top - p[1] + .3)); if (up && up.b) continue; return [q[0], y, q[2]]; // (no ceiling in the way)
  } return null;
}
/* Pulling yourself over the edge: straight up first, then forward. u: 0 to 1. */
function heaveAt(h, u) { const e = u * u * (3 - 2 * u), up = Math.min(1, e * 1.45), on = sat((e - .42) / .58); return [mix(h.from[0], h.to[0], on), mix(h.from[1], h.to[1], up), mix(h.from[2], h.to[2], on)]; }

/* You, on a normal screen. True while the wall has you, so nothing else moves you this frame. */
function climbStep(you, wish, m, dt, match) {
  const air = you.landed && (you.fallSpeed !== 0 || you.pos[1] - floorAt(you.pos[0], you.pos[2], you.pos[1] + .42) > .3); if (!air && !you.climb && !you.heave) you.breath = Math.min(CLIMB.breath, (you.breath === undefined ? CLIMB.breath : you.breath) + dt * CLIMB.breath / CLIMB.rest);
  if (you.heave) { const h = you.heave; h.t += dt / h.T; you.pos = heaveAt(h, Math.min(1, h.t)); you.vel = [0, 0, 0]; you.fallSpeed = 0; if (h.t >= 1) { you.heave = you.climb = null; you.vel = mul(h.dir, 2.2); sound('step', you.pos, .8, .5); } return true; }
  if (you.down > 0 || you.ride || !you.landed || you.slide || vr.on || you.dashing > (match ? match.now : 0)) { you.climb = null; return false; }
  const c = you.climb, dir = c ? mul(c.n, -1) : m > .4 ? norm(wish) : null; if (!dir) return false; const into = m > .3 ? dot(norm(wish), dir) : 0;
  if (c && (into < .2 && m > .3 || (!input.jump && m < .3) || you.breath <= 0)) { you.climb = null; if (m > .3 && into < .2 && input.jump) { you.fallSpeed = 4.6; you.vel = mul(norm(wish), 5); you.bounced = .5; sound('boing', null, 1.2, .4); } return false; } // push off the wall
  if (!c && (!air || into < .5)) return false; if (!c && you.fallSpeed > 3.2) return false; // let the jump do its bit first
  const top = ledgeAt(you.pos, dir, .4, CLIMB.reach); if (top) { you.heave = { from: [...you.pos], to: top, dir, t: 0, T: .22 + (top[1] - you.pos[1]) * .16 }; you.climb = { n: mul(dir, -1) }; you.fallSpeed = 0; sound('grab', null, .9 + Math.random() * .2, .7); buzz(30, .5); return true; }
  if (!c && (!input.jump || you.breath < .4)) return false; let w = wallAhead(you.pos, dir) || wallAhead(you.pos, dir, .45); if (!w) { you.climb = null; return false; }
  const n = norm(flat(w.n)); if (!c) { sound('grab', null, 1.1, .6); buzz(20, .4); if (you.double) you.double.stumble(.4); } you.climb = { n, k: (c ? c.k : 0) + dt }; const go = input.jump ? CLIMB.speed * (cursed(you, 'heavy') ? .6 : 1) : 0, roof = castWorld([you.pos[0], you.pos[1] + 1.5, you.pos[2]], [0, 1, 0], .4); you.breath -= dt * (go ? 1 : .35);
  you.fallSpeed = 0; you.vel = [0, 0, 0]; if (!(roof && roof.b)) you.pos[1] += go * dt; const gap = w.t - .36; you.pos[0] += dir[0] * clamp(gap, -.05, .05); you.pos[2] += dir[2] * clamp(gap, -.05, .05); if (go && Math.floor(you.climb.k * 3.2) !== Math.floor((you.climb.k - dt) * 3.2)) { sound('step', you.pos, 1.3 + Math.random() * .3, .3); if (Math.random() < .5 && match) match.puff(add(you.pos, mul(dir, .3)), [.8, .76, .7], .08, 1.2); }
  you.yaw = you.third ? you.yaw : you.yaw; return true;
}

/* Bots pull themselves over things that are in the way. */
function botVault(f, dir) { if (f.heave || f.air || f.ride || f.puppet || f.stagger > .6) return false; const feet = [f.root[0], f.root[1] - .99, f.root[2]], top = ledgeAt(feet, dir, .45, 3.3); if (!top) return false; f.heave = { from: feet, to: top, dir, t: 0, T: .45 + (top[1] - feet[1]) * .24 }; f.stuck = 0; sound('grab', f.root, .8 + Math.random() * .4, .5); return true; }
function botHeave(f, dt) { const h = f.heave; h.t += dt / h.T; const p = heaveAt(h, Math.min(1, h.t)); f.root = [p[0], p[1] + .99, p[2]]; f.vel = [0, 0, 0]; if (h.t >= 1) { f.heave = null; f.vel = mul(h.dir, 2.5); f.stagger = Math.max(f.stagger, .3); } }

/* ---------------- with your own hands ---------------- */
/* What a hand is touching: { p: where, n } or null. r: how close is close enough. */
function touching(p, r) {
  for (const b of around(p[0], p[2])) {
    const dy = p[1] - b.p[1]; if (Math.abs(dy) > b.h[1] + r) continue; const dx = p[0] - b.p[0], dz = p[2] - b.p[2]; if (dx * dx + dz * dz > (b.r + r) ** 2) continue;
    if (b.kind === 'cyl') { if (Math.hypot(dx, dz) < b.h[0] + r) return { b }; continue; } const [lx, lz] = toLocal(b, dx, dz); if (b.kind === 'ball') { if (Math.hypot(lx / (b.h[0] + r), dy / (b.h[1] + r), lz / (b.h[2] + r)) < 1) return { b }; continue; }
    if (Math.abs(lx) > b.h[0] + r || Math.abs(lz) > b.h[2] + r) continue; if (b.kind === 'prism' && dy > b.h[1] - 2 * b.h[1] * Math.abs(lx) / b.h[0] + r) continue; if (b.kind === 'wedge' && dy > b.h[1] - b.h[1] * (1 - lz / b.h[2]) + r) continue; return { b };
  }
  const h = height(p[0], p[2]); return p[1] < h + r && Math.hypot(...uphill(p[0], p[2])) > .9 ? { b: null } : null; // steep rock will do as well
}
/* The far end of what you're holding, for hooking over an edge */
const hookEnd = g => add(g.pos, qrot(g.rot, g.melee ? [0, g.melee.head, 0] : [0, g.barrel, Math.max(.18, g.tip * .8)]));

const grips = {
  holds: [null, null], v: [0, 0, 0],
  reset() { this.holds = [null, null]; this.v = [0, 0, 0]; },
  get on() { return !!(this.holds[0] || this.holds[1]); },
  /* A squeeze: is there something to hold on to? */
  take(k, p, match) { const t = touching(p, .11); if (!t || (t.b && t.b.car)) return false; this.holds[k] = { p: [...p], b: t.b }; sound('grab', null, .9 + Math.random() * .3, .7); vr.pulse(k, 45, .7); return true; },
  drop(k) { this.holds[k] = null; },
  /* Moves you so that your hands stay where they're holding. at(k): where hand k is now. True while something has hold. */
  pull(you, match, dt, at) {
    const h = this.holds, moves = []; for (const k of [0, 1]) { const o = h[k]; if (!o) continue; if (o.b && !(o.b.keys && o.b.keys.length)) { this.drop(k); continue; } if (o.hook && (!you.gun || you.gun.holder !== you)) { this.drop(k); continue; } const now = o.hook ? hookEnd(o.g) : at(k), d = sub(o.p, now); if (o.hook && d[1] < -.16) { this.drop(k); continue; } moves.push(o.hook ? [clamp(d[0], -.05, .05), Math.max(0, d[1]), clamp(d[2], -.05, .05)] : d); }
    if (!moves.length) { if (this.was) { this.was = false; you.climb = null; const v = this.v; you.fallSpeed = clamp(v[1] * 1.15, -2, 6.5); you.vel = [clamp(v[0], -6, 6), 0, clamp(v[2], -6, 6)]; you.bounced = .5; this.v = [0, 0, 0]; } return false; }
    const d = mul(moves.reduce(add), 1 / moves.length), l = len(d), step = l > .5 ? mul(d, .5 / l) : d; for (let a = 0; a < 3; a++) you.pos[a] += step[a]; this.v = mix3(this.v, mul(step, 1 / Math.max(dt, .005)), .3); this.was = true; you.climb = { n: [0, 0, 0] }; you.fallSpeed = 0; you.vel = [0, 0, 0]; you.landed = true; you.slide = 0; you.bounced = 0; const y = you.pos[1]; pushOut(you.pos, .24, y + .5, y + 1.5); const floor = floorAt(you.pos[0], you.pos[2], y + .3); if (y < floor) you.pos[1] = floor;
    // Chest over the edge? Then up you go.
    const look = norm(flat(qrot(you.view(), [0, 0, 1]))), top = ledgeAt(you.pos, look, .35, 1.02); if (top && this.v[1] > .15) { you.heave = { from: [...you.pos], to: top, dir: look, t: 0, T: .34 }; this.holds = [null, null]; this.was = false; you.climb = null; sound('grab', null, .8, .6); } return true;
  },
  /* A weapon over an edge: does it hold? */
  hook(you, match, k, g) {
    if (this.holds[k] || !you.landed || you.ride) return; const e = hookEnd(g), top = floorAt(e[0], e[2], e[1] + .2), air = you.pos[1] - floorAt(you.pos[0], you.pos[2], you.pos[1] + .3) > .25; if (!air || top < you.pos[1] + 1 || Math.abs(e[1] - top) > .2 || floorAt(g.pos[0], g.pos[2], g.pos[1] + .15) > top - .2) return;
    this.holds[k] = { p: [e[0], top + .04, e[2]], b: null, hook: true, g }; sound('clang', null, 1.6, .35); vr.pulse(k, 70, .9);
  }
};
