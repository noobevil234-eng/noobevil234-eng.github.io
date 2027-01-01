// THE KILLER'S CARBINE: an old rifle with a wooden stock, fifteen rounds in the magazine and one shot for every pull of the trigger (see rhf.js).
//
// By hand: the button (A or X) lets the magazine out. Push a new one from the pouch on your left hip up into it. Then pull the handle on its right side
// all the way back with your other hand and let go. Nothing stays open after the last shot: when it only clicks, it is empty.
import * as THREE from 'three';
import { clamp } from './look.js';
import { Item, Mag, MAKE, REMOTE, ROUNDS, SLOTS } from './items.js';
import { PISTOL_MAG } from './kit.js';                                                    // its magazine comes first in the list, so that the short codes stay the same
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cm = (x, y, z) => V(x / 100, y / 100, z / 100), a1 = V();

export const CARBINE_MAG = 'Carbine_Mag';
ROUNDS[CARBINE_MAG] = 15;
if (SLOTS.Magazine.includes(PISTOL_MAG)) SLOTS.Magazine.push(CARBINE_MAG);
const GRIP = cm(0, -5.4, -14.6), TILT = .62, SLIDE = .070;                               // the hand lies round the narrow part of the stock

export class Carbine extends Item {
  constructor(bin) {
    super(bin, 'carbine');
    this.aim = true;
    this.tilt = TILT;
    this.p.copy(GRIP);
    this.travel = SLIDE;
    this.put('Carbine');
    this.bolt = this.put('Carbine_Handle');
    this.tr = this.put('Carbine_Trigger', bin.at('Carbine_Trigger'));
    this.well = bin.at(CARBINE_MAG);
    this.muzzleAt = bin.at('Socket_Muzzle_Carbine');
    this.mag = { type: CARBINE_MAG, n: ROUNDS[CARBINE_MAG] };
    this.magType = CARBINE_MAG;
    this.chamber = true;                                                                // a round ready to fire
    this.pull = 0; this.back = 0; this.wait = 0; this.magIn = 1;
    this.stats = { rpm: 300, kick: 1.7, spread: .0035, quiet: false };
    this.showMag();
  }
  showMag() { if (this.magMesh) this.magMesh.removeFromParent(); this.magMesh = this.mag ? this.put(this.mag.type, this.well) : null; }
  // where the other hand can go: under the wood in front, on the handle, on the magazine
  support() { return { a: V(0, -.032, .085), b: V(0, -.026, .235), grip: false }; }
  handle() { return cm(-4.9, 1.2, -1.0 - 100 * SLIDE * this.pull); }
  magSpot() { return this.mag ? this.well.clone().add(cm(0, -7.0, 0)) : null; }
  // pulling the handle back throws out what is in the chamber; letting go feeds the next round
  setPull(x) { const was = this.pull; this.pull = x; if (x > .8 && was <= .8) { const out = this.chamber; this.chamber = false; this.primed = true; return out ? 'eject' : 'back'; } return ''; }
  letGo() { const p = this.primed; this.primed = false; this.pull = 0; if (p) this.feed(); return p; }
  feed() { if (this.mag && this.mag.n > 0) { this.mag.n--; this.chamber = true; } }
  release() { return false; }
  ready() { return this.chamber && this.pull < .1; }
  shoot() { this.chamber = false; this.back = 1; this.feed(); }
  update(dt) {
    this.wait -= dt;
    this.back = Math.max(0, this.back - dt * 11);
    const b = Math.max(this.back > .5 ? (1 - this.back) * 2 : this.back * 2, this.pull);
    this.bolt.position.z = -SLIDE * Math.min(1, b);
    this.tr.rotation.x = this.trig * .30;
    if (this.magMesh) { this.magIn = Math.min(1, this.magIn + dt * 9); this.magMesh.position.copy(this.well).add(a1.set(0, -.05, 0).multiplyScalar(1 - this.magIn)); }
    this.recoil(dt); }
  code() { return 'j' + (this.mag ? 1 : 0); }
}
// other people's carbine, and one picked up from the ground
REMOTE.j = (o, code, bin, skins, mesh, one) => {
  mesh(bin.weld('j', [['Carbine', V()], ['Carbine_Handle', V()], ['Carbine_Trigger', bin.at('Carbine_Trigger')]]));
  if (code[1] !== '0') one(CARBINE_MAG, bin.at(CARBINE_MAG));
  Object.assign(o, { p: GRIP.clone(), tilt: TILT, aim: true, muzzle: bin.at('Socket_Muzzle_Carbine') }); };
