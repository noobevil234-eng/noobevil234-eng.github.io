// SWAT vs Bandits: a VR fight for two teams, first to 50 kills, then two minutes together in the station. This file starts everything and runs the clock.
import * as THREE from 'three';
import { loadGLB, buildCity, buildHall, pictures, pixelTexture, material, look, clamp, lerp, rnd, pick } from './look.js';
import { World } from './world.js';
import { PLACES, weather, below } from './places.js';
import { MAPS, MODES } from './choices.js';
import { loadModel, Avatar } from './avatar.js';
import { Bin, M4, SMG, Shotgun, Drill, Bottle, Lighter, Mag, Shell, Part, ROUNDS } from './items.js';
import { Fx, Visor } from './fx.js';
import { Sound, Voices } from './audio.js';
import { Rig } from './rig.js';
import { Actor, dress } from './actors.js';
import { Match, GOAL } from './match.js';
import { Hall } from './hall.js';
import { Player } from './player.js';
import { connect } from './net.js';
import { LMG, Belt, Roll, layout, bind } from './swat.js';
import { Strike } from './strike.js';
import { Lobby } from './lobby.js';
import { Loot } from './loot.js';
import { Ear } from './ear.js';
import { Grips, shackle } from './grips.js';
import { Smoke } from './kit.js';
import { Rescue } from './rescue.js';
import { GameModeManager } from './gamemode.js';
import { Lifts } from './lift.js';
import { Ladders } from './ladder.js';
import { Knives } from './knife.js';
import { Syringe, Vial, ROOM, layout as needles } from './needle.js';
import { Pieces } from './pieces.js';
import { Doors } from './doors.js';
import { band } from './bands.js';
import './carbine.js';
import { Prefs } from './prefs.js';
import { Menu } from './menu.js';
import { StaffMenu } from './staffmenu.js';
import { Profile } from './profile.js';
import { tape } from './tapes.js';
import { Staff, deviceId } from './staff.js';
import { Puke } from './puke.js';
import { staffLooks } from './looks.js';
import { Esp } from './esp.js';
import { toyKit } from './carbine.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = id => document.getElementById(id), q = new URLSearchParams(location.search), TEST = q.has('test'), a1 = V(), a2 = V();

const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x999770); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.info.autoReset = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .04, 320), G = { scene, actors: new Map(), models: [], player: null, spots: [], places: [], place: null, radioTalk: false, prefs: new Prefs(), profile: new Profile(), staff: new Staff() }; scene.matrixWorldAutoUpdate = true; G.cam = camera;
const size = () => { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, G.prefs.look.ratio)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }; addEventListener('resize', size); G.resize = size;
const ring = $('ring'), show = k => { ring.style.strokeDashoffset = String(276 * (1 - k)); };

