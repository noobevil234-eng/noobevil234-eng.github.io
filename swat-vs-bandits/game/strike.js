// The laptop in the SWAT base. One player at a time takes a bomb down onto the city, looking straight down and steering it.
// After that the laptop is busy for two minutes, for everybody. The hub decides who may fly; the pilot's own game flies the bomb.
import * as THREE from 'three';
import { look, material, clamp, lerp, rnd } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Y = V(0, 1, 0), Z = V(0, 0, 1), a1 = V(), a2 = V(), a3 = V(), q1 = Q(), SKY = new THREE.Color(), r2 = v => Math.round(v * 100);
export const WAIT = 120, REACH = 9.5;                                                     // seconds between two bombs; how far one reaches, in metres
const TOP = 118, PX = 320, BACK = 8.6, DESK = V(-2.45, .80, 58.70), RACK = V(-4.3, 0, 54.6), SEAT = V(-2.45, 0, 57.98);     // where laptop, bomb rack and a computer pilot stand in the city; other maps move them (places.js)
// which bomb goes first (the shark), and where each one lies in the rack: level, side, how high its body rests
const ORDER = [4, 2, 8, 3, 1, 6, 7, 5], LEVEL = [.30, .82, 1.34, 1.86], SLOT = { 8: [0, 0, .207], 4: [0, 1, .144], 2: [1, 0, .118], 3: [1, 1, .160], 1: [2, 0, .083], 6: [2, 1, .090], 7: [3, 0, .090], 5: [3, 1, .057] };

const PIC = 'out vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }';
// the big picture in front of the pilot: the city from above, with a sight, red brackets round bandits out in the open, and a bar for the height
const VIEW = `precision highp float; uniform sampler2D map; uniform vec4 mk[8]; uniform vec2 aim; uniform float alt, noise, hurt, t, open; in vec2 q; out vec4 o; const float N = ${PX}.;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){ vec2 g = floor((q - .5)*N*1.06 + N*.5), u = (g + .5)/N; vec2 e = abs(g + .5 - N*.5) - N*.5; float edge = max(e.x, e.y);
  if (edge > 0.) { float s = edge > 7. ? .55 : edge < 2. ? .35 : 1.; vec2 c = floor((g + 12.)/26.), r = (g + 12.) - c*26. - 13.; if (edge > 3. && edge < 7. && abs(r.x) < 2. && abs(r.y) < 2.) s = 1.7; vec3 b = vec3(.105, .125, .118)*s*(.85 + .3*h(floor(g*.5))); o = vec4(mix(b, vec3(.42, .03, .02), hurt*.8), 1.); return; }
  if (abs(g.y + .5 - N*.5) > N*.5*open) { o = vec4(.012, .018, .016, 1.); return; }
  vec3 c = texture(map, u).rgb; c *= .93 + .07*mod(g.y, 2.); c *= 1. - .35*dot(u - .5, u - .5)*2.; vec3 k = c;
  for (int i = 0; i < 8; i++) { if (mk[i].w < .5) continue; vec2 d = abs(g - floor(mk[i].xy*N)); float s = floor(mk[i].z), m = max(d.x, d.y); if (m > s - 2. && m <= s && min(d.x, d.y) > s*.35) k = vec3(.95, .10, .06); else if (m <= s + 1. && m > s - 3. && min(d.x, d.y) > s*.35 - 1.) k *= .25; }
  { vec2 d = abs(g - floor(aim*N)); float a = min(d.x, d.y), b = max(d.x, d.y); bool on = a < 1. && b > 4. && b < 13. || b < 1.; bool ed = a < 2. && b > 3. && b < 14. || b < 2.; float rr = abs(length(d) - 9.); if (rr < .8) on = true; if (on) k = vec3(.95, .95, .82); else if (ed || rr < 1.8) k *= .3; }
  { vec2 p = g - vec2(N - 17., 60.); if (p.x >= -1. && p.x <= 7. && p.y >= -1. && p.y <= 201.) { bool rim = p.x < 0. || p.x > 6. || p.y < 0. || p.y > 200.; float f = alt*200.; k = rim ? vec3(.02) : p.y < f ? mix(vec3(.90, .16, .08), vec3(.88, .86, .66), clamp(alt*1.6, 0., 1.)) : vec3(.07, .09, .08); if (!rim && mod(p.y, 25.) < 1.) k *= .5; } }
  if (noise > 0.) { float r = h(floor(g/vec2(3., 1.)) + floor(t*40.)), z = h(vec2(floor(g.y/9.), floor(t*18.))); k = mix(k, vec3(r*.8 + z*.12), clamp(noise*1.15 - z*.15, 0., 1.)); }
  if (hurt > 0. && edge > -26. - 20.*h(floor(g*.5))) k = mix(k, vec3(.45, .02, .015), hurt*.7);
  o = vec4(k, 1.); }`;
