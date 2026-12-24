'use strict';
/* Playing online, for the website and the Quest app. There are two rooms:
   rooms: your squad. Somebody makes one and gets a 6-digit code; friends type it in or open the link. Up to four people, all in blue.
   crowd: everybody who's about to play. A squad that's ready goes looking for other squads there (party in net.js), and up to twelve people end up in one match.
   Browsers find each other through two small message services (PeerJS's, and the game's own database), then talk directly to each other.
   Some Wi-Fi doesn't allow that. Then friends in a room talk the long way round, through the database: a bit slower, but it gets there.
   If whoever runs the match leaves, match.js hands it to the next person. */
const ONLINE = {
  round: 70, // how many messages a second may go the long way round, for a whole room
  size: 4, pre: 'wobv' + PROTO + '-', signals: 'wss://0.peerjs.com/peerjs', backup: 'wss://tvgebeumarjnwjvuffva.supabase.co/realtime/v1/websocket?apikey=sb_publishable_iRu43g7bCeuxvzPI2ac6eQ_ftaGT4PS&vsn=1.0.0', link: 'https://noobevil234-eng.github.io/wobbers/?room=',
  ice: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }]
};
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) { const q = new URLSearchParams(location.search), local = v => /^ws:\/\/127\.0\.0\.1:\d+\//.test(v || '') ? v : ''; ONLINE.signals = local(q.get('sig')); ONLINE.backup = local(q.get('sig2')); ONLINE.ice = []; } // tests on this computer
const someLetters = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => 'abcdefghijklmnopqrstuvwxyz234567'[v & 31]).join('');

/* ---------------- passing notes, just until two browsers are connected ---------------- */
class Post {
  /* near: another address whose notes this one also gets to read (only through the database) */
  constructor(id, room, on, near = '') { this.id = id; this.near = near; this.on = on; this.wires = []; this.shut = false; if (ONLINE.signals) this.open(() => this.peerjs()); if (ONLINE.backup) this.open(() => this.database(room)); }
  get up() { return this.wires.some(w => w.up); }
  open(make) { if (this.shut) return; let w; try { w = make(); } catch { return; } this.wires.push(w); w.ws.onclose = () => { clearInterval(w.beat); this.wires = this.wires.filter(x => x !== w); if (!this.shut) setTimeout(() => this.open(make), w.taken ? 6000 : 3000); }; w.ws.onerror = () => {}; }
  peerjs() {
    const w = { up: false, ws: new WebSocket(`${ONLINE.signals}?key=peerjs&id=${this.id}&token=${someLetters(10)}&version=1.5.5`) }, say = m => { if (w.ws.readyState === 1) w.ws.send(JSON.stringify(m)); };
    w.ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (this.shut) return; if (m.type === 'OPEN') { w.up = true; this.on.up(true); } else if (m.type === 'ID-TAKEN') { w.taken = true; this.on.taken(); w.ws.close(); } else if (m.type === 'OFFER' && m.payload) this.on.note(m.payload); };
    w.send = (to, note) => say({ type: 'OFFER', dst: to, payload: note }); w.beat = setInterval(() => say({ type: 'HEARTBEAT' }), 5000); return w;
  }
  database(room) {
    const topic = 'realtime:' + ONLINE.pre + room, letters = topic + '-mail', w = { up: false, ws: new WebSocket(ONLINE.backup), pile: [] }; let ref = 1; const say = (t, event, payload) => { if (w.ws.readyState === 1) w.ws.send(JSON.stringify({ topic: t, event, payload, ref: String(ref++), join_ref: t === letters ? '2' : '1' })); }, enter = t => say(t, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } });
    w.ws.onopen = () => { enter(topic); if (this.mails) enter(letters); };
    w.mail = (text, to) => { const m = { from: this.id.slice(-12), to, m: text }; if (w.mailing) say(letters, 'broadcast', { type: 'broadcast', event: 'mail', payload: m }); else { if (!this.mails && w.up) enter(letters); this.mails = true; if (w.pile.length < 40) w.pile.push(m); } };
    w.ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; } if (this.shut) return;
      if (m.topic === letters) { // what goes the long way round
        if (m.event === 'phx_reply' && !w.mailing && m.payload && m.payload.status === 'ok') { w.mailing = true; for (const n of w.pile.splice(0)) say(letters, 'broadcast', { type: 'broadcast', event: 'mail', payload: n }); } const n = m.event === 'broadcast' && m.payload && m.payload.event === 'mail' && m.payload.payload;
        if (n && this.on.mail && typeof n.from === 'string' && typeof n.m === 'string' && n.m.length < 14000 && (!n.to || n.to === this.id.slice(-12))) this.on.mail(n.from, n.m); return;
      }
      if (m.topic !== topic) return; if (m.event === 'phx_reply' && !w.up && m.payload && m.payload.status === 'ok') { w.up = true; this.on.up(false); return; }
      const note = m.event === 'broadcast' && m.payload && m.payload.event === 'note' && m.payload.payload; if (!note) return; if (note.to === this.id) this.on.note(note); else if (this.near && note.to === this.near && this.on.near) this.on.near(note);
    };
    w.send = (to, note) => say(topic, 'broadcast', { type: 'broadcast', event: 'note', payload: note }); w.beat = setInterval(() => say('phoenix', 'heartbeat', {}), 25000); return w;
  }
  /* The long way round. to: whose letters, or nobody in particular for everybody on that channel */
  mail(text, to = '') { const w = this.wires.find(w => w.mail); if (!w) return false; w.mail(text, to); return true; }
  send(to, note) { note = { ...note, to, from: this.id, note: someLetters(12) }; for (const w of this.wires) if (w.up) w.send(to, note); }
  close() { this.shut = true; for (const w of this.wires) { clearInterval(w.beat); try { w.ws.close(); } catch { /* gone */ } } this.wires = []; }
}

