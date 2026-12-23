'use strict';
/* Everybody arrives on a whale. It flies across the island and you jump off whenever you like. After that it circles overhead for the rest of the round.
   Also here: golden crates, which come down on parachutes about once a minute with something ridiculous inside. */
const WHALE = { speed: 17, deck: 5.75, from: 172, ends: 20.5, circle: 236, spots: [-2.5, 0, 2.5] };
PAINT.whale = [.25, .47, .82]; PAINT.whaleDark = [.17, .34, .66]; PAINT.belly = [.93, .94, .97]; PAINT.bellyLine = [.76, .81, .91]; PAINT.saddle = [.86, .2, .24]; PAINT.eyeWhite = [1, 1, 1]; PAINT.pupil = [.05, .05, .07]; PAINT.cheek = [.98, .56, .66];

/* A smooth tube through a list of rings: [z, y, how wide, how tall]. paint(angle, z) gives the colour of each patch; angle 0 is the top. */
function loft(g, rings, sides, paint) { if (g.fine && !g.rough) sides = Math.round(sides * 1.6); else if (g.rough > 1) sides = Math.round(sides * .6);
  const last = rings.length - 1, P = rings.map(([z, y, w, h]) => Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * TAU; return [Math.sin(a) * w, y + Math.cos(a) * h, z]; }));
  const N = P.map((ring, r) => ring.map((p, k) => { const n = cross(sub(ring[(k + 1) % sides], ring[(k + sides - 1) % sides]), sub(P[Math.min(r + 1, last)][k], P[Math.max(r - 1, 0)][k])), l = len(n); return l > 1e-6 ? mul(n, 1 / l) : [0, 0, r ? 1 : -1]; }));
  for (let r = 0; r < last; r++) for (let k = 0; k < sides; k++) { const c_ = paint((k + .5) / sides * 360, (rings[r][0] + rings[r + 1][0]) / 2), c = g.tone ? g.tone(c_) : c_, id = [[r, k], [r + 1, k], [r + 1, k + 1], [r, k + 1]].map(([i, j]) => g.vert(P[i][j], N[i][j], c)); g.quad(...id); }
}
const WHALE_RINGS = bend([[-18, 1.5, 0, 0], [-17.6, 1.5, .5, .35], [-15.5, 1.25, 1.15, .85], [-12.5, .8, 2.2, 1.75], [-9, .35, 3.45, 3], [-5, .05, 4.7, 4.35], [0, 0, 5.7, 5.35], [4.5, 0, 6.05, 5.6], [8.5, -.05, 5.85, 5.3], [11.6, -.2, 5.1, 4.6], [14, -.4, 3.8, 3.4], [15.6, -.55, 2.2, 2], [16.35, -.6, .9, .8], [16.6, -.6, 0, 0]], 3).map(([z, y, w, h]) => [z, y, Math.max(0, w), Math.max(0, h)]);
const EYE_ON = s => [s * 3.7, 2.5, 12.9], EYE_ROLL = 1.02; // the middle of each eye, and how far out the pupil sits
function whaleArt(rough = 0) {
  const body = new FineGeo(rough, 14), Q = qeuler(0, 0, 0), S = (kind, p, s, col, e = [0, 0, 0]) => body.shape(kind, p, qeuler(...e), s, PAINT[col]), at = z => { let k = 1; while (k < WHALE_RINGS.length - 1 && WHALE_RINGS[k][0] < z) k++; const a = WHALE_RINGS[k - 1], b = WHALE_RINGS[k], u = invLerp(a[0], b[0], z); return a.map((v, i) => mix(v, b[i], u)); };
  loft(body, WHALE_RINGS, 30, (a, z) => { const low = Math.min(Math.abs(a - 180), 180); return low < 60 && z > -11 ? (Math.floor(a / 12) % 2 ? PAINT.belly : PAINT.bellyLine) : low < 72 ? PAINT.whaleDark : PAINT.whale; });
  // saddle: striped cloth over the back, with a wooden deck, rails, lanterns and flags
  { const cloth = [-8.2, -5.5, -2.7, 0, 2.7, 5.4]; loft(body, cloth.flatMap((z, k) => { const [, y, w, h] = at(z); return [[z, y, w + .1, h + .1]]; }), 30, a => { const low = Math.min(Math.abs(a - 180), 180); return low < 72 ? PAINT.whaleDark : Math.floor(a / 12) % 2 ? PAINT.saddle : PAINT.cream; }); }
  S('box', [0, 5.42, -1.4], [7.4, .5, 13.4], 'plank'); S('box', [0, 5.7, -1.4], [7.1, .1, 13.1], 'wood'); for (let z = -7.4; z <= 4.7; z += 1.1) S('box', [0, 5.755, z], [7.1, .02, .1], 'dark');
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const z = -7.7 + k * 2.52; S('box', [s * 3.55, 6.25, z], [.16, 1.2, .16], 'plank'); S('ball', [s * 3.55, 7.0, z], [.4, .46, .4], 'glowWarm'); } S('box', [s * 3.55, 6.75, -1.4], [.1, .1, 12.7], 'gold'); S('box', [s * 3.55, 6.3, -1.4], [.07, .07, 12.7], 'gold'); }
  S('box', [0, 6.75, -7.75], [7.1, .1, .1], 'gold'); for (const x of [-2.1, 0, 2.1]) S('box', [x, 6.25, -7.75], [.12, 1.1, .12], 'plank');
  for (const s of [-1, 1]) { S('cyl', [s * 3.4, 8.2, 4.9], [.14, 5, .14], 'plank'); S('ball', [s * 3.4, 10.75, 4.9], [.36, .36, .36], 'glowWarm'); } // an arch of flags at the front
  for (let k = 0; k < 9; k++) { const u = (k + .5) / 9 * 2 - 1; S('cone', [u * 3.3, 9.72 + u * u * .8, 4.9], [.52, .72, .06], ['neonPink', 'gold', 'neonBlue'][k % 3], [180, 0, 0]); }
  // face
  for (const s of [-1, 1]) { S('ball', [s * 3.55, 2.35, 12.15], [3.5, 3.6, 3.1], 'whaleDark', [0, s * 22, 0]); S('ball', EYE_ON(s), [3.1, 3.3, 3.1], 'eyeWhite'); S('ball', [s * 4.1, -1.15, 12.7], [1.5, 1.25, 1.6], 'cheek', [0, s * 40, 0]); }
  { // a smile, right round the front of its face: for each direction, feel inwards until we touch skin
    const m = []; for (let k = 0; k <= 22; k++) { const u = k / 22 * 2 - 1, f = u * 58 * DEG, Y = -2.05 + 1.75 * u * u; let z = 16.6, x = 0; for (; z > 8; z -= .04) { const [, y, w, h] = at(z), q = 1 - ((Y - y) / Math.max(h, .01)) ** 2; if (q <= 0) continue; x = w * Math.sqrt(q); if (x >= Math.tan(Math.abs(f)) * (z - 5)) break; } m.push([Math.tan(f) * (z - 5), Y, z + .05]); }
    for (let k = 0; k < 22; k++) { const d = sub(m[k + 1], m[k]); body.shape('cyl', mix3(m[k], m[k + 1], .5), qfrom([0, 1, 0], norm(d)), [.34, len(d) + .2, .34], PAINT.ink); } }
  // captain's hat, tipped over one eye
  { const c = [.7, 5.05, 9.7], q = qeuler(12, 0, -12), H = (kind, p, s, col, e = [0, 0, 0]) => body.shape(kind, add(c, qrot(q, p)), qmul(q, qeuler(...e)), s, PAINT[col]); H('cyl', [0, .3, 0], [3.7, .9, 3.7], 'ink'); H('cyl', [0, .95, -.05], [4.6, .7, 4.6], 'white'); H('ball', [0, 1.25, -.1], [4.4, .9, 4.4], 'white'); H('cyl', [0, .1, 1.35], [3.3, .18, 2.7], 'black'); H('cyl', [0, .62, 0], [3.8, .18, 3.8], 'gold'); H('ball', [0, .75, 1.9], [.95, .95, .3], 'gold'); }
  S('cyl', [0, 5.38, 7.4], [1.1, .3, 1.1], 'whaleDark'); S('cyl', [0, 5.5, 7.4], [.7, .12, .7], 'ink'); // the blowhole
  const tail = new FineGeo(rough, 14), fin = [-1, 1].map(s => { const g = new FineGeo(rough, 14); g.shape('ball', [s * 3.3, 0, -.6], qeuler(0, s * -18, s * -6), [7.4, .55, 3], PAINT.whale); g.shape('ball', [s * 3.4, -.13, -.6], qeuler(0, s * -18, s * -6), [6.9, .5, 2.7], PAINT.bellyLine); return g; });
  for (const s of [-1, 1]) { tail.shape('ball', [s * 2.7, 0, -1.9], qeuler(0, s * 32, s * 7), [6.6, .6, 3], PAINT.whale); tail.shape('ball', [s * 2.7, -.12, -1.9], qeuler(0, s * 32, s * 7), [6.1, .55, 2.6], PAINT.whaleDark); } tail.shape('ball', [0, 0, -.5], Q, [1.7, .9, 2.8], PAINT.whale);
  const eye = new FineGeo(rough, 14); eye.shape('ball', [0, 0, 0], Q, [1.75, 1.75, .9], PAINT.pupil); eye.shape('ball', [.28, .34, .3], Q, [.5, .5, .4], PAINT.eyeWhite); return { body, tail, finL: fin[0], finR: fin[1], eye };
}

