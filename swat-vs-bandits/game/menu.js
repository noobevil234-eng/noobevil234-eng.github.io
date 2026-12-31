// The settings menu: every setting has a picture and a name, with a slider or a row of named buttons next to it. (The only words in the game, besides the name tapes.)
// A second page shows your profile (profile.js): your name, which you can roll again or type with the keys on the menu, and your kills, deaths, wins and matches.
// In the headset: look at the inside of a wrist while that hand is empty, and a small gear shows up above it. Touch the gear with your other hand
// and the menu opens in front of you. Holding B or Y for a moment on an empty hand opens it too.
// Point at it with either hand and pull the trigger or press A or X, or just touch it with a finger. While it is open, triggers, A, B, X, Y and the sticks only
// work the menu (your grip still holds what you hold). B or Y, the cross in the corner, or walking away from it closes it; turn round and it comes back in front of you.
// Staff (staff.js) get a third page: everybody in the match, with Mute and Kick (match.js does it, the hub checks who asked).
// On the website the gear button in the corner opens the same menu on the page. Everything is kept on this device (prefs.js).
import * as THREE from 'three';
import { SNAPS, GFX } from './prefs.js';
import { LONG, fine } from './profile.js';
import { may } from './staff.js';

export const W = 640, H = 516, PW = .48, PH = .387; const FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif', CREAM = '#f3f0dc', DARK = '#101a17', DIM = '#2a3b34', MID = '#3f564c', RED = '#d8261c';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), FWD = V(0, 0, -1), UP = V(0, 1, 0), a1 = V(), a2 = V(), a3 = V(), m1 = new THREE.Matrix4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const top = i => 80 + i * 84; const X0 = 220, X1 = 620;

