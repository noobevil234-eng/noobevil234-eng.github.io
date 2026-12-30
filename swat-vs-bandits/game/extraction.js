// EXTRACTION ZONES: the places where the VIP or the hostage is picked up.
//
// A zone is a box on the ground (sites.js says where). Two of them are open each round. While the person who is to be picked up stands in an open one,
// its countdown runs: five seconds. A living defender in the same box stops it, and walking out lets it run back. When it is through, the attackers win.
// The hub counts; everybody else is told which zones are open, how far the countdown is and whether it has been stopped.
import * as THREE from 'three';
import { rnd } from './look.js';
import { DEFEND } from './sides.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V();

export const COUNT = 5, OPEN = 2;                                                       // seconds; zones open at a time

export class ExtractionZone {
  constructor(G, modes, spec, i) {
    this.G = G; this.modes = modes; this.spec = spec; this.i = i;
    this.box = spec.box;
    this.open = false;
    this.progress = 0;                                                                  // 0 to 1
    this.contested = false;
    const [x0, x1, z0, z1] = this.box, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    this.mid = V(x, G.world.floor(x, z, spec.y), z);                                            // the marker hangs above this point
    this.prop = G.rescue.make(spec, this);
    this.line = border(G, this.box, spec.y);
    G.town.add(this.line);
    this.show(false);
  }
  has(x, z) { const b = this.box; return x > b[0] && x < b[1] && z > b[2] && z < b[3]; }
  holds(b) { return !!b && !b.dead && !!b.av && this.has(b.av.hips.x, b.av.hips.z) && Math.abs(b.av.hips.y - this.mid.y - .7) < 1.7; }
  show(on) { this.open = on; this.progress = 0; this.contested = false; this.beat = 0; this.line.visible = on; this.prop.show(on); }
  // who has to be brought here?
  get guest() { const M = this.modes; if (M.kind === 'vip') return M.vip.body; return M.hostage.free ? M.hostage.body : null; }

  // the countdown (the hub). True once it is through
  count(dt) {
    if (!this.open) return false;
    const here = this.holds(this.guest);
    this.contested = here && this.modes.alive(DEFEND).some(d => !d.tied && !d.meek && this.holds(d));      // one who has given up or is tied up stops nobody
    if (here && !this.contested) this.progress += dt / COUNT; else if (!here) this.progress = Math.max(0, this.progress - dt / COUNT * 2);
    return this.progress >= 1; }
  // what everybody sees and hears of it
  update(dt) {
    if (!this.open) { if (this.prop.gone) this.prop.update(dt, 0); return; }
    const n = Math.floor(this.progress * COUNT + .001), run = this.progress > .01 && this.progress < 1;
    if (run && !this.contested && n !== this.beat) this.G.snd.play('beep', a1.copy(this.mid).setY(this.mid.y + 1.5), { v: 1.1, ref: 5, r: 1 + n * .06, wob: 0 });
    this.beat = run ? n : 0;
    const u = this.line.material.uniforms; u.t.value += dt; u.run.value = this.progress; u.stop.value = this.contested ? 1 : 0;
    this.prop.update(dt, this.progress); }
  dispose() { this.line.removeFromParent(); this.line.geometry.dispose(); this.line.material.dispose(); this.prop.dispose(); }
}

// ---------- all the zones of a map ----------
export class Extraction {
  constructor(G, modes) { this.G = G; this.modes = modes; this.list = []; this.mask = 0; this.done = false; }
  build(specs) { this.clear(); this.list = specs.map((s, i) => new ExtractionZone(this.G, this.modes, s, i)); }
  clear() { for (const z of this.list) z.dispose(); this.list = []; this.mask = 0; this.done = false; this.G.world.block([]); }
  get active() { return this.list.filter(z => z.open); }
  // two of them for the next round, and not the same two again if there is a choice (the hub)
  choose() {
    const n = this.list.length, all = []; for (let m = 1; m < 1 << n; m++) { let c = 0; for (let i = 0; i < n; i++) c += m >> i & 1; if (c === Math.min(OPEN, n)) all.push(m); }
    const l = all.length > 1 ? all.filter(m => m !== this.mask) : all; this.mask = l[Math.floor(rnd(l.length))]; }
  // a new round: everybody opens the ones the hub has chosen
  open() {
    this.done = false; const solid = [];
    this.list.forEach((z, i) => { z.show(!!(this.mask >> i & 1)); if (z.open) solid.push(...z.prop.solids); });
    this.G.world.block(solid); }                                                        // a parked van is in the way of people and bullets
  // the round is over: what came to pick somebody up leaves again
  leave(taken) { for (const z of this.list) if (z.open) z.prop.leave(taken && z.progress > .5); }
  update(dt) {
    if (this.modes.hub && this.modes.live) for (const z of this.list) if (z.count(dt)) this.done = true;
    for (const z of this.list) z.update(dt); }
  // the zone nearest to somebody
  nearest(x, z, y) { let best = null, d = 1e9; for (const q of this.active) { const k = Math.hypot(q.mid.x - x, q.mid.z - z, this.G.world.decks && y !== undefined ? (q.mid.y - y) * 3 : 0); if (k < d) { d = k; best = q; } } return best; }

