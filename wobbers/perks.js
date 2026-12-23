'use strict';
/* Runes. You find them glowing all over the island and wear up to three: one on your chest and one on each wrist. Swap them whenever you like.
   Most just work. Three of them wait until you use them (voice.js). Two big ones only come from the pink altars.
   Curses are what you get for falling in the second stage of the underworld. A soul on a stone altar lifts one (souls.js). */
const BLESSINGS = { // big: only from altars. shout: it waits until you use it
  vampire: { name: 'Vampire', tip: 'Hits you land heal you', tint: [2.6, .5, .8] },
  steady:  { name: 'Recoil control', tip: 'Guns barely kick', tint: [.7, 1.5, 2.6] },
  mastery: { name: 'Weapon mastery', tip: 'Reload in half the time', tint: [2.5, 1.3, .35] },
  spray:   { name: 'Spray', tip: 'Extra bullets in every shot', tint: [2.6, .95, .3] },
  jump:    { name: 'Jump', tip: 'Much higher jumps', tint: [1.5, 1.2, 2.7] },
  speed:   { name: 'Speed', tip: 'You run like mad', tint: [2.6, 1.9, .4] },
  air:     { name: 'Air control', tip: 'Steer in the air, and hold jump to glide', tint: [.6, 2.1, 2.5] },
  small:   { name: 'Small', tip: 'Tiny, and hard to hit', tint: [2.4, .9, 2.1] },
  hunt:    { name: 'Hunt', tip: 'See hurt enemies through walls', tint: [2.7, .7, .25] },
  shield:  { name: 'Shield', tip: '50 extra health, once', tint: [.4, 1.2, 2.7] },
  airstrike: { name: 'Airstrike', tip: 'Bombs fall where you point', tint: [2.7, .6, .2], shout: true, cool: 32 },
  dash:    { name: 'Dash', tip: 'Shoots you forward', tint: [1.1, 2.5, .5], shout: true, cool: 7 },
  endless: { name: 'Infinite ammo', tip: 'No reloading for a bit', tint: [2.7, 2.1, .3], shout: true, cool: 30, lasts: 7 },
  beat:    { name: 'On the beat', tip: 'Shoot on the beat: instant bonk', tint: [.6, 1.9, 2.6] },
  skin:    { name: 'Rubber skin', tip: 'Hits hurt less, and you never trip', tint: [.9, 2.4, .9] },
  pockets: { name: 'Deep pockets', tip: 'A free orb every 15 seconds', tint: [2.5, 1.2, .4] },
  mighty:  { name: 'Mighty', tip: 'Your hits do half as much again', tint: [2.8, 1.1, .3], big: true },
  phoenix: { name: 'Phoenix', tip: 'Get bonked, and pop straight back up', tint: [2.8, 1.7, .3], big: true }
};
const CURSES = {
  hop:     { name: 'Constant jumping', tip: 'You can\'t stop hopping' },
  turn:    { name: 'Reversed turning', tip: 'Left is right and right is left' },
  heavy:   { name: 'Heavy', tip: 'Slow, with tiny jumps' },
  misfire: { name: 'Random firing', tip: 'Your gun goes off by itself' },
  butter:  { name: 'Butterfingers', tip: 'Guns slip out of your hands' },
  head:    { name: 'Giant head', tip: 'You\'re very easy to hit' },
  jitter:  { name: 'Jittery hands', tip: 'You can\'t hold still' },
  fragile: { name: 'Fragile', tip: 'Half your health' },
  noheal:  { name: 'No healing', tip: 'Nothing makes you better' },
  fog:     { name: 'Thick fog', tip: 'You can barely see' },
  slip:    { name: 'Slippery shoes', tip: 'Like walking on ice' }
};
const BLESSING_NAMES = Object.keys(BLESSINGS), LOOSE_GIFTS = BLESSING_NAMES.filter(n => !BLESSINGS[n].big), SHOUTS = BLESSING_NAMES.filter(n => BLESSINGS[n].shout), HIGH = [...BLESSING_NAMES.filter(n => BLESSINGS[n].big), 'speed', 'jump', 'shield'], CURSE_NAMES = Object.keys(CURSES);
const RUNE_SPOTS = ['chest', 'left wrist', 'right wrist'], CURSED = ['hop', 'turn', 'heavy', 'misfire', 'butter', 'head', 'jitter', 'fragile', 'noheal', 'fog', 'slip'];
const BEAT = 60 / 112;                                   // seconds between beats
const beatPhase = now => { const t = now / BEAT; return Math.abs(t - Math.round(t)) * BEAT; };
const OVER = { most: 50, again: 90 }, FULL = 100;  // the Shield rune

