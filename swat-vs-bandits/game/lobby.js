// The first thing you see with the headset on: a black nowhere with an officer and a bandit in it, who copy everything you do like a mirror.
// Point at one of them and pull the trigger, and you are on that team.
import * as THREE from 'three';
import { look, clamp, lerp, rnd } from './look.js';
import { Avatar } from './avatar.js';
import { dress, blank, hang } from './actors.js';
import { remoteItem } from './items.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Y = V(0, 1, 0), Z = V(0, 0, 1), a1 = V(), a2 = V(), a3 = V(), b1 = V(), b2 = V(), b3 = V(), q1 = Q(), m1 = new THREE.Matrix4(), TURN = Math.PI * 2, turnBy = (a, b) => ((b - a + Math.PI * 3) % TURN) - Math.PI;
const H = 60, FAR = 2.28, WIDE = .95;                                                      // high above the city, so the same sun falls on them; how far away and how far apart they stand

// ---------- wide, square letters, nine pixels high ----------
const L = {
  A: '..#####..|.#######.|###...###|##.....##|##.....##|#########|#########|##.....##|##.....##', B: '########.|#########|##.....##|########.|#########|##.....##|##.....##|#########|########.', C: '.########|#########|##.......|##.......|##.......|##.......|##.......|#########|.########', D: '########.|#########|##.....##|##.....##|##.....##|##.....##|##.....##|#########|########.', E: '#########|#########|##.......|########.|########.|##.......|##.......|#########|#########',
  G: '.########|#########|##.......|##.......|##..#####|##..#####|##.....##|#########|.########', H: '##.....##|##.....##|##.....##|#########|#########|##.....##|##.....##|##.....##|##.....##', I: '##|##|##|##|##|##|##|##|##', L: '##......|##......|##......|##......|##......|##......|##......|########|########', M: '###.....###|####...####|#####.#####|##.#####.##|##..###..##|##...#...##|##.......##|##.......##|##.......##', N: '###....##|####...##|##.##..##|##.##..##|##..##.##|##..##.##|##...####|##....###|##.....##',
  O: '.#######.|#########|##.....##|##.....##|##.....##|##.....##|##.....##|#########|.#######.', P: '########.|#########|##.....##|##.....##|#########|########.|##.......|##.......|##.......', R: '########.|#########|##.....##|##.....##|########.|########.|##..###..|##...###.|##....###', S: '.########|#########|##.......|########.|.########|.......##|.......##|#########|########.', T: '##########|##########|....##....|....##....|....##....|....##....|....##....|....##....|....##....', U: '##.....##|##.....##|##.....##|##.....##|##.....##|##.....##|##.....##|#########|.#######.', W: '##.......##|##.......##|##.......##|##...#...##|##..###..##|##.#####.##|#####.#####|####...####|###.....###', Y: '##......##|##......##|.##....##.|..######..|...####...|....##....|....##....|....##....|....##....'
};
const PAD = 7, GLITCH = `precision highp float; uniform sampler2D map; uniform vec2 size; uniform vec3 c0, c1, c2; uniform float t, amp, lit; in vec2 q; out vec4 o;
float h(float x){ return fract(sin(x*127.13)*43758.5453); }
float m(vec2 g){ g = floor(g) + .5; return g.x < 0. || g.y < 0. || g.x >= size.x || g.y >= size.y ? 0. : texture(map, g/size).r; }
void main(){ vec2 g = q*size; float tick = floor(t*12.), band = floor(g.y/(2. + floor(h(tick*.37)*3.))), cut = step(.90 - amp*.22, h(band*3.71 + tick*1.31)); g.x += cut*floor((h(band*1.7 + tick*2.3) - .5)*(7. + 16.*amp)); float j = 1. + step(.55, h(tick*.71 + band)) + amp, w = step(.5, h(tick*.53)) * 2. - 1.;
  float a = m(g), r = m(g + vec2(j, .9*w)), b = m(g - vec2(j, -.9*w)), s = 0.; for (int i = 0; i < 8; i++) { float k = float(i)*.7854; s += m(g + vec2(cos(k), sin(k))*2.6) + .6*m(g + vec2(sin(k), cos(k))*4.6); } s /= 12.8;
  float line = .86 + .14*mod(floor(g.y*2.), 2.), blink = .93 + .07*h(tick*.9); vec3 k = c0*a*line + (1. - a)*(c1*r*.85 + c2*b*.85) + mix(c1, c2, .5 + .5*w*step(.5, fract(g.y*.21)))*s*.34*(1. - a*.6); o = vec4(k*lit*blink, 1.); }`;
