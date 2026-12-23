'use strict';
/* Your body: a string puppet, moved by where your head and hands are.
   In the headset those come from the headset and the controllers. On a normal screen the game makes them up from the camera.
   Hands go exactly where the controllers are, arms bend back to the shoulders, and the chest, hips and legs follow along with some wobble.
   Unity's PlayerBody.cs does the same sums in the same order. */

const BONE = Object.fromEntries(MODELS.wobbler.bones.map(([n], k) => [n, k])), PIVOT = MODELS.wobbler.bones.map(b => b.slice(1));
const setBone = (out, k, p, q, wide = 1, long = 1) => { // puts a bone's own pivot at p
  const [x, y, z, w] = q, o = k * 16, v = PIVOT[k];
  out[o] = (1 - 2 * (y * y + z * z)) * wide; out[o + 1] = 2 * (x * y + w * z) * wide; out[o + 2] = 2 * (x * z - w * y) * wide; out[o + 3] = 0;
  out[o + 4] = 2 * (x * y - w * z) * long; out[o + 5] = (1 - 2 * (x * x + z * z)) * long; out[o + 6] = 2 * (y * z + w * x) * long; out[o + 7] = 0;
  out[o + 8] = 2 * (x * z + w * y) * wide; out[o + 9] = 2 * (y * z - w * x) * wide; out[o + 10] = (1 - 2 * (x * x + y * y)) * wide; out[o + 11] = 0;
  for (let a = 0; a < 3; a++) out[o + 12 + a] = p[a] - (out[o + a] * v[0] + out[o + 4 + a] * v[1] + out[o + 8 + a] * v[2]);
  out[o + 15] = 1;
};

/* ---------------- hands ----------------
   The model's hand hangs down: fingers along F, thumb along U, palm facing in. */
const HAND_F = norm([0, -.966, .26]), HAND_U = norm([0, .26, .966]);
const handTurn = (palm, thumb, fingers) => qmul(qbasis(palm, thumb, fingers), qinv(qbasis([1, 0, 0], HAND_U, HAND_F))); // from the model's hand to the way we want it held
const tilt = 9 * DEG;
/* How a hand sits, in the space of a gun that points along Z: [turn, how far the fingers close, the thumb: how far in and how far forward, nudge]. Side 1 is the right hand. */
const HOLD = {
  grip: s => ({ q: handTurn([1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, -Math.sin(tilt), Math.cos(tilt)]), close: 1, thumb: [.6, .75], at: [0, 0, 0] }),
  under: s => ({ q: handTurn(norm([-.12 * s, -s, 0]), norm([s * .8, -.1, .6]), cross(norm([-.12 * s, -s, 0]), norm([s * .8, -.1, .6]))), close: .62, thumb: [1.05, -.25], at: [0, -.012, 0] }), // palm up, holding the front of a long gun
  cup: s => ({ q: handTurn(norm([1, 0, .25 * s]), [0, .97, .24], cross(norm([1, 0, .25 * s]), [0, .97, .24])), close: .85, thumb: [.5, .7], at: [s * .022, -.022, .012] }), // wrapped round the other hand, for pistols
  point: s => ({ q: handTurn([1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, -Math.sin(tilt), Math.cos(tilt)]), close: -.06, thumb: [-.2, -.35], at: [0, 0, 0] }), // finger guns!
  open: s => ({ q: handTurn([1, 0, 0], [0, 1, 0], [0, 0, 1]), close: .2, thumb: [.3, .3], at: [0, 0, 0] })
};
const HOLDS = Object.fromEntries(Object.entries(HOLD).map(([k, f]) => [k, [f(-1), f(1)]]));
const PALM = [-1, 1].map(s => [s * .207, .767, .036]); // the middle of a closed fist