async function boot() {
  size(); let got = 0; const all = 19.95e6, bump = n => { got += n; show(Math.min(.94, got / all)); }, A = 'assets/', snd = G.snd = new Sound();
  const json = f => fetch(A + f).then(r => r.json()), plans = MAPS.map(m => PLACES[m.id]), [maps, station, stops, gear, swat, duty, rescue, blades, hunt, needle, fxImg, ...ppl] = await Promise.all([Promise.all(plans.map(p => Promise.all([loadGLB(A + p.files[0], bump), json(p.files[1])]))), loadGLB(A + 'hall_2.glb', bump), json('hall.json'), loadGLB(A + 'gear_2.glb', bump), loadGLB(A + 'swat_gear.glb', bump), loadGLB(A + 'duty.glb', bump), loadGLB(A + 'rescue.glb', bump), loadGLB(A + 'knife.glb', bump), loadGLB(A + 'hunt_2.glb', bump), loadGLB(A + 'needle.glb', bump), fetch(A + 'fx_2.png').then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), ...['swat_urban', 'swat_woodland', 'bandit', 'bandit_2', 'vip', 'hostage_3', 'killer_2', 'bandit_3', 'swat_visor', 'bandit_4'].map(n => loadGLB(A + n + '.glb', bump)), Promise.all(['sounds_2.bin', 'sounds_cuffs.bin', 'sounds_modes.bin', 'sounds_knife.bin', 'sounds_lift.bin', 'sounds_hunt_2.bin', 'sounds_needle.bin'].map(f => snd.load(A + f).catch(() => { })))]); ppl.pop();
  // the city comes first: the other places borrow its pictures
  const city = maps[0][0], C = G.city = await buildCity(renderer, city), town = G.town = new THREE.Group(); scene.add(town, C.sky); for (const [i, p] of plans.entries()) { const [glb, level] = maps[i], H = i ? buildHall(glb, { ...C.tex, ...await pictures(glb) }) : C; H.group.visible = !i; town.add(H.group); G.places.push({ ...p, i, level, group: H.group, parts: H.parts, pieces: level.see ? new Pieces(level, H.group) : null, world: new World(p.bars ? { ...level, bars: p.bars } : level, H.solid, p.bomb && p.bomb.thin, H.soft) }); }
  G.place = G.places[0]; G.world = G.place.world; G.models = await Promise.all(ppl.map(loadModel)); G.models.forEach((m, i) => { m.team = [0, 0, 1, 1, 0, 2, 1, 1, 0, 1][i]; m.kind = ['', '', '', '', 'vip', 'hostage', 'killer', 'fur', 'visor', 'parka'][i]; }); staffLooks(G.models); const gearTex = pixelTexture(await gear.image(0), false), fxTex = pixelTexture(fxImg, false); fxTex.minFilter = THREE.NearestFilter; fxTex.generateMipmaps = false;
  const kits = {}; await Promise.all(swat.g.materials.map(async (m, i) => { kits[m.name] = pixelTexture(await swat.image(swat.g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source), false); })); G.bin = new Bin(C, city, gear, gearTex, swat, kits); G.bin.add(duty, pixelTexture(await duty.image(0), false), 'Duty_Kit'); G.bin.add(blades, pixelTexture(await blades.image(0), false), 'Knife_Kit'); G.bin.add(hunt, pixelTexture(await hunt.image(0), false), 'Hunt_Kit'); G.bin.add(needle, pixelTexture(await needle.image(0), false), 'Syringe_Kit'); toyKit(G.bin, pixelTexture); G.rescue = new Rescue(G, rescue, pixelTexture(await rescue.image(0), false)); G.fx = new Fx(scene, fxTex, G.world, G.bin); G.fx.onCase = p => snd.play('case', p, { v: .5, ref: .8 }); G.rig = new Rig(renderer, camera, scene); G.visor = new Visor(camera, fxImg); G.voices = new Voices(snd); G.menu = new Menu(G, renderer); G.staffMenu = new StaffMenu(G, renderer); G.loot = new Loot(G); G.ear = new Ear(G); G.grips = new Grips(G); G.smoke = new Smoke(G); G.lifts = new Lifts(G); G.ladders = new Ladders(G); G.doors = new Doors(G); G.knives = new Knives(G); G.match = new Match(G); G.puke = new Puke(G); G.esp = new Esp(G); G.modes = new GameModeManager(G); G.player = new Player(G); G.match.myLook(); tables(city); boards(); G.strike = new Strike(G, renderer, camera); G.hall = new Hall(G, renderer, station, stops); G.lobby = new Lobby(G, renderer, camera); G.setPlace(Math.max(0, MAPS.findIndex(m => m.id === q.get('map')))); G.match.map = G.place.i; G.match.mode = Math.max(0, MODES.findIndex(m => m.id === q.get('mode'))); G.modes.start(MODES[G.match.mode].id); show(1);
  G.match.update(0); renderer.compile(scene, camera); renderer.setAnimationLoop(frame); $('load').hidden = true; G.ready = true; if (TEST) window.G = Object.assign(G, { THREE, renderer, camera, look, rnd }); door();
}

// ---------- from one map to another ----------
G.weather = () => weather(G, renderer);
G.setPlace = k => { const p = G.places[k] || G.places[0], old = G.place; if (p === old && furnished === p) return; old.group.visible = false; p.group.visible = true; G.place = p; G.world = G.fx.w = p.world; G.weather(); G.fx.wipe(); G.puke.wipe(); furnish(p); G.strike.move(p); G.lifts.move(p); G.ladders.move(p); G.doors.move(p); show_.cut = 1; show_.t = 0; };

