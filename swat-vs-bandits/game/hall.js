// The station: where everybody goes between two rounds. Two minutes to talk, and two walls to point at: one picks the next map, the other the game mode.
import * as THREE from 'three';
import { look, buildHall, material, clamp, lerp, rnd, GRADE } from './look.js';
import { World } from './world.js';
import { BIG, SMALL, width, glyphs } from './letters.js';
import { MAPS, MODES, FRAMES } from './choices.js';
import { PIC as HUDPIC } from './hud.js';
import { remoteItem } from './items.js';
import { hold } from './actors.js';
import { shackle } from './grips.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), a1 = V(), a2 = V(), AT = 200;            // the station lies this far beside the city
const WALL = -4.236, SIDE = 3.62, BW = 424, BH = 219, WIDE = 5.30, HIGH = 2.74, LOW = .16;
const CREAM = [236, 226, 190], DIM = [92, 98, 88], AMBER = [255, 158, 34], TEAM = [[44, 122, 255], [255, 44, 28]], POST = V(AT, 1.02, 1.25);

// ---------- a picture made pixel by pixel. The first row is the top one; e = how much a pixel glows by itself ----------
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.D = new Uint8Array(w * h * 4); const t = this.tex = new THREE.DataTexture(this.D, w, h); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; }
  dot(x, y, c, e = 0) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const o = (y * this.w + x) * 4, D = this.D; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255 * (1 - e); }
  box(x, y, w, h, c, e = 0) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, c, e); }
  frame(x, y, w, h, t, c, e = 0) { this.box(x, y, w, t, c, e); this.box(x, y + h - t, w, t, c, e); this.box(x, y + t, t, h - 2 * t, c, e); this.box(x + w - t, y + t, t, h - 2 * t, c, e); }
  text(s, x, y, c, F = SMALL, k = 1, e = 0) { const [g, sp] = F === BIG ? [2, 5] : [1, 3]; for (const q of glyphs(s, F)) { if (!q) { x += sp * k; continue; } q.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') this.box(x + i * k, y + j * k, k, k, c, e); }); x += (q[0].length + g) * k; } }
  mid(s, x, y, c, F, k, e) { this.text(s, Math.round(x - width(s, F) * k / 2), y, c, F, k, e); }
  // lay another picture on top, brighter or darker
  lay(p, x, y, m = 1) { for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const o = (j * p.w + i) * 4; if (p.D[o + 3] > 127) this.dot(x + i, y + j, [Math.min(255, p.D[o] * m), Math.min(255, p.D[o + 1] * m), Math.min(255, p.D[o + 2] * m)]); } }
  done() { this.tex.needsUpdate = true; }
}
// something drawn that way, hung up in the station and lit by the lamps above it
const SHOW = `precision highp float; uniform sampler2D map; uniform vec3 haze, lit; uniform float expo, lamps; in vec2 q; in float vF; out vec4 o; ${GRADE}
void main(){ vec4 t = texture(map, q); vec2 p = vec2(abs(q.x - .5)*${WIDE.toFixed(2)} - 1.55, q.y*${HIGH.toFixed(2)} + .16); float l = mix(1., .20 + 1.02/(1. + dot(p*vec2(.95, .72), p*vec2(.95, .72))), lamps); o = vec4(mix(grade(pow(t.rgb, vec3(2.2))*(lit*l + (1. - t.a)*2.6)*expo), haze, vF), 1.); }`;
function hang(pix, w, h, lit, lamps = 0) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, 1 - u.getY(i)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { map: { value: pix.tex }, haze: look.haze, expo: look.expo, far: look.far, lit: { value: V(...lit) }, lamps: { value: lamps } }, vertexShader: 'uniform float far; out vec2 q; out float vF; void main(){ q = uv; vec4 w = modelMatrix*vec4(position, 1.); vF = 1. - exp(-pow(distance(w.xyz, cameraPosition)/far, 1.35)); gl_Position = projectionMatrix*(viewMatrix*w); }', fragmentShader: SHOW })); m.frustumCulled = false; return m; }
// who is on the picture of a mode, what is behind him, and which sign hangs in the corner
const PORTRAIT = {
  vip: { body: 4, rays: [[26, 44, 74], [40, 66, 104]], rim: [255, 190, 46], sign: 'star', ink: [255, 190, 46], hands: [[.02, -.34, .40, 0, .1, 1, 0, 1, 0], [-.02, -.33, .42, 0, .1, 1, 0, 1, 0]], code: 'a10', cam: [.55, 1.50, 1.95, .02, 1.40, 0, 31] },
  hostage: { body: 5, rays: [[74, 22, 17], [102, 32, 23]], rim: [236, 224, 186], sign: 'knot', ink: [236, 224, 186], kneel: true, hands: [[.045, -.735, -.405, -.25, -1, -.05, 0, .05, 1], [-.045, -.735, -.405, .25, -1, -.05, 0, .05, 1]], cam: [-.45, 1.06, 1.9, .02, .95, 0, 33] },
  ttt: { body: 0, rays: [[20, 20, 24], [44, 18, 20]], rim: [226, 44, 34], sign: 'horns', ink: [232, 52, 40], hands: [[.20, -.40, .22, -.6, .2, .7, 0, 1, 0], [-.36, -.16, .24, 1, 0, .2, -.25, 1, 0]], code: 'n00', cam: [-.50, 1.58, 1.85, -.05, 1.46, 0, 31] },
  rhf: { body: 6, rays: [[78, 46, 14], [112, 70, 22]], rim: [244, 222, 160], sign: 'run', ink: [250, 226, 150], hands: [[.10, -.36, .44, -.35, .1, 1, .2, -.1, 1], [-.20, -.44, .12, .25, .16, 1, 0, 1, 0]], code: 'j1', cam: [.52, 1.42, 2.05, .0, 1.42, 0, 34] }
};
const noise = s => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };

