'use strict';
/* Playing in a headset, straight from its browser. The headset tells us where your head and both controllers are;
   the body in body.js is hung between them, so your hands are the wobbler's hands.
   Left stick walks, right stick turns, A jumps. Grip picks things up: guns, runes, gun parts, a wheel, a cable, or any wall you'd like to climb.
   Runes go on your chest and wrists, parts snap onto your gun. Souls go straight into your backpack: squeeze your grip over a stone altar's bowl and one drops in.
   Trigger shoots. Your free hand's trigger takes out an orb: pull the pin with the other hand (or your teeth), then throw.
   Reloading: take a full magazine from your belt and push it in, and the old one pops out by itself (B or Y drops it too, or pull it out by hand). Pull the slide if the gun ran dry.
   Shotguns take shells, revolvers a ring of six, rockets go in the front. Press B or Y again and the gun does the rest by itself. X uses a rune that's ready, and so does tapping it. Pressing the right stick flips the switch on your gun. */
const fromXR = t => ({ p: [t.position.x, t.position.y, -t.position.z], q: [-t.orientation.x, -t.orientation.y, t.orientation.z, t.orientation.w] }); // WebXR's axes to ours
const t_ = () => app.time, dt_ = () => clamp(vr.step_ || .014, .002, .04); // for things that happen a little every frame
const FAT = "'Bagel Fat One','Arial Black','Fira Sans Black',system-ui,sans-serif", TEXT = "Rubik,'Fira Sans',system-ui,sans-serif";

