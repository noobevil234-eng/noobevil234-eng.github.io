// WHAT THE COMPUTER PLAYERS DO in the objective modes. Only the hub uses this.
// Twice a second every one of them gets a job: a place to go to, how close, and whether to keep going when an enemy shows up.
// The rest (walking, aiming, shooting, reloading) is in bots.js and is the same in every mode.
//
//   VIP Extraction    attackers: the VIP walks to one of the open zones and waits when nobody is near him; the others stay round him or go ahead.
//                     defenders: two watch each open zone, the rest look for him, and everybody comes when he has been seen.
//   Hostage Rescue    attackers: look into the rooms one after the other, untie him, bring him to the nearest open zone, or cover the player who does.
//                     defenders: some stay round his room, the others go round, and all of them hunt whoever takes him away.
import { rnd, pick } from './look.js';
import { ATTACK, DEFEND } from './sides.js';
import { STATE, ID } from './hostage.js';

const WATCH = [0, 1, 2, 2, 3, 3, 3, 4, 4, 4, 4];                                         // how many defenders stay with the hostage when there are this many of them. The others go round in the streets

export class Duties {
  constructor(G, modes) { this.G = G; this.modes = modes; this.reset(); }
  reset() { this.plan = null; for (const a of this.G.actors.values()) if (a.brain) a.brain.job = null; this.last = null; this.t = 0; this.seen = new Set(); this.aim = null; this.alone = 0; this.post = new Map(); this.waited = 0; }

  update(dt) {
    const M = this.modes, G = this.G; if (!M.live) { for (const a of G.actors.values()) if (a.brain) a.brain.job = null; return; }
    if ((this.t -= dt) > 0) return; const step = .5; this.t = step;
    const bots = t => [...G.actors.values()].filter(a => a.brain && a.team === t && !a.dead && !a.tied && !a.brain.quit), A = bots(ATTACK), D = bots(DEFEND);
    if (M.kind === 'vip') this.escortVip(A, D, step); else this.rescue(A, D, step); }

  // ---------- jobs ----------
  // more: y (how high that place is, where there are floors above each other), fast, press, pace, face
  job(a, kind, x, z, r, more) { a.brain.job = { kind, x, z, r, ...more }; }
  // a place to stand guard at: on the road map, near a spot and in sight of it. Kept for a while, so nobody runs to and fro
  watch(a, x, z, near, far, y) {
    const key = Math.round(x) + ',' + Math.round(z) + ',' + Math.round(y || 0), old = this.post.get(a.id); if (old && old.key === key && old.t > this.G.match.time) return old.at;
    const W = this.G.world, l = W.nav.p.filter(p => { const d = Math.hypot(p[0] - x, p[1] - z); return d > near && d < far && (p[2] === undefined || Math.abs(p[2] - y) < .8); }), eye = { x, y: W.floor(x, z, y) + 1.4, z }, good = l.filter(p => W.sees(eye, { x: p[0], y: W.floor(p[0], p[1], p[2]) + 1.4, z: p[1] })), at = pick(good.length ? good : l.length ? l : [[x, z, y]]);
    this.post.set(a.id, { key, at, t: this.G.match.time + rnd(9, 18) }); return at; }
  guard(a, x, z, near, far, y) { const p = this.watch(a, x, z, near, far, y); this.job(a, 'guard', p[0], p[1], .8, { face: [x, z], y: p[2] }); }
  // stay close to somebody who is moving: each one keeps to his own side of him
  follow(a, b, i, more) {
    const cab = this.G.lifts.on && this.G.lifts.shared(a.brain, b); if (cab) { this.job(a, 'escort', a.brain.x, a.brain.z, 2, { ...more, y: a.brain.y }); return; }                                       // in the same lift: he stays where he stands
    const y = b.rig ? b.yaw : b.pose.yaw, k = [[.9, 3], [-1, 2.6], [1.6, -1.6], [-1.7, -1.8], [0, 4.5]][i % 5], s = Math.sin(y), c = Math.cos(y), h = b.av.hips, W = this.G.world, f = W.floor(h.x, h.z, h.y); let x = h.x + c * k[0] + s * k[1], z = h.z - s * k[0] + c * k[1]; if (!(W.at(x, z, f) >= 0) || !W.open(h.x, h.z, x, z, 0, f)) { x = h.x; z = h.z; } this.job(a, 'escort', x, z, 1.8, { fast: 1, y: this.up(f), ...more }); }
  // heights only matter where there are floors above each other
  up(y) { return this.G.world.decks ? y : undefined; }
  far(a, x, z, y) { return a.brain.near(x, z, this.up(y)); }

