// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-164aaf2e', FILES = ["./", "./models.js?v=164aaf2e", "./clothes.js?v=164aaf2e", "./sounds.js?v=164aaf2e", "./shaders.js?v=164aaf2e", "./engine.js?v=164aaf2e", "./maps.js?v=164aaf2e", "./world.js?v=164aaf2e", "./fine.js?v=164aaf2e", "./toys.js?v=164aaf2e", "./arsenal.js?v=164aaf2e", "./legend.js?v=164aaf2e", "./guns.js?v=164aaf2e", "./funny.js?v=164aaf2e", "./mood.js?v=164aaf2e", "./music.js?v=164aaf2e", "./perks.js?v=164aaf2e", "./pack.js?v=164aaf2e", "./souls.js?v=164aaf2e", "./voice.js?v=164aaf2e", "./ring.js?v=164aaf2e", "./course.js?v=164aaf2e", "./body.js?v=164aaf2e", "./nav.js?v=164aaf2e", "./wobbler.js?v=164aaf2e", "./giant.js?v=164aaf2e", "./climb.js?v=164aaf2e", "./cars.js?v=164aaf2e", "./whale.js?v=164aaf2e", "./craft.js?v=164aaf2e", "./scenery.js?v=164aaf2e", "./map.js?v=164aaf2e", "./store.js?v=164aaf2e", "./vr.js?v=164aaf2e", "./net.js?v=164aaf2e", "./lobby.js?v=164aaf2e", "./player.js?v=164aaf2e", "./match.js?v=164aaf2e", "./rooms.js?v=164aaf2e", "./game.js?v=164aaf2e", "./app.js?v=164aaf2e", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
