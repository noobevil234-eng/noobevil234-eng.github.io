// STAFF LOOKS: clothes only the owner and the mods can wear (staffmenu.js lets them pick, match.js tells everybody, the hub checks they are staff).
//   girlModel: a girl with an orange bob and a red bow, a school shirt, a navy vest and pleated skirt, torn brown tights, a knee pad,
//   fingerless gloves, tan boots, an olive chest rig and a backpack. She is made here from the VIP's body (vip.glb): the same bones and the same
//   way of moving, a new picture painted over his, and the hair, the bow, the skirt, the rig, the pack and the face added as parts that hang on the bones.
//   staffKiller: the killer from Run Hide Fight, as ordinary clothes (radio, cuffs and all), so that staff can wear him in any mode.
import * as THREE from 'three';
import { Model } from './avatar.js';
import { pixelTexture, mulberry } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TW = 512, TH = 256, AW = TW * 2, CELL = 64;                              // the VIP's picture on the left, the new parts' pictures on the right
const C = { skin: [232, 178, 138], hair: [236, 112, 32], bow: [150, 24, 34], white: [226, 222, 208], navy: [40, 52, 92], red: [196, 38, 40], glove: [38, 38, 40], tights: [70, 46, 36], boot: [168, 132, 86], olive: [98, 98, 62], olive2: [78, 80, 50], pad: [92, 104, 88], bandage: [214, 198, 166], dark: [22, 18, 18] };
const CELLS = ['hair', 'bow', 'skirt', 'canvas', 'pack', 'pad', 'eye', 'dark', 'strap', 'bandage'];

