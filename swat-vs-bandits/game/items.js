// Everything you can hold. Each gun is made of the parts that really move: bolt, handle, magazine, trigger, barrel.
import * as THREE from 'three';
import { material, geometryOf, clamp, lerp, rnd } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cm = (x, y, z) => new THREE.Vector3(x / 100, y / 100, z / 100), Q = () => new THREE.Quaternion(), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);

export const SLOTS = { Handguard: ['Handguard_Keymod', 'Handguard_Long', 'Handguard_Classic', 'Handguard_Quad'], Muzzle: ['Muzzle_FlashHider', 'Muzzle_Brake', 'Muzzle_Suppressor', 'Muzzle_LongSuppressor'], Stock: ['Stock_Classic', 'Stock_Skeleton', 'Stock_Marksman', 'Stock_Tube'], Magazine: ['Mag_Polymer', 'Mag_Metal', 'Mag_Large', 'SMG_Mag'], Grip: ['Grip_Standard', 'Grip_Beavertail', 'Grip_Slotted'], Foregrip: ['', 'Foregrip_Vertical', 'Foregrip_Angled'], Trigger: ['Trigger_Curved', 'Trigger_Straight'] };
export const ROUNDS = { Mag_Polymer: 30, Mag_Metal: 30, Mag_Large: 60, SMG_Mag: 32 };
const BODY = ['Receiver_Upper', 'Receiver_Lower', 'Bolt', 'ChargingHandle', 'DustCover', 'Selector', 'Sight_Rear'], ORDER = ['Handguard', 'Muzzle', 'Stock', 'Magazine', 'Grip', 'Foregrip', 'Trigger'];
export const slotOf = part => Object.keys(SLOTS).find(k => SLOTS[k].includes(part));