// ---------- the pictures ----------
const D = {
  speaker(c, x, y, s) { c.beginPath(); c.moveTo(x - s * .95, y - s * .32); c.lineTo(x - s * .5, y - s * .32); c.lineTo(x - s * .05, y - s * .78); c.lineTo(x - s * .05, y + s * .78); c.lineTo(x - s * .5, y + s * .32); c.lineTo(x - s * .95, y + s * .32); c.closePath(); c.fill(); for (const r of [.42, .78]) { c.beginPath(); c.arc(x + s * .05, y, s * r, -.85, .85); c.stroke(); } },
  voice(c, x, y, s) { c.beginPath(); c.arc(x - s * .4, y - s * .32, s * .34, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(x - s * .4, y + s * .85, s * .62, Math.PI, Math.PI * 2); c.fill(); for (const r of [.55, .9]) { c.beginPath(); c.arc(x - s * .2, y - s * .3, s * r, -.7, .7); c.stroke(); } },
  head(c, px, py, dx, dy, h) { const l = Math.hypot(dx, dy); dx /= l; dy /= l; const nx = -dy, ny = dx; c.beginPath(); c.moveTo(px + dx * h * .7, py + dy * h * .7); c.lineTo(px - dx * h * .4 + nx * h * .62, py - dy * h * .4 + ny * h * .62); c.lineTo(px - dx * h * .4 - nx * h * .62, py - dy * h * .4 - ny * h * .62); c.closePath(); c.fill(); },
  arcArrow(c, x, y, r, a0, a1, h) { c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke(); D.head(c, x + Math.cos(a1) * r, y + Math.sin(a1) * r, -Math.sin(a1), Math.cos(a1), h); },
  turn(c, x, y, s) { D.arcArrow(c, x, y, s * .72, Math.PI * .35, Math.PI * 1.95, s * .42); c.beginPath(); c.arc(x, y, s * .22, 0, Math.PI * 2); c.fill(); },
  snap(c, x, y, s) { const r = s * .8, p = [0, 1, 2, 3].map(k => { const a = Math.PI * (1.08 + k * .28); return [x + Math.cos(a) * r, y + s * .35 + Math.sin(a) * r]; }); c.beginPath(); c.moveTo(...p[0]); for (const q of p.slice(1)) c.lineTo(...q); c.stroke(); for (const q of p.slice(0, 3)) { c.beginPath(); c.arc(q[0], q[1], s * .13, 0, Math.PI * 2); c.fill(); } D.head(c, p[3][0], p[3][1], p[3][0] - p[2][0], p[3][1] - p[2][1], s * .42); },
  smooth(c, x, y, s) { D.arcArrow(c, x, y + s * .35, s * .8, Math.PI * 1.08, Math.PI * 1.92, s * .42); },
  wedge(c, x, y, s, deg) { c.beginPath(); c.arc(x, y, s * .78, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(x, y); c.arc(x, y, s * .78, -Math.PI / 2, -Math.PI / 2 + deg * Math.PI / 180); c.closePath(); c.fill(); },
  gauge(c, x, y, s) { c.beginPath(); c.arc(x, y + s * .3, s * .8, Math.PI, Math.PI * 2); c.stroke(); for (let k = 0; k <= 4; k++) { const a = Math.PI * (1 + k / 4); c.beginPath(); c.moveTo(x + Math.cos(a) * s * .55, y + s * .3 + Math.sin(a) * s * .55); c.lineTo(x + Math.cos(a) * s * .72, y + s * .3 + Math.sin(a) * s * .72); c.stroke(); } const a = Math.PI * 1.72; c.beginPath(); c.moveTo(x, y + s * .3); c.lineTo(x + Math.cos(a) * s * .62, y + s * .3 + Math.sin(a) * s * .62); c.stroke(); c.beginPath(); c.arc(x, y + s * .3, s * .14, 0, Math.PI * 2); c.fill(); },
  eye(c, x, y, s) { c.beginPath(); c.moveTo(x - s * .95, y); c.quadraticCurveTo(x, y - s * .95, x + s * .95, y); c.quadraticCurveTo(x, y + s * .95, x - s * .95, y); c.closePath(); c.stroke(); c.beginPath(); c.arc(x, y, s * .3, 0, Math.PI * 2); c.fill(); },
  view(c, x, y, s, k) { c.save(); c.fillStyle = CREAM; c.beginPath(); c.arc(x, y, s * .82, 0, Math.PI * 2); c.fill(); if (k) { c.fillStyle = DARK; c.beginPath(); c.arc(x, y, s * .82, 0, Math.PI * 2); c.arc(x, y, s * (.82 - .2 * k), 0, Math.PI * 2, true); c.fill('evenodd'); } c.restore(); },
  pad(c, x, y, s) { for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * s * .48, y, s * .4, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(x + d * s * .48, y, s * .14, 0, Math.PI * 2); c.fill(); } },
  feet(c, x, y, s) { for (const [dx, dy] of [[-.22, .18], [.22, -.2]]) { c.beginPath(); c.ellipse(x + dx * s, y + dy * s, s * .16, s * .3, 0, 0, Math.PI * 2); c.fill(); } },
  sticks(c, x, y, s, swap) { const l = x - s * .7, r = x + s * .7, R = s * .56; for (const cx of [l, r]) { c.beginPath(); c.arc(cx, y, R, 0, Math.PI * 2); c.stroke(); } D.feet(c, swap ? r : l, y, s * .75); D.arcArrow(c, swap ? l : r, y, s * .26, Math.PI * .6, Math.PI * 2.05, s * .3); },
  frame(c, x, y, s) { c.strokeRect(x - s * .9, y - s * .7, s * 1.8, s * 1.4); c.beginPath(); c.moveTo(x - s * .8, y + s * .6); c.lineTo(x - s * .25, y - s * .1); c.lineTo(x + s * .1, y + s * .25); c.lineTo(x + s * .4, y); c.lineTo(x + s * .8, y + s * .6); c.closePath(); c.fill(); c.beginPath(); c.arc(x + s * .45, y - s * .35, s * .16, 0, Math.PI * 2); c.fill(); },
  bars(c, x, y, s, n) { for (let k = 0; k < 3; k++) { const h = s * (.5 + k * .5), bx = x - s * .9 + k * s * .66, by = y + s * .75 - h; c.beginPath(); c.rect(bx, by, s * .46, h); if (k < n) c.fill(); else c.stroke(); } },
  person(c, x, y, s) { c.beginPath(); c.arc(x, y - s * .62, s * .24, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(x - s * .3, y + s * .85); c.lineTo(x - s * .3, y - s * .1); c.quadraticCurveTo(x, y - s * .38, x + s * .3, y - s * .1); c.lineTo(x + s * .3, y + s * .85); c.closePath(); c.fill(); },
  cross(c, x, y, s) { c.beginPath(); c.moveTo(x - s * .55, y - s * .55); c.lineTo(x + s * .55, y + s * .55); c.moveTo(x + s * .55, y - s * .55); c.lineTo(x - s * .55, y + s * .55); c.stroke(); },
  dice(c, x, y, s) { round(c, x - s * .8, y - s * .8, s * 1.6, s * 1.6, s * .35); c.stroke(); for (const [dx, dy] of [[-.4, -.4], [.4, .4], [0, 0], [.4, -.4], [-.4, .4]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, s * .14, 0, Math.PI * 2); c.fill(); } },
  keys(c, x, y, s) { round(c, x - s * 1.1, y - s * .7, s * 2.2, s * 1.4, s * .2); c.stroke(); for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) c.fillRect(x - s * .8 + k * s * .45, y - s * .4 + r * s * .4, s * .25, s * .22); c.fillRect(x - s * .5, y + s * .4, s, s * .14); },
  check(c, x, y, s) { c.beginPath(); c.moveTo(x - s * .7, y); c.lineTo(x - s * .2, y + s * .5); c.lineTo(x + s * .75, y - s * .55); c.stroke(); },
  back(c, x, y, s) { c.beginPath(); c.moveTo(x + s * .75, y); c.lineTo(x - s * .55, y); c.stroke(); D.head(c, x - s * .55, y, -1, 0, s * .6); },
  erase(c, x, y, s) { c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * .45, y - s * .6); c.lineTo(x + s * .85, y - s * .6); c.lineTo(x + s * .85, y + s * .6); c.lineTo(x - s * .45, y + s * .6); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x - s * .05, y - s * .25); c.lineTo(x + s * .45, y + s * .25); c.moveTo(x + s * .45, y - s * .25); c.lineTo(x - s * .05, y + s * .25); c.stroke(); },
  shield(c, x, y, s) { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .8, y - s * .65); c.lineTo(x + s * .75, y + s * .1); c.quadraticCurveTo(x + s * .55, y + s * .75, x, y + s); c.quadraticCurveTo(x - s * .55, y + s * .75, x - s * .75, y + s * .1); c.lineTo(x - s * .8, y - s * .65); c.closePath(); c.fill(); },
  gear(c, x, y, s, hole = DARK) { const n = 8; c.beginPath(); for (let k = 0; k < n * 4; k++) { const a = (k / (n * 4)) * Math.PI * 2, r = (k % 4 < 2 ? 1 : .74) * s; k ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); c.save(); c.fillStyle = hole; c.beginPath(); c.arc(x, y, s * .34, 0, Math.PI * 2); c.fill(); c.restore(); }
};
const round = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