// ---------- things the rest of the game asks for ----------
const pool = Array.from({ length: 24 }, () => []);
G.takeBody = k => { const av = pool[k].pop() || dress(new Avatar(G.models[k]), G.bin); av.k = k; av.marks = []; if (av.radio) av.radio.visible = true; for (const i of [0, 1]) bind(av, i, 0); shackle(av, ''); av.group.visible = true; av.pull = []; scene.add(av.group); return av; };
G.putBack = av => { if (!av || av.home) return; band(av, -1); tape(av, null); if (av.cans) for (const c of av.cans) c.visible = true; av.group.removeFromParent(); av.onStep = av.onThud = null; av.dead = false; av.rag = null; if (pool[av.k] && !pool[av.k].includes(av)) pool[av.k].push(av); };
// name tapes: real people's names on their chests, yours on your own. Computer players have none
const tapes = () => { const M = G.match, P = G.player; for (const a of G.actors.values()) if (!a.dead && a.av) tape(a.av, bot(a) ? null : M.names.get(a.id), M.roles.get(a.id)); if (P.av) tape(P.av, P.playing ? G.profile.name : null, G.staff.role); };
let list = []; G.bodies = () => list; const gather = () => { list = []; for (const a of G.actors.values()) if (a.av) list.push(a); if (G.player && G.player.playing) list.push(G.player); };
// Everybody has a place of his own, real people in front of the computer players. That is how twenty games agree about it without asking each other
const real = team => { const M = G.match; return M.people.filter(id => M.body(id) && M.body(id).team === team).sort(); }, bot = a => String(a.id).startsWith('bot'), turn = (team, who) => { const l = real(team); return Math.max(0, bot(who) ? l.length + [...G.actors.values()].filter(a => a.team === team && bot(a)).indexOf(who) : l.indexOf(who.id)); };
const lately = new WeakMap(), nearest = (s, who) => { let d = 99; for (const b of [...G.actors.values(), ...(G.player.playing ? [G.player] : [])]) if (b !== who && !b.dead && b.av) { const l = !b.brain && b.buf && b.buf.length ? b.buf[b.buf.length - 1][1] : null; d = Math.min(d, l ? Math.hypot(l[1] / 500 - s[0], l[3] / 500 - s[1]) : Math.hypot(b.av.hips.x - s[0], b.av.hips.z - s[1])); } return d; };
// who: the player or the computer player it is for. start: a round begins and everybody comes at once; otherwise it is somebody who comes back, and he gets the emptiest place
// Two people who come into the station in the same moment can't see each other yet, and may have picked the same place: whoever has the greater number takes another one
let here = null; const apart = () => { const M = G.match, P = G.player; if (M.phase !== 2 || !P.playing || P.dead || M.time - here[1] > 3 || Math.hypot(P.px - here[0][0], P.pz - here[0][1]) > .45) { here = null; return; } for (const a of G.actors.values()) { const l = !a.brain && !a.dead && !bot(a) && String(a.id) < String(P.id) && a.buf.length ? a.buf[a.buf.length - 1][1] : null; if (l && Math.hypot(l[1] / 500 - P.px, l[3] / 500 - P.pz) < .55) { P.spawn(false, true); return; } } };
G.freeSpawn = (team, who, start) => {
  const M = G.match; if (M.phase === 2) { const k = turn(team, who); if (!bot(who)) for (let n = 0; n < 10; n++) { const s = G.hall.place(team, k + n); if (nearest(s, who) > .8 || n === 9) { if (who === G.player) here = [s, M.time]; return s; } } return G.hall.place(team, k); }
  const l = G.modes.spawns(team, who) || G.world.spawn[team ? 'b' : 's']; if (l.length === 1) return l[0]; let best = l[0], bd = -1e9; if (start) best = l[turn(team, who) % l.length]; else for (const s of l) { const d = Math.min(9 + rnd(2), nearest(s, who) + rnd(.4)) - (M.time - (lately.get(s) ?? -9) < .9 ? 50 : 0); if (d > bd) { bd = d; best = s; } } lately.set(best, M.time); return best; };