// ---------- the parts bin ----------
export class Bin {
  constructor(city, glb, gear, gearTex, swat, swatTex) { this.more = []; this.gear = gear; this.swat = swat; this.g = city.geos; this.tex = { ...city.kits, Gear_Kit: gearTex, ...swatTex }; this.glb = glb; swat.g.meshes.forEach((m, i) => { this.g[m.name] = { geo: geometryOf(swat, i), kit: swat.g.materials[m.primitives[0].material].name }; }); gear.g.meshes.forEach((m, i) => { this.g[m.name] = { geo: geometryOf(gear, i), kit: 'Gear_Kit' }; }); this.merged = new Map(); }
  // a box of parts from a file of its own, all painted from one picture
  add(glb, tex, kit) { this.more.push(glb); this.tex[kit] = tex; glb.g.meshes.forEach((m, i) => { this.g[m.name] = { geo: geometryOf(glb, i), kit }; }); }
  at(n) { for (const g of [this.glb, this.gear, this.swat, ...this.more]) { const i = g.find(n); if (i >= 0) return V(...(g.g.nodes[i].translation || [0, 0, 0])); } throw new Error('no node ' + n); }
  geo(n) { const g = this.g[n]; if (!g) throw new Error('no part ' + n); return g; }
  skins(amb) { const o = {}; for (const k in this.tex) { o[k] = material(this.tex[k], { gore: k !== 'Gear_Kit' }); o[k].uniforms.amb.value = amb; } return o; }
  mesh(n, skins) { const g = this.geo(n), m = new THREE.Mesh(g.geo, skins[g.kit]); m.name = n; return m; }
  // several parts welded into one drawing, for other people's guns
  weld(key, list) {
    if (this.merged.has(key)) return this.merged.get(key); let nv = 0, ni = 0; for (const [n] of list) { nv += this.geo(n).geo.attributes.position.count; ni += this.geo(n).geo.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint16Array(ni); let v = 0, i = 0;
    for (const [n, at] of list) { const g = this.geo(n).geo, p = g.attributes.position.array, c = p.length / 3; for (let k = 0; k < c; k++) { P[(v + k) * 3] = p[k * 3] + at.x; P[(v + k) * 3 + 1] = p[k * 3 + 1] + at.y; P[(v + k) * 3 + 2] = p[k * 3 + 2] + at.z; } N.set(g.attributes.normal.array, v * 3); U.set(g.attributes.uv.array, v * 2); const x = g.index.array; for (let k = 0; k < x.length; k++) I[i + k] = x[k] + v; v += c; i += x.length; }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); b.setIndex(new THREE.BufferAttribute(I, 1)); b.computeBoundingSphere(); const o = { geo: b, kit: this.geo(list[0][0]).kit }; this.merged.set(key, o); return o;
  }
  // the same with whole placements: [name, matrix]
  weldAt(list) { let nv = 0, ni = 0; for (const [n] of list) { nv += this.geo(n).geo.attributes.position.count; ni += this.geo(n).geo.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint16Array(ni), p = V(), r = new THREE.Matrix3(); let v = 0, i = 0; for (const [n, m] of list) { const g = this.geo(n).geo, a = g.attributes, c = a.position.count, x = g.index.array; r.setFromMatrix4(m); for (let k = 0; k < c; k++) { p.fromBufferAttribute(a.position, k).applyMatrix4(m).toArray(P, (v + k) * 3); p.fromBufferAttribute(a.normal, k).applyMatrix3(r).toArray(N, (v + k) * 3); } U.set(a.uv.array, v * 2); for (let k = 0; k < x.length; k++) I[i + k] = x[k] + v; v += c; i += x.length; } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); b.setIndex(new THREE.BufferAttribute(I, 1)); b.computeBoundingSphere(); b.computeBoundingBox(); return { geo: b, kit: this.geo(list[0][0]).kit }; }
  // where every fitted part of a carbine sits
  layout(cfg) { const h = this.at('Socket_Handguard'), t = '_' + cfg.Handguard.split('_')[1], l = BODY.map(n => [n, this.at(n)]); l.push([cfg.Handguard, h]); for (const s of ['Stock', 'Grip', 'Trigger', 'Magazine']) if (cfg[s]) l.push([cfg[s], this.at('Socket_' + s)]); const mz = h.clone().add(this.at('Socket_Muzzle' + t)), fg = h.clone().add(this.at('Socket_Foregrip' + t)); if (cfg.Muzzle) l.push([cfg.Muzzle, mz]); if (cfg.Foregrip) l.push([cfg.Foregrip, fg]); if (this.glb.find('Socket_FrontSight' + t) >= 0) l.push(['Sight_Front', h.clone().add(this.at('Socket_FrontSight' + t))]); return { list: l, muzzle: mz, foregrip: fg, guard: h }; }
}
export const STOCK_M4 = { Handguard: 'Handguard_Keymod', Muzzle: 'Muzzle_FlashHider', Stock: 'Stock_Classic', Magazine: 'Mag_Polymer', Grip: 'Grip_Standard', Foregrip: '', Trigger: 'Trigger_Curved' };

// how a thing sits in the hand: p = the spot under the palm, tilt = how far the wrist is cocked
export class Item {
  constructor(bin, kind) { this.bin = bin; this.kind = kind; this.root = new THREE.Group(); this.root.matrixAutoUpdate = true; this.amb = V(.5, .5, .5); this.skins = bin.skins(this.amb); this.p = V(); this.tilt = 0; this.aim = false; this.vel = V(); this.spin = V(); this.trig = 0; this.kick = { r: 0, y: 0, z: 0, vr: 0, vy: 0, vz: 0 }; }
  put(n, at, parent = this.root) { const m = this.bin.mesh(n, this.skins); if (at) m.position.copy(at); parent.add(m); return m; }
  update() { } code() { return ''; }
  // springs that throw the gun up and back and let it settle again
  recoil(dt) { const k = this.kick, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { k.vr += (-k.r * 260 - k.vr * 20) * h; k.r += k.vr * h; k.vy += (-k.y * 240 - k.vy * 19) * h; k.y += k.vy * h; k.vz += (-k.z * 420 - k.vz * 26) * h; k.z += k.vz * h; } }
  dispose() { this.root.removeFromParent(); for (const k in this.skins) this.skins[k].dispose(); }
}

