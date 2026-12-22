'use strict';
/* Only for the website and the Quest app: saves the game for playing offline, and in the app goes straight into VR. */
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
{
  const quest = /OculusBrowser|Quest|Horizon/i.test(navigator.userAgent), inApp = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || document.referrer.startsWith('android-app://') || typeof window.getDigitalGoodsService === 'function';
  const go = n => { if (vr.on) return; if (document.body.dataset.mode !== 'loading' && !$('vr').hidden) { startAudio(); vr.enter(); } if (n < 12) setTimeout(() => go(n + 1), 2500); };
  if (quest && inApp) setTimeout(() => go(0), 1500); // it tries again until the headset lets it in; the button works as well
}
