'use strict';
/* Every model in the game, and the shop that builds them.
   Each one comes in three versions: from far away (2), from across the room (1) and in your hands (0). The far-off ones are made at the start. The good ones take a moment each, and a moment is
   too long when you're wearing a headset, so they're made on the side, by a worker: another copy of this file that runs next to the game. No worker? Then the game makes them itself, a bit at a time. */

/* Which things are big, and how much bigger than something you'd hold */
const GRAND = { radioStool: 2, paint_car: 5, bits_car: 5, tyre_car: 3, carHelm: 2, paint_truck: 6, bits_truck: 6, tyre_truck: 5, paint_bike: 4, bits_bike: 4, tyre_bike: 3, carBars: 3, cageTrap: 7, pillar: 9, barrel: 4, yoke: 4, chair: 5, goldCrate: 3, chute: 5, umbrella: 3, balloons: 2.5, plane: 3, sheet: 4, towerUp: 6, slab: 4, chestBox: 2, chestLid: 2, bigWheel: 12, seat0: 4, seat1: 4, seat2: 4, seat3: 4, gate: 16, hoop: 10, spike: 10, mirrorBall: 2.5, altarOrb: 1.5, Sword: 2, Shield: 1.6, Hammer: 1.6, straw: 1.5, crown: 1.4, shell: 1.5 };

/* Goes through every model there is, always in the same order, so that a number is enough to say which one you mean.
   make(far, shape, pieces): far() builds the far-off version, shape(rough) any of them, and pieces are the loose parts of a gun. plain(g): something simple that's finished as it is. */
