'use strict';
/* Your account, for the website and the Quest app: log in with Meta and your coins, clothes, wins and bonks follow you to every device.
   Without one everything still works and is kept in this browser. */
const META_LOGIN = {"org": "1517045174827727", "login": "https://tvgebeumarjnwjvuffva.supabase.co/functions/v1/meta-login", "url": "https://tvgebeumarjnwjvuffva.supabase.co", "key": "sb_publishable_iRu43g7bCeuxvzPI2ac6eQ_ftaGT4PS", "back": "https://noobevil234-eng.github.io/meta/"};
const account = {
  on: false, who: null, busy: false, token: null, ends: 0, till: 0, note: '', timer: 0, book: { id: '', dirty: false, wins: 0, bonks: 0 },
  keep(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private window */ } }, get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  write() { this.keep('wobbly-account', JSON.stringify(this.book)); },
  async ask(path, { method = 'GET', body, headers = {}, open = false } = {}) {
    if (!open && Date.now() > this.ends) await this.renew();
    const r = await fetch(META_LOGIN.url + path, { method, headers: { apikey: META_LOGIN.key, 'Content-Type': 'application/json', ...(open ? {} : { Authorization: 'Bearer ' + this.token }), ...headers }, body: body && JSON.stringify(body) }), t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* no words */ }
    if (!r.ok) throw Object.assign(new Error((j && (j.message || j.msg)) || 'error ' + r.status), { status: r.status }); return j;
  },
  renew() { return this.renewing ||= (async () => { try { const s = await this.ask('/auth/v1/token?grant_type=refresh_token', { method: 'POST', open: true, body: { refresh_token: this.get('wobbly-sess') } }); this.keep('wobbly-sess', s.refresh_token); this.token = s.access_token; this.ends = Date.now() + (s.expires_in - 60) * 1000; this.uid = s.user.id; } finally { this.renewing = null; } })(); },

  /* Off to Meta's own page. It comes back to /meta/, which finishes the job. In the Quest app that all happens in the headset's browser, next to the game: then this page is still here, and keeps looking whether you're in. */
  async login() {
    if (!this.on || this.busy) return; if (this.who) return this.logout();
    const app_ = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || document.referrer.startsWith('android-app://') || typeof window.getDigitalGoodsService === 'function';
    this.keep('meta-ask', JSON.stringify({ game: 'wobbers', at: Date.now(), app: app_ })); if (vr.on) { try { await vr.session.end(); } catch { /* already out */ } }
    this.till = Date.now() + 15 * 60e3; this.note = 'Log in with Meta in the browser, then come back here'; this.paint(); location.href = 'https://auth.oculus.com/sso/?' + new URLSearchParams({ redirect_uri: META_LOGIN.back, organization_id: META_LOGIN.org });
  },
  /* Logged in somewhere else in the meantime? */
  look() { if (this.who || this.busy || !META_LOGIN.org || !this.get('wobbly-sess')) return; this.till = 0; this.on = true; this.note = ''; this.start(); },
  /* The button only shows once the login server has everything it needs from Meta. */
  async ready() {
    if (!META_LOGIN.org) return; this.on = this.get('meta-ready') === '1' || !!this.get('wobbly-sess'); if (this.on) this.paint();
    try { const j = await (await fetch(META_LOGIN.login)).json(), on = !!j.ready; this.keep('meta-ready', on ? '1' : null); if (on !== this.on && !this.who) { this.on = on; this.paint(); } } catch { /* no internet: then there's no logging in either */ }
  },
  async start() {
    this.ready(); try { const b = JSON.parse(this.get('wobbly-account') || 'null'); if (b) this.book = { id: String(b.id || ''), dirty: !!b.dirty, wins: b.wins | 0, bonks: b.bonks | 0 }; } catch { /* start fresh */ }
    if (!this.on || !this.get('wobbly-sess')) return this.paint(); this.busy = true; this.paint();
    try {
      await this.renew(); const [me] = await this.ask('/rest/v1/profiles?select=username,banned&id=eq.' + this.uid); if (!me) throw Object.assign(new Error('no player'), { status: 401 }); if (me.banned) { this.keep('wobbly-sess', null); this.note = 'This account is banned'; throw new Error('banned'); }
      await this.fetch(); this.who = me.username; app.name = me.username; $('name').value = me.username; $('name').readOnly = true; this.note = ''; party.publish();
    } catch (e) { if (e.status === 400 || e.status === 401) { this.keep('wobbly-sess', null); this.note = 'Log in again to load your save'; } else if (!this.note) { this.note = 'Can\'t reach your account. Playing from this device'; setTimeout(() => { if (!this.who && this.get('wobbly-sess')) { this.note = ''; this.start(); } }, 60000); } }
    this.busy = false; this.paint();
  },
  /* Your save and what this device has. New to the account: bring what you earned as a guest. Same player: whichever is newer. */
  async fetch() {
    const [row] = await this.ask('/rest/v1/wobbers_saves?select=coins,own,wear,wins,bonks&user_id=eq.' + this.uid), b = this.book, mine = b.id === this.uid, guest = !b.id;
    if (!(mine && b.dirty)) {
      if (!guest && !mine) this.fresh();
      if (row) { const before = guest ? { coins: store.coins, own: [...store.own] } : { coins: 0, own: [] }; this.put({ ...row, coins: Math.max(row.coins, before.coins), own: [...(Array.isArray(row.own) ? row.own : []), ...before.own] }); b.wins = row.wins + (guest ? b.wins : 0); b.bonks = row.bonks + (guest ? b.bonks : 0); }
    }
    b.id = this.uid; b.dirty = true; this.write(); await this.push();
  },
  put(d) { this.quiet = true; this.keep('wobbly-store', JSON.stringify({ coins: d.coins, own: d.own, wear: d.wear })); store.load(); this.quiet = false; this.shown(); },
  fresh() { this.quiet = true; store.coins = 120; store.own = []; store.wear = { hat: '', outfit: '', glider: '', paint: '' }; store.save(); this.quiet = false; Object.assign(this.book, { id: '', dirty: false, wins: 0, bonks: 0 }); this.write(); this.shown(); },
  shown() { put('coins', 'text', String(store.coins)); put('coinsStore', 'text', String(store.coins)); if (app.mode === 'store') store.draw(); },
  async push() { clearTimeout(this.timer); if (!this.book.dirty || this.book.id !== this.uid) return; const b = this.book; b.dirty = false; try { await this.ask('/rest/v1/wobbers_saves?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: this.uid, coins: store.coins, own: store.own, wear: store.wear, wins: b.wins, bonks: b.bonks, updated_at: new Date().toISOString() } }); this.write(); } catch (e) { b.dirty = true; this.write(); this.later(30000); throw e; } },
  later(ms = 1500) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push().catch(() => {}), ms); },
  changed() { if (this.quiet || !this.book.id) return; this.book.dirty = true; this.write(); if (this.who) this.later(); },
  async logout() {
    if (this.busy) return; this.busy = true; this.paint();
    try { this.book.dirty = true; await this.push(); } catch { this.busy = false; this.note = 'Couldn\'t save. Get online, then log out'; return this.paint(); }
    this.ask('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {}); this.keep('wobbly-sess', null); this.who = null; this.uid = null; this.token = null; this.ends = 0; this.fresh(); $('name').readOnly = false; this.busy = false; this.note = 'Logged out. Playing as a guest'; this.paint(); party.publish();
  },
  label() { return this.busy ? 'One moment…' : this.who ? 'Log out ' + this.who : 'Log in with Meta'; },
  paint() {
    const b = this.book; for (const el of document.querySelectorAll('.metaIn')) el.hidden = !this.on; $('metaWho').hidden = !this.on; if (!this.on) return; for (const el of document.querySelectorAll('.metaIn')) { el.textContent = this.label(); el.disabled = this.busy; }
    $('metaWho').className = this.note && !this.who ? '' : 'idle';
    $('metaWho').textContent = this.who ? `${b.wins} ${b.wins === 1 ? 'win' : 'wins'}, ${b.bonks} ${b.bonks === 1 ? 'bonk' : 'bonks'}` : this.note || 'Log in to keep your coins and clothes on every device.';
  }
};
{
  const save = store.save, pay = store.pay;
  store.save = function () { save.call(this); account.changed(); };
  store.pay = function (place, kills) { if (place === 1) account.book.wins++; account.book.bonks += kills; account.write(); const got = pay.call(this, place, kills); account.changed(); account.paint(); return got; };
  for (const el of document.querySelectorAll('.metaIn')) el.addEventListener('click', () => account.login());
  addEventListener('pagehide', () => { if (account.who && account.book.dirty) account.push().catch(() => {}); });
  addEventListener('storage', e => { if (e.key === 'wobbly-sess' && e.newValue) account.look(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) account.look(); }); addEventListener('focus', () => account.look()); setInterval(() => { if (account.till > Date.now()) account.look(); }, 2500);
  account.start();
}
