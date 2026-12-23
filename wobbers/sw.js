// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-d3f52a6b', FILES = ["./", "./models.js?v=d3f52a6b", "./clothes.js?v=d3f52a6b", "./sounds.js?v=d3f52a6b", "./shaders.js?v=d3f52a6b", "./engine.js?v=d3f52a6b", "./eyes.js?v=d3f52a6b", "./maps.js?v=d3f52a6b", "./world.js?v=d3f52a6b", "./fine.js?v=d3f52a6b", "./toys.js?v=d3f52a6b", "./arsenal.js?v=d3f52a6b", "./legend.js?v=d3f52a6b", "./guns.js?v=d3f52a6b", "./funny.js?v=d3f52a6b", "./mood.js?v=d3f52a6b", "./radio.js?v=d3f52a6b", "./perks.js?v=d3f52a6b", "./pack.js?v=d3f52a6b", "./souls.js?v=d3f52a6b", "./voice.js?v=d3f52a6b", "./ring.js?v=d3f52a6b", "./course.js?v=d3f52a6b", "./body.js?v=d3f52a6b", "./nav.js?v=d3f52a6b", "./wobbler.js?v=d3f52a6b", "./giant.js?v=d3f52a6b", "./climb.js?v=d3f52a6b", "./cars.js?v=d3f52a6b", "./whale.js?v=d3f52a6b", "./craft.js?v=d3f52a6b", "./scenery.js?v=d3f52a6b", "./map.js?v=d3f52a6b", "./store.js?v=d3f52a6b", "./vr.js?v=d3f52a6b", "./net.js?v=d3f52a6b", "./lobby.js?v=d3f52a6b", "./player.js?v=d3f52a6b", "./match.js?v=d3f52a6b", "./rooms.js?v=d3f52a6b", "./game.js?v=d3f52a6b", "./app.js?v=d3f52a6b", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
