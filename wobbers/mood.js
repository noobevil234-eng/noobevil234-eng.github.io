'use strict';
/* The time of day, and the show that goes with it: clouds, lamplight, comic words and slow motion.
   A round starts in the afternoon. The sun sinks as the pillars close in, and the last fights are under the stars, in neon. */
const spin_ = (el, az) => [Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG)]; // up from the horizon and round from north, in degrees
/* at: seconds into the round. The colours are explained in engine.js. */
const HOURS = [
  { at: 0,   el: 46,  az: 132, light: [1.2, 1.08, .88],  up: [.31, .37, .49], down: [.22, .22, .2],  far: [.64, .8, .94],  warm: [.86, .88, .86], top: [.2, .5, .88],    night: 0,   glow: .35, rim: .2, haze: .05 },
  { at: 80,  el: 30,  az: 178, light: [1.34, 1.04, .7],  up: [.33, .37, .5],  down: [.25, .21, .18], far: [.62, .72, .88], warm: [1, .86, .62],   top: [.19, .44, .8],   night: 0,   glow: .45, rim: .3, haze: .12 },
  { at: 150, el: 11,  az: 238, light: [1.5, .8, .42],    up: [.35, .31, .48], down: [.27, .17, .17], far: [.62, .5, .68],  warm: [1, .6, .3],     top: [.22, .26, .6],   night: .06, glow: .7,  rim: .5, haze: .34 },
  { at: 190, el: 3,   az: 256, light: [1.25, .5, .26],   up: [.36, .28, .52], down: [.26, .15, .2],  far: [.5, .34, .58],  warm: [1, .46, .28],   top: [.15, .14, .42],  night: .3,  glow: .9,  rim: .7, haze: .46 },
  { at: 226, el: -4,  az: 268, light: [0, 0, 0],         up: [.38, .3, .66],  down: [.25, .15, .28], far: [.3, .21, .48],  warm: [.92, .34, .4],  top: [.07, .07, .27],  night: .62, glow: 1,   rim: .9, haze: .42 },
  { at: 240, el: -8,  az: 272, light: [0, 0, 0],         up: [.38, .32, .7],  down: [.24, .15, .3],  far: [.24, .17, .43], warm: [.76, .26, .46], top: [.05, .05, .22],  night: .75, glow: 1,   rim: 1, haze: .4 },
  { at: 290, el: -20, az: 280, light: [.5, .6, 1.05],    up: [.3, .32, .66],  down: [.2, .13, .32],  far: [.13, .12, .34], warm: [.42, .14, .52], top: [.018, .025, .12], night: 1,  glow: 1,   rim: 1.15, haze: .3 }
];
/* What time it is when nobody's fighting: the title screen and the lobby are always at sunset. */
const EVENING = { sun: spin_(27, 112), light: [1.42, 1, .7], up: [.4, .37, .52], down: [.27, .2, .19], far: [.6, .5, .7], warm: [1, .6, .36], top: [.22, .27, .62], west: [Math.sin(326 * DEG), Math.cos(326 * DEG)], disc: spin_(5, 316), moon: [0, -1, 0], night: .12, glow: .8, rim: .55, haze: .24 };
function hourAt(t) {
  let k = 1; while (k < HOURS.length - 1 && t > HOURS[k].at) k++; const a = HOURS[k - 1], b = HOURS[k], u = smoothStep(0, 1, invLerp(a.at, b.at, t)), g = key => mix3(a[key], b[key], u), n = key => mix(a[key], b[key], u);
  const el = n('el'), az = n('az'), rise = smoothStep(0, 1, invLerp(232, 300, t)), moon = spin_(mix(-6, 36, rise), 34), moonlit = t > 233; // the sun has gone and the moon takes over
  return { sun: moonlit ? spin_(Math.max(26, mix(-6, 40, rise)), 34) : spin_(Math.max(el, 13), az), light: g('light'), up: g('up'), down: g('down'), far: g('far'), warm: g('warm'), top: g('top'), west: [Math.sin(az * DEG), Math.cos(az * DEG)], disc: spin_(el, az), moon, night: n('night'), glow: n('glow'), rim: n('rim'), haze: n('haze') };
}
/* The neon look is always the middle of the night, with a pink glow on the horizon. */
const NEON_DAY = { ...hourAt(300), far: [.05, .03, .2], warm: [.5, .06, .5], top: [.012, .01, .06], up: [.1, .12, .3], down: [.06, .03, .12], haze: .1 };
/* The light only moves twice a second, so that the edges of shadows don't crawl. */
const mood = {
  key: null, now: DAYLIGHT,
  tend() { const m = app.match, playing = (app.mode === 'play' || app.mode === 'over') && m && !m.demo; const key = playing ? Math.floor(m.hour * 2) : -1; if (key !== this.key) { this.key = key; this.now = playing ? hourAt(key / 2) : EVENING; } return this.now; }
};