MAKE.j = (bin, code, load) => { const x = new Carbine(bin), n = ROUNDS[CARBINE_MAG]; if (code[1] === '0') { x.mag = null; x.chamber = false; x.showMag(); } else x.mag.n = clamp(Math.round(n * load), 2, n); return x; };
export const carbineMag = bin => new Mag(bin, CARBINE_MAG, ROUNDS[CARBINE_MAG]);

// THE TOY CARBINE, for staff (staffmenu.js): the same gun in bright toy plastic, blue with orange parts, no maker's name on it.
// It works like the carbine; only its picture is new. toyKit paints that picture from the carbine's own once the parts are loaded (main.js).
const TOY = ['Carbine', 'Carbine_Handle', 'Carbine_Trigger', CARBINE_MAG];
export function toyKit(bin, pixelTexture) {
  const src = bin.tex[bin.geo('Carbine').kit].image, w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(src, 0, 0); const im = x.getImageData(0, 0, w, h), d = im.data;
  // wood becomes blue, metal orange, the sling a dark strap; which is which is read from a blurred copy, so that rust spots do not show through
  const bl = document.createElement('canvas'); bl.width = w; bl.height = h; const bx = bl.getContext('2d'); bx.filter = 'blur(6px)'; bx.drawImage(src, 0, 0); const B = bx.getImageData(0, 0, w, h).data, blurred = B.some((v, i) => v !== d[i]);
  const src2 = blurred ? B : d; for (let i = 0; i < d.length; i += 4) { const r = src2[i], g = src2[i + 1], b = src2[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, warm = r > b + 30 && mx - mn > 45 && r >= g, green = g > r + 4 && g > b + 8, k = .72 + l * .55, c = green ? [52, 54, 60] : warm ? [38, 112, 214] : [244, 122, 28]; for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, Math.round(c[j] * k)); }
  x.putImageData(im, 0, 0); bin.tex.Toy_Kit = pixelTexture(cv, false); for (const n of TOY) bin.g['Toy_' + n] = { geo: bin.geo(n).geo, kit: 'Toy_Kit' };
}
export class ToyCarbine extends Carbine {
  constructor(bin) { super(bin); this.toy = true; this.paint(); }
  paint() { if (this.skins.Toy_Kit) this.root.traverse(m => { if (m.isMesh) m.material = this.skins.Toy_Kit; }); }
  showMag() { super.showMag(); if (this.toy) this.paint(); }
  code() { return 'o' + (this.mag ? 1 : 0); }
}
REMOTE.o = (o, code, bin, skins, mesh, one) => {
  mesh(bin.weld('o', [['Toy_Carbine', V()], ['Toy_Carbine_Handle', V()], ['Toy_Carbine_Trigger', bin.at('Carbine_Trigger')]]));
  if (code[1] !== '0') one('Toy_' + CARBINE_MAG, bin.at(CARBINE_MAG));
  Object.assign(o, { p: GRIP.clone(), tilt: TILT, aim: true, muzzle: bin.at('Socket_Muzzle_Carbine'), kind: 'j' }); };
MAKE.o = (bin, code, load) => { const x = new ToyCarbine(bin), n = ROUNDS[CARBINE_MAG]; if (code[1] === '0') { x.mag = null; x.chamber = false; x.showMag(); } else x.mag.n = clamp(Math.round(n * load), 2, n); return x; };
