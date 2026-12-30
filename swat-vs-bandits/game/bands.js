// ARMBANDS: in the modes where nobody belongs to a side, everybody wears a colour of his own round both upper arms, so you can tell people apart
// ("red shot blue!"). The same colours stand for them on the display (hud.js).
import * as THREE from 'three';
import { material, mulberry, pick } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ROUND = 9, HALF = .052;            // how many sides a band has; half its height

export const COLOURS = [[214, 44, 34], [44, 96, 214], [238, 202, 40], [46, 158, 66], [238, 124, 28], [140, 66, 186], [232, 228, 210], [240, 122, 178], [52, 196, 206], [132, 82, 40], [168, 220, 62], [92, 98, 104],
  [30, 44, 124], [122, 20, 38], [122, 124, 36], [18, 114, 104], [190, 160, 240], [250, 190, 140], [150, 240, 190], [236, 40, 170]];                  // the last eight only when more than twelve take part
// one that nobody wears yet. taken: is this one gone?
export const colour = taken => { const l = COLOURS.map((_, i) => i).filter(i => !taken(i)), a = l.filter(i => i < 12); return a.length ? pick(a) : l.length ? pick(l) : 0; };
export const INK = COLOURS.map(c => { const k = Math.max(1, 150 / Math.max(...c)); return c.map(v => Math.min(1, v * k / 235)); });                      // for the display

// cloth in one of the colours: faded, dirty at the edges, with a seam
const cloths = new Map();
function cloth(k) {
  if (cloths.has(k)) return cloths.get(k);
  const w = 32, h = 8, D = new Uint8Array(w * h * 4), R = mulberry(k * 77 + 5), c = COLOURS[k];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = .80 + R() * .24; if (y === 0 || y === h - 1) m *= .58; else if (y === 1 || y === h - 2) m *= x % 2 ? .78 : .96; if (R() < .07) m *= .62; if (x % 16 === 3) m *= .74;
    const o = (y * w + x) * 4; for (let i = 0; i < 3; i++) D[o + i] = Math.min(255, c[i] * m); D[o + 3] = 255; }
  const t = new THREE.DataTexture(D, w, h); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; cloths.set(k, t); return t; }

// the band itself lies on the sleeve: from outside, feel for the surface all round the arm. One piece for both arms, it bends with the body
const shapes = new Map();
function shape(m) {
  if (shapes.has(m)) return shapes.get(m);
  const body = m.meshes.find(q => q.name === 'Body').geo, A = body.attributes.position, I = body.index.array, P = [], N = [], U = [], J = [], W = [], F = [], ray = new THREE.Ray(), hit = V();
  for (const side of ['Left', 'Right']) {
    const j = m.id[side + 'UpperArm'], a = m.rest[j], b = m.rest[m.id[side + 'LowerArm']], u = V().copy(b).sub(a), L = u.length(); u.divideScalar(L);
    const e = V(0, 0, 1).addScaledVector(u, -u.z).normalize(), f = V().crossVectors(u, e), mid = V().copy(a).addScaledVector(u, L * .60), tri = [];
    for (let i = 0; i < I.length; i += 3) { const t = [0, 1, 2].map(k => V().fromBufferAttribute(A, I[i + k])); if (t.some(p => p.distanceTo(mid) < .19)) tri.push(t); }
    const reach = (x, n) => { ray.origin.copy(mid).addScaledVector(u, x).addScaledVector(n, .15); ray.direction.copy(n).negate(); let d = .15; for (const t of tri) if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) d = Math.min(d, hit.distanceTo(ray.origin)); return Math.max(.030, .15 - d); };
    const start = P.length / 3, rim = [];
    for (let i = 0; i <= ROUND; i++) { const t = (i % ROUND) / ROUND * Math.PI * 2, n = V().copy(e).multiplyScalar(Math.cos(t)).addScaledVector(f, Math.sin(t)), r = Math.max(reach(-HALF, n), reach(0, n), reach(HALF, n)) + .0075; rim.push([n, r]); }
    rim.forEach(([n, r], i) => { for (const s of [-1, 1]) { const p = V().copy(mid).addScaledVector(u, s * HALF).addScaledVector(n, r); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(i / ROUND * 2, s < 0 ? .02 : .98); J.push(j, 0, 0, 0); W.push(1, 0, 0, 0); } });
    // two small rims, so it looks thick
    for (const s of [-1, 1]) rim.forEach(([n, r], i) => { for (const k of [r, r - .02]) { const p = V().copy(mid).addScaledVector(u, s * HALF).addScaledVector(n, k); P.push(p.x, p.y, p.z); N.push(u.x * s, u.y * s, u.z * s); U.push(i / ROUND * 2, .06); J.push(j, 0, 0, 0); W.push(1, 0, 0, 0); } });
    const n = (ROUND + 1) * 2; for (let i = 0; i < ROUND; i++) { const o = start + i * 2; F.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); const x = start + n + i * 2, y = x + n; F.push(x, x + 1, x + 2, x + 1, x + 3, x + 2, y, y + 2, y + 1, y + 1, y + 2, y + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const j = new THREE.Uint8BufferAttribute(J, 4); j.gpuType = THREE.IntType; g.setAttribute('joint', j); g.setAttribute('weight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(F); shapes.set(m, g); return g; }

// put a colour on a body, or take it off again (-1)
export function band(av, k) {
  if (!av || (av.tint ?? -1) === k) return;
  av.tint = k;
  if (k < 0) { if (av.band) av.band.visible = false; return; }
  if (!av.band) {
    const src = shape(av.m), g = new THREE.BufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.setIndex(src.index); g.boundingSphere = av.sphere;
    const o = av.band = new THREE.Mesh(g, material(cloth(k), { joints: av.m.J })); o.material.uniforms.amb.value = av.amb; o.material.uniforms.B.value = av.B; o.matrixAutoUpdate = false; o.frustumCulled = !av.self; av.group.add(o); }
  av.band.material.uniforms.map.value = cloth(k);
  av.band.visible = true; }
