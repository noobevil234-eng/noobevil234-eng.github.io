'use strict';
/* The store. Coins come from playing (never from real money) and buy looks: hats, clothes, gliders and gun paint. None of it makes you stronger.
   What you own is remembered in this browser. The Unity project reads the same list, from Store.txt. */

/* Shapes for each thing: [kind, middle, size, colour, turn]. Hats are placed on the model's own head; gliders start at your hands. */
const rod = (a, b, r, col) => { const d = sub(b, a), l = len(d), u = mul(d, 1 / l); return ['cyl', mix3(a, b, .5), [r * 2, l, r * 2], col, [Math.acos(clamp(u[1], -1, 1)) / DEG, Math.atan2(u[0], u[2]) / DEG, 0]]; };
const BALLOONS = [[0, 1.75, 0, 'pink'], [.62, 1.5, .15, 'lemon'], [-.6, 1.55, .1, 'mint'], [.3, 1.35, -.55, 'orange'], [-.32, 1.3, -.5, 'lilac'], [.28, 1.3, .55, 'teal'], [-.3, 1.4, .58, 'gold']];
const SHELF = {
  hat: { name: 'Hats', none: 'No hat', items: [
    { id: 'party', name: 'Party hat', price: 60, art: [['cone', [.012, 1.85, 0], [.15, .25, .15], 'pink', [0, 0, -7]], ['cyl', [.004, 1.79, 0], [.118, .025, .118], 'lemon', [0, 0, -7]], ['cyl', [.014, 1.85, 0], [.082, .022, .082], 'mint', [0, 0, -7]], ['ball', [.03, 1.975, 0], [.05, .05, .05], 'gold']] },
    { id: 'straw', name: 'Straw hat', price: 80, art: [['cyl', [0, 1.715, 0], [.42, .014, .43], 'crop'], ['cyl', [0, 1.755, 0], [.185, .09, .22], 'crop'], ['cyl', [0, 1.732, 0], [.192, .028, .227], 'purple']] },
    { id: 'bucket', name: 'Bucket', price: 90, art: [['cyl', [0, 1.765, 0], [.205, .2, .24], 'steel'], ['cyl', [0, 1.672, 0], [.235, .02, .27], 'white'], ['cyl', [0, 1.866, 0], [.19, .012, .225], 'stone'], ['ball', [.105, 1.69, 0], [.03, .03, .03], 'ink'], ['ball', [-.105, 1.69, 0], [.03, .03, .03], 'ink']] },
    { id: 'chef', name: 'Chef hat', price: 120, art: [['cyl', [0, 1.76, 0], [.175, .13, .21], 'white'], ['ball', [.05, 1.87, .04], [.14, .13, .14], 'white'], ['ball', [-.05, 1.87, .04], [.14, .13, .14], 'white'], ['ball', [.045, 1.87, -.05], [.14, .13, .14], 'white'], ['ball', [-.045, 1.87, -.05], [.14, .13, .14], 'white'], ['ball', [0, 1.9, 0], [.15, .13, .15], 'white']] },
    { id: 'propeller', name: 'Propeller cap', price: 160, art: [['ball', [0, 1.705, 0], [.182, .15, .224], 'lemon'], ['ball', [0, 1.706, 0], [.06, .153, .227], 'teal'], ['box', [0, 1.688, .125], [.13, .012, .09], 'purple', [8, 0, 0]], ['cyl', [0, 1.8, 0], [.012, .06, .012], 'ink'], ['box', [0, 1.83, 0], [.24, .008, .035], 'orange', [0, 25, 0]], ['ball', [0, 1.834, 0], [.026, .02, .026], 'ink']] },
    { id: 'viking', name: 'Viking helmet', price: 240, art: [['ball', [0, 1.695, 0], [.19, .18, .228], 'steel'], ['cyl', [0, 1.69, 0], [.197, .026, .235], 'gold'], ['cone', [.135, 1.755, 0], [.055, .14, .055], 'cream', [0, 0, -48]], ['cone', [-.135, 1.755, 0], [.055, .14, .055], 'cream', [0, 0, 48]], ['cone', [.186, 1.84, 0], [.04, .11, .04], 'cream', [0, 0, -12]], ['cone', [-.186, 1.84, 0], [.04, .11, .04], 'cream', [0, 0, 12]]] },
    { id: 'tophat', name: 'Top hat', price: 300, art: [['cyl', [0, 1.722, 0], [.3, .012, .32], 'ink'], ['cyl', [0, 1.82, 0], [.18, .19, .205], 'ink'], ['cyl', [0, 1.75, 0], [.186, .04, .211], 'gold']] },
    { id: 'trapper', name: 'Trapper hat', price: 0, sewn: true },
    { id: 'crusader', name: 'Cross hood', price: 0, sewn: true },
    { id: 'soldier', name: 'Steel helmet', price: 0, sewn: true },
    { id: 'helm', name: 'Knight helm', price: 0, sewn: true },
    { id: 'chicken', name: 'Chicken head', price: 0, sewn: true },
    { id: 'pigeon', name: 'Balloon pigeon', price: 0, sewn: true },
    { id: 'crown', name: 'Crown', price: 600, art: [['cyl', [0, 1.748, 0], [.18, .055, .214], 'gold'], ...[0, 60, 120, 180, 240, 300].flatMap(a => { const x = Math.sin(a * DEG) * .078, z = Math.cos(a * DEG) * .094; return [['cone', [x, 1.808, z], [.05, .075, .05], 'gold'], ['ball', [x, 1.85, z], [.022, .022, .022], a % 120 ? 'mint' : 'purple']]; })] }
  ] },
  outfit: { name: 'Clothes', none: 'No clothes', items: [{ id: 'medic', name: 'Medic jacket', price: 0, sewn: true }, { id: 'coat', name: 'Waxed coat', price: 0, sewn: true }, { id: 'field', name: 'Army jacket', price: 0, sewn: true }, { id: 'knight', name: 'Street knight', price: 0, sewn: true }, { id: 'suit', name: 'Business suit', price: 0, sewn: true }, { id: 'wings', name: 'Pigeon body', price: 0, sewn: true }] }, // sewn: made from the body's shape (clothes.js), so it bends with it. Free: these were designed by the player
  glider: { name: 'Gliders', none: 'Bedsheet', items: [
    { id: 'umbrella', name: 'Umbrella', price: 150, art: [['cyl', [0, .72, 0], [.045, 1.5, .045], 'wood'], ['cone', [0, 1.35, 0], [2.5, .62, 2.5], 'pink'], ['cone', [0, 1.46, 0], [1.72, .44, 1.72], 'white'], ['cone', [0, 1.555, 0], [.98, .27, .98], 'pink'], ['ball', [0, 1.72, 0], [.1, .1, .1], 'gold']] },
    { id: 'balloons', name: 'Balloons', price: 220, art: BALLOONS.flatMap(([x, y, z, c]) => [['ball', [x, y, z], [.6, .72, .6], c], rod([0, .02, 0], [x, y - .34, z], .008, 'white')]) },
    { id: 'plane', name: 'Paper plane', price: 350, art: [['box', [.52, 1.12, 0], [1.12, .03, 1.5], 'white', [0, 24, 12]], ['box', [-.52, 1.12, 0], [1.12, .03, 1.5], 'white', [0, -24, 12 * -1]], ['box', [0, .93, .05], [.03, .3, 1.7], 'lemon', [4, 0, 0]], ['cone', [0, 1.02, .98], [.34, .4, .09], 'white', [90, 0, 0]], rod([-.2, .02, 0], [-.2, 1, 0], .012, 'steel'), rod([.2, .02, 0], [.2, 1, 0], .012, 'steel'), rod([-.24, .04, 0], [.24, .04, 0], .016, 'ink')] }
  ] },
  paint: { name: 'Gun paint', none: 'Plain', items: [{ id: 'mint', name: 'Mint', price: 100, tint: [.75, 2.3, 1.5] }, { id: 'bubblegum', name: 'Bubblegum', price: 140, tint: [2.7, 1.05, 1.9] }, { id: 'lava', name: 'Lava', price: 220, tint: [3, 1.05, .35] }, { id: 'gold', name: 'Solid gold', price: 500, tint: [3.2, 2.35, .6] }] }
};
/* Everybody's first glider: a bedsheet in their squad's colour. White parts get coloured in. */
const SHEET = [-2, -1, 0, 1, 2].map(k => ['box', [Math.sin(k * 25 * DEG) * 1.45, Math.cos(k * 25 * DEG) * 1.45 - .25, 0], [.67, .05, 1.35], k % 2 ? 'sheetB' : 'sheetA', [0, 0, -k * 25]]);
PAINT.sheetA = [1, 1, 1]; PAINT.sheetB = [.72, .72, .76];
const KINDS = Object.keys(SHELF), itemOf = (kind, id) => SHELF[kind].items.find(i => i.id === id) || null;