  pack() { const k = this.list.findIndex(z => z.progress > 0); return [this.mask, k < 0 ? 0 : Math.round(this.list[k].progress * 100), k < 0 ? -1 : k * 2 + (this.list[k].contested ? 1 : 0)]; }
  follow(mask, progress, busy) { this.mask = mask; this.list.forEach((z, i) => { const on = busy >= 0 && busy >> 1 === i; z.progress = on ? progress / 100 : 0; z.contested = on && !!(busy & 1); }); }
}

// ---------- the box on the ground: a dashed line of light, with a light stick at each corner ----------
// it runs round faster while the countdown goes, and turns red when a defender stops it
const VS = `precision highp float; in float along; out float s; out float h; uniform float run; void main(){ s = along; h = uv.y; gl_Position = projectionMatrix*(modelViewMatrix*vec4(position, 1.)); }`;
const FS = `precision highp float; in float s; in float h; uniform float t, run, stop; out vec4 o;
void main(){ float k = 1.; if (s >= 0.) { if (fract(s*1.35 - t*(run > 0. ? 1.6 : .45)) > .58) discard; k = .85 + .15*step(.5, h); } else k = .75 + .45*step(.5, fract(t*(run > 0. ? 3. : .8)));
  vec3 c = mix(vec3(.30, .95, .52), vec3(1., .92, .45), run); c = mix(c, vec3(1., .16, .10)*(.55 + .6*step(.5, fract(t*2.5))), stop); o = vec4(c*k, 1.); }`;
function border(G, [x0, x1, z0, z1], high) {
  const P = [], U = [], A = [], I = [], W = G.world, up = .025, w = .055; let s = 0;
  const quad = (p, along) => { const b = P.length / 3; for (const q of p) P.push(...q); U.push(0, 0, 0, 1, 1, 1, 1, 0); A.push(...along); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  // along the four sides in short pieces, so that the line follows steps and slopes
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
    const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .25), dx = (bx - ax) / l, dz = (bz - az) / l, nx = -dz * w, nz = dx * w;
    for (let i = 0; i < n; i++) {
      const p = i / n * l, q = (i + 1) / n * l, hx = ax + dx * (p + q) / 2, hz = az + dz * (p + q) / 2;
      if (!(W.at(hx, hz, high) >= 0)) { s += q - p; continue; }                               // nothing on top of things you can't walk on
      const y = W.floor(hx, hz, high) + up;
      quad([[ax + dx * p - nx, y, az + dz * p - nz], [ax + dx * p + nx, y, az + dz * p + nz], [ax + dx * q + nx, y, az + dz * q + nz], [ax + dx * q - nx, y, az + dz * q - nz]], [s, s, s + q - p, s + q - p]); s += q - p;
    } }
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { const y = W.floor(x, z, high), r = .014, h = .24; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b = a + Math.PI / 2, c = v => [x + Math.cos(v + .785) * r * 1.414, z + Math.sin(v + .785) * r * 1.414], [ax, az] = c(a), [bx, bz] = c(b); quad([[ax, y, az], [ax, y + h, az], [bx, y + h, bz], [bx, y, bz]], [-1, -1, -1, -1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('along', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: 0 }, run: { value: 0 }, stop: { value: 0 } }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.matrixAutoUpdate = false; m.frustumCulled = false; return m; }