/* The whale's whole flight is worked out from the match's seed, so everyone sees it in the same place. */
const PODS = [[0, 0, 0], [-27, 3.5, -20], [28, -4, -25], [2, 8, -47]];
class Whale {
  constructor(seed) {
    const r = seeded(seed ^ 0x5eed), a = r() * TAU, off = (r() * 2 - 1) * 30, d = [Math.sin(a), Math.cos(a)], c = [d[1] * off, -d[0] * off]; let x = c[0] - d[0] * WHALE.from, z = c[1] - d[1] * WHALE.from, yaw = a; const way_ = r() < .5 ? 1 : -1; this.track = [];
    for (let k = 0; k < 2600; k++) { // a step every quarter of a second: straight across, then round and round
      this.track.push([x, z, yaw]); if (k * .25 > WHALE.ends + 1) { const far = Math.hypot(x, z), round = Math.atan2(x, z) + way_ * (Math.PI / 2 + clamp((far - WHALE.circle) / 90, -1.1, .8)); yaw += clamp(angleDelta(yaw, round), -.05, .05); } x += Math.sin(yaw) * WHALE.speed * .25; z += Math.cos(yaw) * WHALE.speed * .25;
    }
    this.spout = 0; this.v = [d[0] * WHALE.speed, 0, d[1] * WHALE.speed]; this.eyes = [[0, 0], [0, 0]]; this.sang = -9;
  }
  /* Where it is: middle, way it's turned, and the turn as numbers. */
  at(t) {
    const n = this.track.length, k = Math.max(0, t) * 4, i = Math.min(n - 2, Math.floor(k % (n - 1))), u = k % (n - 1) - i, a = this.track[i], b = this.track[i + 1], turn = angleDelta(a[2], b[2]), yaw = a[2] + turn * u, away = smoothStep(0, 1, (t - WHALE.ends - 4) / 25), bob = calm ? 0 : Math.sin(t * .8);
    const p = [mix(a[0], b[0], u), GLIDE.height - WHALE.deck + bob * .7 - away * 26, mix(a[1], b[1], u)]; return { p, yaw, q: qmul(qaxis([0, 1, 0], yaw), qeuler(calm ? 0 : -Math.cos(t * .8) * 2.2, 0, clamp(-turn * 260, -16, 16) + (calm ? 0 : Math.sin(t * .53) * 1.5))) };
  }
  /* Where somebody stands on the deck. Your own squad has the back row, so you can see everybody. */
  seat(n, t) { const w = this.at(t), pod = Math.min(PODS.length - 1, Math.floor(n / 18)), k = n - pod * 18, row = Math.floor(k / 3), p = [WHALE.spots[k % 3 === 0 ? 1 : k % 3 === 1 ? 0 : 2], WHALE.deck + .02, -6.6 + row * 2.15]; return { p: add(this.podAt(w, pod), qrot(w.q, p)), yaw: w.yaw }; }
  /* Big rounds need more than one whale. The others fly alongside. */
  podAt(w, k) { return k ? add(w.p, qrot(qaxis([0, 1, 0], w.yaw), PODS[k])) : w.p; }
  update(m, dt) {
    this.spout = Math.max(0, this.spout - dt); const w = this.at(m.now); if (this.spout > 0 && !calm) for (let k = 0; k < 2; k++) m.dots.push({ p: add(w.p, qrot(w.q, [0, 5.8, 7.4])), v: add(this.vel(m.now), [(Math.random() - .5) * 5, 12 + Math.random() * 5, (Math.random() - .5) * 5]), life: 1.1, age: 0, size: .35 + Math.random() * .4, c: pick([[.7, .9, 1], [1, 1, 1], [.5, .8, 1]]), g: 13 });
    if (m.now - this.sang > 17 && m.now > .3) { this.sang = m.now; const you = m.player; if (you && len(sub(you.pos, w.p)) < 190) sound('whale', w.p, .9 + Math.random() * .2, 3.2); this.spout = .7; }
  }
  vel(t) { const w = this.at(t); return [Math.sin(w.yaw) * WHALE.speed, 0, Math.cos(w.yaw) * WHALE.speed]; }
  scene(out, t, eye, big = 1, many = 1) { for (let k = 0; k < many; k++) this.draw(out, t + k * .7, eye, big, k, this.podAt(this.at(t), k)); }
  draw(out, t, eye, big, pod, P) {
    const w = { ...this.at(t), p: P }, M = meshes.items, put_ = (mesh, p, q) => out.solids.push({ mesh, m: m4(add(w.p, qrot(w.q, mul(p, big))), qmul(w.q, q), big), noShadow: true }), beat = calm ? 0 : t;
    put_(M.whaleBody, [0, 0, 0], [0, 0, 0, 1]); put_(M.whaleTail, [0, 1.45, -17], qeuler(Math.sin(beat * 1.6) * 17, 0, 0)); put_(M.whaleFinL, [-5.3, -1.9, 4.4], qeuler(0, 0, 14 + Math.sin(beat * 1.6 + 1) * 20)); put_(M.whaleFinR, [5.3, -1.9, 4.4], qeuler(0, 0, -14 - Math.sin(beat * 1.6 + 1) * 20));
    [-1, 1].forEach((s, k) => { const q = qeuler(8 + Math.sin(beat * 2.3 + k) * 15, s * 24 + Math.cos(beat * 1.7 + k * 2) * 17, 0); put_(M.whaleEye, add(EYE_ON(s), qrot(q, [0, 0, EYE_ROLL + .24])), q); }); // they never quite look the same way
    const n = render.day.night; if (n > .05) for (const s of [-1, 1]) for (let k = 0; k < 6; k += eye && len(sub(w.p, eye)) > 120 ? 2 : 1) out.dots.push({ p: add(w.p, qrot(w.q, mul([s * 3.55, 7, -7.7 + k * 2.52], big))), size: 2.6 * big, c: [1, .72, .34], a: .5 * n, glow: 1 });
  }
}

