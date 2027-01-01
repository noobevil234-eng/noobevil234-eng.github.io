// Bodies. One solver moves every character: it gets a head, two hands and a speed, and works out the spine, arms, legs and steps.
// Characters face +z with +x on their left. A "hand frame" is z = forwards, y = thumb side, x = left, the same way round as a gun.
import * as THREE from 'three';
import { material, pane, geometryOf, pixelTexture, clamp, lerp, rnd } from './look.js';
import { stumps, lost, SHORT } from './knife.js';
// how high the cabin of a lift stands at x, z just now, or null (lift.js sets this)
export const ride = { y: () => null };
// the same for a ladder (ladder.js): somebody whose head is here hangs on the rungs: { y: where his feet are, x, z: the way to the rungs }
export const rungs = { at: () => null };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), q3 = Q();
// rotation whose x axis is `dir` and whose y axis leans towards `pole`
const frame = (dir, pole, out) => { a1.copy(dir).normalize(); a2.copy(pole).addScaledVector(a1, -pole.dot(a1)); if (a2.lengthSq() < 1e-8) a2.set(a1.y, a1.z, a1.x).addScaledVector(a1, -(a1.x * a1.y + a1.y * a1.z + a1.z * a1.x)); a2.normalize(); a3.crossVectors(a1, a2); return out.setFromRotationMatrix(m1.makeBasis(a1, a2, a3)); };
// the matrix that moves a point from the pose the model was made in (joint at o) to joint p turned by q, k times as big
function writeMat(B, i, q, p, o, k) { const x = q.x, y = q.y, z = q.z, w = q.w, e0 = (1 - 2 * (y * y + z * z)) * k, e1 = 2 * (x * y + w * z) * k, e2 = 2 * (x * z - w * y) * k, e4 = 2 * (x * y - w * z) * k, e5 = (1 - 2 * (x * x + z * z)) * k, e6 = 2 * (y * z + w * x) * k, e8 = 2 * (x * z + w * y) * k, e9 = 2 * (y * z - w * x) * k, e10 = (1 - 2 * (x * x + y * y)) * k;
  B[i] = e0; B[i + 1] = e1; B[i + 2] = e2; B[i + 3] = 0; B[i + 4] = e4; B[i + 5] = e5; B[i + 6] = e6; B[i + 7] = 0; B[i + 8] = e8; B[i + 9] = e9; B[i + 10] = e10; B[i + 11] = 0; B[i + 12] = p.x - (e0 * o.x + e4 * o.y + e8 * o.z); B[i + 13] = p.y - (e1 * o.x + e5 * o.y + e9 * o.z); B[i + 14] = p.z - (e2 * o.x + e6 * o.y + e10 * o.z); B[i + 15] = 1; }
export const HEAD_FLIP = Q().setFromAxisAngle(Y, Math.PI);                                        // a camera looks down -z, a character down +z