// ================================================================== M4 carbine
export class M4 extends Item {
  constructor(bin, cfg = STOCK_M4) {
    super(bin, 'm4'); this.cfg = { ...cfg }; this.p.copy(cm(0, -6.6, -14.9)); this.tilt = .40; this.aim = true; this.mag = { type: this.cfg.Magazine, n: ROUNDS[this.cfg.Magazine] }; this.chamber = false; this.back = 0; this.locked = false; this.pull = 0; this.auto = true; this.cover = 0; this.wait = 0; this.fired = false; this.magIn = 1; this.rig(); }
  rig() {
    this.root.clear(); const { list, muzzle, foregrip, guard } = this.bin.layout({ ...this.cfg, Magazine: '' }), P = this.parts = {}; for (const [n, at] of list) P[n] = this.put(n, at); this.muzzleAt = muzzle.clone(); this.muzzleAt.z += { Muzzle_FlashHider: .045, Muzzle_Brake: .036, Muzzle_Suppressor: .129, Muzzle_LongSuppressor: .188 }[this.cfg.Muzzle] || 0; this.guard = guard; this.fore = foregrip; this.home = {}; for (const n of ['Bolt', 'ChargingHandle', 'DustCover', 'Selector', this.cfg.Trigger]) this.home[n] = P[n].position.clone(); this.well = this.bin.at('Socket_Magazine'); this.magMesh = null; this.showMag();
    this.length = { Handguard_Keymod: .26, Handguard_Long: .46, Handguard_Classic: .32, Handguard_Quad: .287 }[this.cfg.Handguard]; const f = this.cfg; this.stats = { rpm: f.Trigger === 'Trigger_Straight' ? 850 : 720, kick: (f.Foregrip ? .76 : 1) * (f.Muzzle === 'Muzzle_Brake' ? .72 : f.Muzzle.includes('Supp') ? .9 : 1) * ({ Stock_Marksman: .8, Stock_Classic: .9, Stock_Skeleton: 1, Stock_Tube: 1.15 }[f.Stock] || 1), spread: f.Handguard === 'Handguard_Long' ? .0022 : .0042, quiet: f.Muzzle.includes('Supp') };
  }
  showMag() { if (this.magMesh) this.magMesh.removeFromParent(); this.magMesh = this.mag ? this.put(this.mag.type, this.well) : null; }
  // a new part goes on; the old one comes back
  fit(part) { const s = slotOf(part), old = this.cfg[s]; this.cfg[s] = part; this.rig(); return old; }
  socket(part) { const l = this.bin.layout({ ...this.cfg, Magazine: '', Foregrip: '' }), s = slotOf(part); return s === 'Muzzle' ? l.muzzle : s === 'Foregrip' ? l.foregrip : s === 'Handguard' ? l.guard : this.bin.at('Socket_' + s); }
  support() { return this.cfg.Foregrip === 'Foregrip_Vertical' ? { p: this.fore.clone().add(cm(0, -6.2, .4)), grip: true } : { a: V(0, -.012, this.guard.z + .05), b: V(0, -.012, this.guard.z + this.length - .05), grip: false }; }
  handle() { return this.home.ChargingHandle.clone().add(cm(0, 0, -1.4 - 7 * this.pull)); }
  magSpot() { return this.mag ? this.well.clone().add(cm(0, -11, 1)) : null; }
  // pulling the handle takes the bolt with it; letting go feeds the next round
  setPull(x) { const was = this.pull; this.pull = x; if (x > .8 && was <= .8) { this.cover = 1; const out = this.chamber; this.chamber = false; this.primed = true; return out ? 'eject' : 'back'; } return ''; }
  letGo() { const p = this.primed; this.primed = false; this.pull = 0; if (p) { if (this.mag && this.mag.n > 0) { this.mag.n--; this.chamber = true; this.locked = false; } else if (this.mag) this.locked = true; else this.locked = false; } return p; }
  release() { if (!this.locked) return false; this.locked = false; if (this.mag && this.mag.n > 0) { this.mag.n--; this.chamber = true; } return true; }
  ready() { return this.chamber && !this.locked && this.pull < .1; }
  shoot() { this.chamber = false; this.cover = 1; this.back = 1; if (this.mag && this.mag.n > 0) { this.mag.n--; this.chamber = true; } else if (this.mag) this.locked = true; else this.locked = false; }
  update(dt) {
    this.wait -= dt; const P = this.parts, H = this.home; this.back = Math.max(0, this.back - dt * 15); const b = this.locked ? .92 : Math.max(this.back > .5 ? (1 - this.back) * 2 : this.back * 2, this.pull); P.Bolt.position.copy(H.Bolt); P.Bolt.position.z -= .062 * Math.min(1, b); P.ChargingHandle.position.copy(H.ChargingHandle); P.ChargingHandle.position.z -= .070 * this.pull; this.coverA = lerp(this.coverA ?? 0, this.cover, Math.min(1, dt * 30)); P.DustCover.rotation.z = -Math.PI * (1 - this.coverA) * .96; this.selA = lerp(this.selA ?? 1, this.auto ? 1 : 0, Math.min(1, dt * 25)); P.Selector.rotation.x = this.selA * Math.PI / 2; P[this.cfg.Trigger].rotation.x = this.trig * .30; if (this.magMesh) { this.magIn = Math.min(1, this.magIn + dt * 9); this.magMesh.position.copy(this.well); this.magMesh.position.y -= (1 - this.magIn) * .05; } this.recoil(dt); }
  code() { return 'm' + ORDER.map(s => s === 'Magazine' ? (this.mag ? SLOTS.Magazine.indexOf(this.mag.type) : 9) : Math.max(0, SLOTS[s].indexOf(this.cfg[s]))).join(''); }
}