class Sign {
  // px: how big one pixel of a letter is, in metres
  constructor(text, px, c0, c1, c2) {
    const gl = [...text].map(c => L[c] && L[c].split('|')), w = gl.reduce((s, g) => s + (g ? g[0].length + 2 : 5), -2) + PAD * 2, h = 9 + PAD * 2, D = new Uint8Array(w * h * 4); let x = PAD; for (const g of gl) { if (!g) { x += 5; continue; } g.forEach((r, y) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { const k = ((h - 1 - PAD - y) * w + x + i) * 4; D[k] = D[k + 1] = D[k + 2] = D[k + 3] = 255; } }); x += g[0].length + 2; }
    const t = new THREE.DataTexture(D, w, h); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; this.u = { map: { value: t }, size: { value: new THREE.Vector2(w, h) }, c0: { value: V(...c0) }, c1: { value: V(...c1) }, c2: { value: V(...c2) }, t: { value: 0 }, amp: { value: 0 }, lit: { value: 1 } }; this.seed = rnd(50);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * px, h * px), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: this.u, vertexShader: 'out vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: GLITCH })); this.mesh.renderOrder = 30; this.mesh.frustumCulled = false; }
}
const ICE = [[.62, .90, 1], [.95, .06, .42], [.10, .16, 1]], SKY = [[.70, .80, 1], [.85, .08, .35], [.12, .20, 1]], FIRE = [[1, .66, .46], [.95, .08, .10], [.42, .10, .95]];

