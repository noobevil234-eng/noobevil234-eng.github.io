// Online play, taken from the Teapot Map and stretched for ten against ten.
// PeerJS's free public server only introduces the players; after that everything goes straight from player to player (WebRTC).
//
// A server is one match with up to twenty people. The first one in it is its hub: everybody tells the hub where he is, and the hub tells everybody where all
// the others are, ten to fifteen times a second. The hub also names his heir, the player who has been here longest. If the hub leaves, crashes or loses his
// connection, the heir becomes the hub straight away, under his own number, and the others go over to him (`succeed`); meanwhile he keeps knocking until the
// introduction server lets go of the old hub's name, so that newcomers find the match again (`claimDoor`). That can take a minute when the old hub crashed.
//
// There can be several servers. Whoever comes in knocks at number 1. There somebody keeps a list of all servers and of how many people they have, and sends him
// to the biggest one that still has room (`choose`); when all of them are full he opens a new one. The list is kept by the hub of server 1, or, while nobody
// plays there, by the hub of another server (`mind`). Somebody who is all alone in his server goes to where the others are by himself (`lonely`).
//
// Voice chat goes from everybody to everybody: setMic(stream) sends your mic, onVoice(add, gone) hands each player's voice to the game, and aim(who) says who
// is near enough to hear you at all: nobody else gets it, because twenty voices for twenty people would be too much.
const HUB1 = 'swatvsbandits-v16-hub', MAX = 20, ROOMS = 30, STALE = 6000, LIST = 2500;
const SRC = ['../peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };

function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return SRC.reduce((p, src) => p.catch(() => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => window.Peer ? res(window.Peer) : rej(new Error('no Peer')); s.onerror = () => { s.remove(); rej(new Error('load failed')); }; document.head.appendChild(s); })), Promise.reject(new Error('start')));
}

// ---------- a pose on its way: twenty-four numbers as fifty-one letters, then what somebody holds and wears, and how far he bends over, if he does. A third of what it would be otherwise ----------
const CH = Array.from({ length: 91 }, (_, i) => String.fromCharCode(i < 57 ? i + 35 : i + 36)), NUM = new Uint8Array(128); CH.forEach((c, i) => { NUM[c.charCodeAt(0)] = i; });          // no quotation mark and no backslash among them
const HAND = [[2, 4100], [2, 4100], [2, 4100], [2, 1000], [2, 1000], [2, 1000]], FIELD = [[2, 0], [3, 350000], [3, 350000], [3, 350000], [2, 1000], [2, 1000], [2, 1000], [2, 3200], [2, 0], ...HAND, ...HAND, [2, 0], [2, 4100], [2, 4100]], TEXT = FIELD.reduce((s, f) => s + f[0], 0);   // letters for each number, and what is added so that it is never negative
export function squeeze(a) { let s = ''; for (let i = 0; i < 24; i++) { const [n, o] = FIELD[i]; let v = Math.min(n === 2 ? 8280 : 753570, Math.max(0, (a[i < 22 ? i : i + 4] | 0) + o)); if (n === 3) { s += CH[Math.floor(v / 8281)]; v %= 8281; } s += CH[Math.floor(v / 91)] + CH[v % 91]; } return s + a[22] + ',' + a[23] + ',' + a[24] + ',' + a[25] + (a.length > 28 ? ',' + a[28] + ',' + a[29] : '') + (a.length > 30 ? ',' + a[30] : ''); }
export function unsqueeze(s) { if (typeof s !== 'string' || s.length < TEXT + 3) return null; const a = new Array(28); let k = 0; for (let i = 0; i < 24; i++) { const [n, o] = FIELD[i]; let v = 0; for (let j = 0; j < n; j++) v = v * 91 + NUM[s.charCodeAt(k++) & 127]; a[i < 22 ? i : i + 4] = v - o; } const c = s.slice(k).split(','); for (let i = 0; i < 4; i++) a[22 + i] = c[i] || ''; if (c.length > 5) a.push(c[4] | 0, c[5] | 0); if (c.length > 6) a.push(c[6] | 0); return a; }