G.flat = c => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { c: { value: new THREE.Vector3(...c) } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; uniform vec3 c; out vec4 o; void main(){ o = vec4(c, 1.); }' });
G.looseBottle = lit => { const b = new Bottle(G.bin); b.lit = lit; scene.add(b.root); b.root.matrixAutoUpdate = false; return b; };
G.finale = team => { const s = G.snd; s.play('bell', null, { v: .9, wob: 0 }); s.play('horn', null, { v: .85, wob: 0, r: G.modes.script || team === (G.player.playing ? G.player.team : team) ? 1.45 : .8, late: 1.5 }); };

// ---------- the two weapon tables: take what you like, there is always another one ----------
// home: where a thing lies in the city. On another map everything on the table moves along with the table
let furnished = null; const lay = (what, side, m, home, box, make, light, team) => { const s = { what, side, m, mat: m.material, home, make, light, team, gone: 0, mid: V(), mid0: box.getCenter(V()).applyMatrix4(home), off: V(), near(p) { a1.copy(p).sub(s.off).applyMatrix4(inv); return box.distanceToPoint(a1); } }, inv = home.clone().invert(); m.matrixAutoUpdate = false; G.town.add(m); G.spots.push(s); };
function furnish(p) { furnished = p; for (const s of G.spots) { s.off.set(...p.shift[s.side]); s.m.matrix.copy(s.home).setPosition(a1.setFromMatrixPosition(s.home).add(s.off)); s.m.matrixWorldNeedsUpdate = true; s.mid.copy(s.mid0).add(s.off); s.gone = 0; s.light(p, s.mat.uniforms.amb.value); } screens.forEach((b, t) => { b.position.set(...p.board[t]); }); }
function tables(city) {
  const g = city.g, name = i => g.meshes[g.nodes[i].mesh].name; for (const [side, tb, lamp] of [[0, 'GunTable_01', 'table'], [1, 'BanditGunTable_01', 'loot']]) for (const c of g.nodes[city.find(tb)].children || []) {
    const n = g.nodes[c]; if (!n.name.startsWith('Pickup_')) continue; const what = n.name.slice(7), inv = city.world[c].clone().invert(), l = [], add = i => { if (g.nodes[i].mesh !== undefined) l.push([name(i), inv.clone().multiply(city.world[i])]); for (const k of g.nodes[i].children || []) add(k); }; add(c); const w = G.bin.weldAt(l);
    const make = () => { const B = G.bin; if (what === 'M4_Carbine') { const x = new M4(B); x.chamber = true; return x; } if (what === 'Scrap_SMG') { const x = new SMG(B); x.cocked = true; return x; } if (what === 'Pipe_Shotgun') return new Shotgun(B); if (what === 'Cordless_Drill') return new Drill(B); if (what.startsWith('Fire_Bottle')) return new Bottle(B); if (what === 'Lighter') return new Lighter(B); if (what === 'Shells') return new Shell(B); if (what === 'SMG_Mag' || what.startsWith('Mag_')) return new Mag(B, what, ROUNDS[what]); return new Part(B, what); };
    const home = city.world[c].clone(), dz = side && ROOM[what]; if (dz) home.premultiply(new THREE.Matrix4().makeTranslation(a1.set(0, 0, 1).transformDirection(city.world[city.find(tb)]).multiplyScalar(dz)));
    lay(what, side, new THREE.Mesh(w.geo, material(G.bin.tex[w.kit])), home, w.geo.boundingBox, make, (p, out) => out.set(...p.level.gloom[lamp]));
  }
  // the bandits' health needle and two spare glasses for it lie in front of the guns. Only they can take these
  { const at = city.world[city.find('BanditGunTable_01')], B = G.bin; for (const { what, list } of needles(B)) { const w = B.weldAt(list); lay(what, 1, new THREE.Mesh(w.geo, material(B.tex[w.kit])), at.clone(), w.geo.boundingBox, () => what === 'Health_Needle' ? new Syringe(B) : new Vial(B), (p, out) => out.set(...p.level.gloom.loot), 1); } }
  // the SWAT team's second table: the machine gun, its belts and the bandages. Only they can take these
  const at = city.world[city.find('HeavyTable_01')], B = G.bin, make = { LMG() { const x = new LMG(B); x.cocked = true; return x; }, Belt: () => new Belt(B), Bandage: () => new Roll(B) };
  for (const { what, list, box } of layout(B, .86)) { const put = l => B.weldAt(l.map(([n, m]) => [n, at.clone().multiply(m)])).geo, geo = put(list); lay(what, 0, new THREE.Mesh(geo, material(B.tex.Swat_Kit)), new THREE.Matrix4(), (box ? put(box) : geo).boundingBox, make[what], (p, out) => p.world.light(-2.55 + p.shift[0][0], 51.2 + p.shift[0][2], out, p.shift[0][1] + .5).multiplyScalar(1.12), 0); } }
function shelves(dt) { const P = G.player; for (const s of G.spots) { if (s.gone > 0) { s.gone -= dt; if (s.gone <= 0 && P.playing && G.rig.hands.some(h => s.mid.distanceTo(h.p) < .30)) s.gone = .2; } s.m.visible = !(s.gone > 0); let g = 0; if (P.playing && (s.team === undefined || s.team === P.team || G.modes.mixed) && G.modes.tables(P)) for (const i of [0, 1]) if (!P.st[i].item && !P.st[i].role && s.near(G.rig.hands[i].p) < .10) g = .30; s.mat.uniforms.glow.value = lerp(s.mat.uniforms.glow.value, g, Math.min(1, dt * 14)); } }

// ---------- the score board in each base: one lamp for every kill, no numbers ----------
let lamps = []; const screens = [];
function boards() {
  const W = 5.2, H = 1.12, metal = material(G.city.tex.Metal), back = new THREE.BoxGeometry(W, H, .08); { const u = back.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4, u.getY(i) * 1); } metal.uniforms.amb.value.set(.42, .40, .34); const icon = (r, sheet) => { const p = new THREE.PlaneGeometry(.40, .40), u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (r[0] + u.getX(i) * r[2]) / 1024, (r[1] + (1 - u.getY(i)) * r[3]) / 512); return new THREE.Mesh(p, sheet); }, cut = material(G.city.tex.Cutouts, { cut: true, glow: .25 }); cut.uniforms.amb.value.set(.8, .8, .75);
  const geo = new THREE.PlaneGeometry(.115, .135), mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec3 c; out vec2 q; void main(){ c = instanceColor; q = uv; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; in vec3 c; in vec2 q; out vec4 o; void main(){ vec2 g = floor(q*8.); if ((g.x < 1. || g.x > 6.) && (g.y < 1. || g.y > 6.)) discard; float e = g.x < 1. || g.y < 1. || g.x > 6. || g.y > 6. ? .55 : g.x < 4. && g.y > 3. ? 1.25 : 1.; o = vec4(c*e, 1.); }' });
  for (const r of [0, Math.PI]) { const b = new THREE.Group(), l = new THREE.InstancedMesh(geo, mat, 2 * GOAL); let n = 0; l.frustumCulled = false; b.rotation.y = r; b.add(new THREE.Mesh(back, metal), l); for (const t of [0, 1]) { const i = icon(ICONS[t], cut); i.position.set(-W / 2 + .30, t ? -.27 : .27, .05); b.add(i); for (let k = 0; k < GOAL; k++) l.setMatrixAt(n++, new THREE.Matrix4().makeTranslation(-W / 2 + .66 + (k % 25) * .182, (t ? -.27 : .27) + (k < 25 ? .085 : -.085), .046)); } l.instanceMatrix.needsUpdate = true; G.town.add(b); lamps.push(l); screens.push(b); } lamps.old = ''; score(0); }
