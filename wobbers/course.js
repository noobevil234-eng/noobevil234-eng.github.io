'use strict';
/* The underworld. When you're bonked you drop into it and glide down a long stone throat, steering with your arms. There are three stages.
   Fall in the first and you're out for good. Fall in the second and you come back with a curse. Fall in the third and you come back just as you were. Make it all the way and you come back with a free rune. */
const COURSE = { stage: 165, length: 495, radius: 7.2, start: 18, end: 28, size: .42 };
const STAGES = [
  { name: 'Closing walls', rule: 'Fall here and you\'re out for good', end: 'out', tint: [1.35, .7, 1.4], fog: [.13, .06, .25], glow: [.8, .3, 1.4] },
  { name: 'Falling pillars', rule: 'Fall here and you come back cursed', end: 'cursed', tint: [.6, 1.2, 1.35], fog: [.03, .13, .19], glow: [.2, 1, 1.3] },
  { name: 'The grinders', rule: 'Nearly there! The light means a free rune', end: 'back', tint: [1.7, .72, .42], fog: [.22, .07, .04], glow: [1.6, .5, .15] }
];
const COURSE_ART = { ring: [...Array(20).keys()].map(k => ['box', [Math.cos(k / 20 * TAU) * 7.9, Math.sin(k / 20 * TAU) * 7.9, 0], [.5 + (k * 7 % 5) * .18, 2.52, .7 + (k * 3 % 4) * .4], k % 5 ? 'pillarDark' : 'glowGold', [0, 0, k / 20 * 360]]), bar: [['box', [0, 0, 0], [1, 1, 1], 'pillar']], runes: [['box', [0, 0, 0], [1, 1, 1], 'glowPurple']], gate: [...Array(24).keys()].map(k => ['box', [Math.cos(k / 24 * TAU) * 6.6, Math.sin(k / 24 * TAU) * 6.6, 0], [.6, 1.76, .6], 'glowTeal', [0, 0, k / 24 * 360]]),
  spike: [...Array(9).keys()].map(k => { const a = k / 9 * TAU + .2; return ['cone', [Math.cos(a) * 8.1, Math.sin(a) * 8.1, 0], [1.1, 2.4 + k % 3, 1.1], 'pillarDark', [0, 0, a / DEG + 90]]; }) };