// ---------- the picture ----------
function paint(vip) {
  const src = document.createElement('canvas'); src.width = TW; src.height = TH; const sx = src.getContext('2d'); sx.drawImage(vip.tex.image, 0, 0, TW, TH); const S = sx.getImageData(0, 0, TW, TH).data;
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = TH; const x = cv.getContext('2d'), im = x.createImageData(AW, TH), D = im.data, r = mulberry(11);
  // which bone each spot of the VIP's picture belongs to, and where it sits on his body
  const g = vip.whole, P = g.attributes.position, U = g.attributes.uv, J = g.attributes.joint, W = g.attributes.weight, I = g.index.array, reg = new Int16Array(TW * TH).fill(-1), pos = new Float32Array(TW * TH * 3);
  const dom = i => { let b = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > bw) { bw = w; b = J.getComponent(i, k); } } return b; };
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], d = v.map(dom), j = d[0] === d[1] || d[0] === d[2] ? d[0] : d[1], q = v.map(i => [U.getX(i) * TW, U.getY(i) * TH]), a = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); if (Math.abs(a) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0])) - 1), x1 = Math.min(TW - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])) + 1), y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1])) - 1), y1 = Math.min(TH - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])) + 1);
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { const X = px + .5, Y = py + .5, w0 = ((q[1][0] - X) * (q[2][1] - Y) - (q[2][0] - X) * (q[1][1] - Y)) / a, w1 = ((q[2][0] - X) * (q[0][1] - Y) - (q[0][0] - X) * (q[2][1] - Y)) / a, w2 = 1 - w0 - w1; if (w0 < -.04 || w1 < -.04 || w2 < -.04) continue; const k = py * TW + px; reg[k] = j; for (let c = 0; c < 3; c++) pos[k * 3 + c] = w0 * P.getComponent(v[0], c) + w1 * P.getComponent(v[1], c) + w2 * P.getComponent(v[2], c); }
  }
  const N = vip.names, put = (k, c, sh = 1) => { for (let i = 0; i < 3; i++) D[k * 4 + i] = Math.max(0, Math.min(255, Math.round(c[i] * sh))); D[k * 4 + 3] = 255; }, hash = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
  for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
    const k = py * TW + px, o = (py * AW + px), j = reg[k], sr = S[k * 4] / 255, sg = S[k * 4 + 1] / 255, sb = S[k * 4 + 2] / 255, lum = sr * .3 + sg * .59 + sb * .11, n = .9 + r() * .16, y = pos[k * 3 + 1], xx = pos[k * 3], z = pos[k * 3 + 2];
    if (j < 0) { put(o, [sr * 255, sg * 255, sb * 255]); continue; } const name = N[j], blot = hash(Math.floor(px / 3), Math.floor(py / 3)), hole = hash(Math.floor(px / 7) + 3, Math.floor(py / 9) + 1);
    let c = C.navy, sh = n;
    if (name === 'Head') { const hair = y > 1.79 || z < -.01 || (Math.abs(xx) > .09 && y > 1.6); c = hair ? C.hair : C.skin; if (hair) sh = n * (px % 4 === 0 ? .82 : 1); }
    else if (name === 'Neck') c = C.skin;
    else if (name === 'Chest' || name === 'Spine') { c = sr > .45 && sg < .32 ? C.red : lum > .55 ? C.white : C.navy; sh = n * (.85 + lum * .25); }
    else if (/Shoulder|UpperArm|LowerArm/.test(name)) { c = C.white; sh = n * (.9 + lum * .15); }
    else if (/Hand$/.test(name)) c = C.glove;
    else if (/Fingers|Thumb|Index/.test(name)) c = C.skin;
    else if (name === 'Hips') c = C.navy;
    else if (/UpperLeg|LowerLeg/.test(name)) { c = C.tights; if (hole > .9) c = C.skin; else if (hole > .86) c = [52, 34, 28]; if (name === 'LeftLowerLeg' && y > .17 && y < .25) c = (Math.floor(y * 90) % 2) ? C.bandage : [190, 174, 142]; if (name === 'RightLowerLeg' && y > .2 && y < .24) c = C.bandage; }
    else if (/Foot|Toes/.test(name)) { c = C.boot; if (name === 'LeftFoot' || name === 'RightFoot') { if (y < .025) c = [92, 72, 50]; } }
    put(o, c, sh);
  }
  // the new parts' little pictures
  const at = (i, f) => { const bx = TW + (i % 8) * CELL, by = Math.floor(i / 8) * CELL; for (let y = 0; y < CELL; y++) for (let xq = 0; xq < CELL; xq++) { const [c, s] = f(xq / CELL, y / CELL, xq, y); put((by + y) * AW + bx + xq, c, s ?? (.88 + r() * .18)); } };
  at(0, (u, v, xq) => [C.hair, (xq % 6 === 0 ? .78 : xq % 6 === 3 ? 1.08 : 1) * (.9 + r() * .12)]);                           // strands of orange hair
  at(1, (u, v) => [C.bow, (Math.abs(v - .5) < .06 ? .7 : 1) * (.9 + r() * .12)]);                                               // the bow, with a fold across
  at(2, (u, v, xq) => [C.navy, (xq % 8 < 1 ? .6 : xq % 8 < 4 ? 1.08 : .9) * (v > .9 ? .8 : 1) * (.9 + r() * .12)]);             // pleats
  at(3, (u, v, xq, y) => [C.olive, (hash(Math.floor(xq / 4), Math.floor(y / 4)) > .7 ? .82 : 1) * ((y % 16) < 1 ? .7 : 1)]);  // canvas with stitching
  at(4, (u, v, xq, y) => [hash(Math.floor(xq / 6), Math.floor(y / 5)) > .55 ? C.olive : hash(Math.floor(xq / 9), Math.floor(y / 7) + 5) > .6 ? [120, 112, 76] : C.olive2]); // a camouflage pack
  at(5, (u, v) => { const d = Math.hypot(u - .5, v - .5); return [d < .32 ? C.pad : [56, 62, 52], d < .2 ? 1.08 : .92]; });     // knee pad
  at(6, (u, v) => { const d = Math.hypot((u - .5) * 1.0, (v - .5) * 1.25); return [d < .1 ? C.dark : d < .4 ? [246, 244, 236] : C.dark, 1]; }); // a wide white eye with a small pupil and a thick rim
  at(7, () => [C.dark, 1]);
  at(8, (u, v, xq) => [C.olive2, xq % 10 < 1 ? .7 : 1]);
  at(9, (u, v, xq, y) => [C.bandage, y % 6 < 1 ? .8 : 1]);
  x.putImageData(im, 0, 0); return cv;
}