// ================================================================== scrap submachine gun: fires from an open bolt
const SP = cm(0, -6.6, -18.3);
export class SMG extends Item {
  constructor(bin) { super(bin, 'smg'); this.aim = true; this.tilt = .22; this.put('Scrap_SMG'); this.bolt = this.put('SMG_Bolt', bin.at('SMG_Bolt')); this.hook = this.put('SMG_Handle', bin.at('SMG_Handle')); this.tr = this.put('SMG_Trigger', bin.at('SMG_Trigger')); this.h0 = this.hook.position.clone(); this.well = bin.at('Socket_Magazine_SMG'); this.mag = { type: 'SMG_Mag', n: 32 }; this.magIn = 1; this.cocked = false; this.pull = 0; this.back = 0; this.wait = 0; this.auto = true; this.muzzleAt = bin.at('Socket_Muzzle_SMG'); this.stats = { rpm: 560, kick: .85, spread: .013, quiet: false }; this.showMag(); }
  showMag() { if (this.magMesh) this.magMesh.removeFromParent(); this.magMesh = this.mag ? this.put('SMG_Mag', this.well) : null; }
  support() { return { a: cm(0, -.6, 20).sub(SP), b: cm(0, -.6, 33).sub(SP), grip: false }; }
  handle() { return this.h0.clone().add(cm(-1.2, 2, -8.4 * Math.max(this.pull, this.cocked ? 1 : 0))); }
  magSpot() { return this.mag ? this.well.clone().add(cm(0, -9, 0)) : null; }
  setPull(x) { const w = this.pull; this.pull = this.cocked ? 1 : x; if (x > .85 && w <= .85 && !this.cocked) { this.cocked = true; return 'back'; } return ''; }
  letGo() { this.pull = 0; return false; } release() { return false; }
  ready() { return this.cocked && this.mag && this.mag.n > 0; }
  shoot() { this.mag.n--; this.back = 1; if (this.mag.n <= 0) this.cocked = false; }
  drop() { if (this.cocked) { this.cocked = false; return true; } return false; }                     // trigger pulled on nothing: the bolt just slams shut
  update(dt) { this.wait -= dt; this.back = Math.max(0, this.back - dt * 11); const k = this.back > 0 ? Math.sin(Math.PI * this.back) : 0, b = this.cocked ? 1 - k : Math.max(this.pull, k * .9); this.hook.position.copy(this.h0); this.hook.position.z -= .084 * b; this.bolt.scale.z = clamp(1 - b * .93, .07, 1); this.tr.rotation.x = this.trig * .28; if (this.magMesh) { this.magIn = Math.min(1, this.magIn + dt * 9); this.magMesh.position.copy(this.well); this.magMesh.position.y -= (1 - this.magIn) * .05; } this.recoil(dt); }
  code() { return 'u' + (this.mag ? 1 : 0); }
}