class Course {
  constructor(level, seed, you) {
    this.was = [...you.pos]; this.level = level; this.z = 0; this.t = 0; this.p = [0, 0]; this.v = [0, 0]; this.over = null; this.shaken = 0; this.told = -1; const rnd = seeded(seed), blocks = this.blocks = [], S = COURSE.stage, tough = level - 1;
    // 1: walls that shut to a gap as you get there. Every other pair comes from above and below.
    { let z = 44, last = 0, n = 0; while (z < S - 8) { const up = n++ % 2, gap = 4.5 - z / S * .8 - tough * .4, mid = clamp((rnd() * 2 - 1) * 4.2, last - 3.6, last + 3.6); last = mid; for (const s of [-1, 1]) blocks.push({ z, d: 1.8, w: 16, h: 16, x: 0, y: 0, shut: { up, s, gap, mid, from: 9 + rnd() * 4 } }); z += 23 - tough * 2 + rnd() * 5; } }
    // 2: pillars that drop when you come near. There are always two lanes side by side left open.
    { let z = S + 24, open = 1; while (z < S * 2 - 8) { open = clamp(open + Math.floor(rnd() * 3) - 1, 0, 3); for (let k = 0; k < 5; k++) if (k !== open && k !== open + 1 && rnd() < .8) blocks.push({ z: z + (rnd() - .5) * 3, d: 2, w: 2.3, h: 17, x: (k - 2) * 2.75, y: 0, drop: 34 + rnd() * 9 + tough * -3 }); if (rnd() < .45) blocks.push({ z: z + 9, d: 1.6, w: 17, h: 2, x: 0, y: (rnd() < .5 ? 1 : -1) * (2.2 + rnd() * 2), drop: 0, slide: [0, 1.6], sp: 1.4, ph: rnd() * TAU }); z += 18.5 - tough * 1.5 + rnd() * 4; } }
    // 3: everything turns
    { let z = S * 2 + 24, last = -1; while (z < S * 3 - 22) { let kind = Math.floor(rnd() * 4); if (kind === last) kind = (kind + 1) % 4; last = kind; const s = rnd() < .5 ? 1 : -1, hard = (z - S * 2) / S, sp = (1.25 + hard * .7 + tough * .25) * s, ph = rnd() * TAU, put = o => blocks.push({ z, d: 1.7, x: 0, y: 0, ...o });
      if (kind === 0) { put({ w: 2.2, h: 16, turn: sp * .8, ph }); if (hard > .3) put({ w: 16, h: 2.2, turn: sp * .8, ph }); } else if (kind === 1) { put({ w: 2.7, h: 16, slide: [4.3, 0], sp, ph }); put({ w: 16, h: 2.4, slide: [0, 4.3], sp: sp * .8, ph: ph + 1, z: z + 7 }); z += 5; } else if (kind === 2) { const gap = 4.4 - hard * .5; for (const e of [-1, 1]) put({ w: 16, h: 16, x: e * (8 + gap / 2), slide: [2.8, 0], sp, ph }); } else for (const e of [-1, 1]) put({ w: 2.6, h: 16, x: e * 3.7, stomp: e * s, sp: 1.5 + hard, ph }); z += 22 - tough * 1.8 + rnd() * 5; } }
  }
  get stage() { return clamp(Math.floor(this.z / COURSE.stage), 0, 2); }
  get speed() { return mix(COURSE.start, COURSE.end, this.z / COURSE.length) + (this.level - 1) * 2; }
  get done() { return sat(this.z / COURSE.length); }
  /* Where a block is right now. z: how far along you are, which is what shuts walls and drops pillars. */
  at(b, z = this.z) {
    const s = Math.sin(this.t * (b.sp || 0) + (b.ph || 0)); let x = b.x + (b.slide ? b.slide[0] * s : 0), y = b.y + (b.slide ? b.slide[1] * s : 0) + (b.stomp ? b.stomp * (7 + 5.5 * s) : 0);
    if (b.shut) { const q = b.shut, u = smoothStep(0, 1, (58 - (b.z - z)) / 46), g = mix(q.from, q.gap, u) / 2 + 8, m = q.mid * u; if (q.up) y = m + q.s * g; else x = m + q.s * g; } if (b.drop) { const u = sat((b.drop - (b.z - z)) / 13); y += 21 * (1 - u * u); }
    return { x, y, a: b.turn ? this.t * b.turn + b.ph : 0 };
  }
  /* steer: across and up, each -1 to 1. Returns 'win', 'back', 'cursed', 'out' or null. */
  update(steer, dt) {
    this.t += dt; if (this.over) { this.over.t += dt; this.v[1] -= 14 * dt; this.p[0] += this.v[0] * dt; this.p[1] += this.v[1] * dt; this.z += this.over.speed * dt; this.over.speed *= Math.exp(-2.5 * dt); return this.over.t > 1.3 ? this.over.end : null; }
    this.z += this.speed * dt; for (const k of [0, 1]) { this.v[k] += (steer[k] * 12.5 - this.v[k]) * (1 - Math.exp(-7 * dt)); this.p[k] += this.v[k] * dt; }
    const d = hyp(this.p[0], this.p[1]), edge = COURSE.radius - .9; if (d > edge) { this.p[0] *= edge / d; this.p[1] *= edge / d; }
    if (this.z >= COURSE.length) { this.over = { end: 'win', t: 0, speed: 26 }; sound('bless', null, 1.2, .9); return null; }
    for (const b of this.blocks) {
      if (b.drop && !b.thud && b.z - this.z < b.drop - 13) { b.thud = true; if (b.z - this.z < 30) { sound('slam', null, 1.3 + Math.random() * .3, .55); this.rumble = Math.min(1, (this.rumble || 0) + .35); } }
      if (Math.abs(b.z - this.z) > b.d / 2 + COURSE.size) { if (!b.past && this.z > b.z + b.d) { b.past = true; sound('whoosh', null, .7 + Math.random() * .4, .45); } continue; }
      const q = this.at(b), dx = this.p[0] - q.x, dy = this.p[1] - q.y, c = Math.cos(-q.a), s = Math.sin(-q.a), x = dx * c - dy * s, y = dx * s + dy * c;
      if (Math.abs(x) < b.w / 2 + COURSE.size && Math.abs(y) < b.h / 2 + COURSE.size) { this.over = { end: STAGES[this.stage].end, t: 0, speed: -14 }; this.v = [(Math.random() - .5) * 8, 4]; this.shaken = 1; sound('slam', null, 1.2, 1.1); sound('thud', null, .8, 1); break; }
    }
    this.rumble = Math.max(0, (this.rumble || 0) - dt * 2); return null;
  }
  /* Where the tunnel sits in the world: far above the island, running along Z. */
  static get base() { return [0, 620, 0]; }
  /* Your wobbler, flat out in the air. You stay put and the tunnel rushes past, which is kinder to the springs (and to your stomach in a headset). */
  act(you, dt) {
    const B = Course.base, at = [B[0] + this.p[0], B[1] + this.p[1], B[2]];
    if (vr.on) { const o = vr.mid ? vr.sway(you, dt, vr.mid) : [0, 0, 0]; you.pos = [at[0] + o[0], at[1] + o[1] - vr.head.p[1], at[2] + o[2]]; you.vel = [0, 0, 0]; you.landed = false; you.holdThings(null, 0, dt); return; }
    if (!you.double) you.lead(); const D = you.double; if (!this.started) { this.started = true; Object.assign(D, { alive: true, deadFor: 0, air: false, gun: null, off: null, aim: null, target: null, dance: 0, curses: [], gifts: ['', '', ''], hangs: false, ride: null }); D.place([at[0], at[1] - .99, at[2]], 0); }
    if (this.over && this.over.end !== 'win') { if (!this.fell) { this.fell = true; D.dive = false; D.stagger = 4; for (const v of D.v) for (const k of [0, 1, 2]) v[k] += [0, 3, -9][k] + (Math.random() - .5) * 9; } return; }
    D.dive = true; D.yaw = 0; D.lean = [this.v[0] * .03, 0]; D.live = { p: at, yaw: 0, pitch: 0, target: -1, v: [0, 0, 0], age: 0 };
  }
  /* The colours of wherever you've got to, fading from one stage into the next */
  hue(key, z = this.z) { const u = z / COURSE.stage, k = clamp(Math.floor(u), 0, 2), n = Math.min(2, k + 1); return mix3(STAGES[k][key], STAGES[n][key], smoothStep(0, 1, (u - k - .86) / .14)); }
  scene(out) {
    const o = Course.base, B = [o[0], o[1], o[2] - this.z], M = meshes.items, z0 = this.z - 4, z1 = this.z + 165, L = COURSE.length, scaled_ = (p, q, s) => { const m = m4(p, q); for (let k = 0; k < 3; k++) { m[k] *= s[0]; m[4 + k] *= s[1]; m[8 + k] *= s[2]; } return m; };
    for (let z = Math.ceil(z0 / 11) * 11; z < z1; z += 11) { out.solids.push({ mesh: z > L ? M.gate : M.hoop, m: m4([B[0], B[1], B[2] + z], qaxis([0, 0, 1], z * .08)), noShadow: true, tint: this.hue('tint', Math.min(z, L)) }); if (z < L) out.solids.push({ mesh: M.spike, m: m4([B[0], B[1], B[2] + z + 5.5], qaxis([0, 0, 1], z * 1.3)), noShadow: true, tint: this.hue('tint', z) }); }
    for (let k = 1; k <= 3; k++) { const z = COURSE.stage * k; if (z > z0 && z < z1) for (const e of [0, .5, 1]) out.solids.push({ mesh: M.gate, m: m4([B[0], B[1], B[2] + z + e], qaxis([0, 0, 1], this.t + e)), noShadow: true, tint: k === 3 ? [2, 1.8, .9] : STAGES[k].tint }); }
    for (const b of this.blocks) {
      if (b.z < z0 || b.z > z1) continue; const q = this.at(b), p = [B[0] + q.x, B[1] + q.y, B[2] + b.z], r = qaxis([0, 0, 1], q.a), t = this.hue('tint', b.z), glow = STAGES[clamp(Math.floor(b.z / COURSE.stage), 0, 2)].glow; out.solids.push({ mesh: M.bar, m: scaled_(p, r, [b.w, b.h, b.d]), noShadow: true, tint: mix3([1, 1, 1], t, .55) });
      const edge = b.shut ? (b.shut.up ? { p: add(p, [0, -b.shut.s * (b.h / 2 - .25), 0]), s: [b.w * .98, .3, b.d * 1.05] } : { p: add(p, [-b.shut.s * (b.w / 2 - .25), 0, 0]), s: [.3, b.h * .98, b.d * 1.05] }) : { p, s: b.w > b.h ? [b.w * .98, b.h * .16, b.d * 1.04] : [b.w * .16, b.h * .98, b.d * 1.04] }; out.solids.push({ mesh: M.runes, m: scaled_(edge.p, r, edge.s), noShadow: true, tint: glow });
      if (b.drop && b.z - this.z > b.drop - 11) out.solids.push({ mesh: M.runes, m: scaled_([B[0] + b.x, B[1] - COURSE.radius + .5, B[2] + b.z], [0, 0, 0, 1], [b.w, .12, b.d * 1.6]), noShadow: true, tint: mul(glow, .7 + .5 * Math.sin(this.t * 18)) }); // where it's going to land
    }
    for (let k = 0; k < 7; k++) { const z = ((k * 71 + 20) % 170) + Math.floor((this.z - k * 71 % 170 + 140) / 170) * 170, a = k * 2.4 + this.t * .3, r = 5.9 + Math.sin(this.t + k) * .4; if (z > z0 && z < z1 && z < L) soulScene(out, [B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, B[2] + z], Math.PI, 1.6, this.t + k, .8); } // others who are down here
    const c = this.hue('glow'); out.lights = out.lights || []; out.lights.push({ p: [B[0], B[1] - 4, o[2] + 14], r: 24, c: mul(c, .9) }, { p: [B[0] + 3, B[1] + 4, o[2] + 44], r: 30, c });
  }
}
