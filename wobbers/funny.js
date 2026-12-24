'use strict';
/* Silly gun parts that fit on anything with a trigger, fist fighting, and who can hurt whom.
   A punch only counts if the fist really gets there: the faster it's moving when it lands, the more it hurts. In a headset that's your own fist. */
const FIST = { time: .24, every: .34, fast: 2.6, hardest: 36, reach: 2.6 }, GLOVE = { reach: 2.5, every: 1.15, damage: 24, out: .95 };
Object.assign(PAINT, { duck: [1, .84, .12], beak: [1, .5, .1], hornA: [1, .72, .9], hornB: [.72, .86, 1.15], gloveRed: [.92, .12, .12], toast: [.8, .52, .24] });
const GLOVE_ART = [['ball', [0, 0, .02], [.15, .15, .17], 'gloveRed'], ['ball', [.06, .02, -.01], [.07, .07, .1], 'gloveRed'], ['cyl', [0, 0, -.075], [.1, .05, .1], 'white', [90, 0, 0]]], BLADES_ART = [0, 90, 180, 270].map(a => ['box', [Math.sin(a * DEG) * .032, Math.cos(a * DEG) * .032, 0], [.03, .058, .006], 'hornB', [0, 24, -a]]).concat([['ball', [0, 0, .004], [.025, .025, .02], 'boxRed']]);

/* Can a hurt b? With friendly fire on, everybody can hurt everybody. */
const harms = (m, a, b) => a !== b && !!(b.big || !a || a.squad !== b.squad || m.ff);
/* Everything somebody's swing or shot could land on. Bots are careful with their fists and pans. */
const targets = (m, who) => who.human && m.ff ? [...m.fighters.filter(f => f !== who), ...(m.giant && m.giant.up ? [m.giant] : [])] : foes(m, who.squad);
/* A bot looks before it shoots: is one of its own in the way? */
const mateInWay = (m, who, from, to) => { if (!m.ff) return false; const d = sub(to, from), l = len(d), n = mul(d, 1 / (l || 1)); return m.fighters.some(f => { if (f === who || f.squad !== who.squad || !f.alive) return false; const v = sub(f.aimPoint(), from), t = dot(v, n); return t > .3 && t < l && len(sub(v, mul(n, t))) < .65; }); };