function everyModel(make, plain) {
  const guns = {}, items = {}, kit = {}, bits = {};
  const build = (f, grand = 1, far = 2) => { const shape = r => { const g = new GunGeo(r, grand); f(g); return g; }; return make(() => shape(far), shape); }, model = (list, name) => build(CRAFT[name] || (g => g.list(list)), GRAND[name]), plain_ = list => { const g = new Geo(); for (const [kind, p, s, col, e] of list) g.shape(kind, p, qeuler(...(e || [0, 0, 0])), s, PAINT[col]); return plain(g); };
  for (const kind of ['hat', 'glider']) for (const i of SHELF[kind].items) if (i.art) items[i.id] = model(kind === 'hat' && !CRAFT[i.id] ? i.art.map(([k, at, z, ...r]) => [k, [at[0] * 1.78, onHead(at[1]), at[2] * 1.52], [z[0] * 1.78, z[1] * 1.3, z[2] * 1.52], ...r]) : i.art, i.id); items.sheet = model(SHEET, 'sheet');
  for (const n of NADE_NAMES) if (NADES[n].art.length) items[n] = model(NADES[n].art, n); for (const n of BLESSING_NAMES) items['rune_' + n] = model(RUNE_SIGNS[n], 'rune_' + n); for (const n of PART_NAMES) items[n] = model([], n); for (const k of CAR_NAMES) { for (const [n, art] of [['paint_', CAR_ART[k].paint], ['bits_', CAR_ART[k].bits], ['tyre_', TYRES[k]]]) items[n + k] = model(art, n + k); }
  Object.assign(items, { packBody: model(PACK_ART, 'packBody'), packFlap: model(PACK_FLAP, 'packFlap'), chestBox: model(CHEST_ART, 'chestBox'), chestLid: model(CHEST_LID, 'chestLid'), runeStone: model(RUNE_ART, 'runeStone'), juice: model(JUICE_ART, 'juice'), soulBody: model(SOUL_ART, 'soulBody'), soulFace: model(SOUL_FACE, 'soulFace'), towerUp: model(TOWER_ART, 'towerUp'), shell: model(SHELL_ART, 'shell'), pin: model(NADE_PIN, 'pin'), spike: model(COURSE_ART.spike, 'spike'), carHelm: model(HELM_ART, 'carHelm'), carBars: model(BARS_ART, 'carBars'), blackBall: plain_([['ball', [0, 0, 0], [2, 2, 2], 'black']]), yoke: model(YOKE_ART, 'yoke'), barrel: model(BARREL_ART, 'barrel'), chair: model(CHAIR_ART, 'chair'), altarOrb: model(ALTAR_ART, 'altarOrb'), ammoBox: model(AMMO_ART, 'ammoBox'), slab: model(SLAB_ART, 'slab'), cageTrap: model(CAGE_ART, 'cageTrap'), arrowShaft: model(ARROW_ART, 'arrowShaft'), pillar: model(PILLAR_ART, 'pillar'), hoop: model(COURSE_ART.ring, 'hoop'), bar: plain_(COURSE_ART.bar), runes: plain_(COURSE_ART.runes), gate: model(COURSE_ART.gate, 'gate'), gloveFist: model(GLOVE_ART, 'gloveFist'), fanBlades: model(BLADES_ART, 'fanBlades'), boombox: model([], 'boombox'), boomCone: model([], 'boomCone'), radioStool: model([], 'radioStool'), carRadio: model([], 'carRadio'), gunPupil: model([], 'gunPupil') });
  items.pillar.size = 3.4; // there are dozens of them, so they get simpler sooner
  { const rim = []; for (const z of [-1.3, 1.3]) { for (let k = 0; k < 16; k++) { const t = k / 16 * TAU; rim.push(['box', [Math.sin(t) * 9, -Math.cos(t) * 9, z], [3.6, .28, .28], 'white', [0, 0, k * 22.5]]); } for (let k = 0; k < 4; k++) rim.push(['box', [0, 0, z], [.2, 18, .2], k % 2 ? 'boxRed' : 'white', [0, 0, k * 45]]); } items.bigWheel = model(rim, 'bigWheel'); ['boxRed', 'boxBlue', 'boxGreen', 'purple'].forEach((c, k) => { items['seat' + k] = model([['box', [0, 0, 0], [2.24, .16, 1.84], 'plank'], ...[-1.1, 1.1].map(x => ['box', [x, .5, 0], [.08, .95, 1.7], c]), ['cone', [0, 2.75, 0], [2.7, .75, 2.4], c]], 'seat' + k); }); }
  belts.forEach((b, k) => { const list = []; for (let z = -b.l / 2 + .8; z < b.l / 2 - .2; z += 1.5) for (const s of [-1, 1]) list.push(['box', [s * .42, 0, z], [1, .02, .2], 'mustard', [0, s * 32, 0]]); items['belt' + k] = model(list); });
  const rails = (name, v, n = 9) => { const G = GUNS[name], z0 = G.front ? .02 : -.02, z1 = z0 + .1; let top = -9, low = 9; for (let k = 0; k < v.length; k += n) if (Math.abs(v[k]) < .032) { const z = v[k + 2], y = v[k + 1]; if (z > z0 && z < z1) top = Math.max(top, y); if (z > (G.front || .1) - .05 && z < (G.front || .1) + .06) low = Math.min(low, y); } G.rail = [top > -9 ? top : G.barrel + .03, (z0 + z1) / 2]; G.under = [low < 9 ? low : G.barrel - .04, G.front ? G.front - .02 : .1]; };
  for (const name in GUN_ART) { if (GUN_KIT[name]) continue; guns[name] = model(GUN_ART[name], name); { const g = new Geo(); for (const [kind, p, s, col, e] of GUN_ART[name]) g.shape(kind, p, qeuler(...(e || [0, 0, 0])), s, PAINT[col]); rails(name, g.v); } if (!GUNS[name].tip) GUNS[name].tip = Math.max(...GUN_ART[name].map(([, p, z, , e]) => p[2] + (e && e[0] === 90 ? z[1] : z[2]) / 2)); }
  Object.assign(GUNS.Fingers, { rail: [.052, 0], under: [-.045, .01] });
  for (const name in GUN_KIT) { // the built ones: all in one piece for far away, and in pieces for up close
    const K = GUN_KIT[name], one = (r, f) => { const g = new GunGeo(r); f(g); return g; }, whole = g => { K.body(g); for (const p in K.parts) K.parts[p].make(g); }, body = one(1, K.body), all = one(1, whole); let tip = 0, big = 0; for (let k = 2; k < body.v.length; k += 9) tip = Math.max(tip, body.v[k]); for (let k = 0; k < all.v.length; k += 9) big = Math.max(big, hyp(all.v[k], all.v[k + 1], all.v[k + 2]));
    if (!GUNS[name].melee) GUNS[name].tip = K.tip || tip; rails(name, all.v); kit[name] = guns[name] = make(() => one(2, whole), r => r === 1 ? all : one(r, whole), { size: big * .7, body: () => one(0, K.body), parts: Object.fromEntries(Object.entries(K.parts).map(([p, P]) => [p, () => one(0, P.make)])) });
  }
  for (const b in GUN_BITS) bits[b] = build(GUN_BITS[b], 1, 1); // (so small that the far-off shape would lose half of them)
  CLOUD_ART.forEach((list, k) => { items['cloud' + k] = model(list); }); { const W_ = {}, W = q => W_[q] || (W_[q] = whaleArt(q)); for (const [k, n] of [['whaleBody', 'body'], ['whaleTail', 'tail'], ['whaleFinL', 'finL'], ['whaleFinR', 'finR'], ['whaleEye', 'eye']]) { items[k] = make(() => W(2)[n], q => W(q)[n]); } } Object.assign(items, { goldCrate: model(CRATE_ART, 'goldCrate'), chute: model(CHUTE_ART, 'chute'), mirrorBall: model(MIRROR_ART, 'mirrorBall') });
  const spin = movers.map(m => model(m.pieces.map(p => [p.kind, p.p, p.s, p.col, p.e]))), disc = model([['cyl', [0, .03, 0], [1.1, .06, 1.1], 'white'], ['cyl', [0, .02, 0], [1.24, .04, 1.24], 'gold']]);
  return { items, guns, kit, bits, spin, disc };
}

