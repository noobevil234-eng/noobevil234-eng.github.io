'use strict';
/* Playing online, for the website and the Quest app. Somebody makes a room and gets a 6-digit code; friends type it in or open the link.
   Up to four people, all on the blue team, against the reds. Browsers find each other through two small message services (PeerJS's, and the
   game's own database), then talk directly to each other. If whoever runs the match leaves, match.js hands it to the next person. */
const ONLINE = {
  size: 4, pre: 'wobv' + PROTO + '-', signals: 'wss://0.peerjs.com/peerjs', backup: 'wss://tvgebeumarjnwjvuffva.supabase.co/realtime/v1/websocket?apikey=sb_publishable_iRu43g7bCeuxvzPI2ac6eQ_ftaGT4PS&vsn=1.0.0', link: 'https://noobevil234-eng.github.io/wobbers/?room=',
  ice: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }]
};
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) { const q = new URLSearchParams(location.search), local = v => /^ws:\/\/127\.0\.0\.1:\d+\//.test(v || '') ? v : ''; ONLINE.signals = local(q.get('sig')); ONLINE.backup = local(q.get('sig2')); ONLINE.ice = []; } // tests on this computer
const someLetters = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => 'abcdefghijklmnopqrstuvwxyz234567'[v & 31]).join('');

/* ---------------- passing notes, just until two browsers are connected ---------------- */
class Post {
  constructor(id, room, on) { this.id = id; this.on = on; this.wires = []; this.shut = false; if (ONLINE.signals) this.open(() => this.peerjs()); if (ONLINE.backup) this.open(() => this.database(room)); }
  get up() { return this.wires.some(w => w.up); }
  open(make) { if (this.shut) return; let w; try { w = make(); } catch { return; } this.wires.push(w); w.ws.onclose = () => { clearInterval(w.beat); this.wires = this.wires.filter(x => x !== w); if (!this.shut) setTimeout(() => this.open(make), w.taken ? 6000 : 3000); }; w.ws.onerror = () => {}; }
  peerjs() {
    const w = { up: false, ws: new WebSocket(`${ONLINE.signals}?key=peerjs&id=${this.id}&token=${someLetters(10)}&version=1.5.5`) }, say = m => { if (w.ws.readyState === 1) w.ws.send(JSON.stringify(m)); };
    w.ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { w.up = true; this.on.up(); } else if (m.type === 'ID-TAKEN') { w.taken = true; this.on.taken(); w.ws.close(); } else if (m.type === 'OFFER' && m.payload) this.on.note(m.payload); };
    w.send = (to, note) => say({ type: 'OFFER', dst: to, payload: note }); w.beat = setInterval(() => say({ type: 'HEARTBEAT' }), 5000); return w;
  }
  database(room) {
    const topic = 'realtime:' + ONLINE.pre + room, w = { up: false, ws: new WebSocket(ONLINE.backup) }; let ref = 1; const say = (t, event, payload) => { if (w.ws.readyState === 1) w.ws.send(JSON.stringify({ topic: t, event, payload, ref: String(ref++), join_ref: '1' })); };
    w.ws.onopen = () => say(topic, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } });
    w.ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.topic !== topic) return; if (m.event === 'phx_reply' && !w.up && m.payload && m.payload.status === 'ok') { w.up = true; this.on.up(); } else if (m.event === 'broadcast' && m.payload && m.payload.event === 'note' && m.payload.payload && m.payload.payload.to === this.id) this.on.note(m.payload.payload); };
    w.send = (to, note) => say(topic, 'broadcast', { type: 'broadcast', event: 'note', payload: note }); w.beat = setInterval(() => say('phoenix', 'heartbeat', {}), 25000); return w;
  }
  send(to, note) { note = { ...note, to, from: this.id, note: someLetters(12) }; for (const w of this.wires) if (w.up) w.send(to, note); }
  close() { this.shut = true; for (const w of this.wires) { clearInterval(w.beat); try { w.ws.close(); } catch { /* gone */ } } this.wires = []; }
}