// the laptop's own little picture: the city lying on its side, eight bombs, and either a blinking sight, a filling bar or the bomb on its way
const SMALL = `precision highp float; uniform sampler2D map; uniform float fill, mode, left, no, t, lit; uniform vec2 dot_; in vec2 q; out vec4 o; const vec2 N = vec2(128., 78.);
void main(){ vec2 g = floor(q*N), u = (g + .5)/N; vec3 c = texture(map, u).rgb; float y = dot(c, vec3(.3, .6, .1)); bool blink = fract(t*1.4) < .6; vec3 k = mix(vec3(.45, 1., .72)*y*1.25, c*1.1, .45)*(.9 + .1*mod(g.y, 2.));
  if (mode < .5) { vec2 d = abs(g - vec2(64., 36.)); float a = min(d.x, d.y), b = max(d.x, d.y); if (blink && (a < 1. && b > 3. && b < 12. || abs(b - 9.) < .5 && a < 6.)) k = vec3(1., .22, .12); }
  else if (mode < 1.5) { k *= .22; vec2 d = g - vec2(18., 30.); if (d.x >= 0. && d.x < 92. && d.y >= 0. && d.y < 15.) { bool rim = d.x < 2. || d.x >= 90. || d.y < 2. || d.y >= 13.; k = rim ? vec3(.92, .90, .72) : (d.x - 3.) < fill*86. && d.x >= 3. && d.y >= 3. && d.y < 12. && mod(d.x, 6.) != 2. ? vec3(.95, .62, .14) : vec3(.03, .045, .04); } }
  else { k *= .62; vec2 d = abs(g - floor(dot_*N)); float b = max(d.x, d.y); if (b < 2. || blink && b > 4. && b < 6.) k = vec3(1., .20, .10); }
  { vec2 p = g - vec2(12., 64.); float i = floor(p.x/13.), x = p.x - i*13.; if (i >= 0. && i < 8. && p.y >= 0. && p.y < 11.) { bool b = x >= 4. && x < 7. && p.y > 0. || x >= 5. && x < 6. || (p.y > 7. && x >= 2. && x < 9. && abs(x - 5.) <= p.y - 7.); if (b) k = i < left ? vec3(.92, .90, .72) : vec3(.10, .13, .12); else k *= .45; } }
  if (no > 0. && max(abs(g.x - 63.5) - 58., abs(g.y - 38.5) - 33.) > -no*4.) k = mix(k, vec3(1., .10, .06), min(1., no*2.)); o = vec4(k*lit, 1.); }`;

