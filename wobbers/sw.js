// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-536b71c5', FILES = ["./", "./models.js?v=536b71c5", "./clothes.js?v=536b71c5", "./sounds.js?v=536b71c5", "./shaders.js?v=536b71c5", "./engine.js?v=536b71c5", "./maps.js?v=536b71c5", "./world.js?v=536b71c5", "./toys.js?v=536b71c5", "./arsenal.js?v=536b71c5", "./legend.js?v=536b71c5", "./funny.js?v=536b71c5", "./mood.js?v=536b71c5", "./music.js?v=536b71c5", "./perks.js?v=536b71c5", "./pack.js?v=536b71c5", "./souls.js?v=536b71c5", "./voice.js?v=536b71c5", "./ring.js?v=536b71c5", "./course.js?v=536b71c5", "./body.js?v=536b71c5", "./nav.js?v=536b71c5", "./wobbler.js?v=536b71c5", "./giant.js?v=536b71c5", "./climb.js?v=536b71c5", "./cars.js?v=536b71c5", "./whale.js?v=536b71c5", "./map.js?v=536b71c5", "./store.js?v=536b71c5", "./vr.js?v=536b71c5", "./net.js?v=536b71c5", "./lobby.js?v=536b71c5", "./player.js?v=536b71c5", "./match.js?v=536b71c5", "./rooms.js?v=536b71c5", "./game.js?v=536b71c5", "./app.js?v=536b71c5", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
