'use strict';
/* Moving for real. When somebody plays in a headset, their friends see what they really do: the head turning and nodding, both hands, which way the
   wrists are turned, how far the fingers are closed, leaning, crouching and stepping about.
   The headset tells friends about it 20 times a second, in 48 letters (net.js). On the other side the same string puppet hangs from the same head and hands
   as in the headset itself (body.js), a tenth of a second behind, so that it always moves smoothly. */
const NO_TURN = [0, 0, 0, 1];
const PINS = [BONE.hips, BONE.chest, BONE.head, BONE.head, BONE.head, BONE.armL, BONE.foreL, BONE.handL, BONE.armR, BONE.foreR, BONE.handR, BONE.thighL, BONE.shinL, BONE.shinL, BONE.thighR, BONE.shinR, BONE.shinR]; // the bone each of a wobbler's 17 points sits on
/* Where your feet go in a car, measured from the seat: [out to the side, up, forward] */
const FOOTREST = { car: [.13, -.4, .44], truck: [.14, -.36, .46], bike: [.27, -.56, .24] };

const moves = {
  styles: ['grip', 'under', 'cup', 'point', 'open'], kinds: ['', 'mag', 'nade', 'part', 'blessing'], told: 0,
  shelf(kind) { return kind === 'mag' ? Object.keys(GUNS) : kind === 'nade' ? NADE_NAMES : kind === 'part' ? PART_NAMES : BLESSING_NAMES; },

  /* ---------------- in the headset: saying it ---------------- */
  /* A turn: which of its four numbers is the biggest, then the other three. A place: three numbers, no further than "wide" from the middle. */
  turn(o, q) { let big = 0; for (let k = 1; k < 4; k++) if (Math.abs(q[k]) > Math.abs(q[big])) big = k; const s = q[big] < 0 ? -1 : 1; o.put(big, 2); for (let k = 0; k < 4; k++) if (k !== big) o.put((q[k] * s * Math.SQRT1_2 + .5) * 1023, 10); },
  spot(o, v, wide) { for (const x of v) o.put((x / wide + 1) * 511.5, 10); },
  /* What a hand is carrying: a magazine, an orb, a gun part or a rune */
  carried(k) {
    const it = vr.items[k], n = vr.nade && vr.nade.k === k ? ['nade', vr.nade.type] : !it ? null : it.kind === 'mag' ? ['mag', it.type] : it.kind === 'part' || it.kind === 'blessing' ? [it.kind, it.id] : null;
    const kind = n ? this.kinds.indexOf(n[0]) : 0, id = n ? this.shelf(n[0]).indexOf(n[1]) : 0; return id < 0 || id > 63 ? [0, 0] : [kind, id];
  },
  /* base: what it's all measured from. In a car that's the seat, tilt and all. In the lobby it's your spot, facing the board. Anywhere else it's the ground under you, and then "at" says where that is. */
  tell(you, base, at) {
    const o = new Pack(), back = qinv(base.q), from = v => qrot(back, sub(v, base.p)), head = from(you.head.p); if (!at) { const l = Math.hypot(head[0], head[2]), k = l > .01 && !(you.ride && you.ride.car) ? Math.tanh(l / .5) * .5 / l : 1; head[0] *= k; head[2] *= k; } // you can wander off in the lobby, but nobody sees you leave the stage
    const shift = sub(head, from(you.head.p));
    o.put(Math.round(performance.now() / 10) & 1023, 10).put((vr.size - .8) * 62, 5).put(vr.gunHand, 1).put(at ? 1 : 0, 1); if (at) o.put((at[0] + 655) * 100, 17).put((at[1] + 100) * 100, 16).put((at[2] + 655) * 100, 17);
    this.spot(o, [head[0], head[1] - 1.3, head[2]], 1.7); this.turn(o, qmul(back, you.head.q));
    you.hands.forEach((h, k) => { const it = this.carried(k); this.spot(o, sub(add(from(h.p), shift), head), 1.28); this.turn(o, qmul(back, h.q)); o.put(this.styles.indexOf(h.style), 3).put(h.close === undefined ? 0 : 1 + sat(h.close) * 14, 4).put(it[0], 3).put(it[1], 6); });
    return o.text;
  },
  /* Every frame, as soon as your hands are where they belong. */
  share(you, match) {
    const t = performance.now(); if (t - this.told < (typeof rooms !== 'undefined' ? 48 : 70) || !net.peers.length) return; let b = null;
    if (['lobby', 'count', 'store'].includes(app.mode)) { if (party.people().length > 1) { const { out } = lobby.axes(), p = mad(STAGE, out, 1.25); p[1] = STAGE[1]; b = this.tell(you, { p, q: qaxis([0, 1, 0], Math.atan2(-out[0], -out[2])) }); } }
    else if (match && match.online && match.player === you && you.alive) { const car = you.ride && you.ride.car; b = car ? this.tell(you, car.seatOf(you.ride.seat)) : this.tell(you, { p: you.pos, q: NO_TURN }, you.pos); }
    if (b) { this.told = t; net.set({ b }); }
  },

  /* ---------------- everybody else: hearing it ---------------- */
  read(text) {
    const u = new Unpack(text), spot = wide => [0, 0, 0].map(() => (u.get(10) / 511.5 - 1) * wide), turn = () => { const big = u.get(2), q = [0, 0, 0, 0]; let left = 1; for (let k = 0; k < 4; k++) if (k !== big) { q[k] = (u.get(10) / 1023 - .5) / Math.SQRT1_2; left -= q[k] * q[k]; } q[big] = Math.sqrt(Math.max(0, left)); return qnorm(q); };
    if (u.left < 240) return null; const s = { c: u.get(10), size: .8 + u.get(5) / 62, main: u.get(1), at: u.get(1) ? [u.get(17) / 100 - 655, u.get(16) / 100 - 100, u.get(17) / 100 - 655] : null }, head = spot(1.7); head[1] += 1.3; s.head = { p: head, q: turn() };
    s.hands = [0, 1].map(() => { const p = add(head, spot(1.28)), q = turn(), style = this.styles[u.get(3)] || 'open', c = u.get(4), kind = this.kinds[u.get(3)], n = u.get(6), id = kind && this.shelf(kind)[n]; return { p, q, style, close: c ? (c - 1) / 14 : undefined, item: id ? { kind, id } : null }; }); return s;
  },
  /* Sitting in a car: hips on the seat, feet on the floor. All in the world, or all measured from the seat. */
  sit(car, k, z, inside) { const R = FOOTREST[car.kind], S = inside ? { p: [0, 0, 0], q: NO_TURN } : car.seatOf(k); return { hips: S.p, yaw: inside ? 0 : car.yaw, feet: s => add(S.p, qrot(S.q, [R[0] * s * z, R[1] * z, R[2] * z])) }; },
  /* w: the wobbler that stands for them. text: the latest news, or nothing if they aren't in a headset. */
  hear(w, text) { if (typeof text !== 'string' || !text) { w.twin = null; return; } if (!w.twin) w.twin = new Twin(); w.twin.hear(text, !!w.spot); }
};