export class Menu {
  constructor(G, renderer) {
    Object.assign(this, { G, r: renderer, open: false, page: false, tab: 'set', typed: '', hot: -1, drag: null, lead: 1, k: 0, at: -1, away: 0, motion: 0, blink: 0, yaw0: null });
    this.prev = [0, 1].map(() => ({ t: false, b: false })); this.touching = [false, false]; this.hold = [0, 0]; this.how = 'ray'; this.mute = [0, 1].map(() => ({ t: false, b: false, s: false }));
    const cv = this.cv = document.createElement('canvas'); cv.width = W; cv.height = H; this.c = cv.getContext('2d'); this.P = G.prefs;
    this.P.on(k => this.apply(k)); if (G.profile) G.profile.on(() => this.draw()); this.apply('vol'); this.apply('voice'); this.draw();
  }
  // what a change does straight away
  apply(k) {
    const G = this.G, P = this.P; if (k === 'vol' && G.snd) G.snd.level(P.vol); if (k === 'voice' && G.voices) G.voices.vol = P.voice;
    if (k === 'gfx') { if (G.resize) G.resize(); if (this.r.xr.isPresenting && this.r.xr.setFoveation) try { this.r.xr.setFoveation(GFX[P.gfx].fov); } catch (_) { } }
    this.draw();
  }