export class Lobby {
  constructor(G, renderer, camera) { Object.assign(this, { G, r: renderer, camera, on: false, t: 0 }); }
  // built the first time it is needed
  build() {
    if (this.scene) return; const G = this.G, S = this.scene = new THREE.Scene(); S.background = new THREE.Color(0, 0, 0); this.pose = blank(() => H);
    // the bandit on the left, the officer on the right
    this.who = [[1, 2, -WIDE], [0, 0, WIDE]].map(([team, k, x]) => { const av = dress(new Avatar(G.models[k]), G.bin), at = V(x, H, -FAR), n = a1.set(x, 0, -FAR).normalize().clone(), sign = new Sign(team ? 'BANDITS' : 'SWAT', .0098, ...(team ? FIRE : SKY)); S.add(av.group); sign.mesh.position.set(x, H + 2.06, -FAR); sign.mesh.rotation.y = Math.atan2(-n.x, -n.z); S.add(sign.mesh); const gear = (team ? [['hip', 'u1'], ['back', 's0']] : [['hip', 'm0000000'], ['back', 'm2130001']]).map(([w, c]) => { const o = remoteItem(G.bin, c, av.skins); o.root.matrixAutoUpdate = false; av.group.add(o.root); return [w, o]; }); return { team, av, at, n, sign, gear, pose: blank(() => H), glow: .5, big: 1 }; });
    this.title = [['CHOOSE YOUR TEAM', .0132, 2.62], ['POINT AT ONE AND PULL THE TRIGGER', .0062, 2.43]].map(([s, px, y]) => { const g = new Sign(s, px, ...ICE); g.mesh.position.set(0, H + y, -FAR - .12); S.add(g.mesh); return g; });
    // your own body: a shadow until you point at somebody, then you look like them
    this.me = [0, 2].map(k => { const av = dress(new Avatar(G.models[k], { self: true }), G.bin); S.add(av.group); av.group.visible = false; return av; }); this.dim = .10;
    const beam = new THREE.BoxGeometry(.0055, .0055, 1); beam.translate(0, 0, .5); this.beams = [0, 1].map(() => { const m = new THREE.Mesh(beam, G.flat([1, 1, 1])); m.frustumCulled = false; S.add(m); return m; }); this.dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.022, .022, .022), G.flat([1, 1, 1])); m.frustumCulled = false; m.visible = false; S.add(m); return m; });
    // specks of dust drifting about
    const n = 130, P = new Float32Array(n * 3), K = new Float32Array(n); for (let i = 0; i < n; i++) { P[i * 3] = rnd(-4.5, 4.5); P[i * 3 + 1] = H + rnd(-.6, 4); P[i * 3 + 2] = rnd(-5.5, 3); K[i] = rnd(.05, .30); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('k', new THREE.BufferAttribute(K, 1)); this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: 0 }, lit: { value: 1 } }, vertexShader: `in float k; uniform float t; out float a; void main(){ vec3 p = position; p.x += sin(t*.11 + k*90.)*.5; p.z += cos(t*.09 + k*70.)*.5; p.y = ${H - .6}.*1. + mod(p.y - ${H - .6}. + t*(.02 + k*.10), 4.6); vec4 v = modelViewMatrix*vec4(p, 1.); a = k; gl_PointSize = clamp(9./-v.z, 1.5, 7.); gl_Position = projectionMatrix*v; }`.replaceAll(`${H - .6}.`, (H - .6).toFixed(2)), fragmentShader: 'precision highp float; uniform float lit; in float a; out vec4 o; void main(){ o = vec4(vec3(a*lit), 1.); }' })); this.dust.frustumCulled = false; S.add(this.dust); }

  open() { const G = this.G, R = G.rig; this.build(); this.on = true; this.t = 0; this.still = 0; this.set = false; this.picked = null; this.over = [null, null]; this.last = 0; this.armed = [false, false]; this.quiet = false; R.measure(0, true); this.face(); for (const w of this.who) { w.av.stand(); w.glow = 0; w.big = 1; } for (const f of G.fx.fires) if (f.snd) { f.snd.stop(); f.snd = null; } for (const a of G.actors.values()) if (a.motor) { a.motor.stop(); a.motor = null; } G.strike.end(); }
  shut() { this.on = false; }
  // put the two in front of wherever you are looking
  face() { const R = this.G.rig; R.put(0, H, 0, Math.PI); this.yaw = Math.PI; this.o = V(R.head.x, H, R.head.z); }
  // a direction or a rotation as a mirror standing square to `n` shows it
  flip(v, n) { return v.addScaledVector(n, -2 * v.dot(n)); }
  mirror(q, n, out) { this.flip(b2.copy(Y).applyQuaternion(q), n); this.flip(b3.copy(Z).applyQuaternion(q), n); b1.crossVectors(b2, b3); return out.setFromRotationMatrix(m1.makeBasis(b1, b2, b3)); }

  update(dt) {
    const G = this.G, R = G.rig, U = this.pose; this.t += dt; if (G.snd.breeze && !this.quiet) { this.quiet = true; G.snd.breeze.set(0, 1, .1); } R.measure(dt); R.place(dt);
    // while the headset is still being put on, and whenever you have turned right round, they come and stand in front of you again
    const f = R.facing(), off = Math.abs(turnBy(Math.PI, f)); if (!this.set) { const v = Math.abs(turnBy(this.pf ?? f, f)) / dt; this.still = v < .5 ? this.still + dt : 0; if (this.still > .45 && this.t > .6 || this.t > 4) { this.set = true; if (off > .12) this.face(); } else if (off > .9) this.face(); } else { this.away = off > 1.75 ? (this.away || 0) + dt : 0; if (this.away > 1.2) { this.away = 0; this.face(); } } this.pf = R.facing(); R.place(0);
    const want = R.facing(), d = turnBy(this.yaw, want); this.yaw += clamp(Math.abs(d) - .38, 0, 4) * Math.sign(d) * Math.min(1, dt * 12) + d * Math.min(1, dt * 1.6); U.head.copy(R.head); U.hq.copy(R.hq); U.yaw = this.yaw; for (const [k, i] of [['L', 0], ['R', 1]]) { const h = R.hands[i]; U[k].p.copy(h.p); U[k].q.copy(h.fr); U[k].g = lerp(U[k].g, clamp(.12 + h.grip * .75, 0, .9), Math.min(1, dt * 20)); }
    // where the hands point
    for (const i of [0, 1]) {
      const h = R.hands[i], o = a1.copy(h.p), n = a2.copy(Z).applyQuaternion(h.aim).clone(), p = o.clone().addScaledVector(n, .07); let hit = null, len = 3.4; for (const w of this.who) { const t = this.aim(p, n, w); if (t !== null && t < len) { len = t; hit = w; } } const B = this.beams[i]; B.position.copy(p); B.quaternion.copy(h.aim); B.scale.set(1, 1, len); this.dots[i].visible = !!hit; if (hit) this.dots[i].position.copy(p).addScaledVector(n, len); if (this.picked) { B.visible = this.dots[i].visible = false; continue; } B.visible = true;
      if (hit !== this.over[i]) { this.over[i] = hit; if (hit) { this.last = hit.team; h.buzz(.35, 25); G.snd.play('sel', null, { v: .5 }); } } const down = h.trig > .5; if (!down) this.armed[i] = true; else if (this.armed[i] && !h.was.trig && hit && this.t > .5) this.choose(hit); }
    const over = this.picked || this.over[1] || this.over[0], k = Math.min(1, dt * 9), out = this.picked ? clamp((this.pt = this.pt + dt) / .95, 0, 1) : 0;
    for (const w of this.who) { const hot = this.over.includes(w) || this.picked === w; w.glow = lerp(w.glow, this.picked && !hot ? 0 : hot ? 1.3 : over ? .34 : .82, k); w.big = lerp(w.big, hot ? 1.22 : 1, k); w.av.amb.set(.98, .98, .92).multiplyScalar(w.glow * (1 - clamp(out * 2.4 - 1.4, 0, 1))); this.copy(w, dt); const u = w.sign.u; u.t.value = this.t + w.sign.seed; u.amp.value = this.picked === w ? 1 : hot ? .28 : 0; u.lit.value = (this.picked && !hot ? Math.max(0, 1 - out * 5) : hot ? 1.2 : over ? .55 : 1) * (1 - clamp(out * 2 - 1, 0, 1)); w.sign.mesh.scale.setScalar(w.big); }
    for (const s of this.title) { s.u.t.value = this.t + s.seed; s.u.lit.value = Math.max(0, 1 - out * 4); s.u.amp.value = out; } this.dust.material.uniforms.t.value = this.t; this.dust.material.uniforms.lit.value = 1 - out;
    // your own arms and body
    this.dim = lerp(this.dim, over ? .95 : .16, k); this.me.forEach((av, i) => { av.group.visible = (this.last === 1) === (i === 1); if (av.group.visible) { av.amb.setScalar(this.dim * (1 - out)); av.live(U, dt); } else av.settled = false; });
    R.latch(); for (const h of R.hands) h.was.trig = h.trig > .5; if (this.picked && this.pt > .95) { const t = this.picked.team; this.shut(); this.go(t); } }
  // distance along a ray to somebody, or null: generous, so that a shaky hand hits too
  aim(p, n, w) { const h = w.pose.head, dx = p.x - h.x, dz = p.z - h.z, A = n.x * n.x + n.z * n.z, r = .40; if (A < 1e-6) return null; const B = dx * n.x + dz * n.z, C = dx * dx + dz * dz - r * r, D = B * B - A * C; if (D < 0) return null; const t = (-B - Math.sqrt(D)) / A, y = p.y + n.y * t; return t > .2 && y > H - .15 && y < H + 2.28 ? t : null; }
  copy(w, dt) {
    const U = this.pose, P = w.pose, n = w.n, put = (from, to) => { this.flip(to.copy(from).sub(this.o), n); const l = Math.hypot(to.x, to.z), m = 1.25; if (l > m) { to.x *= m / l; to.z *= m / l; } return to.add(w.at); }; put(U.head, P.head); this.mirror(U.hq, n, P.hq); this.flip(a1.set(Math.sin(U.yaw), 0, Math.cos(U.yaw)), n); P.yaw = Math.atan2(a1.x, a1.z); for (const [a, b] of [['L', 'R'], ['R', 'L']]) { put(U[a].p, P[b].p); this.mirror(U[a].q, n, P[b].q); P[b].g = U[a].g; } w.av.live(P, dt); for (const [where, o] of w.gear) { hang(o, w.av, where); o.root.matrixWorldNeedsUpdate = true; } }
  choose(w) { this.picked = w; this.pt = 0; const s = this.G.snd; s.play('beep', null, { v: 1, wob: 0 }); s.play('latch', null, { v: .8 }); for (const h of this.G.rig.hands) h.buzz(.9, 120); }
  go(team) { const s = this.G.snd; if (s.breeze) s.breeze.set(.26, 1, 1.5); this.G.begin(team); }
  paint() { if (!this.on) return false; const ex = look.expo.value; look.expo.value = 1.55; this.G.rig.group.updateMatrixWorld(true); this.r.render(this.scene, this.camera); look.expo.value = ex; return true; }
}
