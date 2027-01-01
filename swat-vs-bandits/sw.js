// Keeps the game on the headset so it also opens with no internet (against the computer).
// The page and the game code are fetched fresh when online, so updates show up straight away; models, pictures and
// sounds come from the saved copy. When one of those changes it gets a new name, and the number below goes up.
const CACHE = 'swat-v46';
const CODE = ['./', './index.html', './manifest.webmanifest', ...['main', 'look', 'world', 'avatar', 'items', 'fx', 'audio', 'net', 'rig', 'actors', 'bots', 'match', 'player', 'swat', 'strike', 'lobby', 'letters', 'hall', 'choices', 'places', 'loot', 'orders', 'ear', 'hear', 'mic', 'grips', 'gamemode', 'sites', 'sides', 'vip', 'hostage', 'extraction', 'rescue', 'duties', 'fence', 'hud', 'kit', 'lift', 'ladder', 'knife', 'needle', 'doors', 'pieces', 'ttt', 'bands', 'carbine', 'things', 'rhf', 'prefs', 'menu', 'profile', 'tapes', 'staff', 'staffpad', 'staffmenu', 'looks', 'puke', 'goo', 'esp'].map(n => './game/' + n + '.js')];
const HEAVY = ['./lib/three.module.js', './lib/ps.js', './lib/ps.wasm', './assets/voice_2.bin', '../peerjs.min.js', './icon-192.png', './icon-512.png', ...['city_5.glb', 'hall_2.glb', 'hall.json', 'gear_2.glb', 'swat_gear.glb', 'swat_urban.glb', 'swat_woodland.glb', 'swat_visor.glb', 'bandit.glb', 'bandit_2.glb', 'vip.glb', 'hostage_3.glb', 'duty.glb', 'rescue.glb', 'knife.glb', 'hunt_2.glb', 'killer_2.glb', 'bandit_3.glb', 'bandit_4.glb', 'fx_2.png', 'level_5.json', 'subway.glb', 'subway_3.json', 'office.glb', 'office_3.json', 'sounds_2.bin', 'sounds_cuffs.bin', 'sounds_modes.bin', 'sounds_knife.bin', 'sounds_lift.bin', 'sounds_hunt_2.bin', 'needle.glb', 'sounds_needle.bin'].map(n => './assets/' + n)];
// A file in assets/ or lib/ never changes under the same name, so an update only has to fetch the new ones and copies the others from the last version
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(async c => { const need = []; for (const u of HEAVY) { const r = await caches.match(u); if (r) await c.put(u, r); else need.push(u); } await c.addAll([...CODE, ...need]); }).catch(() => { }).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('swat-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const fresh = r.mode === 'navigate' || /\/(index\.html)?$|\.webmanifest$|\/game\/[a-z]+\.js$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    const old = () => c.match(r, { ignoreSearch: true }); if (!fresh) { const hit = await old(); if (hit) return hit; }
    try { const res = await fetch(r, fresh ? { cache: 'no-store' } : undefined); if (res && res.ok) c.put(r.mode === 'navigate' ? './index.html' : r, res.clone()); return res; } catch (_) { return (await old()) || (r.mode === 'navigate' && await c.match('./index.html')) || Response.error(); }
  }));
});
