'use strict';
/* Your backpack, and the chests that fill it.
   The backpack holds the map, three spare guns, eight attachments and your souls. Open it to put attachments on your guns, take them off again, or swap what's in your hands.
   Tab, M or I on a keyboard, the button in the corner on a phone, and in a headset you reach over your left shoulder. */

const PACK_ART = [ // in the body's own space, so it sits on the chest bone and leans with you
  ['box', [0, 1.215, -.215], [.27, .34, .13], 'canvas'], ['cyl', [0, 1.385, -.215], [.13, .27, .13], 'canvas', [0, 0, 90]], ['box', [0, 1.13, -.292], [.2, .13, .045], 'canvasDark'], ['box', [0, 1.196, -.294], [.21, .025, .052], 'canvas'],
  ...[-1, 1].flatMap(s => [['box', [s * .15, 1.14, -.21], [.04, .17, .1], 'canvasDark'], ['box', [s * .085, 1.31, .118], [.035, .24, .014], 'canvasDark', [s ? -8 : 0, 0, s * -4]], ['box', [s * .1, 1.455, -.04], [.036, .016, .19], 'canvasDark', [4, 0, 0]], ['box', [s * .06, 1.13, -.318], [.018, .03, .008], 'gold']]),
  ['cyl', [0, 1.44, -.23], [.095, .3, .095], 'mustard', [0, 0, 90]], ['cyl', [.151, 1.44, -.23], [.06, .004, .06], 'rust', [0, 0, 90]], ['cyl', [-.151, 1.44, -.23], [.06, .004, .06], 'rust', [0, 0, 90]]
];
const PACK_FLAP = [['box', [0, 1.33, -.288], [.255, .13, .02], 'white', [4, 0, 0]], ['box', [0, 1.39, -.25], [.262, .02, .08], 'white', [-30, 0, 0]]]; // coloured in with your team's colour
PAINT.canvas = [.62, .5, .33]; PAINT.canvasDark = [.42, .31, .2];

