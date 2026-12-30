// How everything is drawn: the city, the characters and the guns share one look (chunky textures, baked light, one low sun, haze).
import * as THREE from 'three';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = l => l[Math.floor(Math.random() * l.length)];
// dice that fall the same way in everybody's game, as long as they start with the same number
export const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- read a .glb the way a game engine would ----------
export async function loadGLB(url, onBytes) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status);
  let raw; const len = +res.headers.get('content-length') || 0;
  if (res.body && onBytes) { const rd = res.body.getReader(), bits = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; onBytes(value.length, len); } raw = new Uint8Array(n); let o = 0; for (const b of bits) { raw.set(b, o); o += b.length; } }
  else raw = new Uint8Array(await res.arrayBuffer());
  const dv = new DataView(raw.buffer, raw.byteOffset); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a GLB: ' + url);
  const jl = dv.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(raw.subarray(20, 20 + jl))), bin = raw.byteOffset + 28 + jl;
  // extras.s: the numbers were made small to save space, times s they are what they were
  const arr = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type] * a.count, T = { 5126: Float32Array, 5123: Uint16Array, 5122: Int16Array, 5121: Uint8Array, 5120: Int8Array }[a.componentType], l = new T(raw.buffer.slice(bin + v.byteOffset, bin + v.byteOffset + n * T.BYTES_PER_ELEMENT)); return a.extras && a.extras.s ? Float32Array.from(l, x => x * a.extras.s) : l; };
  const parent = g.nodes.map(() => -1); g.nodes.forEach((n, i) => (n.children || []).forEach(c => { parent[c] = i; }));
  const world = [], visit = (i, m) => { const n = g.nodes[i], l = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(1, 1, 1)); world[i] = m ? m.clone().multiply(l) : l; (n.children || []).forEach(c => visit(c, world[i])); };
  g.scenes[0].nodes.forEach(i => visit(i, null));
  const image = async i => { const v = g.bufferViews[g.images[i].bufferView]; return createImageBitmap(new Blob([raw.subarray(28 + jl + v.byteOffset, 28 + jl + v.byteOffset + v.byteLength)], { type: g.images[i].mimeType }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  return { g, arr, parent, world, image, find: name => g.nodes.findIndex(n => n.name === name) };
}
export function pixelTexture(img, repeat) {
  const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
// Several versions of the same picture lie one below the other (then, for cut-outs, their shapes in black and white). They become the layers of one texture.
// tiles: a texture for walls and floors, where every tile gets a version of its own; otherwise the corners of the model say which version it is
export function layered(img, n, tiles, shapes) {
  const w = img.width, h = img.height / n / (shapes ? 2 : 1), cv = document.createElement('canvas'); cv.width = w; cv.height = img.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const D = x.getImageData(0, 0, w, img.height).data, P = new Uint8Array(D.buffer, 0, w * h * n * 4); if (shapes) for (let i = 3, k = w * h * n * 4; i < P.length; i += 4) P[i] = D[k + i - 3];
  const t = new THREE.DataArrayTexture(P, w, h, n); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = tiles ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.tiles = tiles ? n : 0; t.needsUpdate = true; if (img.close) img.close(); return t;
}
// reading a texture, with or without versions. Neighbouring tiles never get the same one
const PEEK = `
#ifdef ARR
precision highp sampler2DArray; uniform sampler2DArray map; float dice(float k){ return fract(sin(k*12.9898 + 4.1)*43758.5453); }
#ifdef TILES
vec4 peek(vec2 v){ vec2 c = floor(v), o = mod(c, 2.); const float K = TILES*.5; return texture(map, vec3(v, mod(floor(dice(c.x)*K) + floor(dice(c.y + 37.)*K) + (o.x + o.y)*K, TILES))); }
#else
vec4 peek(vec2 v){ float l = floor(v.x); return texture(map, vec3(v.x - l, v.y, l)); }
#endif
#else
uniform sampler2D map;
vec4 peek(vec2 v){ return texture(map, v); }
#endif
`, kindOf = map => map && map.isDataArrayTexture ? { ARR: 1, ...(map.tiles ? { TILES: map.tiles.toFixed(1) } : {}) } : {};
export function geometryOf(glb, mesh) {
  const p = glb.g.meshes[mesh].primitives[0], a = p.attributes, b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(glb.arr(a.POSITION), 3)); b.setAttribute('normal', new THREE.BufferAttribute(glb.arr(a.NORMAL), 3)); b.setAttribute('uv', new THREE.BufferAttribute(glb.arr(a.TEXCOORD_0), 2)); b.setIndex(new THREE.BufferAttribute(glb.arr(p.indices), 1));
  if (a.JOINTS_0 !== undefined) { const j = new THREE.Uint8BufferAttribute(glb.arr(a.JOINTS_0), 4); j.gpuType = THREE.IntType; b.setAttribute('joint', j); b.setAttribute('weight', new THREE.BufferAttribute(glb.arr(a.WEIGHTS_0), 4)); }
  b.computeBoundingBox(); b.computeBoundingSphere(); return b;
}

// ---------- shared by every material ----------
export const HAZE = new THREE.Vector3(.60, .595, .435);
export const look = {
  LP: { value: new THREE.Matrix4() }, sh: { value: null }, L: { value: new THREE.Vector3(.52, .66, .40).normalize() }, haze: { value: HAZE }, expo: { value: 1.6 }, far: { value: 115 }, sun: { value: 1 },
  la: { value: new THREE.Vector4(0, -99, 0, 0) }, lac: { value: new THREE.Vector3(1, .7, .35) }, lb: { value: new THREE.Vector4(0, -99, 0, 0) }, lbc: { value: new THREE.Vector3(1, .7, .35) }
};
export const GRADE = `vec3 grade(vec3 c){ float y = dot(c, vec3(.25,.6,.15)), w = clamp(y/.55, 0., 1.); c *= mix(vec3(.86,1.05,.98), vec3(1.10,1.02,.84), w); return sqrt(max(c, 0.))*1.0529; }`;
const LIGHT = `
uniform mat4 LP; uniform vec3 L, lac, lbc; uniform vec4 la, lb; uniform float far, sun;
vec3 near(vec4 l, vec3 c, vec3 w, vec3 n){ vec3 d = l.xyz - w; float q = dot(d, d); return c*(l.w*(.35 + .65*max(dot(n, d)*inversesqrt(q + .001), 0.))/(1. + q*1.4)); }`;
const vert = (skin) => `
precision highp float; ${skin ? 'in uvec4 joint; in vec4 weight; uniform mat4 B[JOINTS];' : ''} ${LIGHT}
#ifdef BAKED
in vec4 light;
#else
uniform vec3 amb;
#endif
out vec2 vT; out vec3 vA; out vec4 vS; out float vF;
void main(){
  ${skin ? 'mat4 m = weight.x*B[joint.x] + weight.y*B[joint.y] + weight.z*B[joint.z] + weight.w*B[joint.w]; vec4 w = m*vec4(position, 1.); vec3 n = normalize(mat3(m)*normal);' : `
#ifdef USE_INSTANCING
  mat4 M = modelMatrix*instanceMatrix;
#else
  mat4 M = modelMatrix;
#endif
  vec4 w = M*vec4(position, 1.); vec3 n = normalize(mat3(M)*normal);`}
#ifdef BAKED
  vec3 c = light.rgb;
#ifdef USE_INSTANCING_COLOR
  c *= instanceColor;
#endif
#else
  vec3 c = amb;
#endif
  vT = uv; vA = c*mix(vec3(.40,.43,.36), vec3(.66,.80,.72), n.y*.5 + .5) + near(la, lac, w.xyz, n) + near(lb, lbc, w.xyz, n);
  vS = vec4((LP*vec4(w.xyz + n*.035, 1.)).xyz*.5 + .5, max(dot(n, L), 0.)*2.3*(.35 + .65*c.g)*sun);
  vF = 1. - exp(-pow(distance(w.xyz, cameraPosition)/far, 1.35)); gl_Position = projectionMatrix*(viewMatrix*w);
}`;
const frag = `
precision highp float; precision highp sampler2DShadow; ${PEEK}
uniform sampler2DShadow sh; uniform vec3 haze; uniform float glow, expo; in vec2 vT; in vec3 vA; in vec4 vS; in float vF; out vec4 o; ${GRADE}
#ifdef GORE
uniform float gore;
#endif
void main(){
  vec4 t = peek(vT);
#ifdef CUT
  if (t.a < .5) discard;
#endif
  vec3 a = pow(t.rgb, vec3(2.2));
#ifdef GORE
  if (gore > 0.) { vec2 q = floor(vT*vec2(textureSize(map, 0))*.5); float h = fract(sin(dot(q, vec2(12.9898, 78.233)))*43758.5453), g = fract(sin(dot(floor(q*.25), vec2(39.3, 11.1)))*24634.63); if (h*.45 + g*.55 < gore) a = mix(vec3(.030,.0015,.001), vec3(.20,.012,.006), h*g); }
#endif
  float s = vS.w > .001 ? texture(sh, vec3(vS.xy, vS.z - .0004))*vS.w : 0.;
#ifdef PANE
  o = vec4(mix(grade(mix(vec3(.16,.19,.20), vec3(.92,.95,.96), t.r)*(vA + vec3(1.,.88,.62)*s)*expo), haze, vF), .13 + t.r*.82); return;
#endif
  o = vec4(mix(grade(a*(vA + vec3(1.,.88,.62)*s + glow)*expo), haze, vF), 1.);
}`;
export function material(map, { baked = false, joints = 0, cut = false, glow = 0, gore = false, side = THREE.FrontSide } = {}) {
  const u = { ...look, map: { value: map }, glow: { value: glow } }, d = kindOf(map); if (baked) d.BAKED = 1; else u.amb = { value: new THREE.Vector3(.5, .5, .5) }; if (cut) d.CUT = 1; if (gore) { d.GORE = 1; u.gore = { value: 0 }; } if (joints) { d.JOINTS = joints; u.B = { value: null }; }
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, defines: d, vertexShader: vert(joints > 0), fragmentShader: frag, side });
}

