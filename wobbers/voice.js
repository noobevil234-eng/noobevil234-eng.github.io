'use strict';
/* Three runes wait until you use them: bombs from the sky, a dash, and a gun that never runs dry.
   Tap the rune's button (or 1, 2 or 3), or in a headset tap the rune itself with your other hand. */
const DASH = { speed: 25, lasts: .24, hit: 14 }, RAID = { wait: 1.2, bombs: 9, reach: 5.2, damage: 60 };

/* What each one does. Gives back false if it can't be done right now. */
const ABILITY = {
  airstrike(f, m) { const p = f.isPlayer ? pointAt(f, m) : f.target && f.target.aimPoint(); if (!p) return false; p[1] = floorAt(p[0], p[2], p[1] + 1.2) + .1; m.tricks.toss('strike', p, [0, 0, 0], f); return true; },
  dash(f, m) {
    let d; if (f.isPlayer) { const l = qrot(f.view(), [0, 0, 1]); d = f.landed ? norm([l[0], clamp(l[1], 0, .5), l[2]]) : norm(l); const push = Math.hypot(input.moveX, input.moveY); if (!vr.on && f.landed && push > .5) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); d = norm([input.moveY * s + input.moveX * c, 0, input.moveY * c - input.moveX * s]); } } // go the way you're running
    else { const to = f.target ? sub(f.target.aimPoint(), f.root) : f.wish; d = norm(flat(to)); if (len(d) < .5 || f.air) return false; }
    if (f.ride && f.ride.car) { const c = f.ride.car, s = Math.sin(c.yaw), k = Math.cos(c.yaw); c.v = add(c.v, [s * 13, 1.5, k * 13]); } // in a car the whole car goes
    f.dashing = m.now + DASH.lasts; f.dashTo = d; f.dashed = null; f.slide = f.isPlayer ? 0 : false; f.climb = null; sound('dash', f.isPlayer ? null : f.root, 1, 1); if (f.isPlayer) { buzz(90, .9); if (!calm && !vr.on) app.quake = Math.max(app.quake, .3); if (f.double) { f.double.down = 0; f.down = 0; } } return true;
  },
  endless(f, m) { if (!f.gun) return false; f.rage = m.now + BLESSINGS.endless.lasts; for (const g of [f.gun, f.off]) if (g) { g.ready = 0; g.ammo = g.mag; } sound('bless', f.isPlayer ? null : f.root, .8, .9); return true; }
};
/* The spot you're pointing at: where you look, or where your hand points in a headset. */
function pointAt(you, m) {
  let o, d; if (vr.on) { const { turn, at } = vr.place(you), g = you.gun; if (g && !g.melee) { o = g.muzzle(); d = qrot(g.rot, [0, 0, 1]); } else { const h = vr.pads[1]; o = at(h.p); d = qrot(qmul(turn, h.q), [0, 0, 1]); } } else { const c = you.cam(); d = qrot(c.q, [0, 0, 1]); o = mad(c.p, d, c.far * .9); }
  const h = castWorld(o, d, 150); if (h) return mad(o, d, h.t); const p = mad(o, norm(flat(d)), 70); return [p[0], height(p[0], p[2]), p[2]];
}

const voice = {
  can(f, id, m) { return has(f, id) && f.alive && m.playing && m.now >= (f.cool[id] || 0) && !(f.ride && (f.ride.whale || f.ride.cannon)) && !grooving(f, m) && !(f.trying); },
  /* Do it! */
  use(f, id, m) { if (!this.can(f, id, m)) { if (f.isPlayer && has(f, id)) sound('Empty', null, 1.3, .4); return false; } if (!ABILITY[id](f, m)) return false; f.cool[id] = m.now + BLESSINGS[id].cool; if (f.isPlayer) f.cried = [(f.cried ? f.cried[0] : 0) + 1, BLESSING_NAMES.indexOf(id)]; return true; },
  /* Whichever rune is ready, for one button that does it all */
  any(f, m) { const id = f.gifts.find(g => SHOUTS.includes(g) && this.can(f, g, m)); return id ? this.use(f, id, m) : (f.isPlayer && f.gifts.some(g => SHOUTS.includes(g)) && sound('Empty', null, 1.3, .4), false); },
  /* A friend used theirs */
  heard(f, id) { sound(id === 'dash' ? 'dash' : 'bless', f.root || f.pos, 1, .9); },
  /* The first time you put on one of these runes */
  teach(m) { setTimeout(() => { if (app.match === m && m.playing) m.tip('shout', vr.on ? 'Tap the rune with your other hand to use it' : input.touch ? 'Tap the round rune button to use it' : 'Press 1, 2 or 3 to use it', 4); }, 3300); },
  /* Bots use theirs when it makes sense. */
  bot(f, m) {
    if (f.puppet || !m.fighting || m.now < (f.mutter || 0)) return; f.mutter = m.now + .6 + Math.random() * .8; const t = f.target, far = t ? len(sub(t.aimPoint(), f.root)) : 0;
    for (const id of f.gifts) { if (!SHOUTS.includes(id) || !this.can(f, id, m)) continue; if (id === 'airstrike' ? t && far > 13 && Math.random() < .3 : id === 'dash' ? (t && (far > 5 && far < 11 && f.gun && f.gun.melee || f.health < 40)) || (!t && f.pace > 5 && len(f.wish) > .5 && Math.random() < .12) : t && f.gun && !f.gun.melee && Math.random() < .5) { this.use(f, id, m); return; } }
  }
};
