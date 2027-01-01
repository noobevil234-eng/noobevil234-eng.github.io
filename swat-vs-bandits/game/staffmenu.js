// THE STAFF PANEL: a menu of its own for the owner and the mods (staff.js), apart from the settings menu (menu.js), which it is built on:
// it is pointed at, touched, moved and closed the same way. Only a headset that is signed in as staff sees it or can open it.
//   Players: everybody else in the match, with Mute, Kick and Ban, and the list of banned players with Unban. match.js does it and the hub checks who asked;
//   a mod cannot touch the owner or other mods. Bans are kept in the database (staff.js), so they hold in every match.
//   Bots: the computer players, with Remove for one, Remove all and Bring back. match.js keeps the choice; the hub checks who asked.
//   Mods (the owner only): make a one-time code for a new mod, see the mods and take one away.
//   Look: what you wear (your team's clothes or any outfit in the game) and a gun of your own (any gun in the game, straight into your hand); everybody sees them.
//   Match: change the map and the mode now, for everybody (match.js move: the hub checks who asked and does the usual change of map).
//   Powers: fly, and walk or fly faster (player.js); for the owner also ESP and the aimbot (esp.js). Off again each time the game is opened.
//   You: your role, and Sign out.
// In the headset: look at the inside of an empty wrist, as for the settings gear. Staff see a small shield further up the arm as well;
// touch it with the other hand and the staff panel opens. On the website a shield button sits next to the gear button.
// Signing in stays behind you while you pick your side (staffpad.js).
import * as THREE from 'three';
import { MAPS, MODES } from './choices.js';
import { Menu, D, round, W, H, FONT, CREAM, DARK, DIM, RED } from './menu.js';
import { may, LOOK_NAMES, LOOK_SAY, GUNS, GUN_SAY } from './staff.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), FWD = V(0, 0, -1), UP = V(0, 1, 0), a1 = V(), a2 = V(), a3 = V(), m1 = new THREE.Matrix4();
const GOLD = '#e2b13a', BLUE = '#6fa2ef', SAY = { owner: 'Owner', mod: 'Mod' }, PER = 6, BPER = 5, SIDES = ['SWAT', 'Bandits'];
// a robot's head, for the Bots tab
const wing = (c, x, y, s) => { c.beginPath(); c.moveTo(x - s * .9, y + s * .5); c.quadraticCurveTo(x - s * .5, y - s * .9, x + s * .9, y - s * .7); c.quadraticCurveTo(x + s * .3, y - s * .3, x + s * .6, y - s * .1); c.quadraticCurveTo(x, y + s * .05, x + s * .3, y + s * .25); c.quadraticCurveTo(x - s * .3, y + s * .3, x - s * .9, y + s * .5); c.fill(); };
const MODE_SAY = { fifty: 'First to 50', vip: 'VIP extraction', hostage: 'Hostage rescue', ttt: 'TTT', rhf: 'Run Hide Fight' };
const pin = (c, x, y, s) => { c.beginPath(); c.arc(x, y - s * .3, s * .55, Math.PI, 0); c.lineTo(x, y + s * .9); c.closePath(); c.fill(); c.fillStyle = DARK; c.beginPath(); c.arc(x, y - s * .3, s * .22, 0, Math.PI * 2); c.fill(); c.fillStyle = CREAM; };
const robot = (c, x, y, s) => { round(c, x - s * .75, y - s * .5, s * 1.5, s * 1.15, s * .25); c.stroke(); c.beginPath(); c.arc(x - s * .32, y + .05 * s, s * .16, 0, Math.PI * 2); c.arc(x + s * .32, y + .05 * s, s * .16, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(x, y - s * .5); c.lineTo(x, y - s * .85); c.stroke(); c.beginPath(); c.arc(x, y - s * .92, s * .12, 0, Math.PI * 2); c.fill(); };

// a shirt, for the Look tab
const shirt = (c, x, y, s) => { c.beginPath(); c.moveTo(x - s * .35, y - s * .8); c.lineTo(x - s, y - s * .45); c.lineTo(x - s * .72, y - s * .02); c.lineTo(x - s * .5, y - s * .16); c.lineTo(x - s * .5, y + s * .85); c.lineTo(x + s * .5, y + s * .85); c.lineTo(x + s * .5, y - s * .16); c.lineTo(x + s * .72, y - s * .02); c.lineTo(x + s, y - s * .45); c.lineTo(x + s * .35, y - s * .8); c.quadraticCurveTo(x, y - s * .45, x - s * .35, y - s * .8); c.closePath(); c.fill(); };

export class StaffMenu extends Menu {
  constructor(G, renderer) { super(G, renderer); this.tab = 'players'; this.banGen = 0; this.code = ''; this.mods = null; this.busy = false; this.note = ''; this.gen = 0; if (G.staff && G.staff.on) G.staff.on(() => this.role()); }
  get role_() { return this.G.staff && this.G.staff.role || ''; }
  // signed out, or no longer staff: it shuts and its button goes
  role() { if (!this.role_) { this.close(); if (this.page) this.leavePage(); this.code = ''; this.mods = null; this.tab = 'players'; } else if (this.tab === 'mods' && this.role_ !== 'owner') this.tab = 'players'; if (this.btn) this.btn.hidden = !this.role_ || this.r.xr.isPresenting; this.draw(); }
  go(t) { this.note = ''; if (t === 'match') this.pick = null; super.go(t); if (t === 'mods') this.refresh(); }
  show() { if (!this.role_) return; if (this.G.menu && this.G.menu !== this && this.G.menu.open) this.G.menu.close(); super.show(); if (this.tab === 'mods') this.refresh(); }
  showPage() { if (!this.role_) return; if (this.G.menu && this.G.menu !== this && this.G.menu.page) this.G.menu.leavePage(); super.showPage(); if (this.tab === 'mods') this.refresh(); }

  // ---------- what is on it ----------
  widgets() {
    const l = [], role = this.role_; const tabs = [['players', 'Players', (c, x, y) => { D.person(c, x - 8, y + 2, 15); D.person(c, x + 8, y - 2, 15); }], ['bots', 'Bots', (c, x, y) => robot(c, x, y, 17)], ['powers', 'Powers', (c, x, y) => wing(c, x, y, 18)], ['match', 'Match', (c, x, y) => pin(c, x, y, 18)], ...(role === 'owner' ? [['mods', 'Mods', (c, x, y) => D.shield(c, x, y, 17)]] : []), ['dress', 'Look', (c, x, y) => shirt(c, x, y, 18)], ['you', 'You', (c, x, y) => D.person(c, x, y, 19)]]; const tw = Math.floor((W - 100 - 10 * (tabs.length - 1)) / tabs.length);
    l.push({ kind: 'button', x: W - 68, y: 14, w: 52, h: 52, draw: (c, x, y) => D.cross(c, x, y, 26), act: () => this.close(), quiet: true });
    if (!tabs.some(([t]) => t === this.tab)) this.tab = 'players';
    const many = tabs.length > 4; tabs.forEach(([t, say, draw], i) => l.push({ kind: 'button', inline: !many, x: 16 + i * (tw + 10), y: many ? 4 : 12, w: tw, h: many ? 64 : 54, say, draw, on: this.tab === t, act: () => this.go(t) }));   // five tabs or more: the picture over the word
    if (this.tab === 'players') return this.crew(l);
    if (this.tab === 'dress') return this.dress(l);
    if (this.tab === 'bots') return this.botList(l);
    if (this.tab === 'powers') return this.powerList(l);
    if (this.tab === 'match') return this.matchList(l);
    if (this.tab === 'mods') { l.push({ kind: 'button', key: true, x: 20, y: 96, w: 300, h: 62, say: this.busy ? 'Working\u2026' : 'New mod code', quiet: this.busy, act: () => this.makeCode() }); (this.mods ? this.mods.mods : []).slice(0, 4).forEach((m, i) => l.push({ kind: 'button', key: true, x: W - 170, y: 272 + i * 56, w: 150, h: 46, say: 'Remove', quiet: this.busy, act: () => this.drop(m.id) })); return l; }
    l.push({ kind: 'button', key: true, x: 20, y: 436, w: W - 40, h: 66, say: 'Sign out', act: () => this.out() }); return l;
  }
  // everybody else in the match
  people() { const M = this.G.match; if (!M || !M.names || !this.G.player) return []; const me = this.G.player.id; return [...M.names].filter(([id]) => id !== me).map(([id, name]) => ({ id, name, role: M.roles.get(id) || '', muted: M.muted.has(id) })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }
  crew(l) {
    const M = this.G.match, mine = this.role_, banned = this.view === 'banned', list = banned ? (this.banList || []) : this.people(), per = banned ? 6 : PER, pages = Math.max(1, Math.ceil(list.length / per)); this.pg = Math.min(this.pg || 0, pages - 1); if (this.sure && performance.now() - this.sureAt > 3000) this.sure = null;
    const sure = (key, f) => () => { if (this.sure !== key) { this.sure = key; this.sureAt = performance.now(); return; } this.sure = null; f(); };
    [['here', 'In this match'], ['banned', 'Banned']].forEach(([k, say], i) => l.push({ kind: 'button', key: true, x: 20 + i * 190, y: 84, w: 180, h: 46, say, on: (this.view || 'here') === k, act: () => { this.view = k; this.pg = 0; this.sure = null; if (k === 'banned') this.loadBans(); this.draw(); } }));
    if (pages > 1) l.push({ kind: 'button', x: 470, y: 84, w: 70, h: 46, draw: (c, x, y) => D.back(c, x, y, 13), act: () => { this.pg = (this.pg + pages - 1) % pages; } }, { kind: 'button', x: 550, y: 84, w: 70, h: 46, draw: (c, x, y) => { c.save(); c.translate(x, y); c.scale(-1, 1); D.back(c, 0, 0, 13); c.restore(); }, act: () => { this.pg = (this.pg + 1) % pages; } });
    if (banned) list.slice(this.pg * per, this.pg * per + per).forEach((b, i) => l.push({ kind: 'button', key: true, x: 480, y: 146 + i * 58, w: 140, h: 50, say: this.busy ? 'Working\u2026' : 'Unban', quiet: this.busy, act: () => this.unban(b.dev) }));
    else list.slice(this.pg * per, this.pg * per + per).forEach((p, i) => { const y = 146 + i * 58, ok = may(mine, p.role);
      l.push({ kind: 'button', key: true, x: 262, y, w: 116, h: 50, say: p.muted ? 'Unmute' : 'Mute', quiet: !ok, off: !ok, act: () => { if (ok) M.staffDo(p.muted ? 'unmute' : 'mute', p.id); } },
        { kind: 'button', key: true, x: 384, y, w: 116, h: 50, say: this.sure === 'k' + p.id ? 'Sure?' : 'Kick', on: this.sure === 'k' + p.id, quiet: !ok, off: !ok, act: ok ? sure('k' + p.id, () => M.staffDo('kick', p.id)) : () => { } },
        { kind: 'button', key: true, x: 506, y, w: 114, h: 50, say: this.sure === 'b' + p.id ? 'Sure?' : 'Ban', on: this.sure === 'b' + p.id, quiet: !ok, off: !ok, act: ok ? sure('b' + p.id, () => { M.staffDo('ban', p.id); setTimeout(() => this.loadBans(), 6000); }) : () => { } }); });
    this.shown = list; return l; }
  async loadBans() { const g = ++this.banGen, j = await this.G.staff.bans(); if (g !== this.banGen) return; this.banList = j || []; this.banErr = !j; this.draw(); }
  async unban(dev) { if (this.busy) return; this.busy = true; this.draw(); await this.G.staff.unban(dev); this.busy = false; await this.loadBans(); }
  // the map and the mode, now
  matchList(l) {
    const M = this.G.match; if (this.pick === undefined || !this.pick) this.pick = [M.map || 0, M.mode || 0]; const [pm, pd] = this.pick; if (this.sure && performance.now() - this.sureAt > 3000) this.sure = null;
    MAPS.forEach((m, i) => l.push({ kind: 'button', key: true, x: 20 + i * 204, y: 122, w: 192, h: 50, say: m.name[0] + m.name.slice(1).toLowerCase(), on: pm === i, act: () => { this.pick = [i, this.pick[1]]; this.draw(); } }));
    MODES.forEach((m, i) => l.push({ kind: 'button', key: true, x: 20 + i % 3 * 204, y: 234 + Math.floor(i / 3) * 58, w: 192, h: 50, say: MODE_SAY[m.id] || m.name, on: pd === i, act: () => { this.pick = [this.pick[0], i]; this.draw(); } }));
    l.push({ kind: 'button', key: true, x: 20, y: 372, w: W - 40, h: 60, say: this.sure === 'move' ? 'Sure? Everybody goes there now' : 'Change now', on: this.sure === 'move', act: () => { if (this.sure !== 'move') { this.sure = 'move'; this.sureAt = performance.now(); this.draw(); return; } this.sure = null; this.note = M.staffDo('move', pm, pd) ? 'Changing\u2026' : 'Not now. Try again in a few seconds.'; this.draw(); } });
    return l; }
  // fly and speed
  powerList(l) {
    const S = this.G.staff;
    [[false, 'Off'], [true, 'On']].forEach(([k, say], i) => l.push({ kind: 'button', key: true, x: 190 + i * 150, y: 96, w: 140, h: 56, say, on: !!S.fly === k, act: () => { S.fly = k; this.draw(); } }));
    [1, 1.5, 2, 3].forEach((k, i) => l.push({ kind: 'button', key: true, x: 190 + i * 110, y: 252, w: 100, h: 56, say: k + 'x', on: (S.speed || 1) === k, act: () => { S.speed = k; this.draw(); } }));
    if (this.role_ === 'owner') [['esp', 118], ['aim', 448]].forEach(([k, x]) => [[false, 'Off'], [true, 'On']].forEach(([v, say], i) => l.push({ kind: 'button', key: true, x: x + i * 88, y: 392, w: 82, h: 52, say, on: !!S[k] === v, act: () => { S[k] = v; this.draw(); } })));
    return l; }
  // the computer players
  robots() { const G = this.G; return [...G.actors.values()].filter(a => /^bot\d+$/.test(a.id) && a.team < 2).map(a => ({ id: a.id, n: +a.id.slice(3), team: a.team, dead: !!a.dead })).sort((a, b) => a.n - b.n); }
  botList(l) {
    const M = this.G.match, list = this.robots(), pages = Math.max(1, Math.ceil(list.length / BPER)); this.bpg = Math.min(this.bpg || 0, pages - 1); if (this.sure && performance.now() - this.sureAt > 3000) this.sure = null;
    l.push({ kind: 'button', key: true, x: 330, y: 86, w: 140, h: 50, say: this.sure === '*' ? 'Sure?' : 'Remove all', on: this.sure === '*', quiet: !list.length, off: !list.length, act: () => { if (!list.length) return; if (this.sure !== '*') { this.sure = '*'; this.sureAt = performance.now(); return; } this.sure = null; M.staffDo('bots'); this.draw(); } },
      { kind: 'button', key: true, x: 480, y: 86, w: 140, h: 50, say: 'Bring back', quiet: !M.cap, off: !M.cap, act: () => { if (M.cap) { M.staffDo('back'); this.draw(); } } });
    list.slice(this.bpg * BPER, this.bpg * BPER + BPER).forEach((b, i) => l.push({ kind: 'button', key: true, x: 480, y: 152 + i * 58, w: 140, h: 50, say: 'Remove', act: () => { M.staffDo('bot', b.id); this.draw(); } }));
    if (pages > 1) l.push({ kind: 'button', x: 20, y: 448, w: 70, h: 50, draw: (c, x, y) => D.back(c, x, y, 13), act: () => { this.bpg = (this.bpg + pages - 1) % pages; } }, { kind: 'button', x: 100, y: 448, w: 70, h: 50, draw: (c, x, y) => { c.save(); c.translate(x, y); c.scale(-1, 1); D.back(c, 0, 0, 13); c.restore(); }, act: () => { this.bpg = (this.bpg + 1) % pages; } });
    this.bots_ = list; return l; }
  // what you wear and carry
  dress(l) {
    const S = this.G.staff, look = S.look || '', gun = S.gun || '', part = this.part || 'clothes', cell = (i, y0) => ({ x: 20 + i % 3 * 204, y: y0 + Math.floor(i / 3) * 58, w: 192, h: 50 });
    [['clothes', 'Clothes'], ['gun', 'Gun']].forEach(([k, say], i) => l.push({ kind: 'button', key: true, x: 20 + i * 154, y: 86, w: 144, h: 48, say, on: part === k, act: () => { this.part = k; this.note = ''; this.draw(); } }));
    if (part === 'clothes') [['', 'Team clothes'], ...LOOK_NAMES.map((n, i) => [n, LOOK_SAY[i]])].forEach(([k, say], i) => l.push({ kind: 'button', key: true, ...cell(i, 150), say, on: look === k, act: () => this.wear(k) }));
    else { [['', 'No gun'], ...GUNS.map((n, i) => [n, GUN_SAY[i]])].forEach(([k, say], i) => l.push({ kind: 'button', key: true, ...cell(i, 150), say, on: gun === k, act: () => this.carry(k) }));
      if (gun) l.push({ kind: 'button', key: true, x: 20, y: 328, w: W - 40, h: 56, say: 'Give me another one', act: () => this.giveNow() }); }
    return l; }
  wear(k) { this.G.staff.dress(k); if (this.G.match) this.G.match.myLook(); this.draw(); }
  carry(k) { this.G.staff.dress(undefined, k); this.note = ''; if (k) this.giveNow(); else this.draw(); }
  giveNow() { const P = this.G.player, r = P && P.staffKit ? P.staffKit() : 'no', boss = this.role_ === 'owner'; this.note = { hand: 'It is in your hand.', front: 'Both hands are full: it is on the ground in front of you.', mode: 'Not in TTT or Run Hide Fight.', no: boss ? 'Only while you are playing.' : 'Only while you are playing, and not as the VIP, a hostage or the killer.' }[r] || ''; this.draw(); }
  rows() { return []; }
  card(c) {
    const role = this.role_; c.textBaseline = 'middle'; c.fillStyle = c.strokeStyle = CREAM; const grey = '#9fae9f';
    if (this.tab === 'players') { const l = this.shown || [], pg = this.pg || 0;
      if (this.view === 'banned') { if (!l.length) { c.font = '24px ' + FONT; c.fillStyle = grey; c.fillText(this.banErr ? 'No connection. Try again.' : this.banList ? 'Nobody is banned.' : 'Working\u2026', 22, 180, W - 44); }
        l.slice(pg * 6, pg * 6 + 6).forEach((b, i) => { const y = 146 + i * 58; round(c, 20, y, 450, 50, 10); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText(b.name || 'No name', 32, y + 17, 430); c.font = '17px ' + FONT; c.fillStyle = grey; const d = new Date(b.at); c.fillText('Banned by ' + (b.by || 'staff') + (isNaN(d) ? '' : ', ' + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })), 32, y + 38, 430); c.fillStyle = CREAM; });
        if (!l.length || l.length < 6) { c.font = '18px ' + FONT; c.fillStyle = grey; c.fillText('A banned headset stays out of every online match until you lift it.', 22, 496, W - 44); } return; }
      c.font = 'bold 20px ' + FONT; c.fillStyle = grey; c.fillText(this.G.net ? l.length + ' here' : 'Not online', 398, 108, 66);
      if (!l.length) { c.font = '24px ' + FONT; c.fillText(this.G.net ? 'Nobody else is here yet.' : 'Kick, Mute and Ban work once you play online.', 22, 180, W - 44); return; }
      l.slice(pg * PER, pg * PER + PER).forEach((p, i) => { const y = 146 + i * 58; round(c, 20, y, 236, 50, 10); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 22px ' + FONT; c.fillText(p.name, 30, y + (p.role || p.muted ? 17 : 26), 218); if (p.role || p.muted) { c.font = 'bold 16px ' + FONT; c.fillStyle = p.role === 'owner' ? GOLD : p.role === 'mod' ? BLUE : '#ff8a7a'; c.fillText([SAY[p.role] || '', p.muted ? 'Muted' : ''].filter(Boolean).join(' \u00b7 '), 30, y + 37, 218); c.fillStyle = CREAM; } }); return; }
    if (this.tab === 'match') { const M = this.G.match, nm = x => x ? x.name[0] + x.name.slice(1).toLowerCase() : ''; c.font = 'bold 24px ' + FONT; c.fillText('Map', 22, 104); c.fillText('Mode', 22, 216); c.font = '19px ' + FONT; c.fillStyle = grey;
      c.fillText('Now: ' + nm(MAPS[M.map]) + ', ' + (MODES[M.mode] ? MODE_SAY[MODES[M.mode].id] || MODES[M.mode].name : ''), 200, 104, W - 220);
      c.fillText(this.note || 'The match starts over there for everybody, scores back to zero.', 22, 456, W - 44); c.fillText('Once every ten seconds at most.', 22, 484, W - 44); return; }
    if (this.tab === 'powers') { c.font = 'bold 30px ' + FONT; c.fillText('Fly', 24, 124); c.fillText('Speed', 24, 280); c.font = '19px ' + FONT; c.fillStyle = grey;
      ['Moving stick: move as on foot. Turning stick up or down: go up or down.', 'Walls, ceilings and the edge of the map still stop you; up to 10 m high.'].forEach((t, i) => c.fillText(t, 24, 184 + i * 28, W - 48));
      c.fillText('How fast you walk and fly. Everybody sees you fly.', 24, 336, W - 48);
      if (this.role_ === 'owner') { c.fillStyle = CREAM; c.font = 'bold 26px ' + FONT; c.fillText('ESP', 24, 418); c.fillText('Aimbot', 314, 418, 126); c.font = '18px ' + FONT; c.fillStyle = grey; c.fillText('Owner only. Markers through walls (only you see them); shots go to the nearest enemy near your aim.', 24, 470, W - 48); c.fillText('All of these switch off when the game is opened again.', 24, 496, W - 48); }
      else { c.fillStyle = grey; c.font = '19px ' + FONT; c.fillText('Both switch off when the game is opened again.', 24, 364, W - 48); } return; }
    if (this.tab === 'bots') { const M = this.G.match, l = this.bots_ || [], pg = this.bpg || 0, open = !this.G.modes || this.G.modes.open, pages = Math.max(1, Math.ceil(l.length / BPER)); c.font = 'bold 26px ' + FONT; c.fillText('Bots: ' + l.length, 22, 102, 290); c.font = '18px ' + FONT; c.fillStyle = grey;
      c.fillText(!M.cap ? 'The game fills empty places.' : open ? 'Removed bots stay out.' : 'They leave when this round ends.', 22, 128, 300);
      if (!l.length) { c.font = '24px ' + FONT; c.fillText(M.cap ? 'No bots. Bring back lets the game fill up again.' : 'No bots right now.', 22, 190, W - 44); }
      l.slice(pg * BPER, pg * BPER + BPER).forEach((b, i) => { const y = 152 + i * 58; round(c, 20, y, 450, 50, 10); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText('Bot ' + b.n, 34, y + 26, 160); c.font = 'bold 18px ' + FONT; c.fillStyle = b.team ? '#d9a27a' : BLUE; c.fillText(SIDES[b.team] + (b.dead ? ' \u00b7 down' : ''), 200, y + 26, 260); });
      if (pages > 1) { c.fillStyle = grey; c.font = '20px ' + FONT; c.fillText('Page ' + (pg + 1) + ' of ' + pages, 190, 473); }
      if (pages === 1) { c.fillStyle = grey; c.font = '18px ' + FONT; c.fillText('TTT and Run Hide Fight keep four players; a side with nobody keeps one bot.', 22, 470, W - 44); } return; }
    if (this.tab === 'mods') { c.font = '20px ' + FONT; c.fillStyle = grey; c.fillText('Works once, on one headset.', 336, 116, W - 356); c.fillText('Type it behind you at the side picker.', 336, 140, W - 356);
      if (this.code) { round(c, 20, 170, W - 40, 62, 14); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText('Mod code', 40, 202); c.font = 'bold 44px monospace'; c.fillText(this.code, 190, 203); }
      else if (this.note) { c.font = 'bold 22px ' + FONT; c.fillStyle = '#ff8a7a'; c.fillText(this.note, 22, 202, W - 44); }
      const m = this.mods; c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText(m ? 'Mods: ' + m.mods.length + (m.mods.length > 4 ? ' (4 shown)' : '') + (m.codes ? '    Unused codes: ' + m.codes : '') : this.busy ? 'Working\u2026' : 'Mods', 22, 252, W - 44);
      if (m) { if (!m.mods.length) { c.font = '22px ' + FONT; c.fillStyle = grey; c.fillText('No mods yet.', 40, 298); } m.mods.slice(0, 4).forEach((x, i) => { const y = 272 + i * 56; round(c, 20, y, W - 200, 46, 10); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText(x.name || 'No name', 34, y + 24, W - 230); }); } return; }
    if (this.tab === 'dress') { const part = this.part || 'clothes', gun = this.G.staff.gun; c.font = '19px ' + FONT; c.fillStyle = grey;
      if (part === 'clothes') ['Everybody in the match sees it, and your name tape still shows your side.', this.role_ === 'owner' ? 'A mode\u2019s costume goes over it. It is only clothes, never a secret part.' : 'A mode\u2019s costume goes over it. TTT and Run Hide Fight: team clothes.'].forEach((t, i) => c.fillText(t, 22, 410 + i * 30, W - 44));
      else { if (this.note) { c.fillStyle = CREAM; c.font = 'bold 21px ' + FONT; c.fillText(this.note, 22, 412, W - 44); c.font = '19px ' + FONT; c.fillStyle = grey; } ['Tap a gun and it is in your hand, or on the ground if both hands are full.', this.role_ === 'owner' ? 'As the owner you get it in every mode, as often as you like.' : 'Not in TTT or Run Hide Fight, where guns are part of the game.'].forEach((t, i) => c.fillText(t, 22, 446 + i * 30, W - 44)); } return; }
    c.fillStyle = role === 'owner' ? GOLD : BLUE; D.shield(c, 56, 130, 28); c.fillStyle = CREAM; c.font = 'bold 40px ' + FONT; c.fillText('Signed in as ' + (SAY[role] || ''), 100, 130, W - 120);
    c.font = '24px ' + FONT; c.fillStyle = grey; [(role === 'owner' ? 'Gold' : 'Blue') + ' name tape for everybody in the match.', role === 'owner' ? 'You can kick, mute or ban anybody, remove bots and make mods.' : 'You can kick, mute or ban players who are not staff, and remove bots.', 'Sign out on this headset when you are done.'].forEach((t, i) => c.fillText(t, 26, 222 + i * 46, W - 52)); }

  // ---------- what the buttons do ----------
  async refresh() { if (this.role_ !== 'owner') { this.mods = null; return; } const g = ++this.gen, j = await this.G.staff.mods(); if (g === this.gen) { this.mods = j; this.draw(); } }
  async makeCode() { if (this.busy) return; this.busy = true; this.note = ''; this.draw(); const c = await this.G.staff.newModCode(); this.busy = false; this.code = c || ''; if (!c) this.note = 'No connection. Try again'; else this.refresh(); this.draw(); }
  async drop(id) { if (this.busy) return; this.busy = true; this.draw(); await this.G.staff.remove(id); this.busy = false; await this.refresh(); this.draw(); }
  async out() { await this.G.staff.signOut(); this.role(); }

  // ---------- in the headset ----------
  build() {
    if (this.panel) return; super.build();
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const g = sc.getContext('2d'); g.fillStyle = DARK; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; g.strokeStyle = CREAM; g.stroke(); g.fillStyle = this.role_ === 'owner' ? GOLD : BLUE; D.shield(g, 64, 66, 34);
    const t = new THREE.CanvasTexture(sc); t.colorSpace = THREE.NoColorSpace; this.gear.material.uniforms.map.value = t; this.shieldCv = sc;
  }
  // the shield: further up the arm than the settings gear, on the wrist that gear is over, for staff only
  opening(dt) {
    const G = this.G, R = G.rig, Pl = G.player, s = this.G.menu; this.build(); const g = this.gear, i = s && !s.open && s.at >= 0 ? s.at : -1;
    if (!this.role_ || i < 0) { g.visible = false; this.k = 0; return; }
    const h = R.hands[i]; if (this.shieldCv && this.shieldFor !== this.role_) { this.shieldFor = this.role_; const x = this.shieldCv.getContext('2d'); x.fillStyle = this.role_ === 'owner' ? GOLD : BLUE; D.shield(x, 64, 66, 34); g.material.uniforms.map.value.needsUpdate = true; }
    const spot = a3.copy(h.lp).addScaledVector(a1.copy(Z).applyQuaternion(h.lf), -.22); spot.y += .045; g.visible = true; g.position.copy(spot); g.quaternion.setFromRotationMatrix(m1.lookAt(R.lh, spot, UP));
    const o = R.hands[1 - i], it = Pl.st[1 - i].item, busy = it && ['roll', 'syringe', 'vial', 'cuffs', 'knife'].includes(it.kind), tip = a1.copy(o.lp).addScaledVector(a2.copy(Z).applyQuaternion(o.lf), .04);
    if (o.ok && !busy && tip.distanceTo(spot) < .07) { if (this.k === 0) o.buzz(.3, 20); this.k += dt / .2; o.buzz(.12, 12); } else this.k = Math.max(0, this.k - dt * 3); g.material.uniforms.k.value = Math.min(1, this.k); g.scale.setScalar(1 + .25 * Math.min(1, this.k));
    if (this.k >= 1) { this.k = 0; g.visible = false; this.lead = 1 - i; this.show(); }
  }
  update(dt) {
    if (!this.role_) { if (this.open) this.close(); if (this.gear) this.gear.visible = false; return; }
    super.update(dt); if (this.open && this.gear) this.gear.visible = false;
    if ((this.open || this.page) && (this.tab === 'players' || this.tab === 'bots') && (this.redraw = (this.redraw || 0) - dt) <= 0) { this.redraw = .5; this.draw(); }
  }
  comfort() { }
  // ---------- on the website: a shield button next to the gear button ----------
  web() { super.web('staff', 'staffbox'); if (this.btn) this.btn.hidden = !this.role_; if (this.r.xr.addEventListener) this.r.xr.addEventListener('sessionend', () => { if (this.btn) this.btn.hidden = !this.role_; }); }
}