/* ---------------- silly parts ---------------- */
const ANTICS = {
  /* What everybody sees and hears */
  show(g, m, from, dir) {
    if (g.nose === 'popper') { if (m.now < (g.popped || 0)) return; g.popped = m.now + .12; sound('popper', from, .9 + Math.random() * .3, .7); for (let k = 0; k < 16; k++) m.dots.push({ p: [...from], v: add(mul(dir, 3 + Math.random() * 8), [(Math.random() - .5) * 5, 1 + Math.random() * 3, (Math.random() - .5) * 5]), life: .8 + Math.random() * .8, age: 0, size: .07, c: pick(CONFETTI), g: 5 }); }
    if (g.nose === 'trumpet' && m.now > (g.popped || 0)) { g.popped = m.now + .16; sound('honk', from, .8 + Math.random() * .5, .8); if (Math.random() < .25) m.show.word('honk', add(from, [0, .5, 0]), .8); }
    if (g.tops.includes('duck') && m.now > (g.quackAt || 0)) { g.quackAt = m.now + .2; sound('quack', from, .85 + Math.random() * .4, .8); }
  },
  /* What it does to people. Only for whoever is really shooting. */
  act(g, m, from, dir, who) {
    const now = m.now, ready = (key, wait) => now > (g[key] || 0) && (g[key] = now + wait, true), ahead = (reach, tight, f) => { const hits = new Map(); for (const o of targets(m, who)) { if (!o.alive || o.how === 6) continue; const p = o.big ? o.nearest(from) : o.aimPoint(), d = sub(p, from), l = len(d); if (l < reach && dot(d, dir) / (l || 1) > tight && !castWorld(from, norm(d), l - .4)) hits.set(o, { part: 1, along: .5, at: p, ...f(l) }); } return hits; };
    if (g.nose === 'popper' && ready('danceAt', .7)) { const h = ahead(6, .85, () => ({ amount: 1, push: mul(dir, 4) })); for (const o of [...h.keys()]) if (o.squad === who.squad) h.delete(o); if (h.size) m.land(h, { dances: 1.6 }, who); }
    if (g.nose === 'trumpet' && ready('blowAt', .7)) { const h = ahead(6, .8, l => ({ amount: 4, push: add(mul(dir, 34), [0, 14, 0]) })); if (h.size) m.land(h, { hurls: 8 }, who); }
    if (g.nose === 'horn' && g.legend && ready('beamAt', .3)) { const h = new Map(); m.bullet(from, dir, .5, HORN, who, false, h); m.land(h, HORN, who); }
    if (g.belly === 'fan') { if (ready('windAt', .35)) { sound('whoosh', from, 1.5, .5); const h = ahead(7, .75, l => ({ amount: 1, push: mul(dir, 36 - l * 3) })); if (h.size) m.land(h, { trips: .3, hurls: 5 }, who); for (let k = 0; k < 7; k++) m.dots.push({ p: mad(from, dir, .3), v: add(mul(dir, 9 + Math.random() * 5), [(Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 4]), life: .4, age: 0, size: .16, c: [.9, .95, 1], g: 0 }); } if (who.isPlayer && who.fallSpeed < -1.4) who.fallSpeed = -1.4; }
    if (g.tops.includes('duck') && ready('duckAt', 2.6)) m.tricks.toss('duck', add(g.pos, qrot(g.rot, [0, g.barrel + .2, .2])), add(mul(dir, 15), [0, 4, 0]), who);
    if (g.belly === 'toaster' && ready('toastAt', 2.1)) { sound('ding', from, 1, .8); for (const s of [-1, 1]) m.tricks.toss('toast', add(g.pos, qrot(g.rot, [s * .12, g.barrel + .1, .25])), add(add(mul(dir, 17), [0, 5, 0]), qrot(g.rot, [s * 1.6, 0, 0])), who); }
  },
  /* Googly eyes on a gun: it looks at somebody, and the shot goes where it's looking. */
  look(g, m, from, dir, who) { let best = Math.cos(13 * DEG), to = null; for (const f of foes(m, who.squad)) { if (!f.alive || f.how === 6) continue; const d = sub(f.big ? f.nearest(from) : f.aimPoint(), from), l = len(d), k = dot(d, dir) / (l || 1); if (l < 55 && k > best && !castWorld(from, norm(d), l - .6)) { best = k; to = norm(d); } } return to ? norm(mix3(dir, to, .85)) : dir; },
  /* The boxing glove looks after itself: anybody too close gets it. */
  gloves(m, dt) {
    for (const g of m.guns) { if (g.belly !== 'glove') continue; g.jab = Math.max(0, (g.jab || 0) - dt * 4.5); const who = g.holder; if (!who || !who.alive || who.how === 6 || (who.gun !== g && who.off !== g) || m.now < (g.jabAt || 0) || !(m.demo || m.fighting)) continue;
      const from = add(g.pos, qrot(g.rot, [0, g.under[0], 0])), dir = qrot(g.rot, [0, 0, 1]); for (const o of foes(m, who.squad)) { if (!o.alive || o.how === 6) continue; const p = o.big ? o.nearest(from) : o.aimPoint(), d = sub(p, from), l = len(d); if (l > GLOVE.reach || dot(d, dir) / l < .45 || castWorld(from, norm(d), l - .4)) continue; g.jab = 1; g.jabAt = m.now + GLOVE.every; sound('boing', from, .8, .9); sound('punch', p, 1, 1); m.show.word('pow', p, 1.3); if (who.isPlayer) buzz(70, .9); if (who.isPlayer || (m.hosting && !who.puppet)) m.land(new Map([[o, { amount: GLOVE.damage, push: add(mul(norm(flat(d)), 40), [0, 15, 0]), part: 1, along: .5, at: p }]]), { takes: .4, hurls: 6 }, who); break; } }
  },
  /* The bits of a part that move */
  draw(g, out, at, q) {
    const M = meshes.items, t = app.time;
    if (g.belly === 'glove') { const far = .1 + GLOVE.out * Math.sin(Math.min(1, (g.jab || 0)) * Math.PI) * (g.jab ? 1 : 0), a = at([0, g.under[0] - .03, g.under[1] + .1]), b = at([0, g.under[0] - .03, g.under[1] + .1 + far]); out.solids.push({ mesh: M.gloveFist, m: m4(b, q) }); for (let k = 0, n = 9; k < n; k++) { const u = k / n, v = (k + 1) / n, z = w => add(mix3(a, b, w), qrot(q, [Math.sin(w * n * Math.PI / 2) * .035, Math.cos(w * n * Math.PI / 2) * .035, 0])); out.lines.push({ a: z(u), b: z(v), c: [.75, .77, .82], a0: 1, a1: 1, w: .012, tube: true }); } }
    if (g.belly === 'fan') { g.spin_ = (g.spin_ || 0) + (app.match && app.match.now < (g.windAt || 0) + .4 ? 2.1 : .16); out.solids.push({ mesh: M.fanBlades, m: m4(at([0, g.under[0] - .06, g.under[1] + .1]), qmul(q, qaxis([0, 0, 1], g.spin_))) }); }
    const n = g.tops.indexOf('eyes'); if (n >= 0 && g.eyes) { const s = g.spotOf('eyes', n); [-1, 1].forEach((e, k) => { const j = g.eyes.j[k]; out.solids.push({ mesh: M.gunPupil, m: m4(at([s[0] + e * .036 + j[0] * .95, s[1] + .05 + j[1] * .95, s[2] + .034]), q), noShadow: true }); }); }
  }
};
const HORN = { nose: 'horn', tops: [], damage: 26, push: 12, horn: true };

/* ---------------- fists ---------------- */
/* A fist moving through the world. p: where it is, v: how fast it goes compared with the body it's on, k: 0 left, 1 right, weight: less for an open hand. True if it landed. */
function fistAt(m, who, k, p, v, weight = 1) {
  const S = (who.fists_ = who.fists_ || [{}, {}])[k], quick = len(v); if (quick < FIST.fast || quick > 45 || m.now < (S.next || 0) || !m.playing) return false; const d = mul(v, 1 / quick), from = mad(p, d, -.16), far = .34; let best = far, hit = null, f = null;
  for (const o of targets(m, who)) { if (!o.alive || (o.how === 6 && !o.big) || (!o.big && len(sub(o.aimPoint(), p)) > 2)) continue; const h = o.cast(from, d, best); if (h) { best = h.t; hit = h; f = o; } } const at = mad(from, d, best);
  if (!f) { const w = castWorld(from, d, far); if (!w || !w.b || quick < 3.4) return false; S.next = m.now + .25; sound('knock', at, .9, .8); if (w.b.panel) m.toys.chip(w.b.panel, 9 * quick * weight, at, d); else if (w.b.car && w.b.car.mine) w.b.car.hurt(quick, who); if (who.isPlayer) { if (vr.on) vr.pulse(k, 50, .7); else buzz(20, .4); } return true; }
  S.next = m.now + .22; const head = hit.part === 0, amount = clamp((quick - 1.4) * 4.4, 4, FIST.hardest) * weight * (who.human ? 1 : .6) * (head && !f.isPlayer ? 1.5 : 1), slap = weight < 1; sound(slap ? 'slap' : 'punch', at, .85 + Math.random() * .3 - (quick > 8 ? .2 : 0), 1); if (quick > 5 || head) m.show.word(slap ? 'slap' : head ? 'pow' : 'bonk', at, .8 + quick * .06);
  m.land(new Map([[f, { amount, push: add(mul(d, 9 + quick * 3.2), [0, 5, 0]), part: hit.part, along: hit.along, at }]]), { trips: quick > 7 ? .45 : .12, takes: hit.part >= 3 && hit.part <= 6 ? .6 : .18 }, who); if (f.v && slap && !f.puppet) f.v[FACE] = add(f.v[FACE], mul(d, 9)); if (who.isPlayer) { if (vr.on) vr.pulse(k, 90, 1); else { buzz(40, .8); render.punch = Math.max(render.punch, .5); } } return true;
}
/* Throws the next punch: the arm really flies out, and fistAt looks what it meets. body: the wobbler whose arm it is. */
function swingFist(m, who, body, dir) { who.hand_ = 1 - (who.hand_ || 0); who.jab = { k: who.hand_, t: 0, dir }; if (body) { body.jab = who.jab; body.turn += who.hand_ ? -1.6 : 1.6; } sound('whoosh', who.isPlayer ? null : who.root, 1.5 + Math.random() * .3, .5); }
/* Which way to throw it: at whoever is right in front of you, or where you're looking. */
function punchAt(m, who, from, look) { let near = FIST.reach, to = null; for (const f of foes(m, who.squad)) { if (!f.alive || f.how === 6) continue; const p = f.big ? f.nearest(from) : typeof f.head === 'function' ? f.head() : f.aimPoint(), d = sub(p, from), l = len(d); if (l < near && dot(norm(flat(d)), norm(flat(look))) > .35) { near = l; to = p; } } return to ? { dir: norm(sub(to, from)), far: near } : { dir: look, far: 9 }; }
/* Every frame: fists that are on their way */
function boxing(m, dt) {
  for (const f of m.fighters) {
    const j = f.jab; if (!j) continue; if (!f.isPlayer || !f.third) j.t += dt; const body = f.isPlayer ? (f.third ? f.double : null) : f, over = j.t > FIST.time + .1; if (over || !f.alive) { f.jab = null; if (body) body.jab = null; j.p = null; continue; } if (f.puppet || (f.isPlayer && vr.on)) continue;
    const p = body ? body.p[j.k ? HAND_R : HAND_L] : f.hands && f.hands[j.k].p; if (!p) continue; const tip = add(p, mul(j.dir, .07)); if (j.p && dt > 0) { const v = sub(mul(sub(tip, j.p), 1 / dt), body ? body.vel : [f.vel[0], f.fallSpeed, f.vel[2]]); if (!j.hit && dot(v, j.dir) > 0 && fistAt(m, f, j.k, tip, v)) j.hit = true; } j.p = tip; if (f.isPlayer && f.third) j.t += dt;
  }
}