// ---------- one of the two walls: a title, and a picture with a name for everything you can choose ----------
class Wall {
  constructor(title, list, pics, side) {
    this.title = title; this.list = list; this.x = AT + side * SIDE; this.pix = new Pix(BW, BH); this.mesh = hang(this.pix, WIDE, HIGH, [1.30, 1.20, .98], 1); this.mesh.position.set(this.x, LOW + HIGH / 2, WALL); this.key = '';
    // frames: one row up to four, two rows above that
    const n = this.n = list.length > 4 ? Math.ceil(list.length / 2) * 2 : Math.max(FRAMES, list.length), rows = n > 4 ? 2 : 1, cols = Math.ceil(n / rows), g = 11, cw = Math.floor((BW - 26 - (cols - 1) * g) / cols), rh = Math.floor((BH - 52 - 8) / rows), pw = Math.min(cw, Math.floor((rh - 38) * 4 / 3)), ph = Math.floor(pw * .75); this.cards = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), left = Math.round((BW - (cols * cw + (cols - 1) * g)) / 2); return { x: left + (i % cols) * (cw + g) + Math.floor((cw - pw) / 2), y: 52 + r * rh + (rows === 1 ? 6 : 0), w: pw, h: ph, low: rows === 1 ? ph + 48 : rh - 5, pic: pics[i] && shrink(pics[i], pw, ph) }; });
    // the board itself: old painted iron with rust, rivets and scratches
    const B = this.bare = new Pix(BW, BH), R = noise(side + 7), N = []; for (let i = 0; i < 60; i++) N.push([R() * BW, R() * BH, 4 + R() * 22, R()]); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const seam = x % 141 === 70 || y === 109, k = 1 + (R() - .5) * .16 + (seam ? -.35 : 0) + ((x % 141 === 71 || y === 110) ? .16 : 0); B.dot(x, y, [48 * k, 55 * k, 49 * k]); } for (const [x, y, r, k] of N) for (let j = -r; j < r; j++) for (let i = -r; i < r; i++) if (i * i + j * j < r * r * (.35 + .65 * R()) && k > .45 && R() < .6 && (Math.min(x + i, BW - x - i, y + j, BH - y - j) < 16 || k > .93)) { const s = .7 + R() * .5; B.dot(Math.round(x + i), Math.round(y + j), [92 * s, 56 * s, 32 * s]); }
    for (let i = 0; i < 26; i++) { let x = R() * BW, y = R() * BH; const a = R() * 6.28, l = 6 + R() * 26; for (let k = 0; k < l; k++) { B.dot(Math.round(x), Math.round(y), [78, 86, 76]); x += Math.cos(a); y += Math.sin(a) * .6; } } for (let x = 7; x < BW; x += 41) for (const y of [4, BH - 6]) { B.box(x, y, 2, 2, [96, 102, 90]); B.box(x + 1, y + 2, 2, 1, [18, 22, 19]); } B.frame(0, 0, BW, BH, 1, [22, 26, 23]);
    B.box(12, 9, BW - 24, 36, [20, 25, 23]); B.frame(12, 9, BW - 24, 36, 1, [72, 78, 68]);
  }
  // which frame is at this place in the world: its number, -1 for none, -2 for an empty one
  find(x, y) { const u = (x - this.x + WIDE / 2) / WIDE * BW, v = (LOW + HIGH - y) / HIGH * BH; const i = this.cards.findIndex(c => u > c.x - 6 && u < c.x + c.w + 6 && v > c.y - 5 && v < c.y + c.low); return i < this.list.length ? i : -2; }
  // votes: a list of teams for every frame; mine, over: frame numbers; won: the frame that has been picked, on: is it lit right now
  draw(votes, mine, over, won, on) {
    const key = JSON.stringify([votes, mine, over, won, on]); if (key === this.key) return; this.key = key; const P = this.pix; P.D.set(this.bare.D); P.mid(this.title, BW / 2, 14, [255, 214, 128], BIG, 3, .55);
    this.cards.forEach((c, i) => {
      const it = this.list[i], cx = c.x + c.w / 2, hot = over.includes(i), my = mine === i, end = won >= 0, me = won === i, { x, y, w, h } = c; P.box(x - 1, y + 3, w + 5, h + 2, [16, 19, 17]); if (!it) { P.box(x - 3, y - 3, w + 6, h + 6, [30, 36, 33]); P.box(x, y, w, h, [22, 27, 25]); for (let k = 0; k < w + h; k += 13) for (let j = 0; j < 3; j++) for (let q = Math.max(0, k - w + 1); q < Math.min(h, k); q++) P.dot(x + k - q + j < x + w ? x + k - q + j : x + w - 1, y + q, [27, 33, 30]); const k = w > 90 ? 4 : 2; P.mid('?', cx, Math.round(y + h / 2 - 4.5 * k), [58, 68, 62], BIG, k); return; }
      const rim = me ? (on ? AMBER : [90, 58, 20]) : my ? CREAM : hot ? [190, 186, 160] : [104, 106, 92], t = my || me ? 4 : 3; P.box(x - t, y - t, w + 2 * t, h + 2 * t, rim, me && on ? .8 : my || hot ? .22 : 0); P.lay(c.pic, x, y, end && !me ? .30 : hot ? 1.28 : 1); const l = fit(it.name, w + 8), tone = end && !me ? DIM : my || hot || me ? [255, 246, 214] : [206, 200, 172]; l.lines.forEach((s, j) => { const ty = y + h + 8 + j * 9; P.mid(s, cx + 1, ty + 1, [14, 17, 15], SMALL, l.k); P.mid(s, cx, ty, tone, SMALL, l.k, my || hot || me ? .25 : .06); });
      // a lamp for every vote, in the colour of the team that gave it
      const v = votes[i], big = w > 90, n = big ? 10 : 20, s = big ? Math.floor((w + 6) / n) : 6, lw = s - (big ? 3 : 2), lh = big ? 8 : 6, lx = Math.round(cx - (n * s - (s - lw)) / 2), ly = y + h + (big ? 27 : 26); for (let j = 0; j < 20; j++) { const X = lx + (j % n) * s, Y = ly + Math.floor(j / n) * (lh + 3); P.box(X, Y, lw, lh, [12, 15, 14]); P.box(X, Y + lh, lw, 1, [74, 80, 70]); if (v[j] !== undefined) { const q = TEAM[v[j]]; P.box(X, Y, lw, lh, q, .42); if (big) { P.box(X + 1, Y + 1, 3, 2, q.map(c => Math.min(255, c + 110)), .5); P.frame(X, Y, lw, lh, 1, q.map(c => c * .62), .3); } } } }); P.done(); }
}
// a name in one or two lines, as big as it can be
function fit(name, w) { if (width(name, SMALL) * 2 <= w) return { k: 2, lines: [name] }; if (width(name, SMALL) <= w) return { k: 1, lines: [name] }; const l = name.split(' '); let b = null; for (let i = 1; i < l.length; i++) { const q = [l.slice(0, i).join(' '), l.slice(i).join(' ')], m = Math.max(...q.map(s => width(s, SMALL))); if (!b || m < b.m) b = { m, q }; } return { k: 1, lines: b ? b.q : [name] }; }
// a smaller copy of a picture, every pixel the average of what it covers
function shrink(p, w, h) { const o = { w, h, D: new Uint8Array(w * h * 4) }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.floor(x * p.w / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * p.w / w)), y0 = Math.floor(y * p.h / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * p.h / h)); let r = 0, g = 0, b = 0, n = 0; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = (j * p.w + i) * 4; r += p.D[k]; g += p.D[k + 1]; b += p.D[k + 2]; n++; } const k = (y * w + x) * 4, q = v => Math.min(255, Math.round(v / n / 9) * 9); o.D[k] = q(r); o.D[k + 1] = q(g); o.D[k + 2] = q(b); o.D[k + 3] = 255; } return o; }

