// STAFF LOOKS: clothes only the owner and the mods can wear (staffmenu.js lets them pick, match.js tells everybody, the hub checks they are staff).
//   girlModel: the girl from the owner's picture: an orange choppy bob with blunt bangs and a big dark red bow, a round face with big white eyes
//   and angry brows, a white shirt with patched sleeves, a red ribbon at the neck, a navy knit vest down to the hips, an olive chest rig with
//   belts and pouches and a backpack with a bedroll, black fingerless gloves, a navy pleated skirt, torn brown tights, a knee pad, a shin wrap and
//   laced tan boots. She is made here from the VIP's body (vip.glb): the same bones, so she moves, holds, falls and is kicked like everybody else,
//   but slimmer, with small feet and a head of her own; the new parts hang on the bones like the rest of the body.
//   staffKiller: the killer from Run Hide Fight, as ordinary clothes (radio, cuffs and all), so that staff can wear him in any mode.
import * as THREE from 'three';
import { Model } from './avatar.js';
import { pixelTexture, mulberry } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const TW = 512, TH = 256, AW = TW * 2, CELL = 64;                              // the VIP's picture on the left, the new parts' pictures on the right
const C = { skin: [238, 190, 152], hair: [238, 110, 30], hair2: [196, 78, 18], bow: [128, 24, 36], red: [204, 40, 38], white: [230, 226, 212], navy: [42, 54, 96], navy2: [30, 40, 74], glove: [30, 30, 32], tights: [62, 42, 34], boot: [176, 140, 92], boot2: [120, 92, 60], olive: [104, 104, 66], olive2: [80, 82, 52], pad: [92, 108, 90], wrap: [214, 198, 166], dark: [22, 18, 18], patch: [150, 128, 104], dirt: [112, 96, 74] };
// the parts' pictures: [column, row] of 64-pixel cells in the right half; the face takes four
const CELLS = { hair: [0, 0], bow: [1, 0], skirt: [2, 0], canvas: [3, 0], pack: [4, 0], pad: [5, 0], dark: [6, 0], strap: [7, 0], wrap: [0, 1], white: [1, 1], boot: [2, 1], buckle: [3, 1], roll: [4, 1], ribbon: [5, 1], navy: [6, 1], hem: [7, 1], skin: [0, 2], lace: [1, 2] }, FACE = [4, 2];
const hash = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
// smooth noise over the body, for tears and dirt that are not squares
const noise3 = (x, y, z) => { const f = t => t * t * (3 - 2 * t), h = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z); let r = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) r += h(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); return r; };

// ---------- her shape: the VIP's body, slimmer, with small feet and without his head ----------
function reshape(vip) {
  const src = vip.whole, r = vip.rest, id = vip.id, P = src.attributes.position, J = src.attributes.joint, W = src.attributes.weight, out = new Float32Array(P.array), p = V(), o = V(), a = V(), b = V();
  // how each bone moves the points it carries: squeeze them towards the bone, or scale them round the joint
  const along = (from, to, k) => q => { a.copy(r[id[from]]); b.copy(r[id[to]]).sub(a); const t = Math.max(0, Math.min(1, o.copy(q).sub(a).dot(b) / b.lengthSq())), c = a.clone().addScaledVector(b, t); return c.add(o.copy(q).sub(c).multiplyScalar(k)); };
  const T = {}; for (const s of ['Left', 'Right']) { T[s + 'Shoulder'] = along(s + 'UpperArm', s + 'LowerArm', .78); T[s + 'UpperArm'] = along(s + 'UpperArm', s + 'LowerArm', .74); T[s + 'LowerArm'] = along(s + 'LowerArm', s + 'Hand', .72); T[s + 'UpperLeg'] = along(s + 'UpperLeg', s + 'LowerLeg', .76); T[s + 'LowerLeg'] = along(s + 'LowerLeg', s + 'Foot', .72);
    const f = r[id[s + 'Foot']]; T[s + 'Foot'] = T[s + 'Toes'] = q => V(f.x + (q.x - f.x) * .8, q.y * .92, f.z + (q.z - f.z) * .78 - .01); }
  T.Neck = along('Neck', 'Head', .6);
  const torso = (kx, kz, front) => q => V(q.x * kx, q.y, q.z > 0 ? Math.min(q.z * kz, front) : q.z * kz);
  T.Chest = torso(.8, .88, .125); T.Spine = torso(.78, .86, .115); T.Hips = torso(.8, .86, .115);
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const s = V(); let tw = 0; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const f = T[vip.names[J.getComponent(i, k)]]; s.addScaledVector(f ? f(p) : p, w); tw += w; } if (tw) s.multiplyScalar(1 / tw); else s.copy(p); out[i * 3] = s.x; out[i * 3 + 1] = s.y; out[i * 3 + 2] = s.z; }
  // his head goes; hers is made below
  const H = id.Head, dom = i => { let bj = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > bw) { bw = w; bj = J.getComponent(i, k); } } return bj; }, I = src.index.array, keep = [];
  for (let t = 0; t < I.length; t += 3) if (!(dom(I[t]) === H && dom(I[t + 1]) === H && dom(I[t + 2]) === H)) keep.push(I[t], I[t + 1], I[t + 2]);
  const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setIndex(keep); g.computeVertexNormals(); return g;
}
// how far forwards (or back) the body reaches near x, y
function reach(g, x, y, front = true, dx = .04, dy = .02) { const P = g.attributes.position; for (let tries = 0; tries < 5; tries++, dx *= 1.6, dy *= 1.6) { let z = front ? -9 : 9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x) < dx && Math.abs(P.getY(i) - y) < dy) z = front ? Math.max(z, P.getZ(i)) : Math.min(z, P.getZ(i)); if (Math.abs(z) < 9) return z; } return 0; }   // looks wider where the body has no point close by
function width(g, y, dy = .02) { const P = g.attributes.position; let w = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < dy && Math.abs(P.getX(i)) < .3) w = Math.max(w, Math.abs(P.getX(i))); return w; }

