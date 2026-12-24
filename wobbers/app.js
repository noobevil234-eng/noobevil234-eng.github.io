'use strict';
/* Only for the website and the Quest app: saves the game for playing offline, fetches new versions, and in the app goes straight into VR. */
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* A headset keeps a game open for days. Friends can only play together with the same version, so whenever you're in the lobby this looks if there's a new one, and gets it when you're not in the middle of something. */
const updates = {
  mine: ((document.currentScript && document.currentScript.src || '').match(/v=([0-9a-f]+)/) || [])[1] || '', waiting: false, at: Date.now(),
  /* true: there's a newer one */
  async check() { this.at = Date.now(); if (!this.mine) return false; try { const v = (await (await fetch('version.json?' + Date.now(), { cache: 'no-store' })).json()).v; this.waiting = !!v && v !== this.mine; } catch { /* no internet */ } return this.waiting; },
  get free() { return !vr.on && ['title', 'lobby'].includes(app.mode) && rooms.stage === 'out' && !party.ready && ['team', 'dial', 'ask'].every(id => $(id).hidden) && document.activeElement !== $('name'); },
  async go(code = '') { try { if (sessionStorage.getItem('updated') === this.mine) return false; sessionStorage.setItem('updated', this.mine); } catch { /* private window */ } if (vr.on) { try { await vr.session.end(); } catch { /* already out */ } } location.replace(location.pathname + (code ? '?room=' + code : '')); return true; }, // (never twice for the same version, or it could go round in circles)
  async tend(now) { const t = Date.now() - this.at; if (!['title', 'lobby'].includes(app.mode)) return; if (now ? t > 20000 : t > 300000) await this.check(); if (this.waiting && this.free) this.go(); },
  /* Couldn't join because the versions are different: is it this one that's old? */
  async old(code) { if (await this.check()) { rooms.say('Getting the new version…'); if (await this.go(code)) return; } rooms.say('Your friend has an older version. They should close the game and open it again.'); }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => updates.tend(true), 400); }); setInterval(() => updates.tend(false), 15000);
{ const open = lobby.open; lobby.open = function () { open.call(this); setTimeout(() => updates.tend(true), 1500); }; }

{
  const quest = /OculusBrowser|Quest|Horizon/i.test(navigator.userAgent), inApp = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || document.referrer.startsWith('android-app://') || typeof window.getDigitalGoodsService === 'function';
  let left = 0; const leave = vr.leave; vr.leave = function () { left = Date.now(); leave.call(this); };
  const go = (n, was = left) => { if (vr.on || left !== was) return; if (document.body.dataset.mode !== 'loading' && !$('vr').hidden) { startAudio(); vr.enter(); } if (n < 12) setTimeout(() => go(n + 1, was), 2500); }; // (once you've left, it stops asking)
  if (quest && inApp) setTimeout(() => go(0), 1500); // it tries again until the headset lets it in; the button works as well
  // Back in the app after something else, like logging in with Meta in the browser: into VR again. (Not when you've just left VR yourself.)
  if (quest && inApp) document.addEventListener('visibilitychange', () => { if (!document.hidden && !vr.on && Date.now() - left > 8000 && ['title', 'lobby'].includes(app.mode)) setTimeout(() => go(11), 800); });
}