export class Hall {
  constructor(G, renderer, glb, level) {
    this.G = G; this.r = renderer; this.on = false; this.t = 0; const H = buildHall(glb, G.city.tex), g = this.group = H.group; g.visible = false; G.scene.add(g); this.world = new World(level, H.solid); for (const p of G.places) p.world.annex(this.world); this.mine = [-1, -1, 0]; this.over = [null, null]; this.held = [0, 0]; this.down = [true, true]; this.push = 0; this.cool = 0; this.told = 0;
    this.walls = [new Wall('NEXT MAP', MAPS, MAPS.map((m, i) => { G.setPlace(i); return this.photo(m); }), -1), new Wall('GAME MODE', MODES, MODES.map(m => this.poster(m.art)), 1)]; for (const w of this.walls) g.add(w.mesh);
    // the clock, with the score of the last round beside it
    this.face = new Pix(56, 19); const c = hang(this.face, 1.72, .58, [.7, .68, .6]); c.position.set(AT, 3.61, -1.5 + .133); g.add(c);
    // the button: everybody who has had enough of talking hits it, and when all have, the round starts
    const red = new Pix(16, 16), R = noise(3); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = .82 + R() * .3; red.dot(x, y, [204 * k, 34 * k, 24 * k]); } red.done(); const cap = new THREE.CylinderGeometry(.072, .086, .056, 9); cap.translate(0, .028, 0); this.cap = new THREE.Mesh(cap, material(red.tex)); this.cap.position.copy(POST); this.world.light(AT, 1.25, this.cap.material.uniforms.amb.value); g.add(this.cap); this.plate = new Pix(44, 25); const s = hang(this.plate, .44, .25, [.9, .86, .74]); s.position.set(AT, 1.255, 1.25 - .11); s.rotation.x = -.16; g.add(s); const back = new THREE.Mesh(new THREE.BoxGeometry(.47, .28, .02), material(G.city.tex.Metal)); back.material.uniforms.amb.value.set(.4, .4, .36); back.position.set(AT, 1.253, 1.25 - .123); back.rotation.x = -.16; g.add(back);
    const b = new THREE.BoxGeometry(.005, .005, 1); b.translate(0, 0, .5); this.beams = [0, 1].map(() => { const m = new THREE.Mesh(b, G.flat([.92, .90, .78])); m.frustumCulled = false; m.visible = false; g.add(m); return m; }); this.dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.035, .035, .012), G.flat([1, 1, .92])); m.frustumCulled = false; m.visible = false; g.add(m); return m; }); this.show();
  }
  // a photograph of a map for its frame
  photo({ view: [x, y, z, tx, ty, tz, fov = 60], light = 1.75 }) { const G = this.G, r = this.r, w = 504, h = 378, c = new THREE.PerspectiveCamera(fov, w / h, .1, 320), rt = new THREE.WebGLRenderTarget(w, h), D = new Uint8Array(w * h * 4), o = { w, h, D: new Uint8Array(w * h * 4) }, xr = r.xr.enabled, vis = G.visor.mesh.visible, ex = look.expo.value; c.position.set(x, y, z); c.lookAt(tx, ty, tz); r.xr.enabled = false; G.visor.mesh.visible = false; look.expo.value = light; r.setRenderTarget(rt); r.clear(); r.render(G.scene, c); r.readRenderTargetPixels(rt, 0, 0, w, h, D); r.setRenderTarget(null); r.xr.enabled = xr; G.visor.mesh.visible = vis; look.expo.value = ex; rt.dispose(); for (let j = 0; j < h; j++) o.D.set(D.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4); return o; }
  // somebody in front of rays of colour, with a bright rim round him and a sign in the corner
  portrait({ body, rays, rim, sign, ink, kneel, hands, code, cam: [cx, cy, cz, tx, ty, tz, fov] }) {
    const G = this.G, r = this.r, w = 504, h = 378, scene = new THREE.Scene(), av = G.takeBody(body), P = { head: V(0, kneel ? 1.18 : 1.66, 0), hq: new THREE.Quaternion().setFromEuler(new THREE.Euler(kneel ? -.22 : -.03, Math.PI + .12, 0, 'YXZ')), yaw: 0, s: 1, vx: 0, vz: 0, kneel, floor: () => 0, L: { p: V(), q: new THREE.Quaternion(), g: .8 }, R: { p: V(), q: new THREE.Quaternion(), g: .8 } }, O = { w, h, D: new Uint8Array(w * h * 4) }, D = new Uint8Array(w * h * 4);
    [P.L, P.R].forEach((q, i) => { const [x, y, z, a, b, c, d, e, f] = hands[i], F = V(a, b, c).normalize(), U = V(d, e, f).addScaledVector(F, -V(d, e, f).dot(F)).normalize(); q.p.set(x, P.head.y + y, z); q.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(U, F), U, F)); }); scene.add(av.group); av.stand(); for (let i = 0; i < 40; i++) av.live(P, .02); av.amb.set(.92, .86, .70); if (kneel) shackle(av, 'c1'); let gun = null; if (code) { gun = remoteItem(G.bin, code, av.skins); gun.root.matrixAutoUpdate = false; av.group.add(gun.root); hold(gun, av.palm[1], av.handQ[1], 1); gun.root.matrixWorldNeedsUpdate = true; }
    const c = new THREE.PerspectiveCamera(fov, w / h, .05, 50), rt = new THREE.WebGLRenderTarget(w, h), xr = r.xr.enabled, ex = look.expo.value, sun = look.sun.value, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); c.position.set(cx, cy, cz); c.lookAt(tx, ty, tz); r.xr.enabled = false; look.expo.value = 1.55; look.sun.value = 0; r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, c); r.readRenderTargetPixels(rt, 0, 0, w, h, D); r.setRenderTarget(null); r.setClearColor(col, al); r.xr.enabled = xr; look.expo.value = ex; look.sun.value = sun; rt.dispose(); if (gun) { gun.root.removeFromParent(); } shackle(av, ''); G.putBack(av);
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && D[((h - 1 - y) * w + x) * 4 + 3] > 127, R = noise(body + 3), pic = HUDPIC[sign].split('|');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, i = ((h - 1 - y) * w + x) * 4; let q; if (at(x, y)) q = [D[i], D[i + 1], D[i + 2]]; else { let near = false; for (let a = 0; a < 8 && !near; a++) near = at(Math.round(x + Math.cos(a * .785) * 5), Math.round(y + Math.sin(a * .785) * 5)); const X = Math.floor((x - 26) / 9), Y = Math.floor((y - 24) / 9), on = Y >= 0 && Y < pic.length && pic[Y][X] === '#'; if (near) q = rim; else if (on) q = ink; else { const ang = Math.atan2(y - h * .62, x - w * .5) / Math.PI * 12, k = .80 + .30 * R() + .25 * (1 - y / h); q = rays[Math.floor(ang + 24) & 1].map(v => v * k); } } O.D.set([Math.min(255, q[0]), Math.min(255, q[1]), Math.min(255, q[2]), 255], o); }
    return O; }
  // the picture for a game mode
  poster(art) {
    if (PORTRAIT[art]) return this.portrait(PORTRAIT[art]);
    const w = 126, h = 94, P = new Pix(w, h), R = noise(11), { data: D, width: W } = this.G.city.tex.Cutouts.image, icon = (sx, sy, s, X, Y, size, ink) => { for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const k = ((sy + Math.floor(j * s / size)) * W + sx + Math.floor(i * s / size)) * 4; if (D[k + 3] > 127) { const l = (D[k] + D[k + 1] + D[k + 2]) / 3; P.dot(X + i, Y + j, ink ? ink.map(v => v * Math.min(1, .62 + l / 190)) : [D[k], D[k + 1], D[k + 2]]); } } };
    if (art === 'versus') { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = .86 + R() * .26, left = i + (j - h / 2) * .42 < w / 2, e = Math.abs(i + (j - h / 2) * .42 - w / 2); P.dot(i, j, e < 2.2 ? [214, 206, 172] : (left ? [38, 62, 98] : [116, 34, 24]).map(v => v * k * (.72 + .28 * Math.min(1, e / 30)))); } icon(514, 134, 80, 7, 7, 52); icon(598, 134, 80, w - 60, 33, 52, CREAM); P.text('50', 10, 70, [14, 17, 15], BIG, 2); P.text('50', 9, 69, CREAM, BIG, 2); P.text('50', w - 48, 9, [14, 17, 15], BIG, 2); P.text('50', w - 49, 8, CREAM, BIG, 2); } return P; }

  // ---------- coming and going ----------
  set(on) {
    if (on === this.on) return; const G = this.G; this.on = on; this.group.visible = on; G.weather(); G.voices.reach(on ? 7 : 2, on ? 60 : 25); this.down = [true, true]; this.over = [null, null]; if (this.crackle) { this.crackle.stop(); this.crackle = null; } if (on) { this.fresh(); this.crackle = G.snd.fire(V(AT - 8.7, .9, 2.75), .42); } }
  // empty ballot
  fresh() { this.mine = [-1, -1, 0]; this.said = ''; this.beeped = false; this.show(); }
  // where the i-th player of a team arrives
  place(team, i) { const l = this.world.spawn[team ? 'b' : 's']; return l[i % l.length]; }

  update(dt) {
    const G = this.G, P = G.player, M = G.match; this.set(P.playing && M.phase === 2); if (!this.on) return; this.t += dt; const R = G.rig, open = !M.choice && M.clock > 0;
    // fire in the barrel
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4, q = i ? .15 : 0; G.fx.flame(a1.set(AT - 8.7 + Math.cos(a) * q, .84, 2.75 + Math.sin(a) * q).clone(), i ? .34 : .52); }
    // pointing: a thin beam, only while a hand points at one of the frames. No sound for that, because hands wander about while people talk
    this.cool = Math.max(0, this.cool - dt); const over = [[], []]; for (const i of [0, 1]) {
      const h = R.hands[i], st = P.st[i], n = a2.copy(Z).applyQuaternion(h.aim), p = a1.copy(h.p).addScaledVector(n, .07), t = n.z < -.05 ? (WALL + .01 - p.z) / n.z : -1, x = p.x + n.x * t, y = p.y + n.y * t; let hit = null, len = 0; if (open && !st.role && (!st.item || st.item === P.radio) && !P.dead) { const w = this.walls.findIndex(w => Math.abs(x - w.x) < WIDE / 2 && y > LOW && y < LOW + HIGH); const f = t > .1 && w >= 0 ? this.walls[w].find(x, y) : -1; if (f !== -1) { hit = [w, f]; len = t; } }
      const B = this.beams[i], D = this.dots[i], on = !!hit; B.visible = D.visible = on; if (on) { B.position.copy(p); B.quaternion.copy(h.aim); B.scale.set(1, 1, len); D.position.set(x, y, WALL + .012); if (hit[1] >= 0) over[hit[0]].push(hit[1]); }
      const key = on && hit[1] >= 0 ? hit.join() : null; if (key !== this.over[i]) { this.over[i] = key; this.held[i] = 0; } else if (key && this.held[i] < .12 && (this.held[i] += dt) >= .12) h.buzz(.25, 15); const dn = h.trig > .5, fresh = dn && !this.down[i]; this.down[i] = dn; if (fresh && key) this.vote(hit[0], hit[1], h);
      // or push the button with your hand
      const d = Math.hypot(st.vp.x - POST.x, st.vp.z - POST.z), up = st.vp.y - POST.y; if (open && d < .13 && up > -.05 && up < .085 && h.v.y < -.15 && !this.cool) { this.cool = .7; this.push = 1; this.mine[2] = this.mine[2] ? 0 : 1; h.buzz(1, 70); G.snd.play('latch', this.cap.position, { v: 1.2 }); this.say(); } }
    this.push = Math.max(0, this.push - dt * 5); const ready = !!this.mine[2]; this.cap.position.y = POST.y - .030 * Math.max(this.push, ready ? .55 : 0); this.cap.material.uniforms.glow.value = lerp(this.cap.material.uniforms.glow.value, ready ? 1.6 : 0, Math.min(1, dt * 12));
    // the hub has not heard about your choice (or a new hub took over): say it again
    if (!M.hub && open) { const b = M.votes.get(P.id), same = b && b.join() === this.mine.join() || !b && this.mine.join() === '-1,-1,0'; this.told = same ? 0 : this.told + dt; if (this.told > 1) this.say(); }
    if (!this.beeped && M.clock < 10 && open) { this.beeped = true; G.snd.play('beep', null, { v: .5, wob: 0 }); } this.show(over); }
  vote(w, i, h) { if (this.mine[w] === i) return; this.mine[w] = i; h.buzz(.8, 60); this.G.snd.play('latch', null, { v: .5 }); this.G.snd.play('beep', null, { v: .5, r: 1.2, wob: 0 }); this.say(); }
  say() { const M = this.G.match; this.told = 0; if (M.hub) M.ballot(this.G.player.id, this.mine); else M.tell(['v', ...this.mine]); }
  // everything that changes by itself: votes, clock, plate
  show(over = [[], []]) {
    const G = this.G, M = G.match, P = G.player, all = M ? M.ballots() : [], c = M ? M.choice : null, blink = !!c && Math.floor(-M.clock * 5) % 3 !== 2; this.walls.forEach((w, k) => { const v = w.cards.map(() => []); for (const [, team, b] of all) if (v[b[k]]) v[b[k]].push(team); for (const l of v) l.sort(); w.draw(v, this.mine[k], over[k], c ? c[k] : -1, blink); });
    const s = Math.max(0, Math.ceil((M ? M.clock : 0) - .02)), text = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), sc = M ? M.score : [0, 0], key = text + sc.join() + (M ? M.winner : ''); if (key !== this.was) { this.was = key; const F = this.face; F.box(0, 0, F.w, F.h, [10, 13, 12]); for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) if ((x + y) % 2) F.dot(x, y, [15, 18, 16]); F.text(text, 3, 5, s < 10 ? [255, 40, 22] : AMBER, BIG, 1, .5); [0, 1].forEach(t => { const n = String(sc[t]); F.text(n, 54 - width(n, SMALL), t ? 10 : 2, TEAM[t], SMALL, 1, M && M.winner === t ? .55 : .22); }); F.done(); }
    const n = all.length, r = all.filter(b => b[2][2]).length, pk = r + '/' + n + this.mine[2]; if (pk !== this.pwas) { this.pwas = pk; const F = this.plate; F.box(0, 0, F.w, F.h, [22, 27, 25]); F.frame(0, 0, F.w, F.h, 1, [84, 88, 76]); F.mid('READY', 22, 4, this.mine[2] ? [150, 255, 120] : CREAM, SMALL, 1, .6); F.mid(r + '/' + Math.max(1, n), 22, 14, r ? [150, 255, 120] : [150, 150, 130], SMALL, 1, .5); F.done(); } }
}