// small voices, and nothing at all while somebody is silent
const lean = sdp => { const m = /a=rtpmap:(\d+) opus/i.exec(sdp); if (!m) return sdp; const r = new RegExp('a=fmtp:' + m[1] + ' ([^\\r\\n]*)'); return r.test(sdp) ? sdp.replace(r, (_, q) => 'a=fmtp:' + m[1] + ' ' + [...q.split(';').filter(x => !/usedtx|maxaveragebitrate|stereo/.test(x)), 'usedtx=1', 'maxaveragebitrate=24000'].join(';')) : sdp; };

// cb: { all(list, extra) for guests, state() -> what the hub sends besides the players, event(ev, from), role(isHub), join(id, the side he pointed at, was he here a moment ago?), leave(id) }
export async function connect(cb, opts = {}) {
  const Peer = opts.Peer || await loadPeerJS(), P = opts.peer || {}, most = opts.max || MAX, now = () => performance.now(), mk = id => new Peer(id, { config: ICE, ...P }), short = () => 'p' + Array.from({ length: 11 }, () => Math.floor(Math.random() * 36).toString(36)).join(''), name = n => n === 1 ? HUB1 : HUB1 + '-' + n;
  let myId = '', peer = null, hub = null, heir = '', door = null, doorT = null, probe = null, isHub = false, dead = false, fails = 0, roomNo = 1, mine = null, tick = null, beat = 0, retryT = null, going = false, stay = false, hops = 0, was = 0, seq = 0;                 // stay: he wants to be let in here. was: the server he has played in
  const states = new Map(), guests = new Map();                                                  // id -> { p, t, s }; hub only: id -> his lines { c, ev, st }
  const parse = m => { try { return JSON.parse(m); } catch (_) { return null; } };

  // ---------- news: everything that happens in one picture goes out together, in the right order ----------
  const box = new Map(); let due = false;
  function flush() { due = false; for (const [ch, l] of box) if (ch.readyState === 'open') try { ch.send('[' + l.join(',') + ']'); } catch (_) { } box.clear(); }
  function post(ch, s) { if (!ch || ch.readyState !== 'open') return; const l = box.get(ch); if (l) l.push(s); else box.set(ch, [s]); if (!due) { due = true; queueMicrotask(flush); } }
  const news = (m, from) => { const l = parse(m.data); if (Array.isArray(l)) for (const e of l) try { cb.event(e, from()); } catch (err) { setTimeout(() => { throw err; }); } };                                // one bad piece of news does not swallow the rest

  // ---------- voice chat: the player with the smaller id calls the other one ----------
  let mic = null, silent = null, ringT = null; const calls = new Map(), voiceCbs = [], goneCbs = [], VOICE = { sdpTransform: lean };
  function outStream() { if (mic) return mic; if (!silent) { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); silent = ac.createMediaStreamDestination().stream; } catch (_) { silent = null; } } return silent; }
  const sender = e => { try { const l = e.call.peerConnection.getSenders(); return l.find(x => x.track && x.track.kind === 'audio') || l[0]; } catch (_) { return null; } };
  function hookCall(c) {
    const e = calls.get(c.peer) || {}; e.call = c; e.on = undefined; e.heard = false; calls.set(c.peer, e);
    c.on('stream', st => {
      // the game plays the voice in 3D from that player's head; this muted element only keeps Chrome / the Quest browser pulling the voice data through
      if (!e.audio) { e.audio = document.createElement('audio'); e.audio.muted = true; e.audio.playsInline = true; document.body.appendChild(e.audio); } e.audio.srcObject = st; e.heard = true; try { const pr = e.audio.play(); if (pr && pr.catch) pr.catch(() => { }); } catch (_) { }
      for (const f of voiceCbs) try { f(c.peer, st); } catch (_) { }
    });
    const gone = () => { if (calls.get(c.peer) === e) dropCall(c.peer); }; c.on('close', gone); c.on('error', gone);
  }
  function dropCall(id) { const e = calls.get(id); if (!e) return; calls.delete(id); for (const f of goneCbs) try { f(id); } catch (_) { } try { e.call && e.call.close(); } catch (_) { } if (e.audio) { try { e.audio.pause(); e.audio.srcObject = null; e.audio.remove(); } catch (_) { } } }
  // one call after the other: a newcomer has nineteen of them to make
  function syncCalls() {
    if (!peer || !myId) return; for (const id of [...calls.keys()]) if (!states.has(id)) dropCall(id); if (ringT) return; const out = outStream(); if (!out) return;
    for (const id of states.keys()) { if (id === myId || calls.has(id) || !(myId < id)) continue; try { const c = peer.call(id, out, VOICE); if (c) hookCall(c); } catch (_) { } ringT = setTimeout(() => { ringT = null; syncCalls(); }, 160); return; } }
  function onCall(c) { const out = outStream(); try { c.answer(out || undefined, VOICE); } catch (_) { } hookCall(c); }
  function aim(who) { const tr = mic && mic.getAudioTracks()[0]; for (const [id, e] of calls) { const on = !!tr && who(id); if (e.on === on || !e.heard) continue; const s = sender(e); if (!s) continue; e.on = on; s.replaceTrack(on ? tr : null).catch(() => { e.on = undefined; }); } }

  // ---------- the list of servers ----------
  const rooms = new Map(); let desk = null, link = null, others = [], listT = null, alone = now(), patience = 0;                 // rooms: number -> { c: people, t, by }, only where the list is kept
  const people = () => guests.size + 1, keeper = () => isHub && roomNo === 1 || !!desk;
  function table() { if (!keeper()) return others.filter(([n]) => n !== roomNo).concat(isHub ? [[roomNo, people()]] : []); const t = now(), l = isHub ? [[roomNo, people()]] : []; for (const [n, r] of rooms) if (t - r.t > 12000) rooms.delete(n); else if (n !== roomNo) l.push([n, r.c]); return l; }
  // the biggest server that still has room for `k` people; the lower number if two are just as big. 0: none
  function biggest(k = 1, but = 0) { let b = 0, bc = 0; for (const [n, c] of table()) if (n !== but && c + k <= most && (c > bc || c === bc && n < b)) { b = n; bc = c; } return b; }
  function choose(but = 0) { const b = biggest(1, but); if (b) return b; const l = new Set(table().map(q => q[0])); if (desk) l.add(1); for (let n = 1; n <= ROOMS; n++) if (!l.has(n) && n !== but) return n; return ROOMS + 1; }
  function keep(c) {                                                                             // another server's hub tells how many it has, and hears about the rest
    let n = 0; c.on('data', d => { if (!d || d.t !== 'r' || !(d.n > 1)) return; n = d.n | 0; rooms.set(n, { c: d.c | 0, t: now(), by: c }); try { c.send({ t: 'l', l: table() }); } catch (_) { } lonely(); });
    const gone = () => { if (n && rooms.has(n) && rooms.get(n).by === c) rooms.delete(n); }; c.on('close', gone); c.on('error', gone); }
  function report() {
    if (!isHub) return; lonely(); if (!isHub || roomNo === 1 || desk) return; const say = () => ({ t: 'r', n: roomNo, c: people() }); if (link) { if (link.open) try { link.send(say()); } catch (_) { } return; }
    let c; try { c = peer.connect(name(1), { label: 'list', serialization: 'json', reliable: true }); } catch (_) { return; } if (!c) return; link = c; const off = () => { if (link === c) { link = null; others = []; } };
    c.on('open', () => { try { c.send(say()); } catch (_) { } }); c.on('data', d => { if (d && d.t === 'l' && Array.isArray(d.l)) { others = d.l; lonely(); } }); c.on('close', off); c.on('error', off); setTimeout(() => { if (link === c && !c.open) { off(); try { c.close(); } catch (_) { } } }, 9000); }
  // somebody has come or gone: whoever keeps the list hears about it at once, so that he sends the next one to the right place
  let soonT = null; function soon() { if (roomNo > 1 && isHub && !soonT) soonT = setTimeout(() => { soonT = null; if (link && link.open) report(); }, 60); }
  // nobody plays in server 1, so nobody opens the door there: this hub does it as well as its own
  function mind() { if (dead || !isHub || roomNo === 1 || desk) return; const d = desk = mk(name(1)), off = () => { if (desk === d) desk = null; try { d.destroy(); } catch (_) { } }; let up = false; d.on('open', () => { up = true; }); d.on('connection', c => knock(c, true)); d.on('error', e => { if (!up || e && e.type !== 'peer-unavailable') off(); }); d.on('disconnected', () => { if (up && desk === d) setTimeout(() => { try { if (desk === d && !d.destroyed) d.reconnect(); } catch (_) { } }, 3000); }); }
  // all alone here, while others are playing somewhere else
  function lonely() { if (!isHub || guests.size || dead) { alone = now(); return; } if (now() - alone < patience) return; const b = biggest(1, roomNo), c = b ? table().find(q => q[0] === b)[1] : 0; if (c > 1 || c === 1 && b < roomNo) move(b); }
  function move(n, with_ = false) { cleanup(); states.clear(); roomNo = n; hops++; stay = with_; fails = 0; clearTimeout(retryT); retryT = setTimeout(start, 120); }

  // ---------- coming and going ----------
  function cleanup() {
    clearInterval(tick); tick = null; clearInterval(listT); listT = null; clearTimeout(ringT); ringT = null; box.clear(); for (const id of [...calls.keys()]) dropCall(id); for (const g of guests.values()) try { g.c.close(); } catch (_) { } guests.clear(); rooms.clear(); others = []; if (hub) try { hub.c.close(); } catch (_) { } hub = null; if (link) try { link.close(); } catch (_) { } link = null; if (desk) { const d = desk; desk = null; try { d.destroy(); } catch (_) { } }
    clearTimeout(doorT); doorT = null; if (door) { const d = door; door = null; try { d.destroy(); } catch (_) { } } if (probe) { const c = probe; probe = null; try { c.close(); } catch (_) { } } heir = '';
    const p = peer; peer = null; isHub = false; try { p && p.destroy(); } catch (_) { } }
  function retry() { if (dead) return; cleanup(); for (const id of states.keys()) if (id !== myId) cb.leave(id); states.clear(); cb.role(true, false); fails++; stay = true; patience = 12000; clearTimeout(retryT); retryT = setTimeout(start, Math.min(20000, 500 + Math.random() * 1500 * Math.min(fails, 10))); }
  function forget(id) { guests.delete(id); if (states.delete(id)) { cb.leave(id); soon(); } if (!guests.size) alone = now(); syncCalls(); pace(); }
  function pace() { const ms = guests.size > 8 ? 100 : 66; if (!isHub || beat === ms && tick) return; beat = ms; clearInterval(tick); tick = setInterval(hubTick, ms); }

  // who takes over if this hub goes: the player who has been here longest
  function heirOf() { for (const id of guests.keys()) if (states.has(id)) return id; return ''; }
  function hubTick() {
    const t = now(); for (const [k, v] of [...states]) if (k !== myId && t - v.t > STALE) { const g = guests.get(k); forget(k); if (g) try { g.c.close(); } catch (_) { } }
    if (mine) states.set(myId, { p: mine, t }); if (!guests.size) return; const d = cb.state([...states].map(([k, v]) => [k, v.p])), tight = e => { const v = states.get(e[0]); return [e[0], v && v.s && v.p === e[1] ? v.s : squeeze(e[1]), ...e.slice(2)]; }; seq = (seq + 1) % 1e6;
    const msg = JSON.stringify({ n: seq, h: heirOf(), ...d, s: d.s.map(tight), b: d.b.map(tight) }); for (const g of guests.values()) if (g.st && g.st.readyState === 'open' && g.st.bufferedAmount < 60000) try { g.st.send(msg); } catch (_) { } }

  // Somebody knocks: another server's hub, or a player. Only at the door of server 1 does it matter how big the others are: whoever has been sent on, or was here a moment
  // ago, stays if there is room. At the desk nobody can stay
  // ('probe': an heir asking whether this hub is still alive)
  function knock(c, desk_) {
    if (c.label === 'list') { keep(c); return; } if (c.label === 'probe') { c.on('open', () => { const m = c.metadata || {}; if (isHub && !guests.size && !dead && typeof m.by === 'string' && m.n > 1) { try { c.send({ t: 'yield' }); } catch (_) { } setTimeout(() => { if (isHub && !guests.size && !dead) joinAt(m.by); }, 300); } setTimeout(() => { try { c.close(); } catch (_) { } }, 2000); }); return; } const id = c.peer, g = { c, ev: null, st: null, n: -1 }, pc = c.peerConnection; if (!pc) return; const own = pc.ondatachannel;
    // two more lines through the same connection: 'ev' for news that has to arrive, 'st' for where he is, where only the newest counts
    pc.ondatachannel = e => { const ch = e.channel; if (ch.label === 'ev') { g.ev = ch; ch.onmessage = m => { if (guests.get(id) === g) news(m, () => id); }; } else if (ch.label === 'st') { g.st = ch; ch.onmessage = m => pose(id, g, m.data); } else own.call(pc, e); };
    c.on('open', () => { const to = !desk_ && people() < most && (roomNo > 1 || c.metadata && c.metadata.stay) ? roomNo : choose(); if (desk_ || to !== roomNo) { try { c.send({ t: 'go', n: to }); } catch (_) { } const r = rooms.get(to); if (r) r.c++; setTimeout(() => { try { c.close(); } catch (_) { } }, 500); return; } guests.set(id, g); pace(); });
    const gone = () => { if (guests.get(id) === g) forget(id); }; c.on('close', gone); c.on('error', gone); }
  function pose(id, g, s) {
    if (guests.get(id) !== g || typeof s !== 'string') return; const n = NUM[s.charCodeAt(0) & 127]; if (g.n >= 0 && (n - g.n + 91) % 91 > 45) return; g.n = n; const raw = s.slice(2), p = unsqueeze(raw); if (!p) return;                                               // an older one that has come late
    const isNew = !states.has(id); states.set(id, { p, t: now(), s: raw }); if (isNew) { cb.join(id, +s[1] % 2, +s[1] > 1); syncCalls(); soon(); } cb.pose(id, p); }

  function becomeHub(p) {
    isHub = true; myId = name(roomNo); fails = 0; alone = now(); cb.role(true, true); p.on('call', onCall); p.on('connection', c => knock(c, false)); beat = 0; pace(); listT = setInterval(report, LIST); report(); }
  function becomeGuest(to, after) {
    const p = mk(short()); peer = p; p.on('call', onCall);
    // somebody who goes over to this player because the hub is gone. Only the heir lets him in; he is the hub a moment later
    p.on('connection', c => { if (peer !== p) return; if (isHub || heir && heir === myId) knock(c, false); else try { c.close(); } catch (_) { } });
    p.on('open', id => { if (peer !== p) return; myId = id; dial(p, to || name(roomNo), !!after); });
    p.on('error', e => { if (peer !== p) return; if (isHub) { hubError(e); return; } if (!hub) { retry(); return; } hub.err(e); });
    p.on('disconnected', () => { if (!dead) setTimeout(() => { try { if (peer === p && !p.destroyed) p.reconnect(); } catch (_) { } }, 3000); });
  }
  // a line to a hub: the one at the server's door, or (after: true) the heir who has just taken over from a hub that is gone
  function dial(p, to, after) {
    const c = p.connect(to, { reliable: true, serialization: 'json', metadata: { stay: stay || hops > 5 || after } }); if (!c || !c.peerConnection) { retry(); return; }
    const ev = c.peerConnection.createDataChannel('ev', { ordered: true }), st = c.peerConnection.createDataChannel('st', { ordered: false, maxRetransmits: 0 }); let started = false, heard = now(), last = 0, n = 0, over = false; const back = was === roomNo ? 2 : 0;
    const me = hub = { c, ev, st, stop() { over = true; }, err(e) { const t = e && e.type; if (t === 'peer-unavailable') { if (String(e.message).endsWith(' ' + to)) lost(); return; } if (!c.open) lost(); } };                    // once the line to the hub is open, the introduction server may be gone, and so may somebody who was just being called
    const again = () => { if (!over && hub === me) { over = true; retry(); } }, timeout = setTimeout(() => { if (!c.open) again(); }, after ? 5000 : 9000);
    // the hub is gone. Its heir takes over; everybody else goes over to the heir. Without an heir, or when the heir does not answer either, everybody starts again at the door
    function lost() {
      if (over || hub !== me) return; if (!started || !heir || heir === to || !states.has(heir)) { again(); return; } over = true; clearTimeout(timeout);
      if (heir === myId) { succeed(); return; } try { c.close(); } catch (_) { } const h = heir; setTimeout(() => { if (!dead && peer === p && !isHub && hub === me) dial(p, h, true); }, 300); }
    c.on('open', () => { if (hub !== me) return; clearTimeout(timeout); heard = now(); clearInterval(tick); tick = setInterval(() => { if (hub !== me) return; const q = now() - heard; if (q > STALE || started && heir === myId && q > STALE - 1000) { lost(); return; } if (st.readyState === 'open' && mine) try { n = (n + 1) % 91; st.send(CH[n] + ((cb.hello() | 0) + back) + squeeze(mine)); } catch (_) { } }, 66); });
    c.on('data', d => { if (!d || d.t !== 'go' || over || hub !== me) return; over = true; clearTimeout(timeout); for (const id of states.keys()) if (id !== myId) cb.leave(id); if (started) cb.role(true, false); let to = d.n | 0; if (!(to >= 1 && to <= ROOMS)) { to = 1; hops = 0; fails = 3; } move(to, !!d.all); });      // this one is full, or another one is bigger
    ev.onmessage = m => { if (hub !== me) return; heard = now(); news(m, () => to); };
    st.onmessage = m => {
      if (hub !== me) return; const d = parse(m.data); if (!d || !Array.isArray(d.s) || over) return; heard = now(); if (last && (d.n - last + 1e6) % 1e6 > 5e5) return; last = d.n; if (typeof d.h === 'string') heir = d.h; if (!started) { started = true; fails = 0; hops = 0; stay = true; was = roomNo; cb.role(false, true); }
      const seen = new Set(), t = now(); for (const l of [d.s, d.b || []]) for (const e of l) if (Array.isArray(e)) e[1] = unsqueeze(e[1]); d.s = d.s.filter(e => e[1]); d.b = (d.b || []).filter(e => e[1]);
      for (const e of d.s) { seen.add(e[0]); states.set(e[0], { p: e[1], t }); } for (const k of [...states.keys()]) if (!seen.has(k)) { states.delete(k); cb.leave(k); } cb.all(d, myId); syncCalls(); };
    c.on('close', lost); c.on('error', lost);
  }
  // a hub that is alone hands the server's name to a bigger group that has lost its hub, and goes over to them as a guest
  function joinAt(id) { if (dead) return; cleanup(); for (const k of states.keys()) if (k !== myId) cb.leave(k); states.clear(); cb.role(true, false); stay = true; was = roomNo; becomeGuest(id, true); }
  // The heir takes over: the same player with the same number, now the hub. The others come over to him in a moment; he keeps knocking at the server's door
  function succeed() {
    if (isHub || dead || !peer) return; const old = hub; hub = null; if (old) { old.stop(); try { old.c.close(); } catch (_) { } } clearInterval(tick); tick = null;
    for (const id of [...states.keys()]) if (id !== myId) { states.delete(id); cb.leave(id); } isHub = true; fails = 0; hops = 0; stay = true; was = roomNo; alone = now(); patience = 12000; heir = '';
    cb.role(true, true); beat = 0; pace(); clearInterval(listT); listT = setInterval(report, LIST); report(); claimDoor(); syncCalls(); }
  // the server's name, so that newcomers find this match. While the introduction server still keeps it for the old hub, try again every few seconds
  function claimDoor() {
    clearTimeout(doorT); doorT = null; if (dead || !isHub || myId === name(roomNo) || door) return; const d = door = mk(name(roomNo)); let up = false; const off = () => { if (door === d) door = null; try { d.destroy(); } catch (_) { } };
    d.on('open', () => { up = true; }); d.on('connection', c => { if (door === d && isHub) knock(c, false); });
    d.on('error', e => { if (door !== d) return; const t = e && e.type; if (up && t === 'peer-unavailable') return; off(); if (t === 'unavailable-id') look(); clearTimeout(doorT); doorT = setTimeout(claimDoor, 3000); });
    d.on('disconnected', () => { if (up && door === d) setTimeout(() => { try { if (door === d && !d.destroyed) d.reconnect(); } catch (_) { } }, 3000); }); }
  // The name is still taken: by what is left of the old hub, or by a hub that is alive after all (he had only stopped for a moment). If somebody answers there,
  // everybody here goes over to him, so that there are never two matches in one server
  function look() {
    if (probe || !peer || !isHub) return; let c; try { c = peer.connect(name(roomNo), { label: 'probe', serialization: 'json', reliable: true, metadata: { by: myId, n: people() } }); } catch (_) { return; } if (!c) return; probe = c;
    const done = () => { if (probe === c) probe = null; try { c.close(); } catch (_) { } };
    let gave = false; c.on('data', d => { if (d && d.t === 'yield') gave = true; });
    c.on('open', () => setTimeout(() => { if (probe !== c) return; done(); if (gave) { clearTimeout(doorT); doorT = setTimeout(claimDoor, 800); return; } if (!isHub || dead || door || going) return; for (const g of guests.values()) try { g.c.send({ t: 'go', n: roomNo, all: 1 }); } catch (_) { } going = true; setTimeout(() => { going = false; if (dead || !isHub) return; for (const id of states.keys()) if (id !== myId) cb.leave(id); move(roomNo, true); }, 350); }, 700));
    c.on('error', done); c.on('close', done); setTimeout(() => { if (probe === c) done(); }, 8000); }
  // something went wrong on a hub's own line to the introduction server
  function hubError(e) {
    const t = e && e.type, m = String(e && e.message);
    if (t === 'peer-unavailable') { if (link && !link.open && m.endsWith(' ' + name(1))) { const c = link; link = null; try { c.close(); } catch (_) { } setTimeout(mind, Math.random() * 900); } if (probe && m.endsWith(' ' + name(roomNo))) { const c = probe; probe = null; try { c.close(); } catch (_) { } if (!door) claimDoor(); } return; }
    if (!guests.size) retry(); }
  function start() {
    if (dead) return; const p = mk(name(roomNo)); peer = p; p.on('open', () => { if (peer === p && !isHub) becomeHub(p); });
    p.on('error', e => { if (peer !== p) return; const t = e && e.type; if (t === 'unavailable-id') { try { p.destroy(); } catch (_) { } peer = null; becomeGuest(); return; } if (isHub) hubError(e); else if (t !== 'peer-unavailable') retry(); });
    p.on('disconnected', () => { if (isHub && !dead) setTimeout(() => { try { if (peer === p && !p.destroyed) p.reconnect(); } catch (_) { } }, 3000); }); }

  start();
  return {
    pose(p) { mine = p; }, aim, get id() { return myId; }, get hub() { return isHub; }, get number() { return roomNo; }, get players() { return states.size; }, get voices() { return calls.size; }, get talking() { let n = 0; for (const e of calls.values()) if (e.on) n++; return n; }, get table() { return table(); }, get minds() { return !!desk; },
    // a guest tells the hub; the hub tells everybody else
    send(ev) { if (hub) post(hub.ev, JSON.stringify(ev)); }, cast(ev, except) { if (!guests.size) return; const s = JSON.stringify(ev); for (const [id, g] of guests) if (id !== except) post(g.ev, s); },
    // the hub tells one player only; and can a guest reach the hub already?
    one(id, ev) { const g = guests.get(id); if (g) post(g.ev, JSON.stringify(ev)); },
    // the hub sends somebody away (a kick: match.js)
    drop(id) { const g = guests.get(id); if (!g) return; forget(id); try { g.c.close(); } catch (_) { } }, get ready() { return !isHub && !!hub && hub.ev.readyState === 'open'; },
    // between two matches: if everybody here fits into a bigger server, they all go there together
    get going() { return going; }, merge() { if (!isHub || going) return false; const b = biggest(people(), roomNo), c = b ? table().find(q => q[0] === b)[1] : 0; if (!(c > people() || c === people() && b < roomNo)) return false; for (const g of guests.values()) try { g.c.send({ t: 'go', n: b, all: 1 }); } catch (_) { } going = true; setTimeout(() => { going = false; if (dead || !isHub) return; for (const id of states.keys()) if (id !== myId) cb.leave(id); move(b, true); }, 350); return true; },
    // your mic: swapped into every call that's already open, and sent in every new one
    setMic(stream) { mic = stream; const tr = stream && stream.getAudioTracks()[0]; if (tr) for (const e of calls.values()) { const s = sender(e); if (s) try { s.replaceTrack(tr); } catch (_) { } e.on = undefined; } },
    onVoice(add, gone) { voiceCbs.push(add); goneCbs.push(gone); }, leave() { dead = true; clearTimeout(retryT); cleanup(); }
  };
}