export class Model {
  constructor(glb, tex) {
    const g = glb.g, sk = g.skins[0].joints; this.glb = glb; this.tex = tex; this.names = sk.map(j => g.nodes[j].name); this.J = sk.length; this.rest = sk.map(j => new THREE.Vector3().setFromMatrixPosition(glb.world[j])); this.up = sk.map(j => sk.indexOf(glb.parent[j]));
    this.meshes = []; g.nodes.forEach((n, i) => { if (n.mesh === undefined) return; const geo = geometryOf(glb, n.mesh), at = new THREE.Vector3().setFromMatrixPosition(glb.world[i]); if (n.name === 'NVG') at.add(V(0, -.006, -.034)); this.meshes.push({ name: n.name, geo, rigid: n.skin === undefined, at, q: n.name === 'NVG' ? Q().setFromAxisAngle(X, -1.69) : Q() }); });
    const id = this.id = {}; this.names.forEach((n, i) => { id[n] = i; }); const r = n => this.rest[id[n]];
    // how each bone points in the pose the model was made in
    this.bone = {}; const b = (n, to, pole) => { this.bone[n] = { inv: frame(a4.copy(r(to)).sub(r(n)), pole, Q()).invert(), len: r(to).distanceTo(r(n)) }; };
    for (const s of ['Left', 'Right']) { b(s + 'UpperArm', s + 'LowerArm', V(0, 0, -1)); b(s + 'LowerArm', s + 'Hand', V(0, 0, -1)); b(s + 'UpperLeg', s + 'LowerLeg', Z); b(s + 'LowerLeg', s + 'Foot', Z); const f = a4.copy(r(s + 'Fingers')).sub(r(s + 'Hand')).normalize(); this[s + 'HandInv'] = frame(f, Z, Q()).invert(); this[s + 'F'] = f.clone(); }
    this.hand = fingers(this);
    this.head = this.names.map((n, i) => i).filter(i => /^(Head|Hood)/.test(this.names[i])); this.hose = this.names.map((n, i) => i).filter(i => /^Hose/.test(this.names[i]));
  }
  // the whole body in one drawing, for everybody who is not you: helmets, masks and hoses hang on the same bones. Twenty people are a lot of drawings otherwise
  get whole() { return this.all ||= this.weld(this.meshes.filter(m => m.name !== 'Visor')); }
  // the clear sheet in front of an officer's face is drawn after everything else, so it stays a thing of its own
  get sheet() { const l = this.meshes.filter(m => m.name === 'Visor'); return l.length ? this.clear ||= this.weld(l) : null; }
  weld(l) {
    const nv = l.reduce((s, m) => s + m.geo.attributes.position.count, 0), ni = l.reduce((s, m) => s + m.geo.index.count, 0), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), J = new Uint8Array(nv * 4), W = new Float32Array(nv * 4), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let v = 0, i = 0;
    for (const m of l) { const a = m.geo.attributes, c = a.position.count, x = m.geo.index.array, q = m.q; for (let k = 0; k < c; k++) { a1.fromBufferAttribute(a.position, k); a2.fromBufferAttribute(a.normal, k); if (m.rigid) { a1.applyQuaternion(q).add(m.at); a2.applyQuaternion(q); J[(v + k) * 4] = this.id.Head; W[(v + k) * 4] = 1; } else for (let r = 0; r < 4; r++) { J[(v + k) * 4 + r] = a.joint.getComponent(k, r); W[(v + k) * 4 + r] = a.weight.getComponent(k, r); } a1.toArray(P, (v + k) * 3); a2.toArray(N, (v + k) * 3); U[(v + k) * 2] = a.uv.getX(k); U[(v + k) * 2 + 1] = a.uv.getY(k); } for (let k = 0; k < x.length; k++) I[i + k] = x[k] + v; v += c; i += x.length; }
    const g = new THREE.BufferGeometry(), j = new THREE.BufferAttribute(J, 4); j.gpuType = THREE.IntType; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('joint', j); g.setAttribute('weight', new THREE.BufferAttribute(W, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
}
// the same body for your own eyes, with narrower sleeves: from the inside a thick coat hides half of what you look at. k: how wide they stay
export function narrow(model, geo, k) {
  if (geo.slim) return geo.slim; const P = geo.attributes.position, J = geo.attributes.joint, W = geo.attributes.weight, out = new Float32Array(P.array.length), id = model.id, r = model.rest, seg = (p, a, b) => { a2.copy(b).sub(a); return clamp(a3.copy(p).sub(a).dot(a2) / a2.lengthSq(), -.2, 1); };
  for (let i = 0; i < P.count; i++) { a1.fromBufferAttribute(P, i); for (const s of ['Left', 'Right']) { const U = id[s + 'UpperArm'], L = id[s + 'LowerArm'], H = id[s + 'Hand']; let u = 0, l = 0; for (let c = 0; c < 4; c++) { const j = J.array[i * 4 + c], w = W.array[i * 4 + c]; if (j === U) u += w; else if (j === L) l += w; } const w = u + l; if (w < .05) continue; const [a, b] = l > u ? [r[L], r[H]] : [r[U], r[L]], t = seg(a1, a, b); a4.copy(a).lerp(b, t); a1.sub(a4).multiplyScalar(1 - (1 - k) * clamp(w * 1.15, 0, 1)).add(a4); } a1.toArray(out, i * 3); }
  geo.slim = P.clone(); geo.slim.array = out; geo.slim.needsUpdate = true; return geo.slim; }
// REAL FINGERS. The models have one block for four fingers and one for the thumb. Those two blocks are folded away (write() scales them to
// nothing) and every hand gets a thumb and four fingers of its own instead, three joints each, in a small drawing of its own that hangs on the hand:
// 30 more joints would be too many for the body's shader on a Quest, and this way every body that players can wear gets the same hands.
// They are made in the pose the model was made in, sized from the old blocks and painted their colour (a glove's fingers stay glove).
//   curl (grip): middle, ring and little finger   point (trigger): the pointing finger   thumbC (a thumb on a button or the stick): the thumb
const SEGS = [.46, .3, .24], WIDE = [.96, 1, .94, .8];                              // how a finger's length is shared by its three joints; how long each finger is
function fingers(m) {
  const id = m.id, r = m.rest, me = m.meshes.filter(x => !x.rigid); if (!me.length) return null; const out = { sides: [], P: [], N: [], U: [], J: [], W: [], I: [], rest: [], hide: [] };
  const img = m.tex && m.tex.image; let cv = null, px = null; try { if (img && typeof document !== 'undefined') { cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); px = x.getImageData(0, 0, img.width, img.height).data; } } catch (_) { px = null; }
  const colour = [], dom = (J, W, k) => { let b = -1, bw = -1; for (let c = 0; c < 4; c++) { const w = W.getComponent(k, c); if (w > bw) { bw = w; b = J.getComponent(k, c); } } return b; };
  for (const [side, s] of ['Left', 'Right'].entries()) {
    const H = id[s + 'Hand'], F = id[s + 'Fingers'], T = id[s + 'Thumb']; if (H === undefined || F === undefined || T === undefined) return null; out.hide.push(F, T);
    const sg = side ? 1 : -1, f = r[F].clone().sub(r[H]).normalize(), z = V(0, 0, 1).addScaledVector(f, -f.z).normalize(), pn = V().crossVectors(z, f).multiplyScalar(sg);   // along the fingers, towards the thumb, towards the palm
    // the old blocks: how long, wide and thick, and what colour
    const box = { f: [9, -9], z: [9, -9], n: [9, -9] }, th = V(), rgb = [0, 0, 0, 0]; let nt = 0;
    for (const x of me) { const a = x.geo.attributes, J = a.joint, W = a.weight; if (!J || !W) continue; for (let k = 0; k < J.count; k++) { const b = dom(J, W, k); if (b !== F && b !== T) continue; a1.fromBufferAttribute(a.position, k);
      if (b === T) { th.add(a1); nt++; continue; } a2.copy(a1).sub(r[F]); const df = a2.dot(f), dz = a2.dot(z), dn = a2.dot(pn); box.f[0] = Math.min(box.f[0], df); box.f[1] = Math.max(box.f[1], df); box.z[0] = Math.min(box.z[0], dz); box.z[1] = Math.max(box.z[1], dz); box.n[0] = Math.min(box.n[0], dn); box.n[1] = Math.max(box.n[1], dn);
      if (px && a.uv) { const u = Math.min(img.width - 1, Math.max(0, Math.floor(a.uv.getX(k) * img.width))), v = Math.min(img.height - 1, Math.max(0, Math.floor(a.uv.getY(k) * img.height))), o = (v * img.width + u) * 4; rgb[0] += px[o]; rgb[1] += px[o + 1]; rgb[2] += px[o + 2]; rgb[3]++; } } }
    if (box.f[0] > box.f[1]) return null; let palm = -9; for (const x of me) { const a = x.geo.attributes, J = a.joint, W = a.weight; if (!J || !W) continue; for (let k = 0; k < J.count; k++) if (dom(J, W, k) === H) palm = Math.max(palm, a1.fromBufferAttribute(a.position, k).sub(r[F]).dot(f)); }
    if (palm > -9) box.f[0] = Math.min(box.f[0], palm - .008);            // the fingers start where the palm ends
    colour.push(rgb[3] ? rgb.slice(0, 3).map(c => Math.max(34, c / rgb[3])) : [214, 168, 130]);
    const len = Math.max(.05, (box.f[1] - box.f[0]) * 1.35), wide = Math.max(.05, Math.min(.1, box.z[1] - box.z[0])), thick = Math.max(.014, Math.min(.024, (box.n[1] - box.n[0]) * .45)), fw = wide / 4 * .86, nMid = (box.n[0] + box.n[1]) / 2;
    const S = { f, z, pn, sg, H, fingers: [], thumb: null };
    const chain = (o0, dir, L, w, t, bend) => { const js = []; let o = o0.clone(); for (const k of [0, 1, 2]) { const j = out.rest.length; out.rest.push(o.clone()); js.push(j); const e = o.clone().addScaledVector(dir, L * SEGS[k]); seg(o, e, w * (1 - k * .08), t * (1 - k * .1), j, dir, bend, side); o = e; } return js; };
    // four fingers side by side along the knuckles, the pointing finger next to the thumb
    for (let q = 0; q < 4; q++) { const dz = box.z[1] - (q + .5) * wide / 4, o0 = r[F].clone().addScaledVector(f, box.f[0] + .004).addScaledVector(z, dz).addScaledVector(pn, Math.max(nMid, box.n[1] - thick * .7)); S.fingers.push(chain(o0, f, len * WIDE[q], fw, thick, z)); }
    // the thumb, from its own joint towards where the old thumb block reached
    const tc = nt ? th.multiplyScalar(1 / nt) : r[T].clone().addScaledVector(z, .03), td = tc.clone().sub(r[T]); if (td.lengthSq() < 1e-6) td.copy(z); const tl = Math.max(.04, Math.min(.065, td.length() * 1.7)); td.normalize().addScaledVector(f, .7).normalize(); const tb = V().crossVectors(td, pn).normalize();
    S.thumb = chain(r[T].clone(), td, tl, fw * 1.15, thick * 1.1, tb); S.tb = tb; out.sides.push(S);
  }
  // the old blocks go from the body: their triangles out, and what the palm's edge had on them goes on the hand
  for (const x of me) { const a = x.geo.attributes, J = a.joint, W = a.weight; if (!J || !W || !x.geo.index) continue; const old = new Set(out.hide), hand = {}; for (const S of out.sides) { hand[m.id[(S.sg > 0 ? 'Right' : 'Left') + 'Fingers']] = S.H; hand[m.id[(S.sg > 0 ? 'Right' : 'Left') + 'Thumb']] = S.H; }
    const I = x.geo.index.array, keep = []; for (let t = 0; t < I.length; t += 3) if (!(old.has(dom(J, W, I[t])) && old.has(dom(J, W, I[t + 1])) && old.has(dom(J, W, I[t + 2])))) keep.push(I[t], I[t + 1], I[t + 2]); x.geo.setIndex(keep);
    for (let k = 0; k < J.count; k++) for (let c = 0; c < 4; c++) { const j = J.getComponent(k, c); if (old.has(j)) J.setComponent(k, c, hand[j]); } J.needsUpdate = true; }
  out.gone = out.hide; out.hide = [];
  // one colour for each hand: the old fingers' colour, a little lighter at the nails
  const px4 = new Uint8Array(4 * 2 * 4); colour.forEach((k, i) => { for (const [x, y, lit] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 1]]) { const o = (y * 4 + i * 2 + x) * 4; for (let c = 0; c < 3; c++) px4[o + c] = Math.min(255, lit ? k[c] * 1.12 + 10 : k[c]) | 0; px4[o + 3] = 255; } });
  const tex = new THREE.DataTexture(px4, 4, 2); tex.colorSpace = THREE.NoColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const g = new THREE.BufferGeometry(), J = new THREE.BufferAttribute(new Uint8Array(out.J), 4); J.gpuType = THREE.IntType; g.setAttribute('position', new THREE.Float32BufferAttribute(out.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.U, 2)); g.setAttribute('joint', J); g.setAttribute('weight', new THREE.Float32BufferAttribute(out.W, 4)); g.setIndex(out.I);
  return { geo: g, tex, rest: out.rest, sides: out.sides, hide: out.hide, gone: out.gone, n: out.rest.length };
  // one joint of a finger: a box from a to b, a little rounded at the top, on joint j
  function seg(a, b, w, t, j, dir, across, side) {
    const up = V().crossVectors(dir, across).normalize(), len = a.distanceTo(b), c = a.clone().add(b).multiplyScalar(.5).addScaledVector(dir, len * .06), hl = len * .56, hw = w / 2, ht = t / 2, u0 = side * .5 + .12, u1 = side * .5 + .38;
    const corner = (i, k, l) => c.clone().addScaledVector(dir, i * hl).addScaledVector(across, k * hw * (i > 0 ? .9 : 1)).addScaledVector(up, l * ht * (i > 0 ? .88 : 1));
    const faces = [[dir, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [dir.clone().negate(), [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [across, [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [across.clone().negate(), [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]], [up, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [up.clone().negate(), [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]]];
    for (const [n, q] of faces) { const k0 = out.P.length / 3, nail = n === dir; for (const [i, k, l] of q) { const p = corner(i, k, l); out.P.push(p.x, p.y, p.z); out.N.push(n.x, n.y, n.z); out.U.push(nail ? u1 : u0, nail ? .75 : .25); out.J.push(j, 0, 0, 0); out.W.push(1, 0, 0, 0); }
      const A = V().fromArray(out.P, k0 * 3), Bv = V().fromArray(out.P, k0 * 3 + 3), Cv = V().fromArray(out.P, k0 * 3 + 6), fl = Bv.sub(A).cross(Cv.sub(A)).dot(n) < 0; out.I.push(...(fl ? [k0, k0 + 2, k0 + 1, k0, k0 + 3, k0 + 2] : [k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3])); }
  }
}
export async function loadModel(glb) { return new Model(glb, pixelTexture(await glb.image(0), false)); }

// fingers forward, thumb up: from the made pose to a hand frame (x axis = fingers, y axis = thumb)
const HAND_AIM = frame(Z, Y, Q()), PALM = .072, PALM_IN = .030;

export class Avatar {
  constructor(model, { self = false } = {}) {
    const n = model.J; this.m = model; this.self = self; this.P = model.rest.map(p => p.clone()); this.Q = model.rest.map(() => Q()); this.S = new Float32Array(n).fill(1); this.B = new Float32Array(16 * n); this.amb = new THREE.Vector3(.5, .5, .5); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.sphere = new THREE.Sphere(V(), 1.4);
    for (const m of self ? model.meshes.filter(m => m.name === 'Body') : [{ name: 'Body', geo: model.whole }]) {
      const geo = new THREE.BufferGeometry(); for (const k in m.geo.attributes) geo.setAttribute(k, m.geo.attributes[k]); if (self && model.kind === 'killer') geo.setAttribute('position', narrow(model, m.geo, .66)); geo.setIndex(m.geo.index); geo.boundingSphere = this.sphere;
      const mat = material(model.tex, { joints: n, gore: true }); mat.uniforms.amb.value = this.amb; mat.uniforms.B.value = this.B; const o = new THREE.Mesh(geo, mat); o.matrixAutoUpdate = false; o.frustumCulled = !self; o.name = m.name; this.group.add(o); if (m.name === 'Body') this.skin = mat;
    }
    if (!self && model.sheet) { const geo = new THREE.BufferGeometry(), mat = pane(model.tex, n); for (const k in model.sheet.attributes) geo.setAttribute(k, model.sheet.attributes[k]); geo.setIndex(model.sheet.index); geo.boundingSphere = this.sphere; mat.uniforms.amb.value = this.amb; mat.uniforms.B.value = this.B; const o = new THREE.Mesh(geo, mat); o.matrixAutoUpdate = false; o.name = 'Visor'; this.group.add(o); }
    if (model.hand) { const h = model.hand, geo = new THREE.BufferGeometry(); for (const k in h.geo.attributes) geo.setAttribute(k, h.geo.attributes[k]); geo.setIndex(h.geo.index); geo.boundingSphere = this.sphere; const mat = material(h.tex, { joints: h.n }); this.HB = new Float32Array(16 * h.n); mat.uniforms.amb.value = this.amb; mat.uniforms.B.value = this.HB; const o = new THREE.Mesh(geo, mat); o.matrixAutoUpdate = false; o.frustumCulled = !self; o.name = 'Fingers'; this.group.add(o); this.hands = o; }
    this.gear = []; this.feet = [0, 1].map(i => ({ p: V(), a: V(), b: V(), t: 1, d: .3, yaw: 0, ya: 0, yb: 0, side: i ? -1 : 1 })); this.settled = false; this.hips = V(); this.neck = V(); this.headJ = V(); this.torso = Q(); this.headQ = Q(); this.elbow = [V(), V()]; this.wrist = [V(), V()]; this.knee = [V(), V()]; this.ankle = [V(), V()]; this.shoulder = [V(), V()]; this.handQ = [Q(), Q()]; this.curl = [0, 0]; this.point = [0, 0]; this.thumbC = [0, 0]; this.palm = [V(), V()]; this.stretch = [1, 1]; this.onStep = null; this.scale = 1; this.jolt = V(); this.joltV = V(); this.nod = V(); this.nodV = V(); this.cut = [0, 0]; this.spurt = null;                 // cut: how much of the left and the right arm is gone: 0 nothing, 1 the hand, 2 up to the elbow, 3 most of the arm (knife.js)
  }
  // hang something on a joint; `local` is its place on the body in the pose the model was made in
  wear(obj, joint, local) { obj.matrixAutoUpdate = false; this.gear.push({ obj, j: this.m.id[joint], local }); this.group.add(obj); return obj; }

  // p: {head, hq, yaw, L:{p,q,g}, R:{p,q,g}, vx, vz, s, floor(x,z)}
  live(p, dt) {
    const s = this.scale = p.s || 1, r = this.m.rest, id = this.m.id, F = a4.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)).clone(), S = V(F.z, 0, -F.x), rg = this.rung = rungs.at(p.head.x, p.head.y, p.head.z), fy = rg ? rg.y : p.floor(p.head.x - (p.lx || 0), p.head.z - (p.lz || 0), p.head.y - .5), k = this.fk || (this.fk = { q: Q() });
    this.headQ.copy(p.hq).multiply(HEAD_FLIP); this.headJ.copy(p.head).add(a5.set(0, -.105, -.105).multiplyScalar(s).applyQuaternion(this.headQ)); k.q.setFromAxisAngle(Y, p.yaw); q2.copy(k.q).slerp(this.headQ, .45); this.neck.copy(this.headJ).add(a5.set(0, -.08, -.015).multiplyScalar(s).applyQuaternion(q2));
    if (this.jolt.lengthSq() + this.joltV.lengthSq() > 1e-6) { for (const [x, v, k, c] of [[this.jolt, this.joltV, 190, 15], [this.nod, this.nodV, 260, 17]]) { v.addScaledVector(x, -k * dt).multiplyScalar(Math.max(0, 1 - c * dt)); x.addScaledVector(v, dt); } this.neck.add(this.jolt); this.headJ.add(this.jolt); a5.crossVectors(Y, this.nod); const l = a5.length(); if (l > 1e-4) this.headQ.premultiply(q1.setFromAxisAngle(a5.divideScalar(l), Math.min(.7, l * 5))); }
    // the body folds: most of a crouch goes into the knees, the rest leans the back
    const spine = r[id.Neck].y - r[id.Hips].y, drop = Math.max(0, fy + r[id.Neck].y * s - this.neck.y); let hy = fy + r[id.Hips].y * s - drop * .86; hy = Math.max(hy, fy + .30 * s, this.neck.y - spine * s * 1.0); const gap = clamp(this.neck.y - hy, .06, spine * s), back = Math.sqrt(Math.max(0, (spine * s) ** 2 - gap * gap)); this.hips.set(this.neck.x - F.x * (back * .95 - .01), hy, this.neck.z - F.z * (back * .95 - .01));
    // bent over a table: the hips stay behind with the feet
    if (p.lx || p.lz) { let hx = this.hips.x - this.neck.x - p.lx, hz = this.hips.z - this.neck.z - p.lz; const l = Math.hypot(hx, hz), m = spine * s * .88; if (l > m) { hx *= m / l; hz *= m / l; } this.hips.set(this.neck.x + hx, clamp(this.neck.y - Math.sqrt((spine * s) ** 2 - hx * hx - hz * hz), fy + .30 * s, fy + r[id.Hips].y * s * 1.02), this.neck.z + hz); }
    const K = this.kneel = clamp((this.kneel || 0) + (p.kneel ? 1 : -1) * dt * 2.6, 0, 1); if (K > 0) this.hips.lerp(a5.set(this.neck.x - F.x * .02, this.neck.y - spine * s * .985, this.neck.z - F.z * .02), K * K * (3 - 2 * K));
    a5.copy(this.neck).sub(this.hips); frame(a5, F, q3); this.torso.copy(q3).multiply(SPINE_INV);
    this.arms(p, S, F); this.steps(p, dt, F, S, fy); this.bones(); }

  arms(p, S, F) {
    const s = this.scale, r = this.m.rest, id = this.m.id;
    ['Left', 'Right'].forEach((n, i) => {
      const h = i ? p.R : p.L, sd = i ? -1 : 1, up = this.m.bone[n + 'UpperArm'], lo = this.m.bone[n + 'LowerArm']; this.handQ[i].copy(h.q); this.curl[i] = h.g; this.point[i] = h.t ?? h.g; this.thumbC[i] = h.b ?? h.g; this.palm[i].copy(h.p);
      const w = this.wrist[i].copy(h.p).add(a5.set(sd * PALM_IN, 0, -PALM).multiplyScalar(s).applyQuaternion(h.q));
      const sh = this.shoulder[i].copy(r[id[n + 'UpperArm']]).sub(r[id.Neck]).multiplyScalar(s).applyQuaternion(this.torso).add(this.neck); a5.copy(w).sub(sh); const L0 = (up.len + lo.len) * s, most = L0 * (this.self ? 2.2 : 1.55); let d0 = a5.length(); if (d0 > most) { a5.multiplyScalar(most / d0 - 1); w.add(a5); this.palm[i].add(a5); a5.copy(w).sub(sh); d0 = most; }                 // so far away can only be a controller that is lying about somewhere
      if (d0 > L0 * .9) sh.addScaledVector(a5, Math.min(.09, d0 - L0 * .9) / d0);
      const D = a5.copy(w).sub(sh).clone(), d = Math.max(.05, D.length()), k = this.stretch[i] = Math.max(1, d / (L0 * .985)), A = up.len * s * k, C = lo.len * s * k; D.divideScalar(d); const c = clamp((A * A + d * d - C * C) / (2 * A * d), -1, 1);
      const pole = a1.set(0, -1, 0).addScaledVector(S, sd * .55).addScaledVector(F, -.30).clone(); a2.set(0, 0, -1).applyQuaternion(h.q); pole.addScaledVector(a2, .35); pole.addScaledVector(D, -pole.dot(D)).normalize(); this.elbow[i].copy(sh).addScaledVector(D, A * c).addScaledVector(pole, A * Math.sqrt(1 - c * c));
    });
  }
  steps(p, dt, F, S, fy) {
    const s = this.scale, id = this.m.id, r = this.m.rest, sp = Math.hypot(p.vx || 0, p.vz || 0), dur = clamp(.34 - .035 * sp, .17, .34), up = this.m.bone.LeftUpperLeg.len, lo = this.m.bone.LeftLowerLeg.len, busy = this.feet.some(f => f.t < 1);
    const want = (f, o, lead) => { const w = .115 * s * f.side; o.set(this.hips.x + S.x * w + (p.vx || 0) * lead + F.x * .03, 0, this.hips.z + S.z * w + (p.vz || 0) * lead + F.z * .03); return o; };
    if (!this.settled) { for (const f of this.feet) { want(f, f.p, 0); f.p.y = p.floor(f.p.x, f.p.z, fy); f.yaw = p.yaw; f.t = 1; } this.settled = true; }
    // in a lift the ground goes up and down under a foot that stands still: it goes along
    // on a ladder: one foot on every second rung, toes towards the wall
    const rg = this.rung; if (rg) for (const f of this.feet) { const n = f.side > 0 ? 0 : 1, y = (Math.round((rg.y - rg.y0 - .28) / .58 - n * .5) * 2 + n) * .29 + .28 + rg.y0; a5.set(this.hips.x + rg.x * .20 + S.x * .10 * s * f.side, Math.max(rg.y0, y), this.hips.z + rg.z * .20 + S.z * .10 * s * f.side); f.p.lerp(a5, Math.min(1, dt * 14)); f.t = 1; f.big = 0; f.yaw = Math.atan2(rg.x, rg.z); }
    const cab = ride.y(p.head.x, p.head.z); if (!rg) for (const f of this.feet) if (cab !== null) f.p.y = f.a.y = f.b.y = cab; else if (Math.abs(f.p.y - fy) > .9) { f.p.y = f.b.y = fy; f.t = 1; }
    if (!busy && !rg) { let worst = null, wd = sp > .3 ? .05 : .13 * s; for (const f of this.feet) { want(f, a5, 0); let dy = Math.abs(((p.yaw - f.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); const d = Math.hypot(a5.x - f.p.x, a5.z - f.p.z) + Math.max(0, dy - .45) * .4 + (f === this.lastFoot ? -.04 : 0); if (d > wd) { wd = d; worst = f; } } if (worst) { const f = worst; this.lastFoot = f; f.a.copy(f.p); want(f, f.b, dur * 1.45); f.b.y = p.floor(f.b.x, f.b.z, fy); f.t = 0; f.d = dur; f.ya = f.yaw; f.yb = f.ya + ((p.yaw - f.ya + Math.PI * 3) % (Math.PI * 2)) - Math.PI; f.big = sp; } }
    this.feet.forEach((f, i) => {
      let lift = 0; if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.d); const e = f.t * f.t * (3 - 2 * f.t); f.p.lerpVectors(f.a, f.b, e); f.yaw = lerp(f.ya, f.yb, e); lift = Math.sin(Math.PI * f.t); f.p.y += 0; if (f.t === 1 && this.onStep) this.onStep(f.p, f.big); }
      const far = Math.hypot(f.p.x - this.hips.x, f.p.z - this.hips.z); if (far > .85 * s) { f.p.x = this.hips.x + (f.p.x - this.hips.x) * .85 * s / far; f.p.z = this.hips.z + (f.p.z - this.hips.z) * .85 * s / far; }
      f.lift = lift * clamp(.05 + .035 * (f.big || 0), .05, .2); f.tip = lift * clamp((f.big || 0) * .22, .1, .8); const n = i ? 'Right' : 'Left', hip = a5.copy(r[id[n + 'UpperLeg']]).sub(r[id.Hips]).multiplyScalar(s).applyQuaternion(this.pelvis()).add(this.hips).clone(), an = this.ankle[i].set(f.p.x, f.p.y + r[id.LeftFoot].y * s + f.lift * s + f.tip * .06, f.p.z);
      this.hipJ = this.hipJ || [V(), V()]; this.hipJ[i].copy(hip); const D = an.clone().sub(hip), d = Math.max(.08, D.length()); D.divideScalar(d); const A = up * s, C = lo * s, dd = Math.min(d, (A + C) * .999); if (d > dd) an.copy(hip).addScaledVector(D, dd); const c = clamp((A * A + dd * dd - C * C) / (2 * A * dd), -1, 1), pole = a1.set(Math.sin(f.yaw), .12, Math.cos(f.yaw)).addScaledVector(S, f.side * .22).clone(); pole.addScaledVector(D, -pole.dot(D)).normalize(); this.knee[i].copy(hip).addScaledVector(D, A * c).addScaledVector(pole, A * Math.sqrt(1 - c * c));
      // on one's knees: knees on the ground just in front of the hips, toes tucked under behind
      if (this.kneel > 0) { const k = this.kneel * this.kneel * (3 - 2 * this.kneel), gy = p.floor(hip.x, hip.z, fy), h = Math.max(.1, Math.min(A * .995, hip.y - gy - .085 * s)), fw = Math.sqrt(Math.max(0, A * A - h * h)), kx = a1.set(hip.x + F.x * fw, hip.y - h, hip.z + F.z * fw), ax = a2.set(kx.x - F.x * C * .955, gy + .20 * s, kx.z - F.z * C * .955); this.knee[i].lerp(kx, k); an.lerp(ax, k); f.tip = lerp(f.tip, 1.38, k); f.yaw = lerp(f.yaw, f.yaw + ((p.yaw - f.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, k); if (k > .9) { f.p.set(hip.x, gy, hip.z); f.t = 1; } }
    });
  }
  pelvis() { return this.pq ? this.pq.copy(this.torso) : (this.pq = this.torso.clone()); }

  // key points -> joints -> matrices
  bones() {
    const { P, Q: R, S: K, m } = this, id = m.id, r = m.rest, s = this.scale; K.fill(s);
    const put = (n, p, q) => { const i = id[n]; if (i === undefined) return; P[i].copy(p); R[i].copy(q); }, from = (n, base, bp, q) => { const i = id[n]; if (i === undefined) return; P[i].copy(r[i]).sub(r[id[base]]).multiplyScalar(s).applyQuaternion(q).add(bp); R[i].copy(q); };
    put('Hips', this.hips, this.torso); from('Spine', 'Hips', this.hips, this.torso); from('Chest', 'Hips', this.hips, this.torso); q1.copy(this.torso).slerp(this.headQ, .5); put('Neck', this.neck, q1); put('Head', this.headJ, this.headQ); for (const i of m.head) if (i !== id.Head) { P[i].copy(r[i]).sub(r[id.Head]).multiplyScalar(s).applyQuaternion(this.headQ).add(this.headJ); R[i].copy(this.headQ); }
    ['Left', 'Right'].forEach((n, i) => {
      const bone = (nm, a, b, pole) => { const j = id[nm]; P[j].copy(a); frame(a4.copy(b).sub(a), pole, R[j]).multiply(m.bone[nm].inv); return j; }, w = this.wrist[i], e = this.elbow[i], sh = this.shoulder[i], pl = a5.copy(e).sub(sh).add(a4.copy(e).sub(w)); if (pl.lengthSq() < 1e-6) pl.set(0, -1, 0); const pole = pl.clone();
      from(n + 'Shoulder', 'Neck', this.neck, this.torso); K[bone(n + 'UpperArm', sh, e, pole)] = s; K[bone(n + 'LowerArm', e, w, pole)] = s;
      const hj = id[n + 'Hand'], hq = R[hj].copy(this.handQ[i]).multiply(HAND_AIM).multiply(m[n + 'HandInv']); P[hj].copy(w); const c = this.curl[i];
      // fingers close round the thumb's axis
      a4.copy(Z).applyQuaternion(hq); q2.setFromAxisAngle(a4, (i ? 1 : -1) * c * 1.35); let j = id[n + 'Fingers']; P[j].copy(r[j]).sub(r[hj]).multiplyScalar(s).applyQuaternion(hq).add(w); R[j].copy(q2).multiply(hq); j = id[n + 'Index']; if (j !== undefined) { q2.setFromAxisAngle(a4, (i ? 1 : -1) * this.point[i] * 1.35); P[j].copy(r[j]).sub(r[hj]).multiplyScalar(s).applyQuaternion(hq).add(w); R[j].copy(q2).multiply(hq); } j = id[n + 'Thumb']; P[j].copy(r[j]).sub(r[hj]).multiplyScalar(s).applyQuaternion(hq).add(w); a4.copy(m[n + 'F']).applyQuaternion(hq); q2.setFromAxisAngle(a4, (i ? -1 : 1) * this.thumbC[i] * .55); R[j].copy(q2).multiply(hq);
      const f = this.feet[i], kn = this.knee[i], an = this.ankle[i], hip = this.hipJ[i], kp = a5.copy(kn).sub(hip).add(a4.copy(kn).sub(an)); if (kp.lengthSq() < 1e-6) kp.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)); const kq = kp.clone(); bone(n + 'UpperLeg', hip, kn, kq); bone(n + 'LowerLeg', kn, an, kq);
      const fq = this.footQ && this.dead ? this.footQ[i] : q2.setFromAxisAngle(Y, f.yaw + f.side * .12).multiply(q3.setFromAxisAngle(X, f.tip || 0)); from2(this, n + 'Foot', an, fq); from2(this, n + 'Toes', a4.copy(r[id[n + 'Toes']]).sub(r[id[n + 'Foot']]).multiplyScalar(s).applyQuaternion(fq).add(an), fq);
    });
    if (id.Bag !== undefined) from('Bag', 'Hips', this.hips, this.torso);
    m.hose.forEach((j, k) => { const t = [0, .34, .68, 1][k]; a4.copy(r[j]).sub(r[id.Head]).multiplyScalar(s).applyQuaternion(this.headQ).add(this.headJ); a5.copy(r[j]).sub(r[id.Hips]).multiplyScalar(s).applyQuaternion(this.torso).add(this.hips); P[j].lerpVectors(a4, a5, t); R[j].copy(this.headQ).slerp(this.torso, t); });
    // what has been cut off shrinks to a point at the end of what is left
    for (const i of [0, 1]) { const l = this.cut[i]; if (!l) continue; const n = i ? 'Right' : 'Left', at = l === 1 ? this.wrist[i] : l === 2 ? this.elbow[i] : a4.copy(this.shoulder[i]).lerp(this.elbow[i], SHORT); for (const p of lost(l)) { const j = id[n + p]; if (j === undefined) continue; P[j].copy(at); K[j] = .0001; } }
    this.write(); if (this.binMesh) stumps(this);
  }
  // the fingers' own joints, from the hand's: each joint turns a little further than the one before it (see fingers() at the top)
  fingers() {
    const m = this.m, H = m.hand, r = m.rest, R = this.Q, P = this.P, o = H.rest, HB = this.HB;
    H.sides.forEach((S, i) => { const q0 = R[S.H], p0 = P[S.H], k = this.cut[i] ? 0 : this.S[S.H], ax = a5.copy(S.z).multiplyScalar(S.sg);
      const run = (js, axis, angles) => { let p = a1.copy(o[js[0]]).sub(r[S.H]).multiplyScalar(k).applyQuaternion(q0).add(p0), sum = 0; for (let n = 0; n < 3; n++) { sum += angles[n]; q2.setFromAxisAngle(axis, sum); q3.copy(q0).multiply(q2); writeMat(HB, js[n] * 16, q3, p, o[js[n]], k); if (n < 2) p = a2.copy(o[js[n + 1]]).sub(o[js[n]]).multiplyScalar(k).applyQuaternion(q3).add(p); p = a1.copy(p); } };
      S.fingers.forEach((js, f) => { const c = f === 0 ? this.point[i] : this.curl[i]; run(js, ax, [c * 1.15, c * 1.3, c * .9]); });
      const b = this.thumbC[i]; run(S.thumb, S.tb, [.15 + b * .75, b * .7, b * .6]); });
  }
  write() {
    const { P, Q: R, S: K, B, m } = this, r = m.rest;
    for (let j = 0; j < m.J; j++) {
      const q = R[j], x = q.x, y = q.y, z = q.z, w = q.w, k = this.self && m.head.includes(j) ? .0001 : m.hand && m.hand.hide.includes(j) ? 0 : K[j], p = P[j], o = r[j], i = j * 16, xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
      const e0 = (1 - 2 * (yy + zz)) * k, e1 = 2 * (xy + wz) * k, e2 = 2 * (xz - wy) * k, e4 = 2 * (xy - wz) * k, e5 = (1 - 2 * (xx + zz)) * k, e6 = 2 * (yz + wx) * k, e8 = 2 * (xz + wy) * k, e9 = 2 * (yz - wx) * k, e10 = (1 - 2 * (xx + yy)) * k;
      B[i] = e0; B[i + 1] = e1; B[i + 2] = e2; B[i + 3] = 0; B[i + 4] = e4; B[i + 5] = e5; B[i + 6] = e6; B[i + 7] = 0; B[i + 8] = e8; B[i + 9] = e9; B[i + 10] = e10; B[i + 11] = 0; B[i + 12] = p.x - (e0 * o.x + e4 * o.y + e8 * o.z); B[i + 13] = p.y - (e1 * o.x + e5 * o.y + e9 * o.z); B[i + 14] = p.z - (e2 * o.x + e6 * o.y + e10 * o.z); B[i + 15] = 1;
    }
    // a bone that gets longer or shorter keeps its thickness: the upper arm that is left when a whole arm is off, and both parts of an arm that has to reach further than it can
    const long = (n, to, k) => { const j = m.id[n], o = r[j], a = a4.copy(r[m.id[to]]).sub(o).normalize(), d = k * a.dot(o); m1.set(1 + k * a.x * a.x, k * a.x * a.y, k * a.x * a.z, -d * a.x, k * a.x * a.y, 1 + k * a.y * a.y, k * a.y * a.z, -d * a.y, k * a.x * a.z, k * a.y * a.z, 1 + k * a.z * a.z, -d * a.z, 0, 0, 0, 1); m2.fromArray(B, j * 16).multiply(m1).toArray(B, j * 16); };
    for (const i of [0, 1]) { const n = i ? 'Right' : 'Left', k = this.stretch[i] - 1; if (this.cut[i] === 3) long(n + 'UpperArm', n + 'LowerArm', SHORT - 1); else if (k > .002) { long(n + 'UpperArm', n + 'LowerArm', k); if (this.cut[i] < 2) long(n + 'LowerArm', n + 'Hand', k); } }
    if (this.HB) this.fingers();
    for (const g of this.gear) { g.obj.matrix.fromArray(B, g.j * 16).multiply(g.local); g.obj.matrixWorldNeedsUpdate = true; }
    this.sphere.center.copy(this.hips); this.sphere.radius = 1.35 * this.scale;
  }
  // a place in the world -> the same spot on the resting model, so marks stay on the skin
  toSkin(j, p, out) { return out.copy(p).applyMatrix4(m1.fromArray(this.B, j * 16).invert()); }
  fromSkin(j, p, out) { return out.copy(p).applyMatrix4(m1.fromArray(this.B, j * 16)); }

  // ---------- what a bullet can hit: [part, joint, a, b, radius] ----------
  shapes() {
    if (!this.hipJ) return [];                                                            // he has only just been made and has not stood up yet
    const id = this.m.id, s = this.scale, h = this.hs || (this.hs = { head: V(), top: V(), low: V(), list: null }); h.head.set(0, .115, .015).multiplyScalar(s).applyQuaternion(this.headQ).add(this.headJ); h.top.copy(this.neck).lerp(this.hips, .12); h.low.copy(this.hips);
    return h.list || (h.list = [['head', id.Head, h.head, h.head, .150], ['body', id.Chest, h.top, h.low, .185], ...[0, 1].flatMap(i => { const n = i ? 'Right' : 'Left'; return [['leg', id[n + 'UpperLeg'], this.hipJ[i], this.knee[i], .10], ['leg', id[n + 'LowerLeg'], this.knee[i], this.ankle[i], .08], ['arm', id[n + 'UpperArm'], this.shoulder[i], this.elbow[i], .065, i, 3], ['arm', id[n + 'LowerArm'], this.elbow[i], this.wrist[i], .058, i, 2]]; })]);
  }
  hit(o, d, max) { let best = null, bt = max; if (raySeg(o, d, this.neck, this.ankle[0], this.ankle[1]) > 1.3) return null; for (const h of this.shapes()) { if (h[6] && this.cut[h[5]] >= h[6]) continue; const t = rayCapsule(o, d, h[2], h[3], h[4] * this.scale); if (t >= 0 && t < bt) { bt = t; best = h; } } return best && { t: bt, part: best[0], joint: best[1] }; }
  // the shape nearest a point, and how deep the point is inside it
  // but: leave this arm out (0 left, 1 right)
  touch(p, reach = 0, but = -1) { let best = null, bd = reach; for (const h of this.shapes()) { if (h[6] && (this.cut[h[5]] >= h[6] || h[5] === but)) continue; const d = pointSeg(p, h[2], h[3]) - h[4] * this.scale; if (d < bd) { bd = d; best = h; } } return best && { d: bd, part: best[0], joint: best[1], a: best[2], b: best[3], r: best[4] * this.scale }; }

  // a bullet's push on somebody who is still standing
  flinch(dir, part, k = 1) { if (this.dead) return; this.joltV.addScaledVector(dir, (part === 'head' ? .5 : 1.1) * k); if (part === 'head') this.nodV.addScaledVector(dir, 1.5 * k); }

  // ---------- ragdoll: fifteen heavy points tied together, with gravity, floors, walls and hands pulling on them ----------
  // dice: the same in everybody's game, so that the body ends up in the same place for all
  fall(push, world, dice = Math.random) {
    if (this.dead) return; this.dead = true; const r1 = () => dice() - .5; const pts = this.rag = {}, add = (n, p, r, w) => { pts[n] = { n, p: p.clone(), o: p.clone(), r, w }; }; const hip = this.hipJ, s = this.scale;
    add('head', a4.set(0, .12, .02).multiplyScalar(s).applyQuaternion(this.headQ).add(this.headJ), .13, .9); add('neck', this.neck, .09, .6); add('hips', this.hips, .13, .5); [0, 1].forEach(i => { add('sh' + i, this.shoulder[i], .07, .8); add('el' + i, this.elbow[i], .05, 1.4); add('wr' + i, this.wrist[i], .045, 1.7); add('hp' + i, hip[i], .10, .6); add('kn' + i, this.knee[i], .07, 1); add('an' + i, this.ankle[i], .07, 1.2); });
    const v = push || V(); for (const n in pts) { const k = n === 'head' || n === 'neck' || n.startsWith('sh') ? 1 : n === 'hips' || n.startsWith('hp') ? .5 : .25; pts[n].o.addScaledVector(v, -k / 72).add(a4.set(r1(), 0, r1()).multiplyScalar(k / 72)); }
    // sticks keep their length; props only stop two points folding through each other
    const L = (a, b, k = 1) => [pts[a], pts[b], pts[a].p.distanceTo(pts[b].p), k, 0]; this.links = [L('head', 'neck'), L('neck', 'hips'), L('neck', 'sh0'), L('neck', 'sh1'), L('sh0', 'sh1'), L('sh0', 'hips'), L('sh1', 'hips'), L('hips', 'hp0'), L('hips', 'hp1'), L('hp0', 'hp1'), L('neck', 'hp0'), L('neck', 'hp1'), L('sh0', 'el0'), L('el0', 'wr0'), L('sh1', 'el1'), L('el1', 'wr1'), L('hp0', 'kn0'), L('kn0', 'an0'), L('hp1', 'kn1'), L('kn1', 'an1')];
    for (const [a, b, d] of [['wr0', 'sh0', .16], ['wr1', 'sh1', .16], ['an0', 'hp0', .34], ['an1', 'hp1', .34], ['head', 'hips', .47], ['head', 'sh0', .19], ['head', 'sh1', .19], ['kn0', 'kn1', .13], ['an0', 'an1', .13], ['kn0', 'neck', .35], ['kn1', 'neck', .35], ['wr0', 'hips', .18], ['wr1', 'hips', .18], ['el0', 'hips', .20], ['el1', 'hips', .20]]) this.links.push([pts[a], pts[b], 0, 1, d * s]);
    this.footQ = [Q(), Q()]; this.ragT = 0; this.calm = 0; this.still = false; this.world = world; this.headRel = this.torso.clone().invert().multiply(this.headQ); this.handRel = [0, 1].map(i => { const j = this.m.id[(i ? 'Right' : 'Left') + 'LowerArm']; return this.Q[j].clone().invert().multiply(this.handQ[i]); }); this.acc = 0; this.pull = []; this.air = 1;
  }
  // shove the points near a spot, for bullets hitting a limp body
  shove(p, dir, k = 3) { if (!this.rag) return; this.calm = 0; for (const n in this.rag) { const q = this.rag[n], d = q.p.distanceTo(p); if (d < .45) q.o.addScaledVector(dir, -k * (1 - d / .45) * q.w / 72); } }
  // take hold of the nearest point; the returned handle follows a hand until it is let go
  grab(p, reach = .24) { if (!this.rag) return null; let best = null, bd = reach; for (const n in this.rag) { const d = this.rag[n].p.distanceTo(p) - this.rag[n].r; if (d < bd) { bd = d; best = this.rag[n]; } } if (!best) return null; const h = { q: best, at: p.clone(), av: this, off: best.p.clone().sub(p) }; this.pull.push(h); this.calm = 0; return h; }
  letGo(h) { this.pull = this.pull.filter(x => x !== h); this.calm = 0; }
  solve(h) {
    const pts = this.rag, W = this.world; let move = 0;
    for (const n in pts) {
      const q = pts[n]; a4.copy(q.p).sub(q.o); const v = a4.length(); if (v > .16) a4.multiplyScalar(.16 / v); q.o.copy(q.p); q.p.addScaledVector(a4, .988); q.p.y -= 9.8 * h * h;
      // walls and cover: only look when the point has got into a spot nobody can stand on
      if (!(W.at(q.p.x, q.p.z, q.p.y) >= 0)) { a5.copy(q.p).sub(q.o); const l = a5.length(); if (l > 1e-5) { a5.divideScalar(l); const t = W.ray(q.o, a5, l + q.r); if (t < l + q.r) { const nn = W.tree.normal(a1, a5.x, a5.y, a5.z), dep = (l + q.r - t) * Math.max(.15, -a5.dot(nn)); q.p.addScaledVector(nn, dep); a2.copy(q.p).sub(q.o); a2.addScaledVector(nn, -a2.dot(nn)); q.o.copy(q.p).addScaledVector(a2, -.6); } } }
      const fl = this.ground(q); if (q.p.y < fl) { q.p.y = fl; q.o.x = lerp(q.o.x, q.p.x, .42); q.o.z = lerp(q.o.z, q.p.z, .42); q.o.y = Math.min(q.o.y + (q.p.y - q.o.y) * .8, q.p.y + .004); if (this.air && this.onThud && a4.y < -.012 && (n === 'hips' || n === 'neck' || n === 'head')) { this.air = 0; this.onThud(q.p); } }
      move = Math.max(move, v);
    }
    for (let it = 0; it < 7; it++) { for (const c of this.pull) { a4.copy(c.at).add(c.off); c.q.p.lerp(a4, .75); } for (const [a, b, len, k, min] of this.links) { a4.copy(b.p).sub(a.p); const d = a4.length() || 1e-6; if (min ? d < min : true) { const e = (d - (min || len)) / d * k / (a.w + b.w); a.p.addScaledVector(a4, e * a.w); b.p.addScaledVector(a4, -e * b.w); } } }
    for (const n in pts) { const q = pts[n], fl = this.ground(q); if (q.p.y < fl) q.p.y = fl; } return move;
  }
  // height of whatever is under a point: the floor, or the top of the thing it has landed on
  ground(q) { const h = this.world.at(q.p.x, q.p.z, q.p.y); if (h >= 0) return h + q.r; if (q.gx !== undefined && Math.abs(q.gx - q.p.x) + Math.abs(q.gz - q.p.z) < .06) return q.gh; a1.set(q.p.x, Math.max(q.p.y, q.o.y) + .12, q.p.z); a2.set(0, -1, 0); const t = this.world.ray(a1, a2, 4); q.gx = q.p.x; q.gz = q.p.z; return (q.gh = (t < 4 ? a1.y - t : 0) + q.r); }
  limp(dt) {
    const pts = this.rag; this.ragT += dt; const rest = this.calm >= .7 && !this.pull.length; if (rest && this.still) return; this.still = rest; if (this.calm < .7 || this.pull.length) { this.acc = Math.min(.045, this.acc + dt); while (this.acc >= 1 / 72) { this.acc -= 1 / 72; const m = this.solve(1 / 72); this.calm = m < .0028 && this.ragT > .8 ? this.calm + 1 / 72 : 0; } }
    this.neck.copy(pts.neck.p); this.hips.copy(pts.hips.p); a5.copy(pts.sh0.p).sub(pts.sh1.p); const up = a4.copy(this.neck).sub(this.hips).clone(), F = V().crossVectors(a5, up); frame(up, F, q3); this.torso.copy(q3).multiply(SPINE_INV); a5.copy(pts.head.p).sub(this.neck); q1.copy(this.torso).multiply(this.headRel); a4.set(0, 1, 0).applyQuaternion(q1); q2.setFromUnitVectors(a4, a5.normalize()); this.headQ.copy(q2).multiply(q1); this.headJ.copy(pts.head.p).add(a4.set(0, -.12, -.02).multiplyScalar(this.scale).applyQuaternion(this.headQ));
    [0, 1].forEach(i => { this.shoulder[i].copy(pts['sh' + i].p); this.elbow[i].copy(pts['el' + i].p); this.wrist[i].copy(pts['wr' + i].p); this.hipJ[i].copy(pts['hp' + i].p); this.knee[i].copy(pts['kn' + i].p); this.ankle[i].copy(pts['an' + i].p); this.stretch[i] = 1; this.curl[i] = lerp(this.curl[i], .35, Math.min(1, dt * 4)); this.point[i] = this.thumbC[i] = this.curl[i]; });
    this.bones(); [0, 1].forEach(i => { const n = i ? 'Right' : 'Left'; this.handQ[i].copy(this.Q[this.m.id[n + 'LowerArm']]).multiply(this.handRel[i]); this.footQ[i].copy(this.Q[this.m.id[n + 'LowerLeg']]); }); }
  stand() { this.dead = false; this.rag = null; this.settled = false; this.kneel = 0; this.still = false; this.marks = []; this.cut[0] = this.cut[1] = 0; this.spurt = null; this.jolt.set(0, 0, 0); this.joltV.set(0, 0, 0); this.nod.set(0, 0, 0); this.nodV.set(0, 0, 0); }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o.material) o.material.dispose(); }); }
}
const SPINE_INV = frame(Y, Z, Q()).invert();
const from2 = (A, n, p, q) => { const i = A.m.id[n]; A.P[i].copy(p); A.Q[i].copy(q); };

