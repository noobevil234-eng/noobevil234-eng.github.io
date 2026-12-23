'use strict';
/* The lobby: your squad stands on the stage in blue. Empty spots are a tap away from a friend, or filled by bots. */
const SEATS = [[-.42, .5], [.48, .32], [-1.2, -.35], [1.24, -.45]]; // across, toward the camera
const LOBBY_NAMES = ['Noodle', 'Biscuit', 'Jelly'];

const lobby = {
  cast: new Map(), outfits: {}, now: 0, tended: 0, cards: [],
  open() { this.cast.clear(); party.stop(); if (party.crowd) party.crowd.leave(); party.ready = false; show('lobby'); party.publish(); this.refresh(); put('coins', 'text', String(store.coins)); if (vr.on) vr.settle(); },
  back() { store.picked = null; show('lobby'); this.refresh(); },
  /* Who stands where: people first, then bots, then empty spots. */
  spots() {
    const { mode, fill: bots } = party.settings(), size = MODES[mode].size, fill = bots && !MODES[mode].box, people = party.people().slice(0, size), out = people.map(p => ({ key: p.you ? 'you' : p.peer, ...p, kind: 'human' }));
    const mine = out.findIndex(p => p.you); if (mine > 0) out.unshift(out.splice(mine, 1)[0]); // you're always at the front
    for (let k = 0; out.length < size; k++) out.push(fill ? { key: 'bot' + k, kind: 'bot', name: LOBBY_NAMES[k] } : { key: 'gap' + k, kind: 'gap', name: '' });
    return out;
  },
  /* Unit vectors on the stage: across the screen, and toward the camera. */
  axes() { const o = SUNNY; return { out: [Math.sin(o), 0, Math.cos(o)], side: [-Math.cos(o), 0, Math.sin(o)] }; },
  place(k, size) { const [a, b] = size === 1 ? [0, .4] : SEATS[k], { out, side } = this.axes(); return add(add(STAGE, mul(side, a)), mul(out, b)); },

  update(dt) {
    this.now += dt; this.tended += dt;
    if (this.tended > .2) { this.tended = 0; party.tend(); party.start(); if (app.mode === 'lobby') this.refresh(); }
    const trying = app.mode === 'store' && store.picked, seat = vr.on ? vr.seats : null;
    const spots = this.cards = this.spots(), live = new Set();
    spots.forEach((s, k) => {
      const at = seat ? seat(k) : this.place(k, spots.length); s.at = at; if (s.kind === 'gap') return;
      live.add(s.key); let w = this.cast.get(s.key);
      if (!w) { // drop in from just above the stage, with a wobble
        w = new Wobbler([at[0], at[1] + 1.1, at[2]], SUNNY, s.name, 0); w.stagger = .55; this.cast.set(s.key, w);
        for (const v of w.v) v[1] = -2;
      }
      if (s.kind === 'human' && !s.you) { w.spot = { p: at, q: qaxis([0, 1, 0], vr.on && vr.me ? Math.atan2(vr.me.pos[0] - at[0], vr.me.pos[2] - at[2]) : SUNNY) }; moves.hear(w, s.moves); } // a friend in a headset moves as they really do
      w.home = at; w.look = s.you ? (app.mode === 'store' ? store.tryOn() : store.wearing()) : s.kind === 'bot' ? this.outfits[k] || (this.outfits[k] = store.random(.6)) : store.read(s.look);
      if (s.you) { // trying things on
        w.hang = trying && trying.kind === 'glider' ? at[1] + 1.6 : 0; w.air = !!w.hang; const armed = trying && trying.kind === 'paint'; if (armed && !w.gun) { new Gun('Rifle', w.root).take(w); w.aim = norm([Math.sin(SUNNY - .95), .06, Math.cos(SUNNY - .95)]); } else if (!armed && w.gun) { w.gun = null; w.aim = null; }
      }
    });
    for (const [key] of this.cast) if (!live.has(key)) { this.cast.delete(key); }
    this.slack = Math.min((this.slack || 0) + dt, .06);
    while (this.slack >= 1 / 120) {
      this.slack -= 1 / 120;
      for (const w of this.cast.values()) { const d = flat(sub(w.home, w.root)); w.wish = len(d) > .05 ? mul(d, 1.2) : [0, 0, 0]; const face = vr.on && vr.me ? Math.atan2(vr.me.pos[0] - w.root[0], vr.me.pos[2] - w.root[2]) : SUNNY; w.turn += angleDelta(w.yaw, face) * 60 / 120; w.step(1 / 120); }
    }
    for (const w of this.cast.values()) w.frames(dt);
  },

  /* ---------------- the buttons and lists ---------------- */
  refresh() {
    if (app.mode === 'title') { this.ask(); return; }
    if (app.mode !== 'lobby' && app.mode !== 'count') { $('ask').hidden = true; return; }
    const { mode, fill, mix } = party.settings(), lead = party.leading, people = party.people(), size = MODES[mode].size;
    for (const b of document.querySelectorAll('#modes button')) { b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); b.disabled = !lead || MODES[b.dataset.mode].size < people.length; }
    $('fill').setAttribute('aria-checked', String(fill)); $('fill').disabled = !lead; $('fill').hidden = size === 1 || !!MODES[mode].box; $('mix').setAttribute('aria-checked', String(mix)); $('mix').disabled = !lead; $('mix').hidden = !net.room || !!MODES[mode].box;
    put('ready', 'text', party.word()); $('ready').classList.toggle('off', party.ready);
    const at = party.open(), late = people.filter(p => !p.ready && !p.you), busy = people.filter(p => p.playing);
    put('status', 'text', app.mode === 'count' ? 'Here we go!' : party.seek ? party.news() : at ? party.ready ? 'Going in…' : `${at.name} is in the sandbox` : busy.length ? `${busy[0].name} is still in a match` : party.ready && late.length ? `Waiting for ${late.map(p => p.name).join(' and ')}` : people.length > 1 && !party.ready ? 'The round starts when everyone is ready' : MODES[mode].box ? 'No ring, no enemies. Do what you like!' : size === 1 ? `You against ${CROWD - 1} others` : fill ? (size === 2 ? 'Tap your teammate to bring a friend' : 'Tap a teammate to bring a friend') : 'Tap + to bring a friend');
    $('leave').hidden = lead && people.length < 2; put('leave', 'text', lead ? 'Leave squad' : `Leave ${net.nameOf(party.leader() || { presence: {} })}'s squad`);
    if (!$('team').hidden) this.list();
    this.ask();
  },
  /* "Sam wants you in their squad" */
  ask() {
      const p = ['lobby', 'title', 'store'].includes(app.mode) ? party.asking() : null; $('ask').hidden = !p;
    if (p) { this.asker = p; put('askText', 'text', `${net.nameOf(p)} wants you in their squad`); }
  },
  /* Everyone else with the page open */
  list() {
    const mine = new Set(party.people().map(p => p.peer)), rows = net.peers.filter(p => !mine.has(p.peer)), box = $('online');
    const say = !net.room ? 'offline' : rows.length ? 'list' : 'empty';
    $('teamOffline').hidden = say !== 'offline'; $('teamEmpty').hidden = say === 'offline';
    const want = rows.map(p => p.peer + net.nameOf(p) + (party.invited[p.peer] ? 1 : 0) + p.presence.s).join('|') + party.lead; if (want === this.listed) return; this.listed = want;
    box.replaceChildren(...rows.map(p => {
      const row = document.createElement('li'), name = document.createElement('span'), b = document.createElement('button'), asked = party.leading && party.invited[p.peer], playing = p.presence.s === 'M';
      name.textContent = net.nameOf(p); b.type = 'button'; b.className = 'small'; b.textContent = playing ? 'In a match' : asked ? 'Invited' : 'Invite'; b.disabled = playing || !!asked;
      b.addEventListener('click', () => { if (!party.leading) party.leave(); party.invite(p.peer); this.refresh(); });
      row.append(name, b); return row;
    }));
  },
  /* Name tags that float over each head */
  tags() {
    { const o = radio.spot(), q = project(add(o.p, [0, .62, 0])), c = $('view'), el = $('radioTag'); el.style.transform = `translate(-50%,-50%) translate(${clamp((q.x + 1) / 2 * c.clientWidth, 40, c.clientWidth - 40).toFixed(1)}px,${((1 - q.y) / 2 * c.clientHeight).toFixed(1)}px)`; }
    const size = this.cards.length;
    for (let k = 0; k < 4; k++) {
      const el = $('tag' + k), s = this.cards[k]; if (!s || !s.at) { el.hidden = true; continue; }
      const w = this.cast.get(s.key), top = w ? add(w.p[CROWN], [0, k > 1 ? .36 : .22, 0]) : add(s.at, [0, 1.15, 0]), q = project(top), c = $('view');
      el.hidden = false; el.dataset.kind = s.kind; el.classList.toggle('ready', !!s.ready);
      put('tag' + k, 'text', s.kind === 'gap' ? '+' : s.you ? 'You' : s.name); el.setAttribute('aria-label', s.kind === 'human' ? (s.you ? 'You' : s.name) + (s.ready ? ', ready' : '') : 'Bring a friend');
      el.style.transform = `translate(-50%,${s.kind === 'gap' ? -50 : -100}%) translate(${((q.x + 1) / 2 * c.clientWidth).toFixed(1)}px,${Math.max((1 - q.y) / 2 * c.clientHeight, c.clientHeight < 480 ? 34 : 98).toFixed(1)}px)`;
    }
  },

  bind() {
    for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => { if (!party.leading) return; party.mode = b.dataset.mode; party.ready = false; party.publish(); this.refresh(); });
    $('fill').addEventListener('click', () => { if (!party.leading) return; party.fill = !party.fill; party.publish(); this.refresh(); });
    $('mix').addEventListener('click', () => { if (!party.leading) return; party.mix = !party.mix; try { localStorage.setItem('wobbers-mix', party.mix ? '1' : '0'); } catch { /* private window */ } if (!party.mix) party.stop(); party.publish(); this.refresh(); }); try { party.mix = localStorage.getItem('wobbers-mix') !== '0'; } catch { /* private window */ }
    $('ready').addEventListener('click', () => { startAudio(); if (app.mode !== 'lobby') return; party.ready = !party.ready; sound('click', null, 1, .6); party.publish(); this.refresh(); party.start(); });
    $('leave').addEventListener('click', () => { if (party.leading) party.close(); else party.leave(); this.refresh(); });
    for (let k = 0; k < 4; k++) $('tag' + k).addEventListener('click', () => { const s = this.cards[k]; if (!s) return; if (s.kind === 'human') return; this.team(true); });
    $('friends').addEventListener('click', () => this.team(true)); $('closeTeam').addEventListener('click', () => this.team(false));
    $('team').addEventListener('click', e => { if (e.target === $('team')) this.team(false); });
    $('join').addEventListener('click', () => { const p = this.asker; if (!p) return; startAudio(); party.dismiss(p); if (app.mode === 'title') this.open(); party.join(p.presence.l && p.presence.l !== p.peer ? p.presence.l : p.peer); this.refresh(); });
    $('nope').addEventListener('click', () => { if (this.asker) party.dismiss(this.asker); this.refresh(); });
    const n = $('name'); n.value = app.name;
    n.addEventListener('input', () => { app.name = cleanName(n.value) || app.name; try { localStorage.setItem('wobbly-name', app.name); } catch { /* private window */ } party.publish(); });
    n.addEventListener('blur', () => { n.value = app.name; }); n.addEventListener('keydown', e => { if (e.key === 'Enter') n.blur(); });
  },
  team(open) { $('team').hidden = !open; this.listed = null; if (open) { this.list(); $('closeTeam').focus({ preventScroll: true }); } }
};

/* 3, 2, 1, drop. */
function countIn(go) {
  party.goSeen = go.id; party.ready = true; lobby.team(false); show('count'); lobby.refresh();
  app.count = 3.2; app.go = go; for (const w of lobby.cast.values()) w.dance = 0; setTimeout(() => { if (!nav.first) loadNav(); if (!chart.picture) chart.build(); words.ready(); }, 400); // the slow bits, while everybody's watching the countdown
}
