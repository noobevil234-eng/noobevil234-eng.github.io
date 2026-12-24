'use strict';
/* The tutorial. You learn everything by doing it: one small thing after another, in a sandbox of your own where nobody can hurt you.
   It starts by itself the very first time somebody plays, and from the lobby whenever you like. */
/* What a step says: a title, and one line for a headset, a phone and a keyboard. show: the button to light up, on the picture of a controller (l: the hand without the gun, r: the one with it) and on a phone's screen. */
const STEPS = [
  { id: 'walk', t: 'Walk', vr: 'Push the left stick. Go to the light!', touch: 'Slide your left thumb. Go to the light!', keys: 'W A S D. Go to the light!', show: ['left:stick', ''] },
  { id: 'turn', t: 'Look around', vr: 'Push the right stick sideways to turn. Go to the light!', touch: 'Slide your right thumb. Go to the light!', keys: 'Move the mouse. Go to the light!', show: ['right:stick', ''] },
  { id: 'jump', t: 'Jump', vr: 'Press A.', touch: 'Tap the arrow.', keys: 'Press Space.', show: ['right:a', 'jump'] },
  { id: 'grab', t: 'Get the gun', vr: 'Reach out and squeeze the grip. Keep holding it!', touch: 'Walk over it.', keys: 'Walk over it.', show: ['right:grip', ''] },
  { id: 'shoot', t: 'Shoot', vr: 'Pull the trigger. Knock out two straw wobblers!', touch: 'Hold the yellow button. Knock out two straw wobblers!', keys: 'Click. Knock out two straw wobblers!', show: ['r:trigger', 'fire'] },
  { id: 'hold', only: 'vr', t: 'Hold it steady', vr: 'Squeeze the front of the gun with your other hand.', show: ['l:grip', ''] },
  { id: 'aim', only: 'flat', t: 'Aim', touch: 'Tap the magnifying glass.', keys: 'Right click, or press C.', show: ['', 'aim'] },
  { id: 'load', t: 'Reload', vr: 'Squeeze your free hand at your belt. Then touch the gun with it!', touch: 'Tap your ammo.', keys: 'Press R.', more: 'Or press B, and it does it by itself.', show: ['l:grip', 'gun'] },
  { id: 'fly', t: 'Shoot in the air', vr: 'Step into the light, and shoot while you fly!', touch: 'Step into the light, and shoot while you fly!', keys: 'Step into the light, and shoot while you fly!', show: ['r:trigger', 'fire'] },
  { id: 'orb', t: 'Throw an orb', vr: 'Hold your free hand\'s trigger. Pull the pin with your other hand, then throw!', touch: 'Tap the orb.', keys: 'Press Q.', show: ['l:trigger', 'nade'] },
  { id: 'pack', t: 'Your backpack', vr: 'Reach over your left shoulder and squeeze.', touch: 'Tap the backpack.', keys: 'Press Tab.', more: 'Do it again to close it.', show: ['left:grip', 'mini'] },
  { id: 'end', t: 'You\'re ready!', vr: 'Stay inside the pillars. The last squad wins!', touch: 'Stay inside the pillars. The last squad wins!', keys: 'Stay inside the pillars. The last squad wins!', show: ['', ''] }
];
const LESSON_GIFT = 100; // coins, the first time

class Lesson {
  constructor(match) {
    Object.assign(this, { m: match, list: STEPS.filter(s => !s.only || s.only === (vr.on ? 'vr' : 'flat')), k: -1, t: 0, held: 0, mark: null, downs: 0, down: new Set(), shots: 0, air: 0, lost: 0, seen: false, over: 0, asked: 0 });
    const a = BOX.yaw, f = this.f = [Math.sin(a), 0, Math.cos(a)]; this.r = [f[2], 0, -f[0]]; this.next();
  }
  get you() { return this.m.player; }
  get step() { return this.list[this.k]; }
  get armed() { const y = this.you; return !!(y.gun && !y.gun.bare && !y.gun.melee); }
  get line() { return this.step[vr.on ? 'vr' : input.touch ? 'touch' : 'keys']; }
  get more() { const s = this.step; return s.more && (vr.on || s.id === 'pack') ? vr.on && !vr.gunHand ? s.more.replace(' B,', ' Y,') : s.more : ''; }
  /* A place on the grass, measured from where you began: ahead, and to the right */
  at(ahead, right) { const p = add(add(BOX.start, mul(this.f, ahead)), mul(this.r, right)); p[1] = floorAt(p[0], p[2], height(p[0], p[2]) + 1); return p; }
  near(p, r = 1.15) { const y = this.you.pos; return hyp(p[0] - y[0], p[2] - y[2]) < r && Math.abs(p[1] - y[1]) < 2; }