// ---------- the picture ----------
function paint(vip, shape) {
  const src = document.createElement('canvas'); src.width = TW; src.height = TH; const sx = src.getContext('2d'); sx.drawImage(vip.tex.image, 0, 0, TW, TH); const S = sx.getImageData(0, 0, TW, TH).data;
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = TH; const x = cv.getContext('2d'), im = x.createImageData(AW, TH), D = im.data, r = mulberry(11);
  // which bone each spot of the VIP's picture belongs to, and where it sits on her body
  const g = shape, P = g.attributes.position, U = g.attributes.uv, J = g.attributes.joint, W = g.attributes.weight, I = vip.whole.index.array, reg = new Int16Array(TW * TH).fill(-1), pos = new Float32Array(TW * TH * 3);
  const dom = i => { let b = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > bw) { bw = w; b = J.getComponent(i, k); } } return b; };
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], d = v.map(dom), j = d[0] === d[1] || d[0] === d[2] ? d[0] : d[1], q = v.map(i => [U.getX(i) * TW, U.getY(i) * TH]), a = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); if (Math.abs(a) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0])) - 1), x1 = Math.min(TW - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])) + 1), y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1])) - 1), y1 = Math.min(TH - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])) + 1);
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { const X = px + .5, Y = py + .5, w0 = ((q[1][0] - X) * (q[2][1] - Y) - (q[2][0] - X) * (q[1][1] - Y)) / a, w1 = ((q[2][0] - X) * (q[0][1] - Y) - (q[0][0] - X) * (q[2][1] - Y)) / a, w2 = 1 - w0 - w1; if (w0 < -.04 || w1 < -.04 || w2 < -.04) continue; const k = py * TW + px; reg[k] = j; for (let c = 0; c < 3; c++) pos[k * 3 + c] = w0 * P.getComponent(v[0], c) + w1 * P.getComponent(v[1], c) + w2 * P.getComponent(v[2], c); }
  }
  const N = vip.names, put = (k, c, sh = 1) => { for (let i = 0; i < 3; i++) D[k * 4 + i] = Math.max(0, Math.min(255, Math.round(c[i] * sh))); D[k * 4 + 3] = 255; };
  for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
    const k = py * TW + px, o = py * AW + px, j = reg[k], lum = (S[k * 4] * .3 + S[k * 4 + 1] * .59 + S[k * 4 + 2] * .11) / 255, n = .92 + r() * .12, xx = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
    if (j < 0) { put(o, C.navy, n); continue; } const name = N[j], big = noise3(xx * 22, y * 22, z * 22), fine = noise3(xx * 60 + 7, y * 60, z * 60);
    let c = C.navy, sh = n * (.9 + lum * .2);
    if (name === 'Head' || name === 'Neck') c = C.skin;
    else if (name === 'Chest' || name === 'Spine' || /Shoulder/.test(name)) { const vee = z > .02 && Math.abs(xx) < (y - 1.36) * .62 && y > 1.36; c = vee ? C.white : C.navy; if (!vee && (Math.floor(y * 200) % 3 === 0)) sh *= .9; if (/Shoulder/.test(name) && Math.abs(xx) > .17) c = C.white; }
    else if (/UpperArm|LowerArm/.test(name)) { c = C.white; if (big > .8) c = C.patch; const h = id => vip.rest[vip.id[id]]; if (name.endsWith('LowerArm') && Math.abs(xx) > Math.abs(h(name.replace('LowerArm', 'Hand')).x) - .05) { c = C.white; sh *= (Math.floor(Math.abs(xx) * 300) % 2) ? .82 : 1; } }
    else if (/Hand$/.test(name)) c = C.glove;
    else if (/Fingers|Thumb|Index/.test(name)) c = C.skin;
    else if (name === 'Hips') c = C.navy;
    else if (/UpperLeg|LowerLeg/.test(name)) { c = C.tights; const tear = big + fine * .35; if (tear > 1.1) c = C.skin; else if (tear > 1.05) c = [40, 26, 22]; if (name === 'LeftLowerLeg' && y > .22 && y < .3) c = (Math.floor(y * 110) % 2) ? C.wrap : [190, 174, 142]; }
    else if (/Foot|Toes/.test(name)) { c = C.boot; if (y < .022) c = [70, 54, 40]; else if (z > .0 && Math.abs(((xx * 1000) | 0) % 30) < 3 && y > .05) c = C.boot2; if (fine > .86) c = C.dirt; }
    put(o, c, sh);
  }
  // the parts' little pictures
  const at = (name, f, w = 1, h = 1) => { const [cx, cy] = CELLS[name] || name, bx = TW + cx * CELL, by = cy * CELL; for (let y = 0; y < CELL * h; y++) for (let xq = 0; xq < CELL * w; xq++) { const [c, s] = f(xq / (CELL * w), y / (CELL * h), xq, y); put((by + y) * AW + bx + xq, c, s ?? (.9 + r() * .14)); } };
  at('hair', (u, v, xq) => [(xq % 9 < 2) ? C.hair2 : C.hair, (xq % 9 === 4 ? 1.1 : 1) * (.92 + r() * .1)]);                                // orange strands
  at('bow', (u, v) => [C.bow, (Math.abs(u - .5) < .08 ? .7 : 1) * (.88 + v * .2)]);
  at('skirt', (u, v, xq, y) => [noise3(xq * .35, y * .35, 3) > .86 ? C.dirt : C.navy, (xq % 10 < 1 ? .55 : xq % 10 < 5 ? 1.1 : .88) * (v > .9 ? (hash(xq, 3) > .5 ? .6 : .8) : 1)]); // pleats, dirt, a worn hem
  at('canvas', (u, v, xq, y) => [C.olive, (hash(xq >> 2, y >> 2) > .7 ? .84 : 1) * ((y % 20) < 1 || (xq % 20) < 1 ? .72 : 1)]);
  at('pack', (u, v, xq, y) => [noise3(xq * .1, y * .1, 1) > .7 ? [112, 110, 76] : [124, 122, 86], ((y % 21) < 1 || (xq % 21) < 1 ? .78 : 1) * (.94 + r() * .08)]);
  at('pad', (u, v) => { const d = Math.hypot(u - .5, v - .5); return [d < .34 ? C.pad : [58, 64, 56], d < .22 ? 1.1 : .92]; });
  at('dark', () => [C.dark, 1]);
  at('strap', (u, v, xq) => [C.olive2, xq % 12 < 1 ? .7 : 1]);
  at('wrap', (u, v, xq, y) => [C.wrap, y % 7 < 1 ? .8 : 1]);
  at('white', (u, v, xq, y) => [noise3(xq * .15, y * .15, 5) > .78 ? C.patch : C.white]);
  at('boot', (u, v, xq, y) => [noise3(xq * .2, y * .2, 7) > .84 ? C.dirt : C.boot]);
  at('lace', (u, v, xq, y) => [(Math.abs(((xq - 32) + (y % 12) * 2)) < 3 || Math.abs(((xq - 32) - (y % 12) * 2)) < 3) && Math.abs(xq - 32) < 14 ? [70, 48, 30] : C.boot]); // criss-cross laces
  at('buckle', (u, v) => [Math.abs(u - .5) < .3 && Math.abs(v - .5) < .3 && !(Math.abs(u - .5) < .16 && Math.abs(v - .5) < .14) ? [150, 150, 140] : C.olive2, 1]);
  at('roll', (u, v, xq) => [C.olive, xq % 16 < 2 ? .7 : 1]);
  at('ribbon', (u, v) => [C.red, (Math.abs(u - .5) < .07 ? .72 : 1) * (.9 + v * .15)]);
  at('navy', (u, v, xq, y) => [C.navy, y % 3 === 0 ? .88 : 1]);
  at('hem', (u, v, xq) => [C.navy2, xq % 4 < 2 ? .8 : 1.05]);                                                                                // the knit's ribbed hem
  at('skin', () => [C.skin]);
  at(FACE, faceAt, 2, 2);
  x.putImageData(im, 0, 0); return cv;
}
// the face, on a square: u across, v down; the eyes sit a little under the middle, as in the picture
function faceAt(u, v) {
  const e = [-1, 1].map(d => ({ x: .5 + d * .2, y: .53 }));
  for (const [i, c] of e.entries()) { const dx = (u - c.x) / .12, dy = (v - c.y) / .135, d = Math.hypot(dx, dy); const px = (u - c.x - (i ? -.014 : .014)) / .032, py = (v - c.y - .006) / .036;
    if (d < 1) { if (Math.hypot(px, py) < 1) return [C.dark, 1]; if (dy < -.55 && d > .78) return [C.dark, 1]; return [[250, 248, 240], 1]; }     // the white, the small pupil, a thick upper lash
    if (d < 1.18) return [C.dark, 1];                                                                                                             // the rim
    const bx = (u - c.x) * (i ? -1 : 1), by = v - (c.y - .2 + bx * .5); if (Math.abs(bx) < .13 && Math.abs(by) < .024) return [[70, 36, 20], 1]; } // brows, low at the nose: angry
  if (Math.abs(u - .5) < .05 && Math.abs(v - .8 - Math.pow((u - .5) / .05, 2) * .016) < .01) return [[90, 40, 34], 1];                   // a small frown
  if (Math.abs(u - .5) < .012 && v > .67 && v < .71) return [[206, 150, 118], 1];                                                                // the nose, a hint
  for (const d of [-1, 1]) if (Math.hypot(u - .5 - d * .3, v - .72) < .05) return [[240, 168, 140], 1];                                       // cheeks
  return [C.skin, .96 + hash(u * 90 | 0, v * 90 | 0) * .06];
}