/* ---------------- clouds ----------------
   Soft low-poly heaps that drift across. You fly down through them. */
const CLOUDS = []; { const r = seeded(41); for (let k = 0; k < 22; k++) CLOUDS.push({ a: r() * TAU, d: 60 + Math.sqrt(r()) * 420, y: 128 + r() * 70, s: 1 + r() * 1.7, kind: k % 4, turn: r() * 360, v: 1.2 + r() * 1.6 }); }
PAINT.cloud = [1, 1, 1]; const CLOUD_TINT = [1.28, 1.28, 1.29];
const CLOUD_ART = [7, 19, 31, 43].map(n => { const r = seeded(n), list = []; for (let k = 0; k < 7; k++) { const x = (k - 3) * 3.4 + (r() - .5) * 2, w = 9.5 - Math.abs(k - 3) * 1.7 + r() * 2; list.push(['ball', [x, w * .16 + (r() - .5), (r() - .5) * 5], [w, w * .62, w * .86], 'cloud']); } return list; });
function clouds(out, t) {
  for (const c of CLOUDS) { const x = Math.cos(c.a) * c.d + t * c.v, z = Math.sin(c.a) * c.d, X = ((x + 480) % 960 + 960) % 960 - 480, edge = sat((480 - Math.abs(X)) / 60); if (edge > .02) out.solids.push({ mesh: meshes.items['cloud' + c.kind], m: m4([X, c.y, z], qaxis([0, 1, 0], c.turn * DEG), c.s * edge), tint: CLOUD_TINT, flash: .3 * (1 - render.day.night), noShadow: true }); }
}

/* ---------------- lights ----------------
   Real ones that brighten what's round them. They fade by themselves. */
class Lamps {
  constructor() { this.list = []; }
  /* c: colour and strength. life: seconds. */
  flash(p, c, r, life) { if (this.list.length > 24) this.list.shift(); this.list.push({ p: [...p], c, r, life, age: 0 }); }
  update(dt) { if (!this.list.length) return; for (const l of this.list) l.age += dt; this.list = this.list.filter(l => l.age < l.life); }
  scene(out) { for (const l of this.list) { const k = 1 - l.age / l.life; out.lights.push({ p: l.p, r: l.r, c: mul(l.c, k * k) }); } }
}

/* ---------------- comic words ----------------
   Drawn once each, then stuck into the world like cardboard signs. */
