// HUD AND WORLD MARKERS for the objective modes. Pictures and numbers only, no words.
//
// The strip floats a little above where you look and follows your head lazily:
//      [helmet][men still standing]   clock   [men still standing][mask]
//      [rounds won]              what is going on              [rounds won]
//                         [progress: untying or pick-up]
// The markers hang over things in the world, shine through walls and say how many metres it is to them.
// When a round is over, a panel shows for a few seconds who has won it, how, and the score.
//
// Everything is drawn from one small sheet of pixel pictures, in a single go: `put` adds a picture, `flush` sends them all off.
import * as THREE from 'three';
import { clamp, lerp } from './look.js';
import { BIG, SMALL } from './letters.js';
import { ATTACK, DEFEND } from './sides.js';
import { VEST, FLARE } from './vip.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), TURN = Math.PI * 2;

export const PIC = {
  helmet: '...#####...|..#######..|.#########.|.#########.|###########|###########|.##.....##.|.##.....##.|..#.....#..',
  mask: '...#####...|..#######..|.#########.|.##..#..##.|.##..#..##.|.#########.|.#########.|..#######..|...#####...',
  man: '.##.|.##.|####|####|####|.##.|.##.|.##.|.##.',
  star: '.....#.....|.....#.....|....###....|....###....|###########|.#########.|..#######..|..#######..|.####.####.|.##.....##.|.#.......#.',
  sack: '.##.....##.|.#########.|..#######..|.#########.|.#########.|.#########.|.#########.|..#######..|...#####...|..#######..|.##.###.##.',
  van: '#########..|#########..|##########.|###########|###########|###########|.##.....##.|.##.....##.', heli: '###########|.....#.....|#..#####...|##.#######.|#########..|...######..|....#..#...|..########.',
  gate: '###########|#.........#|#....#....#|#....##...#|#.######..#|#.######..#|#....##...#|#....#....#|#.........#|#.........#', hoist: '.....#.....|....###....|...#####...|..#######..|....###....|....###....|....###....|....###....|....###....',
  lock: '...###...|..#...#..|..#...#..|.#######.|.#######.|.###.###.|.###.###.|.#######.', wait: '#########|.#.....#.|..#####..|...###...|....#....|...###...|..#####..|.#######.|#########',
  skull: '..#####..|.#######.|#########|##..#..##|##..#..##|####.####|.#######.|..#.#.#..|..#.#.#..', eye: '...#####...|.##.....##.|#...###...#|#..#####..#|#...###...#|.##.....##.|...#####...',
  hand: '..#.#.#..|..#.#.#.#|..#.#.#.#|#.#######|#########|.########|..#######|...#####.|...#####.', follow: '##...##....|.##...##...|..##...##..|...##...##.|..##...##..|.##...##...|##...##....',
  halo: '...#####...|..#.....#..|...#####...|...........|...#####...|..#######..|.##.###.##.|.#########.|.##.....##.|..##...##..|...#####...', horns: '#.........#|##.......##|##..###..##|###########|.#########.|.#..###..#.|.##..#..##.|.#########.|..#######..|..##...##..|...#####...',
  lens: '..#####....|.##...##...|##.....##..|#.......#..|#.......#..|##.....##..|.##...##...|..#######..|.......###.|........###|.........##', head: '..###..|.#####.|.#####.|.#####.|..###..|.#####.|#######', cross: '#.....#|.#...#.|..#.#..|...#...|..#.#..|.#...#.|#.....#',
  alarm: '.###.|.###.|.###.|.###.|..#..|..#..|.....|.###.|.###.', gun: '.#........#|###########|###########|###..#.....|.##..#.....|.####......|.##........',
  pot: '..#######..|.#########.|.#########.|###########|.#.......#.|.##.#.#.##.|..#######..|...#####...', run: '.....##...|.....##...|..####....|.#.###.#..|#..####...|...##.....|..#..##...|.#.....#..|#......#..',
  knot: '..##...##..|.#..#.#..#.|.#..###..#.|..#######..|....###....|..#######..|.##.....##.|##.......##', check: '..........#|.........##|........##.|#......##..|##....##...|.##..##....|..####.....|...##......',
  swap: '...#.......|..##.......|.#########.|..##.......|...#...#...|.......##..|.#########.|.......##..|.......#...', shield: '#######|#######|#######|#######|.#####.|..###..|...#...', ring: '...#####...|..#.....#..|.#.......#.|#.........#|#.........#|#.........#|#.........#|#.........#|.#.......#.|..#.....#..|...#####...', dot: '#'
};
const SHEET = 160, BLUE = [.34, .60, 1], RED = [1, .30, .20], WHITE = [.95, .94, .86], GOLD = [1, .74, .18], GREEN = [.34, .95, .50], DIM = [.27, .29, .30];
const SIDE = [BLUE, RED];