const ICONS = [[514, 134, 80, 80], [598, 134, 80, 80]], LIT = [new THREE.Color(.24, .58, 1), new THREE.Color(1, .20, .12)], OFF = [new THREE.Color(.05, .07, .10), new THREE.Color(.10, .05, .045)];
function score(now) { const M = G.match, blink = M.phase && Math.floor(now * 4) % 2, rounds = G.modes.on, part = 25 / G.modes.goal, key = M.score.join() + M.phase + blink + rounds + part; if (key === lamps.old) return; lamps.old = key; for (const l of lamps) { let n = 0; for (const t of [0, 1]) for (let k = 0; k < GOAL; k++) l.setColorAt(n++, (rounds ? Math.floor(k % 25 / part) < M.score[t] && k % 25 % part < part - .95 : k < M.score[t]) && !(blink && M.winner === t) ? LIT[t] : OFF[t]); l.instanceColor.needsUpdate = true; } }

// ---------- before you put the headset on: the camera follows the fight ----------
const show_ = { who: null, t: 0, p: V(0, 3, 30), at: V(0, 1.4, 10) };
function watch(dt) { show_.t -= dt; if (!show_.who || show_.who.dead || show_.t < 0 || !G.actors.has(show_.who.id)) { const l = [...G.actors.values()].filter(a => !a.dead), hot = l.filter(a => a.brain && a.brain.target); show_.who = pick(hot.length ? hot : l); show_.t = 11; show_.cut = 1; } const w = show_.who; if (!w || !w.av) return; const f = w.pose.yaw + .32, h = w.pose.head, want = a1.set(h.x - Math.sin(f) * 2.5 - Math.cos(f) * .55, h.y + .42, h.z - Math.cos(f) * 2.5 + Math.sin(f) * .55), d = a2.copy(want).sub(h), l = d.length(); d.divideScalar(l); const t = G.world.ray(h, d, l + .25); if (t < l + .25) want.copy(h).addScaledVector(d, Math.max(.35, t - .25)); show_.near = t < 1.35 ? (show_.near || 0) + dt : 0; if (show_.near > .5) show_.t = 0; const k = show_.cut ? 1 : Math.min(1, dt * 5); show_.cut = 0; show_.p.lerp(want, k); show_.at.lerp(a2.set(h.x + Math.sin(f) * 7, h.y - .35, h.z + Math.cos(f) * 7), k); G.rig.group.position.set(0, 0, 0); G.rig.group.quaternion.identity(); camera.position.copy(show_.p); camera.lookAt(show_.at); G.rig.head.copy(show_.p); }

// ---------- one tick ----------
let last = 0, expo = 1.4, net = null, tock = 0, nudge = 0, range = 0, named = 0;
G.profile.on(k => { if (k === 'name') named = 0; }); G.staff.on(() => { named = 0; G.match.myRole(); G.match.myLook(); });     // so does signing in or out as staff                                     // a new name goes to the others at once
// can this one hear you, or will he in a moment? Whoever cannot does not get your voice at all. On the radio everybody gets it: somebody may have taken one from a dead man
const audible = id => { const P = G.player, a = G.actors.get(id); if (!a || G.match.muted.has(P.id)) return false; if (P.radioIn) return true; const p = a.dead ? a.ghost : a.pose.head; return !!p && G.rig.head.distanceTo(p) < G.voices.span[1] + 7; };
function frame(ms, xrf) {
  const now = ms / 1000, dt = clamp(now - last, .001, .05); last = now; tick(dt, xrf, now); paint(); }