/* What you've put away. Everything in here still belongs to you, it just isn't in your hands. */
class Backpack {
  constructor(you) { this.you = you; this.guns = []; this.parts = []; this.stamp = 0; }
  static guns = 3; static parts = 8;
  /* Everything you're carrying, by name: h and o are your hands, b is your back, and 0 to 2 are in the pack */
  get all() { const y = this.you, [h, o] = y.stowed || [y.gun, y.off]; return [['h', h], ['o', o], ['b', y.slung], ...this.guns.map((g, k) => [String(k), g])].filter(([, g]) => g && !g.bare); }
  gun(key) { return (this.all.find(([k]) => k === key) || [])[1] || null; }
  touch() { this.stamp++; }
  /* Takes a gun away from wherever you have it */
  loose(g) {
    const y = this.you; if (y.stowed) y.stow(); if (y.gun === g) { y.gun = y.off; y.off = null; y.recoil = y.recoil2; y.recoil2 = new Recoil(); } else if (y.off === g) y.off = null; if (y.slung === g) y.slung = null; const k = this.guns.indexOf(g); if (k >= 0) this.guns.splice(k, 1); g.packed = false; g.ready = 0; g.left = 0; this.touch();
  }
  addGun(g) { if (!g || g.bare || g.gold && 0 || this.guns.length >= Backpack.guns || this.guns.includes(g)) return false; this.loose(g); g.holder = this.you; g.packed = true; g.lit = false; this.guns.push(g); input.aim = false; sound('RifleReload', null, .7, .5); return true; }
  addPart(id) { if (this.parts.length >= Backpack.parts) return false; this.parts.push(id); this.touch(); sound('click', null, 1.3, .7); return true; }
  /* Put this one in your hand. What you were holding goes in its place. hand: which, in a headset. */
  hold(g, hand) {
    const y = this.you; if (!g || y.gun === g) return; const now = app.match ? app.match.now : 0, back = y.slung === g; this.loose(g); const old = y.gun;
    if (old && old.bare) old.drop([0, 0, 0]); else if (old && !(vr.on && hand !== undefined && hand !== vr.gunHand && y.fits(g))) { if (back && !y.slung) { y.gun = null; y.slung = old; old.ready = 0; } else if (!this.addGun(old)) old.drop([0, 1, 0]); }
    if (y.gun && y.fits(g)) { g.holder = y; if (vr.on) y.off = g; else { y.off = y.gun; y.gun = g; } y.recoil2 = new Recoil(); } else { if (y.gun) { const o = y.gun; if (!this.addGun(o)) o.drop([0, 1, 0]); } g.take(y); if (vr.on && hand !== undefined) vr.gunHand = hand; y.recoil = new Recoil(); }
    g.was = true; g.wasBy = [true, true]; g.next = Math.max(g.next, now + .2); y.unarmed = 0; sound('PistolReload', null, 1.3, .5); this.touch();
  }
  /* Could this attachment go on this gun? */
  suits(id, g) { const P = PARTS_LIST[id]; return !!g && g.can(id) && !(P.on === 'top' && (P.once || P.any) && g.tops.includes(id)) && g[P.on] !== id; }
  /* Snap number k onto a gun. Whatever was there comes back into the pack. */
  fit(k, g) { const id = this.parts[k]; if (!id || !this.suits(id, g)) { sound('Empty', null, 1.2, .4); return false; } this.parts.splice(k, 1); const old = g.snap(id); if (old) this.parts.push(old); this.touch(); sound('RifleReload', null, 1.4, .6); buzz(30, .6); return true; }
  /* Take one off a gun and keep it */
  strip(g, id) { if (!g || this.parts.length >= Backpack.parts) { sound('Empty', null, 1.2, .4); return false; } g.unsnap(id); this.parts.push(id); this.touch(); sound('click', null, 1.5, .8); return true; }
  lay(m, id, p = this.you.pos) { const a = Math.random() * TAU, q = [p[0] + Math.cos(a) * .9, 0, p[2] + Math.sin(a) * .9]; q[1] = floorAt(q[0], q[2], p[1] + .6); const l = new Loot('part', id, q); l.free = 2.5; m.loot.push(l); }
  drop(m, g) { this.loose(g); const y = this.you, f = qrot(qaxis([0, 1, 0], y.yaw), [0, 0, 1]); g.holder = null; g.pos = add(y.pos, [f[0] * .5, 1, f[2] * .5]); g.still = false; g.vel = [f[0] * 3.4, 1.8, f[2] * 3.4]; y.unarmed = m.now; sound('click', null, .8, .6); }
  /* You're out: everything tumbles onto the ground for somebody else. */
  spill(m) { for (const g of [...this.guns]) { this.loose(g); g.holder = null; g.pos = add(this.you.pos, [0, 1, 0]); g.still = false; g.vel = [(Math.random() - .5) * 5, 3, (Math.random() - .5) * 5]; } for (const id of this.parts) this.lay(m, id); this.parts = []; this.touch(); }
}
/* Every gun somebody has with them, wherever it is */
const carried = f => [f.gun, f.off, ...(f.stowed || []), f.slung, ...(f.pack ? f.pack.guns : [])].filter(g => g && !g.bare);

/* The backpack on somebody's back */
function drawPack(f, out) {
  const bones = f.isPlayer && f.third && f.double ? f.double.bones : f.bones; if (!f.human || !bones || !f.alive || !meshes.items.packBody) return; const o = BONE.chest * 16, m = bones.slice(o, o + 16); out.solids.push({ mesh: meshes.items.packBody, m }, { mesh: meshes.items.packFlap, m, tint: f.team });
}

/* ---------------- the backpack, open ----------------
   One set of actions for the page and for the panel in a headset. */
