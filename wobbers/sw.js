// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-8dcb614c', FILES = ["./", "./models.js?v=8dcb614c", "./clothes.js?v=8dcb614c", "./sounds.js?v=8dcb614c", "./shaders.js?v=8dcb614c", "./engine.js?v=8dcb614c", "./maps.js?v=8dcb614c", "./world.js?v=8dcb614c", "./fine.js?v=8dcb614c", "./toys.js?v=8dcb614c", "./arsenal.js?v=8dcb614c", "./legend.js?v=8dcb614c", "./guns.js?v=8dcb614c", "./funny.js?v=8dcb614c", "./mood.js?v=8dcb614c", "./music.js?v=8dcb614c", "./perks.js?v=8dcb614c", "./pack.js?v=8dcb614c", "./souls.js?v=8dcb614c", "./voice.js?v=8dcb614c", "./ring.js?v=8dcb614c", "./course.js?v=8dcb614c", "./body.js?v=8dcb614c", "./nav.js?v=8dcb614c", "./wobbler.js?v=8dcb614c", "./giant.js?v=8dcb614c", "./climb.js?v=8dcb614c", "./cars.js?v=8dcb614c", "./whale.js?v=8dcb614c", "./craft.js?v=8dcb614c", "./scenery.js?v=8dcb614c", "./map.js?v=8dcb614c", "./store.js?v=8dcb614c", "./vr.js?v=8dcb614c", "./net.js?v=8dcb614c", "./lobby.js?v=8dcb614c", "./player.js?v=8dcb614c", "./match.js?v=8dcb614c", "./rooms.js?v=8dcb614c", "./game.js?v=8dcb614c", "./app.js?v=8dcb614c", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
