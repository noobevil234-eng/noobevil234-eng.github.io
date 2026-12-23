'use strict';
/* Talking to friends. The page's live room tells us who has it open right now, and passes along one small object from each person.
   Everything goes through that object: your name, whose squad you're in, whether you're ready, and in a match where you are and what you hit.
   Without a room (say, when the page is opened outside Claude) all of this stays quiet and you play with bots. */
const PROTO = 19;
/* Numbers squeezed into letters, six bits a letter, because everything a browser tells its friends has to fit in one small message. */
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', ABC_AT = Object.fromEntries([...ABC].map((c, k) => [c, k]));
class Pack {
  constructor() { this.t = ''; this.a = 0; this.n = 0; }
  put(v, bits) { v = clamp(Math.round(v) || 0, 0, 2 ** bits - 1); while (bits--) { this.a = this.a << 1 | (v >> bits & 1); if (++this.n === 6) { this.t += ABC[this.a]; this.a = this.n = 0; } } return this; }
  letters(text) { for (const c of text) this.put(ABC_AT[c] || 0, 6); return this; }
  get text() { return this.n ? this.t + ABC[this.a << 6 - this.n] : this.t; }
}
class Unpack {
  constructor(text) { this.t = text; this.k = 0; this.a = 0; this.n = 0; }
  get left() { return (this.t.length - this.k) * 6 + this.n; }
  get(bits) { let v = 0; while (bits--) { if (!this.n) { this.a = ABC_AT[this.t[this.k++]] || 0; this.n = 6; } v = v << 1 | (this.a >> --this.n & 1); } return v; }
  letters(n) { let s = ''; while (n--) s += ABC[this.get(6)]; return s; }
}
const cleanName = v => String(v === undefined || v === null ? '' : v).replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);

const net = {
  room: null, me: null, peers: [], mine: { v: PROTO }, changed: () => {},
  get online() { try { return !!(this.room && this.me && this.room.connected()); } catch { return false; } },
  async start(changed) {
    this.changed = changed;
    try {
      const room = window.ownRoom ? window.ownRoom : window.claude && window.claude.use ? await window.claude.use('room') : null;
      if (!room) return;
      this.room = room;
      room.onPeers(c => this.update(c.peers), () => { this.room = null; this.me = null; this.peers = []; this.changed(); });
      room.onConnection(() => this.changed());
      room.presence(this.mine).catch(() => {});
    } catch { this.room = null; }
  },
  update(list) {
    const me = list.find(p => p.sameTab); if (me) this.me = me.peer;
    this.peers = list.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.v === PROTO);
    this.changed();
  },
  set(patch) {
    for (const k in patch) if (patch[k] === null) delete this.mine[k]; else this.mine[k] = patch[k];
    if (this.room) this.room.presence(patch).catch(() => {});
  },
  find(id) { return id ? this.peers.find(p => p.peer === id) : undefined; },
  nameOf(p) { return cleanName(p.presence.n) || 'Wobbler'; }
};