const WORDS = {
  bonk: { list: ['BONK!', 'BOP!', 'DOINK!'], a: '#ffd42e', b: '#ff7a1a' }, pow: { list: ['POW!', 'WHAM!', 'BIFF!'], a: '#ff4d3d', b: '#b3121f' }, boom: { list: ['BOOM!', 'KABOOM!'], a: '#ff9d1f', b: '#e02b1c' },
  crash: { list: ['CRASH!', 'SMASH!'], a: '#ffe9a8', b: '#c98a2b' }, splat: { list: ['SPLAT!', 'SQUISH!'], a: '#b7f34d', b: '#3f9c1a' }, boing: { list: ['BOING!', 'WHEEE!'], a: '#66e6ff', b: '#1f5eea' }, stomp: { list: ['STOMP!', 'THUD!'], a: '#d59bff', b: '#6a35c9' }, dance: { list: ['BOOGIE!', 'GROOVY!'], a: '#ff7ad9', b: '#7a2bff' }, slap: { list: ['SLAP!', 'SMACK!'], a: '#ffb199', b: '#d6431f' }, honk: { list: ['HONK!', 'BEEP!'], a: '#ff8fb4', b: '#d61f6a' }, clang: { list: ['CLANG!', 'BONG!'], a: '#dfe6f5', b: '#7d879c' }, slash: { list: ['SLASH!', 'SHING!'], a: '#c9f1ff', b: '#3b7fd1' }, yoink: { list: ['YOINK!', 'OOPS!'], a: '#ffe25c', b: '#e07a1f' }, free: { list: ['LIFTED!', 'PHEW!'], a: '#a8f0ff', b: '#2a9bd6' }, splash: { list: ['SPLOOSH!'], a: '#9fe8ff', b: '#1477c9' }
};
const LOUD_WORDS = new Set(['boom', 'pow', 'bonk', 'splat', 'slap']); // the only comic words that still pop up
const words = {
  made: {},
  picture(text, a, b) { // a jagged burst with fat letters on it
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'), r = seeded(text.length * 77 + text.charCodeAt(0)), n = 15; g.translate(256, 160);
    const burst = (k, col) => { const q = seeded(text.charCodeAt(1) * 31); g.beginPath(); for (let i = 0; i < n * 2; i++) { const t = i / (n * 2) * TAU, d = (i % 2 ? .66 : .92 + q() * .12) * k; g.lineTo(Math.cos(t) * 246 * d, Math.sin(t) * 150 * d); } g.closePath(); g.fillStyle = col; g.fill(); };
    burst(1.02, '#141c3a'); burst(.92, '#fff'); burst(.82, a); g.save(); g.globalAlpha = .28; g.beginPath(); for (let y = -120; y < 120; y += 17) for (let x = -200; x < 200; x += 17) { const k = 1 - hyp(x / 200, y / 120); if (k > .08) { g.moveTo(x + 6 * k, y); g.arc(x + (y / 17 & 1) * 8, y, 7 * k, 0, TAU); } } g.fillStyle = b; g.fill(); g.restore(); // printed dots
    g.rotate(-.09); const size = Math.min(138, 640 / text.length * 1.12); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let x = 0; g.font = `400 ${size}px 'Bagel Fat One','Arial Black','Fira Sans Black',system-ui,sans-serif`; const wide = [...text].map(t => g.measureText(t).width * .97), all = wide.reduce((p, q) => p + q, 0); x = -all / 2;
    [...text].forEach((t, k) => { const X = x + wide[k] / 2, y = (k % 2 ? 7 : -7), s = (r() - .5) * .16; x += wide[k]; g.save(); g.translate(X, y); g.rotate(s); g.lineWidth = size * .24; g.strokeStyle = '#141c3a'; g.strokeText(t, 0, 5); g.fillStyle = '#141c3a'; g.fillText(t, 5, 9); g.fillStyle = b; g.fillText(t, 0, 4); g.fillStyle = '#fff'; g.fillText(t, 0, 0); g.restore(); }); return c;
  },
  tex(kind, n) { const w = WORDS[kind], k = kind + n; return this.made[k] || (this.made[k] = render.texture(this.picture(w.list[n], w.a, w.b))); },
  /* A speech bubble with whatever somebody just shouted in it */
  bubble(text, tint) {
    const k = 'say:' + text + tint; if (this.made[k]) return this.made[k]; const old = Object.keys(this.made).filter(q => q.startsWith('say:')); if (old.length > 11) { render.gl.deleteTexture(this.made[old[0]]); delete this.made[old[0]]; }
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'), m = Math.max(...tint), col = `rgb(${tint.map(v => Math.round(40 + 185 * v / m)).join(' ')})`, r = seeded(text.length * 31 + text.charCodeAt(0)); g.lineJoin = 'round';
    g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, d = i % 2 ? 1 : .9 + r() * .05; g.lineTo(256 + Math.cos(a) * 238 * d, 128 + Math.sin(a) * 112 * d); } g.closePath(); g.moveTo(206, 214); g.lineTo(236, 306); g.lineTo(290, 212); g.closePath(); g.lineWidth = 26; g.strokeStyle = '#141c3a'; g.stroke(); g.lineWidth = 10; g.strokeStyle = col; g.stroke(); g.fillStyle = '#fff'; g.fill();
    const words_ = text.split(' '), rows = text.length > 9 && words_.length > 1 ? (() => { let best = null; for (let n = 1; n < words_.length; n++) { const a = words_.slice(0, n).join(' '), b = words_.slice(n).join(' '), l = Math.max(a.length, b.length); if (!best || l < best.l) best = { l, r: [a, b] }; } return best.r; })() : [text], FAT_ = "'Bagel Fat One','Arial Black','Fira Sans Black',system-ui,sans-serif"; let size = rows.length > 1 ? 82 : 104; g.font = `400 ${size}px ${FAT_}`; const wide = Math.max(...rows.map(t => g.measureText(t).width)); if (wide > 392) size *= 392 / wide; g.font = `400 ${size}px ${FAT_}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((t, n) => { const y = 128 + (n - (rows.length - 1) / 2) * size * .98; g.lineWidth = size * .2; g.strokeStyle = '#141c3a'; g.strokeText(t, 256, y); g.fillStyle = col; g.fillText(t, 256, y); }); return this.made[k] = render.texture(c);
  },
  /* A number that pops off whoever you hit. look: how it's coloured. The last few dozen are kept, since the same ones keep coming up. */
  number(text, look, heart) {
    const k = look + text, had = this.sums.get(k); if (had) { this.sums.delete(k); this.sums.set(k, had); return had; } if (this.sums.size > 47) { const [old, tex] = this.sums.entries().next().value; render.gl.deleteTexture(tex); this.sums.delete(old); }
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.font = "400 74px 'Bagel Fat One','Arial Black','Fira Sans Black',system-ui,sans-serif"; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const w = g.measureText(text).width, all = w + (heart ? 66 : 0), k_ = Math.min(1, 232 / all); g.translate(128 - all * k_ / 2, 50); g.scale(k_, k_);
    if (heart) { g.beginPath(); g.moveTo(29, 27); g.bezierCurveTo(-14, -4, 4, -40, 29, -17); g.bezierCurveTo(54, -40, 72, -4, 29, 27); g.closePath(); g.lineWidth = 15; g.strokeStyle = '#141c3a'; g.stroke(); g.fillStyle = look; g.fill(); g.translate(66, 0); } g.lineWidth = 17; g.strokeStyle = '#141c3a'; g.strokeText(text, 0, 0); g.fillStyle = look; g.fillText(text, 0, 0); const t = render.texture(c); this.sums.set(k, t); return t;
  }, sums: new Map(),
  forget() { this.made = {}; this.sums = new Map(); },
  /* All drawn while the countdown runs, so the first one doesn't hold things up. */
  ready() { for (const k in WORDS) WORDS[k].list.forEach((_, n) => this.tex(k, n)); }
};

/* What a match shows off with: words, slow motion, streaks. */
class Show {
  constructor(match) { this.m = match; this.signs = []; this.sums = []; this.lamps = new Lamps(); this.slow = 0; this.slowTo = 1; this.last = {}; this.streak = 0; this.streakEnd = 0; this.freeze = 0; }
  /* A word at a spot. big: how much it matters. The same kind can't pile up. */
  word(kind, p, big = 1) { if (!LOUD_WORDS.has(kind)) return;
    const m = this.m, you = m.player; if (m.demo && kind !== 'bonk' && kind !== 'boom') return; const now = m.now; if (now - (this.last[kind] === undefined ? -9 : this.last[kind]) < (big > 1.5 ? .1 : .35)) return; const eye = you ? you.eye() : app.look || p; if (len(sub(p, eye)) > 90 * big) return; this.last[kind] = now;
    if (this.signs.length > 6) this.signs.shift(); this.signs.push({ kind, n: Math.floor(Math.random() * WORDS[kind].list.length), p: [...p], age: 0, life: .75 + big * .2, big, roll: (Math.random() - .5) * 26, drift: (Math.random() - .5) * .6 });
  }
  /* What the analyzers under your gun say. kind: 'hurt' (a new number for every hit) or 'left' (one for each person, kept up to date) */
  tally(kind, f, n, h, heals, share = 1) {
    const old = this.sums.find(s => s.kind === kind && s.f === f && (kind === 'left' || (s.pull === h.pull && h.pull && s.age < .5))); if (old) { old.n = kind === 'left' ? n : old.n + n; old.share = share; old.age = Math.min(old.age, .12); old.p = [...h.at]; old.head = old.head || h.part === 0; return; }
    if (this.sums.length > 14) this.sums.shift(); this.sums.push({ kind, f, n, share, heals, head: h.part === 0 && !heals, pull: h.pull, p: [...h.at], age: 0, side: (this.sums.length % 2 ? 1 : -1) * (.12 + Math.random() * .22) });
  }
  /* Slow the world down for a moment. Not when friends are playing: everyone's clock has to agree. */
  slowly(seconds, to = .22) { if (this.m.online || calm) return; this.slow = Math.max(this.slow, seconds); this.slowTo = to; if (!vr.on) render.punch = Math.max(render.punch, 1); }
  /* How fast time runs this frame. dt is real time. */
  pace(dt) { return this.beat_(dt) * (this.m.box ? this.m.box.pace : 1); }
  beat_(dt) { if (this.freeze > 0) { this.freeze -= dt; return .02; } this.slow = Math.max(0, this.slow - dt); this.k = mix(this.k === undefined ? 1 : this.k, this.slow > 0 ? this.slowTo : 1, 1 - Math.exp(-(this.slow > 0 ? 30 : 9) * dt)); return this.k > .985 ? 1 : this.k; }
  /* You got somebody. */
  scored() {
    const m = this.m; this.streak = m.now < this.streakEnd ? this.streak + 1 : 1; this.streakEnd = m.now + 7; const n = this.streak; if (n > 1) { sound('coin', null, 1 + n * .12, .7); }
  }
  update(dt) { this.lamps.update(dt); for (const s of this.signs) s.age += dt; this.signs = this.signs.filter(s => s.age < s.life); for (const s of this.sums) s.age += dt; this.sums = this.sums.filter(s => s.age < (s.kind === 'left' ? 1.5 : .95)); }
  scene(out, eye, up = [0, 1, 0]) {
    this.lamps.scene(out); for (const s of this.sums) { const left = s.kind === 'left', life = left ? 1.5 : .95, t = s.age / life, who = left && s.f.alive ? add(s.f.big ? s.f.head() : s.f.root || s.p, [0, s.f.big ? 1 : .95, 0]) : s.p, look = left ? s.share > .6 ? '#5dff8f' : s.share > .3 ? '#ffd42e' : '#ff6a5a' : s.heals ? '#5dff8f' : s.head ? '#ffd42e' : '#ffffff', tex = words.number((s.heals && !left ? '+' : '') + Math.max(left && s.n > 0 ? 1 : 0, Math.round(s.n)), look, left), d = len(sub(who, eye)), pop = s.age < .09 ? .5 + s.age / .09 * .8 : s.age < .18 ? mix(1.3, 1, (s.age - .09) / .09) : 1, size = Math.max(.08, d * (out.cam ? 2 * Math.tan(out.cam.fov * DEG / 2) / ($('view').clientHeight || 700) * (left ? 62 : 70) : .1)) * pop * (s.head ? 1.3 : 1), f = norm(sub(who, eye)), r_ = norm(cross(up, f)), p = add(add(who, mul(r_, left ? 0 : s.side * size * 1.5)), mul(up, size * (left ? .3 : .3 + t * 1.1))), m = m4(p, qlook(f, up)); for (let k = 0; k < 3; k++) { m[k] *= size * 1.35; m[4 + k] *= size * .506; } out.panels.push({ tex, m, a: t > .7 ? (1 - t) / .3 : 1, top: d < 60 }); }
    for (const s of this.signs) {
      if (s.who) { const w = s.who, you = w.isPlayer; s.p = you ? (w.third && w.double && !w.scoped ? add(w.double.head(), qrot(w.view(), [screen_.tall ? .4 : .9, -.02, 0])) : add(w.eye(), qrot(w.view(), vr.on ? [.62, .1, 1.7] : [0, .2, 1.7]))) : add(w.head(), [0, .3, 0]); }
      const t = s.age / s.life, d = len(sub(s.p, eye)), pop = s.age < .1 ? s.age / .1 * 1.35 : s.age < .2 ? mix(1.35, 1, (s.age - .1) / .1) : 1, size = (s.who && s.who.isPlayer ? (screen_.tall ? .33 : .37) : clamp(d * .13, .55, 9)) * pop * (.75 + s.big * .25) * (t > .8 ? 1 - (t - .8) * 3 : 1), p = add(s.p, [0, s.who ? .1 + size * .78 : .35 + size * .25 + s.age * .7, 0]), f = norm(sub(p, eye)), m = m4(p, qmul(qlook(f, up), qeuler(0, 0, s.roll + (calm ? 0 : Math.sin(s.age * 38) * 9 * Math.max(0, 1 - s.age * 3)))));
      for (let k = 0; k < 3; k++) { m[k] *= size * 1.6; m[4 + k] *= size; } out.panels.push({ tex: s.text ? words.bubble(s.text, s.tint) : words.tex(s.kind, s.n), m, a: t > .85 ? (1 - t) / .15 : 1, top: d < 40 });
    }
  }
}
