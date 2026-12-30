// Online play, taken from the Teapot Map and stretched for a team fight.
// PeerJS's free public server only introduces the players; after that everything goes straight from player to player (WebRTC).
// The first player to arrive becomes the hub: everyone sends the hub where they are, and the hub sends everyone's state back out
// fifteen times a second. If the hub leaves, the next player to reconnect takes over and the match goes on.
// Voice chat rides on the same connections: setMic(stream) sends your mic, onVoice(add, gone) hands each player's voice to the game.
const HUB1 = 'swatvsbandits-v13-hub', MAX = 12, ROOMS = 30, STALE = 6000, TICK = 66;
const SRC = ['../peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };

function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return SRC.reduce((p, src) => p.catch(() => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => window.Peer ? res(window.Peer) : rej(new Error('no Peer')); s.onerror = () => { s.remove(); rej(new Error('load failed')); }; document.head.appendChild(s); })), Promise.reject(new Error('start')));
}

// cb: { all(list, extra) for clients, state() -> what the hub sends besides the players, event(ev, from), role(isHub), join(id), leave(id) }
export async function connect(cb, opts = {}) {
  const Peer = opts.Peer || await loadPeerJS(), P = opts.peer || {}, now = () => performance.now(), mk = id => new Peer(id, { config: ICE, ...P });
  let myId = '', peer = null, hubConn = null, evConn = null, isHub = false, dead = false, fails = 0, roomNo = 1, mine = null, tick = null, retryT = null; const hubId = () => roomNo === 1 ? HUB1 : HUB1 + '-' + roomNo;
  const states = new Map(), conns = new Map(), evs = new Map();                                 // id -> {p, t}; hub only: id -> its two connections
  // ---------- voice chat: everyone calls everyone (the player with the smaller id makes the call), sending their mic, or silence if they have none ----------
  let micStream = null, silent = null; const calls = new Map(), voiceCbs = [], goneCbs = [];
  function outStream() { if (micStream) return micStream; if (!silent) { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); silent = ac.createMediaStreamDestination().stream; } catch (_) { silent = null; } } return silent; }
  function hookCall(c) {
    const e = calls.get(c.peer) || {}; e.call = c; calls.set(c.peer, e);
    c.on('stream', st => {
      // the game plays the voice in 3D from that player's head; this muted element only keeps Chrome / the Quest browser pulling the voice data through
      if (!e.audio) { e.audio = document.createElement('audio'); e.audio.muted = true; e.audio.playsInline = true; document.body.appendChild(e.audio); } e.audio.srcObject = st; try { const pr = e.audio.play(); if (pr && pr.catch) pr.catch(() => { }); } catch (_) { }
      for (const f of voiceCbs) try { f(c.peer, st); } catch (_) { }
    });
    const gone = () => { if (calls.get(c.peer) === e) dropCall(c.peer); }; c.on('close', gone); c.on('error', gone);
  }
  function dropCall(id) { const e = calls.get(id); if (!e) return; calls.delete(id); for (const f of goneCbs) try { f(id); } catch (_) { } try { e.call && e.call.close(); } catch (_) { } if (e.audio) { try { e.audio.pause(); e.audio.srcObject = null; e.audio.remove(); } catch (_) { } } }
  function syncCalls() { if (!peer || !myId) return; for (const id of [...calls.keys()]) if (!states.has(id)) dropCall(id); const out = outStream(); if (!out) return; for (const id of states.keys()) { if (id === myId || calls.has(id) || !(myId < id)) continue; try { const c = peer.call(id, out); if (c) hookCall(c); } catch (_) { } } }
  function onCall(c) { const out = outStream(); try { c.answer(out || undefined); } catch (_) { } hookCall(c); }

  function cleanup() { clearInterval(tick); tick = null; for (const id of [...calls.keys()]) dropCall(id); for (const c of [...conns.values(), ...evs.values()]) try { c.close(); } catch (_) { } conns.clear(); evs.clear(); for (const c of [hubConn, evConn]) try { c && c.close(); } catch (_) { } hubConn = evConn = null; try { peer && peer.destroy(); } catch (_) { } peer = null; isHub = false; }
  function retry() { if (dead) return; cleanup(); for (const id of states.keys()) if (id !== myId) cb.leave(id); states.clear(); cb.role(true, false); fails++; clearTimeout(retryT); retryT = setTimeout(start, Math.min(20000, 500 + Math.random() * 1500 * Math.min(fails, 10))); }
  function forget(id) { conns.delete(id); evs.delete(id); if (states.delete(id)) cb.leave(id); syncCalls(); }

  function hubTick() {
    const t = now(); for (const [k, v] of [...states]) if (k !== myId && t - v.t > STALE) { const c = conns.get(k); forget(k); if (c) try { c.close(); } catch (_) { } }
    if (mine) states.set(myId, { p: mine, t }); const msg = { t: 'all', ...cb.state([...states].map(([k, v]) => [k, v.p])) }; for (const c of conns.values()) if (c.open && !(c.dataChannel && c.dataChannel.bufferedAmount > 60000)) try { c.send(msg); } catch (_) { } }
  function becomeHub(p) {
    isHub = true; myId = hubId(); fails = 0; cb.role(true, true); p.on('call', onCall);
    p.on('connection', c => {
      if (c.label === 'ev') { c.on('open', () => evs.set(c.peer, c)); c.on('data', d => { if (d && Array.isArray(d.e)) for (const e of d.e) cb.event(e, c.peer); }); c.on('close', () => evs.delete(c.peer)); return; }
      c.on('open', () => { if (conns.size >= MAX - 1) { try { c.send({ t: 'full' }); } catch (_) { } setTimeout(() => { try { c.close(); } catch (_) { } }, 300); return; } conns.set(c.peer, c); });
      c.on('data', d => { if (d && d.t === 'p' && Array.isArray(d.p)) { const isNew = !states.has(c.peer); states.set(c.peer, { p: d.p, t: now() }); if (isNew) { cb.join(c.peer, d.k); syncCalls(); } cb.pose(c.peer, d.p); } });
      const gone = () => forget(c.peer); c.on('close', gone); c.on('error', gone);
    }); tick = setInterval(hubTick, TICK);
  }
  function becomeClient() {
    const p = mk(undefined); peer = p; p.on('call', onCall);
    p.on('open', id => {
      myId = id; const c = p.connect(hubId(), { reliable: false, serialization: 'json' }), e = p.connect(hubId(), { label: 'ev', reliable: true, serialization: 'json' }); hubConn = c; evConn = e; const timeout = setTimeout(() => { if (!c.open) retry(); }, 9000); let started = false, heard = now();
      c.on('open', () => { clearTimeout(timeout); fails = 0; clearInterval(tick); tick = setInterval(() => { if (now() - heard > STALE) { retry(); return; } if (c.open && mine) try { c.send({ t: 'p', p: mine, k: cb.hello() }); } catch (_) { } }, TICK); });
      e.on('data', d => { if (d && Array.isArray(d.e)) for (const x of d.e) cb.event(x, hubId()); });
      c.on('data', d => {
        if (!d) return; heard = now();
        if (d.t === 'full') { cleanup(); states.clear(); if (roomNo >= ROOMS) { roomNo = 1; retry(); return; } roomNo++; fails = 0; clearTimeout(retryT); retryT = setTimeout(start, 200); return; }   // this server has 12 players: go into the next one
        if (d.t !== 'all' || !Array.isArray(d.s)) return; if (!started) { started = true; cb.role(false, true); } const seen = new Set(), t = now(); for (const e of d.s) if (Array.isArray(e) && typeof e[0] === 'string') { seen.add(e[0]); states.set(e[0], { p: e[1], t }); } for (const k of [...states.keys()]) if (!seen.has(k)) { states.delete(k); cb.leave(k); } cb.all(d, myId); syncCalls();
      });
      c.on('close', retry); c.on('error', retry);
    });
    p.on('error', retry); p.on('disconnected', () => { /* lost the introduction server only: the game link to the hub keeps going */ });
  }
  function start() { if (dead) return; const p = mk(hubId()); peer = p; p.on('open', () => becomeHub(p)); p.on('error', e => { if (e && e.type === 'unavailable-id') { try { p.destroy(); } catch (_) { } peer = null; becomeClient(); } else if (!isHub || !conns.size) retry(); }); p.on('disconnected', () => { if (isHub && !dead) setTimeout(() => { try { if (peer === p && !p.destroyed) p.reconnect(); } catch (_) { } }, 3000); }); }

  start();
  return {
    pose(p) { mine = p; }, get id() { return myId; }, get hub() { return isHub; }, get number() { return roomNo; }, get players() { return states.size; }, get voices() { return calls.size; },
    // a client tells the hub; the hub tells everybody else
    send(ev) { if (evConn && evConn.open) try { evConn.send({ e: [ev] }); } catch (_) { } }, cast(ev, except) { for (const [id, c] of evs) if (id !== except && c.open) try { c.send({ e: [ev] }); } catch (_) { } },
    // the hub tells one player only; and can a client reach the hub already?
    one(id, ev) { const c = evs.get(id); if (c && c.open) try { c.send({ e: [ev] }); } catch (_) { } }, get ready() { return !isHub && !!evConn && evConn.open; },
    // your mic: swapped into every call that's already open, and sent in every new one
    setMic(stream) { micStream = stream; const tr = stream && stream.getAudioTracks()[0]; if (tr) for (const e of calls.values()) { try { const s = e.call.peerConnection.getSenders().find(x => x.track && x.track.kind === 'audio') || e.call.peerConnection.getSenders()[0]; if (s) s.replaceTrack(tr); } catch (_) { } } },
    onVoice(add, gone) { voiceCbs.push(add); goneCbs.push(gone); }, leave() { dead = true; clearTimeout(retryT); cleanup(); }
  };
}