// ---------- the sheet: red channel = the picture, green channel = a dark edge round it, so it can be read in front of anything ----------
function sheet() {
  const D = new Uint8Array(SHEET * SHEET * 4), at = {}; let x = 1, y = 1, row = 0;
  const add = (name, s) => {
    const r = s.split('|'), w = Math.max(...r.map(q => q.length)) + 2, h = r.length + 2; if (x + w > SHEET - 1) { x = 1; y += row + 1; row = 0; }
    const on = (i, j) => j >= 0 && j < r.length && r[j][i] === '#';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((y + j) * SHEET + x + i) * 4, a = i - 1, b = j - 1; if (on(a, b)) D[o] = 255; else if ([-1, 0, 1].some(p => [-1, 0, 1].some(q => on(a + p, b + q)))) D[o + 1] = 255; }
    at[name] = [x, y, w, h]; x += w + 1; row = Math.max(row, h); };
  for (const k in PIC) add(k, PIC[k]);
  for (const c of '0123456789:') { add('B' + c, BIG[c]); add('S' + c, SMALL[c] || '.|#|.|.|#|.|.'); }
  const t = new THREE.DataTexture(D, SHEET, SHEET); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return { t, at }; }

// iP: a point in the world, and the size of one pixel there (negative: grows with the distance, so it always looks the same size). iO: where the picture sits, in pixels
const VS = `precision highp float; in vec4 iP, iO, iU, iC; out vec2 q; out vec4 c;
void main(){ vec3 to = cameraPosition - iP.xyz; float d = length(to), k = iP.w > 0. ? iP.w : -iP.w*d; vec3 r = normalize(cross(vec3(0., 1., 0.), to)), u = cross(to/d, r);
  vec2 p = iO.xy + position.xy*iO.zw; q = (iU.xy + vec2(position.x, 1. - position.y)*iU.zw)/${SHEET}.; c = iC; gl_Position = projectionMatrix*(viewMatrix*vec4(iP.xyz + (r*p.x + u*p.y)*k, 1.)); }`;
const FS = 'precision highp float; uniform sampler2D map; in vec2 q; in vec4 c; out vec4 o; void main(){ vec4 t = texture(map, q); if (t.r > .5) o = vec4(c.rgb, 1.); else if (t.g > .5 && c.a > .5) o = vec4(.02, .025, .03, 1.); else discard; }';
const MOST = 220;