/* ---------------- you ----------------
   What the game sees of all this: the same thing it gets from the page's live room in Claude (net.js). */
const online = {
  me: someLetters(12), mine: {}, watchers: [], telling: false,
  presence: async patch => { const o = online, next = { ...o.mine }; for (const k in patch) if (patch[k] === null || patch[k] === undefined) delete next[k]; else next[k] = patch[k]; o.mine = next; rooms.dirty = crowd.dirty = true; o.tell(); },
  onPeers: f => { online.watchers.push(f); online.tell(); }, onConnection: () => {}, connected: () => true,
  /* far: somebody you only know from the crowd, so they're not in your squad */
  tell() {
    if (this.telling) return; this.telling = true;
    setTimeout(() => {
      this.telling = false; const peers = [{ peer: this.me, sameTab: true, kind: 'viewer', presence: this.mine }], seen = new Set(), t = Date.now();
      for (const room of [rooms, crowd]) if (room.inside) for (const l of room.friends) { if (seen.has(l.id) || room === rooms && t - l.heard > 3000 && crowd.linked(l.id)) continue; seen.add(l.id); peers.push({ peer: l.id, sameTab: false, kind: 'viewer', presence: l.presence, updatedAt: l.heard, far: room === crowd && !rooms.linked(l.id) }); }
      for (const f of this.watchers) f({ peers });
    }, 0);
  }
};

/* ---------------- a room ----------------
   Whoever has the door lets people in, one at a time, and tells them who else to ring. Everybody ends up connected to everybody. */
