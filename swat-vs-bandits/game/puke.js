// THE KICK SHOW: when staff kick somebody (match.js kickShow), everybody in the match sees him go stiff as a board and topple over backwards, land flat on his back with his arms out and twitch,
// heave hard, again and again, and throw his insides up out of his face: a heart, lungs, a stomach, a liver, kidneys and a long loop of gut fly out of his mouth,
// bounce and lie about in thick, shiny blood (goo.js) until the body goes. The organs are a few low shapes with small dark pixel pictures, made here.
import * as THREE from 'three';
import { material, rnd, mulberry } from './look.js';
import { Goo } from './goo.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), a1 = V(), a2 = V(), a3 = V(), qt = new THREE.Quaternion();
const TWITCH = ['head', 'neck', 'hips', 'sh0', 'sh1', 'hp0', 'hp1', 'el0', 'el1', 'wr0', 'wr1', 'kn0', 'kn1', 'an0', 'an1'];
// heart, gut, liver, lung, kidney, stomach: dark, wet colours, painted in little pixels like the rest of the game
const PAL = [[86, 9, 14], [132, 58, 56], [52, 8, 11], [128, 58, 62], [72, 14, 16], [116, 46, 44]], PX = 16;
let TEX = null; const palette = () => {
  if (TEX) return TEX; const W = PX * 8, d = new Uint8Array(W * PX * 4), r = mulberry(7), hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
  PAL.forEach((c, i) => { for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    let k = .78 + r() * .26 - .14 * hash(Math.floor(x / 3) + i * 9, Math.floor(y / 3));                           // speckle and darker blotches
    if (i === 1 && y % 4 === 0) k *= .62;                                                                    // the gut in rings
    if ((i === 3) && r() < .16) k *= .7;                                                                      // the lungs spongy
    if ((i === 0 || i === 2 || i === 4) && (x + y * 3) % 11 === 0) k *= 1.35;                                 // wet shine on the dark ones
    if (i === 0 && Math.abs(x - y * .7 - 3) < .6) k *= .55;                                                    // a vessel across the heart
    if (i === 5 && Math.abs(Math.sin(x * .5) * 3 + 8 - y) < .7) k *= .6;                                        // folds on the stomach
    d.set([...c.map(v => Math.min(255, Math.round(v * k))), 255], ((y * W) + i * PX + x) * 4); } });
  TEX = new THREE.DataTexture(d, W, PX); TEX.magFilter = TEX.minFilter = THREE.NearestFilter; TEX.wrapS = TEX.wrapT = THREE.ClampToEdgeWrapping; TEX.colorSpace = THREE.NoColorSpace; TEX.needsUpdate = true; return TEX; };
// each shape keeps its own picture coordinates, squeezed into its organ's strip (kept off the edges, so strips never bleed into each other)
const paint = (g, i, ru = 1, rv = 1) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) { const u = (uv.getX(k) * ru) % 1, v = (uv.getY(k) * rv) % 1; uv.setXY(k, (i + .03 + u * .94) / 8, .03 + v * .94); } return g; };
const blob = (i, sx, sy, sz, x = 0, y = 0, z = 0) => { const g = paint(new THREE.IcosahedronGeometry(1, 1), i); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
// every organ: the shapes it is made of, and how big it is round (for bouncing)
const ORGANS = [
  () => { const c = paint(new THREE.ConeGeometry(.042, .075, 7), 0); c.rotateX(Math.PI); c.translate(0, -.035, 0); return [[blob(0, .032, .032, .03, -.019, 0, 0), blob(0, .032, .032, .03, .019, 0, 0), c], .05]; },                          // heart
  () => { const p = []; let x = 0, z = 0; for (let i = 0; i < 9; i++) { p.push(V(x, Math.sin(i * 1.7) * .02, z)); x += rnd(-.05, .05); z += rnd(.025, .05); } const g = paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, .016, 6, false), 1, 1, 1); g.center(); return [[g], .06]; },  // gut
  () => [[blob(2, .085, .03, .055), blob(2, .05, .026, .04, .05, -.004, .02)], .07],                                                                    // liver
  () => [[blob(3, .04, .075, .03)], .06],                                                                                                               // lung
  () => [[blob(4, .026, .042, .02)], .04],                                                                                                              // kidney
  () => [[blob(5, .065, .048, .042), blob(5, .02, .02, .05, -.05, .025, 0)], .055],                                                                     // stomach
];
const ORDER = [5, 1, 0, 1, 3, 2, 1, 3, 4, 1, 5, 4, 1, 2, 0, 1, 3, 1];   // the order they come up in: lots of gut
const FACE = new THREE.Quaternion(.045, 0, 0, -.999).normalize();   // the head's turn against the chest when standing and looking straight ahead (avatar.js)
export const SHOW = 4.2;                                      // seconds before the hub sends the kicked player away