// ================================================================== pipe shotgun: slide the barrel forwards, swap the shell, slide it shut
const GP = cm(0, -5.4, -7.4);
export class Shotgun extends Item {
  constructor(bin) { super(bin, 'shotgun'); this.aim = true; this.tilt = .24; this.put('Pipe_Shotgun'); this.barrel = this.put('Shotgun_Barrel', bin.at('Shotgun_Barrel')); this.b0 = this.barrel.position.clone(); this.tr = this.put('Shotgun_Trigger', bin.at('Shotgun_Trigger')); this.shellMesh = this.put('Shotgun_Shell', cm(0, 0, -11.2 + 3.35), this.barrel); this.shell = 'live'; this.open = 0; this.latch = true; this.wait = 0; this.muzzle0 = bin.at('Socket_Muzzle_Shotgun'); this.muzzleAt = this.muzzle0.clone(); this.stats = { kick: 3.4, spread: .030, quiet: false }; this.mag = null; }
  support() { return { p: cm(0, -6.6, 17 + 17 * this.open).sub(GP), grip: true, slides: true }; }
  breech() { return cm(0, 0, -3 + 17 * this.open + 1).sub(GP); }
  handle() { return null; } magSpot() { return null; }
  // the barrel follows the front hand; returns what just happened
  slide(x) { const w = this.open; this.open = clamp(x, 0, 1); if (this.open > .72 && w <= .72 && this.shell === 'spent') { this.shell = null; return 'eject'; } if (this.open < .03 && w >= .03) { this.open = 0; this.latch = true; return 'shut'; } return this.open > .97 && w <= .97 ? 'stop' : ''; }
  release() { if (this.latch) { this.latch = false; return true; } return false; }
  ready() { return this.shell === 'live' && this.open < .03; }
  shoot() { this.shell = 'spent'; this.latch = false; }
  update(dt) { this.wait -= dt; this.barrel.position.copy(this.b0); this.barrel.position.z += .17 * this.open; this.muzzleAt.copy(this.muzzle0); this.muzzleAt.z += .17 * this.open; this.shellMesh.visible = !!this.shell; this.tr.rotation.x = this.trig * .32; this.recoil(dt); }
  code() { return 's' + Math.round(this.open * 9); }
}

// ================================================================== drill
export class Drill extends Item {
  constructor(bin) { super(bin, 'drill'); this.aim = true; this.tilt = .20; this.put('Cordless_Drill'); this.chuck = this.put('Drill_Chuck', bin.at('Drill_Chuck')); this.tr = this.put('Drill_Trigger', bin.at('Drill_Trigger')); this.t0 = this.tr.position.clone(); this.rpm = 0; this.load = 0; this.turn = 0; this.gore = 0; this.tip = cm(0, 7.8, 22.8 + 3.7); this.chuckAt = cm(0, 7.8, 12.7 + 3.7); this.stats = { kick: 0 }; }
  support() { return { p: cm(0, 4.6, 5.5), grip: false }; } handle() { return null; } magSpot() { return null; }
  update(dt) { this.rpm = clamp(this.rpm + (this.trig > .15 ? dt * 5 * this.trig : -dt * 3.2), 0, .35 + .65 * Math.max(this.trig, this.rpm > .5 ? .3 : 0)); this.turn += this.rpm * dt * (this.load ? 32 : 58); this.chuck.rotation.z = -this.turn; this.tr.position.copy(this.t0); this.tr.position.z -= .006 * this.trig; const j = this.rpm * (this.load ? .0028 : .0008); this.root.children[0].position.set(rnd(-j, j), rnd(-j, j), 0); this.skins.Bandit_Kit.uniforms.gore.value = 0; if (this.gore > 0 && !this.wet) { this.wet = this.bin.skins(this.amb).Bandit_Kit; this.chuck.material = this.wet; } if (this.wet) this.wet.uniforms.gore.value = this.gore; this.recoil(dt); }
  code() { return 'd' + (this.rpm > .1 ? 1 : 0) + (this.gore > .2 ? 1 : 0); }
}