const bag = {
  picked: -1, pictures: {}, key: '', fresh: false,
  get pack() { const y = app.match && app.match.player; return y && y.pack; },
  where: { h: 'In your hand', o: 'Other hand', b: 'On your back' },
  /* what: part, gun, hold, off (take a part off), drop, lay (put a part on the ground), close */
  act(id, hand) {
    const P = this.pack, m = app.match; if (!P) return; const [what, a, b] = id.split(':'), y = m.player; if (!y.alive) return; const g = P.gun(a);
    if (what === 'part') { const k = +a; if (this.picked === k) { this.picked = -1; } else { this.picked = k; const can = P.all.filter(([, g]) => P.suits(P.parts[k], g)); sound('click', null, 1.2, .5); if (can.length === 1) { P.fit(k, can[0][1]); this.picked = -1; } } }
    else if (what === 'gun') { if (this.picked >= 0) { if (P.fit(this.picked, g)) this.picked = -1; } else P.hold(g, hand); }
    else if (what === 'hold') P.hold(g, hand); else if (what === 'off') P.strip(g, b); else if (what === 'drop') P.drop(m, g);
    else if (what === 'lay' && P.parts[+a]) { P.lay(m, P.parts.splice(+a, 1)[0]); this.picked = -1; P.touch(); }
    P.touch();
  },
  /* A small picture of a gun with everything on it, or of one attachment */
  picture(kind, x) {
    const key = kind === 'gun' ? 'gun' + gunCode({ gun: x, off: null }) : kind + x; if (this.pictures[key]) return this.pictures[key]; const c = document.createElement('canvas'), out = { solids: [], skins: [], lines: [], dots: [], panels: [], lights: [], cam: null }; c.width = c.height = 176; this.pictures[key] = c; this.fresh = true;
    if (kind === 'gun') { const long = Math.max(.42, x.tip + .3), rot = qeuler(0, -90, 0), pos = [x.tip * .36, -.04, 0]; out.solids.push({ mesh: meshes.guns[x.type], m: m4(pos, rot), tint: tintOf(x) }); if (x.takes_) gunParts(Object.assign(Object.create(x), { flip: 0 }), out, null, pos, rot); out.cam = { p: [0, .08, -1.9 * long], at: [0, 0, 0], fov: 32 }; }
    else if (kind === 'soul') { const m = m4([0, 0, 0], qeuler(0, 14, -6), 1); out.solids.push({ mesh: meshes.items.soulBody, m, tint: SOUL_TINT, flash: .2 }, { mesh: meshes.items.soulFace, m }); out.cam = { p: [0, .03, 1.02], at: [0, .01, 0], fov: 30 }; }
    else { out.solids.push({ mesh: meshes.items[x], m: m4([0, 0, 0], qeuler(12, -58, 0), 1) }); out.cam = { p: [0, .06, -.72], at: [0, 0, .0], fov: 32 }; }
    render.snapshot(c, { solids: out.solids, skins: [], cam: out.cam }); return c;
  },
  state() { const P = this.pack; return P ? JSON.stringify([this.picked, P.parts, P.you.souls, P.all.map(([k, g]) => [k, g.type, g.nose, g.belly, g.tops, g.ammo, g.spare])]) : ''; },
  partsOf: g => [g.nose, ...g.tops, g.belly].filter(Boolean),

  /* ---------------- on the page ---------------- */
  draw() {
    const P = this.pack, key = this.state(); if (!P || key === this.key) return; this.key = key; const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; }, copy = c => { const d = el('canvas'); d.width = d.height = 176; d.getContext('2d').drawImage(c, 0, 0); return d; }, id = P.parts[this.picked];
    if (id === undefined) this.picked = -1;
    const guns = P.all.map(([k, g]) => {
      const card = el('div', 'bagGun' + (id ? P.suits(id, g) ? ' yes' : ' no' : '')), main = el('button', 'bagMain'), words = el('span'), name = el('b', '', gunName(g)), where = el('small', '', `${this.where[k] || 'In the pack'}${g.endless ? '' : `, ${g.ammo} / ${g.spare}`}`); words.append(name, where); main.append(copy(this.picture('gun', g)), words); main.dataset.act = 'gun:' + k; const d = el('button', 'bagDrop', 'Drop'); d.dataset.act = 'drop:' + k; d.setAttribute('aria-label', 'Drop ' + gunName(g)); const line = el('div', 'bagLine'); line.append(main, d); card.append(line);
      const row = el('div', 'bagOn'); for (const p of this.partsOf(g)) { const b = el('button', '', PARTS_LIST[p].name + ' \u00d7'); b.dataset.act = `off:${k}:${p}`; b.setAttribute('aria-label', 'Take off ' + PARTS_LIST[p].name); row.append(b); } if (row.children.length) card.append(row); return card;
    });
    $('bagGuns').replaceChildren(...(guns.length ? guns : [el('p', '', 'No guns yet. Look for a glowing chest.')]));
    $('bagParts').replaceChildren(...Array.from({ length: Backpack.parts }, (_, k) => { const p = P.parts[k], b = el('button', p ? 'bagPart' + (k === this.picked ? ' on' : '') : 'bagPart none'); if (p) { b.append(copy(this.picture('part', p)), el('span', '', PARTS_LIST[p].name)); b.dataset.act = 'part:' + k; } else b.disabled = true; return b; }));
    { const n = P.you.souls, row = $('bagSouls'); row.replaceChildren(el('b', '', 'Souls'), ...Array.from({ length: SOUL.most }, (_, k) => k < n ? copy(this.picture('soul', '')) : el('i'))); row.setAttribute('aria-label', n ? `${n} of ${SOUL.most} souls` : 'No souls'); }
    put('bagSay', 'text', id ? guns.some(g => g.classList.contains('yes')) ? `Tap a gun to put the ${PARTS_LIST[id].name.toLowerCase()} on` : `The ${PARTS_LIST[id].name.toLowerCase()} doesn't fit any of your guns` : P.parts.length ? 'Tap an attachment to put it on a gun' : 'Attachments you find go in here');
    if (this.fresh) { this.fresh = false; drawScene(); } // the pictures were drawn on the game's own screen
  },
  bind() { $('chart').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { this.act(b.dataset.act); this.draw(); return; } if (e.target === $('chart') || e.target.closest('#bagClose')) openChart(false); }); },

  /* ---------------- in a headset ---------------- */
  panel: null, map: null, at: null, lead: 1,
  toggle(you) { if (app.chart) { app.chart = false; this.at = null; return; } app.chart = true; this.picked = -1; const look = norm(flat(qrot(you.view(), [0, 0, 1]))), eye = you.eye(); this.at = sub(mad(add(eye, [0, -.16, 0]), look, .82), you.pos); this.look = look; this.from = [...you.pos]; sound('RifleReload', null, .9, .4); },
  paint(m) {
    const P = this.pack; if (!this.panel) { this.panel = new Panel(1240, 800, .98); this.map = document.createElement('canvas'); this.map.width = this.map.height = 540; } if (m.now - (this.mapped || -9) > .3 || m.now < this.mapped) { this.mapped = m.now; chart.draw(this.map.getContext('2d'), 540, m, true); }
    const all = P.all, id = P.parts[this.picked]; for (const [, g] of all) this.picture('gun', g); for (const p of P.parts) this.picture('part', p); if (P.you.souls) this.picture('soul', ''); // (made before the panel is painted)
    this.panel.paint(this.state() + vr.hot + this.mapped, (c, b) => {
      b.plate(0, 0, 1240, 800, 50, '#141c3a'); b.plate(12, 12, 1216, 776, 42, '#1b2650'); c.save(); c.beginPath(); c.roundRect(32, 32, 440, 440, 28); c.clip(); c.drawImage(this.map, 32, 32, 440, 440); c.restore(); const hot = s => vr.hot === s;
      b.text(id ? 'Now pick a gun' : 'Backpack', 500, 62, 46, id ? '#ffd42e' : '#fff', 'left', FAT); b.button('close', 1080, 32, 128, 62, 'Close', { size: 30 }); if (!all.length) b.text('No guns yet. Look for a glowing chest.', 500, 160, 30, '#c9d6f7');
      all.slice(0, 6).forEach(([k, g], i) => { const x = 500 + i % 2 * 360, y = 108 + Math.floor(i / 2) * 126, s = 'gun:' + k, ok = id && P.suits(id, g); b.plate(x, y, 348, 116, 22, hot(s) ? '#ffe98f' : id && !ok ? '#7d88a8' : '#dbe7fb', ok ? '#ffd42e' : null); c.drawImage(this.picture('gun', g), 0, 34, 176, 108, x + 5, y + 8, 114, 70); b.text(gunName(g), x + 122, y + 26, 27, '#141c3a', 'left', TEXT, 700, 214); b.text(k === 'b' ? 'Back' : k === 'h' || k === 'o' ? 'Hand' : 'Pack', x + 122, y + 54, 21, '#2a55b8', 'left', TEXT, 700, 100); b.spots.push({ id: s, x, y, w: 348, h: 68 }); this.partsOf(g).slice(0, 5).forEach((p, n) => { const px = x + 120 + n * 44, q = `off:${k}:${p}`; b.plate(px, y + 70, 40, 40, 10, hot(q) ? '#ff8a7d' : '#fff'); c.drawImage(this.picture('part', p), px, y + 70, 40, 40); b.spots.push({ id: q, x: px, y: y + 70, w: 40, h: 40 }); }); });
      b.text('Souls', 938, 516, 34, '#fff', 'right', FAT); for (let k = 0; k < SOUL.most; k++) { const x = 956 + k * 53; b.plate(x, 490, 48, 48, 13, k < P.you.souls ? '#dbe7fb' : '#24305a'); if (k < P.you.souls) c.drawImage(this.picture('soul', ''), x + 3, 493, 42, 42); }
      b.text('Attachments', 32, 516, 34, '#fff', 'left', FAT); for (let k = 0; k < Backpack.parts; k++) { const p = P.parts[k], x = 32 + k * 148, s = 'part:' + k; b.plate(x, 546, 138, 176, 22, !p ? '#24305a' : hot(s) ? '#ffe98f' : '#dbe7fb', p && k === this.picked ? '#ffd42e' : null); if (p) { c.drawImage(this.picture('part', p), x + 9, 550, 120, 120); b.text(PARTS_LIST[p].name, x + 69, 694, 20, '#141c3a', 'center', TEXT, 700, 128); b.spots.push({ id: s, x, y: 546, w: 138, h: 176 }); } }
      b.text(id ? 'Point at a gun and pull the trigger' : 'Point and pull the trigger. Pick an attachment, then a gun. Tap a small one to take it off.', 32, 752, 26, '#c9d6f7', 'left', TEXT, 500, 1170);
    }); this.fresh = false;
  },
  /* Shows it in front of you and lets either hand point at it */
  tend(you, S, at, turn) {
    for (const pad of vr.pads) if (app.chart) pad.hush = true; else if (pad.trigger < .3) pad.hush = false; // no shooting through the panel, nor as you close it
    if (!app.chart || !you.alive || !this.at || len(sub(you.pos, this.from)) > 3) { if (app.chart) { app.chart = false; this.at = null; } return; } const p0 = add(you.pos, this.at), V = vr; if (this.panel) this.panel.put(p0, qlook(this.look)); let shown = null;
    if (this.panel) V.pads.forEach((pad, k) => { const p = at(pad.p), d = qrot(qmul(turn, pad.q), [0, 0, 1]), a = this.panel.aim(p, d); if (pad.trigger > .3 && a) this.lead = k; if (a && (!shown || k === this.lead)) shown = { k, p, d, a }; }); const was = V.hot; V.hot = shown && shown.a.spot ? shown.a.spot.id : null;
    if (shown) { const { k, p, d, a } = shown; S.lines.push({ a: mad(p, d, .06), b: mad(p, d, a.t), c: a.spot ? [1, .83, .18] : [.8, .9, 1], a0: .9, a1: .9, w: .006 }); S.dots.push({ p: mad(p, d, a.t - .01), size: .02, c: [1, 1, 1], a: 1, glow: 0 }); if (V.hot && V.hot !== was) V.tick(k); }
    V.pads.forEach((pad, k) => { const on = pad.trigger > .55, press = on && !pad.pull; pad.pull = on; if (press && shown && shown.k === k && V.hot) { V.tick(k); if (V.hot === 'close') { app.chart = false; this.at = null; } else this.act(V.hot, k); } });
    if (!app.chart) return; this.paint(app.match); this.panel.put(p0, qlook(this.look)); S.panels.push(this.panel.scene());
  }
};

