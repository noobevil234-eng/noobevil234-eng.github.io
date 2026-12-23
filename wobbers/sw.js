// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-641e5d27', FILES = ["./", "./models.js?v=641e5d27", "./clothes.js?v=641e5d27", "./sounds.js?v=641e5d27", "./shaders.js?v=641e5d27", "./engine.js?v=641e5d27", "./maps.js?v=641e5d27", "./world.js?v=641e5d27", "./toys.js?v=641e5d27", "./arsenal.js?v=641e5d27", "./legend.js?v=641e5d27", "./guns.js?v=641e5d27", "./funny.js?v=641e5d27", "./mood.js?v=641e5d27", "./music.js?v=641e5d27", "./perks.js?v=641e5d27", "./pack.js?v=641e5d27", "./souls.js?v=641e5d27", "./voice.js?v=641e5d27", "./ring.js?v=641e5d27", "./course.js?v=641e5d27", "./body.js?v=641e5d27", "./nav.js?v=641e5d27", "./wobbler.js?v=641e5d27", "./giant.js?v=641e5d27", "./climb.js?v=641e5d27", "./cars.js?v=641e5d27", "./whale.js?v=641e5d27", "./map.js?v=641e5d27", "./store.js?v=641e5d27", "./vr.js?v=641e5d27", "./net.js?v=641e5d27", "./lobby.js?v=641e5d27", "./player.js?v=641e5d27", "./match.js?v=641e5d27", "./rooms.js?v=641e5d27", "./game.js?v=641e5d27", "./app.js?v=641e5d27", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
