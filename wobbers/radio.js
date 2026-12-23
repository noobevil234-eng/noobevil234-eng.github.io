'use strict';
/* The radio. There's a boombox in the lobby and a little radio in every car, and they play the songs you put on them: YouTube links or MP3 files.
   What you add stays on this device. YouTube plays in YouTube's own player, which has to be on the screen, so it works on phones and computers but not inside a headset. */
const DIAL = { most: 60, biggest: 60e6, hears: 34 };
/* "https://youtu.be/abc..." -> "abc..." */
const tubeCode = s => { const m = String(s).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})(?![\w-])/i); return m ? m[1] : null; };
/* The name and singer that most MP3s carry inside (ID3 tags) */
function songTag(data) {
  const d = new Uint8Array(data, 0, Math.min(data.byteLength, 400000)), out = {}; if (d.length < 20 || d[0] !== 73 || d[1] !== 68 || d[2] !== 51) return out; const v = d[3], safe = k => (d[k] & 127) << 21 | (d[k + 1] & 127) << 14 | (d[k + 2] & 127) << 7 | d[k + 3] & 127, plain = k => d[k] * 16777216 + (d[k + 1] << 16) + (d[k + 2] << 8) + d[k + 3];
  const old = v < 3, head = old ? 6 : 10, end = Math.min(d.length, 10 + safe(6)); let k = 10; if (!old && d[5] & 64) k += v === 4 ? safe(10) : plain(10) + 4;
  while (k + head < end && d[k]) {
    const id = String.fromCharCode(...d.subarray(k, k + (old ? 3 : 4))), n = old ? (d[k + 3] << 16) + (d[k + 4] << 8) + d[k + 5] : v === 4 ? safe(k + 4) : plain(k + 4); k += head; if (n <= 0 || k + n > d.length) break;
    const what = { TIT2: 'name', TT2: 'name', TPE1: 'by', TP1: 'by' }[id]; if (what && n > 1 && n < 2000) { try { out[what] = new TextDecoder(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][d[k]] || 'utf-8').decode(d.subarray(k + 1, k + n)).replace(/\0[^]*$/, '').replace(/\s+/g, ' ').trim(); } catch { /* an odd one */ } } k += n;
  }
  return out;
}
/* "A Band - A Song (Official Video)" by "ABandVEVO" -> "A Song" by "A Band" */
function tidySong(name, by) {
  const flat_ = s => s.toLowerCase().replace(/vevo$| - topic$|official/g, '').replace(/[^a-z0-9]/g, ''); by = (by || '').trim(); name = (name || '').replace(/\s*[([](?:official|lyrics?|audio|video|music video|visuali[sz]er|hd|hq|4k|remaster(?:ed)?|mv|explicit|single version|album version)\b[^)\]]*[)\]]/gi, '').trim();
  const cut = name.match(/^(.{1,60}?)\s+[-–—]\s+(.+)$/); if (cut && (!by || flat_(cut[1]) === flat_(by) || flat_(by).includes(flat_(cut[1])))) { by = cut[1]; name = cut[2]; } return { name: name.slice(0, 80), by: by.replace(/ - Topic$|VEVO$/, '').slice(0, 60) };
}

/* Where songs are kept: on this device, in the browser's own storage. If that's switched off they last until the page closes. */
const shelf = {
  loose: new Map(), db: null,
  open() { return this.db || (this.db = new Promise((yes, no) => { const q = indexedDB.open('wobbers-radio', 1); q.onupgradeneeded = () => { q.result.createObjectStore('list', { keyPath: 'id' }); q.result.createObjectStore('files'); }; q.onsuccess = () => yes(q.result); q.onerror = q.onblocked = () => no(q.error); })); },
  async run(stores, mode, f) { const db = await this.open(); return new Promise((yes, no) => { const t = db.transaction(stores, mode); let out; const q = f(...stores.map(s => t.objectStore(s))); if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => yes(out); t.onerror = t.onabort = () => no(t.error); }); },
  async list() { try { return (await this.run(['list'], 'readonly', l => l.getAll())) || []; } catch { return []; } },
  async keep(song, data) { try { await this.run(['list', 'files'], 'readwrite', (l, f) => { l.put(song); if (data) f.put(data, song.id); }); return true; } catch { if (data) this.loose.set(song.id, data); return false; } },
  async data(id) { if (this.loose.has(id)) return this.loose.get(id); try { return await this.run(['files'], 'readonly', f => f.get(id)); } catch { return null; } },
  async drop(id) { this.loose.delete(id); try { await this.run(['list', 'files'], 'readwrite', (l, f) => { l.delete(id); f.delete(id); }); } catch { /* it wasn't kept anyway */ } }
};