/* ---------------- what each rune looks like ----------------
   A few strokes each, on a grid from -5 to 5. The stone tablets and the little pictures on the screen are both made from these. */
const ring_ = (a0, a1, r, n) => Array.from({ length: n }, (_, k) => { const a = mix(a0, a1, k / n) * DEG, b = mix(a0, a1, (k + 1) / n) * DEG; return [Math.sin(a) * r, Math.cos(a) * r, Math.sin(b) * r, Math.cos(b) * r]; });
const RUNE_LINES = {
  vampire: [[-4.2, 3, 4.2, 3], [-3, 3, -1.8, -3.4], [-1.8, -3.4, -.6, 3], [.6, 3, 1.8, -3.4], [1.8, -3.4, 3, 3]],
  steady: [[0, 4.2, 0, -1], [-2.2, 1.4, 0, -1], [2.2, 1.4, 0, -1], [-4, -3.6, 4, -3.6]],
  mastery: [...ring_(50, 340, 3.5, 7), [-1.2, 3.3, -3.4, 4.4], [-1.2, 3.3, -2.6, 1.2]],
  spray: [[0, -4.2, -4, 2.8], [0, -4.2, 0, 4.4], [0, -4.2, 4, 2.8]],
  jump: [[0, 4.4, -3.2, 1], [0, 4.4, 3.2, 1], [0, 4.4, 0, -1.8], [-3.4, -4, 3.4, -4]],
  speed: [[-3.8, 3.6, -.3, 0], [-.3, 0, -3.8, -3.6], [.5, 3.6, 4, 0], [4, 0, .5, -3.6]],
  air: [[-4.2, 1.8, -1.2, 3.6], [-1.2, 3.6, 4.2, 2.6], [-4.2, -.8, -.4, .8], [-.4, .8, 3.2, -.2], [-3.4, -3.6, -.4, -2], [-.4, -2, 1.8, -2.8]],
  small: [[-4.2, 4.2, -1, 1], [-1, 1, -3.4, .8], [-1, 1, -.8, 3.4], [4.2, -4.2, 1, -1], [1, -1, 3.4, -.8], [1, -1, .8, -3.4]],
  hunt: [[-4.4, 0, 0, 3.2], [0, 3.2, 4.4, 0], [4.4, 0, 0, -3.2], [0, -3.2, -4.4, 0], [0, 1.1, 0, -1.1], [-1.1, 0, 1.1, 0]],
  shield: [[-3.6, 3.6, 3.6, 3.6], [3.6, 3.6, 3.6, -.4], [3.6, -.4, 0, -4.4], [0, -4.4, -3.6, -.4], [-3.6, -.4, -3.6, 3.6]],
  airstrike: [[0, -4.4, -2.5, -.8], [-2.5, -.8, -1.5, 1.8], [-1.5, 1.8, 1.5, 1.8], [1.5, 1.8, 2.5, -.8], [2.5, -.8, 0, -4.4], [-1.2, 1.8, -2.8, 4.4], [1.2, 1.8, 2.8, 4.4]],
  dash: [[1.8, 4.4, -2.6, -.4], [-2.6, -.4, 1.6, .2], [1.6, .2, -1.8, -4.4]],
  endless: [[0, 0, -2.2, 2], [-2.2, 2, -4.4, 0], [-4.4, 0, -2.2, -2], [-2.2, -2, 0, 0], [0, 0, 2.2, 2], [2.2, 2, 4.4, 0], [4.4, 0, 2.2, -2], [2.2, -2, 0, 0]],
  beat: [[-1.8, -3, -1.8, 3.4], [-1.8, 3.4, 3, 4.4], [3, 4.4, 3, -2], [-3.6, -3.2, -1.8, -3], [1.2, -2.2, 3, -2]],
  skin: [[-3.2, 4.2, 3.2, 2.6], [3.2, 2.6, -3.2, .9], [-3.2, .9, 3.2, -.9], [3.2, -.9, -3.2, -2.6], [-3.2, -2.6, 3.2, -4.2]],
  pockets: [[-3.6, 3.2, -3.6, -2.4], [-3.6, -2.4, 0, -4.4], [0, -4.4, 3.6, -2.4], [3.6, -2.4, 3.6, 3.2], [-3.6, 3.2, 0, .8], [0, .8, 3.6, 3.2]],
  mighty: [[0, 4.4, 0, -4.4], [-3.8, 2.2, 3.8, -2.2], [-3.8, -2.2, 3.8, 2.2]],
  phoenix: [[0, 4.4, 2.8, 0], [2.8, 0, 1.6, -4], [1.6, -4, -1.6, -4], [-1.6, -4, -2.8, 0], [-2.8, 0, -.8, .8], [-.8, .8, 0, 4.4]]
};
const runePath = id => RUNE_LINES[id].map(([a, b, c, d]) => `M${a} ${-b}L${c} ${-d}`).join(''); // for the screen
const runeColor = id => { const t = BLESSINGS[id].tint, m = Math.max(...t); return `rgb(${t.map(v => Math.round(80 + 175 * Math.min(1, v / m))).join(' ')})`; };
/* Draws the sign of a rune on any 2D canvas. s: how wide. */
function drawRune(g, id, x, y, s, col) { g.save(); g.translate(x, y); g.scale(s / 11, s / 11); g.lineWidth = 1.25; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col || runeColor(id); g.beginPath(); for (const [a, b, c, d] of RUNE_LINES[id]) { g.moveTo(a, -b); g.lineTo(c, -d); } g.stroke(); g.restore(); }
Object.assign(PAINT, { orb: [1, 1, 1], orbRing: [1.25, 1.2, 1.1], runeStone: [.2, .19, .27], runeEdge: [.92, .72, .28], juice: [1, .42, .5], juiceTop: [1, .93, .72] });
const RUNE_ART = [['cyl', [0, 0, 0], [.5, .07, .5], 'runeStone', [90, 0, 0]], ['cyl', [0, 0, 0], [.56, .035, .56], 'runeEdge', [90, 0, 0]]]; // the stone tablet, facing along Z
const RUNE_SIGNS = Object.fromEntries(BLESSING_NAMES.map(n => [n, RUNE_LINES[n].map(([a, b, c, d]) => { const k = .041, l = hyp(c - a, d - b) * k; return ['box', [(a + c) / 2 * k, (b + d) / 2 * k, 0], [l + .034, .036, .1], 'orb', [0, 0, Math.atan2(d - b, c - a) / DEG]]; })]));
/* A tablet anywhere in the world: p, q, and how big (1 = half a metre). */
function runeScene(out, id, p, q, s = 1, pulse = 1) { out.solids.push({ mesh: meshes.items.runeStone, m: m4(p, q, s), noShadow: s < .5 }, { mesh: meshes.items['rune_' + id], m: m4(p, q, s), tint: mul(BLESSINGS[id].tint, pulse), noShadow: true }); }