const paint = () => { if (!G.lobby.paint() && !G.strike.paint()) renderer.render(scene, camera); };
function tick(dt, xrf, now) {
  beat = performance.now(); if (G.lobby.on) { if (G.snd.ctx && G.snd.ctx.state === 'suspended' && beat > nudge) { nudge = beat + 900; G.snd.resume(); } if (G.rig.read(renderer.xr.isPresenting ? xrf : null)) G.lobby.update(dt); return; }      // choosing a team: the city waits
  if (wantNet && !net && !dialing && G.player.playing && beat > again) online(); if (G.player.playing && G.snd.ctx && G.snd.ctx.state === 'suspended' && beat > nudge) { nudge = beat + 900; G.snd.resume(); }
  const P = G.player, M = G.match, rig = G.rig, W = G.world; gather(); G.lifts.update(dt); const seen = rig.read(renderer.xr.isPresenting ? xrf : null); if (P.playing && seen) { if (P.away) { G.menu.close(); G.staffMenu.close(); } else if (G.staffMenu.open) G.staffMenu.update(dt); else { G.menu.update(dt); G.staffMenu.update(dt); } } if (P.playing) { if (seen) P.update(dt); if (here) apart(); } else watch(dt); const eye = P.playing ? rig.head : show_.p; G.fx.eye = eye;
  G.grips.update(); M.update(dt); const t = performance.now(); for (const a of G.actors.values()) { a.update(dt, t); if (a.items[1] && a.items[1].chuck && !a.dead) { const on = a.items[1].spin; if (on && !a.motor && eye.distanceTo(a.pose.head) < 18) a.motor = G.snd.motor(); if (a.motor) { a.rpm = lerp(a.rpm || 0, on ? 1 : 0, Math.min(1, dt * 8)); a.motor.set(a.rpm, a.dig > 0, a.pose.R.p); a.dig = (a.dig || 0) - dt; if (!on && a.rpm < .03) { a.motor.stop(); a.motor = null; } } } else if (a.motor) { a.motor.stop(); a.motor = null; } }
  tapes(); G.esp.update(); G.puke.update(dt); G.smoke.update(dt); G.modes.update(dt); G.loot.update(dt); G.ear.update(dt);
  const was = G.hall.on; G.hall.update(dt); if (P.playing && M.fade > G.visor.dark) G.visor.dark = M.fade;
  const bodies = [...M.corpses.map(c => c.av)]; for (const b of list) if (b.av && !b.dead) bodies.push(b.av); for (const v of bodies) if (v.small) v.small.visible = v.hips.distanceToSquared(eye) < 330;                 // nobody sees the knife on somebody's ankle from eighteen metres away
  G.strike.update(dt); G.knives.update(dt, bodies); G.fx.update(dt, bodies); shelves(dt); score(now); W.light(eye.x, eye.z, a1, eye.y - .5); G.visor.update(dt, a1.y);
  const x = eye.x, z = eye.z, want = G.hall.on ? 1.9 : G.place.expo(x, z, eye.y); if (G.place.pieces && !G.hall.on) G.place.pieces.look(W, x, z, P.playing ? rig.pos.y : eye.y - 1.6); expo += (want - expo) * (was !== G.hall.on ? 1 : Math.min(1, dt * 3)); look.expo.value = expo; if (!G.hall.on) below(G, eye.y);
  if (P.playing) { const f = a1.set(0, 0, -1).applyQuaternion(rig.hq), u = a2.set(0, 1, 0).applyQuaternion(rig.hq); G.snd.listen(rig.head, f, u); G.radioTalk = G.voices.update(dt, id => { const a = G.actors.get(id); if (G.match.muted.has(id)) return null; if (a && a.dead) return P.dead && a.ghost ? { p: a.ghost, radio: false } : null; return a && a.av ? { p: a.pose.head, radio: a.radio && G.modes.hears(a, P) } : null; }, P.anchors.radio); tock += dt; if (net && tock > .06) { tock = 0; net.pose(P.wire()); } if (net && (named -= dt) <= 0) { named = 5; M.myName(); } if (net && (range -= dt) <= 0) { range = .22; net.aim(audible); } } else { camera.getWorldDirection(a1); G.snd.listen(show_.p, a1, a2.set(0, 1, 0)); }
}