/* Your squad before the match. The leader picks the mode; everyone else follows the leader. */
const party = {
  lead: null, mode: 'squad', fill: true, ready: false, joined: 0, invited: {}, waved: new Set(), goSeen: null, lostAt: 0,
  get leading() { return !this.lead; },
  leader() { return net.find(this.lead); },
  settings() {
    const l = this.leader(), p = l && l.presence;
    return p ? { mode: MODES[p.m] ? p.m : 'squad', fill: !!p.f } : { mode: this.mode, fill: this.fill };
  },
  /* The people in the squad, leader first. */
  people() {
    const id = this.lead || net.me, you = { peer: net.me || 'me', name: app.name, ready: this.ready, you: true, at: this.joined };
    const card = p => ({ peer: p.peer, name: net.nameOf(p), ready: !!p.presence.r, at: Number(p.presence.a) || 0, look: p.presence.k, moves: p.presence.b, playing: p.presence.s === 'M' });
    const rest = net.peers.filter(p => p.presence.l === id && p.peer !== id).map(card); let first = you;
    if (this.lead) { const l = this.leader(); first = l ? card(l) : null; rest.push(you); }
    rest.sort((a, b) => a.at - b.at || (a.peer < b.peer ? -1 : 1));
    return (first ? [first] : []).concat(rest);
  },
  publish() { net.set({ n: app.name, s: { title: 'T', lobby: 'L', count: 'L', store: 'L' }[app.mode] || 'M', l: this.lead || net.me || null, a: this.joined, r: this.ready ? 1 : 0, m: this.mode, f: this.fill ? 1 : 0, k: store.code(), i: this.leading ? this.invited : null, x: this.closed || 0 }); },
  join(id) { const l = net.find(id); this.leadClosed = l ? l.presence.x || 0 : 0; this.lead = id; this.joined = Date.now(); this.ready = false; this.invited = {}; this.lostAt = 0; this.publish(); },
  leave() { this.lead = null; this.ready = false; this.publish(); },
  /* The leader sends everyone back to their own lobby. */
  close() { this.closed = (this.closed || 0) + 1; this.invited = {}; this.ready = false; this.publish(); },
  invite(id) { this.lead = null; this.invited = { ...this.invited, [id]: Date.now() }; if (this.mode === 'solo') this.mode = 'duo'; this.publish(); },
  /* Someone asking you to join, if there is one you haven't answered. */
  asking() { return net.peers.find(p => p.presence.i && p.presence.i[net.me] && !this.waved.has(p.peer + p.presence.i[net.me]) && this.lead !== p.peer); },
  dismiss(p) { this.waved.add(p.peer + p.presence.i[net.me]); },
  /* Runs a few times a second in the lobby. */
  tend() {
    if (this.lead) {
      const l = this.leader(), gone = !l || (l.presence.l && l.presence.l !== l.peer);
      if (l && (l.presence.x || 0) !== this.leadClosed) return this.leave();
      if (!gone) this.lostAt = 0; else if (!this.lostAt) this.lostAt = Date.now(); else if (Date.now() - this.lostAt > 5000) this.leave();
      const mine = this.people().findIndex(p => p.you);
      if (!gone && mine >= MODES[this.settings().mode].size) { if (this.settings().mode !== 'solo' && Date.now() - this.joined > 1500) this.leave(); }
    } else {
      const n = this.people().length; // a friend joined: make room for them
      if (n > MODES[this.mode].size && this.mode !== 'squad') { this.mode = n > 2 ? 'squad' : 'duo'; this.publish(); }
    }
  },
  /* The leader starts the match once everybody is ready; everyone else hears about it here. */
  start() {
    if (app.mode !== 'lobby') return;
    if (this.leading) {
      const all = this.people().slice(0, MODES[this.mode].size);
      if (!all.length || !all.every(p => p.ready && !p.playing)) return;
      const go = { id: Math.random().toString(36).slice(2, 9), seed: Math.floor(Math.random() * 2 ** 31), mode: this.mode, fill: this.fill ? 1 : 0, roster: all.map(p => [p.peer, p.name]) };
      net.set({ go }); countIn(go);
    } else {
      const l = this.leader(), go = l && l.presence.go;
      if (!go || go.id === this.goSeen || l.presence.s === 'T' || !Array.isArray(go.roster) || !MODES[go.mode] || go.roster.length > 4 || !go.roster.some(r => r[0] === net.me)) return;
      if (l.presence.g && l.presence.g !== go.id) return;
      if (l.presence.w && l.presence.w.i === go.id && l.presence.w.t > 900) { this.goSeen = go.id; return; } // that one started without you
      countIn({ id: String(go.id), seed: go.seed | 0, mode: go.mode, fill: go.fill ? 1 : 0, roster: go.roster.map(r => [String(r[0]), cleanName(r[1]) || 'Wobbler']) });
    }
  }
};