/* Somebody in a headset, seen by a friend. It takes over a wobbler from its springs, and gives it back when it goes floppy. */
class Twin {
  constructor() { Object.assign(this, { body: new Body(), log: [], text: '', lag: 0, wait: .1, heard: 0, u: 0, s: null, v: [0, 0, 0], feet: null, held: [], spare: new Eyes() }); }
  hear(text, lobby) {
    if (text === this.text) return; this.text = text; const s = moves.read(text), t = performance.now() / 1000, L = this.log; if (!s || (lobby && s.at)) return; if (t - this.heard > 2) L.length = 0; this.heard = t;
    // Their clock against ours. The quickest message tells how far apart the two are; one that took longer doesn't hold anybody up.
    const last = L[L.length - 1]; s.t = last ? last.t + (s.c - last.c & 1023) / 100 : t; this.lag = last ? Math.min(this.lag + .0005, t - s.t) : 0; L.push(s); if (L.length > 14) L.shift();
  }
  /* Everything at this very moment: between the two messages either side of it. */
  now(dt) {
    const L = this.log, T = performance.now() / 1000 - this.lag - this.wait; while (L.length > 1 && L[1].t <= T) L.shift(); const a = L[0], b = L[1], u = b ? clamp((T - a.t) / (b.t - a.t || 1), 0, 1) : 0, near = b && u > .5 ? b : a, same = b && !b.at === !a.at, from = same ? a : near, to = same ? b : near; // hopping in or out of a car: from now on it's measured from something else
    this.wait = !b && T > a.t + .02 ? (dt < .045 ? Math.min(.24, this.wait + dt * .4) : this.wait) : Math.max(.09, this.wait - dt * .008); // no news yet? Then stay a little further behind for a while
    let g = this.s; if (g && (!g.at !== !near.at || (g.at && len(sub(g.at, near.at)) > 6))) g = null; const k = g ? 1 - Math.exp(-dt * 40) : 1, slide = (p, x, y) => { const v = mix3(x, y, u); return p ? mix3(p, v, k) : v; }, spin = (p, x, y) => { const q = qmix(x, y, u); return p ? qmix(p, q, k) : q; };
    if (!g) this.body.ready = false;
    return this.s = { size: near.size, main: near.main, at: near.at && slide(g && g.at, from.at, to.at), head: { p: slide(g && g.head.p, from.head.p, to.head.p), q: spin(g && g.head.q, from.head.q, to.head.q) },
      hands: [0, 1].map(k => { const x = from.hands[k], y = to.hands[k], h = near.hands[k], p = g && g.hands[k], c = h.close; return { ...h, p: slide(p && p.p, x.p, y.p), q: spin(p && p.q, x.q, y.q), close: c === undefined ? undefined : p && p.close !== undefined ? mix(p.close, c, 1 - Math.exp(-dt * 22)) : c }; }) };
  }
  /* A bang nearby, a bullet, or the kick of their own gun: the chest gives a little. */
  jolt(push, k) { const b = this.body, F = [Math.sin(b.yaw), 0, Math.cos(b.yaw)]; b.tip[1] += clamp(dot(push, F) * k, -4, 4); b.spin[1] += clamp((push[0] * F[2] - push[2] * F[0]) * k, -4, 4); }