// ---------- the parts ----------
class Parts {
  constructor(vip) { this.m = vip; this.P = []; this.N = []; this.U = []; this.J = []; this.W = []; this.I = []; }
  uv(cell, u, v) { if (cell === 'face') return [(TW + FACE[0] * CELL + 1 + u * (2 * CELL - 2)) / AW, (FACE[1] * CELL + 1 + v * (2 * CELL - 2)) / TH]; const [cx, cy] = CELLS[cell]; return [(TW + cx * CELL + 1 + u * (CELL - 2)) / AW, (cy * CELL + 1 + v * (CELL - 2)) / TH]; }
  vert(p, n, uv, joints) { const k = this.P.length / 3; this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(...uv); const js = Object.entries(joints); for (let i = 0; i < 4; i++) { const e = js[i]; this.J.push(e ? this.m.id[e[0]] : 0); this.W.push(e ? e[1] : 0); } return k; }
  // a box: centre, size, turned by q, all of it on the bones given
  box(cell, c, s, joints, q = Q()) {
    const f = [[V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)], [V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)], [V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], [V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)]];
    for (const [n, a, b] of f) { const k = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = V().addScaledVector(n, Math.abs(s.dot(n)) / 2).addScaledVector(a, i * Math.abs(s.dot(a)) / 2).addScaledVector(b, j * Math.abs(s.dot(b)) / 2).applyQuaternion(q).add(c); k.push(this.vert(p, n.clone().applyQuaternion(q), this.uv(cell, (i + 1) / 2, 1 - (j + 1) / 2), joints)); } this.I.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  }
  // a surface from a grid of points: f(u, v) gives [point, normal, joints, (u, v) on the picture]
  sheet(cell, nu, nv, f, both = false, rep = 3) {
    const k0 = this.P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, n, js, tu, tv] = f(i / nu, j / nv); this.vert(p, n, this.uv(cell, tu ?? (i / nu * rep % 1), tv ?? j / nv), js); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.I.push(a, c, b, b, c, d); if (both) this.I.push(a, b, c, b, d, c); }
  }
  // a squashed ball: centre, radii, turned by q
  ball(cell, c, r, joints, q = Q(), nu = 10, nv = 6) { this.sheet(cell, nu, nv, (u, v) => { const th = u * Math.PI * 2, ph = v * Math.PI, n = V(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)); return [V(n.x * r.x, n.y * r.y, n.z * r.z).applyQuaternion(q).add(c), V(n.x / r.x, n.y / r.y, n.z / r.z).normalize().applyQuaternion(q), joints, u, v]; }); }
  // a tube along y (or turned by q), closed with caps
  tube(cell, c, rad, len, joints, q = Q(), nu = 10) { this.sheet(cell, nu, 1, (u, v) => { const th = u * Math.PI * 2, n = V(Math.sin(th), 0, Math.cos(th)); return [V(n.x * rad, (v - .5) * len, n.z * rad).applyQuaternion(q).add(c), n.clone().applyQuaternion(q), joints, u, v]; }); for (const e of [-1, 1]) this.sheet(cell, nu, 1, (u, v) => { const th = u * Math.PI * 2 * -e; return [V(Math.sin(th) * rad * (1 - v), e * len / 2, Math.cos(th) * rad * (1 - v)).applyQuaternion(q).add(c), V(0, e, 0).applyQuaternion(q), joints, u, v]; }); }
  geometry() { const g = new THREE.BufferGeometry(), j = new THREE.BufferAttribute(new Uint8Array(this.J), 4); j.gpuType = THREE.IntType; g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('joint', j); g.setAttribute('weight', new THREE.Float32BufferAttribute(this.W, 4)); g.setIndex(this.I); return g; }
}