  // ================================================================== VIP Extraction
  escortVip(A, D, step) {
    const M = this.modes, G = this.G, v = M.vip.body, Z = M.zones.active; if (!v || !v.av || v.dead || !Z.length) return; const h = v.av.hips, others = A.filter(a => a !== v), late = M.clock < 80;
    if (v.brain) {
      // the VIP himself: one zone in mind for the whole round, unless too many are waiting there
      if (!this.aim || !this.aim.open) this.aim = pick(Z); const m = this.aim.mid, near = this.far(v, m.x, m.z, m.y), company = M.alive(ATTACK).some(a => a !== v && a.av.hips.distanceTo(h) < 13);
      this.waited = company || late || near < 14 ? 0 : this.waited + step; const go = M.clock < 157 && (company || late || near < 14 || this.waited > 7);     // the others get a head start
     
      this.job(v, 'vip', go ? m.x : v.brain.x, go ? m.z : v.brain.z, 1.1, { press: near < 25 || late, pace: near < 16 ? 4.6 : 3.5, y: this.up(go ? m.y : v.brain.y) });
      if (v.brain.target && M.vip.ready <= 0 && Math.random() < .3) M.vip.fire(v); if (v.hp < 65 && v.brain.smokes > 0) { v.brain.smokes--; G.smoke.toss(v.av.headJ.clone(), { x: Math.sin(v.brain.yaw) * 2.4, y: 1.5, z: Math.cos(v.brain.yaw) * 2.4 }, true); }
    }
    const goal = v.brain ? this.aim : M.zones.nearest(h.x, h.z, h.y), called = M.vip.call > 0;
    others.sort((a, b) => this.far(a, h.x, h.z, h.y) - this.far(b, h.x, h.z, h.y)).forEach((a, i) => { const go = goal && !called && i >= Math.ceil(others.length / 2) && others.length > 2; if (go) this.job(a, 'point', goal.mid.x, goal.mid.z, 3.5, { fast: 1, y: this.up(goal.mid.y) }); else this.follow(a, v, i); });
    // the defenders
    const busy = Z.find(z => z.progress > 0), last = M.vip.spotted > 0 ? this.last = [h.x, h.z, G.match.time, h.y - .8] : this.last && G.match.time - this.last[2] < 9 ? this.last : null;
    D.forEach((a, i) => { if (busy) { this.job(a, 'stop', busy.mid.x, busy.mid.z, 1.2, { press: this.far(a, busy.mid.x, busy.mid.z, busy.mid.y) > 6, fast: 1, y: this.up(busy.mid.y) }); return; } const z = i < Z.length * 2 && D.length > 2 ? Z[i % Z.length] : D.length <= 2 ? Z[i % Z.length] : null; if (last && (!z || this.far(a, last[0], last[1], last[3]) < 24)) this.job(a, 'hunt', last[0], last[1], 2.5, { fast: 1, y: this.up(last[3]) }); else if (z) this.guard(a, z.mid.x, z.mid.z, 2.5, 10, this.up(z.mid.y)); else a.brain.job = null; }); }

