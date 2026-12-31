// THICK BLOOD for the kick show (puke.js): glossy dark drops that stretch as they fly, strings of it that hold together between them and sag,
// and pools on the floor that spread out slowly and stay wet. Two drawings for all the drops and strings, one for each pool, so it stays cheap.
import * as THREE from 'three';
import { look, GRADE, rnd } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), a1 = V(), a2 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), s1 = V();
const MAX = 480, LINK = .15, POOLS = 14;

// wet and shiny, in little pixels like the rest of the game: very dark red squares, the sun in hard little highlights that catch on some of them, and a faint sky
export function bloodMaterial(amb) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { L: look.L, expo: look.expo, sun: look.sun, amb: { value: amb } },
    vertexShader: `out vec3 vN; out vec3 vW; void main(){
#ifdef USE_INSTANCING
      mat4 M = modelMatrix*instanceMatrix;
#else
      mat4 M = modelMatrix;
#endif
      vec4 w = M*vec4(position, 1.); vN = normalize(mat3(M)*normal); vW = w.xyz; gl_Position = projectionMatrix*(viewMatrix*w); }`,
    fragmentShader: `precision highp float; uniform vec3 L, amb; uniform float expo, sun; in vec3 vN; in vec3 vW; out vec4 o; ${GRADE}
      float px(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7)))*43758.5453); }
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float d = max(dot(n, L), 0.), f = 1. - max(dot(n, v), 0.);
        // little square pixels of darker and lighter red, like the game's pictures; they sit still on the floor as the pool spreads
        vec2 cell = floor(vW.xz/.018); float h = px(cell), b = px(floor(cell/3.) + 17.), k = .62 + .38*h - .22*b;
        vec3 c = vec3(.062, .0022, .0032)*k*(amb*mix(.45, .85, n.y*.5 + .5) + vec3(1., .88, .62)*d*.9*sun);
        vec3 r = reflect(-v, n); float sky = smoothstep(.25, .95, r.y)*(.004 + .025*f*f)*(.5 + h);
        float sp = (pow(max(dot(reflect(-L, n), v), 0.), 70.)*.6*sun + pow(max(dot(reflect(-L, n), v), 0.), 9.)*.03*sun)*step(.35, h) + sky;
        o = vec4(grade((c + vec3(1., .62, .56)*sp)*expo), 1.); }` });
}
// a flat, ragged puddle shape, a little higher in the middle
// heights are in parts of the radius: a low dome with a rounded lip where the edge rolls down, which is what catches the light
function puddle() { const n = 24, P = [0, .028, 0], I = [], k = rnd(6.3); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, r = 1 + .16 * Math.sin(t * 3 + k) + .1 * Math.sin(t * 5 + k * 2) + rnd(-.05, .05); for (const [f, h] of [[.55, .032], [.86, .03], [1, 0]]) P.push(Math.cos(t) * r * f, h, Math.sin(t) * r * f); const a = 1 + i * 3, b = 1 + (i + 1) % n * 3; I.push(0, b, a, a, b, b + 1, a, b + 1, a + 1, a + 1, b + 1, b + 2, a + 1, b + 2, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }

export class Goo {
  constructor(G) {
    this.G = G; this.amb = V(.5, .5, .5); this.mat = bloodMaterial(this.amb); this.drops = []; this.pools = []; this.emits = []; this.tail = new Map(); this.nextStream = 1;
    this.dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.mat, MAX); this.cords = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), this.mat, MAX);
    for (const m of [this.dots, this.cords]) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.scene.add(m); }
  }
  stream() { return this.nextStream++; }
  // one drop of it. s: which stream it belongs to (drops of one stream hold together), r: how big
  drop(p, v, r, s = 0, hold = null) { if (this.drops.length >= MAX) this.drops.shift().gone = true; const d = { p: p.clone(), v: v.clone(), r, s, hold, t: 0, prev: s ? this.tail.get(s) || null : null, gone: false }; if (s) this.tail.set(s, d); this.drops.push(d); return d; }
  // a gush out of a mouth: for a moment drops keep coming out of it (at() says where it is now), one stream, so it hangs together as a rope that tapers off
  gush(at, dir, time = .35, speed = 2.4) { this.emits.push({ at, dir: dir.clone(), time, left: time, speed, s: this.stream(), acc: 0 }); }
  // spit hanging from the lips: the first drop stays at the mouth for a while (hold() says where), the rest sag down to the floor on a string
  drool(hold, n = 7) { const s = this.stream(), p = hold(); for (let i = 0; i < n; i++) this.drop(p.clone().add(a1.set(rnd(-.01, .01), -i * .02, rnd(-.01, .01))), a2.set(rnd(-.2, .2), -.2 - i * .05, rnd(-.2, .2)), rnd(.006, .012), s, i ? null : { at: hold, t: rnd(.8, 1.4) }); }
  // a burst of it flung out every way around dir, as he heaves
  spray(p, dir, n = 12) { for (let i = 0; i < n; i++) this.drop(p.clone(), a1.copy(dir).multiplyScalar(rnd(1.4, 3.6)).add(a2.set(rnd(-1.3, 1.3), rnd(-.3, 1.3), rnd(-1.3, 1.3))), rnd(.008, .018)); }
  // something heavy landed in it
  splash(p, k = 1) { for (let i = 0; i < 6 * k; i++) this.drop(p.clone().add(a1.set(0, .02, 0)), a2.set(rnd(-.8, .8), rnd(.6, 1.6), rnd(-.8, .8)), rnd(.006, .012)); this.pool(p, .006 * k); }
  // blood reaching the floor joins the nearest pool, or starts a new one. vol: how much it brings
  pool(p, vol) {
    const W = this.G.world, fy = W.floor(p.x, p.z, p.y + .3); let best = null, bd = .3; for (const o of this.pools) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < Math.max(bd, o.r * .9)) { bd = d; best = o; } }
    if (!best) { if (this.pools.length >= POOLS) best = this.pools[0]; else { const m = new THREE.Mesh(puddle(), this.mat); m.frustumCulled = false; m.rotation.y = rnd(6.3); this.G.scene.add(m); best = { m, x: p.x, z: p.z, y: fy + .002 + this.pools.length * .0004, r: .01, vol: 0 }; this.pools.push(best); } }
    best.vol += vol; }                                                     // a pool stays where it started: it only grows
  update(dt) {
    const G = this.G, W = G.world, D = this.drops; if (D.length && W.light) W.light(D[0].p.x, D[0].p.z, this.amb, D[0].p.y);
    for (const e of [...this.emits]) { e.left -= dt; e.acc += dt * 60; const k = 1 - Math.max(0, e.left) / e.time; while (e.acc >= 1) { e.acc--; this.drop(e.at(), a1.copy(e.dir).multiplyScalar(e.speed * (1 - k * .55)).add(a2.set(rnd(-.1, .1), rnd(-.1, .1), rnd(-.1, .1))), rnd(.019, .028) * (1.1 - k * .5), e.s); } if (e.left <= 0) this.emits.splice(this.emits.indexOf(e), 1); }
    // thick: the air slows it, and drops of one stream pull together while they are close
    for (let i = D.length - 1; i >= 0; i--) {
      const d = D[i]; d.t += dt; if (d.hold) { d.hold.t -= dt; d.p.copy(d.hold.at()); d.v.set(0, 0, 0); if (d.hold.t <= 0) d.hold = null; continue; }
      d.v.y -= 9.8 * dt; d.v.multiplyScalar(Math.exp(-.6 * dt)); d.p.addScaledVector(d.v, dt);
      const fy = W.floor(d.p.x, d.p.z, d.p.y + .3); if (d.p.y < fy + d.r * .5 || d.t > 6) { this.pool(d.p, d.r ** 3 * 1300); d.gone = true; D.splice(i, 1); }
    }
    for (const b of D) { const a = b.prev; if (!a || a.gone) continue; a1.copy(b.p).sub(a.p); const l = a1.length(); if (l > LINK || l < 1e-5) continue; if (l < .05) continue; const k = Math.min(1, dt * 4) * (l - .05) / l * .5; if (!a.hold) a.v.addScaledVector(a1, k * 3); if (!b.hold) b.v.addScaledVector(a1, -k * 3); }
    // drawn: each drop stretched along the way it goes, each string a thinning tube between two drops
    let n = 0, c = 0;
    for (let i = 0; i < D.length; i++) {
      const d = D[i], sp = d.v.length(), st = Math.min(3.2, 1 + sp * .45); if (sp > .05) q1.setFromUnitVectors(Y, a1.copy(d.v).divideScalar(sp)); else q1.identity(); this.dots.setMatrixAt(n++, m1.compose(d.p, q1, s1.set(d.r / Math.sqrt(st), d.r * st, d.r / Math.sqrt(st))));
      const e = d.prev; if (e && !e.gone) { a1.copy(e.p).sub(d.p); const l = a1.length(); if (l < LINK && l > 1e-4) { const w = Math.min(d.r, e.r) * .95 * Math.max(.4, 1 - .8 * l / LINK); q1.setFromUnitVectors(Y, a2.copy(a1).divideScalar(l)); this.cords.setMatrixAt(c++, m1.compose(a2.copy(d.p).addScaledVector(a1, .5), q1, s1.set(w, l, w))); } }
    }
    this.dots.count = n; this.cords.count = c; this.dots.instanceMatrix.needsUpdate = this.cords.instanceMatrix.needsUpdate = true;
    // pools spread out slowly, as thick things do
    for (const o of this.pools) { const want = Math.min(.8, Math.sqrt(o.vol) * .9); o.r += (want - o.r) * Math.min(1, dt * 1.1); o.m.position.set(o.x, o.y, o.z); o.m.scale.set(o.r, o.r, o.r); }
  }
  clear() { this.drops.length = 0; this.emits.length = 0; this.tail.clear(); this.dots.count = this.cords.count = 0; for (const o of this.pools) { o.m.removeFromParent(); o.m.geometry.dispose(); } this.pools.length = 0; }
}