// a clear sheet that hangs on the skeleton. Its picture is grey: how much light it throws back. Where it is black, you look through
export function pane(map, joints) {
  const m = material(map, { joints, side: THREE.DoubleSide }); m.transparent = true; m.depthWrite = false; m.defines.PANE = 1; return m;
}

// ---------- the sky: painted once into a small picture, then wrapped round the player ----------
function makeSky(renderer) {
  const rt = new THREE.WebGLRenderTarget(720, 184, { magFilter: THREE.NearestFilter, minFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { L: look.L, haze: look.haze }, vertexShader: 'out vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `precision highp float; in vec2 q; uniform vec3 L, haze; out vec4 o;
    float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float v(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){ float az = q.x*6.2831853, el = q.y*1.6 - .02; vec3 d = vec3(sin(az)*cos(el), sin(el), cos(az)*cos(el)); vec2 p = d.xz/(max(d.y,0.)+.16)*1.3; float n = .5*v(p+3.) + .28*v(p*2.1+9.) + .15*v(p*4.3) + .09*v(p*9.1);
      vec3 c = mix(vec3(.30,.35,.31), vec3(.66,.65,.50), smoothstep(.34,.66,n)); c = mix(c, vec3(.93,.87,.62), pow(max(dot(d,L),0.), 14.)*.75); c = mix(haze, c, smoothstep(.0,.34,d.y)); o = vec4(floor(c*40.)/40., 1.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q); const on = renderer.xr.enabled; renderer.xr.enabled = false; renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); renderer.xr.enabled = on;
  const n = 48, k = 14, P = [], U = [], I = []; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const az = i / n * Math.PI * 2, el = Math.min(j / k * 1.6 - .02, 1.5707); P.push(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); U.push(i / n, j / k); } for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
  const dome = new THREE.Mesh(geo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthWrite: false, uniforms: { map: { value: rt.texture } }, vertexShader: 'out vec2 q; void main(){ q = uv; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position = p.xyww*vec4(1., 1., .99999, 1.); }', fragmentShader: 'precision highp float; uniform sampler2D map; in vec2 q; out vec4 o; void main(){ o = vec4(texture(map, q).rgb, 1.); }' })); dome.frustumCulled = false; dome.renderOrder = 50; return dome;
}