const isId = v => typeof v === 'string' && /^[a-z2-7]{12}$/.test(v);
class Room {
  constructor(more) { Object.assign(this, { tag: '', size: ONLINE.size, code: '', stage: 'out', note: '', seq: 0, last: 0, post: null, door: null, links: new Map(), read: new Set(), sent: {}, run: 0, waiting: null, found: false, lost: false, long: false, owed: null }); Object.defineProperties(this, Object.getOwnPropertyDescriptors(more)); }
  get inside() { return this.stage === 'in'; }
  get friends() { return [...this.links.values()].filter(l => l.met); }
  get up() { return !!this.post && this.post.up; }
  linked(id) { return this.friends.find(l => l.id === id); }
  direct(id) { return this.friends.find(l => l.id === id && !l.via); }
  doorOf(code) { return ONLINE.pre + code + '-door'; } idOf(id) { return ONLINE.pre + this.tag + id; }
  /* Filled in by the two rooms below */
  say() {} draw() {} squad() {} cameIn() {} near() { return false; } knocked() {} refused() {}

  begin(code) {
    this.code = code; this.run++; this.read.clear(); this.note = ''; this.sent = {}; this.owed = null; const run = this.run, now = f => (...a) => { if (run === this.run) f(...a); };
    this.post = new Post(this.idOf(online.me), code, { up: now(() => this.ready()), taken: () => {}, note: now(m => this.got(m, false)), near: now(m => this.overheard(m)), mail: now((id, text) => this.mailed(id, text)) }, this.doorOf(code));
  }
  overheard() {}