  next() {
    this.k++; this.t = this.held = 0; this.mark = null; const s = this.step, m = this.m, y = this.you; if (this.k) { sound('coin', null, 1.25, .8); sound('bless', null, 1.5, .4); if (vr.on) { vr.pulse(0, 60, .7); vr.pulse(1, 60, .7); } for (let n = 0; n < 16; n++) m.puff(add(y.pos, [Math.random() * 2 - 1, 1.6, Math.random() * 2 - 1]), pick([[1, .83, .18], [.3, .6, 1], [1, .4, .5]]), .1, 3); }
    if (s.id === 'walk') this.mark = this.at(6, 0); if (s.id === 'turn') this.mark = this.at(4, 7.5);
    if (s.id === 'grab') this.gun(); if (s.id === 'shoot') for (const x of [-2.6, 0, 2.6]) { const p = m.box.spot(y, 7.5, x); m.box.make('dummy', p.at, p.yaw + Math.PI); }
    if (s.id === 'load') for (const g of [y.gun, y.off]) if (g && !g.endless) { g.settle_(); g.ready = 0; g.ammo = 0; g.spare = g.mag * 3; }
    if (s.id === 'fly') { this.air = 0; this.mark = m.box.spot(y, 3.2).at; }
    if (s.id === 'orb') { this.thrown = false; y.nades = ['boom']; } if (s.id === 'end') lessons.done(this);
  }
  /* A rifle, waiting for you in the air at the height of your hands */
  gun() {
    const m = this.m, p = m.box.spot(this.you, vr.on ? 1.05 : 3).at; if (this.rifle && !this.rifle.holder) { const k = m.guns.indexOf(this.rifle); if (k >= 0) m.guns.splice(k, 1); }
    const g = this.rifle = new Gun('Rifle', add(p, [0, vr.on ? 1.12 * vr.size : .62, 0])); g.rot = qmul(qaxis([0, 1, 0], this.you.yaw + (vr.on ? Math.atan2(qrot(vr.head.q, [0, 0, 1])[0], qrot(vr.head.q, [0, 0, 1])[2]) : 0)), qeuler(0, -90, 0)); g.still = true; g.lit = true; m.guns.push(g); m.box.poof(g.pos, 8);
  }
  /* Runs with every frame of the match */
  tend(dt) {
    const y = this.you, m = this.m, s = this.step; this.t += dt; if (!y.alive || y.trying) return; const need = ['grab', 'shoot', 'hold', 'aim', 'load', 'fly'].includes(s.id);
    if (need && !this.armed && !y.stowed && !(y.slung && s.id !== 'grab')) { this.lost += dt; if (this.lost > 5 && !(this.rifle && !this.rifle.holder && this.near(this.rifle.pos, 2.6))) { this.lost = 0; this.gun(); } } else this.lost = 0; // dropped it? Here's another one
    if (this.rifle && this.rifle.still && !this.rifle.holder) this.rifle.rot = qmul(qaxis([0, 1, 0], dt * .5), this.rifle.rot);
    for (const f of m.box.pool.dummy) { if (f.health > 45) f.health = 45; if (f.away) continue; if (!f.alive && !this.down.has(f)) { this.down.add(f); this.downs++; } else if (f.alive) this.down.delete(f); }
    const shot = y.shots > this.shots; this.shots = y.shots; let ok = false;
    if (s.id === 'walk' || s.id === 'turn') ok = this.near(this.mark); else if (s.id === 'jump') ok = this.t > .4 && y.fallSpeed > 1.5; else if (s.id === 'grab') ok = this.armed && this.t > .2;
    else if (s.id === 'shoot') ok = this.downs >= 2; else if (s.id === 'hold') { this.held = vr.braced ? this.held + dt : 0; ok = this.held > .8; } else if (s.id === 'aim') { this.held = y.aiming ? this.held + dt : 0; ok = this.held > .7; }
    else if (s.id === 'load') ok = this.armed && y.gun.ammo > 0 && !y.gun.ready && !y.gun.fed && this.t > .3;
    else if (s.id === 'fly') { if (y.landed && this.near(this.mark, .95) && this.armed && y.gun.ammo > 0 && !y.gun.ready) { if (this.air >= 3) ok = true; else { this.air = 0; y.pos[1] += .1; y.fling([0, 19, 0]); sound('boing', y.pos, .5, 1.2); sound('whoosh', y.pos, 1.1, 1); } } else if (!y.landed && shot) this.air++; if (y.landed && this.air >= 3) ok = true; else if (y.landed && this.t > 1 && y.fallSpeed === 0 && !this.near(this.mark, 14)) this.mark = m.box.spot(y, 3.2).at; }
    else if (s.id === 'orb') { if (m.tricks.flying.some(f => f.owner === y)) this.thrown = true; if (this.thrown) { this.held += dt; ok = this.held > 1.6; } else if (!y.nades.length && !(vr.nade)) { this.held += dt; if (this.held > 1.5) { this.held = 0; y.nades = ['boom']; } } else this.held = 0; }
    else if (s.id === 'pack') { if (app.chart) { this.seen = true; this.held += dt; if (this.held > 9) { if (vr.on) bag.toggle(y); else openChart(false); } } else ok = this.seen; }
    else if (s.id === 'end' && this.t > 6.5) { lessons.leave(); return; }
    if (ok) this.next();
  }
  /* Skip: twice, so that it never happens by accident */
  skip() { if (this.step.id === 'end' || performance.now() - this.asked < 3000) { lessons.leave(); return; } this.asked = performance.now(); sound('click', null, 1, .6); }
  get asking() { return performance.now() - this.asked < 3000; }