  // ---------- what is on the menu, and where ----------
  widgets() {
    const P = this.P, l = [], row = (i, list) => { const n = list.length, g = 10, w = (X1 - X0 - g * (n - 1)) / n; list.forEach((b, j) => l.push({ kind: 'button', x: X0 + j * (w + g), y: top(i) + 8, w, h: 68, ...b })); };
    const slide = (i, key, a, b, mark, show) => l.push({ kind: 'slider', key, a, b, mark, show, x: X0 + 14, y: top(i) + 8, w: X1 - X0 - 120, h: 68 });
    l.push({ kind: 'button', x: W - 68, y: 14, w: 52, h: 52, draw: (c, x, y) => D.cross(c, x, y, 26), act: () => this.close(), quiet: true });
    const S = this.G.staff, staff = S && S.role, tw = staff ? 172 : 196; if (this.tab === 'staff' && !staff) this.tab = 'set'; const tab = (i, t, say, draw) => l.push({ kind: 'button', inline: true, x: 16 + i * (tw + 10), y: 12, w: tw, h: 54, say, draw, on: this.tab === t || t === 'me' && this.tab === 'keys', act: () => this.go(t) });
    tab(0, 'set', 'Settings', (c, x, y, bg) => D.gear(c, x, y, 16, bg)); tab(1, 'me', 'Profile', (c, x, y) => D.person(c, x, y, 19)); if (staff) tab(2, 'staff', 'Staff', (c, x, y) => D.shield(c, x, y, 17));
    if (this.tab === 'me') return this.mine(l); if (this.tab === 'keys') return this.keyboard(l); if (this.tab === 'staff') return this.crew(l); if (this.tab === 'note') { l.push({ kind: 'button', key: true, x: 20, y: 436, w: W - 40, h: 66, say: 'OK', act: () => this.close() }); return l; }
    const pc = v => Math.round(v * 100) + '%';
    slide(0, 'vol', 0, 1, undefined, pc); slide(1, 'voice', 0, 2, 1, pc);
    row(2, [{ say: 'Snap', draw: (c, x, y) => D.snap(c, x, y, 19), on: !P.smooth, act: () => P.set('smooth', false) }, { say: 'Smooth', draw: (c, x, y) => D.smooth(c, x, y, 19), on: P.smooth, act: () => P.set('smooth', true) }]);
    if (P.smooth) slide(3, 'speed', 1, 5, 2.5, v => pc(v / 2.5)); else row(3, SNAPS.map(d => ({ say: d + '\u00b0', draw: (c, x, y) => D.wedge(c, x, y, 17, d), on: P.snap === d, act: () => P.set('snap', d) })));
    row(4, [[false, 'Walk left'], [true, 'Walk right']].map(([s, say]) => ({ say, draw: (c, x, y) => D.sticks(c, x, y, 26, s), on: P.swap === s, act: () => P.set('swap', s) })));
    return l;
  }
  // ---------- your profile ----------
  go(t) { this.tab = t; this.hot = -1; this.drag = null; this.sure = null; if (t === 'keys') this.typed = ''; this.draw(); }
  // ---------- staff: everybody else in the match ----------
  people() { const M = this.G.match, me = this.G.player.id; return [...M.names].filter(([id]) => id !== me).map(([id, name]) => ({ id, name, role: M.roles.get(id) || '', muted: M.muted.has(id) })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }
  crew(l) {
    const M = this.G.match, mine = this.G.staff.role, list = this.people(), pages = Math.max(1, Math.ceil(list.length / 6)); this.pg = Math.min(this.pg || 0, pages - 1); if (this.sure && performance.now() - this.sureAt > 3000) this.sure = null;
    if (pages > 1) l.push({ kind: 'button', x: 470, y: 82, w: 70, h: 46, draw: (c, x, y) => D.back(c, x, y, 13), act: () => { this.pg = (this.pg + pages - 1) % pages; } }, { kind: 'button', x: 550, y: 82, w: 70, h: 46, draw: (c, x, y) => { c.save(); c.translate(x, y); c.scale(-1, 1); D.back(c, 0, 0, 13); c.restore(); }, act: () => { this.pg = (this.pg + 1) % pages; } });
    list.slice(this.pg * 6, this.pg * 6 + 6).forEach((p, i) => { const y = 138 + i * 62, ok = may(mine, p.role);
      l.push({ kind: 'button', key: true, x: 330, y, w: 140, h: 52, say: p.muted ? 'Unmute' : 'Mute', quiet: !ok, off: !ok, act: () => { if (ok) M.staffDo(p.muted ? 'unmute' : 'mute', p.id); } },
        { kind: 'button', key: true, x: 480, y, w: 140, h: 52, say: this.sure === p.id ? 'Sure?' : 'Kick', on: this.sure === p.id, quiet: !ok, off: !ok, act: () => { if (!ok) return; if (this.sure !== p.id) { this.sure = p.id; this.sureAt = performance.now(); return; } this.sure = null; M.staffDo('kick', p.id); } }); });
    this.shown = list; return l; }
  // something the game has to tell you: for now only that staff kicked you
  notice(kind, ms) { this.tab = 'note'; this.noteKind = kind; this.noteMin = Math.max(1, Math.ceil(ms / 60000)); this.draw(); if (this.r.xr.isPresenting) { if (this.open) this.draw(); else this.show(); } else this.showPage(); }
  mine(l) { const pr = this.G.profile; l.push({ kind: 'button', x: 20, y: 172, w: 295, h: 68, say: 'New name', draw: (c, x, y) => D.dice(c, x, y, 15), act: () => pr && pr.roll() }, { kind: 'button', x: 325, y: 172, w: 295, h: 68, say: 'Type a name', draw: (c, x, y) => D.keys(c, x, y, 15), act: () => this.go('keys') }); return l; }
  keyboard(l) {
    const g = 6, kw = (W - 40 - g * 9) / 10, key = (x, y, w, ch, draw) => l.push({ kind: 'button', key: true, x, y, w, h: 62, say: draw ? '' : ch === ' ' ? 'Space' : ch, draw, act: () => this.type(ch) }), row = (s, i) => [...s].forEach((ch, k) => key(20 + k * (kw + g), 160 + i * 68, kw, ch));
    row('1234567890', 0); row('QWERTYUIOP', 1); row('ASDFGHJKL', 2); key(20 + 9 * (kw + g), 160 + 2 * 68, kw, '\b', (c, x, y) => D.erase(c, x, y, 17)); row('ZXCVBNM', 3); key(20 + 7 * (kw + g), 160 + 3 * 68, kw * 3 + g * 2, ' ');
    const ok = fine(this.typed); l.push({ kind: 'button', x: 20, y: 436, w: 295, h: 66, say: 'Back', draw: (c, x, y) => D.back(c, x, y, 15), act: () => this.go('me') }, { kind: 'button', x: 325, y: 436, w: 295, h: 66, say: 'Save', draw: (c, x, y) => D.check(c, x, y, 15), quiet: !ok, act: () => this.type('\n') }); return l; }
  type(ch) {
    const t = this.typed; if (ch === '\b') this.typed = t.slice(0, -1); else if (ch === '\n') { if (!fine(t)) { this.G.snd.play('sel', null, { v: .4, r: .6, wob: 0 }); return; } if (this.G.profile) this.G.profile.rename(t); this.go('me'); return; }
    else if (/^[A-Z0-9 ]$/.test(ch) && t.length < LONG && !(ch === ' ' && (!t || t.endsWith(' ')))) this.typed = t + ch; this.draw(); }
  // what the profile page shows besides its buttons
  card(c) {
    const pr = this.G.profile; if (!pr) return; c.textBaseline = 'middle'; c.fillStyle = c.strokeStyle = CREAM;
    if (this.tab === 'note') { c.fillStyle = RED; D.shield(c, 50, 130, 26); c.fillStyle = CREAM; c.font = 'bold 40px ' + FONT; c.fillText('Removed by staff', 92, 130, W - 120); c.font = '26px ' + FONT; ['Staff sent you out of the online match.', 'You can play online again in ' + this.noteMin + (this.noteMin === 1 ? ' minute.' : ' minutes.'), 'Until then you play against the computer.'].forEach((s, i) => c.fillText(s, 26, 220 + i * 50, W - 52)); return; }
    if (this.tab === 'staff') { const M = this.G.match, l = this.shown || [], pg = this.pg || 0; c.font = 'bold 26px ' + FONT; c.fillText(this.G.net ? 'Players in this match: ' + l.length : 'Not in an online match', 22, 105, 430); if (!l.length) { c.font = '24px ' + FONT; c.fillStyle = '#9fae9f'; c.fillText(this.G.net ? 'Nobody else is here yet.' : 'Kick and Mute work once you play online.', 22, 170, W - 44); return; }
      l.slice(pg * 6, pg * 6 + 6).forEach((p, i) => { const y = 138 + i * 62; round(c, 20, y, 300, 52, 10); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText(p.name, 32, y + (p.role || p.muted ? 18 : 27), 280); if (p.role || p.muted) { c.font = 'bold 17px ' + FONT; c.fillStyle = p.role === 'owner' ? '#e2b13a' : p.role === 'mod' ? '#6fa2ef' : '#ff8a7a'; c.fillText([p.role === 'owner' ? 'Owner' : p.role === 'mod' ? 'Mod' : '', p.muted ? 'Muted' : ''].filter(Boolean).join(' \u00b7 '), 32, y + 39, 280); c.fillStyle = CREAM; } }); return; }
    if (this.tab === 'keys') { round(c, 20, 82, W - 40, 66, 12); c.fillStyle = DARK; c.fill(); c.lineWidth = 3; c.strokeStyle = MID; c.stroke(); c.fillStyle = CREAM; c.font = 'bold 40px ' + FONT; const s = this.typed, w = c.measureText(s).width; c.fillText(s, 40, 117); c.fillRect(44 + w, 98, 4, 38); c.font = 'bold 20px ' + FONT; c.textAlign = 'right'; c.fillText(s.length + ' / ' + LONG, W - 38, 117); c.textAlign = 'left'; return; }
    D.person(c, 50, 122, 26); c.font = 'bold 22px ' + FONT; c.fillText('Your name', 88, 98); c.font = 'bold 44px ' + FONT; c.fillText(pr.name, 88, 140, W - 110);
    const stats = [['Kills', pr.kills], ['Deaths', pr.deaths], ['Wins', pr.wins], ['Matches', pr.matches]], bw = (W - 40 - 30) / 4;
    stats.forEach(([say, n], i) => { const x = 20 + i * (bw + 10); round(c, x, 262, bw, 116, 14); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.textAlign = 'center'; c.font = 'bold 46px ' + FONT; c.fillText(String(n), x + bw / 2, 306, bw - 12); c.font = 'bold 21px ' + FONT; c.fillText(say, x + bw / 2, 352, bw - 12); c.textAlign = 'left'; });
    c.font = 'bold 24px ' + FONT; c.fillText('Kills per death: ' + pr.ratio, 22, 412); const hush = this.G.match && this.G.match.muted.has(this.G.player.id); c.fillStyle = hush ? '#ff8a7a' : '#9fae9f'; c.font = (hush ? 'bold ' : '') + '20px ' + FONT; c.fillText(hush ? 'Staff have muted your voice for now.' : 'Kept on this headset only. No sign-in.', 22, 452); }
  rows() { if (this.tab !== 'set') return []; const P = this.P; return [[D.speaker, 'Volume'], [D.voice, 'Voices'], [D.turn, 'Turning'], P.smooth ? [D.gauge, 'Speed'] : [(c, x, y, s) => D.wedge(c, x, y, s, 45), 'Angle'], [D.pad, 'Sticks']]; }

  draw() {
    const c = this.c, P = this.P; this.list = this.widgets(); c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
    round(c, 3, 3, W - 6, H - 6, 26); c.fillStyle = 'rgba(16,26,23,.96)'; c.fill(); c.lineWidth = 4; c.strokeStyle = CREAM; c.stroke();
    c.textBaseline = 'middle'; c.fillStyle = DIM; c.fillRect(20, 74, W - 40, 2); if (this.tab !== 'set') this.card(c);
    this.rows().forEach(([f, name], i) => { const y = top(i) + 42; c.fillStyle = c.strokeStyle = CREAM; c.lineWidth = 3.5; f(c, 38, y, 18); c.font = 'bold 25px ' + FONT; c.fillText(name, 66, y + 1, X0 - 76); });
    this.list.forEach((w, i) => {
      const hot = i === this.hot || this.drag === w; c.lineWidth = 3.5;
      if (w.kind === 'button') { const bg = w.on ? RED : hot ? MID : w.quiet ? DARK : DIM; round(c, w.x, w.y, w.w, w.h, 12); c.fillStyle = bg; c.fill(); if (hot) { c.lineWidth = 3; c.strokeStyle = CREAM; c.stroke(); } c.fillStyle = c.strokeStyle = CREAM; c.lineWidth = 3.5; const cx = w.x + w.w / 2, cy = w.y + w.h / 2; if (!w.say) { w.draw(c, cx, cy, bg); return; }
        if (w.off) { c.lineWidth = 2; c.strokeStyle = DIM; c.stroke(); c.fillStyle = '#5d6b64'; }
        if (w.key) { c.textAlign = 'center'; c.font = 'bold ' + (w.say.length > 1 ? 22 : 30) + 'px ' + FONT; c.fillText(w.say, cx, cy + 1, w.w - 8); c.textAlign = 'left'; return; }
        if (w.inline) { w.draw(c, w.x + 32, cy, bg); c.font = 'bold 26px ' + FONT; c.fillText(w.say, w.x + 60, cy + 1, w.w - 70); return; } w.draw(c, cx, w.y + 25); c.textAlign = 'center'; c.font = 'bold 19px ' + FONT; c.fillText(w.say, cx, w.y + 55, w.w - 10); c.textAlign = 'left'; return; }
      const v = P[w.key], k = (v - w.a) / (w.b - w.a), cy = w.y + w.h / 2, x = w.x + k * w.w; round(c, w.x - 6, cy - 6, w.w + 12, 12, 6); c.fillStyle = DIM; c.fill(); round(c, w.x - 6, cy - 6, Math.max(12, k * w.w + 12), 12, 6); c.fillStyle = CREAM; c.fill();
      if (w.mark !== undefined) { const mx = w.x + (w.mark - w.a) / (w.b - w.a) * w.w; c.fillStyle = CREAM; c.fillRect(mx - 2, cy - 18, 4, 8); c.fillRect(mx - 2, cy + 10, 4, 8); }
      c.beginPath(); c.arc(x, cy, hot ? 19 : 16, 0, Math.PI * 2); c.fillStyle = RED; c.fill(); c.lineWidth = 3.5; c.strokeStyle = CREAM; c.stroke(); if (w.show) { c.fillStyle = CREAM; c.font = 'bold 22px ' + FONT; c.textAlign = 'right'; c.fillText(w.show(v), X1, cy + 1); c.textAlign = 'left'; }
    });
    if (this.tex) this.tex.needsUpdate = true;
  }
  hit(x, y) { return this.list.findIndex(w => w.kind === 'slider' ? x > w.x - 30 && x < w.x + w.w + 30 && y > w.y && y < w.y + w.h : x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h); }
  hover(x, y) { const i = x === null ? -1 : this.hit(x, y); if (i !== this.hot) { this.hot = i; this.draw(); if (i >= 0 && this.open) { this.G.snd.play('sel', null, { v: .18, wob: 0 }); this.G.rig.hands[this.lead].buzz(.15, 12); } } return i; }
  down(x, y) { const i = this.hit(x, y), w = this.list[i]; if (!w) return; if (w.kind === 'slider') { this.drag = w; this.move(x); return; } if (!w.quiet) this.G.snd.play('sel', null, { v: .6, wob: 0 }); w.act(); if (this.open) this.G.rig.hands[this.lead].buzz(.5, 25); this.draw(); }
  move(x) { const w = this.drag; if (!w) return; const v = w.a + clamp((x - w.x) / w.w, 0, 1) * (w.b - w.a), step = (w.b - w.a) / 10, was = Math.round(this.P[w.key] / step); let n = Math.round(v / (step / 4)) * step / 4; if (w.mark !== undefined && Math.abs(n - w.mark) < step * .3) n = w.mark; this.P.set(w.key, n); if (Math.round(n / step) !== was) { this.G.snd.play('sel', null, { v: .3, r: .8 + .5 * (n - w.a) / (w.b - w.a), wob: 0 }); if (this.open) this.G.rig.hands[this.lead].buzz(.2, 10); } this.draw(); }
  up() { this.drag = null; this.draw(); }

  // ---------- in the headset ----------
  build() {
    if (this.panel) return; const G = this.G, R = G.rig, tex = this.tex = new THREE.CanvasTexture(this.cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    const mat = (map, extra = '') => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: map }, k: { value: 0 } }, vertexShader: 'out vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `precision highp float; uniform sampler2D map; uniform float k; in vec2 q; out vec4 o; void main(){ o = texture(map, q); ${extra} if (o.a < .02) discard; }` });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat(tex)); this.panel.rotation.order = 'YXZ';
    // the gear over your wrist; a red ring fills round it while your other hand touches it
    const gc = document.createElement('canvas'); gc.width = gc.height = 128; const g = gc.getContext('2d'); g.fillStyle = DARK; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; g.strokeStyle = CREAM; g.stroke(); g.fillStyle = CREAM; D.gear(g, 64, 64, 36); const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.NoColorSpace;
    this.gear = new THREE.Mesh(new THREE.PlaneGeometry(.06, .06), mat(gt, 'vec2 d = q - .5; float r = length(d), a = atan(d.x, d.y)/6.2832 + .5; if (r > .40 && r < .48 && a < k) o = vec4(.85, .15, .11, 1.);'));
    const beam = new THREE.BoxGeometry(.004, .004, 1); beam.translate(0, 0, .5); this.beams = [0, 1].map(() => { const m = new THREE.Mesh(beam, G.flat([.95, .94, .86])); m.material.depthTest = false; return m; }); this.dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.006, 8, 6), G.flat([.85, .15, .11])); m.material.depthTest = false; return m; });
    for (const m of [this.panel, this.gear, ...this.beams, ...this.dots]) { m.frustumCulled = false; m.renderOrder = 3100; m.visible = false; R.group.add(m); } for (const m of [...this.beams, ...this.dots]) { m.renderOrder = 3101; m.material.transparent = true; }
  }
  // everything here is worked out in the space of the rig, where your head and hands are as the headset reports them
  show() {
    const R = this.G.rig; this.build(); if (this.page) this.leavePage(); this.open = true; this.hot = -1; this.drag = null; this.away = 0; this.touching = [false, false]; this.place(); this.panel.visible = true; this.gear.visible = false; this.draw();
    this.G.snd.play('latch', null, { v: .5 }); for (const h of R.hands) h.buzz(.6, 40);
  }
  // in front of you, a little below your eyes, within reach of a finger
  place() { const R = this.G.rig, a = R.facing(R.lq), F = a1.set(Math.sin(a), 0, Math.cos(a)); this.panel.position.copy(R.lh).addScaledVector(F, .45); this.panel.position.y = R.lh.y - .14; this.panel.rotation.set(-.25, Math.atan2(-F.x, -F.z), 0); this.panel.updateMatrix(); }
  close() { if (this.tab === 'note') { this.tab = 'set'; this.draw(); } if (!this.open) { if (this.page) this.leavePage(); return; } this.open = false; this.drag = null; this.panel.visible = false; for (const m of [...this.beams, ...this.dots]) m.visible = false; this.G.snd.play('latch', null, { v: .35, r: .8 }); for (const i of [0, 1]) { const m = this.mute[i]; m.t = m.b = m.s = true; } }
  ray(h) {
    const inv = m1.copy(this.panel.matrix).invert(), o = a2.copy(h.lp).applyMatrix4(inv), d = a3.copy(Z).applyQuaternion(h.la).transformDirection(inv); if (d.z > -1e-3 || o.z <= 0) return null; const t = -o.z / d.z, x = o.x + d.x * t, y = o.y + d.y * t;
    return Math.abs(x) < PW / 2 + .03 && Math.abs(y) < PH / 2 + .03 && t < 3 ? { t, x: (x / PW + .5) * W, y: (.5 - y / PH) * H, p: V(x, y, .004).applyMatrix4(this.panel.matrix) } : null;
  }
  // called every frame while you play, after the headset has been read and before anything else uses the hands
  update(dt) {
    const G = this.G, R = G.rig, Pl = G.player;
    // a press is the trigger or A / X; B or Y closes
    const fresh = R.hands.map((h, i) => { const p = this.prev[i], t = h.trig > .5 || h.a, b = h.b, f = { t: t && !p.t, b: b && !p.b, m: h.menu && !p.m }; p.t = t; p.b = b; p.m = h.menu; return f; }), other = (R.menu || this.keyed) && !this.wasOther, menu = fresh[0].m || fresh[1].m || other; this.wasOther = R.menu || this.keyed; this.keyed = false;
    if (this.open) {
      // a finger on the panel works it like a touch screen; otherwise each hand points a beam at it
      const touch = R.hands.map((h, i) => h.ok ? this.poke(h, i) : (this.touching[i] = false, null)), hits = R.hands.map((h, i) => h.ok && !touch[i] ? this.ray(h) : null), held = i => R.hands[i].trig > .3 || R.hands[i].a;
      if (this.drag && this.how === 'ray' && !held(this.lead)) this.up(); if (this.drag && this.how === 'touch' && !touch[this.lead]) this.up();
      for (const i of [0, 1]) { const t = touch[i]; if (t && t.start) { this.lead = i; this.how = 'touch'; this.down(t.x, t.y); } else if (fresh[i].t && hits[i] && !this.drag) { this.lead = i; this.how = 'ray'; this.down(hits[i].x, hits[i].y); } }
      const at = i => touch[i] || hits[i]; if (!at(this.lead) && at(1 - this.lead) && !this.drag) this.lead = 1 - this.lead; const h = at(this.lead); if (h) { if (this.drag) this.move(h.x); this.hover(h.x, h.y); } else this.hover(null);
      for (const i of [0, 1]) { const B = this.beams[i], hd = R.hands[i], x = hits[i]; B.visible = hd.ok && !touch[i]; B.position.copy(hd.lp).addScaledVector(a1.copy(Z).applyQuaternion(hd.la), .05); B.quaternion.copy(hd.la); B.scale.set(1, 1, x ? Math.max(.01, x.t - .05) : .25); this.dots[i].visible = !!(x || touch[i]); if (x || touch[i]) this.dots[i].position.copy((x || touch[i]).p); }
      // B or Y closes it, and so does walking away from it. Turn round and it comes back in front of you
      const to = a1.copy(this.panel.position).sub(R.lh), far = to.length(); to.y = 0; to.normalize(); const look = a2.copy(FWD).applyQuaternion(R.lq); look.y = 0; look.normalize(); this.away = to.dot(look) < .3 ? this.away + dt : 0; if (this.away > .7) { this.away = 0; this.place(); }
      if (fresh[0].b || fresh[1].b || menu || far > 1.5 || !Pl.playing) this.close();
    } else if (menu) this.show(); else { this.wrist(dt); this.button(dt); }
    // the cross can close it halfway through the frame: no beams or dots are left behind
    if (!this.open && this.beams) for (const m of [...this.beams, ...this.dots]) m.visible = false;
    if ((this.open || this.page) && this.tab === 'staff' && (this.redraw = (this.redraw || 0) - dt) <= 0) { this.redraw = .5; this.draw(); }
    this.block(); this.comfort(dt);
  }
  // where a fingertip is on the panel: pushed in = pressed, pulled back = let go
  poke(h, i) {
    const inv = m1.copy(this.panel.matrix).invert(), o = a2.copy(h.lp).addScaledVector(a3.copy(Z).applyQuaternion(h.lf), .04).applyMatrix4(inv), inside = m => Math.abs(o.x) < PW / 2 + m && Math.abs(o.y) < PH / 2 + m, hit = start => ({ start, x: (o.x / PW + .5) * W, y: (.5 - o.y / PH) * H, p: V(o.x, o.y, .004).applyMatrix4(this.panel.matrix) });
    if (this.touching[i]) { if (o.z > .035 || o.z < -.15 || !inside(.03)) { this.touching[i] = false; return null; } return hit(false); }
    if (o.z < .012 && o.z > -.06 && inside(0)) { this.touching[i] = true; h.buzz(.4, 20); return hit(true); } return null;
  }
  // hold B or Y for a moment on a hand that holds nothing
  button(dt) {
    const R = this.G.rig, Pl = this.G.player; for (const i of [0, 1]) { const h = R.hands[i], s = Pl.st[i]; if (h.ok && h.b && !s.item && !s.role && !this.mute[i].b) { this.hold[i] += dt; h.buzz(.1 + .4 * this.hold[i], 12); if (this.hold[i] > .6) { this.hold[0] = this.hold[1] = 0; this.lead = i; this.show(); return; } } else this.hold[i] = 0; }
  }
  // the gear over whichever empty hand you look at; the other hand touches it
  wrist(dt) {
    const G = this.G, R = G.rig, Pl = G.player; this.build(); let best = -1, bc = .80; const look = a3.copy(FWD).applyQuaternion(R.lq), spot = [V(), V()];
    for (const i of [0, 1]) { const h = R.hands[i], s = Pl.st[i]; if (!h.ok || s.item || s.role) continue; spot[i].copy(h.lp).addScaledVector(a1.copy(Z).applyQuaternion(h.lf), -.10); spot[i].y += .045; const to = a2.copy(spot[i]).sub(R.lh), d = to.length(); if (d > .70 || d < .12) continue; const k = to.divideScalar(d).dot(look) + (i === this.at ? .2 : 0); if (k > bc) { bc = k; best = i; } }
    const g = this.gear; if (best < 0) { g.visible = false; this.k = 0; this.at = -1; return; } if (best !== this.at) { this.at = best; this.k = 0; } const i = best;
    g.visible = true; g.position.copy(spot[i]); g.quaternion.setFromRotationMatrix(m1.lookAt(R.lh, spot[i], UP)); const o = R.hands[1 - i], it = Pl.st[1 - i].item, busy = it && ['roll', 'syringe', 'vial', 'cuffs', 'knife'].includes(it.kind), tip = a1.copy(o.lp).addScaledVector(a2.copy(Z).applyQuaternion(o.lf), .04);
    if (o.ok && !busy && tip.distanceTo(spot[i]) < .09) { if (this.k === 0) o.buzz(.3, 20); this.k += dt / .2; o.buzz(.12, 12); } else this.k = Math.max(0, this.k - dt * 3); g.material.uniforms.k.value = Math.min(1, this.k); g.scale.setScalar(1 + .25 * Math.min(1, this.k));
    if (this.k >= 1) { this.k = 0; this.at = -1; g.visible = false; this.lead = 1 - i; this.show(); }
  }
  // while the menu is open the game does not see your triggers, buttons or sticks; after it closes, not until you have let go of them
  block() {
    for (const [i, h] of this.G.rig.hands.entries()) { const m = this.mute[i]; if (this.open) { m.t = m.b = m.s = true; } if (m.t) { if (!this.open && h.trig < .2) m.t = false; else h.trig = 0; } if (m.b) { if (!this.open && !h.a && !h.b) m.b = false; else h.a = h.b = false; } if (m.s) { if (!this.open && !h.sc && Math.hypot(h.sx, h.sy) < .3) m.s = false; else { h.sx = h.sy = 0; h.sc = false; } } }
  }
  // dark edges while the stick moves or turns you, if you want them
  comfort(dt) {
    const G = this.G, R = G.rig, P = G.player, lv = this.P.vig; let want = 0; const dy = this.yaw0 === null ? 0 : Math.abs(R.yaw - this.yaw0); this.yaw0 = R.yaw;
    if (lv && P.playing && !P.dead) { if (dy > .3) this.blink = .22; const sp = Math.hypot(P.vx || 0, P.vz || 0); want = Math.max(clamp((sp - .3) / 2.5, 0, 1), clamp(dy / dt / 1.6, 0, 1), this.blink > 0 ? 1 : 0); }
    this.blink -= dt; this.motion += (want - this.motion) * Math.min(1, dt * (want > this.motion ? 10 : 4)); G.visor.vig = lv / 3 * this.motion;
  }

  // ---------- on the website ----------
  web() {
    const b = document.getElementById('set'), box = document.getElementById('prefs'); if (!b || !box) return; this.btn = b; this.box = box; b.hidden = false;
    // typing a name with a real keyboard works too, on the page or in the headset
    addEventListener('keydown', e => { if (this.tab !== 'keys' || !(this.page || this.open) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, u = k.length === 1 ? k.toUpperCase() : ''; let ch = null; if (/^[A-Z0-9 ]$/.test(u)) ch = u; else if (k === 'Backspace') ch = '\b'; else if (k === 'Enter') ch = '\n'; else if (k === 'Escape') { this.go('me'); e.preventDefault(); e.stopImmediatePropagation(); return; } if (ch === null) return; this.type(ch); e.preventDefault(); e.stopImmediatePropagation(); }); b.addEventListener('click', () => this.page ? this.leavePage() : this.showPage());
    const xy = e => { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    this.cv.addEventListener('pointerdown', e => { e.preventDefault(); this.cv.setPointerCapture(e.pointerId); const [x, y] = xy(e); this.hover(x, y); this.down(x, y); });
    this.cv.addEventListener('pointermove', e => { const [x, y] = xy(e); if (this.drag) this.move(x); this.hover(x, y); }); this.cv.addEventListener('pointerup', () => this.up()); this.cv.addEventListener('pointerleave', () => { if (!this.drag) this.hover(null); });
    box.addEventListener('click', e => { if (e.target === box) this.leavePage(); }); addEventListener('keydown', e => { if (this.r.xr.isPresenting && ['ContextMenu', 'Menu', 'GoBack', 'BrowserBack', 'Escape'].includes(e.key)) { this.keyed = true; e.preventDefault(); } }); addEventListener('keydown', e => { if (e.key === 'Escape' && this.page) this.leavePage(); });
    this.r.xr.addEventListener('sessionstart', () => { this.leavePage(); b.hidden = true; }); this.r.xr.addEventListener('sessionend', () => { this.close(); b.hidden = false; });
  }
  showPage() { if (!this.box) return; this.page = true; this.hot = -1; this.box.appendChild(this.cv); this.box.hidden = false; this.btn.setAttribute('aria-expanded', 'true'); this.draw(); }
  leavePage() { this.page = false; this.drag = null; if (!this.box) return; this.box.hidden = true; this.btn.setAttribute('aria-expanded', 'false'); }
}