// ================================================================== fire bottle and lighter
export class Bottle extends Item {
  constructor(bin) { super(bin, 'bottle'); this.put('Fire_Bottle'); this.lit = false; this.heat = 0; this.wick = bin.at('Socket_Flame_Bottle_1'); this.neck = cm(1, 21, 0); } code() { return 'f' + (this.lit ? 1 : 0); } }
export class Lighter extends Item {
  constructor(bin) { super(bin, 'lighter'); this.p.copy(cm(0, -.4, 0)); this.put('Lighter'); this.lid = this.put('Lighter_Lid', bin.at('Lighter_Lid')); this.on = false; this.a = 0; this.wick = bin.at('Socket_Flame_Lighter'); }
  update(dt) { this.a = lerp(this.a, this.on ? 1 : 0, Math.min(1, dt * 18)); this.lid.rotation.x = -this.a * 2.15; } code() { return 'l' + (this.on ? 1 : 0); } }

// ================================================================== magazines, shells, spare parts and the radio
export class Mag extends Item { constructor(bin, type, n) { super(bin, 'mag'); this.type = type; this.n = n; this.put(type); this.p.copy(type === 'SMG_Mag' ? cm(0, -10, 0) : type === 'Pistol_Mag' ? cm(0, -7.6, -1.8) : type === 'Carbine_Mag' ? cm(0, -6.2, 0) : cm(0, -10.5, 1)); } code() { return 'g' + SLOTS.Magazine.indexOf(this.type); } }
export class Shell extends Item { constructor(bin) { super(bin, 'shell'); this.put('Shotgun_Shell'); this.p.copy(cm(0, 0, -3)); } code() { return 'h'; } }
export const PARTS = Object.entries(SLOTS).filter(([k]) => k !== 'Magazine').flatMap(([, l]) => l).filter(Boolean);
export class Part extends Item { constructor(bin, name) { super(bin, 'part'); this.name = name; this.slot = slotOf(name); const m = this.put(name); m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(this.p); this.p.y -= .01; } code() { return 'p' + PARTS.indexOf(this.name).toString(36); } }
export class Radio extends Item {
  constructor(bin) { super(bin, 'radio'); this.root.add(this.put('Radio')); this.lamp = this.put('Radio_Light', bin.at('Radio_Light')); this.lamp.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { c: { value: new THREE.Vector3(.10, .14, .08) } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; uniform vec3 c; out vec4 o; void main(){ o = vec4(c, 1.); }' }); this.turn = Math.PI; } 
  light(r, g, b) { this.lamp.material.uniforms.c.value.set(r, g, b); } code() { return 'r'; } }

// ---------- other people's things, from the short code that comes over the network ----------
export const REMOTE = {};                                                               // letter -> how to build it, for things made in other files
export function remoteItem(bin, code, skins) {
  const g = new THREE.Group(), mesh = (o, at, p = g) => { const m = new THREE.Mesh(o.geo, skins[o.kit]); if (at) m.position.copy(at); p.add(m); return m; }, one = (n, at, p) => mesh(bin.geo(n), at, p), o = { root: g, code, p: V(), tilt: 0, kind: code[0], aim: false };
  if (code[0] === 'm') { const cfg = {}; ORDER.forEach((s, i) => { cfg[s] = SLOTS[s][+code[1 + i]] || ''; }); const l = bin.layout({ ...cfg, Magazine: '' }); mesh(bin.weld('m' + code.slice(1), code[4] === '9' ? l.list : [...l.list, [cfg.Magazine, bin.at('Socket_Magazine')]])); Object.assign(o, { p: cm(0, -6.6, -14.9), tilt: .40, aim: true, muzzle: l.muzzle }); }
  else if (code[0] === 'u') { mesh(bin.weld('u' + code[1], [['Scrap_SMG', V()], ['SMG_Handle', bin.at('SMG_Handle')], ['SMG_Bolt', bin.at('SMG_Bolt')], ['SMG_Trigger', bin.at('SMG_Trigger')], ...(code[1] === '1' ? [['SMG_Mag', bin.at('Socket_Magazine_SMG')]] : [])])); Object.assign(o, { tilt: .22, aim: true, muzzle: bin.at('Socket_Muzzle_SMG') }); }
  else if (code[0] === 's') { const at = bin.at('Shotgun_Barrel'); at.z += .17 * (+code[1] / 9); mesh(bin.weld('s' + code[1], [['Pipe_Shotgun', V()], ['Shotgun_Trigger', bin.at('Shotgun_Trigger')], ['Shotgun_Barrel', at]])); Object.assign(o, { tilt: .24, aim: true, muzzle: bin.at('Socket_Muzzle_Shotgun') }); }
  else if (code[0] === 'd') { mesh(bin.weld('d', [['Cordless_Drill', V()], ['Drill_Trigger', bin.at('Drill_Trigger')]])); o.chuck = one('Drill_Chuck', bin.at('Drill_Chuck')); Object.assign(o, { tilt: .20, aim: true, spin: code[1] === '1', tip: cm(0, 7.8, 26.5) }); }
  else if (code[0] === 'f') { one('Fire_Bottle'); o.wick = code[1] === '1' ? bin.at('Socket_Flame_Bottle_1') : null; }
  else if (code[0] === 'l') { one('Lighter'); const l = one('Lighter_Lid', bin.at('Lighter_Lid')); if (code[1] === '1') { l.rotation.x = -2.15; o.wick = bin.at('Socket_Flame_Lighter'); } }
  else if (code[0] === 'g') { const n = SLOTS.Magazine[+code[1]]; one(n); o.p.copy(cm(0, -10, 0)); }
  else if (code[0] === 'h') { one('Shotgun_Shell'); o.p.copy(cm(0, 0, -3)); }
  else if (code[0] === 'p') { const n = PARTS[parseInt(code[1], 36)]; if (n) one(n); }
  else if (code[0] === 'r') { mesh(bin.weld('r', [['Radio', V()]])); o.turn = Math.PI; }
  else if (REMOTE[code[0]]) REMOTE[code[0]](o, code, bin, skins, mesh, one);
  return o;
}
// ---------- and the other way round: a real one for your own hands. load: how full it still is, from 0 to 1
export const MAKE = {};                                                                 // letter -> how to make it, for things from other files
export function build(bin, code, load = 1) {
  const k = code[0], some = (m, least) => clamp(Math.round(m * load), Math.min(m, least), m); if (MAKE[k]) return MAKE[k](bin, code, load);
  if (k === 'm') { const cfg = {}; ORDER.forEach((s, i) => { cfg[s] = SLOTS[s][+code[1 + i]] || ''; }); const t = cfg.Magazine, x = new M4(bin, { ...cfg, Magazine: t || 'Mag_Polymer' }); x.magType = x.mag.type; if (t) { x.mag.n = some(ROUNDS[t], 4); x.chamber = true; } else { x.mag = null; x.showMag(); } return x; }
  if (k === 'u') { const x = new SMG(bin); if (code[1] === '1') { x.mag.n = some(32, 4); x.cocked = true; } else { x.mag = null; x.showMag(); } return x; }
  if (k === 's') return new Shotgun(bin); if (k === 'd') { const x = new Drill(bin); if (code[2] === '1') x.gore = .5; return x; } if (k === 'f') return new Bottle(bin); if (k === 'l') return new Lighter(bin);
  if (k === 'g') { const t = SLOTS.Magazine[+code[1]]; return new Mag(bin, t, some(ROUNDS[t], 1)); } if (k === 'h') return new Shell(bin); if (k === 'p') return new Part(bin, PARTS[parseInt(code[1], 36)]); if (k === 'r') return new Radio(bin); return null;
}