// ---------- the parts ----------
class Parts {
  constructor(vip) { this.m = vip; this.P = []; this.N = []; this.U = []; this.J = []; this.W = []; this.I = []; }
  uv(cell, u, v) { const i = CELLS.indexOf(cell), bx = (TW + (i % 8) * CELL + 1 + u * (CELL - 2)) / AW, by = (Math.floor(i / 8) * CELL + 1 + v * (CELL - 2)) / TH; return [bx, by]; }
  vert(p, n, uv, joints) { const k = this.P.length / 3; this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(...uv); const js = Object.entries(joints); for (let i = 0; i < 4; i++) { const e = js[i]; this.J.push(e ? this.m.id[e[0]] : 0); this.W.push(e ? e[1] : 0); } return k; }
  // a box: centre, size, turned by q, all of it on the bones given
  box(cell, c, s, joints, q = new THREE.Quaternion()) {
    const f = [[V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)], [V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)], [V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], [V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)]];
    for (const [n, a, b] of f) { const k = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = V(n.x * s.x / 2 + a.x * i * Math.abs(s.dot(a)) / 2 + b.x * j * Math.abs(s.dot(b)) / 2, n.y * s.y / 2 + a.y * i * Math.abs(s.dot(a)) / 2 + b.y * j * Math.abs(s.dot(b)) / 2, n.z * s.z / 2 + a.z * i * Math.abs(s.dot(a)) / 2 + b.z * j * Math.abs(s.dot(b)) / 2).applyQuaternion(q).add(c); k.push(this.vert(p, n.clone().applyQuaternion(q), this.uv(cell, (i + 1) / 2, 1 - (j + 1) / 2), joints)); } this.I.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  }
  // a surface from a grid of points: f(u, v) gives [point, normal, joints]
  sheet(cell, nu, nv, f, both = false) {
    const k0 = this.P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, n, js] = f(i / nu, j / nv); this.vert(p, n, this.uv(cell, i / nu * 3 % 1, j / nv), js); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.I.push(a, c, b, b, c, d); if (both) this.I.push(a, b, c, b, d, c); }
  }
  geometry() { const g = new THREE.BufferGeometry(), j = new THREE.BufferAttribute(new Uint8Array(this.J), 4); j.gpuType = THREE.IntType; g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('joint', j); g.setAttribute('weight', new THREE.Float32BufferAttribute(this.W, 4)); g.setIndex(this.I); return g; }
}
// how far forwards (or back) the VIP's body reaches near x, y
function reach(vip, x, y, front = true, dx = .04, dy = .02) { const P = vip.whole.attributes.position; let z = front ? -9 : 9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x) < dx && Math.abs(P.getY(i) - y) < dy) z = front ? Math.max(z, P.getZ(i)) : Math.min(z, P.getZ(i)); return z; }