const store = {
  /* What's on the shelves of the store you see from the lobby */
  stall(out) {
    if (!this.goods) { const o = SHOP.yaw * DEG, f = [Math.sin(o), 0, Math.cos(o)], r = [f[2], 0, -f[0]], hats = SHELF.hat.items.filter(h => h.art && meshes.items[h.id]), z = 1.25; this.goods = []; [1.06, 1.81].forEach((y, row) => { for (let k = 0; k < 4; k++) { const h = hats[(row * 4 + k) % hats.length], low = Math.min(...h.art.map(a => a[1][1] - a[2][1] / 2)), at = add(add(SHOP.p, mul(r, -1.35 + k * .9)), mul(f, -1.24)); at[1] += y - low * z; this.goods.push({ mesh: meshes.items[h.id], m: m4(at, qeuler(0, SHOP.yaw + (k * 37 + row * 23) % 50 - 25, 0), z), noShadow: true }); } }); }
    out.solids.push(...this.goods);
  },
  coins: 120, own: [], wear: { hat: '', outfit: '', glider: '', paint: '' }, tab: 'hat', picked: null, earned: 0, pictures: {},
  load() {
    try {
      const d = JSON.parse(localStorage.getItem('wobbly-store') || 'null'); if (!d) return;
      this.coins = clamp(d.coins | 0, 0, 999999); this.own = KINDS.flatMap(k => SHELF[k].items.map(i => i.id + '@' + k)).filter(i => Array.isArray(d.own) && d.own.includes(i));
      if (Array.isArray(d.own)) for (const [id, price] of [['chicken', 100], ['robot', 180], ['windmill', 260]]) if (d.own.includes(id + '@dance')) this.coins += price; // dances are gone, so here's your money back
      for (const k of KINDS) this.wear[k] = d.wear && this.has(k, d.wear[k]) ? d.wear[k] : '';
    } catch { /* private window: start fresh */ }
  },
  save() { try { localStorage.setItem('wobbly-store', JSON.stringify({ coins: this.coins, own: this.own, wear: this.wear })); } catch { /* it will last until the page closes */ } },
  has(kind, id) { return !id || (itemOf(kind, id) || {}).price === 0 || this.own.includes(id + '@' + kind); },
  wearing() { return { ...this.wear }; },
  /* What you're wearing, squeezed into a few letters for friends to read. */
  code() { return KINDS.map(k => 1 + SHELF[k].items.findIndex(i => i.id === this.wear[k])).map(n => n.toString(36)).join(''); },
  read(code) { const s = String(code || ''); return Object.fromEntries(KINDS.map((k, n) => [k, (SHELF[k].items[(parseInt(s[n], 36) || 0) - 1] || { id: '' }).id])); },
  random(chance, random = Math.random) { const hats = SHELF.hat.items, a = random(), b = random(); return { hat: a < chance ? hats[Math.floor(b * (hats.length - 1))].id : '', outfit: random() < chance * .6 ? ['medic', 'coat', 'field', 'knight', 'suit', 'wings'][Math.floor(random() * 6)] : '', glider: '', paint: '' }; },
  /* After a round: 10 coins a bonk, and more the better you placed. */
  pay(place, kills) { this.earned = kills * 10 + (place === 1 ? 100 : place === 2 ? 50 : place === 3 ? 30 : 15); this.coins += this.earned; this.save(); return this.earned; },
  buyOrWear(kind, id) {
    const item = itemOf(kind, id);
    if (id && !this.has(kind, id)) { if (this.coins < item.price) { sound('Empty', null, 1, .6); return false; } this.coins -= item.price; this.own.push(id + '@' + kind); sound('coin', null, 1, .8); } else sound('click', null, 1, .6);
    this.wear[kind] = id; this.save(); party.publish(); return true;
  },
  /* The words on the big button for whatever is picked */
  label(kind, id) { const item = itemOf(kind, id); return this.wear[kind] === id ? 'Wearing it' : this.has(kind, id) ? 'Wear it' : this.coins >= item.price ? `Buy for ${item.price}` : `${item.price - this.coins} more coins`; },

  /* ---------------- the page ---------------- */
  open() { this.picked = { kind: this.tab, id: this.wear[this.tab] }; if (party.ready) { party.ready = false; party.stop(); party.publish(); } show('store'); this.draw(); },
  tryOn() { const look = this.wearing(); if (this.picked) look[this.picked.kind] = this.picked.id; return look; },
  pick(kind, id) { this.tab = kind; this.picked = { kind, id }; sound('click', null, 1.2, .4); this.draw(); },
  /* Small pictures of each thing, drawn by the game itself the first time you open the store */
  picture(kind, id) {
    const key = kind + id; if (this.pictures[key]) return this.pictures[key];
    const size = 176, c = document.createElement('canvas'); c.width = c.height = size; this.pictures[key] = c; render.snapshot(c, scenePicture(kind, id)); return c;
  },
  draw() {
    const { kind, id } = this.picked, shelf = SHELF[kind], item = itemOf(kind, id); put('coins', 'text', String(this.coins)); put('coinsStore', 'text', String(this.coins));
    if (app.mode !== 'store') return;
    for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', String(b.dataset.kind === kind));
    const list = [{ id: '', name: shelf.none, price: 0 }, ...shelf.items], box = $('goods');
    if (box.dataset.kind !== kind) {
      box.dataset.kind = kind; box.scrollLeft = 0;
      box.replaceChildren(...list.map(i => {
        const b = document.createElement('button'), name = document.createElement('span'), price = document.createElement('small'); b.type = 'button'; b.className = 'good'; b.dataset.id = i.id; name.textContent = i.name; b.append(this.picture(kind, i.id), name, price);
        b.addEventListener('click', () => this.pick(kind, i.id)); return b;
      }));
    }
    for (const b of box.children) { const i = list.find(x => x.id === b.dataset.id), own = this.has(kind, i.id); b.setAttribute('aria-pressed', String(i.id === id)); b.lastChild.textContent = this.wear[kind] === i.id ? 'Wearing' : own ? 'Yours' : i.price; b.lastChild.className = own ? '' : 'price'; }
    put('buy', 'text', this.label(kind, id)); $('buy').disabled = this.wear[kind] === id || (!this.has(kind, id) && this.coins < item.price);
  },
  bind() {
    $('store').addEventListener('click', () => { startAudio(); this.open(); }); $('closeStore').addEventListener('click', () => lobby.back());
    for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => this.pick(b.dataset.kind, this.wear[b.dataset.kind]));
    $('buy').addEventListener('click', () => { startAudio(); const { kind, id } = this.picked; if (this.buyOrWear(kind, id)) { const w = lobby.cast.get('you'); if (w) w.kick2 = 1; } this.draw(); });
  }
};
store.load();