/* ---------------- golden crates ----------------
   When and where each one lands comes from the seed too. The whale sneezes them out and they float down. Walk into one to open it. */
const DROPS = { first: 48, every: 58, many: 8, fall: 17, high: 105 };
const CRATE_ART = [['box', [0, .8, 0], [1.6, 1.6, 1.6], 'gold'], ...[-1, 1].flatMap(s => [['box', [s * .72, .8, 0], [.24, 1.72, 1.72], 'mustard'], ['box', [0, .8, s * .72], [1.72, 1.72, .24], 'mustard']]), ['box', [0, 1.58, 0], [1.74, .16, 1.74], 'mustard'], ['box', [0, .06, 0], [1.74, .16, 1.74], 'mustard'],
  ...[0, 90, 180, 270].flatMap(a => { const f = (x, y) => [Math.sin(a * DEG) * .84 + Math.cos(a * DEG) * x, y, Math.cos(a * DEG) * .84 - Math.sin(a * DEG) * x]; return [['box', f(0, .98), [.5, .16, .06], 'glowGold', [0, a, 0]], ['box', f(.17, .84), [.16, .3, .06], 'glowGold', [0, a, 0]], ['box', f(0, .72), [.26, .16, .06], 'glowGold', [0, a, 0]], ['box', f(-.17, .96), [.16, .2, .06], 'glowGold', [0, a, 0]], ['box', f(0, .46), [.17, .17, .06], 'glowGold', [0, a, 0]]]; })]; // a question mark on every side
