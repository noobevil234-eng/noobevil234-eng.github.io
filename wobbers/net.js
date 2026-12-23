'use strict';
/* Talking to friends. The page's live room tells us who has it open right now, and passes along one small object from each person.
   Everything goes through that object: your name, whose squad you're in, whether you're ready, and in a match where you are and what you hit.
   Without a room (say, when the page is opened outside Claude) all of this stays quiet and you play with bots. */
const PROTO = 22;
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
/* How long to look for other squads: this many seconds, a bit more when some have only just come, but never longer than "most". people: how many real players fit in one match */
const LOOK = { wait: 15, more: 6, most: 30, people: 12 };
/* A number from somebody else's browser: always a real one, never silly big */
const tidyNum = (v, low = -1e5, high = 1e5) => { v = typeof v === 'number' ? v : Number(v); return v !== v ? 0 : v < low ? low : v > high ? high : v; };
const cleanName = v => String(v === undefined || v === null ? '' : v).replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
/* Names of people you don't know get checked for rude words. (They're in rot13 here, so nobody has to read them.) */
const RUDE = 'shpx fuvg phag avttre avttn snttbg ergneq encvfg uvgyre anmv juber fyhg ovgpu cbea cravf intvan nffubyr onfgneq qvyqb zbyrfg crqbcu|snt frk nff gvg gvgf phz qvpx qvpxf pbpx pbpxf encr encrq chffl jnax jnaxre gjng cvff crqb xxx fcvp puvax xvxr xlf xvyylbhefrys obbo obbof ubeal yrfob qlxr'.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)).split('|').map(l => l.split(' '));
function politeName(v) {
  const name = cleanName(v) || 'Wobbler', plain = name.toLowerCase().normalize('NFKD').replace(/[013457]/g, c => 'oieast'['013457'.indexOf(c)]).replace(/(.)\1\1+/g, '$1'), one = plain.replace(/[^a-z]/g, '');
  return RUDE[0].some(w => one.includes(w)) || [one, ...plain.split(/[^a-z]+/)].some(w => RUDE[1].includes(w)) ? 'Wobbler' : name;
}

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
  nameOf(p) { return politeName(p.presence.n); }
};