/* A flat picture in the world with buttons on it. */
class Panel {
  constructor(w, h, metres) { this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.g = this.c.getContext('2d'); this.w = metres; this.h = metres * h / w; this.spots = []; this.key = null; this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; }
  put(p, q) { this.p = p; this.q = q; }
  /* Redraws only when "key" has changed. */
  paint(key, draw) { if (key === this.key) return; this.key = key; this.spots = []; this.g.clearRect(0, 0, this.c.width, this.c.height); draw(this.g, this); this.tex = render.texture(this.c, this.tex); }
  scene(a = 1, top = false) { const m = m4(this.p, this.q); for (let k = 0; k < 3; k++) { m[k] *= this.w; m[4 + k] *= this.h; } return { tex: this.tex, m, a, top }; }
  /* Where a pointing line lands on it, in picture coordinates */
  aim(o, d) { const n = qrot(this.q, [0, 0, 1]), s = dot(d, n); if (s < .05) return null; const t = dot(sub(this.p, o), n) / s; if (t < 0 || t > 12) return null; const at = sub(mad(o, d, t), this.p), x = (dot(at, qrot(this.q, [1, 0, 0])) / this.w + .5) * this.c.width, y = (.5 - dot(at, qrot(this.q, [0, 1, 0])) / this.h) * this.c.height; return x < 0 || y < 0 || x > this.c.width || y > this.c.height ? null : { x, y, t, spot: this.spots.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null }; }
  plate(x, y, w, h, r, fill, line) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = 8; g.strokeStyle = line; g.stroke(); } }
  text(s, x, y, size, col = '#fff', align = 'left', font = TEXT, weight = 700, most) { const g = this.g; g.font = `${font === FAT ? 400 : weight} ${size}px ${font}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, most); }
  button(id, x, y, w, h, label, { fill = '#24305a', ink = '#fff', size = 40, font = TEXT, on = false, off = false, act } = {}) { const hot = vr.hot === id && !off; this.plate(x, y, w, h, 26, off ? '#39425f' : hot ? '#ffd42e' : on ? '#1f5eea' : fill); this.text(label, x + w / 2, y + h / 2 + 2, size, off ? '#9aa3bd' : hot ? '#141c3a' : ink, 'center', font, 700, w - 24); if (!off) this.spots.push({ id, x, y, w, h, act }); }
}

const vr = {
  on: false, session: null, space: null, last: 0, head: { p: [0, 1.6, 0], q: [0, 0, 0, 1] }, lift: 0, stand: 1.5, size: .95, was: null, hot: null, gunHand: 1, braced: false, items: [null, null], me: null, turned: false, page: 'squad',
  pads: [-1, 1].map(s => ({ p: [s * .25, 1.1, .3], q: [0, 0, 0, 1], v: [0, 0, 0], trigger: 0, grip: 0, x: 0, y: 0, b: [], held: false, pull: false, seen: false })),

  async find() {
    const ask = async () => { let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { /* no headset here */ } $('vr').hidden = $('vr2').hidden = !ok; this.can = ok; if (ok) setTimeout(() => { try { render.twice(); for (const k of [looks.key, ...LOOK_NAMES]) render.begin(k, render.eyeSet); } catch { /* it will try again when you go in */ } }, 1500); }; // the headset's own shaders, both looks, ready in good time
    await ask(); try { navigator.xr && navigator.xr.addEventListener('devicechange', ask); } catch { /* fine */ }
  },
  async enter() {
    if (this.on || this.busy) return; this.busy = true;
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }), gl = render.gl;
      if (gl.makeXRCompatible) await gl.makeXRCompatible();
      try { if (s.supportedFrameRates && [...s.supportedFrameRates].includes(72)) s.updateTargetFrameRate(72); } catch { /* the headset picks */ }
      this.flat = render.level; render.level = 3; render.vr = this.step(); this.begin(); render.twice(); render.setLook(looks.key); this.session = s; this.fit(); this.space = await s.requestReferenceSpace('local-floor'); s.addEventListener('end', () => this.leave());
      Object.assign(this, { on: true, last: 0, was: null, lift: 0, stand: 1.5, warm: 0, me: new Player(), twin: new Body(), board: new Panel(1100, 800, 2), wrist: new Panel(320, 132, .17), shout: new Panel(1024, 256, 1.1), ammo: new Panel(160, 80, .07), ammo2: new Panel(160, 80, .07), blinkers: new Panel(512, 512, 7.8), nade: null, items: [null, null], mid: null, hurt: new Panel(256, 256, 3.3) }); // (these two are far wider than you can see, or you'd see where they end)
      this.hurt.paint('x', g => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 43); r.addColorStop(0, 'rgb(224 43 28 / 0)'); r.addColorStop(1, 'rgb(224 43 28 / .9)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
      this.blinkers.paint('x', g => { const r = g.createRadialGradient(256, 256, 31, 256, 256, 86); r.addColorStop(0, 'rgb(16 8 40 / 0)'); r.addColorStop(.55, 'rgb(16 8 40 / .96)'); r.addColorStop(1, 'rgb(16 8 40 / 1)'); g.fillStyle = r; g.fillRect(0, 0, 512, 512); }); // for the fast tunnel: less at the edges is easier on the stomach
      document.body.dataset.vr = ''; if (app.mode === 'title' || app.mode === 'over') lobby.open(); else if (app.mode === 'store') lobby.back(); this.settle(); this.loop = (t, f) => this.frame(t, f); s.requestAnimationFrame(this.loop);
    } catch (e) { console.warn('VR did not start', e); put('status', 'text', 'The headset didn\'t start. Try again.'); }
    this.busy = false;
  },
  leave() { grips.reset(); render.vr = 0; render.unpair(); render.level = this.flat === undefined ? 3 : this.flat; render.setLook(looks.key); looks.label(); this.on = false; this.session = null; net.set({ b: null }); this.braced = false; delete document.body.dataset.vr; input.fire = false; last = performance.now(); if (app.match && app.match.player) app.match.player.body.reset(); },
  buzz(ms, strong) { for (const k of this.braced ? [0, 1] : [this.gunHand]) this.pulse(k, ms, strong); },
  pulse(k, ms, strong) { try { const a = this.pads[k].gamepad; if (a.hapticActuators && a.hapticActuators[0]) a.hapticActuators[0].pulse(clamp(strong, 0, 1), ms); } catch { /* no rumble */ } },

  /* Puts you on your spot: on the stage in the lobby, or wherever the match drops you, facing forward. */
  settle() {
    grips.reset(); this.items = [null, null]; this.nade = null; for (const p of this.pads) p.wheel = null; this.was = null; this.braced = false; this.mid = [...this.head.p]; const spin = Math.atan2(qrot(this.head.q, [0, 0, 1])[0], qrot(this.head.q, [0, 0, 1])[2]);
    if (app.mode === 'lobby' || app.mode === 'title' || app.mode === 'over' || app.mode === 'store') { const { out } = lobby.axes(), y = this.me; y.pos = mad(STAGE, out, 1.25); y.pos[1] = STAGE[1] + .02; y.vel = [0, 0, 0]; y.landed = true; y.fallSpeed = 0; y.gun = null; y.yaw = Math.atan2(-out[0], -out[2]) - spin; y.body.reset(); this.page = 'squad'; }
    else if (app.match && app.match.player) app.match.player.yaw = -spin;
  },
  /* Where your squad stands, so you can see them all from your spot */
  seats(k) { const { out, side } = lobby.axes(), [a, b] = [[0, 2.9], [-1.75, .55], [1.85, .35], [2.35, 1.75]][k] || [0, 0], p = add(add(STAGE, mul(side, a)), mul(out, b)); p[1] = STAGE[1]; return p; },

  /* ---------------- reading the headset ---------------- */
  track(f, dt) {
    const pose = f.getViewerPose(this.space); if (pose) { const h = fromXR(pose.transform); this.warm += dt; if (this.warm > .4 && this.warm < 1.2 && h.p[1] < 1.25) this.lift = 1.62 - h.p[1]; h.p[1] += this.lift; this.head = h; if (h.p[1] > this.stand) this.stand += (Math.min(h.p[1], 2.05) - this.stand) * Math.min(1, dt * 3); this.size = clamp(this.stand / 1.643, .85, 1.2); }
    for (const pad of this.pads) pad.seen = false;
    for (const s of f.session.inputSources) {
      const k = s.handedness === 'left' ? 0 : s.handedness === 'right' ? 1 : -1; if (k < 0) continue; const pad = this.pads[k], grip = f.getPose(s.gripSpace || s.targetRaySpace, this.space), ray = f.getPose(s.targetRaySpace, this.space);
      if (grip && ray) { const p = fromXR(grip.transform).p; p[1] += this.lift; pad.v = mix3(pad.v, mul(sub(p, pad.p), 1 / Math.max(dt, .005)), .4); pad.p = p; pad.q = fromXR(ray.transform).q; pad.seen = true; }
      const g = pad.gamepad = s.gamepad; if (!g) continue; const v = i => g.buttons[i] ? g.buttons[i].value : 0, dead = x => Math.abs(x || 0) < .16 ? 0 : x;
      pad.trigger = v(0); pad.grip = v(1); pad.x = dead(g.axes[2]); pad.y = dead(g.axes[3]); pad.b = [0, 1, 2, 3, 4, 5].map(i => !!(g.buttons[i] && g.buttons[i].pressed));
    }
    return pose;
  },
  /* Hopping in: whichever way you look is now the front, and wherever your head is, is the middle of the seat. */
  sit(you, yaw) { const q = this.head.q, f = qrot(q, [0, 0, 1]), a = Math.abs(f[1]) > .85 ? mul(qrot(q, [0, 1, 0]), -Math.sign(f[1])) : f; you.yaw = yaw - Math.atan2(a[0], a[2]); this.chair = [...this.head.p]; },
  /* How far your head is from there, in the world. Lean about as much as you like. If you sit down on another chair, that slowly becomes the middle. */
  sway(you, dt, c = this.chair || (this.chair = [...this.head.p])) {
    const h = this.head.p, z = sizeOf(you), d = sub(h, c), l = hyp(d[0], d[2]); if (l > .5) { const k = 1 - .5 / l; c[0] += d[0] * k; c[2] += d[2] * k; } if (Math.abs(d[1]) > .45) c[1] += d[1] - Math.sign(d[1]) * .45;
    if (hyp(l, d[1]) > .16) for (let a = 0; a < 3; a++) c[a] += (h[a] - c[a]) * Math.min(1, dt * .14); const o = qrot(qaxis([0, 1, 0], you.yaw), [(h[0] - c[0]) * z, 0, (h[2] - c[2]) * z]); o[1] = (h[1] - c[1]) * z; return o;
  },
  /* From the real room to the game world. */
  place(you) { const z = you.gifts ? sizeOf(you) : 1, turn = qaxis([0, 1, 0], you.yaw), o = sub(you.pos, qrot(turn, [this.head.p[0] * z, 0, this.head.p[2] * z])); return { turn, o, z, at: p => add(o, qrot(turn, mul(p, z))) }; }, // small people have small arms
  /* Sticks, plus the steps you really take across the room. */
  walk(you) {
    const [l, r] = this.pads; input.moveX = l.x; input.moveY = -l.y; const m = hyp(l.x, l.y); if (m > 1) { input.moveX /= m; input.moveY /= m; }
    if (l.b[3] && !this.clicked) this.running = !this.running; this.clicked = l.b[3]; if (m < .2) this.running = false; input.run = !!this.running; input.jump = r.b[4];
    if (Math.abs(r.x) > .7 && !this.turned) { this.turned = true; you.yaw += Math.sign(r.x) * 30 * DEG * (cursed(you, 'turn') ? -1 : 1); } else if (Math.abs(r.x) < .35) this.turned = false;
    const now = [this.head.p[0], this.head.p[2]]; if (this.was) { const d = qrot(qaxis([0, 1, 0], you.yaw), [now[0] - this.was[0], 0, now[1] - this.was[1]]); if (len(d) < .5) { const z = sizeOf(you); you.pos[0] += d[0] * z; you.pos[2] += d[2] * z; } } this.was = now;
    const g = you.gun; const click = r.b[3]; if (click && !this.flicked) input.flick = true; this.flicked = click; input.fire = !!g && this.pads[this.gunHand].trigger > .5 && !this.taken(this.gunHand) && !app.chart && !toys.at; { const b = this.pads[this.gunHand].b[5] || (!!you.off && this.pads[1 - this.gunHand].b[5]); if (b && !this.loads && g && app.match) { if (this.manual(g)) this.button(you, g, app.match.now); else input.reload = true; } this.loads = b; }
  },
  /* Is this hand's trigger wanted for something other than shooting? */
  taken(k) { return !!(this.items[k] || this.pads[k].wheel || (this.nade && this.nade.k === k) || (grips.holds[k] && !grips.holds[k].hook)); },
  gunIn(you, k) { return you.gun && (k === this.gunHand || you.gun.pair) ? you.gun : you.off && k !== this.gunHand ? you.off : null; },
  /* Where each rune sits on you: chest, left wrist, right wrist. */
  slot(you, s) {
    const z = sizeOf(you); if (!s) { const b = you.body, q = qaxis([0, 1, 0], b.yaw); return { p: add(b.chest || you.eye(), qrot(q, mul([0, .13, .17], z))), q: qmul(q, qaxis([1, 0, 0], -50 * DEG)), s: .17 * z }; }
    const h = you.hands[s - 1], e = s === 1 ? -1 : 1; return { p: add(h.p, qrot(h.q, mul([e * .028, .045, -.125], z))), q: qmul(h.q, qmul(qaxis([0, 1, 0], e * 25 * DEG), qaxis([1, 0, 0], -80 * DEG))), s: .14 * z };
  },
  /* Magazines wait at the front of your hips, on both sides, in a spot big enough to find without looking. Your own hips, that is: the wobbler's body hangs a good bit behind your eyes, so that you can see past it.
     How near a hand is: 0 is the middle, 1 the edge. */
  pouch(you, k) { const z = sizeOf(you), y = you.body.yaw, s = (k ? .2 : -.2) * z, f = .3 * z; return add(you.body.hips, [Math.cos(y) * s + Math.sin(y) * f, -.01 * z, Math.cos(y) * f - Math.sin(y) * s]); },
  atPouch(you, p) { const z = sizeOf(you); return Math.min(...[0, 1].map(k => { const c = this.pouch(you, k); return hyp((p[0] - c[0]) / (.31 * z), (p[1] - c[1]) / (.38 * z), (p[2] - c[2]) / (.31 * z)); })); },
  /* Is a hand at p after a magazine? 0: no. 1: yes, unless there's something else there to grab. 2: yes. 3: yes, before anything else, because the gun can't shoot without one.
     bracing: this hand is holding the front of the gun right now. */
  wantsMag(you, p, bracing) {
    const g = you.gun || you.off, near = this.needs(g) ? this.atPouch(you, p) : 9; if (near > 1) return 0; const z = sizeOf(you), front = !bracing && you.gun && you.gun.front && !you.gun.bare ? len(sub(p, you.gun.foregrip())) : 9;
    if (g.out || g.ammo <= 0) return front > .12 * z ? 3 : 0;
    if (front < .32 * z) return Math.min(...[0, 1].map(k => len(sub(p, this.pouch(you, k))))) < front * (near < .55 ? 1 : .8) ? 2 : 0;
    return near < .55 ? 2 : 1;
  },
  /* Does this gun wait for your hands? Only when you have one free. */
  manual(g) { const y = app.match && app.match.player; return !!(g && this.on && y && g.holder === y && GUN_KIT[g.type] && !y.off && !(y.ride && y.ride.car)); },
  /* The reload button: drop the magazine, let the slide go, swing the cylinder. Pressed again with nothing in the gun, it loads itself. */
  button(you, g, now) {
    const K = GUN_KIT[g.type], k = this.gunHand; if (g.ready) return;
    if (g.slack && !g.out) { this.shut(g, k); return; }
    if (g.out) { if (K.kind === 'moon' && g.ammo > 0) { this.shutCylinder(g, k); return; } if (g.spare <= 0) { sound('Empty', null, 1, .6); return; } const slack = g.slack; g.reload(now); g.racks = slack; g.ready = now + g.lasts * .72; g.lasts = g.lasts; g.lastU = .28; return; }
    if (g.ammo >= g.mag || g.dry) { sound('Empty', null, 1.4, .4); return; }
    if (K.kind === 'mag' || K.kind === 'moon') { this.eject(g, true); this.pulse(k, 40, .7); } else g.reload(now);
  },
  /* Out comes the magazine. What was left in it goes back on your belt. */
  eject(g, falls) { const K = GUN_KIT[g.type]; g.slack = g.ammo <= 0 && !!K.pull; if (falls) WORK.dropMag(g); g.spare += g.ammo; g.ammo = 0; g.out = true; g.full = false; g.outAt = app.match.now; g.left = 0; sound('click', null, K.kind === 'moon' ? .8 : 1.25, 1); },
  shut(g, k) { g.slack = false; g.pulled = undefined; g.shotAt = Math.min(g.shotAt, app.match.now - 2); sound(g.type === 'Shotgun' ? 'ShotgunPump' : g.type === 'Sniper' ? 'SniperBolt' : 'click', null, g.type === 'Pistol' ? 1.25 : .95, 1); this.pulse(k, 60, 1); this.pulse(1 - k, 45, .8); tips.learn('hRack'); },
  shutCylinder(g, k) { g.out = false; g.full = false; g.outAt = app.match.now; sound('click', null, .7, 1); this.pulse(k, 60, 1); },
  /* Where a hand is, in the gun's own space */
  onGun: (g, p) => qrot(qinv(g.rot), sub(p, g.pos)),
  /* A full magazine (or shell, or rocket) in your hand, near the gun it belongs to: how far it still has to go, and how far off to the side it is. */
  guide(you, o, p) {
    const g = you.gun; if (!g || g.type !== o.type || g.ready || !this.manual(g)) return null; const K = GUN_KIT[g.type], F = norm(K.from), hold = K.kind === 'mag' ? .075 : K.kind === 'bottle' ? .11 : K.kind === 'rocket' ? .16 : .05, d = sub(this.onGun(g, p), K.well), far = dot(d, F) - hold, side = len(mad(d, F, -dot(d, F)));
    const ez = has(you, 'mastery') ? 1.7 : 1, reach = K.kind === 'rocket' || K.kind === 'ball' || K.kind === 'bottle' ? .19 : .15; return side < reach * ez && far < .25 * ez && far > -.17 ? { g, K, F, far: Math.max(0, far) } : null;
  },
  /* Behind your right shoulder: where a gun goes on your back. side -1: behind the left one, where you open your backpack. */
  behind(you, p, side = 1) { const b = you.body, z = sizeOf(you); if (!b.chest) return false; const v = mul(qrot(qaxis([0, 1, 0], -b.yaw), sub(p, b.chest)), 1 / z); return v[0] * side > -.04 && v[0] * side < .42 && v[1] > -.02 && v[1] < .66 && v[2] < -.03 && v[2] > -.5; },
  needs: g => !!g && !g.bare && !g.shakes && !g.endless && g.ammo < g.mag && g.spare > 0,
  /* The gun and spot a part in your hand would snap onto */
  snapSpot(you, id, p, reach) { let best = null, near = reach; for (const g of [you.gun, you.off]) { if (!g || !g.can(id)) continue; const n = PARTS_LIST[id].on === 'top' ? Math.min(g.tops.length, STACK - 1) : 0, at = add(g.pos, qrot(g.rot, g.spotOf(id, n))), d = len(sub(at, p)); if (d < near) { near = d; best = { g, at, d }; } } return best; },
  /* Something already on a gun, within reach of your fingers */
  partAt(you, p) { let best = null, near = .1; for (const g of [you.gun, you.off]) { if (!g || !g.takes_) continue; for (const [id, n] of [[g.nose, 0], [g.belly, 0], ...g.tops.map((t, n) => [t, n])]) { if (!id || (g.tops.includes(id) && PARTS_LIST[id].on === 'top' && n < g.tops.length - 1)) continue; const d = len(sub(add(g.pos, qrot(g.rot, g.spotOf(id, n))), p)); if (d < near) { near = d; best = { g, id, d }; } } } return best; },

  /* Everything your grips do. */
  grab(you, match, now) {
    if (you.stowed) you.stow();
    const { turn, at } = this.place(you); you.near = null; if (!you.hands || !you.body.hips) return;
    this.pads.forEach((pad, k) => {
      const on = pad.held ? pad.grip > .35 : pad.grip > .55, pressed = on && !pad.held, let_go = !on && pad.held, p = at(pad.p), q = qmul(turn, pad.q); pad.held = on;
      const main = you.gun && k === this.gunHand, mine = main ? you.gun : you.off && k !== this.gunHand ? you.off : null, item = this.items[k], car = you.ride && you.ride.car;
      const sack = !you.ride && !grips.holds[k] && !(this.braced && !main) && this.behind(you, p, -1); if (sack && !pad.sack) this.pulse(k, 22, .45); pad.sack = sack; // a tick when your hand is at the backpack
      if (let_go && sack && item && item.kind === 'part' && you.pack.addPart(item.id)) { this.items[k] = null; this.pulse(k, 60, .8); return; }
      if (item) { if (let_go) this.letGo(you, match, k, p); else this.feel(you, match, k, p); return; }
      if (grips.holds[k] && !grips.holds[k].hook) { if (let_go) grips.drop(k); return; }
      if (car) { { const d = len(sub(add(p, qrot(q, [0, 0, .07])), car.at(car.C.radio))); if (d < .13 && !pad.dial && !pad.wheel) { pad.dial = true; radio.press(); this.pulse(k, 45, .7); } else if (d > .2) pad.dial = false; } /* poke the radio */ if (pressed && you.ride.seat === 0 && (!mine || mine.bare)) this.wheel(you, car, k, p, q); if (let_go) pad.wheel = null; return; } pad.wheel = null; // a gun stays in your hand while you're in a car
      if (you.ride) { if (you.ride.zip ? let_go && you.ride.hand === k : pressed) input.grab = true; return; } // letting go of a cable, or climbing out of a cannon
      if (mine && !mine.bare) { const there = !you.slung && !you.ride && !(grips.holds[k]) && this.behind(you, p); if (there && !pad.there) this.pulse(k, 30, .6); pad.there = there; } else { const there = !!you.slung && !this.braced && this.behind(you, p); if (there && !pad.there) this.pulse(k, 18, .35); pad.there = there; } // a tick when you're over your shoulder
      if (let_go && sack && mine && !mine.bare && you.pack.addGun(mine)) { this.braced = false; grips.drop(k); if (main && you.gun) this.gunHand = 1 - k; this.pulse(k, 70, .9); return; }
      if (let_go && pad.there && mine && !mine.bare && you.toBack(mine)) { this.braced = false; grips.drop(k); if (main && you.gun) this.gunHand = 1 - k; this.pulse(k, 70, .9); return; }
      if (let_go) { this.braced = false; if (mine && !mine.bare) { mine.drop(qrot(turn, pad.v)); grips.drop(k); if (main && you.gun) { this.gunHand = 1 - k; you.recoil = you.recoil2; you.recoil2 = new Recoil(); } } return; }
      if (mine && !mine.bare) { if (on) grips.hook(you, match, k, mine); return; }
      const bracing = this.braced && !main, busy = this.nade && this.nade.k === k, want = busy ? 0 : this.wantsMag(you, p, bracing), mag = bracing && want < 3 ? 0 : want, inside = this.atPouch(you, p) < 1, came = inside && !pad.belt; pad.belt = inside;
      if (mag > 1 && !(pad.mag > 1)) this.pulse(k, mag > 2 ? 28 : 14, mag > 2 ? .55 : .25); pad.mag = mag; if (!on) pad.more = false; // a tick when your hand is at the magazines
      const load = () => { const g = you.gun || you.off; this.items[k] = { kind: 'mag', type: g.type, n: GUN_KIT[g.type] && GUN_KIT[g.type].kind === 'shell' ? Math.min(3, g.spare, g.mag - g.ammo) : 1 }; this.braced = false; this.pulse(k, 45, .8); sound('click', null, 1.3, .6); };
      if (!pressed) { if (on && (mag > 2 ? came || !bracing : mag && pad.more && came)) load(); return; } // already squeezing when it gets there? That counts too
      const z = sizeOf(you), reach = v => len(sub(p, v)); if (this.nade && this.nade.k !== k && reach(at(this.pads[this.nade.k].p)) < .3 * z) return; const take = item => { this.items[k] = item; this.braced = false; this.pulse(k, 35, .6); sound('click', null, 1.3, .6); };
      for (const s of [0, 1, 2]) if (you.gifts[s] && s !== k + 1 && reach(this.slot(you, s).p) < (s ? .11 : .14) * z) { const id = you.gifts[s]; you.gifts[s] = ''; if (id === 'shield') you.over = 0; take({ kind: 'blessing', id }); return; }
      if (mag > 2) { load(); return; }
      if (sack) { bag.toggle(you); this.braced = false; this.pulse(k, 60, .8); return; }
      if (you.slung && this.behind(you, p) && (!you.gun || you.gun.bare || you.fits(you.slung))) { const g = you.slung, second = you.gun && !you.gun.bare; you.slung = null; g.holder = null; you.carry(g); if (!second) this.gunHand = k; this.braced = false; pad.there = false; this.pulse(k, 70, .9); return; }
      const front = you.gun && !main && you.gun.front ? reach(you.gun.foregrip()) : 9;
      { const g = you.gun, K = g && GUN_KIT[g.type]; if (!main && this.manual(g) && !g.ready) { const at = v => reach(add(g.pos, qrot(g.rot, v)));
        if (g.slack && !g.out && K.rack && K.kind !== 'shell' && at(K.rack) < .13 * z) { this.items[k] = { kind: 'rack', type: g.type, from: this.onGun(g, p)[2], full: false }; this.braced = false; this.pulse(k, 30, .6); return; }
        if (K.kind === 'mag' && !g.out && g.ammo < g.mag && g.spare > 0 && at(mad(K.well, K.from, .07)) < .13 * z && at(mad(K.well, K.from, .07)) < front) { this.eject(g, false); take({ kind: 'mag', type: g.type, old: true, used: true }); return; } } }
      const part = this.partAt(you, p); if (part && part.d < front * .8) { part.g.unsnap(part.id); take({ kind: 'part', id: part.id }); return; }
      if (mag > 1) { load(); return; }
      const altar = you.offer && you.offer.stone && this.bowl(match, p) ? you.offer.stone : null; if (front < (altar ? .14 : .32) * z) { this.braced = true; this.stretch = 0; this.pumped = false; this.pulse(k, 20, .4); return; }
      if (altar) { match.souls.offer(you, altar, p); you.offer = null; you.pack.touch(); tips.learn('hSoul'); this.pulse(k, 60, .8); return; } // a soul, out of your backpack and into the bowl
      let best = 1, near = null; const d = qrot(q, [0, 0, 1]), score = v => { const to = sub(v, p), l = len(to); return l < .42 ? l * .2 : l < 3.4 && dot(to, d) / l > .95 ? .3 + l * .1 : 9; };
      for (const l of match.loot) if (!l.gone && l.free <= 0 && ['blessing', 'part', 'soul'].includes(l.kind)) { const r = score(add(l.pos, [0, l.kind === 'blessing' ? .7 : l.kind === 'soul' ? .55 : .28, 0])); if (r < best) { best = r; near = l; } }
      for (const g of match.guns) { if (g.holder || (you.gun && !you.gun.bare && !you.fits(g))) continue; const r = score(g.pos); if (r < best) { best = r; near = g; } }
      if (best > .09 && !you.offer && you.landed && grips.take(k, p, match)) return;
      if (near instanceof Loot) { if (near.kind === 'soul' && you.souls >= SOUL.most) return; if (near.kind === 'soul') { near.give(you, match); this.pulse(k, 40, .6); } else { near.gone = true; take({ kind: near.kind, id: near.id }); const o = near.kind === 'part' ? PARTS_LIST[near.id] : BLESSINGS[near.id]; match.tip(near.id, `${o.name}: ${o.tip}. ${near.kind === 'part' ? 'Hold it to your gun' : 'Put it on your chest or a wrist'}`, 3.5); } return; }
      if (near && !(you.offer && len(sub(near.pos, p)) > 1.2)) { const second = you.gun && !you.gun.bare; you.carry(near); if (!second) this.gunHand = k; this.braced = false; this.pulse(k, 40, .6); }
      else if (you.offer && !you.offer.stone && !you.offer.swap) { you.hopOn(you.offer, match); if (you.ride) you.ride.hand = k; this.braced = false; }
      else if (mag) load();
    });
    this.tap(you, match);
  },
  /* A little tick when what you're holding is near where it goes. now_: you let go of it there, so in it goes. */
  feel(you, match, k, p, now_) {
    const o = this.items[k], z = sizeOf(you); let there = '';
    if (o.kind === 'blessing') { const s = this.nearSlot(you, k, p, .17 * z); there = s < 0 ? '' : 's' + s; } else if (o.kind === 'part') there = this.snapSpot(you, o.id, p, .24) ? 'gun' : '';
    else if (o.kind === 'rack') { const g = you.gun; if (!g || g.type !== o.type || !g.slack) { this.items[k] = null; if (g) g.pulled = undefined; return; } const K = GUN_KIT[g.type], was = g.pulled || 0; g.pulled = sat((o.from - this.onGun(g, p)[2]) / K.pull); if (Math.floor(was * 6) !== Math.floor(g.pulled * 6)) this.pulse(k, 12, .3 + g.pulled * .4); if (g.pulled > .9 && !o.full) { o.full = true; this.pulse(k, 40, .9); sound('click', null, 1.1, .8); } else if (o.full && g.pulled < .2) { this.items[k] = null; this.shut(g, k); } return; }
    else if (o.kind === 'mag') {
      if (!o.type || !GUN_KIT[o.type] || you.off) { const g = [you.gun, you.off].find(g => this.needs(g) && len(sub(g.pos, p)) < .32); if (g) { g.ready = 0; g.reload(match.now); g.ready = match.now + .01; g.flip = 1; this.items[k] = null; this.pulse(k, 60, .9); sound('click', null, .8, 1); } return; }
      const t = o.guide = this.guide(you, o, p); if (!t) { o.there = ''; o.old = o.used = false; return; } const { g, K } = t, far = now_ ? 0 : t.far, now = match.now; if (o.old) { if (t.far > .1) o.old = false; o.guide = null; return; } if (o.there !== 'in') { o.there = 'in'; this.pulse(k, 25, .5); }
      const done = () => { this.items[k] = null; g.flip = .6; this.pulse(k, 70, 1); this.pulse(1 - k, 45, .7); sound('click', null, .85, 1.1); }, fill = n => { n = Math.min(n, g.mag - g.ammo, g.spare); g.ammo += n; g.spare -= n; return n; };
      if (K.kind === 'mag') { if (!g.out && far < .08) { if (g.ammo >= g.mag) return; this.eject(g, true); } if (g.out && far < .05) { fill(g.mag); g.out = false; g.outAt = now; tips.learn('hBelt'); done(); } }
      else if (K.kind === 'shell') { if (far < .055 && now > (o.next || 0)) { const dry = g.ammo <= 0; if (fill(1)) { o.n--; o.next = now + .17; if (dry && K.pull) g.slack = true; this.pulse(k, 35, .8); this.pulse(1 - k, 25, .5); sound('click', null, 1 + Math.random() * .15, 1); } if (o.n <= 0 || g.ammo >= g.mag || g.spare <= 0) { tips.learn('hBelt'); this.items[k] = null; this.pads[k].more = g.ammo < g.mag && g.spare > 0; } } }
      else if (K.kind === 'moon') { if (!g.out && far < .09) { if (g.ammo >= g.mag) return; this.eject(g, true); } if (g.out && far < .055) { fill(g.mag); g.full = true; tips.learn('hBelt'); done(); } }
      else if (K.kind === 'bottle') { if (far < .1) { const n = Math.min(g.spare, g.mag - g.ammo, Math.ceil(dt_() * 95)); g.ammo += n; g.spare -= n; g.pouring = now + .1; if (now > (o.next || 0)) { o.next = now + .16; sound('spray', null, .6 + g.ammo / g.mag * .5, .5); this.pulse(k, 20, .3); } if (g.ammo >= g.mag || g.spare <= 0) done(); } }
      else if (far < .05) { fill(1); done(); }
      return;
    }
    if (there && there !== o.there) this.pulse(k, 25, .5); o.there = there;
  },
  /* What goes in a gun, drawn at a spot. The middle is where it meets the gun. */
  ammoAt(S, type, p, q, z, quiet, flash = 0, n = 1) {
    const K = GUN_KIT[type], put_ = (mesh, m) => S.solids.push({ mesh, m, noShadow: quiet, flash }); if (!K) { S.solids.push({ mesh: meshes.items.ammoBox, m: m4(p, q, .4 * z), noShadow: quiet }); return; }
    if (K.kind === 'mag' || K.kind === 'rocket' || K.kind === 'ball') { if (!meshes_.ready[type]()) return; const part = K.kind === 'mag' ? 'mag' : K.kind === 'rocket' ? 'rocket' : 'disc', s = z * (quiet && K.kind !== 'mag' ? .45 : 1); if (quiet && K.kind === 'mag') q = qmul(q, qaxis([1, 0, 0], .15)); put_(meshes_.kit[type].parts[part], m4(sub(p, mul(qrot(q, K.parts[part].at), s)), q, s)); return; }
    const bit = K.kind === 'shell' ? K.bit || 'shellCase' : K.kind === 'moon' ? 'moon' : 'bottle', row = K.kind === 'shell', wide = (K.bit ? .05 : .027) * (quiet ? 1.35 : 1);
    for (let k = 0; k < (row ? (quiet ? 4 : n) : 1); k++) put_(meshes_.bits[bit], m4(add(p, qrot(q, row ? [(k - (quiet ? 1.5 : 1)) * wide * (quiet ? z : 1), quiet ? 0 : -.03, 0] : [0, 0, 0])), row && quiet ? qmul(q, qaxis([1, 0, 0], -.7)) : q, z * (quiet ? row ? 1.35 : bit === 'bottle' ? .8 : 1 : 1)));
  },
  nearSlot(you, k, p, reach, empty) { let best = -1, near = reach; for (const s of [0, 1, 2]) { if (s === k + 1 || (empty && you.gifts[s])) continue; const d = len(sub(this.slot(you, s).p, p)); if (d < near) { near = d; best = s; } } return best; },
  bowl(match, p) { return match.souls.stones.find(s => hyp(p[0] - s.p[0], p[2] - s.p[2]) < .85 && p[1] > s.p[1] - .4 && p[1] < s.p[1] + 1.3) || null; },
  /* Opening your hand with a rune, a part or a magazine in it */
  letGo(you, match, k, p) {
    if (this.items[k].kind === 'mag' && !this.items[k].used) { this.feel(you, match, k, p, true); if (!this.items[k]) return; }
    const o = this.items[k], z = sizeOf(you), lay = (kind, id) => { const l = new Loot(kind, id, [p[0], floorAt(p[0], p[2], p[1] + .1), p[2]]); l.free = .6; match.loot.push(l); }; this.items[k] = null; this.pulse(k, 25, .5);
    if (o.kind === 'blessing') { let s = this.nearSlot(you, k, p, .19 * z); if (s < 0) s = this.nearSlot(you, k, p, .6 * z, true); if (s < 0 && you.gifts[k + 1] === '' && len(sub(p, you.eye())) < .75 * z) s = k + 1; if (s < 0 || has(you, o.id)) { lay('blessing', o.id); return; } const old = bless(you, o.id, match, s); if (old) lay('blessing', old); return; }
    if (o.kind === 'part') { const t = this.snapSpot(you, o.id, p, .24); if (!t) { lay('part', o.id); return; } const old = clip(you, o.id, t.g); sound('RifleReload', null, 1.4, .6); this.pulse(k, 60, .9); if (old) lay('part', old); return; }
    if (o.kind === 'rack') { const g = you.gun; if (g) { if (o.full) this.shut(g, k); g.pulled = undefined; } return; } if (o.kind === 'mag' && GUN_KIT[o.type] && GUN_KIT[o.type].kind === 'mag') { const K = GUN_KIT[o.type]; WORK.toss({ mesh: meshes_.kit[o.type].parts.mag, mid: K.parts.mag.at, p, v: qrot(this.place(you).turn, this.pads[k].v), w: [2, 0, 3], q: you.hands[k].q }); return; }
  },
  /* Tap a rune that waits for you with your other hand, and it goes off. Squeeze it instead, and it comes off. */
  tap(you, match) {
    this.pads.forEach((pad, k) => { const g = this.gunIn(you, k), busy = this.items[k] || (g && !g.bare) || grips.holds[k], h = you.hands[k], tip = add(h.p, qrot(h.q, [0, 0, .07])); for (const s of [0, 1, 2]) { const id = you.gifts[s], key = 'tap' + s; if (!id || !BLESSINGS[id].shout || s === k + 1 || busy) { pad[key] = 0; continue; } const d = len(sub(this.slot(you, s).p, tip)); if (d < .09) { if (pad.held) pad[key] = 0; else if (pad[key] === undefined) { pad[key] = match.now; this.pulse(k, 20, .4); } } else if (d > .12) { const since = pad[key]; pad[key] = undefined; if (since && match.now - since < .45) { this.pulse(k, 50, .8); voice.use(you, id, match); } } } });
  },

  /* Climbing, hand over hand (climb.js) */
  climbing(you, match, dt) { if (!grips.on && !grips.was) return false; const { at } = this.place(you); return grips.pull(you, match, dt, k => at(this.pads[k].p)); },

  /* ---------------- driving ---------------- */
  bar(car) { return { p: car.at(car.C.helm), q: car.C.bike ? car.q : qmul(car.q, qaxis([1, 0, 0], 34 * DEG)) }; },
  /* Take hold of the wheel, or a handlebar */
  wheel(you, car, k, p, q) {
    const b = this.bar(car), v = qrot(qinv(b.q), sub(p, b.p)), bike = car.C.bike, off = bike ? len(sub(v, BAR_HOLD[k].p)) : len(v); if (off > (bike ? .5 : .48)) return; const f = qrot(qinv(car.q), qrot(q, [0, 0, 1]));
    this.pads[k].wheel = { was: Math.atan2(v[0], v[1]), a: 0, spot: Math.atan2(v[0], v[1]), z: v[2], twist: Math.atan2(f[1], f[2]), turn: car.turn }; for (const o of this.pads) if (o.wheel) { o.wheel.turn = car.turn; o.wheel.a = 0; if (bike) { const w = qrot(qinv(b.q), sub(this.place(you).at(o.p), b.p)); o.wheel.z = w[2]; } } this.pulse(k, 40, .6); sound('grab', null, 1.2, .5);
  },
  /* Your hands turn it. Right trigger goes, left trigger stops and backs up. A motorbike also goes when you twist the right grip. The left stick does all of it too. */
  drive(you, c, dt) {
    const { turn, at } = this.place(you), b = this.bar(c), back = qinv(b.q), bike = c.C.bike, held = [0, 1].filter(k => this.pads[k].wheel), armed = k => { const g = this.gunIn(you, k); return !!g && !g.bare; }; let goal = null, twist = 0;
    if (held.length) {
      const l = held.map(k => { const pad = this.pads[k], w = pad.wheel, v = qrot(back, sub(at(pad.p), b.p)); if (bike) { const f = qrot(qinv(c.q), qrot(qmul(turn, pad.q), [0, 0, 1])); if (k) twist = sat((Math.atan2(f[1], f[2]) - w.twist - .12) / .6); return w.turn + (k ? -1 : 1) * (v[2] - w.z) / (held.length > 1 ? .17 : .2); } if (hyp(v[0], v[1]) > .05) { const a = Math.atan2(v[0], v[1]); w.a += angleDelta(w.was, a); w.was = a; } return w.turn + w.a / 1.9; });
      goal = clamp(l.reduce((a, b) => a + b) / l.length, -1, 1); if (!bike) held.forEach((k, n) => { if (Math.abs(l[n]) > 1) this.pads[k].wheel.a = (clamp(l[n], -1, 1) - this.pads[k].wheel.turn) * 1.9; });
    } else goal = clamp(input.moveX * 1.15, -1, 1);
    c.turn += (goal * (cursed(you, 'turn') && !held.length ? -1 : 1) - c.turn) * (1 - Math.exp(-(held.length ? 22 : 8) * dt));
    const [L_, R_] = this.pads, go = armed(1) ? (armed(0) ? 0 : L_.trigger) : R_.trigger, stop = armed(1) || armed(0) ? 0 : L_.trigger, stick = Math.abs(input.moveY) < .15 ? 0 : input.moveY; c.gas = clamp(Math.max(go, twist) - stop + stick, -1, 1); if (Math.abs(c.gas) < .06) c.gas = 0;
  },

  /* A fist going through a wall */
  punch(you, match, now) {
    const { turn, at } = this.place(you); this.pads.forEach((pad, k) => {
      const g = this.gunIn(you, k), busy = (g && !g.bare) || this.items[k] || pad.wheel || grips.holds[k] || (this.nade && this.nade.k === k) || (this.braced && k !== this.gunHand); if (busy || you.ride || !you.landed) return;
      if (fistAt(match, you, k, add(at(pad.p), qrot(qmul(turn, pad.q), [0, 0, .05])), qrot(turn, pad.v), pad.grip > .35 || (g && g.bare) ? 1 : .55)) { pad.sore = now + .22; you.body.kick(.3, k ? 1 : -1); return; }
 const v = qrot(turn, pad.v), s = len(v); if (s < 2.1 || now < (pad.sore || 0)) return; const d = mul(v, 1 / s), h = castWorld(mad(at(pad.p), d, -.12), d, .34); if (!h || !h.b || !h.b.panel) return; pad.sore = now + .22; match.toys.chip(h.b.panel, 16 * s, at(pad.p), mul(d, 1)); this.tick(k); you.body.kick(.3, k ? 1 : -1); });
  },
  /* Hammers, pans, swords and shields: really swing them, one in each hand if you like. The faster it's going when it lands, the harder it hits. */
  hammer(you, match, now) {
    for (const [n, g] of [you.gun, you.off].entries()) {
      const S = (this.swung = this.swung || [{}, {}])[n]; if (!g || !g.melee) { S.at = null; continue; } const k = n ? 1 - this.gunHand : this.gunHand, W = g.melee, at = add(g.pos, qrot(g.rot, W.bash ? g.guard.at : [0, W.head, 0])), was = S.g === g ? S.at : null; S.at = at; S.g = g; if (!was) continue;
      const rel = sub(sub(at, was), mul([you.vel[0], you.fallSpeed, you.vel[2]], match.step_ || .014)), d = sub(at, was), quick = len(rel) / Math.max(match.step_ || .014, .005); if (quick > 60) continue;
      if (quick > 5 && now > (S.air || 0)) { S.air = now + .45; sound('whoosh', at, .8 + quick * .02, .8); } const least = W.bash ? 1.8 : 3.2; if (quick < least || now < (S.next || 0)) continue; const dir = norm(add(d, [0, -.0001, 0])), power = clamp(quick / (W.bash ? 4 : 7), .3, 1.7);
      const floor = floorAt(at[0], at[2], at[1] + .5), low = at[1] - .24 < floor && dir[1] < -.3, h = castWorld(mad(at, dir, -.25), dir, .5); if (h && h.b && h.b.panel) { S.next = now + .25; match.toys.chip(h.b.panel, W.damage * 1.3 * power, at, dir); sound(W.noise, at, 1, .9); this.pulse(k, 70, .9); }
      else if (match.legends.smack(you, g, at, dir, true, false, power)) { S.next = now + .3; this.pulse(k, 110, 1); fumble(you, match, .07); } else if (low) { S.next = now + .35; sound('thud', at, .8, .9); sound(W.noise, at, .75, .7); match.shake(at, .4); this.pulse(k, 60, .8); }
    }
  },
  /* Hold the trigger of a free hand to take out an orb. Pull the pin with your other hand, or with your teeth. Then let go to throw it. */
  throwing(you, match) {
    if (app.chart || toys.at) return;
    const { turn, at } = this.place(you), z = sizeOf(you), free = k => { const g = this.gunIn(you, k); return (!g || (g.bare && this.pads[k].grip > .5)) && !this.items[k] && !this.pads[k].wheel && !(grips.holds[k]) && !(this.braced && k !== this.gunHand) && !(you.ride && !you.ride.car); }, n = this.nade;
    if (this.braced && you.gun) { const o = this.pads[1 - this.gunHand], on = o.trigger > .55; if (on && !o.lob && you.gun.belly === 'launcher') you.lob(match, you.gun); o.lob = on; }
    for (const [k, pad] of this.pads.entries()) { const on = pad.trigger > .55, press = on && !pad.pulled; pad.pulled = on; if (!press || n) continue; const p = at(pad.p), o = [you.gun, you.off].find((g, i) => g && g.modes && !g.bare && (i ? 1 - this.gunHand : this.gunHand) !== k && len(sub(p, add(g.pos, qrot(g.rot, [0, g.barrel * .5, .04])))) < .17 * z);
      if (o && !this.braced && !this.gunIn(you, k)) { if (o.flick()) { match.say(MODE_NAMES[o.way], 1.2); this.pulse(k, 40, .8); } continue; }
      if (you.nades.length && free(k)) { this.nade = { k, out: false, type: you.nades[0] }; sound('click', null, 1.3, .6); this.pulse(k, 18, .35); if (!match.toldPin) { match.toldPin = true; match.tip('pin', 'Pull the pin with your other hand, or bite it off!', 4); } return; } }
    if (!n) return; const h = this.pads[n.k], p = add(at(h.p), qrot(qmul(turn, h.q), [0, .06, .08])), mouth = add(you.eye(), qrot(you.view(), mul([0, -.1, .05], z))), other = this.pads[1 - n.k], hand = at(other.p); if (you.nades[0] !== n.type) { this.nade = null; return; }
    if (!n.out && (len(sub(p, mouth)) < .19 * z || (len(sub(p, hand)) < .19 * z && (other.grip > .5 || other.trigger > .5)))) { n.out = true; sound('ping', null, 1.6, 1); this.pulse(n.k, 60, .9); if (n.type === 'back') { you.nades.shift(); this.nade = null; match.tricks.toss('back', p, [0, 0, 0], you); return; } }
    if (h.trigger > .4) return; const v = mul(qrot(turn, h.v), z); this.nade = null; const type = you.nades.shift(); this.pulse(n.k, 18, .35); if (n.out) { match.tricks.toss(type, p, add(add(mul(v, 1.55), [0, len(v) > 1 ? 1.2 : 0, 0]), mul(you.vel, .8)), you); sound('whoosh', null, 1.5, .4); return; }
    if (len(v) < 1) { you.nades.unshift(type); return; } const to = mad(p, v, .45), l = new Loot('nade', type, [to[0], floorAt(to[0], to[2], p[1] + .3), to[2]]); l.free = 1; match.loot.push(l); match.say('You forgot the pin!', 2.2); sound('click', null, .8, .6); // it just lies there
  },
  /* In the underworld you glide with your arms: stretch them out and tip them to turn, raise them to climb, lower them to dive. Sticks and leaning work too. */
  lean() {
    const [l, r] = this.pads, d = this.mid ? qrot(qaxis([0, 1, 0], app.match.player.yaw), sub(this.head.p, this.mid)) : [0, 0, 0], wide = hyp(r.p[0] - l.p[0], r.p[2] - l.p[2]) / this.size, w = sat((wide - .5) / .3), low = this.head.p[1] - .3 * this.size, x = (l.p[1] - r.p[1]) / .5, y = ((l.p[1] + r.p[1]) / 2 - low) / .3, soft = v => Math.abs(v) < .12 ? 0 : v;
    return [clamp(l.x + r.x + d[0] * 2.5 + soft(x) * w, -1, 1), clamp(-l.y - r.y + d[1] * 2.5 + soft(y) * w, -1, 1)];
  },
  /* Both hands in the world this frame, with the guns jumping in them when they fire. */
  hands(you, R, now) {
    const { turn, at } = this.place(you), g = you.gun, car = you.ride && you.ride.car, shaky = cursed(you, 'jitter'), raw = this.pads.map((p, k) => ({ p: at(p.p), q: shaky ? qmul(qmul(turn, p.q), qeuler((perlin(now * 5, 3 + k * 40) - .5) * 13, (perlin(now * 5, 9 + k * 40) - .5) * 13, 0)) : qmul(turn, p.q), style: 'open', close: .15 + .85 * p.grip, thumb: [.3 + .35 * p.grip, .3 + .3 * p.grip] }));
    if (you.how === 1 || you.how === 2) for (const h of raw) h.close = 1; if (this.nade) raw[this.nade.k].close = .8; for (const k of [0, 1]) { const h = grips.holds[k], w = this.pads[k].wheel; if (this.items[k]) raw[k].close = .75; if (h && !h.hook) raw[k] = { ...raw[k], p: [...h.p], close: 1 }; if (w && car) { const b = this.bar(car), a = w.spot + (car.helm - w.turn) * 1.9, s = k ? 1 : -1, q = car.C.bike ? qmul(b.q, qaxis([0, 1, 0], car.helm * car.C.turn * .8)) : b.q; raw[k] = { p: add(b.p, qrot(q, car.C.bike ? BAR_HOLD[k].p : [Math.sin(a) * .19, Math.cos(a) * .19, 0])), q: qmul(q, car.C.bike ? BAR_HOLD[k].q : qeuler(-60, s * -30, 0)), style: 'grip' }; } } if (!g) return raw;
    const out = [...raw], fit = (gun, k, K, q) => { q = qmul(q || raw[k].q, qeuler(-K.up[0], K.side[0], -K.side[0] * 1.3)); return { p: mad(raw[k].p, qrot(q, [0, 0, 1]), -K.back[0]), q, style: gun.bare ? 'point' : 'grip' }; };
    if (g.pair) { for (const k of [0, 1]) if (!this.taken(k)) out[k] = fit(g, k, k ? R : you.recoil2); g.pos = out[1].p; g.rot = out[1].q; g.other = { pos: out[0].p, rot: out[0].q }; return out; }
    const h = raw[this.gunHand], k = 1 - this.gunHand, o = raw[k]; let q = h.q;
    if (this.braced) { const d = sub(o.p, h.p); if (len(d) > .1) q = qmul(qlook(d, qrot(h.q, [0, 1, 0])), qeuler(Math.atan2(g.low - .03, g.front) / DEG, 0, 0)); }
    const main = out[this.gunHand] = fit(g, this.gunHand, R, q); g.pos = main.p; g.rot = main.q;
    if (you.off) { const s = out[k] = fit(you.off, k, you.recoil2); you.off.pos = s.p; you.off.rot = s.q; } else if (this.braced) {
      if (g.slack && !g.out && GUN_KIT[g.type] && GUN_KIT[g.type].kind === 'shell') { const l = len(sub(o.p, h.p)); this.stretch = Math.max(this.stretch || 0, l); g.pulled = sat((this.stretch - l) / GUN_KIT.Shotgun.pull); if (g.pulled > .9 && !this.pumped) { this.pumped = true; this.pulse(k, 40, .9); sound('click', null, .8, .9); } if (this.pumped && g.pulled < .3) { this.pumped = false; this.stretch = 0; this.shut(g, k); } } else this.stretch = 0;
      out[k] = { p: add(g.pos, qrot(g.rot, [0, g.low, g.busy(now).p[2]])), q: main.q, style: 'under' };
    } else { if (g.slack && g.pulled !== undefined && GUN_KIT[g.type] && GUN_KIT[g.type].kind === 'shell') g.pulled = undefined; const it = this.items[k]; if (it && it.kind === 'rack' && g.type === it.type) { const K = GUN_KIT[g.type]; out[k] = { p: add(g.pos, qrot(g.rot, add(K.rack, [0, 0, -K.pull * (g.pulled || 0)]))), q: qmul(main.q, qeuler(K.topRack ? -10 : 0, k ? -70 : 70, k ? 40 : -40)), style: 'cup' }; } else if (g.ready && g.busy(now).busy && !this.taken(k)) out[k] = { p: add(g.pos, qrot(g.rot, g.busy(now).p)), q: main.q, style: 'cup' }; }
    if (g.shakes && !g.ready) this.shake(g, this.gunHand, dt_());
    { const it = this.items[k]; if (it && it.kind === 'mag') { // near the gun a magazine slides along the way it has to go, and your hand with it
      const t = it.guide && it.guide.g === g ? it.guide : null; if (t) it.last = t; it.snap = moveTo(it.snap || 0, t ? 1 : 0, dt_() * 9); const T = it.last; if (T && T.g === g && it.snap > 0) { const K = T.K, u = it.snap * it.snap * (3 - 2 * it.snap), hold = K.kind === 'mag' ? .075 : K.kind === 'bottle' ? .11 : K.kind === 'rocket' ? .16 : .05; out[k] = { ...out[k], p: mix3(out[k].p, add(g.pos, qrot(g.rot, mad(K.well, T.F, T.far + hold))), u), q: K.kind === 'mag' && K.from[1] < -.9 ? qmix(out[k].q, g.rot, u) : out[k].q }; } } }
    // Flick a revolver sideways and its cylinder snaps shut
    if (g.out && g.type === 'Revolver' && g.ammo > 0 && Math.abs(qrot(qinv(g.rot), qrot(turn, this.pads[this.gunHand].v))[0]) > 1.5) this.shutCylinder(g, this.gunHand);
    return out;
  },

  /* Shake a spray can and it fills up again. Rattle rattle. */
  shake(g, k, dt) { const v = this.pads[k].v[1], s = Math.abs(v); if (s < .9 || g.ammo >= g.mag) return; g.more = (g.more || 0) + s * dt * 26; const n = Math.floor(g.more); g.more -= n; g.ammo = Math.min(g.mag, g.ammo + n); if (Math.sign(v) !== g.dir) { g.dir = Math.sign(v); sound('click', null, 1.7 + Math.random() * .4, .8); this.pulse(k, 25, .7); } if (g.ammo >= g.mag) { tips.learn('hShake'); sound('coin', null, 1.4, .4); } },
  /* What to do next with an empty gun, until you've got the hang of it */
  loading(you, dt) {
    const g = you.gun; if (!g || !this.manual(g) || g.ready || you.ride) return ''; const K = GUN_KIT[g.type];
    if (g.shakes) return g.ammo < 12 ? tips.hint('hShake', 'Shake the can to fill it up', dt) : '';
    if (g.slack && !g.out && g.ammo > 0) return tips.hint('hRack', K.kind === 'shell' ? 'Hold the front and pull it back to pump' : g.type === 'Pistol' ? 'Grip the top of the gun and pull it back' : 'Grip the bolt and pull it back', dt);
    if (g.out && !g.ammo && g.spare > 0) return tips.hint('hBelt', 'Take one from your belt and push it in', dt);
    if (g.ammo <= 0 && g.spare > 0) return tips.hint('hBelt', K.kind === 'mag' ? 'Empty! Grab a mag from your belt and push it in' : K.kind === 'moon' ? 'Empty! Grab six more from your belt and push them in' : K.kind === 'shell' ? (K.bit ? 'Take some from your belt and push them in the drum' : 'Take shells from your belt and push them in underneath') : K.kind === 'bottle' ? 'Take a bottle from your belt and pour it in the top' : 'Take one from your belt and push it in the front', dt); return '';
  },
  /* A headset has to keep up, or it makes you queasy. This counts the frames that come too late, a second at a time, and looks at who's to blame.
     Is it the picture? Then it's drawn a touch less sharp, and if that won't do, an extra goes (eyes.js). Is it the game itself? Then whoever is far away moves a little less smoothly (thrift).
     Once it's been smooth for a while it tries one step up. If that doesn't work out, it goes straight back and leaves it alone for a good long time. */
  flow: null, thrift: 0, toil: 0,
  begin() { this.flow = { rest: 120, n: 0, late: 0, heavy: 0, toil: 0, calm: 0, bad: 0, trial: 0, beat: 1 / 60, bars: {}, wait: 45, spare: 25 }; this.thrift = 0; render.sharp = 1; },
  /* Something's being loaded or put in place: that doesn't count */
  excuse(n = 90) { const F = this.flow; if (F) { F.rest = Math.max(F.rest, n); F.n = F.late = F.heavy = F.toil = 0; } },
  pace(raw) {
    const F = this.flow, rate = this.session.frameRate; F.beat = rate > 30 ? 1 / rate : clamp(raw > .004 && raw < F.beat ? raw : F.beat * 1.0005, 1 / 144, 1 / 60); if (this.moods !== app.mode) { this.moods = app.mode; this.excuse(); } if (raw > .3) this.excuse(40);
    if (F.rest > 0) { F.rest--; return; } const B = F.beat, late = raw > B * 1.5; F.n++; F.toil += this.toil; if (late) { F.late++; if (this.toil > B * 500) F.heavy++; }
    if (F.n < 72 && !(F.trial && F.late > 4)) return; const missed = F.late / F.n, toil = F.toil / F.n, mine = F.heavy * 2 > F.late || toil > B * 450; F.n = F.late = F.heavy = F.toil = 0;
    if (missed < .03) { // a smooth second
      F.bad = 0; F.calm++; if (F.trial) F.trial--; if (render.sharp < 1 && F.calm > 3) render.sharp = Math.min(1, render.sharp + .02); if (F.calm === 8) this.keep();
      if (this.thrift && F.calm > F.spare && toil < B * 330) { this.thrift--; F.spare *= 2; F.calm = 0; } const up = render.vr + 1;
      if (F.calm > 9 && render.sharp >= 1 && render.kind.n && EYE_STEPS[up] && app.time > (F.bars[up] || 0)) { render.vr = up; F.trial = 6; F.calm = 0; } return;
    }
    F.calm = 0; if (F.trial) { F.bars[render.vr] = app.time + F.wait; F.wait = Math.min(900, F.wait * 2); render.vr--; F.trial = 0; F.rest = 30; return; }
    if (mine) { if (this.thrift < 2) this.thrift++; else if (render.vr > 3) this.ease(1); return; } if (missed > .25) { F.bad = 0; return this.ease(2); }
    if (++F.bad < 2 && missed < .1) return; F.bad = 0; if (render.both && render.sharp > .8) render.sharp -= .07; else this.ease(1);
  },
  keep() { try { localStorage.setItem('wobbers-vr-' + looks.key, String(render.vr)); } catch { /* private window */ } },
  /* Less is more. At the very bottom only the plain look is left. */
  ease(n) { const F = this.flow; if (render.vr > 1) { F.bars[render.vr] = app.time + F.wait; render.vr = Math.max(1, render.vr - n); render.sharp = 1; this.keep(); } else if (render.sharp > .8 && render.both) render.sharp -= .1; else if (render.kind.n) { render.setLook('off'); looks.label(); } F.rest = 30; this.fit(); },
  /* Which step to start on: where it went well last time. The first time, a Quest 3 starts in the middle, older ones near the bottom and a computer at the top. */
  step() { const ua = navigator.userAgent, first = /Quest 3/.test(ua) ? 4 : /OculusBrowser|Quest|Pico|Android/.test(ua) ? 2 : EYE_STEPS.length - 1; let last = first; try { last = +(localStorage.getItem('wobbers-vr-' + looks.key) || first); } catch { /* private window */ } return clamp(last, 1, EYE_STEPS.length - 1); },
  /* The headset's own picture. When the finishing touches fill it, its edges are smooth already.  */
  fit() {
    const s = this.session, full = render.finishing(), dots = full && render.kind.n === 5, id = full + ',' + dots + ',' + render.both; if (!s || (this.fits === id && s.renderState.baseLayer)) return; this.fits = id;
    s.updateRenderState({ baseLayer: new XRWebGLLayer(s, render.gl, { antialias: !full, depth: !full, stencil: false, alpha: false, ignoreDepthValues: true, framebufferScaleFactor: dots || render.both ? 1 : .9 }), depthNear: .07, depthFar: 1100 }); this.softly = -1;
  },
  /* Older headsets may draw the edges, where the lenses blur things anyway, a little coarser */
  soft() { const L = this.session && this.session.renderState.baseLayer, k = render.finishing() ? render.vr > 5 ? 0 : render.vr > 3 ? .25 : .5 : 1; if (L && L.fixedFoveation !== undefined && L.fixedFoveation !== null && this.softly !== k) { try { L.fixedFoveation = k; this.softly = k; } catch { /* it decides for itself */ } } },

  /* ---------------- every frame ---------------- */
  frame(t, f) {
    const s = f.session; s.requestAnimationFrame(this.loop); if (!this.on) return; const from = performance.now();
    const raw = this.last ? (t - this.last) / 1000 : .014, dt = this.step_ = Math.min(.05, raw); this.last = t; this.pace(raw); looks.tend(); const pose = this.track(f, dt); if (!pose) return; render.grey = moveTo(render.grey, app.match && app.match.player && app.mode === 'play' && !app.match.player.alive && !app.match.player.trying && !app.watch ? .2 : 1, dt / .7);
    const x = this.pads[0].b[4], pressed = x && !this.xWas; this.xWas = x; const m = app.match, out = m && m.player && !m.player.alive && !m.player.trying; { const y = this.pads[0].b[5], other = y && !this.yWas && this.gunHand && !(m && m.player && m.player.off); this.yWas = y; if (other && app.mode === 'play' && m.box) input.shout = true; } // in the sandbox X opens the toy box, so Y does what X did
    if (pressed) { if (app.mode === 'lobby' || app.mode === 'store') this.act('ready'); else if (app.mode === 'over' || (app.mode === 'play' && out)) lobby.open(); else if (app.mode === 'play') { if (m && m.box) toys.toggle(m.player); else input.shout = true; } }
    if (app.paused && app.mode === 'play') pause(false);
    if (!app.hold) { tick(dt * (app.mode === 'play' || app.mode === 'over' ? app.match.show.pace(dt) : 1)); fadeMarks(dt); this.told = (this.told || 0) + dt; if (this.told > .08) { drawHud(this.told); this.told = 0; } radio.tend(dt); } this.toil = performance.now() - from; this.render(pose, dt);
  },
  /* The lobby in the headset: walk about, point at the board, look at yourself in the mirror. */
  lobby(dt) {
    const you = this.me; you.look = app.mode === 'store' ? store.tryOn() : store.wearing(); you.recoil.step(dt); you.move(dt); if (you.pos[1] < SEA - .1) this.settle(); you.holdThings(null, lobby.now, dt);
    const { out, side } = lobby.axes(), b = add(add(STAGE, mul(side, -.6)), mul(out, -1.3)); this.board.put([b[0], STAGE[1] + 1.5, b[2]], qlook(flat(sub(b, mad(STAGE, out, 1.25)))));
    // Bump the boombox: next song
    this.pads.forEach((pad, k) => { const h = you.hands && you.hands[k], d = h && radio.boxAt ? len(sub(h.p, add(radio.boxAt, [0, .17, 0]))) : 9; if (d < .27 && !pad.dial) { pad.dial = true; radio.press(); this.pulse(k, 45, .7); } else if (d > .36) pad.dial = false; });
    // The mirror: your own head and hands, flipped, on a little round stand
    const T = this.stood = add(add(STAGE, mul(side, 1.3)), mul(out, -1.2)); T[1] = STAGE[1] + .06; const d = norm(flat(sub(you.pos, T))), r = [d[2], 0, -d[0]], flip = v => add(add(mul(d, -dot(v, d)), mul(r, dot(v, r))), [0, v[1], 0]), put_ = o => ({ ...o, p: add(T, flip(sub(o.p, you.pos))), q: qlook(flip(qrot(o.q, [0, 0, 1])), flip(qrot(o.q, [0, 1, 0]))) });
    this.twin.solve({ head: put_(you.head), hands: [put_(you.hands[1]), put_(you.hands[0])], floor: T[1], vel: [0, 0, 0], size: this.size, seen: true }, dt);
  },

  act(id) {
    const [what, a, b] = id.split(':'); sound('click', null, 1, .6);
    if (what === 'ready') $('ready').click(); if (what === 'mode' && party.leading) document.querySelector(`#modes [data-mode=${a}]`).click(); if (what === 'fill') $('fill').click(); if (what === 'mix') $('mix').click(); if (what === 'join') $('join').click(); if (what === 'nope') $('nope').click(); if (what === 'leave') $('leave').click(); if (what === 'exit') this.session.end(); if (what === 'meta') account.login(); if (what === 'shader') looks.next();
    if (what === 'radio') this.page = 'radio'; if (what === 'dial') radio.pressed(a, b);
    if (what === 'shop') { store.open(); this.page = 'store'; } if (what === 'back') { if (app.mode === 'store') lobby.back(); this.page = 'squad'; } if (what === 'online') this.page = 'online'; if (what === 'room') rooms.press(a); if (what === 'tab') store.pick(a, store.wear[a]); if (what === 'item') store.pick(a, b || ''); if (what === 'buy') { const { kind, id } = store.picked; store.buyOrWear(kind, id); store.draw(); }
  },
  paintBoard() {
    const set = party.settings(), people = party.people(), size = MODES[set.mode].size, asker = party.asking(), late = $('status').textContent, inStore = app.mode === 'store' && store.picked;
    const key = JSON.stringify([app.mode, set, people, asker && asker.peer, late, this.hot, store.coins, store.wear, store.own, store.picked, party.ready, looks.key, looks.busy, looks.said, typeof account !== 'undefined' && account.label(), this.page, this.page === 'radio' && radio.key(), typeof rooms !== 'undefined' && rooms.key(), app.mode === 'count' ? Math.ceil(app.count) : 0]);
    this.board.paint(key, (g, b) => {
      b.plate(0, 0, 1100, 800, 56, '#141c3a'); b.plate(14, 14, 1072, 772, 46, '#1b2650');
      const purse = x => { b.plate(x, 40, 190, 72, 36, '#24305a'); g.beginPath(); g.arc(x + 42, 76, 20, 0, TAU); g.fillStyle = '#ffd42e'; g.fill(); b.text(String(store.coins), x + 76, 79, 38); };
      if (app.mode === 'count') { const n = Math.min(3, Math.ceil(app.count - .2)); b.text(n > 0 ? String(n) : 'Drop!', 550, 400, n > 0 ? 420 : 240, '#ffd42e', 'center', FAT); return; }
      if (this.page === 'online' && app.mode === 'lobby') { rooms.board(b); return; } if (this.page === 'radio' && app.mode === 'lobby') { radio.board(b); return; }
      if (inStore) {
        const { kind, id } = store.picked, shelf = SHELF[kind]; b.button('back', 40, 40, 190, 72, 'Lobby', { size: 36 }); b.text('Store', 260, 79, 62, '#fff', 'left', FAT); purse(870);
        KINDS.forEach((k, i) => b.button('tab:' + k, 40 + i * 257, 134, 247, 74, SHELF[k].name, { size: 34, on: k === kind }));
        [{ id: '', name: shelf.none, price: 0 }, ...shelf.items].forEach((it, i, every) => { const cols = every.length > 14 ? 8 : every.length > 12 ? 7 : every.length > 10 ? 6 : 5, wide = { 5: 194, 6: 160, 7: 134, 8: 115 }[cols], x = 40 + i % cols * (wide + 12), y = 228 + Math.floor(i / cols) * 214, hot = this.hot === `item:${kind}:${it.id}`, on = it.id === id; b.plate(x, y, wide, 202, 24, hot ? '#ffe98f' : '#dbe7fb', on ? '#ffd42e' : null); g.save(); g.beginPath(); g.roundRect(x, y, wide, 130, 24); g.clip(); g.drawImage(store.picture(kind, it.id), x + wide / 2 - 75, y - 6, 150, 150); g.restore(); b.text(it.name, x + wide / 2, y + 146, 25, '#141c3a', 'center', TEXT, 700, wide - 14); b.text(store.wear[kind] === it.id ? 'Wearing' : store.has(kind, it.id) ? 'Yours' : it.price + ' coins', x + wide / 2, y + 177, 24, '#2a55b8', 'center', TEXT, 700, wide - 14); b.spots.push({ id: `item:${kind}:${it.id}`, x, y, w: wide, h: 202 }); });
        const item = itemOf(kind, id); b.button('buy', 40, 668, 1020, 96, store.label(kind, id), { size: 54, font: FAT, fill: '#ffd42e', ink: '#141c3a', off: store.wear[kind] === id || (!store.has(kind, id) && store.coins < item.price) }); return;
      }
      b.text('Wobbers VR', 44, 80, 66, '#fff', 'left', FAT); b.button('radio', 668, 40, 186, 72, 'Radio', { size: 36, on: radio.on }); purse(870);
      Object.keys(MODES).forEach((m, i) => b.button('mode:' + m, 40 + i * 258, 134, 246, 88, MODES[m].name, { on: set.mode === m, off: !party.leading && set.mode !== m }));
      const online = typeof rooms !== 'undefined', row = MODES[set.mode].box ? [...(online ? [['online', rooms.inside ? 'Room ' + rooms.pretty() : 'Play online', { fill: '#1c9a5b' }]] : [])] : [['fill', `Bots: ${set.fill ? 'on' : 'off'}`, { on: set.fill, off: !party.leading || size === 1 }], ...(net.room ? [['mix', `Other squads: ${set.mix ? 'on' : 'off'}`, { on: set.mix, off: !party.leading }]] : []), ...(online ? [['online', rooms.inside ? 'Room ' + rooms.pretty() : 'Play online', { fill: '#1c9a5b' }]] : [])], wide = (1032 / row.length) - 12; row.forEach(([id, t, o], i) => b.button(id, 40 + i * (wide + 12), 238, wide, 80, t, { size: 34, ...o }));
      for (let k = 0; k < size; k++) { const p = people[k], x = 40 + k * 258; b.plate(x, 334, 246, 92, 24, p ? '#1f5eea' : '#24305a'); b.text(p ? (p.you ? 'You' : p.name) : set.fill && !MODES[set.mode].box ? 'Bot' : 'Empty', x + 123, p ? 366 : 380, 34, '#fff', 'center', TEXT, 700, 220); if (p) b.text(p.ready ? 'Ready' : 'Not ready', x + 123, 402, 24, p.ready ? '#ffd42e' : '#c9d6f7', 'center'); }
      if (asker) { b.text(`${net.nameOf(asker)} wants you in their squad`, 44, 480, 34, '#ffd42e', 'left', TEXT, 700, 600); b.button('join', 728, 444, 160, 72, 'Join', { size: 34, on: true }); b.button('nope', 900, 444, 160, 72, 'Not now', { size: 30 }); }
      else { b.text(party.ready && (party.seek || late.startsWith('Waiting')) ? late : 'Point and pull the trigger. Grip picks up guns.', 44, 480, 30, '#c9d6f7', 'left', TEXT, 500, 650); b.button('shader', 712, 444, 348, 72, looks.said || 'Shaders: ' + LOOKS[looks.key].name, { size: 32, off: looks.busy }); }
      const meta = typeof account !== 'undefined' && account.on; b.button('shop', 40, 534, meta ? 375 : 762, 100, 'Store', { size: 50, font: FAT, fill: '#6a35c9' }); if (meta) b.button('meta', 427, 534, 375, 100, account.label(), { size: 36, off: account.busy }); if (people.length > 1 || !party.leading) b.button('leave', 814, 534, 246, 100, 'Leave squad', { size: 34 }); else b.button('exit', 814, 534, 246, 100, 'Leave VR', { size: 34 });
      b.button('ready', 40, 650, 1020, 114, party.seek ? 'Cancel' : party.ready ? 'Not ready' : 'Ready', { size: 66, font: FAT, fill: party.ready ? '#fff' : '#ffd42e', ink: '#141c3a' });
    });
  },

  render(pose, dt) {
    const inLobby = ['lobby', 'count', 'store'].includes(app.mode), m = app.match, you = inLobby ? this.me : m.player; if (!you.hands) you.holdThings(m, m ? m.now : 0, dt); const S = sceneNow(), eye = S.head = you.eye(), look = qrot(you.view(), [0, 0, 1]), { turn, o, at } = this.place(you);
    S.focus = add([eye[0], you.pos[1], eye[2]], mul(norm(flat(look)), inLobby ? 1 : 12)); S.shadowRadius = inLobby ? 9 : you.how === 6 ? 15 : you.landed ? 24 : 70; if (you.how === 6) S.focus = [...you.pos];
    const face = (panel, p) => panel.put(p, qlook(sub(p, eye))), hot = this.hot; this.hot = null;
    if (inLobby) {
      dress(you, S); S.solids.push({ mesh: meshes.disc, m: m4(add(this.stood, [0, -.06, 0]), [0, 0, 0, 1]) }); const T = this.twin; S.skins.push({ mesh: meshes.wobbler, bones: T.bones, team: BLUE }); clothe({ bones: T.bones, hat: T.hat, look: you.look }, BLUE, S);
      // Pointing: a line from whichever hand is on the board
      let shown = null; this.pads.forEach((pad, k) => { const p = at(pad.p), d = qrot(qmul(turn, pad.q), [0, 0, 1]), a = this.board.aim(p, d); if (a && (!shown || k === 1)) shown = { k, p, d, a }; });
      if (shown) { const { k, p, d, a } = shown; this.hot = a.spot ? a.spot.id : null; S.lines.push({ a: mad(p, d, .06), b: mad(p, d, a.t), c: a.spot ? [1, .83, .18] : [.8, .9, 1], a0: .9, a1: .9, w: .008 }); S.dots.push({ p: mad(p, d, a.t - .01), size: .03, c: [1, 1, 1], a: 1, glow: 0 }); if (this.hot !== hot && this.hot) this.tick(k); }
      this.pads.forEach((pad, k) => { const on = pad.trigger > .55, pressed = on && !pad.pull; pad.pull = on; if (pressed && shown && shown.k === k && this.hot && app.mode !== 'count') { this.act(this.hot); this.tick(k); } });
      this.paintBoard(); S.panels.push(this.board.scene());
    } else if (you.trying && you.trying.scene) { this.blinkers.put(mad(eye, look, 1), you.view()); S.panels.push(this.blinkers.scene(.8, true)); S.focus = [...Course.base]; S.shadowRadius = 4;
    } else {
      const free = 1 - this.gunHand, k = you.gun ? free : 0, hand = you.hands[k], to = norm(sub(hand.p, eye)), g = you.gun;
      if (!this.braced && !this.nade && dot(to, look) > .8 && !(g && !g.bare && len(sub(hand.p, g.pos)) < .24)) { // your health and orbs float over your free hand when you look at it
        this.wrist.paint(Math.floor(app.time * 7), (c, b) => { b.plate(0, 0, 320, 132, 30, '#fff'); c.save(); c.translate(0, -308); b.plate(12, 324, 296, 30, 15, '#c9d3ea'); b.plate(12, 324, Math.max(30, 296 * you.health / 100), 30, 15, '#1f5eea'); if (you.over > 1) b.plate(12, 324, Math.max(20, 296 * you.over / OVER.most), 9, 4, '#4fd8ff'); b.text(`${Math.ceil(you.health + you.over)}`, 160, 340, 24, you.health > 45 ? '#fff' : '#141c3a', 'center'); b.text(`${m.left} left`, 16, 380, 27, '#e02b1c'); b.text(m.zoneText.replace('Gaps shut in', 'Shuts'), 304, 380, 27, '#6a35c9', 'right'); b.text(you.nades.length ? `${NADES[you.nades[0]].name}${you.nades.length > 1 ? ' +' + (you.nades.length - 1) : ''}` : you.curses.length ? you.curses.map(c => CURSES[c].name).join(', ') : runesOf(you).map(i => BLESSINGS[i].name).join(', '), 160, 416, 24, you.curses.length && !you.nades.length ? '#e02b1c' : '#141c3a', 'center', TEXT, 700, 296); c.restore(); });
        face(this.wrist, add(hand.p, [0, .13 * this.size, 0])); S.panels.push(this.wrist.scene(this.items.some(o => o && (o.kind === 'mag' || o.kind === 'rack')) ? 0 : sat((dot(to, look) - .8) * 12)));
      }
      [[g, this.ammo], [you.off, this.ammo2]].forEach(([g, panel], n) => { if (!g || g.endless) return; const none = !g.ammo && g.dry; const word = g.ready ? 'reload' : none ? 'no ammo' : g.out ? (g.ammo ? 'shut it' : 'load it') : g.slack ? (g.type === 'Shotgun' ? 'pump it' : 'pull it') : ''; panel.paint(word || g.ammo + g.type + g.spare, (c, b) => { b.plate(0, 0, 160, 80, 26, none ? 'rgb(200 30 20 / .9)' : 'rgb(20 28 58 / .8)'); if (word) b.text(word, 80, 43, 34, '#fff', 'center', FAT); else { b.text(String(g.ammo), g.bare || g.shakes ? 80 : 58, 43, 54, g.ammo ? '#fff' : '#ff8a7d', 'center', FAT); if (!g.bare && !g.shakes) b.text(String(g.spare), 122, 48, 28, '#c9d6f7', 'center', FAT); } }); face(panel, add(g.pos, qrot(g.rot, [((n ? 1 - this.gunHand : this.gunHand) ? -1 : 1) * (g.front ? .085 : .075), g.barrel + .004, g.front ? .03 : .01]))); S.panels.push(panel.scene()); }); // next to the gun, on the inside, so it's never in front of what you're aiming at
      if (you.alive) this.wearing(you, S, eye, m); bag.tend(you, S, at, turn); toys.board(you, S, at, turn);
      if (g && you.alive && !S.lens) { const at = add(g.pos, qrot(g.rot, [0, g.barrel + .115, .06])), M = m4(at, qlook(sub(at, eye), qrot(g.rot, [0, 1, 0]))); for (let a = 0; a < 3; a++) { M[a] *= .15; M[4 + a] *= .15; } scope(you, S, M); } // the periscope barrel's window, unless you're looking down a scope: there's one of those pictures a frame
      { const s = hyp(you.vel[0], you.fallSpeed, you.vel[2]), a = you.how >= 2 && you.how <= 4 ? sat((s - 6) / 12) * .75 : you.how === 8 ? sat((s - 9) / 14) * .45 : 0; this.dim = mix(this.dim || 0, a, 1 - Math.exp(-6 * dt)); if (this.dim > .03) { this.blinkers.put(mad(eye, look, 1), you.view()); S.panels.push(this.blinkers.scene(this.dim, true)); } } // flying, sliding or on a cable: darker edges are easier on the stomach
      if (hurtGlow > .02) { this.hurt.put(mad(eye, look, .42), you.view()); S.panels.push(this.hurt.scene(hurtGlow, true)); }
      // Messages drift along in front of you
      const words = you.trying ? [$('say').textContent, you.trying.scene ? tips.hint('hSteer', 'Stretch out your arms and tip them to steer', dt) : ''] : app.mode === 'over' ? [$('result').textContent, $('pay').textContent + '   Press X for the lobby'] : [$('say').textContent, you.alive || m.over ? (this.loading(you, dt) || (you.ride ? (you.ride.whale ? tips.hint('hWhale', 'Press A to jump', dt) : you.ride.cannon ? tips.hint('hCannon', 'Look, then pull the trigger', dt) : you.ride.car ? (you.ride.seat === 0 && you.ride.car.speed < 1 ? tips.hint('hCar', 'Grip the wheel. Right trigger goes, left stops, A jumps out', dt) : '') : tips.hint('hCable', 'Let go to drop', dt)) : you.offer ? (you.offer.stone ? tips.hint('hSoul', 'Squeeze your grip over the bowl to drop a soul in', dt) : you.offer.chest ? tips.hint('hChest', 'Grip to open the chest', dt) : you.offer.car ? tips.hint('hHop', 'Grip to hop in', dt) : you.offer.cannon ? tips.hint('hLoad', 'Grip to climb in', dt) : tips.hint('hZip', 'Grip the cable', dt)) : you.near ? tips.hint('hGrab', 'Grip to pick it up', dt) : '')) : 'Press X for the lobby']; const goal = norm(add(flat(look), [0, .1, 0])); if (words[1] && words[0].includes(words[1])) words[1] = ''; this.drift = this.drift ? norm(mix3(this.drift, goal, 1 - Math.exp(-3.5 * dt))) : goal;
      if ((words[0] || words[1]) && !app.chart && !toys.at) { this.shout.paint(words.join('|'), (c, b) => { c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, y, s, f] of [[words[0], 92, 76, FAT], [words[1], 200, 40, TEXT]]) { c.font = `${f === FAT ? 400 : 700} ${s}px ${f}`; c.lineWidth = s * .22; c.strokeStyle = '#141c3a'; c.strokeText(t, 512, y, 990); c.fillStyle = f === FAT ? '#fff' : '#ffd42e'; c.fillText(t, 512, y, 990); } }); face(this.shout, mad(eye, this.drift, 1.9)); S.panels.push(this.shout.scene(1, true)); }
    }
    const layer = this.session.renderState.baseLayer; render.shadows(S); if (S.lens) S.lens();
    const views = [], near = this.close(you, eye, look); for (const v of pose.views) { const w = layer.getViewport(v); if (!w || !w.width) continue; const e = fromXR(v.transform), P = new Float32Array(v.projectionMatrix); for (let k = 8; k < 12; k++) P[k] = -P[k]; P[10] = (1100 + near) / (1100 - near); P[14] = -2200 * near / (1100 - near); e.p[1] += this.lift; views.push({ eye: at(e.p), turn: qmul(turn, e.q), proj: P, x: w.x, y: w.y, w: w.width, h: w.height }); }
    render.eyes(S, app.time, { fb: layer.framebuffer, w: layer.framebufferWidth, h: layer.framebufferHeight }, views); this.fit(); this.soft();
  },
  /* How near is the nearest thing in front of your eyes? Your hands, or what's in them. Whatever is nearer than this doesn't get drawn, and the further off it can be, the finer everything in the distance is measured. */
  close(you, eye, look) {
    const z = sizeOf(you); let far = .3 * z; const see = (p, r) => { far = Math.min(far, (p[0] - eye[0]) * look[0] + (p[1] - eye[1]) * look[1] + (p[2] - eye[2]) * look[2] - r * z); }; for (const h of you.hands || []) if (h) see(h.p, .15);
    for (const g of [you.gun, you.off]) if (g) { const f = qrot(g.rot, [0, 0, 1]); for (let k = -.35; k < 1.2; k += .25) see(mad(add(g.pos, [0, .06, 0]), f, k), .1); } return clamp(far * .5, .05 * z, .15 * z);
  },
  /* What you carry on you: runes, magazines, and whatever is in your hands. Plus what you see down a scope. */
  wearing(you, S, eye, match) {
    const t = app.time, z = sizeOf(you), M = meshes.items, now = match.now, carrying = this.items.some(o => o && o.kind === 'blessing');
    for (const s of [0, 1, 2]) { const id = you.gifts[s]; if (!id && !carrying) continue; const o = this.slot(you, s); if (id) { const wait = BLESSINGS[id].shout && now < (you.cool[id] || 0); runeScene(S, id, o.p, o.q, o.s, wait ? .15 : .8 + .25 * Math.sin(t * 4 + s)); } else S.solids.push({ mesh: M.runeStone, m: m4(o.p, o.q, o.s), noShadow: true, flash: .25 + .2 * Math.sin(t * 8) }); }
    for (const k of [0, 1]) { // full magazines, at both hips. They glow when the gun is empty, and the one under your hand jumps up a little.
      const g = this.gunIn(you, 1 - k) || you.gun; if (!this.needs(g) || this.items.some(o => o && o.kind === 'mag')) continue; const empty = g.out || g.ammo <= 0, p = this.pouch(you, k), o = this.pouch(you, 1 - k), beat = .5 + .5 * Math.sin(t * 7), here = this.pads.some((q, j) => q.mag > 1 && you.hands[j] && len(sub(you.hands[j].p, p)) <= len(sub(you.hands[j].p, o)));
      this.ammoAt(S, g.type, here ? add(p, [0, .03 * z, 0]) : p, qmul(qaxis([0, 1, 0], you.body.yaw), qeuler(0, (GUN_KIT[g.type] || {}).kind === 'shell' ? 0 : k ? 90 : -90, 0)), z * (here ? 1.45 : empty ? 1.25 : 1.1), true, here ? .16 : empty ? .1 * beat : 0); if (empty || here) S.dots.push({ p, size: (here ? .5 : .42) * z, c: [1, .8, .25], a: here ? .55 : .18 + .22 * beat, glow: 1 });
    }
    this.items.forEach((o, k) => { if (!o) return; const h = you.hands[k], p = add(h.p, qrot(h.q, mul([0, .02, .07], z))); if (o.kind === 'blessing') runeScene(S, o.id, p, h.q, .2 * z, 1.1); else if (o.kind === 'rack') return; else if (o.kind === 'mag') { const t = o.last, free = add(h.p, qrot(h.q, mul([0, .075, .02], z))); if (t && you.gun === t.g && o.snap > 0) { const K = t.K, u = o.snap * o.snap * (3 - 2 * o.snap), w = add(t.g.pos, qrot(t.g.rot, mad(K.well, t.F, t.far))), q = K.kind === 'bottle' ? qmul(t.g.rot, qaxis([0, 0, 1], Math.PI)) : t.g.rot; this.ammoAt(S, o.type, mix3(free, w, u), qmix(h.q, q, u), mix(z, 1, u), false, (.35 + .25 * Math.sin(t_() * 14)) * u, o.n); } else this.ammoAt(S, o.type, free, h.q, z, false, 0, o.n); } else { S.solids.push({ mesh: M[o.id], m: m4(p, h.q) }); const s = this.snapSpot(you, o.id, p, .4); if (s) S.solids.push({ mesh: M[o.id], m: m4(s.at, s.g.rot), flash: s.d < .24 ? .6 + .3 * Math.sin(t * 20) : .2, noShadow: true }); } });
    if (this.nade) { const h = you.hands[this.nade.k], p = add(h.p, qrot(h.q, mul([0, 0, .075], z))); S.solids.push({ mesh: M[this.nade.type], m: m4(p, h.q, z) }); if (!this.nade.out) S.solids.push({ mesh: M.pin, m: m4(add(p, qrot(h.q, mul([0, .115, 0], z))), h.q, z), flash: .2 + .2 * Math.sin(t * 9) }); else S.dots.push({ p, size: .3, c: [1, .75, .3], a: .5 + .4 * Math.sin(t * 30), glow: 1 }); }
    for (const g of [you.gun, you.off]) { // down the scope: hold it up to your eye
      if (!g || !g.takes_ || !g.sights.length) continue; const n = g.tops.findLastIndex(o => PARTS_LIST[o].eye), id = g.tops[n], dot_ = n < 0, at_ = dot_ ? g.tops.indexOf('dot') : n, P = PARTS_LIST[g.tops[at_]], v = add(g.spotOf(g.tops[at_], at_), dot_ ? [0, .042, .01] : [0, P.eye[0], P.eye[1]]), p = add(g.pos, qrot(g.rot, v)), f = qrot(g.rot, [0, 0, 1]), to = sub(p, eye), l = len(to); if (l > .6 || dot(to, f) / l < .75) continue;
      if (dot_) { S.dots.push({ p: mad(p, f, 9), size: .11, c: [1, .15, .1], a: 1, glow: 1 }); continue; } const r = P.eye[2] * 1.9, W = m4(p, qmul(g.rot, [0, 0, 0, 1])), flip = new Float32Array(W); for (let a = 0; a < 3; a++) { flip[a] *= r; flip[4 + a] *= -r; } const view = { tex: meshes.window, m: flip, a: 2 }, seen = clamp(2 * Math.atan(r / Math.max(.07, l)) / DEG, 8, 60), from = id === 'peri' ? add(g.pos, qrot(g.rot, add(g.spotOf(id, n), [0, PEEK.sight, .08]))) : mad(g.muzzle(), f, .05);
      S.lens = () => { view.tex = render.lens(S, app.time, from, g.rot, clamp(seen / g.zoom, 1.2, 140)); }; S.panels.push(view); if (id !== 'peri') S.dots.push({ p: mad(p, f, -.003), size: .004, c: [1, .1, .1], a: 1, glow: 0 }); break;
    }
  },
  tick(k) { this.pulse(k, 18, .35); }
};