/* Has this person got it? */
const has = (f, gift) => !!f && !!f.gifts && f.gifts.includes(gift);
const cursed = (f, curse) => !!f && !!f.curses && f.curses.includes(curse);
const maxHealth = f => cursed(f, 'fragile') ? FULL / 2 : FULL;
/* How big somebody is: 1, or small. */
const SMALL = .6, sizeOf = f => has(f, 'small') ? SMALL : 1;
const runesOf = f => f.gifts.filter(Boolean);
/* Make somebody better. False if it did nothing. */
function heal(f, n) { if (cursed(f, 'noheal') || f.health >= maxHealth(f)) return false; f.health = Math.min(maxHealth(f), f.health + n); return true; }

/* What a person carries besides guns, for you and for bots. */
function giveKit(f) { Object.assign(f, { gifts: ['', '', ''], curses: [], souls: 0, nades: [], lives: 0, back: 0, trying: null, pocket: 0, hopAt: 0, oops: 5, over: 0, cool: {}, rage: 0, dashing: 0, turnOut: 0, backed: 0, down_: 0, shieldAt: -999 }); }
/* Put on a rune. slot: where, or -1 for the first empty place. Gives back what had to come off, if anything. */
function bless(f, id, match, slot = -1) {
  if (has(f, id)) return ''; if (slot < 0) slot = f.gifts.indexOf(''); if (slot < 0) { do f.turnOut = (f.turnOut + 1) % 3; while (BLESSINGS[f.gifts[f.turnOut]].big && f.gifts.some(g => !BLESSINGS[g].big)); slot = f.turnOut; }
  const old = f.gifts[slot]; f.gifts[slot] = id; if (id === 'shield') { const now = app.match ? app.match.now : 0; if (now > f.shieldAt + OVER.again) { f.over = OVER.most; f.shieldAt = now; } } // (taking it off and putting it on again doesn't fill it up)
  if (f.isPlayer && match) { match.tip(id, `${BLESSINGS[id].name}: ${BLESSINGS[id].tip[0].toLowerCase() + BLESSINGS[id].tip.slice(1)}`, 3.2); sound('bless', null, 1, .8); if (BLESSINGS[id].shout) voice.teach(match); }
  return old;
}
function curseWith(f, id, match) {
  if (!id || cursed(f, id)) return; f.curses.push(id); if (f.curses.length > 3) f.curses.shift(); f.health = Math.min(f.health, maxHealth(f));
  if (f.isPlayer) { if (match.tip('curse', `Cursed: ${CURSES[id].name}. A soul on a stone altar lifts it`, 5)); else match.say(`Cursed: ${CURSES[id].name}`, 2.4); sound('curse', null, 1, .9); }
}
/* One curse fewer. */
function uncurse(f, match) { const id = f.curses.shift(); if (!id) return ''; if (f.isPlayer) { match.say(`${CURSES[id].name} lifted!`, 2); sound('bless', null, 1.1, .8); } return id; }
/* For friends to read: a letter for each rune, one for each curse, how many times you've come back, whether you're out for good, and how many souls you carry. */
const kitCode = f => [f.gifts.map(g => g ? BLESSING_NAMES.indexOf(g).toString(36) : '-').join(''), f.curses.map(c => CURSE_NAMES.indexOf(c).toString(36)).join(''), f.back || 0, f.gone ? 1 : 0, f.souls, (f.rage > (f.match ? f.match.now : 0) ? 1 : 0) + (f.backed > (f.match ? f.match.now : 0) ? 2 : 0) + (f.safe ? 4 : 0)].join('.');
function readKit(f, code) {
  const [g, c, b, out, s, x] = String(code || '').split('.'); f.gifts = [0, 1, 2].map(k => BLESSING_NAMES[parseInt((g || '')[k], 36)] || ''); f.curses = [...(c || '')].map(n => CURSE_NAMES[parseInt(n, 36)]).filter(Boolean).slice(0, 3); f.souls = clamp(Number(s) || 0, 0, SOUL.most);
  const now = f.match ? f.match.now : 0; f.rage = Number(x) & 1 ? now + .5 : 0; f.backed = Number(x) & 2 ? now + .5 : 0; f.safe = !!(Number(x) & 4) && !!(f.match && f.match.box); return { back: Number(b) || 0, out: out === '1' };
}