  /* Hangs the puppet from their head and hands, and tells the wobbler where all of its joints are. True: that's all there is to see. */
  lead(w, dt) {
    const m = app.match; if (!w.alive || w.stagger >= 1 || w.how === 5 || !this.log.length || (m && grooving(w, m))) { this.u = 0; this.s = this.feet = null; this.body.ready = false; this.held = []; return false; } // floppy, in a cannon, or made to dance
    const S = this.now(dt), car = !S.at && !w.spot && w.ride && w.ride.car, deck = S.at && w.how === 6 && w.deck, ride = car || deck, base = w.spot || (car ? car.seatOf(w.ride.seat) : { p: deck ? deck.p : S.at || [w.root[0], w.root[1] - .99, w.root[2]], q: NO_TURN }), z = sizeOf(w), size = S.size * z, B = this.body, out = B.bones;
    const place = o => ({ ...o, p: add(base.p, qrot(base.q, o.p)), q: qmul(base.q, o.q) }), hands = S.hands.map(place), H = ride ? S.head : place(S.head), feet = [H.p[0], ride ? 0 : base.p[1], H.p[2]];
    if (this.riding !== !!ride) { this.riding = !!ride; B.ready = false; this.feet = null; } // on something that moves, everything is worked out inside it and then carried along
    const t = performance.now() / 1000, real = clamp(t - (this.t || 0), .004, .5); this.t = t; if (this.feet) this.v = mix3(this.v, mul(sub(feet, this.feet), 1 / real), 1 - Math.exp(-real * 14)); else this.v = [0, 0, 0]; this.feet = feet;
    const under = ride ? 0 : floorAt(feet[0], feet[2], feet[1] + .42), up = feet[1] - under; B.eyes = this.u >= 1 ? w.eyes : this.spare;
    B.solve({ head: H, hands: ride ? S.hands : hands, floor: car ? H.p[1] - 1.13 * size : ride ? 0 : Math.abs(up) < .16 ? feet[1] : under, vel: ride ? [0, 0, 0] : this.v, air: !ride && (w.how === 1 || w.how === 2 || w.how === 4 || up > .3), size, seen: true, floorNear: ride ? (x, y_, y) => y : (x, z_, y) => floorAt(x, z_, y + .5), sit: car && moves.sit(car, 0, z, true) }, dt);
    let neck = B.neck, look = S.head.q; if (ride) { neck = add(base.p, qrot(base.q, neck)); const M = m4(base.p, base.q); for (let k = 0; k < BONES; k++) { const o = k * 16; for (let c = 0; c < 4; c++) { const x = out[o + c * 4], y = out[o + c * 4 + 1], v = out[o + c * 4 + 2]; for (let r = 0; r < 3; r++) out[o + c * 4 + r] = M[r] * x + M[4 + r] * y + M[8 + r] * v + (c === 3 ? M[12 + r] : 0); } } }
    look = qmul(base.q, look); this.u = Math.min(1, this.u + dt / .3); w.sole = ride ? [...base.p] : feet; w.yaw = B.yaw + (car ? car.yaw : 0); if (!ride) { w.root = [feet[0], feet[1] + .99, feet[2]]; w.vel = [this.v[0], 0, this.v[2]]; }
    const at = REST.map((r, k) => { const o = PINS[k] * 16, p = [0, 1, 2].map(a => out[o + a] * r[0] + out[o + 4 + a] * r[1] + out[o + 8 + a] * r[2] + out[o + 12 + a]); return z === 1 ? p : add(w.sole, mul(sub(p, w.sole), 1 / z)); });
    if (this.u >= 1) at.forEach((p, k) => { const v = mul(sub(p, w.p[k]), 1 / real), l = len(v); w.v[k] = l > 24 ? mul(v, 24 / l) : v; w.p[k] = p; });
    if (cursed(w, 'head')) { setBone(out, BONE.head, neck, look, size * 2.1, size * 2.1); w.eyes.put(out, neck, look, size * 2.1); }
    // What's in their hands: guns where they really point, and whatever else they've picked up
    this.held = hands; this.size = size; this.things = [[w.gun, hands[S.main]], [w.off, hands[1 - S.main]]]; if (this.u >= 1) { w.bones.set(out); this.arm(w, 1); return true; } return false;
  }
  arm(w, k) {
    const [[g, h], [o, i]] = this.things, put = (x, to) => { if (!x || !x.pos) return; x.pos = k < 1 ? mix3(x.pos, to.p, k) : to.p; x.rot = k < 1 ? qmix(x.rot, to.q, k) : to.q; };
    if (g && g.pair) { put(g, this.held[1]); if (g.other) put(g.other, this.held[0]); else g.other = { pos: this.held[0].p, rot: this.held[0].q }; } else if (g) put(g, h); if (o) put(o, i);
  }
  /* Getting up again, or coming out of a dance: a moment in between the two. */
  blend(w) { const a = w.bones, b = this.body.bones, k = smoothStep(0, 1, this.u); for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k; this.arm(w, k); }

  /* The magazine they're about to push in, the orb they're about to throw */
  scene(w, out) {
    if (this.u < 1) return; const M = meshes.items, z = sizeOf(w); for (const h of this.held) {
      const it = h.item; if (!it) continue; const p = add(h.p, qrot(h.q, mul([0, .02, .07], z)));
      if (it.kind === 'mag') vr.ammoAt(out, it.id, add(h.p, qrot(h.q, mul([0, .075, .02], z))), h.q, z, false, 0, 1); else if (it.kind === 'blessing') runeScene(out, it.id, p, h.q, .2 * z, 1.1); else if (M[it.id]) out.solids.push({ mesh: M[it.id], m: m4(p, h.q, z) });
    }
  }
}
