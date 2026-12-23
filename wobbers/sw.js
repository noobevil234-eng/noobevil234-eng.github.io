// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-c25998df', FILES = ["./", "./models.js?v=c25998df", "./clothes.js?v=c25998df", "./sounds.js?v=c25998df", "./shaders.js?v=c25998df", "./engine.js?v=c25998df", "./eyes.js?v=c25998df", "./maps.js?v=c25998df", "./world.js?v=c25998df", "./fine.js?v=c25998df", "./toys.js?v=c25998df", "./arsenal.js?v=c25998df", "./legend.js?v=c25998df", "./guns.js?v=c25998df", "./funny.js?v=c25998df", "./mood.js?v=c25998df", "./music.js?v=c25998df", "./perks.js?v=c25998df", "./pack.js?v=c25998df", "./souls.js?v=c25998df", "./voice.js?v=c25998df", "./ring.js?v=c25998df", "./course.js?v=c25998df", "./body.js?v=c25998df", "./nav.js?v=c25998df", "./wobbler.js?v=c25998df", "./giant.js?v=c25998df", "./climb.js?v=c25998df", "./cars.js?v=c25998df", "./whale.js?v=c25998df", "./craft.js?v=c25998df", "./scenery.js?v=c25998df", "./map.js?v=c25998df", "./store.js?v=c25998df", "./vr.js?v=c25998df", "./net.js?v=c25998df", "./lobby.js?v=c25998df", "./player.js?v=c25998df", "./match.js?v=c25998df", "./rooms.js?v=c25998df", "./game.js?v=c25998df", "./app.js?v=c25998df", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