/* Runs every frame for you: orbs from deep pockets, curses that make you do things, and the drum when shots count double. */
function tendKit(you, match, dt) {
  if (!you.alive) return; const now = match.now, still = you.landed && you.fallSpeed === 0 && you.down <= 0 && !you.ride && !you.climb;
  if (has(you, 'pockets') && match.playing) { you.pocket += dt; if (you.pocket > 15) { you.pocket = 0; if (you.nades.length < 4) { you.nades.push(pick(NADE_LOTTERY)); sound('click', null, 1.5, .5); } } }
  if (cursed(you, 'hop') && still && now > you.hopAt) { you.hopAt = now + .5 + Math.random() * .25; you.fallSpeed = vr.on ? 2.3 : 3.7; if (Math.random() < .3) sound('boing', null, 1.5, .25); if (you.double) you.double.stumble(.35); }
  if (cursed(you, 'misfire') && you.gun && match.playing) { you.oops -= dt; if (you.oops < 0) { if (you.oops < -.4) { you.oops = 2.5 + Math.random() * 5; you.forced = false; } else if (!you.forced) { you.forced = true; for (const g of [you.gun, you.off]) if (g) g.was = false; you.gun.wasBy = [false, false]; } } } else you.forced = false;
  if (cursed(you, 'jitter')) { const k = vr.on ? 0 : dt * .34; you.yaw += (perlin(now * 2.3, 7) * 2 - 1) * k; you.pitch = clamp(you.pitch + (perlin(now * 2.7, 31) * 2 - 1) * k * .8, -1.45, 1.2); }
  if (has(you, 'beat') && you.gun) { const n = Math.floor(now / BEAT); if (n !== you.beatWas) { you.beatWas = n; sound('drum', null, n % 4 ? 1 : 1.12, n % 4 ? .35 : .55); if (vr.on) vr.buzz(25, .3); } }
}
/* Butterfingers: whoops. chance: how likely this time. */
function fumble(f, match, chance) {
  if (!cursed(f, 'butter') || !f.gun || f.gun.bare || Math.random() > chance || f.puppet) return; const g = f.off && Math.random() < .5 ? f.off : f.gun, a = Math.random() * TAU; g.drop([Math.cos(a) * 2.4, 3.4, Math.sin(a) * 2.4]); sound('boing', f.isPlayer ? null : g.pos, 1.4, .5); if (f.isPlayer) match.say('Butterfingers!', 1.6);
}