/* side: 0 left, 1 right. grip: { p, q } where a gun's handle would be. Returns where the wrist ends up. */
function handFrom(side, grip, style, size = 1) {
  const h = HOLDS[style][side], q = qmul(grip.q, h.q), at = add(grip.p, qrot(grip.q, mul(h.at, size)));
  return { q, wrist: mad(at, qrot(q, sub(PIVOT[side ? BONE.handR : BONE.handL], PALM[side])), size) };
}
function poseHand(out, side, wrist, q, close, thumb, size = 1) {
  const s = side ? 1 : -1, b = side ? BONE.handR : BONE.handL, R = PIVOT;
  const f1 = qmul(q, qaxis(HAND_U, -s * (.12 + close * 1.25))), f2 = qmul(f1, qaxis(HAND_U, -s * (.1 + close * 1.45))), th = qmul(q, qmul(qaxis(HAND_F, s * thumb[0]), qaxis([1, 0, 0], thumb[1])));
  const p1 = mad(wrist, qrot(q, sub(R[b + 1], R[b])), size), p2 = mad(p1, qrot(f1, sub(R[b + 2], R[b + 1])), size), p3 = mad(wrist, qrot(q, sub(R[b + 3], R[b])), size);
  setBone(out, b, wrist, q, size, size); setBone(out, b + 1, p1, f1, size, size); setBone(out, b + 2, p2, f2, size, size); setBone(out, b + 3, p3, th, size, size);
}

/* ---------------- googly eyes ----------------
   Each pupil is a loose black disc behind a window: it falls to the bottom, slides about, and rattles off the rim whenever the head moves. */
const EYE_AT = [-1, 1].map(s => [s * 0.063, 1.652, 0.121]), EYE_BIG = 2.65, PUPIL_BIG = 2.6, EYE_PLAY = 0.0296, EYE_BALL = [0.0607, 0.048]; // how wide the eyeballs are, and how far they stick out
class Eyes {
  constructor() { this.j = [[0, -EYE_PLAY, 0, 0], [0, -EYE_PLAY, 0, 0]]; this.at = this.v = null; }
  set p(v) { this.at = this.v = null; } // moved somewhere else in one go: that's not a shake
  carry(d) { if (this.at) this.at = this.at.map(q => add(q, d)); }
  step(p, q, dt) {
    if (dt <= 0) return; const H = PIVOT[BONE.head], at = EYE_AT.map(e => add(p, qrot(q, sub(e, H)))); if (!this.at) { this.at = at; this.v = [[0, 0, 0], [0, 0, 0]]; } const back = qinv(q);
    this.j.forEach((e, k) => {
      let v = mul(sub(at[k], this.at[k]), 1 / dt); if (len(v) > 40) v = [...this.v[k]]; const a = mul(sub(v, this.v[k]), 1 / dt), l = len(a), pull = qrot(back, add(mul(a, -.3 * Math.min(1, 45 / (l || 1))), [0, -5.5, 0])); this.at[k] = at[k]; this.v[k] = v;
      const n = Math.max(1, Math.ceil(dt * 240)), h = Math.min(dt, .1) / n, rub = Math.exp(-(k ? 1.5 : 1.1) * h), bounce = k ? .62 : .72; // no two eyes roll quite the same
      for (let i = 0; i < n; i++) {
        e[2] = (e[2] + pull[0] * (k ? .85 : 1.15) * h) * rub; e[3] = (e[3] + pull[1] * (k ? 1.12 : .92) * h) * rub; e[0] += e[2] * h; e[1] += e[3] * h; const r = Math.hypot(e[0], e[1]); if (r <= EYE_PLAY) continue;
        const nx = e[0] / r, ny = e[1] / r, out = e[2] * nx + e[3] * ny; e[0] = nx * EYE_PLAY; e[1] = ny * EYE_PLAY; if (out > 0) { const kick = out > .05 ? 1 + bounce : 1; e[2] -= nx * out * kick; e[3] -= ny * out * kick; }
      }
    });
  }
  /* neck and turn of the head, and how big it is */
  put(out, neck, q, s) {
    const H = PIVOT[BONE.head]; for (const k of [0, 1]) { const e = this.j[k], at = mad(neck, qrot(q, sub(EYE_AT[k], H)), s); setBone(out, k ? BONE.eyeR : BONE.eyeL, at, q, EYE_BIG * s, EYE_BIG * s); const [R, D] = EYE_BALL, z = D * Math.sqrt(Math.max(0, 1 - (e[0] * e[0] + e[1] * e[1]) / (R * R))), n = norm([e[0] / (R * R), e[1] / (R * R), z / (D * D)]); setBone(out, k ? BONE.pupilR : BONE.pupilL, mad(at, qrot(q, [e[0] + n[0] * .0012, e[1] + n[1] * .0012, z + n[2] * .0012]), s), qmul(q, qfrom([0, 0, 1], n)), PUPIL_BIG * s, PUPIL_BIG * s); }
  }
}