/* What to draw for one little picture: the thing itself, on a plain background. */
function scenePicture(kind, id) {
  const look = { hat: '', outfit: '', glider: '', paint: '', [kind]: id }, w = new Wobbler([0, 0, 0], Math.PI - .45, '', 0), out = { solids: [], skins: [], cam: null }; w.look = look;
  if (kind === 'hat') w.p = w.p.map(q => [...q]);
  w.frames(); const body = () => { out.skins.push({ mesh: meshes.wobbler, bones: w.bones, team: BLUE }); clothe(w, BLUE, out); };
  if (kind === 'hat') { body(); out.cam = { p: [0, 1.84, -1.12], at: [0, 1.7, 0], fov: 27 }; }
  else if (kind === 'outfit') { body(); out.cam = { p: [0, 1.2, id === 'knight' ? -3.3 : -2.3], at: [0, id === 'knight' ? .86 : 1.16, 0], fov: 32 }; }
  else if (kind === 'glider') { out.solids.push({ mesh: meshes.items[id || 'sheet'], m: m4([0, 0, 0], qeuler(0, 24, 0)), tint: id ? undefined : BLUE }); out.cam = { p: [0, 2.35, -4.2], at: [0, .98, 0], fov: 38 }; }
  else { const item = itemOf('paint', id); out.solids.push({ mesh: meshes.guns.Pistol, m: m4([.075, 0, 0], qeuler(-14, -66, 0)), tint: item ? item.tint : undefined }); out.cam = { p: [0, .05, -.62], at: [0, .02, 0], fov: 32 }; }
  return out;
}