const AMMO_ART = [['box', [0, .11, 0], [.34, .22, .22], 'ammoBox'], ['box', [0, .225, 0], [.36, .03, .24], 'dark'], ['box', [0, .12, .112], [.2, .1, .01], 'cream'], ...[-.09, -.03, .03, .09].map(x => ['cyl', [x, .27, 0], [.04, .1, .04], 'gold']), ...[-.09, -.03, .03, .09].map(x => ['cone', [x, .34, 0], [.04, .05, .04], 'rust'])];
PAINT.ammoBox = [.3, .62, .3];
/* A glass of fizzy juice, with a straw */
const JUICE_ART = [['cyl', [0, .15, 0], [.17, .3, .17], 'juice'], ['cyl', [0, .31, 0], [.19, .03, .19], 'juiceTop'], ['cyl', [.03, .4, 0], [.022, .26, .022], 'white', [0, 0, -14]], ['ball', [-.05, .34, .03], [.06, .06, .06], 'white'], ['ball', [.03, .335, -.04], [.045, .045, .045], 'white'], ['box', [0, .15, .083], [.09, .028, .012], 'white'], ['box', [0, .15, .083], [.028, .09, .012], 'white']];
const JUICE = 45; // how much good it does
/* Loot that isn't a gun: ammo, orbs, gun parts, juice, runes and souls, bobbing and turning where they lie. */
class Loot {
  constructor(kind, id, pos) { this.kind = kind; this.id = id; this.pos = pos; this.spin = Math.random() * 360; this.gone = false; this.age = 0; this.free = 0; }
  get name() { return this.kind === 'ammo' ? 'Ammo' : this.kind === 'heal' ? 'Fizzy juice' : this.kind === 'soul' ? 'Soul' : this.kind === 'nade' ? NADES[this.id].name : this.kind === 'part' ? PARTS_LIST[this.id].name : BLESSINGS[this.id].name; }
  /* True if you could use it right now, without giving anything up */
  wanted(you) {
    if (this.gone || this.free > 0) return false; const k = this.kind;
    return k === 'ammo' ? carried(you).some(g => !g.endless && g.spare < g.mag * 4) : k === 'nade' ? you.nades.length < 4 : k === 'heal' ? you.health < maxHealth(you) - 1 && !cursed(you, 'noheal') : k === 'soul' ? you.souls < SOUL.most : k === 'part' ? (you.pack ? you.pack.parts.length < Backpack.parts : !!fitOn(you, this.id)) : !has(you, this.id) && you.gifts.includes('');
  }
  /* What you'd have to give up for it, or '' */
  asks(you) { if (this.gone || this.free > 0) return ''; if (this.kind === 'blessing') return has(you, this.id) || you.gifts.includes('') ? '' : you.gifts[you.swapAt || 0]; if (this.kind === 'part' && !you.pack) return swapOn(you, this.id); return ''; }
  /* slot: which rune comes off, when you swap one */
  give(you, match, slot = -1) {
    this.gone = true; const k = this.kind, mine = you.isPlayer;
    if (k === 'ammo') { let n = 0; for (const g of carried(you)) if (!g.endless) { const more = clamp(g.mag * 5 - g.spare, 0, g.mag * 2); g.spare += more; n += more; } sound('PistolReload', you.pos, 1.2, .6); }
    else if (k === 'nade') { you.nades.push(this.id); sound('PistolReload', you.pos, 1.7, .4); if (mine) { match.tip('nade' + this.id, vr.on ? `${this.name}! Hold your free trigger, pull the pin, throw` : `${this.name}: ${NADES[this.id].tip || 'throw it'}`, 3.5); } }
    else if (k === 'heal') { match.mend(you, JUICE); sound('slurp', mine ? null : you.root, 1, .9); }
    else if (k === 'soul') { you.souls = Math.min(SOUL.most, you.souls + 1); sound('soul', mine ? null : you.root, 1 + you.souls * .08, .8); match.souls.stash(you, this.pos); if (mine) { if (you.pack) you.pack.touch(); match.souls.got(you); } }
    else if (k === 'part') { const old = you.pack ? (you.pack.addPart(this.id), '') : clip(you, this.id); if (!mine) sound('RifleReload', you.pos, 1.4, .5); if (mine) { match.tip(this.id, `${this.name}: ${PARTS_LIST[this.id].tip[0].toLowerCase() + PARTS_LIST[this.id].tip.slice(1)}`, 3); buzz(30, .6); } if (old) this.leave(match, old); }
    else { const old = bless(you, this.id, match, slot); if (old) this.leave(match, old); }
  }
  /* What you swapped stays behind in its place. */
  leave(match, id) { const l = new Loot(this.kind, id, [...this.pos]); l.free = 1; match.loot.push(l); }
  update(dt, match) {
    this.age += dt; this.free = Math.max(0, this.free - dt); if (this.hop) { const h = this.hop; h.t = Math.min(1, h.t + dt * 2); this.pos = mix3(h.a, h.b, h.t); this.pos[1] += Math.sin(h.t * Math.PI) * 1.1; if (h.t >= 1) this.hop = null; } if (this.kind !== 'soul') return; const you = match.player; if (this.age > SOUL.life) this.gone = true;
    if (this.v) { this.v[1] -= 6 * dt; for (let a = 0; a < 3; a++) this.pos[a] += this.v[a] * dt; const g = floorAt(this.pos[0], this.pos[2], this.pos[1] + .4); if (this.pos[1] < g) { this.pos[1] = g; this.v = null; } }
    if (you && you.alive && you.souls < SOUL.most && you.landed && this.free <= 0) { const d = sub(add(you.pos, [0, .6, 0]), this.pos), l = len(d); if (l < SOUL.pull) { this.v = null; for (let a = 0; a < 3; a++) this.pos[a] += d[a] / l * (7 - l * 1.4) * dt; } } // souls come to you
  }
  scene(out, time, toys, eye) {
    if (this.kind === 'soul') return match_souls(out, this, time, eye); const M = meshes.items, P = this.pos, y = Math.sin(time * 2 + this.spin) * .06, turn = (this.spin + time * 60) * DEG; toys.beam(out, P, this.kind, this.kind === 'blessing' ? 9 : 6.5, .3, eye, this);
    if (this.kind === 'blessing') { const p = add(P, [0, .28 + y, 0]), q = qaxis([0, 1, 0], turn); runeScene(out, this.id, add(p, [0, .42, 0]), q, 1.15, .85 + .25 * Math.sin(time * 4 + this.spin)); if (render.kind.n) out.dots.push({ p: add(p, [0, .42, 0]), size: 1.5, c: mul(BLESSINGS[this.id].tint, .4), a: .5, glow: 1 }); }
    else { // always the same thing to draw, only turned a little further
      const o = this.shown || (this.shown = { mesh: null, m: new Float32Array(16) }); if (this.kind === 'ammo') { o.mesh = M.ammoBox; upright(o.m, P[0], P[1] + .02, P[2], this.spin * DEG, 1.25); } else if (this.kind === 'heal') { o.mesh = M.juice; upright(o.m, P[0], P[1] + .12 + y, P[2], turn, 1.5); } else { o.mesh = M[this.id]; upright(o.m, P[0], P[1] + .28 + y, P[2], turn, this.kind === 'nade' ? 1.9 : 1.6, this.kind === 'part' ? 18 * DEG : 0); } out.solids.push(o);
    }
  }
}
