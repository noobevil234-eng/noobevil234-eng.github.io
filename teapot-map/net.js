// Online play for the GitHub version of the Teapot Map.
// The Claude page has its own room for this; here the same job is done the way Lizar and Shattered Static do it:
// PeerJS's free public server only introduces the players, then the game data goes player to player (WebRTC).
// The first player to arrive becomes the hub: everyone sends the hub their jelly's state, and the hub sends
// everyone's state back out ten times a second. If the hub leaves, the next player to reconnect takes over.
// It looks to the game exactly like the Claude page's room: peers(), presence(state) and onPeers(change, end).
// Voice chat rides on the same connections: setMic(stream) sends your mic, onVoice(add, gone) hands each player's voice to the game.
(function () {
  const HUB1 = 'teapotmap-v1-hub';
  const MAX = 16;            // players in a server at once; when it's full you go into the next one
  const ROOMS = 30;          // how many servers to try
  const STALE = 6000;        // drop someone we haven't heard from in this long (ms)
  const SRC = ['../peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };

  function loadPeerJS() {
    if (window.Peer) return Promise.resolve(window.Peer);
    return SRC.reduce((p, src) => p.catch(() => new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => window.Peer ? res(window.Peer) : rej(new Error('no Peer'));
      s.onerror = () => { s.remove(); rej(new Error('load failed')); };
      document.head.appendChild(s);
    })), Promise.reject(new Error('start')));
  }

  function join(opts) {
    opts = opts || {};
    const Peer = opts.Peer || window.Peer;
    const now = opts.now || (() => Date.now());
    let myId = '', peer = null, hubConn = null, isHub = false, dead = false, fails = 0;
    let roomNo = 1; // server 1, 2, 3...: each has its own hub
    const hubId = () => roomNo === 1 ? HUB1 : HUB1 + '-' + roomNo;
    let myPresence = {};
    const states = new Map();      // id -> { p: presence, t: last heard }
    const conns = new Map();       // hub only: id -> connection
    const changeCbs = [], endCbs = [];
    let tick = null, retryT = null, ready = null;
    // voice chat: everyone calls everyone (the player with the smaller id makes the call), sending their mic,
    // or silence if they have no mic, and each player's voice plays from an audio element
    let micStream = null, silent = null;
    const calls = new Map(); // id -> { call, audio }
    const voiceCbs = [], voiceGoneCbs = [];
    function outStream() {
      if (micStream) return micStream;
      if (!silent) { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); silent = ac.createMediaStreamDestination().stream; } catch (_) { silent = null; } }
      return silent;
    }
    function hookCall(c) {
      const entry = calls.get(c.peer) || {}; entry.call = c; calls.set(c.peer, entry);
      c.on('stream', st => {
        // the game plays the voice in 3D from that player's head; this muted element only keeps Chrome / the Quest
        // browser pulling the voice data through
        if (!entry.audio) { entry.audio = document.createElement('audio'); entry.audio.muted = true; entry.audio.playsInline = true; document.body.appendChild(entry.audio); }
        entry.audio.srcObject = st;
        try { const pr = entry.audio.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (_) {}
        for (const cb of voiceCbs) try { cb(c.peer, st); } catch (_) {}
      });
      const gone = () => { if (calls.get(c.peer) === entry) dropCall(c.peer); };
      c.on('close', gone); c.on('error', gone);
    }
    function dropCall(id) {
      const e = calls.get(id); if (!e) return;
      calls.delete(id);
      for (const cb of voiceGoneCbs) try { cb(id); } catch (_) {}
      try { e.call && e.call.close(); } catch (_) {}
      if (e.audio) { try { e.audio.pause(); e.audio.srcObject = null; e.audio.remove(); } catch (_) {} }
    }
    function syncCalls() { // call new players, hang up on ones who left
      if (!peer || !myId) return;
      for (const id of [...calls.keys()]) if (!states.has(id)) dropCall(id);
      const out = outStream(); if (!out) return;
      for (const id of states.keys()) {
        if (id === myId || calls.has(id) || !(myId < id)) continue;
        try { const c = peer.call(id, out); if (c) hookCall(c); } catch (_) {}
      }
    }
    function onCall(c) { const out = outStream(); try { c.answer(out || undefined); } catch (_) {} hookCall(c); }

    const list = () => [{ kind: 'viewer', peer: myId || 'me', sameTab: true, presence: myPresence },
      ...[...states].filter(([k]) => k !== myId).map(([k, v]) => ({ kind: 'viewer', peer: k, sameTab: false, presence: v.p }))];
    const emit = () => { const peers = list(); for (const cb of changeCbs) try { cb({ peers }); } catch (_) {} syncCalls(); };

    function cleanup() {
      clearInterval(tick); tick = null;
      for (const id of [...calls.keys()]) dropCall(id);
      for (const c of conns.values()) try { c.close(); } catch (_) {}
      conns.clear();
      try { hubConn && hubConn.close(); } catch (_) {}
      hubConn = null;
      try { peer && peer.destroy(); } catch (_) {}
      peer = null; isHub = false;
    }
    function retry(why) {
      if (dead) return;
      cleanup();
      states.clear(); emit();
      fails++;
      if (fails > 8) { dead = true; for (const cb of endCbs) try { cb(why); } catch (_) {} return; }
      clearTimeout(retryT);
      retryT = setTimeout(start, Math.min(15000, 600 + Math.random() * 1500 * fails));
    }

    function hubTick() {
      const t = now();
      for (const [k, v] of [...states]) if (k !== myId && t - v.t > STALE) { states.delete(k); const c = conns.get(k); if (c) try { c.close(); } catch (_) {} conns.delete(k); }
      states.set(myId, { p: myPresence, t });
      const msg = { t: 'all', s: [...states].map(([k, v]) => [k, v.p]) };
      for (const c of conns.values()) if (c.open) try { c.send(msg); } catch (_) {}
      emit();
    }

    function becomeHub(p) {
      isHub = true; myId = hubId(); fails = 0;
      p.on('call', onCall);
      p.on('connection', c => {
        c.on('open', () => {
          if (conns.size >= MAX - 1) { try { c.send({ t: 'full' }); } catch (_) {} setTimeout(() => { try { c.close(); } catch (_) {} }, 300); return; }
          conns.set(c.peer, c);
        });
        c.on('data', d => { if (d && d.t === 'p' && d.p && typeof d.p === 'object') states.set(c.peer, { p: d.p, t: now() }); });
        const gone = () => { conns.delete(c.peer); states.delete(c.peer); emit(); };
        c.on('close', gone); c.on('error', gone);
      });
      tick = setInterval(hubTick, 100);
    }

    function becomeClient() {
      const p = new Peer(undefined, { config: ICE });
      peer = p;
      p.on('call', onCall);
      p.on('open', id => {
        myId = id;
        const c = p.connect(hubId(), { reliable: false, serialization: 'json' });
        hubConn = c;
        const timeout = setTimeout(() => { if (!c.open) retry('hub did not answer'); }, 9000);
        c.on('open', () => {
          clearTimeout(timeout); fails = 0; c.send({ t: 'p', p: myPresence });
          // the game only sends when something changes, so repeat it now and then to show we're still here
          clearInterval(tick); tick = setInterval(() => { if (c.open) try { c.send({ t: 'p', p: myPresence }); } catch (_) {} }, 2000);
          if (ready) { ready(); ready = null; }
        });
        c.on('data', d => {
          if (!d) return;
          if (d.t === 'full') { // this server has 16 players: go into the next one
            cleanup(); states.clear(); emit();
            if (roomNo >= ROOMS) { dead = true; for (const cb of endCbs) try { cb('full'); } catch (_) {} return; }
            roomNo++; fails = 0; clearTimeout(retryT); retryT = setTimeout(start, 200); return;
          }
          if (d.t !== 'all' || !Array.isArray(d.s)) return;
          states.clear();
          const t = now();
          for (const e of d.s) if (Array.isArray(e) && typeof e[0] === 'string' && e[1] && typeof e[1] === 'object') states.set(e[0], { p: e[1], t });
          emit();
        });
        c.on('close', () => retry('hub left'));
        c.on('error', () => retry('hub error'));
      });
      p.on('error', e => retry(e && e.type));
      p.on('disconnected', () => { /* lost the introduction server only: the game link to the hub keeps going */ });
    }

    function start() {
      if (dead) return;
      // try to be the hub first; if someone already is, join them
      const p = new Peer(hubId(), { config: ICE });
      peer = p;
      p.on('open', () => { becomeHub(p); if (ready) { ready(); ready = null; } });
      p.on('error', e => {
        if (e && e.type === 'unavailable-id') { try { p.destroy(); } catch (_) {} peer = null; becomeClient(); }
        else retry(e && e.type);
      });
    }

    const room = {
      peers: list,
      presence(state) {
        myPresence = state || {};
        if (isHub) states.set(myId, { p: myPresence, t: now() });
        else if (hubConn && hubConn.open) try { hubConn.send({ t: 'p', p: myPresence }); } catch (_) {}
        return Promise.resolve();
      },
      onPeers(change, end) { if (change) changeCbs.push(change); if (end) endCbs.push(end); },
      // your mic: swapped into every call that's already open, and sent in every new one
      setMic(stream) {
        micStream = stream;
        const tr = stream && stream.getAudioTracks()[0];
        if (tr) for (const e of calls.values()) { try { const snd = e.call.peerConnection.getSenders().find(x => x.track && x.track.kind === 'audio'); if (snd) snd.replaceTrack(tr); } catch (_) {} }
      },
      onVoice(add, gone) { if (add) voiceCbs.push(add); if (gone) voiceGoneCbs.push(gone); }, // a player's voice arrived / left
      get voices() { return calls.size; },
      leave() { dead = true; clearTimeout(retryT); cleanup(); },
      get hub() { return isHub; },
      get number() { return roomNo; } // which server you're in
    };
    const firstConnect = new Promise((res, rej) => {
      ready = res;
      endCbs.push(() => rej(new Error('offline')));
    });
    start();
    return firstConnect.then(() => room);
  }

  window.TeapotP2P = {
    join: () => loadPeerJS().then(() => join()),
    _join: join // for tests
  };
  window.addEventListener('pagehide', () => { /* the browser closes the connections itself */ });
})();