  /* The light you walk to: a ring on the ground, a beam above it, and an arrow that bounces */
  scene(out, eye) {
    const p = this.mark, t = app.time; if (!p) return; const gold = [1.5, 1.15, .3], up = .06, n = 26, wide = .85 + .06 * Math.sin(t * 4); let was = null;
    for (let k = 0; k <= n; k++) { const a = k / n * TAU, q = [p[0] + Math.sin(a) * wide, 0, p[2] + Math.cos(a) * wide]; q[1] = Math.max(p[1], height(q[0], q[2])) + up; if (was) out.lines.push({ a: was, b: q, c: gold, a0: .95, a1: .95, w: .07, tube: true }); was = q; }
    this.lit = true; this.m.toys.beam(out, p, 'gun', 9, .9, eye); this.lit = false; out.lights.push({ p: add(p, [0, 1.2, 0]), r: 6, c: [2, 1.5, .4] });
    const y = p[1] + 2.5 + .18 * Math.sin(t * 5), d = sub(p, eye), l = hyp(d[0], d[2]) || 1, r = [d[2] / l, 0, -d[0] / l], tip = [p[0], y - .42, p[2]], top = [p[0], y + .4, p[2]]; for (const [a, b] of [[top, tip], [add(tip, add(mul(r, .3), [0, .32, 0])), tip], [add(tip, add(mul(r, -.3), [0, .32, 0])), tip]]) out.lines.push({ a, b, c: gold, a0: 1, a1: 1, w: .11, tube: true });
  }