// ---------- going online ----------
let wantNet = false, dialing = false, beat = performance.now();
function offline() { const M = G.match, guest = !M.hub; M.cap = null; M.out.clear(); if (net) { net.leave(); net = M.net = G.net = null; } wait.length = 0; for (const a of [...G.actors.values()]) if (!a.brain) { a.gone(); G.actors.delete(a.id); } M.hub = true; M.fillT = 0; G.player.id = 'me'; if (guest) G.modes.takeOver(); }
// headset off, or the app in the background: nothing moves here any more, so step out and come back in when it does
setInterval(() => { if (net && performance.now() - beat > 5000) offline(); }, 1000);
// kicked by staff: no online games until the game is opened again (closed and reopened, or the page reloaded). Nothing is kept on the headset for it;
// the old ten-minute block that older versions saved is thrown away here
let kicked = false; try { localStorage.removeItem('swat-kicked'); } catch (_) { }
// banned by staff: no online games until staff lift it. The database says so (staff.js); a mark on the headset covers the time with no internet
let banned = false, toldBan = false; try { banned = localStorage.getItem('swat-banned') === '1'; } catch (_) { }
const markBan = b => { banned = b; try { if (b) localStorage.setItem('swat-banned', '1'); else localStorage.removeItem('swat-banned'); } catch (_) { } };
G.staff.banned(G.match ? G.match.dev : deviceId()).then(b => { if (b !== null) markBan(b); });
const kickedLeft = () => kicked || banned ? 1 : 0;
G.kickedOut = (ms, ban) => { kicked = true; if (ban) markBan(true); offline(); if (G.menu) G.menu.notice(ban ? 'banned' : 'kicked', ms); };
G.kickedLeft = kickedLeft;
function online() {
  if (banned && !toldBan && G.menu && G.player.playing) { toldBan = true; G.menu.notice('banned', 0); } if (net || dialing || kickedLeft() > 0) return; dialing = true; const M = G.match, P = G.player; connect({
    // whoever becomes the hub numbers his computer players after the ones he has seen, so that a new one is never taken for an old one (or for an old body)
    hello: () => P.team, role(hub, on) { named = 0; M.staffReset(); setTimeout(() => M.applyLooks()); if (hub) for (const a of [...G.actors.values(), ...M.corpses]) { const m = /^bot(\d+)$/.exec(a.id); if (m) M.nextBot = Math.max(M.nextBot, +m[1] + 1); } if (!on) { M.hub = true; P.id = 'me'; for (const a of [...G.actors.values()]) if (!a.brain) { G.actors.delete(a.id); a.gone(); } M.fillT = 0; G.modes.takeOver(); return; } const was = M.hub; M.hub = hub; for (const a of [...G.actors.values()]) if (!a.brain || !hub) { G.actors.delete(a.id); a.gone(); } if (net) P.id = net.id; else later(() => { P.id = net.id; }); if (hub && !was) M.fillT = 0; if (hub && !was) { M.serial += 40; G.modes.takeOver(); } if (!hub) { M.sure = M.asked = false; M.odd = 0; G.modes.yield(); } },
    join(id, wish, back) { if (!G.actors.has(id)) { const a = new Actor(G, id, M.side(wish, back)); a.safe = 2; if (!G.modes.open) { a.sitOut(); a.fresh = true; } G.actors.set(id, a); } }, pose(id, p) { const a = G.actors.get(id); if (a && (a.dead || !(p[0] & 1))) { a.hear(p, performance.now()); if (a.dead) (a.ghost ||= V()).set(p[1] / 500, p[2] / 500, p[3] / 500); } }, leave(id) { M.votes.delete(id); const a = G.actors.get(id); if (a) { G.actors.delete(id); a.gone(); if (M.hub) G.modes.gone(id); } },
    state: pl => M.state(pl.filter(([id]) => id === P.id || G.actors.has(id))), event: (e, from) => M.event(e, from),
    all(d, me) { const t = performance.now(), keep = new Set(); P.id = me; if (d.nm) M.hearNames(d.nm); if (d.sr) M.hearRoles(d.sr); if (d.sl) M.hearLooks(d.sl); if (d.mu) M.hearStaff(d); if ('bc' in d) M.hearCap(d.bc); for (const [id, p, team, hp] of [...d.s, ...(d.b || [])]) { if (id === me) { if (team !== P.team) { if (t < P.placed) continue; const on = P.dead && G.modes.own && G.modes.live; P.newRound(team); if (on) P.watch(); } else if (!P.dead && hp > 0) P.hp = hp; continue; } keep.add(id); let a = G.actors.get(id); if (!a) { a = new Actor(G, id, team); G.actors.set(id, a); if (p[0] & 1) a.sitOut(); } if (a.team !== team) a.setTeam(team); a.hp = hp; if (a.dead) (a.ghost ||= V()).set(p[1] / 500, p[2] / 500, p[3] / 500); if (a.dead && hp > 0 && !(p[0] & 1)) { a.back = (a.back || 0) + 1; if (a.back > 12) { a.back = 0; M.revive(a); } } else a.back = 0; if (!a.dead && hp <= 0 && p[0] & 1) { a.out = (a.out || 0) + 1; if (a.out > 12) { a.out = 0; a.sitOut(); } } else a.out = 0; if (!a.dead) a.hear(p, t); } for (const id of [...G.actors.keys()]) if (!keep.has(id)) { G.actors.get(id).gone(); G.actors.delete(id); } if (d.m) { M.follow(d.m, d.v); if (M.phase !== 2) { G.modes.follow(d.g); if (d.j) G.lifts.follow(d.j); } } }
  }, G.netOpts || {}).then(n => { dialing = false; if (!wantNet) { n.leave(); return; } net = M.net = n; G.net = n; named = 0; for (const f of wait.splice(0)) f(); if (mic) n.setMic(mic); n.onVoice((id, st) => G.voices.add(id, st), id => G.voices.drop(id)); }).catch(() => { dialing = false; again = performance.now() + 15000; });
}
let again = 0; const wait = [], later = f => { net ? f() : wait.push(f); };
let mic = null, asked = false;
async function askMic() { if (asked || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return; asked = true; try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); if (net) net.setMic(mic); } catch (_) { mic = null; } if (mic) G.ear.open(mic); }