export class Hud {
  constructor(G, modes) {
    this.G = G; this.modes = modes; const { t, at } = sheet(); this.at = at;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.b = {}; for (const k of ['iP', 'iO', 'iU', 'iC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.b[k] = a; }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { map: { value: t } }, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1010; this.mesh.visible = false; G.scene.add(this.mesh); this.n = 0; this.yaw = 0; this.pitch = 0; this.p = V(); this.set = false; this.panel = 0; this.tick = 0; }
  hide() { this.mesh.visible = false; this.set = false; this.panel = 0; }
  verdict() { this.panel = 1; this.age = 0; }

  // one picture: p = the point in the world, k = size of a pixel, x and y = its middle and its top in pixels, z = how much bigger
  put(name, p, k, x, y, c, z = 1) {
    const u = this.at[name]; if (!u || this.n >= MOST) return; const o = this.n++ * 4, { iP, iO, iU, iC } = this.b; iP.array.set([p.x, p.y, p.z, k], o); iO.array.set([Math.round(x * 2) / 2 - u[2] * z / 2, y - (u[3] - 1) * z, u[2] * z, u[3] * z], o); iU.array.set(u, o); iC.array.set([c[0], c[1], c[2], 1], o); }
  // a plain block, w wide and h high, from its top left corner
  bar(p, k, x, y, w, h, c) { const u = this.at.dot; if (this.n >= MOST || w <= 0) return; const o = this.n++ * 4, { iP, iO, iU, iC } = this.b; iP.array.set([p.x, p.y, p.z, k], o); iO.array.set([x, y - h, w, h], o); iU.array.set([u[0] + 1, u[1] + 1, 1, 1], o); iC.array.set([c[0], c[1], c[2], 0], o); }
  // a number, centred on x. F: 'B' big or 'S' small figures
  number(s, p, k, x, y, c, F = 'S', z = 1) { const l = [...String(s)], gap = F === 'B' ? 0 : -1, w = l.map(q => (this.at[F + q] || [0, 0, 5])[2]), all = w.reduce((a, b) => a + b, 0) + gap * (l.length - 1); let i = x - all * z / 2; l.forEach((q, n) => { this.put(F + q, p, k, i + w[n] * z / 2, y, c, z); i += (w[n] + gap) * z; }); }
  gauge(p, k, x, y, w, h, f, c) { this.bar(p, k, x - w / 2 - 1, y + 1, w + 2, h + 2, [.02, .025, .03]); this.bar(p, k, x - w / 2, y, w, h, DIM); this.bar(p, k, x - w / 2, y, w * clamp(f, 0, 1), h, c); }

  // ---------- the strip ----------
  strip() {
    if (this.modes.script) { this.modes.script.strip(this, this.p, .0046); return; }
    const M = this.modes, G = this.G, p = this.p, k = .0046, S = M.STAGE_, live = M.live, s = Math.ceil(M.clock - .02), sc = G.match.score, late = live && s <= 20;
    this.number(Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0'), p, k, 0, 5, late && s % 2 ? RED : live ? WHITE : GOLD, 'B');
    for (const t of [ATTACK, DEFEND]) {
      const d = t ? 1 : -1, all = G.bodies().filter(b => b.team === t), n = all.filter(b => !b.dead).length, most = Math.max(5, all.length, this.crowd ? this.crowd[t] : 0); this.crowd = this.crowd || [5, 5]; if (!live) this.crowd[t] = Math.max(5, all.length);
      for (let i = 0; i < Math.min(8, most); i++) this.put('man', p, k, d * (27 + i * 5), 5, i < n ? SIDE[t] : DIM);
      this.put(t ? 'mask' : 'helmet', p, k, d * (27 + Math.min(8, most) * 5 + 6), 5, SIDE[t]);
      for (let i = 0; i < 4; i++) this.bar(p, k, d > 0 ? 25 + i * 7 : -31 - i * 7, -8, 6, 3, i < sc[t] ? SIDE[t] : DIM);
    }
    // the middle: what is going on
    const y = -9; if (M.stage === S.WARMUP) this.put('wait', p, k, 0, y, GOLD); else if (M.stage === S.PREP) this.put('lock', p, k, 0, y, GOLD);
    else if (M.kind === 'vip') this.vipLine(p, k, y); else if (M.kind === 'hostage') this.hostageLine(p, k, y);
    // the progress bar: a pick-up, or somebody working on the ropes
    const z = M.zones.list.find(q => q.progress > .01), H = M.escort.progress;
    if (z && M.stage !== S.SUMMARY) { const c = z.contested ? (this.tick * 4 % 1 < .5 ? RED : DIM) : GREEN; this.put(icon(z), p, k, -35, -22, c); this.gauge(p, k, 4, -25, 60, 4, z.progress, c); }
    else if (H > .01) { this.put('knot', p, k, -35, -22, WHITE); this.gauge(p, k, 4, -25, 60, 4, H, WHITE); } }
  vipLine(p, k, y) {
    const M = this.modes, v = M.vip, mine = v.id === this.G.player.id; if (v.lost) { this.put('star', p, k, -7, y, DIM); this.put('skull', p, k, 7, y, RED); return; }
    const seen = v.spotted > 0, x = seen ? -7 : 0; this.put('star', p, k, x, y, GOLD); if (seen) this.put('eye', p, k, 8, y - 2, RED);
    if (v.friend && M.live) { this.put('shield', p, k, -24, y - 1, v.armour > 0 ? WHITE : DIM); this.gauge(p, k, -24, y - 11, 8, 2, v.armour / VEST, WHITE); }
    if (mine && M.live) { this.put('ring', p, k, 24, y, v.ready > 0 ? DIM : GOLD); this.gauge(p, k, 24, y - 13, 9, 2, 1 - v.ready / FLARE, GOLD); }                // your flare: full means ready
    if (!mine && M.live && v.boost(this.G.player) > 1) this.put('follow', p, k, 24, y - 1, GOLD); }                                                     // you are close enough to him to be quicker
  hostageLine(p, k, y) { const s = this.modes.hostage.state; this.put('sack', p, k, -7, y, s === 5 ? DIM : WHITE); this.put(['knot', 'knot', 'follow', 'hand', 'check', 'skull'][s] || 'knot', p, k, 8, y - 1, s === 5 ? RED : s === 1 || !s ? WHITE : GREEN); }

  // ---------- the panel after a round ----------
  score() {
    const M = this.modes, p = this.q || (this.q = V()), k = .0062, w = M.winner, sc = this.G.match.score; if (w < 0) return; const e = Math.min(1, this.age * 5); if (M.script) { M.script.score(this, p, k, e); return; }
    this.put(w ? 'mask' : 'helmet', p, k * e, 0, 30, SIDE[w], 2);
    const why = { 1: M.kind === 'vip' ? 'star' : 'sack', 2: 'skull', 3: 'wait', 4: 'star', 5: 'sack' }[M.why]; if (why) { this.put(why, p, k * e, M.why === 2 || M.why === 3 ? 0 : -8, 6, M.why === 2 ? SIDE[1 - w] : WHITE); if (M.why === 1) this.put('check', p, k * e, 8, 4, GREEN); if (M.why > 3) this.put('skull', p, k * e, 8, 5, RED); }
    for (const t of [ATTACK, DEFEND]) for (let i = 0; i < 4; i++) { const x = t ? 6 + i * 9 : -13 - i * 9, n = i === sc[t] - 1 && t === w && this.tick * 3 % 1 < .4; this.bar(p, k * e, x, -11, 7, 5, i < sc[t] && !n ? SIDE[t] : DIM); }
    if (M.round === 3 && Math.max(...sc) < 4) this.put('swap', p, k * e, 0, -22, GOLD); }                                                                 // half-time: the teams change sides

  // ---------- markers in the world ----------
  marks(eye) {
    if (this.modes.script) { this.modes.script.marks(this, eye); return; }
    const M = this.modes, G = this.G, P = G.player, k = -.0029, side = P.playing ? P.team : -1, away = p => Math.max(1, Math.round(eye.distanceTo(p)));
    if (M.stage === M.STAGE_.WARMUP || M.stage === M.STAGE_.SUMMARY) return;
    for (const z of M.zones.active) {
      if (P.playing && z.has(eye.x, eye.z) && Math.abs(eye.y - z.mid.y - 1.4) < 2 && M.live) continue; const p = a1.copy(z.mid); p.y += 2.15; const c = z.contested ? (this.tick * 4 % 1 < .5 ? RED : WHITE) : z.progress > 0 ? WHITE : GREEN; this.put(icon(z), p, k, 0, 9, c); this.number(away(z.mid), p, k, 0, -3, WHITE);
      if (z.progress > .01) for (let i = 0; i < 5; i++) this.bar(p, k, -17 + i * 7, 17, 6, 3, z.progress * 5 > i + .5 ? c : DIM); }
    const over = (b, name, c, big = 1) => { if (!b || b.dead || !b.av || b === P) return; const h = b.av.headJ, d = eye.distanceTo(h); if (P.playing && d < 2.2) return; const p = a2.set(h.x, h.y + .42 + d * .012, h.z); this.put(name, p, k * big, 0, 9, c); this.number(away(h), p, k, 0, -3, WHITE); };
    if (M.kind === 'vip') { const v = M.vip; if (side !== DEFEND) { const call = v.call > 0; over(v.body, 'star', GOLD, call ? 1.25 + .35 * Math.sin(this.tick * 9) : 1); if (call && v.body !== P) { const p = a2.copy(v.at), s = 1 + (this.tick * 1.1 % 1) * 3; this.put('ring', p, k, 0, 5.5 * s, GOLD, s); } } else if (v.spotted > 0 && M.live) over(v.body, 'star', RED); }
    if (M.kind === 'hostage') { const H = M.hostage; if (H.body && (side !== ATTACK || H.found)) over(H.body, 'sack', H.free ? GREEN : WHITE); } }

  update(dt) {
    const G = this.G, P = G.player, L = G.lobby && G.lobby.on; if (!this.modes.on || G.hall.on || L || P.away || P.dead && P.deadT < 1.2) { this.mesh.visible = false; return; }
    this.tick += dt; const cam = P.playing ? G.rig.head : G.fx.eye || G.cam.position, f = P.playing ? a1.set(0, 0, -1).applyQuaternion(G.rig.hq) : G.cam.getWorldDirection(a1), yaw = Math.atan2(f.x, f.z), pitch = Math.asin(clamp(f.y, -1, 1));
    // follows the head, but lets it look round a little first
    if (!this.set) { this.set = true; this.yaw = yaw; this.pitch = pitch; } const dy = ((yaw - this.yaw + Math.PI * 3) % TURN) - Math.PI, dp = pitch - this.pitch, ease = Math.min(1, dt * 6), slack = (d, s) => Math.sign(d) * Math.max(0, Math.abs(d) - s); this.yaw += slack(dy, .13) * ease + dy * Math.min(1, dt * .8); this.pitch += slack(dp, .10) * ease + dp * Math.min(1, dt * .8);
    const place = (o, up, d) => { const e = clamp(this.pitch + up, -1.35, 1.35); return o.set(Math.sin(this.yaw) * Math.cos(e), Math.sin(e), Math.cos(this.yaw) * Math.cos(e)).multiplyScalar(d).add(cam); };
    this.n = 0; this.marks(cam); place(this.p, .33, 1.45); this.strip(); if (this.panel && this.modes.stage === this.modes.STAGE_.SUMMARY) { this.age += dt; place(this.q || (this.q = V()), .06, 1.5); this.score(); }
    this.g.instanceCount = this.n; for (const k in this.b) this.b[k].needsUpdate = true; this.mesh.visible = this.n > 0; }
}
const icon = z => ({ van: 'van', rail: 'van', heli: 'heli', hoist: 'hoist', gate: 'gate' })[z.spec.kind];