/* Your squad before the match. The leader picks the mode; everyone else follows the leader. */
const party = {
  lead: null, mode: 'squad', fill: true, mix: true, ready: false, joined: 0, invited: {}, waved: new Set(), goSeen: null, lostAt: 0, seek: null, want: null,
  get leading() { return !this.lead; },
  leader() { return net.find(this.lead); },
  settings() {
    const l = this.leader(), p = l && l.presence;
    return p ? { mode: MODES[p.m] ? p.m : 'squad', fill: !!p.f, mix: !!p.mx } : { mode: this.mode, fill: this.fill, mix: this.mix };
  },
  /* The people in the squad, leader first. */
  people() {
    const id = this.lead || net.me, you = { peer: net.me || 'me', name: app.name, ready: this.ready, you: true, at: this.joined };
    const card = p => ({ peer: p.peer, name: net.nameOf(p), ready: !!p.presence.r, at: Number(p.presence.a) || 0, look: p.presence.k, moves: p.presence.b, playing: p.presence.s === 'M' });
    const rest = net.peers.filter(p => !p.far && p.presence.l === id && p.peer !== id).map(card); let first = you;
    if (this.lead) { const l = this.leader(); first = l ? card(l) : null; rest.push(you); }
    rest.sort((a, b) => a.at - b.at || (a.peer < b.peer ? -1 : 1));
    return (first ? [first] : []).concat(rest);
  },
  publish() { net.set({ n: app.name, s: { title: 'T', lobby: 'L', count: 'L', store: 'L' }[app.mode] || 'M', l: this.lead || net.me || null, a: this.joined, r: this.ready ? 1 : 0, m: this.mode, f: this.fill ? 1 : 0, mx: this.mix ? 1 : 0, k: store.code(), i: this.leading ? this.invited : null, x: this.closed || 0 }); },
  join(id) { const l = net.find(id); this.stop(); this.leadClosed = l ? l.presence.x || 0 : 0; this.lead = id; this.joined = Date.now(); this.ready = false; this.invited = {}; this.lostAt = 0; this.publish(); },
  leave() { this.stop(); this.lead = null; this.ready = false; this.publish(); },
  /* The leader sends everyone back to their own lobby. */
  close() { this.stop(); this.closed = (this.closed || 0) + 1; this.invited = {}; this.ready = false; this.publish(); },
  invite(id) { this.lead = null; this.invited = { ...this.invited, [id]: Date.now() }; if (MODES[this.mode].size < 2) this.mode = 'duo'; this.publish(); },
  /* Someone asking you to join, if there is one you haven't answered. */
  asking() { return net.peers.find(p => !p.far && p.presence.i && p.presence.i[net.me] && !this.waved.has(p.peer + p.presence.i[net.me]) && this.lead !== p.peer); },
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
      if (n > MODES[this.mode].size && MODES[this.mode].size < 4) { this.mode = n > 2 ? 'squad' : 'duo'; this.publish(); }
    }
  },

  /* ---------------- the start ----------------
     Once everybody in a squad is ready, its leader looks for other squads. Whoever has been looking longest waits a moment for more to come,
     and then starts one match for all of them. Online, rooms.js finds the others (crowd). Inside Claude the page's own room has everybody in it already. */
  start() {
    if (app.mode !== 'lobby') return;
    const go = this.called(); if (go) { this.seek = null; net.set({ j: null, go: this.leading || MODES[go.mode].box ? go : null }); if (this.crowd) this.crowd.lock(); return countIn(go); }
    const at = this.open(); if (at) return this.visit(at.go); if (this.want) { this.want = null; net.set({ want: null }); }
    if (!this.leading) return this.follow();
    const all = this.people().slice(0, MODES[this.mode].size);
    if (!all.length || !all.every(p => p.ready && !p.playing)) return this.stop();
    const own = { lead: net.me || 'me', mode: this.mode, fill: this.fill && !MODES[this.mode].box, people: all.map(p => [p.peer, p.name]), whole: true };
    if (!this.mix || !net.online || MODES[this.mode].box) return this.begin([own]); // the sandbox is just for your own squad
    this.look(own);
  },
  /* A friend who's in a sandbox right now: you can step in whenever you like. */
  open() {
    if (app.mode !== 'lobby') return null; for (const q of this.people()) { const p = !q.you && q.playing && net.find(q.peer), go = p && p.presence.go; if (go && typeof go === 'object' && go.id === p.presence.g && MODES[go.mode] && MODES[go.mode].box) return { name: q.name, go }; } return null;
  },
  /* Ask for a place. Whoever runs that match puts your name on one, and in you go. */
  visit(go) {
    if (!this.ready) { if (this.want) { this.want = null; net.set({ want: null }); } return; } if (!this.want || this.want[0] !== go.id) { this.want = [go.id, 1 + Math.floor(Math.random() * 1e6)]; net.set({ want: this.want }); }
    for (const p of net.peers) {
      const w = !p.far && p.presence.w, R = w && w.i === go.id && Array.isArray(w.R) ? w.R.slice(0, 4) : []; if (!R.some(c => Array.isArray(c) && c[0] === net.me && c[2] === this.want[1])) continue;
      const mine = { id: go.id, seed: go.seed | 0, mode: go.mode, fill: 0, teams: [4], roster: R.map(c => Array.isArray(c) ? [String(c[0]), politeName(c[1]), 0, c[2]] : ['', '', 0]) }; this.want = null; net.set({ want: null, go: mine }); countIn({ ...mine, late: true }); return;
    }
  },
  /* What the big button says */
  word() { const at = this.open(); return this.seek ? 'Cancel' : at ? this.ready ? 'Cancel' : 'Join ' + at.name : this.ready ? 'Not ready' : 'Ready'; },
  get crowd() { return typeof crowd === 'undefined' ? null : crowd; },
  /* Has somebody just started a match with you in it? */
  called() {
    for (const p of net.peers) {
      if (p.peer !== this.lead && !(this.seek && this.ready)) continue;
      const go = p.presence.go, w = p.presence.w; if (!go || typeof go !== 'object' || go.id === this.goSeen || p.presence.s === 'T' || !MODES[go.mode] || !Array.isArray(go.roster) || go.roster.length > LOOK.people || !go.roster.every(Array.isArray) || !go.roster.some(r => r[0] === net.me)) continue;
      if (p.presence.g && p.presence.g !== go.id) continue;
      if (w && w.i === go.id && w.t > 900) { this.goSeen = go.id; continue; } // that one started without you
      const roster = go.roster.map(r => [String(r[0]), politeName(r[1]), clamp(r[2] | 0, 0, LOOK.people - 1)]);
      return { id: String(go.id).slice(0, 12), seed: go.seed | 0, mode: go.mode, fill: go.fill ? 1 : 0, roster, teams: Array.isArray(go.teams) ? go.teams.slice(0, LOOK.people).map(n => clamp(n | 0, 1, 4)) : undefined };
    }
    return null;
  },
  look(own) {
    const t = Date.now(), S = this.seek || (this.seek = { at: t, since: 0, last: 0, key: '', left: 0 }), C = this.crowd;
    if (C && C.stage === 'out') C.find(); const inside = !C || C.inside; if (!inside) S.since = 0; else if (!S.since) { S.since = S.last = t; S.key = ''; }
    S.others = []; this.mark(own); if (!inside) { if (t - S.at > (C.up ? 25 : 9) * 1000) this.begin([own]); return; } // can't get online, or in anywhere
    const all = this.squads(), first = all[0], key = all.map(s => s.people.map(p => p[0]) + (s.whole ? '+' : '-')).join('|'), others = S.others = all.filter(s => s.lead !== net.me); if (key !== S.key) { if (others.length) S.last = t; S.key = key; }
    if (first && first.lead !== net.me) { S.left = first.left; if (t - S.at > (LOOK.most + 20) * 1000) this.begin([own]); return; } // they decide when it starts
    const waited = (t - S.since) / 1000, calm_ = (t - S.last) / 1000, list = []; let n = 0; for (const s of all) if (s.whole && n + s.people.length <= LOOK.people) { list.push(s); n += s.people.length; }
    let left = Math.max(LOOK.wait - waited, others.length ? LOOK.more - calm_ : 0); if (others.some(s => !s.whole) || C && C.expecting()) left = Math.max(left, 1); if (n >= LOOK.people) left = Math.min(left, 3 - calm_); S.left = Math.max(0, Math.min(left, LOOK.most - waited));
    if (S.left <= 0) this.begin(list.some(s => s.lead === net.me) ? list : [own]);
  },
  /* What the others need to know about your search. The leader's has the whole squad in it. */
  mark(own) {
    const S = this.seek, C = this.crowd, j = { c: C && C.inside ? C.code : '', k: C ? C.seq : S.at, i: !C || C.inside ? 1 : 0, ...(own ? { p: own.people, t: Math.ceil(S.left) } : {}) }, text = JSON.stringify(j); if (text !== S.told) { S.told = text; net.set({ j }); }
  },
  /* Every squad that's looking, as far as you can see. The one that's been at it longest comes first. */
  squads() {
    const all = [{ peer: net.me, presence: net.mine }, ...net.peers].filter(p => p.presence.j && typeof p.presence.j === 'object' && p.presence.j.i && p.presence.r && p.presence.s === 'L'), there = new Set(all.map(p => p.peer)), taken = new Set(), out = [];
    for (const p of all.filter(p => Array.isArray(p.presence.j.p)).sort((a, b) => a.presence.j.k - b.presence.j.k || (a.peer < b.peer ? -1 : 1))) {
      const people = p.presence.j.p.slice(0, 4).filter(q => Array.isArray(q) && !taken.has(q[0])).map(q => [String(q[0]), p.peer === net.me ? cleanName(q[1]) : politeName(q[1])]); if (!people.some(q => q[0] === p.peer)) continue; for (const q of people) taken.add(q[0]);
      out.push({ lead: p.peer, mode: MODES[p.presence.m] && !MODES[p.presence.m].box ? p.presence.m : 'squad', fill: !!p.presence.f, people, whole: people.every(q => there.has(q[0])), left: clamp(Number(p.presence.j.t) || 0, 0, 99) });
    }
    return out;
  },
  /* Your leader is looking: go where they go. */
  follow() {
    const l = this.leader(), j = l && l.presence.j; if (!j || typeof j !== 'object' || !this.ready) return this.stop();
    const S = this.seek || (this.seek = { at: Date.now(), left: 0 }), C = this.crowd; if (C) C.follow(j.i ? String(j.c) : ''); this.mark(); const all = !C || C.inside ? this.squads() : []; S.others = all.filter(s => s.lead !== this.lead); S.left = all.length ? all[0].left : 0;
  },
  /* One match for these squads */
  begin(list) {
    const size = s => MODES[s.mode].size, go = { id: Math.random().toString(36).slice(2, 9), seed: Math.floor(Math.random() * 2 ** 31), mode: list.reduce((a, s) => size(s) > size(a) ? s : a).mode, fill: 1, teams: list.map(s => s.fill ? Math.max(size(s), s.people.length) : s.people.length), roster: list.flatMap((s, t) => s.people.map(p => [p[0], p[1], t])) };
    this.seek = null; net.set({ go, j: null }); if (this.crowd) { if (list.length > 1) this.crowd.lock(); else this.crowd.leave(); } countIn(go);
  },
  stop() { if (!this.seek) return; this.seek = null; net.set({ j: null }); if (this.crowd) this.crowd.leave(); },
  /* The line above the Ready button while you're looking */
  news() { const S = this.seek; if (!S) return ''; const n = S.others ? S.others.length : 0, s = Math.ceil(S.left); return (n ? `Found ${n} other squad${n > 1 ? 's' : ''}!` : 'Looking for other squads…') + (s > 0 ? ' ' + s : ''); }
};