/* ---------------- arms and legs ---------------- */
/* Where the elbow or knee goes when a limb of two parts reaches from a to b, bending toward "pole". Stretches a little if b is too far. */
function bendLimb(a, b, l1, l2, pole) {
  let to = sub(b, a), d = len(to); const reach = (l1 + l2) * .995, k = d > reach ? d / reach : 1; l1 *= k; l2 *= k; d = clamp(d, Math.abs(l1 - l2) + .02, l1 + l2);
  const dir = norm(to), side = norm(mad(pole, dir, -dot(pole, dir))), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  return { mid: add(mad(a, dir, l1 * c), mul(side, l1 * Math.sqrt(1 - c * c))), side, k };
}
/* Turn a limb bone so it runs from p to q, with its front facing "front". */
const limbTurn = (rest, p, q, front) => { const y = norm(sub(p, q)), z = norm(mad(front, y, -dot(front, y))), ry = norm(mul(rest, -1)), rz = norm(mad([0, 0, 1], ry, -ry[2])); return qmul(qbasis(cross(y, z), y, z), qinv(qbasis(cross(ry, rz), ry, rz))); };
/* Turn "from" part of the way round the axis toward "to". */
const twist = (from, to, axis, k) => { const a = norm(mad(from, axis, -dot(from, axis))), b = norm(mad(to, axis, -dot(to, axis))), t = Math.atan2(dot(axis, cross(a, b)), dot(a, b)); return qrot(qaxis(axis, clamp(t, -2.4, 2.4) * k), a); };

const restTo = (a, b) => sub(PIVOT[BONE[b]], PIVOT[BONE[a]]), ANKLE = [-1, 1].map(s => [s * .1085, .095, -.0407]);
const SPINE = PIVOT[BONE.head][1] - PIVOT[BONE.hips][1], EYES = [0, .124, .103]; // from the top of the neck to between the eyes

class Body {
  constructor() { this.bones = new Float32Array(BONES * 16); this.shade = new Float32Array(BONES * 16); this.ready = false; this.eyes = new Eyes(); this.yaw = 0; this.tip = [0, 0]; this.spin = [0, 0]; this.sag = 0; this.sagV = 0; this.back = [0, 0, 0]; }
  reset() { this.ready = false; }

  /* A shot: the chest is knocked back and twisted toward the shoulder that took it, and the hips give a little. */
  kick(power, side) {
    this.tip[1] -= power * 2.6; this.spin[1] += side * power * 3.6; this.sagV -= power * .55; this.back = add(this.back, mul([Math.sin(this.yaw), 0, Math.cos(this.yaw)], -power * .55));
  }

