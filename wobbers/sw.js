// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-64d157d0', FILES = ["./", "./models.js?v=64d157d0", "./clothes.js?v=64d157d0", "./sounds.js?v=64d157d0", "./shaders.js?v=64d157d0", "./engine.js?v=64d157d0", "./maps.js?v=64d157d0", "./world.js?v=64d157d0", "./toys.js?v=64d157d0", "./arsenal.js?v=64d157d0", "./legend.js?v=64d157d0", "./funny.js?v=64d157d0", "./mood.js?v=64d157d0", "./music.js?v=64d157d0", "./perks.js?v=64d157d0", "./pack.js?v=64d157d0", "./souls.js?v=64d157d0", "./voice.js?v=64d157d0", "./ring.js?v=64d157d0", "./course.js?v=64d157d0", "./body.js?v=64d157d0", "./nav.js?v=64d157d0", "./wobbler.js?v=64d157d0", "./giant.js?v=64d157d0", "./climb.js?v=64d157d0", "./cars.js?v=64d157d0", "./whale.js?v=64d157d0", "./map.js?v=64d157d0", "./store.js?v=64d157d0", "./vr.js?v=64d157d0", "./net.js?v=64d157d0", "./lobby.js?v=64d157d0", "./player.js?v=64d157d0", "./match.js?v=64d157d0", "./game.js?v=64d157d0", "./app.js?v=64d157d0", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !u.pathname.endsWith('credits.html');
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