// ---------- small bits of geometry ----------
const g1 = V(), g2 = V(), g3 = V();
export function pointSeg(p, a, b) { g1.copy(b).sub(a); const l = g1.lengthSq(), t = l < 1e-9 ? 0 : clamp(g2.copy(p).sub(a).dot(g1) / l, 0, 1); return g2.copy(a).addScaledVector(g1, t).distanceTo(p); }
function raySeg(o, d, ...pts) { let m = 1e9; for (const p of pts) { const t = Math.max(0, g1.copy(p).sub(o).dot(d)); m = Math.min(m, g2.copy(o).addScaledVector(d, t).distanceTo(p)); } return m; }
// distance along a ray to a capsule, or -1
export function rayCapsule(o, d, a, b, r) {
  const ba = g1.copy(b).sub(a), oa = g2.copy(o).sub(a), bb = ba.dot(ba), oo = oa.dot(oa); if (bb < 1e-9) { const h = oa.dot(d), c = oo - r * r, q = h * h - c; if (q < 0) return -1; const t = -h - Math.sqrt(q); return t >= 0 ? t : c < 0 ? 0 : -1; }
  const bd = ba.dot(d), bo = ba.dot(oa), rd = d.dot(oa), A = bb - bd * bd, B = bb * rd - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C;
  if (A > 1e-9 && h >= 0) { const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd; if (y > 0 && y < bb && t >= 0) return t; }
  let best = -1; for (const c of [a, b]) { g3.copy(o).sub(c); const e = g3.dot(d), f = g3.lengthSq() - r * r, q = e * e - f; if (q < 0) continue; const t = -e - Math.sqrt(q); if (t >= 0 && (best < 0 || t < best)) best = t; else if (f < 0) best = 0; } return best;
}
