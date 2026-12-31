// The staff sign-in behind you while you pick your side (lobby.js). Turn round: a small "Staff sign-in" button floats there.
// Point at it and pull the trigger, and it opens into a keypad: type the code, press Enter, and the database says whether it is right (staff.js).
// Signed in, the same panel shows your role and a Sign out button; the owner can also make a one-time code for a new mod, and take mods away.
import * as THREE from 'three';
import { tidy, okCode, CODE } from './staff.js';

export const W = 640, H = 556, PW = .64, PH = PW * H / W, BW = 512, BH = 112, BPW = .46, BPH = BPW * BH / BW, BACK = 1.35;
const FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif', CREAM = '#f3f0dc', DARK = '#101a17', DIM = '#2a3b34', MID = '#3f564c', RED = '#d8261c', GOLD = '#d9a72a', BLUE = '#2f6fd0';
const SAY = { owner: 'Owner', mod: 'Mod' }, NOTE = { wrong: 'Wrong code', wait: 'Too many tries. Wait a minute', net: 'No connection. Try again', short: 'Use 4 to 12 letters or numbers', done: 'The owner code is already set', same: 'Not the same. Try again' };
const round = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const canvas = (w, h) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// a little shield, for the button
function shield(c, x, y, s, fill) { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .8, y - s * .65); c.lineTo(x + s * .75, y + s * .1); c.quadraticCurveTo(x + s * .55, y + s * .75, x, y + s); c.quadraticCurveTo(x - s * .55, y + s * .75, x - s * .75, y + s * .1); c.lineTo(x - s * .8, y - s * .65); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 3; c.strokeStyle = CREAM; c.stroke(); }