/* ---------------- chests ----------------
   Glowing, humming and very pleased to see you. What's inside is settled when the round starts, so it's the same for all your friends. */
const COFFER = { reach: 1.9, many: 42, apart: 15, hum: 15 };
PAINT.chestWood = [.45, .2, .58]; PAINT.chestDark = [.3, .12, .42]; PAINT.chestIn = [2.4, 1.8, .5];
const CHEST_ART = [['box', [0, .26, 0], [.98, .52, .62], 'chestWood'], ...[-.36, .36].map(x => ['box', [x, .27, 0], [.12, .56, .67], 'gold']), ['box', [0, .04, 0], [1.04, .08, .68], 'gold'], ['box', [0, .5, 0], [1.02, .05, .66], 'gold'], ['box', [0, .51, 0], [.84, .05, .5], 'chestIn'],
  ...[-1, 1].flatMap(s => [['ball', [s * .125, .33, .32], [.21, .21, .1], 'white'], ['ball', [s * .125 + .015, .3, .362], [.09, .09, .05], 'ink']]), ...[-1, 1].map(s => ['ball', [s * .3, .07, .36], [.2, .13, .24], 'gold'])];
const CHEST_LID = [['cyl', [0, .02, .31], [.62, .98, .5], 'chestWood', [0, 0, 90]], ...[-.36, .36].map(x => ['cyl', [x, .02, .31], [.67, .12, .55], 'gold', [0, 0, 90]]), ['box', [0, .02, .31], [1.02, .05, .66], 'gold'], ['box', [0, .0, .645], [.15, .17, .05], 'gold'], ['box', [0, -.015, .672], [.04, .07, .01], 'ink']]; // hinged along its back edge
class Chest {
  constructor(p, yaw, id, fine) { Object.assign(this, { kind: 'chest', pos: [...p], yaw, id, fine, things: [], opened: false, at: 0, free: 0 }); }
  get gone() { return this.opened; }
  wanted() { return !this.opened; }
  give(f, m) { m.chests.open(this, f); }
}
class Chests {
  constructor(m) { this.m = m; this.list = []; this.mine = new Set(); this.next = 0; }
  /* Which loot spots get one: all the best, and some more, well spread out. The rest keep their loose loot. */
  static choose(spots, random) {
    const out = spots.filter(l => l.best), rest = spots.filter(l => !l.best && l.n > 1); for (let k = rest.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [rest[k], rest[j]] = [rest[j], rest[k]]; }
    for (const l of rest) { if (out.length >= COFFER.many) break; if (out.every(o => Math.hypot(o.p[0] - l.p[0], o.p[2] - l.p[2]) > COFFER.apart)) out.push(l); } return new Set(out);
  }
  place(l, random) {
    const c = new Chest(l.p, Math.floor(random() * 4) * 90 + 20, this.list.length, l.best), a = random(), b = random(), d = random(), e = random(), w = random(); pushOut(c.pos, .55, c.pos[1] + .2, c.pos[1] + 1); c.pos[1] = floorAt(c.pos[0], c.pos[2], l.p[1] + .5);
    c.things.push(['gun', l.best || a < .3 ? FINE_GUNS[Math.floor(b * FINE_GUNS.length)] : pick(LOTTERY, () => b)], ['ammo', 'ammo'], ['part', PART_LOTTERY[Math.floor(d * PART_LOTTERY.length)]], e < .55 ? ['heal', 'heal'] : ['nade', NADE_LOTTERY[Math.floor((e - .55) / .45 * NADE_LOTTERY.length)]]); if (w < (l.best ? .3 : .08)) c.things.push(['blessing', LOOSE_GIFTS[Math.floor(random() * LOOSE_GIFTS.length)]]); this.list.push(c);
  }
  near(p) { let best = null, d = COFFER.reach; for (const c of this.list) { if (c.opened || Math.abs(c.pos[1] - p[1]) > 1.4) continue; const l = Math.hypot(c.pos[0] - p[0], c.pos[2] - p[2]); if (l < d) { d = l; best = c; } } return best; }
  /* who: null when a friend opened it */
  open(c, who) {
    if (c.opened) return; const m = this.m, p = c.pos, face = c.yaw * DEG; c.opened = true; c.at = m.now; if (who) this.mine.add(c.id); sound('bless', p, 1.35, 1.2); sound('coin', p, .8, 1); if (who && who.isPlayer) buzz(120, .9);
    c.things.forEach(([kind, id], k) => { const a = face + (k - (c.things.length - 1) / 2) * .52, to = [p[0] + Math.sin(a) * 1.55, 0, p[2] + Math.cos(a) * 1.55]; pushOut(to, .3, p[1] + .3, p[1] + 1); to[1] = floorAt(to[0], to[2], p[1] + .7); if (Math.abs(to[1] - p[1]) > 1.2) { to[0] = p[0]; to[1] = p[1]; to[2] = p[2]; }
      if (kind === 'gun') { const g = new Gun(id, add(p, [Math.sin(a) * .3, .75, Math.cos(a) * .3])); g.vel = [Math.sin(a) * 2.6, 4.6, Math.cos(a) * 2.6]; g.lit = true; m.guns.push(g); } else { const l = new Loot(kind, id, add(p, [0, .5, 0])); l.free = .6; l.hop = { a: [...l.pos], b: to, t: 0 }; m.loot.push(l); } });
    if (m.player && len(sub(m.player.pos, p)) < 60) for (let k = 0; k < 26; k++) { const a = Math.random() * TAU, v = 1 + Math.random() * 3; m.dots.push({ p: add(p, [0, .55, 0]), v: [Math.cos(a) * v, 3 + Math.random() * 4, Math.sin(a) * v], life: .7 + Math.random() * .5, age: 0, size: .09, c: k % 3 ? [1, .85, .35] : [.85, .5, 1], g: 9, glow: 1 }); }
  }
  /* What we've opened, in letters, for friends */
  get news() { return String.fromCharCode(...[...this.mine].map(k => 48 + k)); }
  hear(s) { if (typeof s !== 'string' || s.length > this.list.length) return; for (const ch of s) { const c = this.list[ch.charCodeAt(0) - 48]; if (c) this.open(c, null); } }
  /* You hear one before you see it */
  update() { const m = this.m, y = m.player; if (!y || !y.alive || m.now < this.next) return; this.next = m.now + 1.9; let best = null, d = COFFER.hum; for (const c of this.list) if (!c.opened) { const l = len(sub(c.pos, y.pos)); if (l < d) { d = l; best = c; } } if (best) sound('bless', best.pos, 1.9, .34 * (1 - d / COFFER.hum) + .05); }
  scene(out, eye, ahead) {
    const t = app.time, M = meshes.items; for (const c of this.list) {
      const to = sub(c.pos, eye), far = len(to); if (far > 90 || (far > 6 && dot(to, ahead) < -2)) continue; const since = c.opened ? this.m.now - c.at : 0, jig = c.opened || calm ? 0 : Math.max(0, Math.sin(t * 2.1 + c.id * 1.7) - .82) * 5.5, q = qeuler(0, c.yaw, Math.sin(t * 34) * 4 * jig), p = add(c.pos, [0, jig * .06, 0]);
      const k = c.opened ? Math.min(1, since * 3.2) : 0, lid = c.opened ? 112 * (1 - (1 - k) ** 3) + Math.sin(Math.min(since, 2) * 13) * 9 * Math.exp(-since * 3.4) : 6 * jig, hinge = add(p, qrot(q, [0, .53, -.31])); out.solids.push({ mesh: M.chestBox, m: m4(p, q) }, { mesh: M.chestLid, m: m4(hinge, qmul(q, qaxis([1, 0, 0], -lid * DEG))) });
      if (!c.opened) { this.m.toys.beam(out, c.pos, 'chest', 8, .55, eye); if (far < 40) { out.dots.push({ p: add(p, [0, .5, 0]), size: 2.3 + (calm ? 0 : Math.sin(t * 3 + c.id) * .2), c: [.9, .62, .18], a: .4, glow: 1 }); if (far < 24) out.lights.push({ p: add(p, [0, .9, 0]), r: 6, c: [1.1, .75, .25] }); if (!calm && Math.random() < .12) this.m.dots.push({ p: add(p, [(Math.random() - .5) * 1.1, .3 + Math.random() * .4, (Math.random() - .5) * .8]), v: [0, .7, 0], life: .9, age: 0, size: .06, c: [1, .9, .45], glow: 1 }); } }
    }
  }
}