  // ================================================================== Hostage Rescue
  rescue(A, D, step) {
    const M = this.modes, G = this.G, H = M.hostage, E = M.escort, b = H.body, Z = M.zones.active, rooms = M.site.hostage.rooms; if (!b || !b.av || b.dead) return; const h = b.av.hips, real = M.alive(ATTACK).filter(a => !a.brain), helper = real.some(a => a.av.hips.distanceTo(h) < 9);
    this.alone = helper ? 0 : this.alone + step;                                         // how long no real player has been near him: they get the first try
    if (H.state === STATE.BOUND && !H.found) {
      // the first three stay together, the others look into the next room on the list
      if (!this.plan) { this.plan = rooms.map((_, k) => k).sort(() => Math.random() - .5); const k = this.plan.indexOf(H.room); if (k > 1) this.plan.splice(k > 3 ? 1 : 0, 0, this.plan.splice(k, 1)[0]); }                  // somebody has given them a hint: he is in the first or the second room they look into
      for (const a of A) rooms.forEach((q, k) => { if (this.far(a, ...q.at) < 6) this.seen.add(k); });
      let left = this.plan.filter(k => !this.seen.has(k)); if (!left.length) { this.seen.clear(); left = this.plan; }
      A.forEach((a, g) => { const q = rooms[left[g > 2 ? Math.min(1, left.length - 1) : 0]]; this.job(a, 'search', q.at[0], q.at[1], 1.6, { y: q.at[2] }); });
    } else if (H.state === STATE.BOUND) {
      const l = [...A].sort((p, q) => this.far(p, h.x, h.z, h.y) - this.far(q, h.x, h.z, h.y)), take = !real.length || this.alone > 5; l.forEach((a, i) => { if (!i && take) this.job(a, 'untie', h.x, h.z, 1.05, { press: 1, face: [h.x, h.z], y: this.up(b.brain.y) }); else this.guard(a, h.x, h.z, 1.5, 7, this.up(b.brain.y)); });
    } else {
      const L = E.leader ? G.match.body(E.leader) : null, z = M.zones.nearest(h.x, h.z, h.y);
      if (H.state === STATE.HOLDING && A.length && (!real.length || this.alone > 6)) { const a = A.reduce((p, q) => this.far(p, h.x, h.z, h.y) < this.far(q, h.x, h.z, h.y) ? p : q); if (this.far(a, h.x, h.z, h.y) < 6) E.order(a.id); }
      let i = 0; for (const a of A) { if (L === a && z) { const lag = this.far(a, h.x, h.z, h.y); this.job(a, 'lead', z.mid.x, z.mid.z, lag > 6 ? 99 : .7, { press: 1, pace: 3.4, y: this.up(z.mid.y) }); } else this.follow(a, L && !L.dead && L.av ? L : b, i++); }
    }
    // the defenders
    const busy = Z.find(z => z.progress > 0), seen = D.some(d => d.brain.target && M.alive(ATTACK).some(a => a === d.brain.target && a.av.hips.distanceTo(h) < 8)) || D.some(d => this.far(d, h.x, h.z, h.y) < 16 && G.world.sees(d.pose.head, b.av.headJ)); if (seen) this.last = [h.x, h.z, G.match.time, h.y - .8];
    D.forEach((a, i) => { if (busy) this.job(a, 'stop', busy.mid.x, busy.mid.z, 1.2, { press: this.far(a, busy.mid.x, busy.mid.z, busy.mid.y) > 6, fast: 1, y: this.up(busy.mid.y) }); else if (H.state === STATE.BOUND) { if (i < WATCH[Math.min(D.length, WATCH.length - 1)]) this.guard(a, h.x, h.z, 1.6, 9, this.up(b.brain.y)); else a.brain.job = null; } else if (this.last && G.match.time - this.last[2] < 8) this.job(a, 'hunt', this.last[0], this.last[1], 2.5, { fast: 1, y: this.up(this.last[3]) }); else if (Z.length) this.guard(a, Z[i % Z.length].mid.x, Z[i % Z.length].mid.z, 2, 11, this.up(Z[i % Z.length].mid.y)); }); }
}
export const ROPES = '=' + ID;                                                          // what is in somebody's hand while he works on the hostage's ropes