// ---------- the city: everything that shares a texture becomes one mesh, about thirty in all ----------
export async function buildCity(renderer, glb) {
  const g = glb.g, lots = new Map(), group = new THREE.Group(), KITS = ['M4_Kit', 'Bandit_Kit'], kitMat = KITS.map(k => g.materials.findIndex(m => m.name === k));
  g.nodes.forEach((n, i) => { if (n.mesh === undefined || kitMat.includes(g.meshes[n.mesh].primitives[0].material)) return; for (const p of g.meshes[n.mesh].primitives) { if (!lots.has(p.material)) lots.set(p.material, []); lots.get(p.material).push([i, p]); } });
  const texs = await Promise.all(g.textures.map(async t => { const e = g.images[t.source].extras, img = await glb.image(t.source), tiles = g.samplers[t.sampler].wrapS === 10497; return e && e.layers ? layered(img, e.layers, tiles, !!e.alpha) : pixelTexture(img, tiles); }));
  const solid = []; let nt = 0;
  for (const [k, l] of lots) {
    const nv = l.reduce((s, [, p]) => s + g.accessors[p.attributes.POSITION].count, 0), ni = l.reduce((s, [, p]) => s + g.accessors[p.indices].count, 0), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), C = new Uint8Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0;
    for (const [i, p] of l) {
      const m = glb.world[i].elements, q = glb.arr(p.attributes.POSITION), n = glb.arr(p.attributes.NORMAL), ix = glb.arr(p.indices), c = q.length / 3;
      for (let v = 0; v < c; v++) for (let r = 0; r < 3; r++) { P[(a + v) * 3 + r] = m[r] * q[v * 3] + m[4 + r] * q[v * 3 + 1] + m[8 + r] * q[v * 3 + 2] + m[12 + r]; N[(a + v) * 3 + r] = m[r] * n[v * 3] + m[4 + r] * n[v * 3 + 1] + m[8 + r] * n[v * 3 + 2]; }
      T.set(glb.arr(p.attributes.TEXCOORD_0), a * 2); C.set(glb.arr(p.attributes.COLOR_0), a * 4); for (let v = 0; v < ix.length; v++) I[b + v] = ix[v] + a; a += c; b += ix.length;
    }
    const mt = g.materials[k], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(T, 2)); geo.setAttribute('light', new THREE.BufferAttribute(C, 4, true)); geo.setIndex(new THREE.BufferAttribute(I, 1));
    const cut = mt.alphaMode === 'MASK', mesh = new THREE.Mesh(geo, material(texs[mt.pbrMetallicRoughness.baseColorTexture.index], { baked: true, cut, glow: mt.emissiveFactor ? (mt.name === 'Lamp_Glow' ? 5 : 1.25) : 0 })); mesh.name = mt.name; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = cut ? 5 : 0; group.add(mesh);
    if (!cut) { solid.push([P, I]); nt += ni / 3; }
  }
  // the sun's shadow never changes, so it is drawn once
  const big = Math.min(4096, renderer.capabilities.maxTextureSize), SX = big, SY = big / 2, L = look.L.value, f = L.clone().negate(), r = new THREE.Vector3(0, 0, 1).addScaledVector(f, -f.z).normalize(), u = r.clone().cross(f), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], v = new THREE.Vector3();
  for (const x of [-25, 25]) for (const y of [0, 16]) for (const z of [-64, 64]) [r, u, f].forEach((a, i) => { const d = a.dot(v.set(x, y, z)); lo[i] = Math.min(lo[i], d); hi[i] = Math.max(hi[i], d); }); lo[2] -= 60;
  const k3 = [0, 1, 2].map(i => 2 / (hi[i] - lo[i])), LP = look.LP.value; LP.fromArray([r.x * k3[0], u.x * k3[1], f.x * k3[2], 0, r.y * k3[0], u.y * k3[1], f.y * k3[2], 0, r.z * k3[0], u.z * k3[1], f.z * k3[2], 0, -(hi[0] + lo[0]) / (hi[0] - lo[0]), -(hi[1] + lo[1]) / (hi[1] - lo[1]), -(hi[2] + lo[2]) / (hi[2] - lo[2]), 1]);
  const rt = new THREE.WebGLRenderTarget(SX, SY, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.depthTexture = new THREE.DepthTexture(SX, SY, THREE.UnsignedIntType); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter;
  const cam = new THREE.Camera(), sc = new THREE.Scene(); cam.projectionMatrix.copy(LP); cam.projectionMatrixInverse.copy(LP).invert(); for (const m of group.children) { if (m.name.startsWith('Window')) continue; const c = new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { map: m.material.uniforms.map }, defines: m.material.defines.CUT ? { CUT: 1, ...kindOf(m.material.uniforms.map.value) } : {}, vertexShader: 'out vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*vec4(position, 1.); }', fragmentShader: `precision highp float; ${PEEK} in vec2 q; out vec4 o; void main(){\n#ifdef CUT\nif (peek(q).a < .5) discard;\n#endif\no = vec4(1.); }` })); c.frustumCulled = false; sc.add(c); }
  const on = renderer.xr.enabled; renderer.xr.enabled = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.xr.enabled = on; look.sh.value = rt.depthTexture; for (const c of sc.children) c.material.dispose();
  const sky = makeSky(renderer);
  const kits = {}; KITS.forEach((k, i) => { kits[k] = texs[g.materials[kitMat[i]].pbrMetallicRoughness.baseColorTexture.index]; });
  const tex = {}; g.materials.forEach(m => { tex[m.name] = texs[m.pbrMetallicRoughness.baseColorTexture.index]; });
  const geos = {}; g.meshes.forEach((m, i) => { const q = kitMat.indexOf(m.primitives[0].material); if (q >= 0) geos[m.name] = { geo: geometryOf(glb, i), kit: KITS[q] }; });
  return { group, sky, solid, tris: nt, kits, geos, tex };
}