  /* Ring somebody: an offer goes out until they answer. */
  async call(to, atDoor, seq, id = '') {
    const l = this.link(true, atDoor), run = this.run; l.to = to; l.for = id; this.links.set(l.call, l);
    try { await l.pc.setLocalDescription(await l.pc.createOffer()); await this.gathered(l.pc); } catch { return this.drop(l); }
    for (let k = 0; k < 6 && run === this.run && this.post && !l.answered && !l.gone; k++) { this.post.send(to, { k: 'offer', call: l.call, sdp: l.pc.localDescription.sdp, id: online.me, seq, v: PROTO }); await new Promise(r => setTimeout(r, 3000)); }
    if (run === this.run && this.inside && !l.answered) this.drop(l, true); // nobody there
  }
  /* They answered, but the two browsers can't get through to each other. So we write. */
  async detour(l) {
    if (l.met || l.gone || l.posted || !this.long || !l.id || !this.post) return; this.write(l); this.walled = true; const run = this.run;
    for (let k = 0; k < 7 && run === this.run && !l.met && !l.gone && this.post; k++) { this.post.send(l.to, { k: 'post', call: l.call, id: online.me, seq: this.seq || 2, v: PROTO }); await new Promise(r => setTimeout(r, 1500)); }
    if (run === this.run && !l.met) this.drop(l);
  }
  /* From now on this line goes the long way round */
  write(l) {
    l.posted = true; l.wire.onopen = l.wire.onclose = l.wire.onmessage = l.pc.onconnectionstatechange = null; try { l.pc.close(); } catch { /* it never opened */ }
    l.wire = { readyState: 'open', bufferedAmount: 0, send: text => { if (!this.post || !this.post.mail(text, l.id)) throw new Error('no post'); } }; this.post.mail('', '-');
  }
  mailed(id, text) { const l = [...this.links.values()].find(l => l.posted && l.id === id); if (!l || l.gone || !text) return; let m; try { m = JSON.parse(text); } catch { return; } if (m && typeof m === 'object') this.hear(l, m); }
  async got(m, atDoor) {
    if (!m || typeof m.note !== 'string' || this.read.has(m.note) || typeof m.call !== 'string' || typeof m.from !== 'string') return; this.read.add(m.note); if (this.read.size > 3000) this.read.clear();
    const from = m.from, post = atDoor ? this.door : this.post; if (!post) return;
    if (m.k === 'offer' && typeof m.sdp === 'string' && isId(m.id) && m.id !== online.me && this.inside) {
      const again = [...this.links.values()].find(l => l.call === m.call); if (again) { if (again.answer) post.send(from, again.answer); return; }
      if (m.v !== PROTO) return post.send(from, { k: 'no', call: m.call, why: 'old' });
      for (const l of [...this.links.values()]) if (l.id === m.id) this.drop(l, true); if (this.links.size >= this.size - 1) return post.send(from, { k: 'no', call: m.call, why: 'full' });
      const l = this.guest(m, atDoor);
      try { await l.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await l.pc.setLocalDescription(await l.pc.createAnswer()); await this.gathered(l.pc); } catch { return this.drop(l); }
      l.answer = { k: 'answer', call: l.call, sdp: l.pc.localDescription.sdp, id: online.me }; post.send(from, l.answer);
    } else if (m.k === 'post' && this.long && isId(m.id) && m.id !== online.me && this.inside) { // they can't get through to us
      if (m.v !== PROTO) return post.send(from, { k: 'no', call: m.call, why: 'old' }); let l = this.links.get(m.call); if (l && l.met) { if (l.posted) l.greet(); return; }
      if (!l) { for (const x of [...this.links.values()]) if (x.id === m.id) this.drop(x, true); if (this.links.size >= this.size - 1) return post.send(from, { k: 'no', call: m.call, why: 'full' }); l = this.guest(m, atDoor); } this.write(l); l.open();
    } else if (m.k === 'answer' && typeof m.sdp === 'string') { const l = this.links.get(m.call); if (!l || !l.caller || l.answered) return; if (!isId(m.id)) return; l.answered = this.found = true; l.id = m.id; if (this.stage === 'joining') this.say('Found it! Connecting…'); if (this.long) setTimeout(() => this.detour(l), this.walled ? 1500 : 5000); try { await l.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); } catch { this.drop(l); } }
    else if (m.k === 'no' && this.stage === 'joining' && this.links.has(m.call)) this.refused(m.why);
    else if (m.k === 'knock' && atDoor && this.inside) this.knocked(m, a => post.send(from, { k: 'come', call: m.call, a }));
    else if (m.k === 'come' && m.call === this.ring) this.said = m.a;
  }
  /* Somebody new at the door, or a friend of a friend */
  guest(m, atDoor) {
    const l = this.link(false, atDoor); l.call = m.call; l.id = m.id; l.seq = atDoor ? (this.last = Math.max(this.last || 0, this.seq, ...[...this.links.values()].map(x => x.seq || 0)) + 1) : clamp(m.seq | 0, 2, 1e6); this.links.set(l.call, l); setTimeout(() => { if (!l.met) this.drop(l); }, 25000); return l;
  }
  gathered(pc) { return pc.iceGatheringState === 'complete' ? null : new Promise(ok => { const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); }

  /* Somebody else's browser */
  link(caller, atDoor) {
    const pc = new RTCPeerConnection({ iceServers: ONLINE.ice }), l = { pc, caller, atDoor, call: someLetters(14), id: '', seq: 0, presence: {}, heard: Date.now(), met: false, gone: false }; l.wire = pc.createDataChannel('wobble', { negotiated: true, id: 0 });
    l.greet = () => { this.hand(l, atDoor ? { t: 'in', id: online.me, seq: this.seq, yours: l.seq, others: [...this.links.values()].filter(x => x !== l && x.id && x.seq < l.seq).map(x => x.id) } : { t: 'met', id: online.me, seq: this.seq }); this.whole(l); };
    l.open = () => { l.heard = Date.now(); if (!caller) { this.meet(l); l.greet(); this.cameIn(l); online.tell(); } }; l.wire.onopen = l.open;
    l.wire.onmessage = e => { if (l.gone || typeof e.data !== 'string' || e.data.length > 14000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.hear(l, m); };
    l.wire.onclose = () => this.drop(l); pc.onconnectionstatechange = () => { if (!['failed', 'closed'].includes(pc.connectionState)) return; if (caller && !l.met && l.answered && this.long && !l.posted) this.detour(l); else this.drop(l); }; return l;
  }
  /* A line that goes through a friend, for two people whose internet won't let them connect directly */
  through(via, id) {
    const l = { via, id, call: 'via-' + id, caller: false, atDoor: false, seq: 1e6, presence: {}, heard: Date.now(), met: true, gone: false, pc: { close() {} }, wire: { get readyState() { return via.wire.readyState; }, get bufferedAmount() { return via.wire.bufferedAmount; }, send: text => via.wire.send(`{"t":"via","to":"${id}","m":${text}}`) } };
    this.links.set(l.call, l); this.whole(l); return l;
  }
  need(id) { if (this.stage !== 'out' && !this.linked(id) && !this.near(id)) for (const l of this.friends) if (!l.via) this.hand(l, { t: 'has', id }); }
  meet(l) { l.met = true; for (const x of [...this.links.values()]) if (x !== l && x.via && x.id === l.id) this.drop(x, true); }
  hand(l, m) { if (l.wire.readyState !== 'open') return false; try { l.wire.send(typeof m === 'string' ? m : JSON.stringify(m)); return true; } catch { return false; } }
  whole(l) { l.behind = false; this.hand(l, { t: 'all', p: online.mine, seq: this.seq }); }
  hear(l, m) {
    l.heard = Date.now();
    if (m.t === 'in' && l.caller && l.atDoor && !l.met) {
      l.seq = m.seq | 0; this.seq = m.yours | 0; this.meet(l); this.whole(l); this.waiting = (Array.isArray(m.others) ? m.others : []).filter(id => isId(id) && id !== online.me).slice(0, this.size - 2); for (const id of this.waiting) if (!this.near(id)) this.call(this.idOf(id), false, this.seq, id);
      const run = this.run; for (const ms of [6500, 9500]) setTimeout(() => { if (run === this.run && this.waiting) for (const id of this.waiting) this.need(id); }, ms); this.complete();
    } else if (m.t === 'met' && l.caller && !l.met) { l.seq = m.seq | 0; this.meet(l); this.whole(l); this.complete(); online.tell(); }
    else if (m.t === 'all' && m.p && typeof m.p === 'object') { if (l.via && m.seq > 0) l.seq = m.seq | 0; l.presence = m.p; online.tell(); }
    else if (m.t === 'p' && m.p && typeof m.p === 'object') { const next = { ...l.presence, ...m.p }; for (const k of Object.keys(next)) if (next[k] === null) delete next[k]; if (JSON.stringify(next).length < 9000) l.presence = next; online.tell(); }
    else if (m.t === 'bye') this.drop(l, true);
    else if (l.via) return; // the rest is between neighbours
    else if (m.t === 'has') { const d = this.direct(m.id); if (d && d !== l) this.hand(l, { t: 'can', id: d.id }); }
    else if (m.t === 'can' && isId(m.id) && m.id !== online.me && !this.linked(m.id)) { this.through(l, m.id); this.complete(); online.tell(); }
    else if (m.t === 'via' && m.m && typeof m.m === 'object' && m.m.t !== 'via') {
      if (m.to) { const d = this.direct(m.to); if (d) this.hand(d, { t: 'via', from: l.id, m: m.m }); else this.hand(l, { t: 'lost', id: m.to }); }
      else if (isId(m.from) && m.from !== online.me) this.hear(this.linked(m.from) || this.through(l, m.from), m.m);
    } else if (m.t === 'lost') { const v = this.linked(m.id); if (v && v.via === l) this.drop(v); }
  }
  /* You're in once you're connected to everybody who's in. */
  complete() { if (this.stage === 'joining' && this.waiting && this.waiting.every(id => this.linked(id) || this.near(id))) this.settle(); else this.draw(); }
  /* bye: they've really left, so there's no point in looking for another way to reach them */
  drop(l, bye) {
    if (l.gone) return; l.gone = true; this.links.delete(l.call); try { l.pc.close(); } catch { /* gone */ } for (const v of [...this.links.values()]) if (v.via === l) this.drop(v);
    if (this.stage === 'joining' && this.waiting) { this.waiting = this.waiting.filter(id => id !== l.id || l.caller && !l.met && this.links.size); if (l.atDoor) return this.refused('gone'); }
    if (l.met && !bye && this.inside && l.id && this.friends.length) { const run = this.run, id = l.id; setTimeout(() => { if (run === this.run) this.need(id); }, 300); }
    if (l.met && !bye && this.inside && l.id && l.caller && !l.via && this.long) { const run = this.run, id = l.id; setTimeout(() => { if (run === this.run && this.inside && !this.linked(id)) this.call(this.idOf(id), false, this.seq, id); }, 1500); } // the line broke: ring them again
    if (l.met && Date.now() - l.heard > 9000) this.lost = true; if (this.stage === 'joining') this.complete(); else this.draw(); online.tell();
  }
  close() {
    this.run++; for (const l of [...this.links.values()]) { this.hand(l, { t: 'bye' }); l.gone = true; setTimeout(() => { try { l.pc.close(); } catch { /* gone */ } }, 200); } this.links.clear();
    for (const p of [this.post, this.door]) if (p) p.close(); this.post = this.door = null; this.stage = 'out'; this.code = ''; this.seq = this.last = 0; this.waiting = null; this.found = this.lost = false;
  }
  /* 20 times a second at most: only what changed goes out. */
  send() {
    const now = Date.now(); if (!this.inside && this.stage !== 'joining') return; const beat = now - (this.beat || 0) > 1000; if (!this.dirty && !beat && !this.owed) return; this.dirty = false; if (beat) this.beat = now;
    const out = {}, words = {}, mine = online.mine; for (const k in mine) { const s = JSON.stringify(mine[k]); if (s === undefined) continue; words[k] = s; if (this.sent[k] !== s) out[k] = mine[k]; } for (const k in this.sent) if (!(k in words)) out[k] = null; this.sent = words;
    const note = JSON.stringify({ t: 'p', p: out }), some = Object.keys(out).length, far = []; for (const l of this.friends) { if (l.posted) { far.push(l); continue; } if (this.near(l.id)) { l.behind = true; if (beat) this.hand(l, '{"t":"p","p":{}}'); continue; } if (l.wire.bufferedAmount > 48000) { l.behind = true; continue; } if (l.behind) this.whole(l); else if (some || beat) this.hand(l, note); }
    if (!far.length) { this.owed = null; return; } if (some) this.owed = { ...this.owed, ...out }; const n = far.length + 1, gap = Math.max(app.mode === 'play' ? 100 : 250, 1000 * n * n / ONLINE.round); // the long way round: less often, and one letter for everybody
    if (now - (this.wrote || 0) < gap || !this.owed && !beat || !this.post) return; this.wrote = now; for (const l of far) if (l.behind) this.whole(l); this.post.mail(JSON.stringify({ t: 'p', p: this.owed || {} })); this.owed = null;
  }
  tick() { for (const l of [...this.links.values()]) if (l.met && Date.now() - l.heard > 15000) this.drop(l); if (this.inside) this.squad(); }
}

/* ---------------- your squad's room ---------------- */
const rooms = new Room({
  typed: '', long: true, walled: false,
  say(t) { this.note = t; this.draw(); },
  make() { if (this.stage !== 'out') return; const code = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); this.begin(code); this.seq = 1; this.stage = 'making'; this.guard(); this.answerDoor(); this.say('Making a room…'); },
  enter(text) {
    if (this.stage !== 'out') return; const code = String(text || '').replace(/\D/g, ''); if (code.length !== 6) return this.say('A room code is 6 numbers.');
    this.begin(code); this.stage = 'joining'; this.guard(); this.say('Looking for the room…');
  },
  guard(late = 0) { const run = this.run; setTimeout(() => { if (run !== this.run || this.inside) return; if (this.found && this.stage === 'joining' && !late) return this.guard(12000); this.leave(this.up ? (this.stage === 'joining' ? (this.found ? 'Found the room, but couldn\'t connect. Try again.' : 'No room with that code. Check the numbers.') : 'Couldn\'t make a room. Try again.') : 'Couldn\'t get online. Check your internet.'); }, late || 22000); },
  ready() { if (this.stage === 'joining' && !this.links.size) this.call(this.doorOf(this.code), true); if (this.stage === 'making' && this.door && this.door.up) this.settle(); },
  /* Whoever has the door answers people who come with the code. */
  answerDoor() {
    const run = this.run; this.door = new Post(this.doorOf(this.code), this.code, { up: () => { if (run === this.run && this.stage === 'making') this.ready(); }, taken: () => { if (run !== this.run) return; if (this.stage === 'making') { this.leave(''); this.make(); } else if (this.inside && this.lost && !this.links.size) { const code = this.code; this.leave(''); this.enter(code); } }, note: m => { if (run === this.run) this.got(m, true); } });
  },
  refused(why) { const code = this.code; if (why === 'old' && typeof updates !== 'undefined') { this.leave(' '); updates.old(code); return; } this.leave(why === 'full' ? 'That room is full. Rooms hold 4 people.' : why === 'gone' ? 'The room closed. Try again.' : 'You have different versions of the game. Everybody close it and open it again.'); },
  settle() { this.stage = 'in'; this.found = false; this.say(''); this.dirty = true; if (app.mode === 'title' || app.mode === 'over') lobby.open(); this.squad(); online.tell(); },
  cameIn() { sound('coin', null, 1.2, .5); this.draw(); },
  leave(why = '') { this.close(); this.typed = ''; if (party.lead) { party.stop(); party.lead = null; party.ready = false; } party.publish(); this.say(why); online.tell(); lobby.refresh(); },

  /* The person who's been here longest leads the squad, and keeps the door. */
  squad() {
    if (!this.inside) return; const all = this.friends, first = all.reduce((a, l) => l.seq < a.seq || (l.seq === a.seq && l.id < a.id) ? l : a, { id: online.me, seq: this.seq });
    if (first.id === online.me) { if (!this.door) this.answerDoor(); if (party.lead) party.leave(); } else if (this.door && first.seq < this.seq) { this.door.close(); this.door = null; }
    if (first.id !== online.me && ['lobby', 'store', 'title'].includes(app.mode) && party.lead !== first.id && net.find(first.id)) party.join(first.id);
  },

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
    lobby.list = () => this.draw(); setInterval(() => { this.send(); crowd.send(); }, 50); setInterval(() => { this.tick(); crowd.tick(); }, 500); addEventListener('pagehide', () => { for (const room of [this, crowd]) for (const l of room.friends) room.hand(l, { t: 'bye' }); });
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
});