const HC = V(0, 1.735, .01), HR = V(.13, .14, .126);                           // her head: centre and size
function parts(vip, body, head) {
  const h = new Parts(vip), H = { Head: 1 }, q = (ax, a) => Q().setFromAxisAngle(ax, a), X = V(1, 0, 0), Z = V(0, 0, 1);
  if (head) {
    // a round head with a small chin; the face is painted on the front
    h.sheet('face', 20, 12, (u, v) => { const th = (u - .5) * Math.PI * 2, ph = v * Math.PI, n = V(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)), low = n.y < 0 ? 1 - .3 * Math.pow(-n.y, 1.4) : 1, p = V(n.x * HR.x * low, n.y * HR.y, n.z * HR.z * (n.y < 0 ? 1 - .12 * -n.y : 1)).add(HC);
      const front = n.z > .15; return [p, n, H, front ? .5 + n.x * .5 : .02, front ? .5 - n.y * .5 : .02]; });
    for (const d of [-1, 1]) h.ball('skin', V(d * HR.x * .98, HC.y - .005, HC.z - .005), V(.014, .024, .018), H, Q(), 6, 4);                   // ears, under the hair
    // the bob: full and choppy, flaring out at the sides, cut in points at the bottom; blunt bangs in front
    const cy = HC.y + .01, rx = HR.x + .022, ry = HR.y + .028, rz = HR.z + .024;
    h.sheet('hair', 40, 16, (u, v) => {
      const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), fr = Math.max(0, c), side = Math.abs(s), spike = ((u * 40) % 2 < 1 ? .03 : 0) + hash(Math.floor(u * 20), 7) * .02,
        low = fr > .62 ? HC.y + .058 - (Math.floor(u * 40) % 2) * .004 : HC.y - .1 - side * .012 - spike, yTop = cy + ry, y = yTop - v * (yTop - low);
      let k; if (y >= cy) k = Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)); else k = 1 + Math.pow((cy - y) / .12, 1.5) * .42;   // round on top, flaring below
      const p = V(s * rx * k, y, c * rz * k - .006), n = V(s / rx, y >= cy ? (y - cy) / ry * .6 : -.15, c / rz).normalize(); return [p, n, H]; }, true);
    for (const d of [-1, 1]) h.sheet('hair', 3, 5, (u, v) => { const w = .036 * (1 - v * .85), x = d * (HR.x - .004) + (u - .5) * w, y = HC.y + .03 - v * .17, zz = HR.z * .62 - v * .02; return [V(x + d * v * .016, y, zz), V(d * .3, 0, 1).normalize(), H]; }, true); // the two long locks in front
    // the big bow on top: two round loops and a knot
    for (const d of [-1, 1]) h.ball('bow', V(d * .07, HC.y + HR.y + .05, -.01), V(.06, .042, .02), H, q(Z, -d * .22), 10, 6);
    h.ball('bow', V(0, HC.y + HR.y + .048, -.004), V(.019, .022, .022), H, Q(), 8, 5);
  }
  const at = (x, y) => reach(body, x, y), back = (x, y) => reach(body, x, y, false), B = { Chest: 1 }, S = { Spine: 1 }, HP = { Hips: 1 };
  // collar and the red ribbon at the neck
  const cz = at(0, 1.49);
  for (const d of [-1, 1]) h.box('white', V(d * .036, 1.5, cz - .004), V(.05, .03, .012), B, q(Z, d * .5).multiply(q(X, -.3)));
  for (const d of [-1, 1]) h.ball('ribbon', V(d * .036, 1.47, cz + .014), V(.036, .022, .01), B, q(Z, -d * .2), 8, 5);
  h.ball('ribbon', V(0, 1.47, cz + .016), V(.011, .012, .009), B, Q(), 6, 4);
  for (const d of [-1, 1]) h.box('ribbon', V(d * .022, 1.415, cz + .014), V(.022, .085, .006), B, q(Z, d * .28));
  // the knit vest goes on down over the hips, with a ribbed hem; the shirt tail shows under it
  const wv = y => width(body, y), zv = y => at(0, y), zb = y => back(0, y), ring = (cell, y0, y1, yy, grow, joints) => h.sheet(cell, 24, 1, (u, v) => { const th = u * Math.PI * 2, y = y0 - v * (y0 - y1), w = Math.max(wv(yy), .15) + grow, f = Math.max(zv(yy), .1) + grow, b = Math.min(zb(yy), -.1) - grow, c = Math.cos(th), s = Math.sin(th); return [V(s * w, y, c > 0 ? c * f : -c * b), V(s, 0, c).normalize(), typeof joints === 'function' ? joints(v) : joints]; });
  ring('navy', 1.12, 1.04, 1.1, .012, v => v > .5 ? { Hips: .6, Spine: .4 } : S); ring('hem', 1.045, 1.015, 1.05, .016, HP); ring('white', 1.015, .985, 1.0, .018, HP);
  // the pleated skirt, from under the shirt tail, the hem following the legs a little
  const w0 = Math.max(wv(.99), .15) + .02, f0 = Math.max(zv(.99), .1) + .02, b0 = Math.max(-zb(.99), .1) + .02;
  h.sheet('skirt', 32, 4, (u, v) => {
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), pl = 1 + .04 * Math.abs(((u * 16) % 1) * 2 - 1), y = .995 - v * .25, rX = (w0 + v * .045) * pl, rZ = (f0 + v * .04) * pl, rB = (b0 + v * .04) * pl, side = s > 0 ? 'LeftUpperLeg' : 'RightUpperLeg', w = Math.min(.45, v * .5) * Math.min(1, Math.abs(s) * 1.5 + .3);
    return [V(s * rX, y, c > 0 ? c * rZ : c * rB), V(s, .15, c).normalize(), w > .01 ? { Hips: 1 - w, [side]: w } : HP]; });
  // chest rig: straps over the shoulders, a chest belt and a waist belt, each with a buckle and pouches in pairs
  for (const d of [-1, 1]) { const x0 = d * .07; h.box('strap', V(x0, 1.38, at(x0, 1.38) + .007), V(.03, .22, .01), B); h.box('strap', V(x0, 1.37, back(x0, 1.37) - .007), V(.03, .25, .01), B); h.box('strap', V(d * .085, 1.5, -.02), V(.03, .012, .2), B); }
  const belt = (y, jn, pouch) => { const f = at(0, y) + .012, b = back(0, y) - .008, w = width(body, y) + .01; h.box('strap', V(0, y, f), V(w * 2, .032, .014), jn); h.box('strap', V(0, y, b), V(w * 2, .032, .014), jn); for (const d of [-1, 1]) h.box('strap', V(d * w, y, (f + b) / 2), V(.014, .032, f - b), jn); h.box('buckle', V(0, y, f + .006), V(.04, .028, .008), jn);
    for (const d of [-1, 1]) for (const k of [0, 1]) { const x0 = d * (.05 + k * .052 + (pouch ? .01 : 0)); h.box('canvas', V(x0, y - .01, at(x0, y) + .028), V(.046, pouch ? .07 : .06, .034), jn); h.box('canvas', V(x0, y + .024, at(x0, y) + .032), V(.05, .016, .038), jn); } };
  belt(1.28, B, false); belt(1.135, S, true);
  // the backpack: straight in the middle of the back, with a top flap, side pouches, and a bedroll on the belt
  const bz = back(0, 1.3) - .008; h.box('pack', V(0, 1.3, bz - .065), V(.25, .28, .12), B); h.box('pack', V(0, 1.44, bz - .07), V(.25, .045, .13), B); h.box('pack', V(0, 1.37, bz - .128), V(.23, .13, .014), B);
  h.box('buckle', V(-.055, 1.34, bz - .137), V(.018, .04, .006), B); h.box('buckle', V(.055, 1.34, bz - .137), V(.018, .04, .006), B); for (const d of [-1, 1]) h.box('canvas', V(d * .14, 1.26, bz - .065), V(.035, .11, .085), B);
  const rz = back(.12, 1.135) - .04; h.tube('roll', V(.1, 1.12, rz), .035, .14, S, q(Z, Math.PI / 2));
  h.box('canvas', V(-.11, 1.12, back(-.11, 1.12) - .028), V(.07, .07, .04), S);
  // the knee pad on the right knee, and the boots' tops with their laces
  const kx = -.15, kz = reach(body, kx, .47, true, .05, .03); h.ball('pad', V(kx, .47, kz + .006), V(.052, .058, .022), { RightLowerLeg: .7, RightUpperLeg: .3 }, Q(), 10, 6); h.box('strap', V(kx, .445, kz - .03), V(.1, .016, .08), { RightLowerLeg: 1 });
  for (const s of ['Left', 'Right']) { const f = vip.rest[vip.id[s + 'Foot']], L = vip.rest[vip.id[s + 'LowerLeg']]; const t = (.15 - f.y) / (L.y - f.y), cx = f.x + (L.x - f.x) * t, czz = f.z + (L.z - f.z) * t; h.tube('boot', V(cx, .145, czz), .052, .09, { [s + 'LowerLeg']: .8, [s + 'Foot']: .2 }); h.box('lace', V(cx, .11, czz + .052), V(.05, .07, .006), { [s + 'Foot']: .6, [s + 'LowerLeg']: .4 }); }
  return h.geometry();
}
// two drawings in one: her body with its picture moved to the left half, and the parts
function weld(body, extra) {
  const g = new THREE.BufferGeometry(), a = body.attributes, b = extra.attributes, nv = a.position.count, cat = (x, y, k, T = Float32Array) => { const o = new T((nv + b.position.count) * k); o.set(x.array, 0); o.set(y.array, nv * k); return o; };
  const U = cat(a.uv, b.uv, 2); for (let i = 0; i < nv; i++) U[i * 2] *= .5;
  const bi = body.index.array, I = new Uint32Array(bi.length + extra.index.count); I.set(bi, 0); for (let i = 0; i < extra.index.count; i++) I[bi.length + i] = extra.index.array[i] + nv;
  const j = new THREE.BufferAttribute(cat(a.joint, b.joint, 4, Uint8Array), 4); j.gpuType = THREE.IntType;
  g.setAttribute('position', new THREE.BufferAttribute(cat(a.position, b.position, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(a.normal, b.normal, 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('joint', j); g.setAttribute('weight', new THREE.BufferAttribute(cat(a.weight, b.weight, 4), 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export function girlModel(vip) {
  const m = Object.assign(Object.create(Model.prototype), vip), body = reshape(vip), cv = paint(vip, body);
  m.tex = pixelTexture(cv, false); m.all = weld(body, parts(vip, body, true)); m.meshes = [{ name: 'Body', geo: weld(body, parts(vip, body, false)), rigid: false, at: V(), q: Q() }]; m.clear = undefined; m.kind = ''; m.team = 0; m.girl = true; m.canvas = cv; return m;
}
export function staffKiller(killer) { const m = Object.assign(Object.create(Model.prototype), killer); m.kind = ''; m.team = 1; m.meshes = killer.meshes; return m; }