export class Puke {
  constructor(G) { this.G = G; this.shows = []; this.bits = []; }
  // c: the body (a corpse from match.lay)
  // his face lines up with his body, whichever way he was looking when he was kicked, so it points straight up at the sky as he lies there
  // first he goes stiff as a board and topples over backwards in one piece, turning about his feet (backwards from his chest, whichever way his head was turned)
  start(c) { const av = c.av, R = av.rag; if (av.headRel) av.headRel.copy(FACE); const s = { c, av, t: 0, next: 1.35, n: 0, pulls: null, bits: [], along: V(0, 0, 1), goo: new Goo(this.G), drip: 0, tw: 1.1, stiff: null }; this.shows.push(s);
    if (R && R.an0 && R.an1) { const piv = R.an0.p.clone().add(R.an1.p).multiplyScalar(.5), back = V(0, 0, -1).applyQuaternion(qt.copy(av.torso).multiply(FACE)); back.y = 0; if (back.lengthSq() < 1e-4) back.set(0, 0, 1); back.normalize(); s.stiff = { piv, axis: V().crossVectors(UP, back).normalize(), off: Object.keys(R).map(n => [R[n], R[n].p.clone().sub(piv)]) }; }
    return s; }
  mouth(av, out, dir) { const s = av.scale || 1; out.copy(av.headJ).add(a3.set(0, .055, .11).multiplyScalar(s).applyQuaternion(av.headQ)); dir.set(0, 0, 1).applyQuaternion(av.headQ); return out; }        // the face looks down the head's +z
  // one thing up and out of his mouth
  spit(s) {
    const G = this.G, av = s.av, p = this.mouth(av, V(), V()), d = a2.set(0, 0, 1).applyQuaternion(av.headQ).add(a1.set(rnd(-.25, .25), .5, rnd(-.25, .25))).addScaledVector(s.along, -.2).normalize(), k = ORDER[s.n % ORDER.length], [parts, r] = ORGANS[k](), g = new THREE.Group(), mat = this.mat || (this.mat = material(palette()));
    for (const geo of parts) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); } g.scale.setScalar(1.6); g.position.copy(p); g.rotation.set(rnd(6.3), rnd(6.3), rnd(6.3)); G.scene.add(g);
    const b = { g, v: d.clone().multiplyScalar(rnd(2.6, 3.8)).add(a1.set(rnd(-.5, .5), 0, rnd(-.5, .5))), w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), r: r * 1.6, t: 0, rest: false, wet: false, show: s }; this.bits.push(b); s.bits.push(b);
    s.goo.gush(() => this.mouth(av, V(), V()), d, rnd(.4, .6), rnd(2.6, 3.4)); s.goo.spray(p, d, 14); s.drip = .45; if (G.snd) G.snd.play(s.n % 2 ? 'flesh' : 'wet', p, { v: .9, ref: 2.5 }); s.n++; }
  update(dt) {
    const G = this.G;
    for (const s of [...this.shows]) {
      const av = s.av, R = av.rag; if (!R || s.c.gone) { this.drop(s); continue; } s.t += dt;
      if (s.stiff) { const th = Math.min(1.45, 2.8 * s.t * s.t); qt.setFromAxisAngle(s.stiff.axis, th); for (const [q, o] of s.stiff.off) { q.o.copy(q.p); q.p.copy(o).applyQuaternion(qt).add(s.stiff.piv); } av.calm = 0; if (th >= 1.45) s.stiff = null; }
      // he has landed on his back: arms out to the sides and legs straight, flat on the ground, and they stay there
      if (s.t > 1.0 && !s.pulls) { const side = a1.copy(R.sh0.p).sub(R.sh1.p); side.y = 0; side.normalize(); const along = s.along = R.neck.p.clone().sub(R.hips.p); along.y = 0; along.normalize(); const S = av.scale || 1;
        s.pulls = [[R.wr0, R.sh0.p, side, .55], [R.wr1, R.sh1.p, side, -.55], [R.el0, R.sh0.p, side, .27], [R.el1, R.sh1.p, side, -.27], [R.an0, R.hp0.p, along, -.86, side, .1], [R.an1, R.hp1.p, along, -.86, side, -.1], [R.kn0, R.hp0.p, along, -.44, side, .05], [R.kn1, R.hp1.p, along, -.44, side, -.05]].map(([q, from, dir, k, d2, k2]) => { const to = from.clone().addScaledVector(dir, k * S); if (d2) to.addScaledVector(d2, k2 * S); to.y = G.world.floor(to.x, to.z, from.y + .3) + q.r; const h = { q, at: q.p.clone(), off: V(), from: q.p.clone(), to, av, jit: V(), jl: 0 }; av.pull.push(h); return h; }); av.calm = 0; }
      if (s.pulls) { const k = Math.min(1, (s.t - 1.0) / .6), e = k * k * (3 - 2 * k); for (const h of s.pulls) { h.at.lerpVectors(h.from, h.to, e); if (h.jl > 0) { h.at.addScaledVector(h.jit, h.jl / .09); h.jl -= dt; } } if (s.t > 2.6 && !s.let) { s.let = true; for (const h of s.pulls) av.letGo(h); } }
      // heaves: the chest jerks up and something comes out
      if (s.t > s.next && s.n < ORDER.length) { av.shove(R.neck.p, UP, 2.6); av.shove(R.hips.p, UP, 1.3); av.calm = 0; const k = 1 + (Math.random() < .6) + (Math.random() < .25); for (let i = 0; i < k && s.n < ORDER.length; i++) this.spit(s); s.next += rnd(.16, .3); }
      // twitching on the ground: a hand, a foot, the head or the hips jerk, quick and small, fading out after he is gone from the match
      if (!s.stiff && s.t > 1.1 && s.t < 7 && (s.tw -= dt) <= 0) { const f = s.t < 4.2 ? 1 : (7 - s.t) / 2.8; s.tw = rnd(.05, .16) / Math.max(.3, f); if (s.pulls && !s.let && Math.random() < .6) { const h = s.pulls[Math.floor(Math.random() * s.pulls.length)]; h.jit.set(rnd(-.09, .09), rnd(.02, .12), rnd(-.09, .09)).multiplyScalar(f); h.jl = .09; }
        else { const q = R[TWITCH[Math.floor(Math.random() * TWITCH.length)]]; if (q) q.o.addScaledVector(a1.set(rnd(-1, 1), rnd(.3, 1.2), rnd(-1, 1)), -rnd(.8, 2.2) * f / 72); if (Math.random() < .15) av.shove(R.hips.p, UP, .9 * f); } av.calm = 0; }
      // and between heaves it hangs from his lips in strings
      if (s.n && (s.drip -= dt) <= 0) { s.drip = rnd(.5, .9); s.goo.drool(() => this.mouth(av, V(), V())); }
      s.goo.update(dt); if (s.t > 30) this.drop(s);
    }
    for (const b of [...this.bits]) {
      b.t += dt; if (b.t > 40) { this.lose(b); continue; } if (b.rest) continue; const g = b.g, p = g.position; b.v.y -= 9.8 * dt; p.addScaledVector(b.v, dt); g.rotation.x += b.w.x * dt; g.rotation.y += b.w.y * dt; g.rotation.z += b.w.z * dt;
      const fl = G.world.floor(p.x, p.z, p.y + .3) + b.r * .45; if (p.y < fl) { p.y = fl; if (!b.wet) { b.wet = true; b.show.goo.splash(V(p.x, fl - b.r * .45, p.z)); if (G.snd) G.snd.play('wet', p, { v: .35, ref: 1.5 }); } b.v.y = Math.abs(b.v.y) * .3; b.v.x *= .55; b.v.z *= .55; b.w.multiplyScalar(.5); if (b.v.lengthSq() < .05) b.rest = true; }
      if (G.world.light) G.world.light(p.x, p.z, this.mat.uniforms.amb.value, p.y);
    }
  }
  lose(b) { b.g.removeFromParent(); for (const m of b.g.children) m.geometry.dispose(); this.bits.splice(this.bits.indexOf(b), 1); }
  // the body is gone: so are the arms' pulls and what came out of him
  drop(s) { const i = this.shows.indexOf(s); if (i >= 0) this.shows.splice(i, 1); s.goo.clear(); s.goo.dots.removeFromParent(); s.goo.cords.removeFromParent(); if (s.pulls && !s.let) for (const h of s.pulls) s.av.letGo(h); for (const b of s.bits) if (this.bits.includes(b)) this.lose(b); }
  wipe() { for (const s of [...this.shows]) this.drop(s); for (const b of [...this.bits]) this.lose(b); }
}