  /* ---------------- in a headset: a sign that stays in front of you ---------------- */
  board(you, S, eye, look, dt) {
    const P = this.panel || (this.panel = new Panel(1180, 380, 1.16)), s = this.step, blink = Math.floor(app.time * 2.6) % 2, [side, part] = s.show[0].split(':'), hand = side === 'left' ? 0 : side === 'right' ? 1 : side === 'l' ? 1 - vr.gunHand : vr.gunHand, ask = this.asking;
    P.paint([this.k, blink, hand, ask, this.more].join(), (c, b) => {
      b.plate(0, 0, 1180, 380, 46, 'rgb(20 28 58 / .93)', '#ffd42e'); const pic = !!part, x = pic ? 330 : 60, w = 1180 - x - 50; if (pic) drawPad(c, hand, part, blink);
      this.list.forEach((_, k) => { c.beginPath(); c.arc(x + 8 + k * 30, 336, k === this.k ? 10 : 7, 0, TAU); c.fillStyle = k < this.k ? '#ffd42e' : k === this.k ? '#fff' : '#4a5a94'; c.fill(); });
      b.text(s.t, x, 74, 74, '#ffd42e', 'left', FAT, 700, w); const lines = wrap(c, this.line, `700 44px ${TEXT}`, w); lines.slice(0, 3).forEach((l, k) => b.text(l, x, 150 + k * 52, 44, '#fff', 'left', TEXT, 700, w)); if (this.more && lines.length < 3) b.text(this.more, x, 156 + lines.length * 52, 34, '#c9d6f7', 'left', TEXT, 700, w);
      if (s.id !== 'end') b.text(ask ? 'Press X again to skip' : 'X: skip', 1130, 336, ask ? 34 : 28, ask ? '#ffd42e' : '#c9d6f7', 'right', TEXT, 700, 420);
    });
    const goal = norm(add(norm(flat(look)), [0, clamp(look[1] + .34, -.3, .62), 0])); this.drift = this.drift ? norm(mix3(this.drift, goal, 1 - Math.exp(-3.2 * dt))) : goal; const p = mad(eye, this.drift, 1.75 * vr.size); P.put(p, qlook(sub(p, eye))); S.panels.push(P.scene(1, true));
  }
  /* ---------------- on a normal screen ---------------- */
  hud() {
    const s = this.step; put('lessonT', 'text', s.t); put('lessonP', 'text', this.line); put('lessonM', 'text', this.more); put('lessonM', 'hidden', !this.more); put('lessonGo', 'text', s.id === 'end' ? 'Lobby' : this.asking ? 'Skip it?' : 'Skip');
    if (this.lit !== this.k) { this.lit = this.k; for (const e of document.querySelectorAll('.teach')) e.classList.remove('teach'); const e = s.show[1] && $(s.show[1]); if (e) e.classList.add('teach'); $('lessonDots').replaceChildren(...this.list.map((_, k) => { const i = document.createElement('i'); if (k < this.k) i.className = 'done'; else if (k === this.k) i.className = 'now'; return i; })); }
  }
}
/* Text in lines that fit */
function wrap(c, text, font, w) { c.font = font; const out = ['']; for (const word of text.split(' ')) { const l = out[out.length - 1], t = l ? l + ' ' + word : word; if (l && c.measureText(t).width > w) out.push(word); else out[out.length - 1] = t; } return out; }
/* One controller, with one of its buttons lit up. hand: 0 left, 1 right. part: stick, a, b, grip or trigger */
function drawPad(c, hand, part, blink) {
  const on = p => p === part, hot = blink ? '#ffd42e' : '#fff', fill = (p, col) => { c.fillStyle = on(p) ? hot : col; c.fill(); if (on(p)) { c.lineWidth = 9; c.strokeStyle = 'rgb(255 212 46 / .55)'; c.stroke(); } };
  c.save(); if (hand) c.translate(26, 26); else { c.translate(304, 26); c.scale(-1, 1); } c.lineJoin = 'round'; const letter = (t, x, y) => { c.save(); c.translate(x, y); if (!hand) c.scale(-1, 1); c.font = `700 22px ${TEXT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#141c3a'; c.fillText(t, 0, 1); c.restore(); };
  c.beginPath(); c.roundRect(92, 4, 96, 74, 30); fill('trigger', '#5a6aa6');                                                                    // the trigger, behind the top
  c.save(); c.translate(132, 214); c.rotate(.2); c.beginPath(); c.roundRect(-46, -96, 92, 206, 44); c.fillStyle = '#38457a'; c.fill(); c.restore();                                              // the handle
  c.save(); c.translate(178, 214); c.rotate(.2); c.beginPath(); c.roundRect(-16, -50, 36, 96, 17); fill('grip', '#5a6aa6'); c.restore();                                                         // the grip button, on the side
  c.beginPath(); c.ellipse(142, 96, 88, 66, -.12, 0, TAU); c.fillStyle = '#48589a'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#6474b4'; c.stroke();                                              // the top
  c.beginPath(); c.arc(112, 92, 31, 0, TAU); c.fillStyle = '#2a3564'; c.fill(); c.beginPath(); c.arc(112, 92, 22, 0, TAU); fill('stick', '#8b99cf');
  if (on('stick')) { c.fillStyle = hot; const sideways = hand === 1; for (const a of sideways ? [0, 2] : [0, 1, 2, 3]) { c.save(); c.translate(112, 92); c.rotate(a * Math.PI / 2); c.beginPath(); c.moveTo(56, 0); c.lineTo(40, -11); c.lineTo(40, 11); c.closePath(); c.fill(); c.restore(); } }
  c.beginPath(); c.arc(184, 106, 16, 0, TAU); fill('a', '#c9d6f7'); letter(hand ? 'A' : 'X', 184, 106); c.beginPath(); c.arc(186, 68, 16, 0, TAU); fill('b', '#c9d6f7'); letter(hand ? 'B' : 'Y', 186, 68); c.restore();
  const word = { stick: 'Stick', trigger: 'Trigger', grip: 'Grip', a: 'A', b: 'B' }[part]; if (word) { c.font = `700 32px ${TEXT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd42e'; c.fillText((hand ? 'Right ' : 'Left ') + word.toLowerCase(), 168, 352); }
}

const lessons = {
  key: 'wobbers-taught',
  /* Is this somebody's very first time? */
  get fresh() { try { return !localStorage.getItem(this.key) && !localStorage.getItem('wobbly-tips') && !localStorage.getItem('wobbly-store'); } catch { return false; } },
  get known() { try { return !!localStorage.getItem(this.key); } catch { return true; } },
  mark() { try { localStorage.setItem(this.key, '1'); } catch { /* private window */ } },
  start() { party.lead ? party.leave() : party.stop(); lobby.open(); countIn({ id: 'learn' + Math.random().toString(36).slice(2, 7), seed: 5, mode: 'sandbox', fill: 0, teams: [1], roster: [[net.me || 'me', app.name, 0]], learn: true }); },
  /* The last step: a present, the first time */
  done(L) { if (!this.known) { store.coins += LESSON_GIFT; store.save(); L.paid = true; } this.mark(); sound('win', null, 1, .8); },
  leave() { this.mark(); lobby.open(); }
};