// ---------- putting the headset on ----------
addEventListener('pagehide', () => { if (net) net.leave(); });                               // say goodbye, so the others don't have to wait
let busy = false;
function begin(team) { const P = G.player, M = G.match, own = team === 0 || team === 1; if (P.playing) return; G.snd.start(); G.snd.resume(); $('go').hidden = true; if (own && !net) M.fresh(); P.enter(M.side(own ? team : q.get('team') === '1' ? 1 : q.get('team') === '0' ? 0 : -1)); G.visor.dark = 1; G.match.fillT = 0; wantNet = !q.has('solo'); if (wantNet) online(); }
async function enter() {
  if (busy || renderer.xr.isPresenting) return; busy = true; G.snd.start(); G.snd.resume(); try {
    renderer.xr.setFramebufferScaleFactor(G.prefs.look.scale); const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['bounded-floor'] }); renderer.xr.setFoveation && renderer.xr.setFoveation(G.prefs.look.fov); await renderer.xr.setSession(s); try { const r = s.supportedFrameRates; if (r && s.updateTargetFrameRate) { const f = [...r].filter(x => x <= 90).pop(); if (f) s.updateTargetFrameRate(Math.min(f, 72)).catch(() => { }); } } catch (_) { }
    // the first frames bring the head's real height; start once they are in
    const t = setInterval(() => { if (G.rig.lh.y !== 1.6 || !renderer.xr.isPresenting) { clearInterval(t); if (renderer.xr.isPresenting) { $('go').hidden = true; if (/^[01]$/.test(q.get('team') || '')) begin(); else G.lobby.open(); } } }, 60); s.addEventListener('end', leave); for (const e of ['selectstart', 'squeezestart']) s.addEventListener(e, () => G.snd.resume());
  } catch (e) { console.warn(e); } busy = false; }
function leave() { const P = G.player; G.lobby.shut(); P.playing = false; P.group.visible = false; P.reset(); G.visor.clear(); G.visor.dark = G.visor.hurt = 0; wantNet = false; offline(); G.snd.hush(0); G.weather(); $('go').hidden = false; size(); }
async function door() {
  G.menu.web(); G.staffMenu.web(); const go = $('go'), xr = navigator.xr; go.addEventListener('click', () => { askMic(); enter(); }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (G.snd.start()) G.snd.resume(); }, { passive: true }); canvas.addEventListener('click', () => { if (!G.player.playing) show_.t = 0; });               // tap the picture to follow somebody else
  let ok = false; try { ok = !!(xr && await xr.isSessionSupported('immersive-vr')); } catch (_) { } go.hidden = !ok; if (!ok) return;
  // in the Quest app there is no button to press: ask for the microphone, then go straight in
  const quest = /OculusBrowser|Quest|Horizon/i.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || document.referrer.startsWith('android-app://'); if (quest && app) { await Promise.race([askMic(), new Promise(r => setTimeout(r, 12000))]); for (let i = 0; i < 6 && !G.player.playing; i++) { await enter(); await new Promise(r => setTimeout(r, 2500)); } } }
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
Object.assign(G, { air: y => below(G, y), begin, leave, tick, online, askMic, step(dt, n = 1) { for (let i = 0; i < n; i++) { last += dt; tick(dt, null, last); } }, draw() { paint(); }, get net_() { return net; }, mkActor(id, t) { const a = new Actor(G, id, t); G.actors.set(id, a); return a; } });
boot().catch(e => { console.error(e); if (typeof stuck === 'function') stuck(e && e.message || e); else $('load').classList.add('bad'); });