const radio = {
  songs: [], at: 0, on: false, car: null, el: null, gain: null, url: null, loaded: null, bass: 0, saidAt: -9, tv: false, tube: null, tubeAt: null, tubeState: -1,
  /* YouTube needs the game's own website: other sites aren't let in where the preview runs. */
  get online() { return typeof rooms !== 'undefined'; },
  get song() { return this.songs[this.at]; },
  fits(s) { return s && !s.bad && (s.kind === 'file' || (this.online && !vr.on)); },

  /* ---------------- turning it on and changing the song ---------------- */
  play(k) { const s = this.songs[k]; if (!s) return; if (this.on && k === this.at) return this.off(); this.at = k; this.on = true; s.bad = false; this.loaded = s.id === this.loaded ? this.loaded : null; if (this.el && s.kind === 'file' && this.loaded === s.id) this.el.currentTime = 0; this.tubeAt = null; this.draw(); },
  off() { this.on = false; this.draw(); },
  /* The next song that can play here. round: after the last one, start again at the top. Otherwise that turns the radio off. */
  next(round) {
    const n = this.songs.length, from = this.on ? this.at + 1 : 0; for (let k = 0; k < n; k++) { const i = from + k; if (i >= n && !round) break; const j = i % n; if (!this.fits(this.songs[j])) continue; if (j === this.at && this.on) { this.again(); return; } this.on = false; this.play(j); return; } this.off();
  },
  again() { const s = this.song; if (s.kind === 'file') { if (this.el) { this.el.currentTime = 0; this.el.play().catch(() => {}); } } else if (this.tube && this.tube.seekTo) { this.tube.seekTo(0); this.tube.playVideo(); } },
  /* One press of the radio in a car, or of the boombox when you're in a headset */
  press() { sound('click', null, 1.1, .7); const any = this.songs.some(s => this.fits(s)); if (any) this.next(); this.say(any ? this.on ? this.name(this.song) : 'Radio off' : vr.on ? 'No MP3s on the radio yet. Add some on the page, before you enter VR.' : 'No songs yet. Add some with the radio in the lobby.'); },
  name(s) { return s.by ? `${s.name} by ${s.by}` : s.name; },
  say(text) { put('tunerSay', 'text', text); $('tunerSay').hidden = false; this.saidAt = app.time; if (vr.on && app.mode === 'play') app.match.say(text, 2.4); },

  /* ---------------- hearing it ---------------- */
  /* The page may only play music after you've tapped something, so the player is made (and tried out) on your first tap. */
  wake() {
    if (this.el || !audio) return; const a = this.el = new Audio(); a.preload = 'auto'; a.playsInline = true; a.src = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQgAAAAAAAAAAAAAAA=='; a.play().catch(() => {});
    const src = audio.createMediaElementSource(a), dull = this.dull = audio.createBiquadFilter(), g = this.gain = audio.createGain(), ear = this.ear = audio.createAnalyser(); dull.type = 'lowpass'; dull.frequency.value = 18000; g.gain.value = 0; ear.fftSize = 256; ear.smoothingTimeConstant = .5; this.bins = new Uint8Array(ear.frequencyBinCount); src.connect(ear); src.connect(dull); dull.connect(g); let tail = g;
    if (audio.createStereoPanner) { this.pan = audio.createStereoPanner(); g.connect(this.pan); tail = this.pan; } tail.connect(audio.destination);
    a.addEventListener('ended', () => { if (this.loaded) this.next(true); }); a.addEventListener('error', () => { if (this.loaded) this.fail("That file won't play"); });
  },
  fail(why) { const s = this.song; if (!s) return; s.bad = true; this.note(why + '.'); this.loaded = null; if (this.songs.some(o => this.fits(o))) this.next(true); else this.off(); if (app.mode === 'play') this.say(why); },
  /* How well you can hear it where you are: null = not at all */
  near() {
    const m = app.match, you = m && !m.demo && m.player; if (['lobby', 'count', 'store'].includes(app.mode)) return { k: 1, out: 0, pan: 0 }; if (app.mode !== 'play' || !you || app.paused) return null;
    if (you.ride && you.ride.car) { this.car = you.ride.car; return { k: 1, out: 0, pan: 0 }; } const c = this.car; if (!c || c.gone || c.m !== m) return null; // you got out and left it on: it plays on, muffled, behind you
    const d = sub(add(c.p, [0, 1, 0]), you.eye()), l = len(d); return l > DIAL.hears ? null : { k: .8 * (1 - l / DIAL.hears) ** 1.7, out: sat(l / 6), pan: l > .8 ? clamp(dot(qrot(you.view(), [1, 0, 0]), d) / l, -1, 1) * .7 : 0 };
  },
  async load(s) {
    this.loaded = s.id; this.ready = false; this.el.pause(); const data = await shelf.data(s.id); if (this.loaded !== s.id) return; if (!data) { this.fail('That song is gone from this device'); return; } if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(new Blob([data], { type: s.type || 'audio/mpeg' })); this.el.src = this.url; this.ready = true; this.el.play().catch(() => {});
  },
  tend(dt) {
    const s = this.song, here = this.on && this.fits(s) && !document.hidden ? this.near() : null, tube = !!s && s.kind === 'tube', file = here && !tube ? here : null; if (this.on && s && !this.fits(s) && vr.on) { this.next(true); return; }
    if (this.el) {
      const t = audio.currentTime, loud = file && !muted ? file.k * .55 : 0; this.gain.gain.setTargetAtTime(loud, t, .12); if (file) { this.dull.frequency.setTargetAtTime(18000 * Math.pow(.035, file.out), t, .15); if (this.pan) this.pan.pan.setTargetAtTime(file.pan, t, .1); }
      if (file) { this.quiet = 0; if (this.loaded !== s.id) this.load(s); else if (this.el.paused && this.ready && !this.el.ended && app.time > (this.tryAt || 0)) { this.tryAt = app.time + .5; this.el.play().catch(() => {}); } this.ear.getByteFrequencyData(this.bins); let b = 0; for (let k = 0; k < 5; k++) b += this.bins[k]; this.beat = Math.max(0, b / 1275 - (this.soft || 0)) * 2.2; this.soft = mix(this.soft || 0, b / 1275, 1 - Math.exp(-3 * dt)); }
      else if (!this.el.paused && (this.quiet = (this.quiet || 0) + dt) > .5) this.el.pause();
    }
    const show = !!here && tube && !here.out && !app.chart && app.mode !== 'store'; if (show !== this.tv) { this.tv = show; $('tv').hidden = !show; document.body.toggleAttribute('data-tv', show); }
    if (show) this.watch(s); else this.hush(); if (show && !file) this.beat = Math.max(0, Math.sin(app.time * 12)) * .4; if (!here) this.beat = 0; this.bass = mix(this.bass, clamp(this.beat || 0, 0, 1), 1 - Math.exp(-22 * dt));
    const inCar = app.mode === 'play' && app.match && app.match.player && app.match.player.alive && app.match.player.ride && app.match.player.ride.car && !vr.on; put('tuner', 'hidden', !inCar); if (!$('tunerSay').hidden && (app.time - this.saidAt > 3 || !inCar)) $('tunerSay').hidden = true; $('tuner').classList.toggle('on', !!here);
  },

  /* ---------------- YouTube's player ---------------- */
  hush() { if (this.tube && this.tube.ready && !this.held && [1, 3].includes(this.tubeState)) { this.held = true; this.tube.pauseVideo(); } },
  watch(s) {
    if (!window.YT || !window.YT.Player) { if (!this.asked) { this.asked = true; const j = document.createElement('script'); j.src = 'https://www.youtube.com/iframe_api'; j.onerror = () => { this.asked = false; this.fail("Couldn't reach YouTube"); }; document.head.append(j); } return; }
    if (!this.tube) {
      this.tubeAt = s.id; this.tube = new YT.Player('tvHole', { width: '100%', height: '100%', videoId: s.code, playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin }, events: {
        onReady: () => { this.tube.ready = true; this.tube.setVolume(muted ? 0 : 70); this.tube.playVideo(); }, onError: e => this.fail({ 100: 'That video is gone or private', 101: 'That video only plays on YouTube itself', 150: 'That video only plays on YouTube itself' }[e.data] || "YouTube couldn't play that video"),
        onStateChange: e => { this.tubeState = e.data; if (e.data === 0) this.next(true); if (e.data === 1) { const v = this.tube.getVideoData && this.tube.getVideoData(), o = this.songs.find(q => q.id === this.tubeAt); if (v && v.title && o && !o.named) { Object.assign(o, tidySong(v.title, v.author), { named: true }); shelf.keep(o); this.draw(); } } } } }); return;
    }
    if (!this.tube.ready) return; if (this.tubeAt !== s.id) { this.tubeAt = s.id; this.held = false; this.tube.loadVideoById(s.code); } else if (this.held) { this.held = false; this.tube.playVideo(); } if (muted !== this.hushed) { this.hushed = muted; this.tube.setVolume(muted ? 0 : 70); }
  },

  /* ---------------- putting songs on it ---------------- */
  async add(song, data) { if (this.songs.length >= DIAL.most) { this.note(`The radio is full. Take a song off first.`); return -1; } while (this.songs.some(s => s.id === song.id)) song.id++; const kept = await shelf.keep(song, data); if (!kept && data) this.note('Added, but this browser will forget it when you close the page.'); this.songs.push(song); this.draw(); return this.songs.length - 1; },
  async files(list) {
    this.note(''); let first = -1; for (const f of list) {
      if (f.type && !/^(audio|video)\//.test(f.type) || !f.type && !/\.(mp3|m4a|aac|wav|ogg|opus|flac|webm)$/i.test(f.name)) { this.note(`${f.name} isn't a song.`); continue; } if (f.size > DIAL.biggest) { this.note(`${f.name} is too big.`); continue; }
      let data; try { data = await f.arrayBuffer(); } catch { this.note(`Couldn't open ${f.name}.`); continue; } const tag = songTag(data), k = await this.add({ id: Date.now(), kind: 'file', type: f.type || 'audio/mpeg', ...tidySong(tag.name || f.name.replace(/\.[^.]+$/, ''), tag.by) }, data); if (first < 0 && k >= 0) { first = k; if (!this.on) this.play(k); }
    }
  },
  async link(text) { const code = tubeCode(text); if (!code) { this.note("That doesn't look like a YouTube link."); return false; } this.note(''); const same = this.songs.findIndex(s => s.code === code), k = same >= 0 ? same : await this.add({ id: Date.now(), kind: 'tube', code, name: 'YouTube video', by: '' }); if (k >= 0) { this.on = false; this.play(k); } return k >= 0; },
  remove(k) { const s = this.songs[k]; if (!s) return; shelf.drop(s.id); this.songs.splice(k, 1); if (k === this.at) { this.loaded = null; if (this.el) this.el.pause(); this.on = false; this.at = 0; } else if (k < this.at) this.at--; this.draw(); },

  /* ---------------- the sheet on the page ---------------- */
  note(text) { put('dialNote', 'text', text || ''); $('dialNote').hidden = !text; },
  open(on) { $('dial').hidden = !on; if (on) { this.note(''); this.draw(); $('dialClose').focus({ preventScroll: true }); } },
  draw() {
    const box = $('dialSongs'); $('dialOn').setAttribute('aria-checked', String(this.on)); $('dialOn').disabled = !this.songs.some(s => this.fits(s)); $('dialNone').hidden = !!this.songs.length; $('dialForm').hidden = !this.online; $('dialVR').hidden = this.online && !vr.can; $('dialVR').textContent = this.online ? 'In your headset the radio plays MP3s only.' : 'YouTube links work in the full game, but not in this preview.';
    box.replaceChildren(...this.songs.map((s, k) => {
      const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), by = document.createElement('small'), x = document.createElement('button'); b.type = x.type = 'button'; b.className = 'song'; x.className = 'songX'; b.setAttribute('aria-pressed', String(this.on && k === this.at)); n.textContent = s.name; by.textContent = s.bad ? "Won't play" : [s.by, s.kind === 'tube' ? 'YouTube' : ''].filter(Boolean).join(', ') || 'MP3'; b.append(n, by); x.textContent = 'Remove'; x.setAttribute('aria-label', 'Remove ' + s.name);
      b.addEventListener('click', () => { startAudio(); this.play(k); }); x.addEventListener('click', () => this.remove(k)); li.append(b, x); return li;
    }));
  },
  bind() {
    shelf.list().then(l => { this.songs = l.sort((a, b) => a.id - b.id).concat(this.songs); this.draw(); }); $('radioTag').addEventListener('click', () => { startAudio(); this.open(true); }); $('radio2').addEventListener('click', () => this.open(true)); $('dialClose').addEventListener('click', () => this.open(false)); $('dial').addEventListener('click', e => { if (e.target === $('dial')) this.open(false); });
    $('dialOn').addEventListener('click', () => { startAudio(); if (this.on) this.off(); else { const k = this.fits(this.song) ? this.at : this.songs.findIndex(s => this.fits(s)); this.at = -1; this.play(k); } });
    $('dialPick').addEventListener('click', () => { startAudio(); $('dialFiles').click(); }); $('dialFiles').addEventListener('change', async e => { const l = [...e.target.files]; e.target.value = ''; await this.files(l); });
    $('dialForm').addEventListener('submit', async e => { e.preventDefault(); startAudio(); if (await this.link($('dialLink').value)) { $('dialLink').value = ''; $('dialLink').blur(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (this.el) this.el.pause(); this.hush(); }); $('tuner').addEventListener('pointerdown', e => { e.preventDefault(); this.press(); }); $('tvNext').addEventListener('click', () => this.next(true)); $('tvOff').addEventListener('click', () => this.off());
  },

  /* The same thing on the board in a headset: MP3s only, six at a time */
  key() { return [this.songs.map(s => s.id + s.name).join(), this.on, this.at, this.sheet].join('|'); },
  pressed(what, k) { if (what === 'song') this.play(+k); if (what === 'on') { if (this.on) this.off(); else this.next(); } if (what === 'more') this.sheet = (this.sheet || 0) + 1; },
  board(b) {
    b.button('back', 40, 40, 190, 72, 'Lobby', { size: 36 }); b.text('Radio', 262, 79, 62, '#fff', 'left', FAT); const list = this.songs.map((s, k) => [s, k]).filter(([s]) => this.fits(s)), pages = Math.max(1, Math.ceil(list.length / 6)), at = (this.sheet || 0) % pages; b.button('dial:on', 850, 40, 210, 72, this.on ? 'On' : 'Off', { size: 36, on: this.on, off: !list.length });
    if (!list.length) { b.text('No MP3s on the radio yet.', 550, 350, 46, '#fff', 'center', TEXT, 700, 960); b.text('Leave VR, tap the yellow music button and add some.', 550, 420, 34, '#c9d6f7', 'center', TEXT, 500, 960); return; }
    list.slice(at * 6, at * 6 + 6).forEach(([s, k], i) => b.button('dial:song:' + k, 40, 140 + i * 88, 1020, 78, s.by ? `${s.name}, ${s.by}` : s.name, { size: 34, on: this.on && k === this.at })); if (pages > 1) b.button('dial:more', 400, 684, 300, 72, 'More songs', { size: 32 }); else b.text('Bump the boombox, or poke the radio in a car, for the next song.', 550, 716, 28, '#c9d6f7', 'center', TEXT, 500, 980);
  },

  /* ---------------- what it looks like ---------------- */
  /* The boombox: on the floor by your feet, or on a stool to the left of the board when you're in a headset. It bounces along. */
  spot() { const { out, side } = lobby.axes(), at_ = (a, b) => add(add(STAGE, mul(side, a)), mul(out, b)); if (vr.on) { const p = at_(-1.95, -.6), d = sub(mad(STAGE, out, 1.25), p); return { p, up: .8, yaw: Math.atan2(d[0], d[2]) }; } return { p: screen_.tall ? at_(-.5, 1.5) : at_(-.95, 1.25), up: 0, yaw: SUNNY + .22 }; },
  scene(out) {
    const M = meshes.items, { p, up, yaw } = this.spot(), b = this.bass, hop = b * .035, q = qeuler(0, yaw / DEG, Math.sin(app.time * 9) * b * 3); if (up) out.solids.push({ mesh: M.radioStool, m: m4(p, qeuler(0, yaw / DEG, 0)) }); const at = this.boxAt = add(p, [0, up + hop, 0]); out.solids.push({ mesh: M.boombox, m: m4(at, q) }); const lit = this.on ? .35 + b * .6 : 0;
    for (const s of [-1, 1]) out.solids.push({ mesh: M.boomCone, m: m4(add(at, qrot(q, [s * .2, .165, .108 + b * .016])), q, 1 + b * .05), flash: lit * .3 }); if (this.on) this.notes(out, add(at, [0, .42, 0]));
  },
  /* A radio in a car, and music notes floating out of it */
  carScene(c, out) { const o = c.C.radio, at = c.at(o); out.solids.push({ mesh: meshes.items.carRadio, m: m4(at, qmul(c.q, qaxis([1, 0, 0], c.C.bike ? .72 : .14))), flash: this.on && this.car === c && this.near() ? .3 + this.bass * .4 : 0 }); if (this.on && this.car === c && this.near()) this.notes(out, c.at([o[0], c.C.tall + .9, o[2]]), 1.4); },
  notes(out, p, z = 1) { for (let k = 0; k < 3; k++) { const t = (app.time * .45 + k / 3) % 1, a = k * 2.1 + app.time * .7; out.dots.push({ p: add(p, [Math.sin(a) * .16 * z, t * .5 * z, Math.cos(a) * .1 * z]), size: (.07 + this.bass * .05) * z, c: [[1, .83, .18], [.45, .7, 1], [1, .45, .7]][k], a: Math.sin(t * Math.PI) * .9, glow: 1 }); } }
};