export class Strike {
  constructor(G, renderer, camera) {
    Object.assign(this, { G, r: renderer, camera, wait: 0, used: 0, pilot: null, t: 0, mine: false, view: 0, vt: 0, no: 0, clock: 0, tell: 0, hurt: 0, stick: [0, 0, 0] }); this.p = V(); this.v = V(); this.far = null; this.err = V(); this.off = V(); this.seat = [SEAT.x, SEAT.z]; this.plans = new Map(); this.desk(); this.air = new THREE.Mesh(G.bin.geo('Bomb_4').geo, material(G.bin.tex.Bomb_Kit)); this.air.material.uniforms.amb.value.set(.95, .93, .86); this.air.visible = false; this.air.frustumCulled = false; G.town.add(this.air); this.rack();
    // the pilot's picture is drawn small and shown big, so its pixels are as chunky as everything else
    const o = { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false }; this.rt = new THREE.WebGLRenderTarget(PX, PX, o); this.cam = new THREE.PerspectiveCamera(54, 1, .4, 500); this.cam.up.set(0, 0, -1);
    this.room = new THREE.Scene(); this.room.background = new THREE.Color(.006, .009, .008); this.u = { map: { value: this.rt.texture }, mk: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, aim: { value: new THREE.Vector2(.5, .5) }, alt: { value: 1 }, noise: { value: 0 }, hurt: { value: 0 }, t: { value: 0 }, open: { value: 1 } }; this.pic = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 2.36), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: PIC, fragmentShader: VIEW })); this.pic.frustumCulled = false; this.room.add(this.pic);
    renderer.compile(this.room, this.cam); }
  // on to another map: laptop and bombs stand in that map's SWAT base, and the laptop shows that map from above
  move(place) {
    const G = this.G, d = this.off.set(...place.shift[0]), g = this.top, B = this.bomb = place.bomb; this.end(); this.quit(0); g.visible = this.pile.visible = !!B; if (!B) return; g.position.copy(DESK).add(d); g.updateMatrixWorld(true); this.inv = g.matrixWorld.clone().invert(); this.at = V(DESK.x, DESK.y + .10, DESK.z).add(d); this.seat = [SEAT.x + d.x, SEAT.z + d.z]; this.pile.position.copy(d); const W = place.world; W.light(this.at.x, 57.9 + d.z, this.mat.uniforms.amb.value, d.y + .5).multiplyScalar(1.25); W.light(RACK.x + 1.1 + d.x, RACK.z + d.z, this.pile.material.uniforms.amb.value, d.y + .5).multiplyScalar(.82);
    if (!this.plans.has(place)) { const [a, b] = B.plan, m = new THREE.WebGLRenderTarget(256, 156, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false }), c = new THREE.OrthographicCamera(-a, a, b, -b, 1, 200); c.up.set(-1, 0, 0); c.position.set(0, 90, 0); c.lookAt(0, 0, 0); this.shoot(m, c, B.plan[2]); this.plans.set(place, m); } this.su.map.value = this.plans.get(place).texture; }

  // ---------- the laptop on the briefing table ----------
  desk() {
    const G = this.G, B = G.bin, g = this.top = new THREE.Group(), mat = this.mat = material(B.tex.Swat_Kit), add = (n, p, at) => { const m = new THREE.Mesh(B.geo(n).geo, mat); if (at) m.position.copy(at); p.add(m); return m; }; g.rotation.y = Math.PI; const base = add('Laptop_Base', g), lid = add('Laptop_Lid', base, B.at('Laptop_Lid')); lid.rotation.x = -.34; this.su = { map: { value: null }, fill: { value: 0 }, mode: { value: 0 }, left: { value: 8 }, no: { value: 0 }, t: { value: 0 }, lit: { value: 1 }, dot_: { value: new THREE.Vector2() } };
    const s = B.geo('Laptop_Screen').geo.clone(), P = s.attributes.position, U = s.attributes.uv; s.computeBoundingBox(); const b = s.boundingBox; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) - b.min.x) / (b.max.x - b.min.x), (P.getY(i) - b.min.y) / (b.max.y - b.min.y)); const scr = new THREE.Mesh(s, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.su, vertexShader: PIC, fragmentShader: SMALL })); lid.add(scr); G.town.add(g); }
  // how far a point is from the laptop
  near(p) { if (!this.bomb) return 99; a1.copy(p).applyMatrix4(this.inv); return Math.hypot(Math.max(Math.abs(a1.x) - .20, 0), Math.max(-.02 - a1.y, 0, a1.y - .25), Math.max(-.22 - a1.z, 0, a1.z - .15)); }
  rack() { const G = this.G, l = [], n = this.used % 8; ORDER.forEach((b, i) => { if (i < n) return; const [y, x, r] = SLOT[b]; l.push(['Bomb_' + b, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(RACK.x + (x ? .35 : -.35), LEVEL[y] + r, RACK.z)]); }); if (!this.pile) { this.pile = new THREE.Mesh(new THREE.BufferGeometry(), material(G.bin.tex.Bomb_Kit)); G.town.add(this.pile); } this.pile.geometry.dispose(); this.pile.geometry = G.bin.weldAt(l).geo; this.su.left.value = 8 - n; }

  // ---------- who may fly ----------
  // air bombs only exist on maps that have a `bomb` line in places.js: the city. In the objective modes they are free while a round is being played
  get free() { return !!this.bomb && this.wait <= 0 && this.pilot === null && !this.G.match.phase && !this.G.modes.calm; }
  ask() { const G = this.G, M = G.match; G.snd.play('type', this.at, { v: .9 }); if (!this.free) { this.no = 1; G.snd.play('beep', this.at, { v: .8, r: .55, wob: 0 }); return false; } if (M.hub) return this.grant(G.player); if (M.net) M.net.send(['b', 0]); return true; }
  grant(s) { if (!this.free || !s || s.dead || s.team !== 0) return false; const h = s.pose.head; if (Math.hypot(h.x - this.at.x, h.z - this.at.z) > 2.4) return false; this.G.match.tell(['b', 1, s.id, this.used]); this.start(s.id, this.used); return true; }
  start(id, k) {
    const G = this.G; this.end(); this.pilot = id; this.used = k + 1; this.wait = WAIT; this.t = 0; this.tell = 0; this.p.set(0, TOP, 0); this.v.set(0, -7, 0); this.far = null; this.plan = null; this.broke = !G.place.world.thin; this.err.set(rnd(-1, 1), 0, rnd(-1, 1)).setLength(rnd(.5, 4.5)); this.air.geometry = G.bin.geo('Bomb_' + ORDER[k % 8]).geo; this.air.visible = true; this.rack(); G.snd.play('launch', a1.set(RACK.x, 7, RACK.z).add(this.off), { v: 2.2, ref: 8, roll: .9 }); G.snd.play('beep', this.at, { v: 1, wob: 0 }); this.hiss = G.snd.bomb(); const P = G.player; if (P && P.id === id && P.playing && !P.dead) this.enter(); }
  get own() { const G = this.G, P = G.player; if (this.pilot === null) return false; if (P && P.id === this.pilot) return true; if (!G.match.hub) return false; const s = G.match.body(this.pilot); return !s || !!s.brain; }
  end() { this.pilot = null; this.air.visible = false; if (this.hiss) { this.hiss.stop(); this.hiss = null; } }
  // a new match, or somebody else's match: everything as good as new
  reset() { this.end(); this.quit(0); this.wait = 0; this.used = 0; this.rack(); }
  // what the hub says about it, for players who come in late
  get news() { return [Math.round(this.wait), this.used, this.pilot === null ? '' : this.pilot]; }
  sync([w, n, id]) { if (typeof w !== 'number') return; if (Math.abs(w - this.wait) > 2) this.wait = w; if (id && this.pilot === null && n > this.used) { this.start(id, n - 1); this.wait = w; } else if (n !== this.used && this.pilot === null) { this.used = n; this.rack(); } if (!id && this.pilot !== null && this.t > 3 && !this.mine) { if ((this.lost = (this.lost || 0) + 1) > 20) this.end(); } else this.lost = 0; }
  hear(e, from) {
    const M = this.G.match, k = e[1], ok = !M.hub || from === this.pilot && e[2] === from; if (k === 0) { if (M.hub) this.grant(M.body(from)); return; } if (k === 1) { if (!M.hub) this.start(e[2], e[3]); return; } if (!ok || this.pilot === null || e[2] !== this.pilot) return; if (M.hub) M.net.cast(e, from); const p = V(e[3] / 100, e[4] / 100, e[5] / 100); if (![p.x, p.y, p.z].every(Number.isFinite)) return; p.set(clamp(p.x, -30, 30), clamp(p.y, 0, TOP), clamp(p.z, -70, 70));
    if (k === 2) { if (!this.own) this.far = { p, v: V(e[6] / 100, e[7] / 100, e[8] / 100), t: 0 }; } else if (k === 3) this.land(p, V(e[6] / 100, e[7] / 100, e[8] / 100)); }

  // ---------- on its way down ----------
  // the sticks and triggers steer the bomb now, not you
  take(hands) { const [L, R] = hands, a = Math.hypot(L.sx, L.sy) > Math.hypot(R.sx, R.sy) ? L : R, m = Math.hypot(a.sx, a.sy), k = m > .12 ? Math.min(1, (m - .12) / .78) / m : 0, tr = Math.max(L.trig, R.trig); if (tr < .2) this.armed = true; this.stick = [a.sx * k, a.sy * k, this.armed && tr > .5 ? 1 : 0]; if (this.view === 1 && this.vt > .6 && (L.b || R.b)) this.quit(.3); for (const h of hands) { h.sx = h.sy = h.trig = 0; h.a = h.b = h.sc = false; } }
  // a computer pilot goes for wherever most bandits stand out in the open, and misses a little
  auto(dt) {
    const G = this.G; this.look = (this.look || 0) - dt; if (this.look <= 0) { this.look = .4; let best = null, bs = 0; const l = G.bodies().filter(b => b.team === 1 && !b.dead && this.open(b)); for (const b of l) { let s = 1; for (const c of l) if (c !== b && b.av.hips.distanceTo(c.av.hips) < 6) s++; s -= Math.hypot(b.av.hips.x - this.p.x, b.av.hips.z - this.p.z) / 60; if (this.plan === b) s += .8; if (s > bs) { bs = s; best = b; } } this.plan = best; } const T = this.plan, left = this.p.y / Math.max(4, -this.v.y); if (!T || !T.av) return [0, 0, 0]; const q = T.pose || T, k = Math.min(left, 1.6) * .6, tx = T.av.hips.x + (q.vx || 0) * k + this.err.x, tz = T.av.hips.z + (q.vz || 0) * k + this.err.z; return [clamp((tx - this.p.x - this.v.x * .4) / 5, -1, 1), clamp((tz - this.p.z - this.v.z * .4) / 5, -1, 1), 0]; }
  // is there nothing but sky above this body?
  open(b) { const h = b.av.headJ; return this.G.world.sky(h.x, h.y + .3, h.z); }
  fall(dt) {
    const G = this.G, W = G.world, p = this.p, v = this.v, own = this.own; this.t += dt;
    if (own) {
      const s = G.match.body(this.pilot), [x, z, d] = this.mine ? this.stick : s && s.brain && !s.dead ? this.auto(dt) : [0, 0, 0]; v.x += (x * 14 - v.x) * Math.min(1, dt * 2.6); v.z += (z * 14 - v.z) * Math.min(1, dt * 2.6); v.y += (-(lerp(8, 15.5, clamp(this.t / 7, 0, 1)) + d * 12) - v.y) * Math.min(1, dt * 2.4); const [x0, x1, z0, z1] = this.bomb.lim, nx = p.x + v.x * .3, nz = p.z + v.z * .3; if (nx > x1 && v.x > 0 || nx < x0 && v.x < 0) v.x *= Math.max(0, 1 - dt * 14); if (nz > z1 && v.z > 0 || nz < z0 && v.z < 0) v.z *= Math.max(0, 1 - dt * 14);
      const l = v.length(), n = a3.copy(v).divideScalar(l).clone(), t = W.fall(p, n, l * dt + 1.2), wall = t < l * dt + 1.2; if (wall || p.y + v.y * dt < W.floor(p.x, p.z) + 1.1 || this.t > 24) { const e = wall ? p.clone().addScaledVector(n, t) : V(p.x, W.floor(p.x, p.z), p.z), f = wall ? W.tree.normal(V(), n.x, n.y, n.z) : Y.clone(); G.match.tell(['b', 3, this.pilot, r2(e.x), r2(e.y), r2(e.z), r2(f.x), r2(f.y), r2(f.z)]); this.land(e, f); return; }
      p.addScaledVector(v, dt); this.tell -= dt; if (this.tell <= 0) { this.tell = .1; G.match.tell(['b', 2, this.pilot, r2(p.x), r2(p.y), r2(p.z), r2(v.x), r2(v.y), r2(v.z)]); }
    } else { const f = this.far; if (f) { f.t += dt; v.lerp(f.v, Math.min(1, dt * 10)); p.addScaledVector(v, dt).lerp(a1.copy(f.p).addScaledVector(f.v, Math.min(f.t, 1)), Math.min(1, dt * 8)); } else p.addScaledVector(v, dt); p.y = Math.max(p.y, W.floor(p.x, p.z) + 1.2); if (G.match.hub && this.t > 27) { this.land(V(p.x, W.floor(p.x, p.z), p.z), Y.clone(), true); return; } }
    // under the ground it has to come through the ceiling first
    if (!this.broke && p.y < 9) { a1.set(p.x, 9, p.z); const t = W.own.ray(a1.x, 9, a1.z, 0, -1, 0, 9), y = 9 - t; if (!W.frail(p.x, y, p.z)) this.broke = true; else if (p.y - 1 < y) { this.broke = true; G.fx.burst(V(p.x, y - .02, p.z), W.own.normal(V(), 0, 1, 0)); G.snd.play('boom', V(p.x, y, p.z), { v: .9, ref: 9, r: 1.6, lp: 2600 }); } }
    // nose first, leaning the way it goes, slowly rolling
    const A = this.air, lean = this.view ? 1.9 : 1.2, n = a1.set(v.x * lean, v.y, v.z * lean).normalize(); A.quaternion.setFromUnitVectors(Z, n).multiply(q1.setFromAxisAngle(Z, this.t * .9)); A.position.copy(p); const k = 1 - clamp(p.y / TOP, 0, 1); if (this.hiss) this.hiss.set(p, k);
    this.puff = (this.puff || 0) - dt; if (this.puff <= 0) { this.puff = .045; if (!this.view) { a2.copy(p).addScaledVector(n, -1.3); G.fx.trail(a2); } } G.fx.flame(a2.copy(p).addScaledVector(n, -1.25), .55); }

  // ---------- and there it is ----------
  land(p, n, tell) {
    const G = this.G, M = G.match, s = M.body(this.pilot) || G.bodies().find(b => b.team === 0) || null; if (tell) M.tell(['b', 3, this.pilot, r2(p.x), r2(p.y), r2(p.z), r2(n.x), r2(n.y), r2(n.z)]); this.end(); if (this.view === 1) this.quit(.7, true); const f = G.world.floor(p.x, p.z), low = p.y - f < 1.6, c = p.clone().addScaledVector(n, .35); G.fx.boom(c, n, low); G.snd.play('boom', c, { v: 3.2, ref: 15, roll: .85, wob: .02 }); if (low) for (let i = 0; i < 3; i++) { const a = i * 2.1 + p.x, q = V(p.x + Math.cos(a) * 2.6, 0, p.z + Math.sin(a) * 2.6); if (G.world.at(q.x, q.z) >= 0) M.blaze(q, s); }
    for (const o of M.corpses) { const d = o.av.hips.distanceTo(c); if (d < REACH) o.av.shove(o.av.hips.clone(), a1.copy(o.av.hips).sub(c).normalize().add(a2.set(0, .7, 0)), 9 * (1 - d / REACH)); }
    const d = G.player.playing ? c.distanceTo(G.rig.head) : 99; if (d < 45) for (const h of G.rig.hands) h.buzz(clamp(1.2 - d / 45, .15, 1), 260); if (M.hub && s) this.harm(c, s); }
  // the hub works out who was too close: walls help, being on the same side as the pilot helps more
  harm(c, s) {
    const G = this.G, M = G.match; for (const b of [...G.bodies()]) { if (b.team === s.team || b.dead || !b.av || b.safe > 0) continue; const ch = a1.copy(b.av.neck).lerp(b.av.hips, .35).clone(), d = Math.min(ch.distanceTo(c), b.av.headJ.distanceTo(c)); if (d > REACH) continue; const up = c.clone(); up.y += .7; const seen = G.world.sees(up, ch) || G.world.sees(up, b.av.headJ) || G.world.sees(c, ch), hp = Math.round(185 * Math.pow(1 - d / REACH, .85) * (seen ? 1 : .18)); if (hp < 5) continue; const dir = ch.clone().sub(c).normalize(), p = ch.clone().addScaledVector(dir, -.17); M.blast(s, b, hp, p, dir); } }

  // ---------- what the pilot sees ----------
  enter() { const G = this.G, R = G.rig, f = R.facing(); this.mine = true; this.view = 1; this.vt = 0; this.armed = false; this.stick = [0, 0, 0]; this.hurt = 0; G.player.away = true; this.pic.position.copy(R.head).add(a1.set(Math.sin(f) * 1.62, -.06, Math.cos(f) * 1.62)); this.pic.rotation.set(0, f + Math.PI, 0); for (const m of this.u.mk.value) m.w = 0; this.hums = ['scope', 'roar'].map(n => G.snd.loop(n)); if (this.hums[0]) this.hums[0].set(.35, 1, .1); }
  // back to your own eyes: after `t` seconds of snow on the screen
  quit(t = 0, bang) { this.mine = false; if (!this.view) return; if (t > 0) { this.view = 2; this.vt = this.vt0 = t; if (bang) this.G.snd.play('boom', null, { v: .5, lp: 900, r: .8 }); } else this.shut(); }
  shut() { this.view = 0; this.G.player.away = false; for (const h of this.hums || []) if (h) h.stop(.08); this.hums = null; }
  jolt() { this.hurt = 1; }

  update(dt) {
    const G = this.G, P = G.player; this.clock += dt; if (this.wait > 0) this.wait = Math.max(0, this.wait - dt); if (this.pilot !== null) this.fall(dt); this.no = Math.max(0, this.no - dt * 1.6); this.hurt = Math.max(0, this.hurt - dt * 1.5);
    const s = this.su, a = P && P.playing && P.team === 0 && !P.dead && this.free && [0, 1].some(i => !P.st[i].item && !P.st[i].role && this.near(G.rig.hands[i].p) < .10); this.mat.uniforms.glow.value = lerp(this.mat.uniforms.glow.value, a ? .30 : 0, Math.min(1, dt * 14)); s.t.value = this.clock % 1000; s.no.value = this.no; s.mode.value = this.pilot !== null ? 2 : this.wait > 0 ? 1 : 0; s.fill.value = 1 - this.wait / WAIT; if (this.bomb) s.dot_.value.set(.5 - this.p.z / 2 / this.bomb.plan[0], .5 - this.p.x / 2 / this.bomb.plan[1]); s.lit.value = 1 + (a ? .25 : 0); if (s.mode.value !== this.was) { if (this.was === 1 && s.mode.value === 0 && this.bomb) G.snd.play('beep', this.at, { v: 1.1, r: 1.25, wob: 0 }); this.was = s.mode.value; }
    if (!this.view) return; if (this.view === 1 && (P.dead || !P.playing)) { this.mine = false; this.shut(); return; } if (this.view === 2) { this.vt -= dt; if (this.vt <= 0 || P.dead) { this.shut(); return; } } else this.vt += dt; if (this.hums && this.hums[1]) this.hums[1].set(.20 + .35 * (1 - clamp(this.p.y / TOP, 0, 1)) + this.stick[2] * .2, .8 + .3 * this.stick[2], .1); }
  // the look down, straight behind the bomb, with everything the sticks do shown a little ahead
  aim() {
    const G = this.G, c = this.cam, p = this.p, v = this.v, u = this.u, left = Math.max(0, p.y - G.world.floor(p.x, p.z)) / Math.max(5, -v.y); c.position.set(p.x - v.x * .08, p.y + BACK, p.z - v.z * .08); c.lookAt(p.x + v.x * .03, p.y - 6, p.z + v.z * .03); c.updateMatrixWorld(true); const put = (o, x, y, z) => { a1.set(x, y, z).project(c); return o.set(a1.x * .5 + .5, a1.y * .5 + .5); }; const k = Math.min(left, 2.2); put(u.aim.value, p.x + v.x * k, G.world.floor(p.x + v.x * k, p.z + v.z * k), p.z + v.z * k); u.aim.value.set(clamp(u.aim.value.x, .05, .93), clamp(u.aim.value.y, .05, .95)); u.alt.value = clamp(p.y / TOP, 0, 1); u.hurt.value = this.hurt; u.t.value = this.clock % 100;
    let n = 0; for (const b of G.bodies()) { if (n > 7) break; if (b.team !== 1 || b.dead || !b.av) continue; if (!(this.clock < (b.skyT || 0))) { b.skyT = this.clock + rnd(.12, .2); b.sky = this.open(b); } if (!b.sky) continue; const h = b.av.hips, m = u.mk.value[n], d = c.position.y - h.y; a1.set(h.x, h.y + .4, h.z).project(c); if (Math.abs(a1.x) > .97 || Math.abs(a1.y) > .97) continue; m.set(a1.x * .5 + .5, a1.y * .5 + .5, clamp(PX * .62 / d * 1.1, 6, 26), 1); n++; } for (; n < 8; n++) u.mk.value[n].w = 0; }
  // draw the city into a small picture from another camera; the headset's own picture is left exactly as it was
  shoot(rt, cam, bright = this.bomb.view) { const r = this.r, G = this.G, old = r.getRenderTarget(), xr = r.xr.enabled, far = look.far.value, ex = look.expo.value, vis = G.visor ? G.visor.mesh.visible : false, sky = G.city.sky.visible; if (G.visor) G.visor.mesh.visible = false; G.city.sky.visible = false; look.far.value = 4000; look.expo.value = bright; r.xr.enabled = false; r.getClearColor(SKY); r.setClearColor(0x171b16); r.setRenderTarget(rt); r.clear(); r.render(G.scene, cam); r.setRenderTarget(old); r.setClearColor(SKY); r.xr.enabled = xr; look.far.value = far; look.expo.value = ex; G.city.sky.visible = sky; if (G.visor) G.visor.mesh.visible = vis; }
  // returns true when the pilot's picture has been drawn instead of the world
  paint() { if (!this.view) return false; const u = this.u; if (this.view === 1) { this.aim(); this.shoot(this.rt, this.cam); u.noise.value = clamp(1 - this.vt * 3, 0, 1) * .9; u.open.value = clamp(this.vt * 5, .02, 1); } else { u.noise.value = 1; u.open.value = clamp(this.vt / Math.min(.18, this.vt0), 0, 1); u.t.value = this.clock % 100; } this.r.render(this.room, this.camera); return true; }
}