const shop = {
  up: false, busy: 0, orders: new Map(), last: 0, worker: null,
  /* One version of a model, packed. m: { shape, loose }. Runs on either side. */
  build(m, what) {
    const g = m.shape(what === 'mid' ? 1 : 0), out = { mesh: packed(g) }; if (what === 'mid') return out; if (g.solids && g.solids.length) { out.shade = new ShadeMap(g.solids); out.shade.number = m.number; }
    if (m.loose) { out.body = packed(m.loose.body()); out.parts = {}; for (const p in m.loose.parts) out.parts[p] = packed(m.loose.parts[p]()); } return out;
  },
  /* ---------------- the game's side ---------------- */
  open() {
    if (this.worker || this.shut) return; const files = [...document.scripts].map(s => s.src).filter(s => s && !/\/(clothes|sounds|nav|net|voice|radio|rooms|account|app|game|lobby|vr|shaders|eyes|map|maps|match|player|moves|sandbox)\.js/.test(s)), me = files.find(s => /\/shop\.js/.test(s));
    try { const w = this.worker = new Worker(me); w.onmessage = e => this.hear(e.data); w.onerror = e => { console.warn('The shop is shut: ' + (e.message || 'it didn\'t open')); if (e.preventDefault) e.preventDefault(); this.close(); }; w.postMessage({ files: files.filter(s => s !== me), belts, movers }); } catch { this.close(); }
  },
  /* It doesn't work here? Then whatever it still had to do is done by the game. */
  close() { this.shut = true; this.up = false; if (this.worker) this.worker.terminate(); this.worker = null; this.busy = 0; const left = [...this.orders.values()]; this.orders.clear(); for (const o of left) o.back(); },
  ask(q, then, back) { const id = ++this.last; this.busy++; this.orders.set(id, { then, back }); this.worker.postMessage({ id, ...q }); },
  hear(x) {
    if (x.ready) { this.up = x.ready === render.count_; if (!this.up) this.close(); return; } const o = this.orders.get(x.id); if (!o) return; this.orders.delete(x.id); this.busy--; if (x.bad) { console.warn('The shop is shut: ' + x.bad); return this.close(); }
    if (x.shade) x.shade = Object.assign(Object.create(ShadeMap.prototype), x.shade); o.then(x); render.tend(0); // and on with the next one
  }
};

/* ---------------- the worker's side ---------------- */
if (typeof document === 'undefined') {
  const list = [], shades = new Map();
  onmessage = ({ data: q }) => {
    if (q.files) { importScripts(...q.files); belts.push(...q.belts); movers.push(...q.movers); everyModel((far, shape, loose) => { const m = { shape, loose, number: list.length + 1 }; list.push(m); return m; }, () => ({})); postMessage({ ready: list.length }); return; }
    const out = { id: q.id }; try {
      if (q.trees) { const g = new Geo(); for (const [s, n] of q.trees) growOne(g, s, n); out.mesh = packed(g); }
      else if (q.shade) { let s = shades.get(q.shade); if (!s) { s = new ShadeMap(list[q.shade - 1].shape(0).solids); s.fill_ = s.fill(); } while (!s.fill_.next().done) { /* all of it, in one go */ } out.out = s.out; s.out = null; shades.delete(q.shade); }
      else { const x = shop.build(list[q.number - 1], q.what); if (x.shade) { const s = x.shade; s.fill_ = s.fill(); shades.set(q.number, s); x.shade = { number: q.number, h: s.h, n: s.n, lo: s.lo, long: s.long, grain: s.grain, scale: s.scale, tex: null }; } Object.assign(out, x); }
    } catch (e) { postMessage({ id: q.id, bad: String(e && e.message) }); return; }
    const send = []; for (const p of [out.mesh, out.body, ...Object.values(out.parts || {})]) if (p) send.push(p.data, p.index.buffer); if (out.out) send.push(out.out.buffer); postMessage(out, send);
  };
}