/* ---------------- everybody who's about to play ----------------
   There's a row of doors, and they're always the same ones. Knock on the first. If somebody answers, go in. If nobody does, it's your door now, and the next squad finds you there.
   Full, or can't get through? Try the next door. When the match starts the door shuts, but the lines between the players stay open until they're back in the lobby. */
const DOORS = 9;
const crowd = new Room({
  tag: 'x', size: LOOK.people, guests: new Map(), k: 1, ring: '', said: '', later: 0, locked: false, again: 0,
  /* Somebody from your own squad: you've got a line to them already. */
  near(id) { return !!rooms.linked(id); },
  find(k = 1) { this.leave(); this.guests.clear(); this.k = k; this.begin('open' + k); this.stage = 'knocking'; this.at = 0; this.later = 0; },
  next() { this.find(this.k % DOORS + 1); },
  ready() { if (this.stage === 'knocking') { if (this.at) this.rap(); else { this.at = 1; this.knock(); } } else if (this.stage === 'joining' && !this.links.size) this.call(this.doorOf(this.code), true); },
  rap() { if (this.ring) this.post.send(this.doorOf(this.code), { k: 'knock', call: this.ring, id: online.me, n: party.people().length, v: PROTO }); },
  async knock() {
    const run = this.run, still = () => run === this.run && this.stage === 'knocking', wait = async (ms, f) => { for (const end = Date.now() + ms; Date.now() < end && still() && !(f && f());) await new Promise(r => setTimeout(r, 50)); return still(); };
    for (let n = 0; n < 9; n++) {
      this.said = ''; this.ring = someLetters(14); this.rap(); if (!await wait(n ? 1500 : 2200, () => this.said)) return;
      if (this.said === 'yes') { this.stage = 'joining'; this.call(this.doorOf(this.code), true); setTimeout(() => { if (run === this.run && !this.inside) this.next(); }, 15000); return; }
      if (this.said) return this.next(); if (this.later) { this.later--; continue; } // somebody else is at this door too, and they get to go first
      const ours = await this.claim(); if (!still()) return; if (ours) { this.seq = 1; return this.settle(); } if (!await wait(600)) return;
    }
    this.next();
  },
  /* Take the door. PeerJS makes sure that only one browser can have it. Without PeerJS, whoever says so first. */
  claim() {
    const run = this.run; if (this.door) this.door.close();
    return new Promise(ok => {
      let done = false; const end = v => { if (done) return; done = true; clearTimeout(t); if (run !== this.run) return ok(false); if (!v && this.door) { this.door.close(); this.door = null; } ok(v); }, t = setTimeout(() => end(!!this.door && this.door.up), 2500);
      this.door = new Post(this.doorOf(this.code), this.code, { up: sure => { if (sure || !ONLINE.signals) end(true); }, taken: () => end(false), note: m => { if (run === this.run) this.got(m, true); } });
    });
  },
  /* Two at the same door at the same moment: the one who comes first in the alphabet gets it, and makes sure the other one knows. */
  overheard(m) { if (!m || m.k !== 'knock' || this.stage !== 'knocking' || !isId(m.id)) return; if (m.id < online.me) this.later = 2; else this.rap(); },
  /* Somebody knocks. Is there room for their whole squad? */
  knocked(m, answer) {
    if (!isId(m.id)) return; const here = new Set([online.me, ...[...this.links.values()].map(l => l.id), ...party.squads().flatMap(s => s.people.map(p => p[0]))]), ok = !this.locked && m.v === PROTO && (here.has(m.id) || here.size + clamp(m.n | 0, 1, 4) <= this.size);
    answer(ok ? 'yes' : 'full'); if (ok) this.guests.set(m.id, Date.now());
  },
  /* On their way in: worth a few more seconds */
  expecting() { const t = Date.now(), here = new Set(party.squads().map(s => s.lead)); for (const [id, at] of this.guests) if (t - at > 9000 || here.has(id)) this.guests.delete(id); return this.guests.size > 0; },
  refused() { if (party.leading && party.seek) this.next(); else this.leave(); },
  settle() { this.stage = 'in'; this.dirty = true; online.tell(); },
  /* Your leader is behind this door. '' while they're still on their way */
  follow(code) {
    if (this.stage !== 'out' && this.code !== code) this.leave(); if (!/^open\d$/.test(code) || this.stage !== 'out' || Date.now() < this.again) return; this.again = Date.now() + 1500; this.begin(code); this.stage = 'joining';
    const run = this.run; setTimeout(() => { if (run === this.run && !this.inside) this.leave(); }, 15000);
  },
  /* The person who's been looking longest keeps the door, until the match starts. */
  squad() { if (!this.locked && !this.door && party.seek && party.leading && Date.now() > this.again) { const s = party.squads()[0]; if (s && s.lead === online.me) { this.again = Date.now() + 5000; this.claim(); } } },
  lock() { this.locked = true; for (const p of [this.post, this.door]) if (p) p.close(); this.post = this.door = null; },
  leave() { this.locked = false; if (this.stage === 'out') return; this.close(); this.ring = this.said = ''; online.tell(); }
});
window.ownRoom = online; document.addEventListener('DOMContentLoaded', () => rooms.bind());