export class StaffPad {
  constructor(G, scene, staff) {
    Object.assign(this, { G, staff, page: 'shut', typed: '', setup: '', first: '', note: '', show: false, code: '', mods: null, hot: [-1, -1], list: [], busy: false, gen: 0 });
    this.cv = canvas(W, H); this.c = this.cv && this.cv.getContext('2d'); this.bv = canvas(BW, BH); this.b = this.bv && this.bv.getContext('2d');
    const mat = cv => { const t = cv ? new THREE.CanvasTexture(cv) : new THREE.Texture(); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, uniforms: { map: { value: t } }, vertexShader: 'out vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; uniform sampler2D map; in vec2 q; out vec4 o; void main(){ o = texture(map, q); if (o.a < .02) discard; }' }); };
    this.pad = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat(this.cv)); this.btn = new THREE.Mesh(new THREE.PlaneGeometry(BPW, BPH), mat(this.bv));
    for (const m of [this.pad, this.btn]) { m.rotation.order = 'YXZ'; m.frustumCulled = false; scene.add(m); } this.pad.visible = false;
    this.ray = new THREE.Raycaster(); staff.on(() => { if (this.page === 'in') this.refresh(); this.draw(); });
    if (typeof addEventListener !== 'undefined') addEventListener('keydown', e => this.key(e));
    this.draw();
  }
  get open() { return this.page !== 'shut'; }
  // behind wherever you stood when the two came to face you, a little below your eyes, tilted up towards you
  place(o, eye) { const y = Math.max(o.y + 1.0, eye - .2); this.btn.position.set(o.x, y + .05, o.z + BACK); this.pad.position.set(o.x, y - .08, o.z + BACK - .05); for (const m of [this.btn, this.pad]) { m.rotation.set(-.18, Math.PI, 0); m.updateMatrixWorld(true); } }
  reset() { this.go('shut'); this.hot = [-1, -1]; }

  // ---------- pointing at it ----------
  hit(p, n, i) {
    const m = this.open ? this.pad : this.btn; this.ray.set(p, n); const h = this.ray.intersectObject(m, false)[0]; if (!h || !h.uv) { this.over(i, -1); return null; }
    const w = this.open ? W : BW, hh = this.open ? H : BH, x = h.uv.x * w, y = (1 - h.uv.y) * hh, k = this.open ? this.list.findIndex(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) : 0; this.over(i, k); return { t: h.distance, x, y, k, p: h.point };
  }
  over(i, k) { if (this.hot[i] === k) return; this.hot[i] = k; if (k >= 0) { const h = this.G.rig && this.G.rig.hands[i]; if (h) h.buzz(.15, 12); if (this.G.snd) this.G.snd.play('sel', null, { v: .18, wob: 0 }); } this.draw(); }
  press(at, i) {
    if (!at) return; const h = this.G.rig && this.G.rig.hands[i]; if (h) h.buzz(.5, 25);
    if (!this.open) { this.go(this.staff.role ? 'in' : 'code'); return this.click(); }
    const b = this.list[at.k]; if (!b || b.quiet) return; b.act(); this.click(); }
  click() { if (this.G.snd) this.G.snd.play('sel', null, { v: .6, wob: 0 }); this.draw(); }
  // a real keyboard works too, while the keypad is open
  key(e) { if (!['code', 'new1', 'new2'].includes(this.page) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, u = k.length === 1 ? k.toUpperCase() : ''; if (/^[A-Z0-9]$/.test(u)) this.type(u); else if (k === 'Backspace') this.type('\b'); else if (k === 'Enter') this.enter(); else if (k === 'Escape') this.go('shut'); else return; e.preventDefault(); e.stopImmediatePropagation(); }

  // ---------- what it does ----------
  go(p) { this.gen++; this.busy = false; this.page = p; this.typed = ''; this.show = false; if (p === 'shut' || p === 'code') { this.setup = this.first = ''; } if (p !== 'in') this.code = ''; if (p === 'in') this.refresh(); this.pad.visible = p !== 'shut'; this.btn.visible = p === 'shut'; this.hot = [-1, -1]; this.draw(); }
  type(ch) { if (this.busy) return; if (ch === '\b') this.typed = this.typed.slice(0, -1); else if (this.typed.length < CODE) this.typed = tidy(this.typed + ch); this.note = ''; this.draw(); }
  async enter() {
    if (this.busy) return; const t = this.typed, name = this.G.profile ? this.G.profile.name : '';
    if (!okCode(t)) { this.say(this.page === 'code' ? 'wrong' : 'short'); return; }
    if (this.page === 'new1') { this.first = t; this.page = 'new2'; this.typed = ''; this.note = ''; this.draw(); return; }
    if (this.page === 'new2' && t !== this.first) { this.first = ''; this.page = 'new1'; this.typed = ''; this.say('same'); return; }
    this.busy = true; this.draw(); const g = ++this.gen;
    const r = this.page === 'new2' ? await this.staff.setOwner(this.setup, t, name) : await this.staff.signIn(t, name); this.busy = false; if (g !== this.gen) return;
    if (r.setup) { this.setup = t; this.page = 'new1'; this.typed = ''; this.note = ''; this.draw(); return; }
    if (r.role) { this.setup = this.first = ''; this.go('in'); if (this.G.snd) this.G.snd.play('latch', null, { v: .8 }); for (const h of (this.G.rig ? this.G.rig.hands : [])) h.buzz(.8, 90); return; }
    if (this.page === 'new2' && r.err !== 'net') { this.first = ''; this.page = r.err === 'done' || r.err === 'wrong' ? 'code' : 'new1'; if (this.page === 'code') this.setup = ''; } this.typed = ''; this.say(r.err); }
  say(k) { this.note = NOTE[k] || k || ''; if (this.G.snd && k) this.G.snd.play('sel', null, { v: .4, r: .6, wob: 0 }); for (const h of (this.G.rig ? this.G.rig.hands : [])) if (k) h.buzz(.3, 60); this.draw(); }
  async refresh() { this.mods = null; if (this.staff.role !== 'owner') return; const g = this.gen, j = await this.staff.mods(); if (g === this.gen && this.page === 'in') { this.mods = j; this.draw(); } }
  async makeCode() { if (this.busy) return; this.busy = true; this.draw(); const c = await this.staff.newModCode(); this.busy = false; this.code = c || ''; if (!c) this.say('net'); else { this.note = ''; this.refresh(); } this.draw(); }
  async drop(id) { if (this.busy) return; this.busy = true; this.draw(); await this.staff.remove(id); this.busy = false; this.refresh(); this.draw(); }
  async out() { this.gen++; await this.staff.signOut(); this.go('shut'); }

  // ---------- what is on it ----------
  buttons() {
    const l = [], b = (x, y, w, h, say, act, o = {}) => l.push({ x, y, w, h, say, act, ...o }); b(W - 66, 12, 52, 52, '', () => this.go('shut'), { cross: true });
    if (this.page === 'in') {
      if (this.staff.role === 'owner') { b(20, 182, 295, 58, 'New mod code', () => this.makeCode(), { quiet: this.busy }); (this.mods ? this.mods.mods : []).slice(0, 2).forEach((m, i) => b(W - 170, 362 + i * 50, 150, 42, 'Remove', () => this.drop(m.id), { quiet: this.busy, small: true })); }
      b(20, 476, 295, 64, 'Sign out', () => this.out()); b(325, 476, 295, 64, 'Done', () => this.go('shut')); return l; }
    const g = 6, kw = (W - 40 - g * 9) / 10, key = (x, y, w, ch, say) => b(x, y, w, 58, say || ch, () => this.type(ch), { key: true, quiet: this.busy }), row = (s, i) => [...s].forEach((ch, k) => key(20 + k * (kw + g), 196 + i * 64, kw, ch));
    row('1234567890', 0); row('QWERTYUIOP', 1); row('ASDFGHJKL', 2); key(20 + 9 * (kw + g), 196 + 2 * 64, kw, '\b', 'Del'); row('ZXCVBNM', 3);
    b(20, 476, 196, 64, this.show ? 'Hide' : 'Show', () => { this.show = !this.show; }); b(226, 476, 394, 64, this.busy ? 'Checking\u2026' : 'Enter', () => this.enter(), { on: okCode(this.typed) && !this.busy, quiet: this.busy }); return l; }
  draw() {
    this.list = this.buttons(); this.drawButton(); const c = this.c; if (!c) return; c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round'; c.textBaseline = 'middle';
    round(c, 3, 3, W - 6, H - 6, 26); c.fillStyle = 'rgba(16,26,23,.96)'; c.fill(); c.lineWidth = 4; c.strokeStyle = CREAM; c.stroke();
    const role = this.staff.role, title = this.page === 'in' ? 'Staff' : this.page === 'code' ? 'Staff sign-in' : this.page === 'new1' ? 'Choose the owner code' : 'Type it again';
    shield(c, 44, 40, 20, role === 'owner' ? GOLD : role === 'mod' ? BLUE : MID); c.fillStyle = CREAM; c.font = 'bold 30px ' + FONT; c.fillText(title, 78, 41, W - 160); c.fillStyle = DIM; c.fillRect(20, 76, W - 40, 2);
    if (this.page === 'in') {
      c.fillStyle = CREAM; c.font = 'bold 36px ' + FONT; c.fillText('Signed in as ' + SAY[role], 22, 120, W - 44);
      if (role === 'owner') {
        c.font = '20px ' + FONT; c.fillStyle = '#9fae9f'; c.fillText('Works once,', 332, 200, W - 350); c.fillText('on one headset.', 332, 224, W - 350);
        if (this.code) { round(c, 20, 252, W - 40, 62, 14); c.fillStyle = DIM; c.fill(); c.fillStyle = CREAM; c.font = 'bold 24px ' + FONT; c.fillText('Mod code', 40, 284); c.font = 'bold 44px monospace'; c.fillText(this.code, 190, 285); }
        c.font = 'bold 24px ' + FONT; c.fillStyle = CREAM; const m = this.mods; c.fillText(m ? 'Mods: ' + m.mods.length + (m.mods.length > 2 ? ' (2 shown)' : '') + (m.codes ? '    Unused codes: ' + m.codes : '') : this.busy ? 'Working\u2026' : 'Mods', 22, 340);
        if (m) m.mods.slice(0, 2).forEach((x, i) => { c.font = 'bold 26px ' + FONT; c.fillText(x.name || 'No name', 40, 383 + i * 50, W - 240); });
      }
      c.font = '21px ' + FONT; c.fillStyle = '#9fae9f'; c.fillText((role === 'owner' ? 'Gold' : 'Blue') + ' name tape. Kick and Mute: Staff tab in the settings menu.', 22, 158, W - 44);
    } else {
      // the code you have typed: dots, unless you want to see it
      round(c, 20, 112, W - 40, 70, 12); c.fillStyle = DARK; c.fill(); c.lineWidth = 3; c.strokeStyle = MID; c.stroke(); c.fillStyle = CREAM;
      const s = this.typed; if (this.show) { c.font = 'bold 44px monospace'; c.fillText(s, 40, 148); } else for (let i = 0; i < s.length; i++) { c.beginPath(); c.arc(50 + i * 34, 147, 10, 0, Math.PI * 2); c.fill(); }
      c.font = 'bold 20px ' + FONT; c.textAlign = 'right'; c.fillText(s.length + ' / ' + CODE, W - 38, 148); c.textAlign = 'left';
      c.font = 'bold 22px ' + FONT; c.fillStyle = this.note ? '#ff8a7a' : '#9fae9f'; c.fillText(this.note || (this.page === 'code' ? 'Type your staff code' : this.page === 'new1' ? '4 to 12 letters or numbers. Only you should know it.' : 'The same code once more'), 22, 96, W - 44);
    }
    this.list.forEach((b, i) => {
      const hot = this.hot.includes(i); c.lineWidth = 3.5; round(c, b.x, b.y, b.w, b.h, 12); c.fillStyle = b.on ? RED : hot && !b.quiet ? MID : b.quiet ? DARK : DIM; c.fill(); if (hot && !b.quiet) { c.lineWidth = 3; c.strokeStyle = CREAM; c.stroke(); }
      if (b.cross) { c.strokeStyle = CREAM; c.lineWidth = 4; c.beginPath(); c.moveTo(b.x + 15, b.y + 15); c.lineTo(b.x + b.w - 15, b.y + b.h - 15); c.moveTo(b.x + b.w - 15, b.y + 15); c.lineTo(b.x + 15, b.y + b.h - 15); c.stroke(); return; }
      c.fillStyle = b.quiet ? '#6f7f78' : CREAM; c.textAlign = 'center'; c.font = 'bold ' + (b.big ? 30 : b.small ? 20 : b.key && b.say.length === 1 ? 30 : 24) + 'px ' + FONT; c.fillText(b.say, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 8); c.textAlign = 'left'; });
    this.pad.material.uniforms.map.value.needsUpdate = true; }
  drawButton() {
    const c = this.b; if (!c) return; const role = this.staff.role, hot = !this.open && this.hot.includes(0); c.clearRect(0, 0, BW, BH); round(c, 3, 3, BW - 6, BH - 6, 22); c.fillStyle = hot ? 'rgba(63,86,76,.97)' : 'rgba(16,26,23,.92)'; c.fill(); c.lineWidth = 4; c.strokeStyle = CREAM; c.stroke();
    shield(c, 58, BH / 2, 30, role === 'owner' ? GOLD : role === 'mod' ? BLUE : MID); c.fillStyle = CREAM; c.textBaseline = 'middle'; c.font = 'bold 40px ' + FONT; c.fillText(role ? 'Staff: ' + SAY[role] : 'Staff sign-in', 106, BH / 2 + 2, BW - 130);
    this.btn.material.uniforms.map.value.needsUpdate = true; }
}