// ---------- the station, the subway and the office: already one drawing per texture. They borrow the city's pictures and may bring some of their own.
// A model's part can say of itself: cut = a picture with holes, soft = hides people but does not stop bullets (the cloth walls of the cubicles), glow = shines,
// part = belongs to something that moves (the lifts, see lift.js), zones = where the pieces of the building start in it and how long they are (pieces.js) ----------
export async function pictures(glb) { const o = {}; await Promise.all((glb.g.images || []).map(async (m, i) => { const e = m.extras || {}, img = await glb.image(i); o[m.name] = e.layers ? layered(img, e.layers, !!e.tiles, !!e.alpha) : pixelTexture(img, !!e.tiles); })); return o; }
export function buildHall(glb, tex) {
  const group = new THREE.Group(), solid = [], soft = [], parts = {}; for (const m of glb.g.meshes) { const e = m.extras || {}, map = tex[e.map || m.name], p = m.primitives[0], a = p.attributes, geo = new THREE.BufferGeometry(), P = glb.arr(a.POSITION), I = glb.arr(p.indices), cut = m.name === 'Cutouts' || !!e.cut; geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(glb.arr(a.NORMAL), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(glb.arr(a.TEXCOORD_0), 2)); let C = glb.arr(a.COLOR_0); if (glb.g.accessors[a.COLOR_0].type === 'VEC3') { const c = C, k = c.length / 3; C = new Uint8Array(k * 4).fill(255); for (let i = 0; i < k; i++) { C[i * 4] = c[i * 3]; C[i * 4 + 1] = c[i * 3 + 1]; C[i * 4 + 2] = c[i * 3 + 2]; } } geo.setAttribute('light', new THREE.BufferAttribute(C, 4, true)); geo.setIndex(new THREE.BufferAttribute(I, 1)); if (!map) throw new Error('no picture ' + m.name); const o = new THREE.Mesh(geo, material(map, { baked: true, cut, glow: m.name === 'Lamp_Glow' ? 5 : e.glow || 0 })); o.name = m.name; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = cut ? 5 : 0; if (e.part) { (parts[e.part] ||= []).push(o); continue; } if (e.zones) o.zones = e.zones; group.add(o); if (!cut) (e.soft ? soft : solid).push([P, I]); }
  return { group, solid, soft, parts, tex }; }