const CHUTE_ART = [...Array(10).keys()].flatMap(k => { const a = k * 36, s = Math.sin(a * DEG), c = Math.cos(a * DEG), col = k % 2 ? 'boxRed' : 'white'; return [['box', [s * 1.95, 4.75, c * 1.95], [1.32, .1, 1.7], col, [28, a, 0]], ['box', [s * .72, 5.24, c * .72], [.62, .1, 1.3], col, [8, a, 0]], ['cyl', [s * 1.6, 3.05, c * 1.6], [.03, 3.3, .03], 'cream', [28, a, 0]]]; });
class Drops {
  constructor(match, seed) {
    this.m = match; this.r = seeded(seed ^ 0xc4a7e); this.list = []; const kinds = [...LEGENDS]; for (let k = kinds.length - 1; k > 0; k--) { const j = Math.floor(this.r() * (k + 1)); [kinds[k], kinds[j]] = [kinds[j], kinds[k]]; }
    for (let k = 0; k < DROPS.many; k++) this.list.push({ id: k, at: DROPS.first + DROPS.every * k, kind: kinds[k % kinds.length], a: this.r(), b: this.r(), c: this.r(), p: null, open: false, landed: false }); this.log = 0;
  }
  /* Somewhere inside the ring that will be standing by the time it lands, where you can walk. */
  spot(d) {
    const n = Math.min(this.m.path.length - 1, Math.floor((d.at + DROPS.fall) / ZONE.every) + 1), { c, r } = this.m.path[n]; for (let k = 0; k < 24; k++) { const a = (d.a + k * .381) % 1 * TAU, far = Math.sqrt((d.b + k * .217) % 1) * Math.max(3, r * .8), x = c[0] + Math.cos(a) * far, z = c[2] + Math.sin(a) * far, h = height(x, z), top = floorAt(x, z, 200); if (h > .5 && top < h + .6 && Math.hypot(...uphill(x, z)) < .5) return [x, top, z]; }
    const k = standAt([c[0], height(c[0], c[2]), c[2]], 30); return k < 0 ? [c[0], floorAt(c[0], c[2], 200), c[2]] : [nav.x[k], nav.y[k], nav.z[k]];
  }
  /* Crates you could go for right now */
  get up() { return this.list.filter(d => d.p && !d.open); }
  update(dt) {
    const m = this.m, now = m.now;
    for (const d of this.list) {
      if (d.open || now < d.at) continue; if (!d.p) { if (now > d.at + 200) { d.open = true; continue; } d.p = this.spot(d); d.turn = d.c * 360; sound('bless', null, .8, .8); }
      const t = (now - d.at) / DROPS.fall; d.y = d.p[1] + Math.max(0, 1 - t) * DROPS.high; if (t < 1) continue;
      if (!d.landed) { d.landed = true; d.downAt = now; if (now - d.at < DROPS.fall + 1) { sound('slam', d.p, 1.4, 1); m.shake(d.p, .4); for (let k = 0; k < 16; k++) { const a = Math.random() * TAU; m.dots.push({ p: add(d.p, [0, .2, 0]), v: [Math.cos(a) * 6, 1 + Math.random() * 2, Math.sin(a) * 6], life: .7, age: 0, size: .6, c: [.86, .8, .66], g: 2 }); } } }
      for (const f of m.fighters) { if (!f.alive || (f.human && !f.isPlayer) || (!f.isPlayer && !m.hosting) || f.air || (f.isPlayer && (!f.landed || f.ride))) continue; const q = f.root ? [f.root[0], f.root[1] - .99, f.root[2]] : f.pos; if (Math.hypot(q[0] - d.p[0], q[2] - d.p[2]) < 1.75 && Math.abs(q[1] - d.p[1]) < 2) { this.burst(d, f); break; } }
    }
  }
  /* Open it. who: null when we only heard about it. */
  burst(d, who) {
    if (d.open) return; const m = this.m; d.open = true; this.log |= 1 << d.id; const p = d.p, near = m.player && len(sub(m.player.pos, p)) < 80; sound('bless', p, 1.1, 1.5); sound('crack', p, 1.2, 1);
    if (near) { for (let k = 0; k < 14; k++) m.toys.bits.push({ p: add(p, [(Math.random() - .5) * 1.4, .3 + Math.random() * 1.3, (Math.random() - .5) * 1.4]), q: qeuler(Math.random() * 360, Math.random() * 360, 0), s: [.5 + Math.random() * .7, .1, .3 + Math.random() * .3], v: [(Math.random() - .5) * 9, 4 + Math.random() * 6, (Math.random() - .5) * 9], w: [0, 1, 2].map(() => (Math.random() - .5) * 16), c: k % 3 ? PAINT.gold : PAINT.mustard, age: 0, life: 3 + Math.random() * 2, thick: .05 }); for (let k = 0; k < 70; k++) m.dots.push({ p: add(p, [0, .8, 0]), v: [(Math.random() - .5) * 9, 5 + Math.random() * 7, (Math.random() - .5) * 9], life: 1.4 + Math.random(), age: 0, size: .1 + Math.random() * .1, c: pick([...CONFETTI, [1, .4, .7], [.5, 1, .5]]), g: 9 }); m.show.lamps.flash(add(p, [0, 1.5, 0]), [4, 3, 1], 16, .8); }
    const a = d.c * TAU, side = k => add(p, [Math.cos(a + k * 2.1) * 1.3, .1, Math.sin(a + k * 2.1) * 1.3]);
    if (who && !who.isPlayer && GUNS[d.kind].bots) { m.arm(who, d.kind); } else { const g = new Gun(d.kind, add(p, [0, .9, 0])); g.vel = [0, 5.5, 0]; g.lit = true; m.guns.push(g); if (who && who.isPlayer) m.tip(d.kind, `${gunName(g)}! ${GUNS[d.kind].tip_}`, 4); }
    m.loot.push(new Loot('blessing', LOOSE_GIFTS[Math.floor(d.a * LOOSE_GIFTS.length)], side(0)), new Loot('nade', NADE_LOTTERY[Math.floor(d.b * NADE_LOTTERY.length)], side(1)), new Loot('ammo', 'ammo', side(2)));
  }
  /* A friend says which ones they've opened */
  hear(n) { const more = (Number(n) || 0) & ~this.log; if (more > 0) for (const d of this.list) if (more >> d.id & 1 && d.p) this.burst(d, null); }
  scene(out, eye) {
    const t = app.time; for (const d of this.list) {
      if (!d.p) continue; const you = this.m.player; if (d.open) continue; const falling = !d.landed, sway = falling && !calm ? Math.sin(t * 1.3 + d.id) * 9 : 0, q = qeuler(sway, d.turn + (falling && !calm ? t * 14 : 0), sway * .6), p = [d.p[0], d.y, d.p[2]], far = len(sub(p, eye));
      out.solids.push({ mesh: meshes.items.goldCrate, m: m4(p, q) }); const fold = falling ? 1 : Math.max(0, 1 - (this.m.now - d.downAt) * 1.4); if (fold > .02) { const M = m4(p, q); for (let k = 0; k < 3; k++) M[4 + k] *= fold; out.solids.push({ mesh: meshes.items.chute, m: M }); }
      const a = clamp((far - 2) / 6, .1, 1) * .8, w = 1.1 + (calm ? 0 : Math.sin(t * 3) * .12); out.lines.push({ a: [d.p[0], d.p[1] + .05, d.p[2]], b: [d.p[0], d.p[1] + 90, d.p[2]], c: [1, .82, .25], a0: a, a1: 0, w, tube: true }, { a: [d.p[0], d.p[1] + .05, d.p[2]], b: [d.p[0], d.p[1] + 60, d.p[2]], c: [1, .97, .8], a0: a * .8, a1: 0, w: w * .32, tube: true });
      if (far < 60) { out.lights.push({ p: add(p, [0, 1.6, 0]), r: 11, c: [1.5, 1.1, .35] }); if (!calm && Math.random() < .3) this.m.dots.push({ p: add(p, [(Math.random() - .5) * 2, Math.random() * 1.8, (Math.random() - .5) * 2]), v: [0, .8, 0], life: .8, age: 0, size: .09, c: [1, .92, .5], glow: 1 }); }
    }
  }
}
