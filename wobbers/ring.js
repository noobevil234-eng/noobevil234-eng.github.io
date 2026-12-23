'use strict';
/* The pillar ring. Every two minutes a huge circle of stone pillars heaves itself out of the ground, hangs in the air, and slams down. The arena shrinks.
   Stand underneath and you're squashed. Stand on top while one rises and you get a ride. You can squeeze between them for a few seconds; then the gaps light up, and it burns outside. */
const PILLAR = { w: 4.6, h: 22, gap: 9.5, close: 12, warn: 26, hover: 15 };
const PILLAR_ART = (() => {
  const w = PILLAR.w, h = PILLAR.h, list = [['box', [0, h / 2, 0], [w, h, w], 'pillar'], ['box', [0, .9, 0], [w + .8, 1.8, w + .8], 'pillarDark'], ['box', [0, h - .75, 0], [w + .6, 1.5, w + .6], 'pillarDark'], ['box', [0, h * .5, 0], [w + .3, .8, w + .3], 'pillarDark']];
  for (const a of [0, 90, 180, 270]) { // glowing marks on every side: arrows pointing down, under a diamond
    const s = Math.sin(a * DEG), c = Math.cos(a * DEG), mark = (x, y, l, roll) => list.push(['box', [s * (w / 2 + .02) + c * x, y, c * (w / 2 + .02) - s * x], [l, .42, .08], 'glowGold', [0, a, roll]]);
    for (const y of [4.2, 6.4, 8.6]) for (const e of [-1, 1]) mark(e * .72, y, 1.9, e * 38); for (const [x, y, r] of [[-.72, 16.4, 45], [.72, 16.4, -45], [-.72, 14.96, -45], [.72, 14.96, 45]]) mark(x, y, 2.2, r);
  }
  return list;
})();
PAINT.pillar = [.6, .57, .55]; PAINT.pillarDark = [.4, .38, .4];

class PillarRing {
  /* c: middle, r: how far out. */
  constructor(c, r) {
    this.c = c; this.r = r; this.n = Math.max(6, Math.round(TAU * r / PILLAR.gap)); this.list = [];
    for (let k = 0; k < this.n; k++) {
      const a = k / this.n * TAU, x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r, g = floorOf(x, z), yaw = -a, y = -PILLAR.h - 1.5;
      this.list.push({ p: [x, g - .8, z], yaw, late: (k * 7 % this.n) / this.n * .9, y, down: false, out: false, solid: addSolid({ kind: 'box', p: [x, g - .8 + y + PILLAR.h / 2, z], h: [PILLAR.w / 2, PILLAR.h / 2, PILLAR.w / 2], c: Math.cos(yaw), s: Math.sin(yaw), r: PILLAR.w * .71, seen: 0 }) });
    }
  }
  /* t: seconds since they were let go. Below zero they're still on their way up. */
  update(t, match, dt) {
    const eye = match.player ? match.player.pos : this.c; let near = null;
    if (t < 0 && !this.told) { this.told = true; const q = this.list.reduce((a, b) => Math.hypot(a.p[0] - eye[0], a.p[2] - eye[2]) < Math.hypot(b.p[0] - eye[0], b.p[2] - eye[2]) ? a : b); sound('slam', q.p, .42, 1.2); match.shake(q.p, .5); }
    for (const q of this.list) {
      if (q.down) continue; const s = t - q.late, up = smoothStep(0, 1, (PILLAR.warn + t - q.late * 2.4) / 13), d = Math.hypot(q.p[0] - eye[0], q.p[2] - eye[2]);
      q.y = s < 0 ? mix(-PILLAR.h - 1.5, PILLAR.hover, up) + (up >= 1 && !calm ? Math.sin(t * 2 + q.late * 9) * .3 : 0) : Math.max(0, PILLAR.hover - 20 * s - 120 * s * s); q.solid.p[1] = q.p[1] + q.y + PILLAR.h / 2;
      if (s < 0) { if (d < 45 && up > .02 && q.y < 1.5 && Math.random() < dt * 14) { const a = Math.random() * TAU; match.dots.push({ p: [q.p[0] + Math.cos(a) * 2.8, q.p[1] + 1, q.p[2] + Math.sin(a) * 2.8], v: [Math.cos(a) * 1.6, 1 + Math.random() * 1.5, Math.sin(a) * 1.6], life: .7, age: 0, size: .4 + Math.random() * .4, c: [.72, .68, .62], g: 1.5 }); } continue; }
      if (!q.hit && q.y < 3.2) { q.hit = true; this.under(q, match, true); } if (q.y > 0) continue; q.down = true; if (d < 80) for (let k = 0; k < (d < 40 ? 14 : 4); k++) { const a = Math.random() * TAU; match.dots.push({ p: [q.p[0] + Math.cos(a) * 2.8, q.p[1] + 1.1, q.p[2] + Math.sin(a) * 2.8], v: [Math.cos(a) * 7, 1.5 + Math.random() * 4, Math.sin(a) * 7], life: .6 + Math.random() * .6, age: 0, size: .7 + Math.random() * .8, c: [.72, .68, .62], g: 3 }); }
      if (!near || d < near.d) near = { d, p: q.p }; if (match.toys) match.toys.blast([q.p[0], q.p[1] + 1.5, q.p[2]], 3, 7);
      this.under(q, match, false);
    }
    if (near && (!this.boomed || t - this.boomed > .09)) { this.boomed = t; sound('slam', near.p, .7 + Math.random() * .3, 1.2); match.shake(near.p, near.d < 35 ? 1 : .4); }
  }
  /* Who's in the way? crush: right underneath as it comes down. Otherwise it's just landed next to somebody. */
  under(q, match, crush) {
    for (const f of match.fighters) {
      if (!f.alive || f.how === 1 || f.how === 2) continue; const w = f.root || f.pos, feet = f.root ? w[1] - .99 : w[1], [lx, lz] = toLocal(q.solid, w[0] - q.p[0], w[2] - q.p[2]), e = Math.max(Math.abs(lx), Math.abs(lz)) - PILLAR.w / 2; if (e > 3.2 || feet > q.p[1] + PILLAR.hover - 1 || feet < q.p[1] - 4) continue;
      if (crush && e < .1) { if (match.hosting) match.hurt(f, 1000, f.aimPoint(), [0, -30, 0], 1, null, .5, 'squash'); sound('squash', q.p, 1, 1); } else if (!crush && f.flop) f.flop(.7, mul(norm([w[0] - q.p[0] || .1, 1.1, w[2] - q.p[2]]), 46));
    }
  }
  remove() { for (const q of this.list) dropSolid(q.solid); this.gone = true; }
  scene(out, sink = 0) { for (const q of this.list) if (q.y > -PILLAR.h - .5) out.solids.push({ mesh: meshes.items.pillar, m: m4([q.p[0], q.p[1] + q.y - sink, q.p[2]], qaxis([0, 1, 0], q.yaw)) }); }
}
const floorOf = (x, z) => Math.max(SEA - .4, height(x, z));
