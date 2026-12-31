// NAME TAPES: every real player has his name on the right side of his chest, in the same pixel letters as the signs. Computer players have none.
// The SWAT wear a black tape with light letters, the bandits a strip of grey duct tape written on with a marker, stuck on a little crooked.
// Staff stand out on either side: the owner's tape is gold with black letters, a mod's is blue with white letters (staff.js).
// The tape lies on the vest: from in front, feel for the surface at every corner, so that it bends with the chest and moves with it.
import * as THREE from 'three';
import { material } from './look.js';
import { SMALL, width, write } from './letters.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// where it sits, in the pose the models were made in (they all share one skeleton): on the wearer's right, above the pouches and beside the bandit's hose
const X0 = -.139, X1 = -.011, Y0 = 1.372, Y1 = 1.398, NX = 16, NY = 3, OFF = .0045, TW = 64, TH = 13;

const shapes = new Map(), NEAR = []; for (const dx of [-.009, -.0045, 0, .0045, .009]) for (const dy of [-.007, 0, .007]) NEAR.push([dx, dy]);
function shape(m) {
  if (shapes.has(m)) return shapes.get(m);
  const g = m.whole, A = g.attributes.position, I = g.index.array, tri = [], c = V((X0 + X1) / 2, (Y0 + Y1) / 2, .1);
  for (let i = 0; i < I.length; i += 3) { const t = [0, 1, 2].map(k => V().fromBufferAttribute(A, I[i + k])); if (t.some(p => Math.abs(p.x - c.x) < .14 && Math.abs(p.y - c.y) < .1 && p.z > -.05)) tri.push(t); }
  const ray = new THREE.Ray(), hit = V(), front = (x, y) => { let z = -1; for (const [dx, dy] of NEAR) { ray.origin.set(x + dx, y + dy, .5); ray.direction.set(0, 0, -1); for (const t of tri) if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) z = Math.max(z, hit.z); } return z < 0 ? .15 : z; };
  const P = [], U = [], J = [], W = [], F = [], j = m.id.Chest, tilt = m.team === 1 ? .05 : 0, cs = Math.cos(tilt), sn = Math.sin(tilt);
  for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const u = (X1 - X0) * (a / NX - .5), v = (Y1 - Y0) * (b / NY - .5), x = c.x + u * cs - v * sn, y = c.y + u * sn + v * cs; P.push(x, y, front(x, y) + OFF); U.push(a / NX, b / NY); J.push(j, 0, 0, 0); W.push(1, 0, 0, 0); }
  for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) { const o = b * (NX + 1) + a, n = NX + 1; F.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const ji = new THREE.Uint8BufferAttribute(J, 4); ji.gpuType = THREE.IntType; s.setAttribute('joint', ji); s.setAttribute('weight', new THREE.Float32BufferAttribute(W, 4)); s.setIndex(F); s.computeVertexNormals(); shapes.set(m, s); return s; }

// the tape with the name on it, one picture for each name and side
const pics = new Map();
const STAFF = { owner: [[214, 160, 34], [20, 16, 8]], mod: [[36, 92, 196], [236, 240, 250]] };
export function picture(name, side, role) {
  const key = side + (role || '') + name; if (pics.has(key)) return pics.get(key);
  const D = new Uint8Array(TW * TH * 4), duct = side === 1, own = STAFF[role], cloth = own ? own[0] : duct ? [150, 150, 142] : [22, 24, 26], ink = own ? own[1] : duct ? [18, 18, 22] : [222, 218, 196];
  let s = 0; for (const ch of name) s = s * 31 + ch.charCodeAt(0) | 0; const R = () => { s = s * 1103515245 + 12345 | 0; return (s >>> 16 & 32767) / 32767; };
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    let k = .88 + R() * .16; const edge = y === 0 || y === TH - 1 || x === 0 || x === TW - 1; if (edge) k *= duct ? .8 : 1.35; if (duct && (x + y * 3) % 11 === 0) k *= 1.08;
    const o = (y * TW + x) * 4; for (let i = 0; i < 3; i++) D[o + i] = Math.min(255, cloth[i] * k); D[o + 3] = 255; }
  // the letters: written into a mask, then coloured in
  const M = new Uint8Array(TW * TH * 4), w = width(name, SMALL); write(M, TW, TH, name, Math.max(1, Math.round((TW - w) / 2)), 3, SMALL);
  for (let i = 0; i < TW * TH; i++) if (M[i * 4]) { const k = duct ? .85 + R() * .3 : .92 + R() * .1; for (let c = 0; c < 3; c++) D[i * 4 + c] = Math.min(255, ink[c] * k); }
  const t = new THREE.DataTexture(D, TW, TH); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  if (pics.size > 80) { const [k0, t0] = pics.entries().next().value; pics.delete(k0); t0.dispose(); }
  pics.set(key, t); return t; }

// put a name on a body, or take it off again (null)
export function tape(av, name, role) {
  if (!av) return; name = name || null; role = STAFF[role] ? role : ''; const side = av.m.team === 1 ? 1 : 0, key = name && side + role + name;
  if ((av.tapeKey ?? null) === key) return; av.tapeKey = key;
  if (!name || av.m.team > 1) { if (av.tape) av.tape.visible = false; return; }
  if (!av.tape) {
    const src = shape(av.m), g = new THREE.BufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.setIndex(src.index); g.boundingSphere = av.sphere;
    const o = av.tape = new THREE.Mesh(g, material(picture(name, side, role), { joints: av.m.J })); o.material.uniforms.amb.value = av.amb; o.material.uniforms.B.value = av.B; o.matrixAutoUpdate = false; o.frustumCulled = !av.self; o.name = 'Tape';
    av.group.add(o); }
  av.tape.material.uniforms.map.value = picture(name, side, role); av.tape.visible = true; }