/* ---------------- the room ---------------- */
const rooms = {
  me: someLetters(12), code: '', stage: 'out', note: '', seq: 0, post: null, door: null, links: new Map(), read: new Set(), mine: {}, sent: {}, watchers: [], typed: '', run: 0,
  get inside() { return this.stage === 'in'; },
  get friends() { return [...this.links.values()].filter(l => l.met); },
  doorOf: code => ONLINE.pre + code + '-door', idOf(id) { return ONLINE.pre + id; },

  /* What the game sees: the same thing it gets from the page's live room in Claude (net.js). */
  api: {
    presence: async patch => { const r = rooms, next = { ...r.mine }; for (const k in patch) if (patch[k] === null || patch[k] === undefined) delete next[k]; else next[k] = patch[k]; r.mine = next; r.dirty = true; r.tell(); },
    onPeers: f => { rooms.watchers.push(f); rooms.tell(); }, onConnection: () => {}, connected: () => true
  },
  tell() {
    if (this.telling) return; this.telling = true;
    setTimeout(() => { this.telling = false; const peers = [{ peer: this.me, sameTab: true, kind: 'viewer', presence: this.mine }]; if (this.inside) for (const l of this.friends) peers.push({ peer: l.id, sameTab: false, kind: 'viewer', presence: l.presence, updatedAt: l.heard }); for (const f of this.watchers) f({ peers }); }, 0);
  },
  say(t) { this.note = t; this.draw(); },

  make() { if (this.stage !== 'out') return; const code = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); this.begin(code); this.seq = 1; this.stage = 'making'; this.guard(); this.answerDoor(); this.say('Making a room…'); },
  enter(text) {
    if (this.stage !== 'out') return; const code = String(text || '').replace(/\D/g, ''); if (code.length !== 6) return this.say('A room code is 6 numbers.');
    this.begin(code); this.stage = 'joining'; this.guard(); this.say('Looking for the room…');
  },
  begin(code) {
    this.code = code; this.run++; this.read.clear(); this.note = ''; this.sent = {}; const run = this.run;
    this.post = new Post(this.idOf(this.me), code, { up: () => { if (run === this.run) this.ready(); }, taken: () => {}, note: m => { if (run === this.run) this.got(m, false); } });
  },
  guard() { const run = this.run; setTimeout(() => { if (run !== this.run || this.inside) return; this.leave(this.post && this.post.up ? (this.stage === 'joining' ? (this.links.size && this.found ? 'Found the room, but couldn\'t connect. Try again, or try different Wi-Fi.' : 'No room with that code. Check the numbers.') : 'Couldn\'t make a room. Try again.') : 'Couldn\'t get online. Check your internet.'); }, 22000); },
  ready() { if (this.stage === 'joining' && !this.links.size) this.call(this.doorOf(this.code), true); if (this.stage === 'making' && this.door && this.door.up) this.settle(); },
  /* Whoever has the door answers people who come with the code. */
  answerDoor() {
    const run = this.run; this.door = new Post(this.doorOf(this.code), this.code, { up: () => { if (run === this.run && this.stage === 'making') this.ready(); }, taken: () => { if (run !== this.run) return; if (this.stage === 'making') { this.leave(''); this.make(); } else if (this.inside && this.lost && !this.links.size) { const code = this.code; this.leave(''); this.enter(code); } }, note: m => { if (run === this.run) this.got(m, true); } });
  },
  settle() { this.stage = 'in'; this.found = false; this.say(''); this.dirty = true; if (app.mode === 'title' || app.mode === 'over') lobby.open(); this.squad(); this.tell(); },

  /* Ring somebody: an offer goes out until they answer. */
  async call(to, atDoor, seq) {
    const l = this.link(true, atDoor), run = this.run; l.to = to; this.links.set(l.call, l);
    try { await l.pc.setLocalDescription(await l.pc.createOffer()); await this.gathered(l.pc); } catch { return this.drop(l); }
    for (let k = 0; k < 6 && run === this.run && !l.answered && !l.gone; k++) { this.post.send(to, { k: 'offer', call: l.call, sdp: l.pc.localDescription.sdp, id: this.me, seq, v: PROTO }); await new Promise(r => setTimeout(r, 3000)); }
  },
  async got(m, atDoor) {
    if (!m || typeof m.note !== 'string' || this.read.has(m.note) || typeof m.call !== 'string' || typeof m.from !== 'string') return; this.read.add(m.note); if (this.read.size > 3000) this.read.clear();
    const from = m.from, post = atDoor ? this.door : this.post;
    if (m.k === 'offer' && typeof m.sdp === 'string' && /^[a-z2-7]{12}$/.test(m.id) && m.id !== this.me && this.inside) {
      const again = [...this.links.values()].find(l => l.call === m.call); if (again) { if (again.answer) post.send(from, again.answer); return; }
      if (m.v !== PROTO) return post.send(from, { k: 'no', call: m.call, why: 'old' });
      for (const l of [...this.links.values()]) if (l.id === m.id) this.drop(l); if (this.links.size >= ONLINE.size - 1) return post.send(from, { k: 'no', call: m.call, why: 'full' });
      const l = this.link(false, atDoor); l.call = m.call; l.id = m.id; l.seq = atDoor ? (this.last = Math.max(this.last || 0, this.seq, ...[...this.links.values()].map(x => x.seq || 0)) + 1) : clamp(m.seq | 0, 2, 1e6); this.links.set(l.call, l); setTimeout(() => { if (!l.met) this.drop(l); }, 25000);
      try { await l.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await l.pc.setLocalDescription(await l.pc.createAnswer()); await this.gathered(l.pc); } catch { return this.drop(l); }
      l.answer = { k: 'answer', call: l.call, sdp: l.pc.localDescription.sdp, id: this.me }; post.send(from, l.answer);
    } else if (m.k === 'answer' && typeof m.sdp === 'string') { const l = this.links.get(m.call); if (!l || !l.caller || l.answered) return; l.answered = this.found = true; l.id = String(m.id); try { await l.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); } catch { this.drop(l); } }
    else if (m.k === 'no' && this.stage === 'joining' && this.links.has(m.call)) this.leave(m.why === 'full' ? 'That room is full. Rooms hold 4 people.' : 'You have different versions of the game. Everybody close it and open it again.');
  },
  gathered(pc) { return pc.iceGatheringState === 'complete' ? null : new Promise(ok => { const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); },

  /* One friend's browser */
  link(caller, atDoor) {
    const pc = new RTCPeerConnection({ iceServers: ONLINE.ice }), l = { pc, caller, atDoor, call: someLetters(14), id: '', seq: 0, presence: {}, heard: Date.now(), met: false, gone: false }; l.wire = pc.createDataChannel('wobble', { negotiated: true, id: 0 });
    l.wire.onopen = () => { l.heard = Date.now(); if (!caller) { l.met = true; this.hand(l, atDoor ? { t: 'in', id: this.me, seq: this.seq, yours: l.seq, others: [...this.links.values()].filter(x => x !== l && x.id && x.seq < l.seq).map(x => x.id) } : { t: 'met', id: this.me, seq: this.seq }); this.whole(l); this.cameIn(l); } };
    l.wire.onmessage = e => { if (l.gone || typeof e.data !== 'string' || e.data.length > 12000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.hear(l, m); };
    l.wire.onclose = () => this.drop(l); pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.drop(l); }; return l;
  },
  hand(l, m) { if (l.wire.readyState !== 'open') return false; try { l.wire.send(typeof m === 'string' ? m : JSON.stringify(m)); return true; } catch { return false; } },
  whole(l) { l.behind = false; this.hand(l, { t: 'all', p: this.mine }); },
  hear(l, m) {
    l.heard = Date.now();
    if (m.t === 'in' && l.caller && l.atDoor && !l.met) { l.seq = m.seq | 0; this.seq = m.yours | 0; l.met = true; this.whole(l); this.waiting = (Array.isArray(m.others) ? m.others : []).filter(id => /^[a-z2-7]{12}$/.test(id) && id !== this.me).slice(0, 2); for (const id of this.waiting) this.call(this.idOf(id), false, this.seq); this.complete(); }
    else if (m.t === 'met' && l.caller && !l.met) { l.seq = m.seq | 0; l.met = true; this.whole(l); this.complete(); }
    else if (m.t === 'all' && m.p && typeof m.p === 'object') { l.presence = m.p; this.tell(); }
    else if (m.t === 'p' && m.p && typeof m.p === 'object') { const next = { ...l.presence, ...m.p }; for (const k of Object.keys(next)) if (next[k] === null) delete next[k]; if (JSON.stringify(next).length < 9000) l.presence = next; this.tell(); }
    else if (m.t === 'bye') this.drop(l);
  },
  /* You're in once you're connected to everybody who's in. */
  complete() { if (this.stage === 'joining' && this.waiting.every(id => this.friends.some(l => l.id === id))) this.settle(); else this.draw(); },
  cameIn() { sound('coin', null, 1.2, .5); this.draw(); this.tell(); },
  drop(l) {
    if (l.gone) return; l.gone = true; this.links.delete(l.call); try { l.pc.close(); } catch { /* gone */ }
    if (this.stage === 'joining' && this.waiting) { this.waiting = this.waiting.filter(id => id !== l.id || l.caller && !l.met && this.links.size); if (l.atDoor) return this.leave('The room closed. Try again.'); }
    if (l.met && Date.now() - l.heard > 9000) this.lost = true; this.draw(); this.tell();
  },
  leave(why = '') {
    this.run++; for (const l of [...this.links.values()]) { this.hand(l, { t: 'bye' }); l.gone = true; setTimeout(() => { try { l.pc.close(); } catch { /* gone */ } }, 200); } this.links.clear();
    for (const p of [this.post, this.door]) if (p) p.close(); this.post = this.door = null; this.stage = 'out'; this.code = ''; this.seq = this.last = 0; this.waiting = null; this.found = this.lost = false; this.typed = '';
    if (party.lead) { party.lead = null; party.ready = false; } party.publish(); this.say(why); this.tell(); lobby.refresh();
  },

  /* The person who's been here longest leads the squad, and keeps the door. */
  squad() {
    if (!this.inside) return; const all = this.friends, first = all.reduce((a, l) => l.seq < a.seq || (l.seq === a.seq && l.id < a.id) ? l : a, { id: this.me, seq: this.seq });
    if (first.id === this.me) { if (!this.door) this.answerDoor(); if (party.lead) party.leave(); } else if (this.door && first.seq < this.seq) { this.door.close(); this.door = null; }
    if (first.id !== this.me && ['lobby', 'store', 'title'].includes(app.mode) && party.lead !== first.id && net.find(first.id)) party.join(first.id);
  },
  /* 20 times a second at most: only what changed goes out. */
  send() {
    const now = Date.now(); if (!this.inside && this.stage !== 'joining') return; const beat = now - (this.beat || 0) > 1000; if (!this.dirty && !beat) return; this.dirty = false; if (beat) this.beat = now;
    const out = {}, words = {}; for (const k in this.mine) { const s = JSON.stringify(this.mine[k]); if (s === undefined) continue; words[k] = s; if (this.sent[k] !== s) out[k] = this.mine[k]; } for (const k in this.sent) if (!(k in words)) out[k] = null; this.sent = words;
    const note = JSON.stringify({ t: 'p', p: out }), some = Object.keys(out).length; for (const l of this.friends) { if (l.wire.bufferedAmount > 48000) { l.behind = true; continue; } if (l.behind) this.whole(l); else if (some || beat) this.hand(l, note); }
  },
  tick() { for (const l of [...this.links.values()]) if (l.met && Date.now() - l.heard > 15000) this.drop(l); if (this.inside) this.squad(); },

  /* ---------------- the page ---------------- */
  pretty() { return this.code.slice(0, 3) + ' ' + this.code.slice(3); },
  async share() {
    const url = ONLINE.link + this.code; try { if (navigator.share && matchMedia('(pointer: coarse)').matches && !vr.on) { await navigator.share({ title: 'Wobbers VR', text: 'Join my Wobbers VR room: ' + this.pretty(), url }); return; } await navigator.clipboard.writeText(url); this.say('Link copied.'); } catch (e) { if (e.name !== 'AbortError') this.say(url); }
  },
  draw() {
    const at = $('roomIn'); if (!at) return; const busy = this.stage === 'making' || this.stage === 'joining';
    $('roomOut').hidden = this.inside; at.hidden = !this.inside; $('roomMake').disabled = $('roomGo').disabled = busy; put('roomNote', 'text', this.note); $('roomNote').hidden = !this.note;
    if (this.inside) { put('roomCode', 'text', this.pretty()); const names = [app.name + ' (you)', ...this.friends.sort((a, b) => a.seq - b.seq).map(l => net.nameOf(l))], s = names.join('|'); if (s !== this.listed) { this.listed = s; $('roomWho').replaceChildren(...names.map(n => { const li = document.createElement('li'); li.textContent = n; return li; })); } }
    put('friends', 'text', this.inside ? `Room ${this.pretty()}` : 'Play online');
  },
  bind() {
    $('roomMake').addEventListener('click', () => { startAudio(); this.make(); }); $('roomForm').addEventListener('submit', e => { e.preventDefault(); startAudio(); this.enter($('roomType').value); $('roomType').blur(); }); $('roomShare').addEventListener('click', () => this.share()); $('roomLeave').addEventListener('click', () => this.leave());
    $('leave').addEventListener('click', e => { if (this.inside) { e.stopImmediatePropagation(); this.leave(); } }, true); $('roomType').addEventListener('keydown', e => e.stopPropagation());
    lobby.list = () => this.draw(); setInterval(() => this.send(), 50); setInterval(() => this.tick(), 500); addEventListener('pagehide', () => { for (const l of this.friends) this.hand(l, { t: 'bye' }); });
    const q = new URLSearchParams(location.search).get('room'); if (q) { history.replaceState(null, '', location.pathname); setTimeout(() => { if (app.mode === 'title') lobby.open(); lobby.team(true); this.enter(q); }, 1200); } this.draw();
  },

  /* ---------------- the headset's board ---------------- */
  key() { return [this.stage, this.code, this.note, this.typed, this.friends.map(l => net.nameOf(l))]; },
  press(a) {
    if (a === 'make') this.make(); else if (a === 'leave') this.leave(); else if (a === 'del') this.typed = this.typed.slice(0, -1); else if (a === 'go') this.enter(this.typed); else if (/^\d$/.test(a) && this.typed.length < 6) { this.typed += a; this.note = ''; if (this.typed.length === 6) this.enter(this.typed); }
  },
  board(b) {
    const busy = this.stage === 'making' || this.stage === 'joining'; b.button('back', 40, 40, 190, 72, 'Lobby', { size: 36 }); b.text('Play online', 260, 79, 62, '#fff', 'left', FAT);
    if (this.inside) {
      b.text('Your room code', 550, 190, 40, '#c9d6f7', 'center'); b.plate(210, 226, 680, 170, 40, '#ffd42e'); b.text(this.pretty(), 550, 316, 140, '#141c3a', 'center', FAT); b.text('Friends pick Play online and type this in.', 550, 440, 34, '#c9d6f7', 'center', TEXT, 500);
      [app.name, ...this.friends.map(l => net.nameOf(l))].forEach((n, k) => { b.plate(40 + k * 258, 490, 246, 92, 24, '#1f5eea'); b.text(n, 163 + k * 258, 538, 34, '#fff', 'center', TEXT, 700, 220); }); b.button('room:leave', 40, 650, 1020, 100, 'Leave room', { size: 46 }); return;
    }
    b.button('room:make', 40, 140, 490, 170, 'Make a room', { size: 58, font: FAT, fill: '#ffd42e', ink: '#141c3a', off: busy }); b.text(this.note || 'You get a code to tell', 285, 380, 32, '#c9d6f7', 'center', TEXT, 500, 490); if (!this.note) b.text('your friends.', 285, 424, 32, '#c9d6f7', 'center', TEXT, 500);
    b.text('Or type a friend\'s code', 815, 160, 34, '#c9d6f7', 'center', TEXT, 700, 490); b.plate(570, 190, 490, 100, 26, '#fff'); b.text(this.typed.padEnd(6, '–').replace(/^(...)/, '$1 '), 815, 243, 70, '#141c3a', 'center', TEXT);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'].forEach((n, k) => b.button('room:' + n, 570 + k % 3 * 166, 306 + Math.floor(k / 3) * 114, 158, 106, n === 'del' ? 'Delete' : n === 'go' ? 'Join' : n, { size: n.length > 1 ? 36 : 56, off: busy, on: n === 'go' }));
  }
};
window.ownRoom = rooms.api; document.addEventListener('DOMContentLoaded', () => rooms.bind());