function parts(vip, head) {
  const h = new Parts(vip), H = { Head: 1 }, q = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  // the bob: a shell round the head, short bangs in front, down to the jaw at the sides and back
  const cy = 1.715, rx = .128, ry = .165, rz = .15;
  if (head) h.sheet('hair', 36, 14, (u, v) => {
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), fr = Math.max(0, c), low = 1.765 - (1.765 - 1.6) * Math.min(1, Math.max(0, (1 - fr - .25) / .45)), yTop = cy + ry, y = yTop - v * (yTop - low);
    let r; if (y >= cy) { const k = Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)); r = [rx * k, rz * k]; } else { const k = 1 + (cy - y) * .9; r = [rx * k, rz * k * .96]; }
    const p = V(s * r[0], y, c * r[1] - .008), n = V(s / rx, y >= cy ? (y - cy) / (ry * ry) * .02 : 0, c / rz).normalize(); return [p, n, H]; }, true);
  if (head) {
    // the bow on top
    for (const d of [-1, 1]) h.box('bow', V(d * .055, 1.888, .01), V(.075, .055, .022), H, q(Z, -d * .25).multiply(q(Y, d * .35)));
    h.box('bow', V(0, 1.888, .018), V(.028, .034, .03), H);
    // the face: wide eyes, frowning brows, a small mouth
    for (const d of [-1, 1]) { const ex = d * .04, ez = reach(vip, ex, 1.722, true, .012, .012) + .004; h.box('eye', V(ex, 1.722, ez), V(.05, .04, .004), H); h.box('dark', V(d * .042, 1.757, ez + .004), V(.05, .009, .004), H, q(Z, -d * .3)); }
    h.box('dark', V(0, 1.646, reach(vip, 0, 1.646, true, .012, .01) + .003), V(.026, .006, .004), H);
  }
  // the pleated skirt: from the waist, flaring out, the hem following the legs a little
  h.sheet('skirt', 32, 4, (u, v) => {
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), pl = 1 + .035 * Math.abs(((u * 16) % 1) * 2 - 1), y = 1.035 - v * .3, rX = (.218 + v * .07) * pl, rZ = (.152 + v * .07) * pl, side = s > 0 ? 'LeftUpperLeg' : 'RightUpperLeg', w = Math.min(.45, v * .5) * Math.min(1, Math.abs(s) * 1.5 + .3);
    return [V(s * rX, y, c * rZ - .006), V(s, .15, c).normalize(), w > .01 ? { Hips: 1 - w, [side]: w } : { Hips: 1 }]; });
  // chest rig: two straps over the shoulders, a row of pouches, a belt with pouches
  const at = (x, y) => reach(vip, x, y), B = { Chest: 1 }, S = { Spine: 1 };
  for (const d of [-1, 1]) { h.box('strap', V(d * .075, 1.36, at(d * .075, 1.36) + .008), V(.035, .3, .012), B); h.box('strap', V(d * .075, 1.36, reach(vip, d * .075, 1.36, false) - .008), V(.035, .3, .012), B); }
  for (const d of [-1.5, -.5, .5, 1.5]) { const x0 = d * .085; h.box('canvas', V(x0, 1.205, at(x0, 1.2) + .022), V(.07, .085, .04), Math.abs(d) > 1 ? S : B); }
  h.box('strap', V(0, 1.128, at(0, 1.13) + .01), V(.34, .03, .02), S);
  for (const d of [-1, 1]) h.box('canvas', V(d * .17, 1.09, at(d * .15, 1.09) + .01), V(.065, .07, .045), S);
  // the backpack
  const bz = reach(vip, 0, 1.3, false, .12, .1); h.box('pack', V(0, 1.29, bz - .07), V(.26, .3, .13), B); h.box('pack', V(0, 1.44, bz - .065), V(.24, .05, .11), B); for (const d of [-1, 1]) h.box('canvas', V(d * .09, 1.22, bz - .15), V(.07, .09, .03), B);
  // the knee pad on the right knee
  const kx = -.15, kz = reach(vip, kx, .47, true, .05, .03); h.box('pad', V(kx, .47, kz + .012), V(.095, .1, .03), { RightLowerLeg: .7, RightUpperLeg: .3 });
  return h.geometry();
}
// two drawings in one: the VIP's body with its picture moved to the left half, and the parts
function weld(body, extra) {
  const g = new THREE.BufferGeometry(), a = body.attributes, b = extra.attributes, nv = a.position.count, cat = (x, y, k, T = Float32Array) => { const o = new T((nv + b.position.count) * k); o.set(x.array, 0); o.set(y.array, nv * k); return o; };
  const U = cat(a.uv, b.uv, 2); for (let i = 0; i < nv; i++) U[i * 2] *= .5;
  const I = new Uint32Array(body.index.count + extra.index.count); I.set(body.index.array, 0); for (let i = 0; i < extra.index.count; i++) I[body.index.count + i] = extra.index.array[i] + nv;
  const j = new THREE.BufferAttribute(cat(a.joint, b.joint, 4, Uint8Array), 4); j.gpuType = THREE.IntType;
  g.setAttribute('position', new THREE.BufferAttribute(cat(a.position, b.position, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(a.normal, b.normal, 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('joint', j); g.setAttribute('weight', new THREE.BufferAttribute(cat(a.weight, b.weight, 4), 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export function girlModel(vip) {
  const m = Object.assign(Object.create(Model.prototype), vip), body = vip.whole, cv = paint(vip);
  m.tex = pixelTexture(cv, false); m.all = weld(body, parts(vip, true)); m.meshes = [{ name: 'Body', geo: weld(body, parts(vip, false)), rigid: false, at: V(), q: new THREE.Quaternion() }]; m.clear = undefined; m.kind = ''; m.team = 0; m.girl = true; m.canvas = cv; return m;
}
export function staffKiller(killer) { const m = Object.assign(Object.create(Model.prototype), killer); m.kind = ''; m.team = 1; m.meshes = killer.meshes; return m; }