  /* head: { p, q } between the eyes. hands: [left, right], each { p, q, style, close, thumb }. floor: height of the ground under you.
     size: 1 = the model's own height. seen: false hides the head, because you're inside it. sit: in a car, { hips, yaw, feet }. */
  solve({ head, hands, floor, vel = [0, 0, 0], air = false, size = 1, seen = true, floorNear, sit }, dt) {
    const s = size, out = this.bones; dt = Math.min(dt, .05);
    // Which way the chest faces: where you look, and a bit of where your hands are.
    let f = qrot(head.q, [0, 0, 1]); if (Math.abs(f[1]) > .8) f = mix3(f, mul(qrot(head.q, [0, 1, 0]), -Math.sign(f[1])), sat((Math.abs(f[1]) - .8) * 8));
    let want = Math.atan2(f[0], f[2]); const mid = flat(sub(mix3(hands[0].p, hands[1].p, .5), head.p)); if (len(mid) > .14) want += clamp(angleDelta(want, Math.atan2(mid[0], mid[2])), -.6, .6) * .35; if (sit) want = sit.yaw + clamp(angleDelta(sit.yaw, want), -.75, .75);
    const speed = Math.hypot(vel[0], vel[2]);
    if (!this.ready) { this.yaw = want; this.tip = [0, 0]; this.spin = [0, 0]; this.sag = 0; this.sagV = 0; this.back = [0, 0, 0]; this.swing = [0, 0, 0]; this.feet = null; }
    let turn = angleDelta(this.yaw, want); this.yaw += turn * (1 - Math.exp(-(speed > .6 ? 11 : Math.abs(turn) > .55 ? 8 : 2.5) * dt)); turn = angleDelta(this.yaw, want); if (Math.abs(turn) > 1.15) this.yaw += turn - Math.sign(turn) * 1.15;
    const F = [Math.sin(this.yaw), 0, Math.cos(this.yaw)], X = [F[2], 0, -F[0]];

    // Springs: being knocked back by a shot, and swaying when you start and stop.
    const spring = (v, k, c) => { v[1] += (-k * v[0] - c * v[1]) * dt; v[0] += v[1] * dt; };
    spring(this.tip, 190, 13); spring(this.spin, 230, 14); this.sagV += (-260 * this.sag - 16 * this.sagV) * dt; this.sag = clamp(this.sag + this.sagV * dt, -.09, .03);
    this.back = mul(this.back, Math.exp(-9 * dt));

    // Neck, then hips hanging under it.
    const neck = add(head.p, qrot(head.q, mul([-EYES[0], -EYES[1], -EYES[2] - (seen ? 0 : .055)], s))), stand = floor + PIVOT[BONE.hips][1] * s;
    const goal = [neck[0], Math.min(neck[1] - SPINE * s * .99, air ? 1e9 : stand) + this.sag, neck[2]]; for (const a of [0, 2]) goal[a] -= F[a] * .015 * s;
    if (sit) { goal[0] = sit.hips[0]; goal[1] = sit.hips[1]; goal[2] = sit.hips[2]; } else if (seen && !air && this.feet && speed < .7) for (const a of [0, 2]) goal[a] += clamp((this.feet[0].p[a] + this.feet[1].p[a]) / 2 - neck[a], -.4, .4) * .6 * (1 - speed / .7); // lean over, and your feet stay where they are
    if (!this.ready || sit) { this.hips = [...goal]; if (sit) this.swing = [0, 0, 0]; }
    if (len(sub(this.hips, goal)) > 1.2) { this.hips = [...goal]; this.swing = [0, 0, 0]; this.feet = null; }
    for (let a = 0; a < 3; a++) { const k = a === 1 ? 420 : 210, c = a === 1 ? 34 : 15; this.swing[a] += ((goal[a] - this.hips[a]) * k - (this.swing[a] - vel[a] * (a === 1 && !air ? 0 : 1)) * c) * dt; this.hips[a] += this.swing[a] * dt; }
    let up = norm(sub(neck, this.hips)); const lean = Math.hypot(up[0], up[2]), most = sit ? .75 : air ? .55 : .34; if (lean > most) { up = norm([up[0] * most / lean, Math.sqrt(1 - most * most), up[2] * most / lean]); }
    if (neck[1] - floor < .75 * s && !air) up = norm(add(up, mul(F, .9 * sat((.75 * s - neck[1] + floor) / .4)))); // bending right down
    const hips = this.hips = mad(neck, up, -SPINE * s);

    const turned = (yaw, pitch) => { const z = norm(mad(F, up, -dot(F, up))), base = qbasis(cross(up, z), up, z); return qmul(base, qmul(qaxis([0, 1, 0], yaw), qaxis([1, 0, 0], pitch))); };
    const ahead = dot(sub(hands[1].p, hands[0].p), F), chestQ = turned(this.spin[0] + clamp(-ahead * .7, -.4, .4) + turn * .3, this.tip[0]), hipsQ = turned(this.spin[0] * -.35, this.tip[0] * -.3);
    // The chest turns about the neck, because your real head stays where it is.
    const chest = add(neck, qrot(chestQ, mul(restTo('head', 'chest'), s)));
    setBone(out, BONE.hips, hips, hipsQ, s, s); setBone(out, BONE.chest, chest, chestQ, s, s);

    // Arms, from the shoulders to wherever the hands are.
    for (const k of [0, 1]) {
      const h = hands[k], side = k ? 1 : -1, [A, E, W] = k ? ['armR', 'foreR', 'handR'] : ['armL', 'foreL', 'handL'], hand = handFrom(k, h, h.style, s), hold = HOLDS[h.style][k];
      let sh = add(chest, qrot(chestQ, mul(restTo('chest', A), s))); const l1 = len(restTo(A, E)) * s, l2 = len(restTo(E, W)) * s, to = sub(hand.wrist, sh), far = len(to);
      sh = mad(sh, norm(to), Math.min(.07 * s, Math.max(0, far - (l1 + l2) * .93)));                                        // shoulders reach too
      const high = sat((hand.wrist[1] - sh[1]) / (.35 * s)), pole = norm(add(add(mul(up, -1 + high * .6), mul(X, side * (.42 + high * .7))), mul(F, -.42)));
      const b = bendLimb(sh, hand.wrist, l1, l2, pole), front = mul(b.side, -1), axis = norm(sub(hand.wrist, b.mid)), thumbUp = qrot(hand.q, [0, 0, 1]);
      setBone(out, BONE[A], sh, limbTurn(restTo(A, E), sh, b.mid, front), s, s * b.k);
      setBone(out, BONE[E], b.mid, limbTurn(restTo(E, W), b.mid, hand.wrist, twist(front, thumbUp, axis, .6)), s, s * b.k);
      poseHand(out, k, hand.wrist, hand.q, h.close === undefined ? hold.close : h.close, h.thumb === undefined ? hold.thumb : h.thumb, s);
    }

    // Legs: each foot stays planted until the body has moved on, then takes a step.
    const rest = side => add(add([hips[0], 0, hips[2]], mul(X, side * .115 * s)), mul(F, -.02 * s)), ground = p => floorNear ? floorNear(p[0], p[2], floor) : floor;
    if (sit) this.feet = [-1, 1].map(side => { const p = sit.feet(side); return { p, from: p, to: p, t: 1, yaw: sit.yaw }; }); else if (this.sat) this.feet = null; this.sat = !!sit; if (!this.feet) this.feet = [-1, 1].map(side => { const p = rest(side); p[1] = ground(p); return { p, from: p, to: p, t: 1, yaw: this.yaw }; });
    const stepTime = clamp(.34 - speed * .032, .17, .34); let moving = this.feet.some(q => q.t < 1);
    if (!sit) this.feet.forEach((q, k) => {
      const side = k ? 1 : -1, home = rest(side), other = this.feet[1 - k];
      if (air) { const w = Math.sin((this.wave = (this.wave || 0) + dt * .5) * 9 + k * 2.4) * .06; q.p = add(add(home, mul(F, -.16 - Math.min(.3, speed * .02) + w)), [0, hips[1] - (.8 + side * .05) * s, 0]); q.t = 1; return; }
      if (q.t >= 1) {
        const off = Math.hypot(q.p[0] - home[0], q.p[2] - home[2]), wound = Math.abs(angleDelta(q.yaw, this.yaw));
        if ((off > .13 * s + speed * .02 || wound > .7) && (!moving || (other.t > .55 && speed > 1.2)) && !(other.t >= 1 && Math.hypot(other.p[0] - rest(-side)[0], other.p[2] - rest(-side)[2]) > off + .04)) { q.from = q.p; q.t = 0; moving = true; }
      }
      if (q.t < 1) {
        q.t = Math.min(1, q.t + dt / stepTime); const to = mad(home, [vel[0], 0, vel[2]], stepTime * .62); to[1] = ground(to); const e = q.t * q.t * (3 - 2 * q.t);
        q.p = mix3(q.from, to, e); q.p[1] += Math.sin(q.t * Math.PI) * (.06 + Math.min(.16, speed * .035)) * s; q.yaw = mix(q.yaw, q.yaw + angleDelta(q.yaw, this.yaw), e);
      }
      if (Math.abs(q.p[1] - floor) > .9) q.p[1] = floor;
    });
    for (const k of [0, 1]) {
      const [A, E] = k ? ['thighR', 'shinR'] : ['thighL', 'shinL'], side = k ? 1 : -1, q = this.feet[k], hipAt = add(hips, qrot(hipsQ, mul(restTo('hips', A), s))), ankle = add(q.p, [0, .095 * s, 0]);
      const l1 = len(restTo(A, E)) * s, shin = sub(ANKLE[k], PIVOT[BONE[E]]), l2 = len(shin) * s, toes = [Math.sin(q.yaw), 0, Math.cos(q.yaw)], b = bendLimb(hipAt, ankle, l1, l2, add(add(toes, mul(X, side * .12)), [0, sit ? .8 : .25, 0])), wide = Math.min(b.k, 1.25);
      setBone(out, BONE[A], hipAt, limbTurn(restTo(A, E), hipAt, b.mid, b.side), s, s * wide); setBone(out, BONE[E], b.mid, limbTurn(shin, b.mid, ankle, b.side), s, s * wide);
    }

    setBone(out, BONE.head, neck, head.q, s, s); this.eyes.step(neck, head.q, dt); this.eyes.put(out, neck, head.q, s); this.shade.set(out); this.hat = out.slice(BONE.head * 16, BONE.head * 16 + 16);
    if (!seen) for (const b of ['head', 'eyeL', 'eyeR', 'pupilL', 'pupilR']) setBone(out, BONE[b], neck, head.q, .001, .001);
    this.neck = neck; this.chest = chest; this.ready = true; return out;
  }
}
