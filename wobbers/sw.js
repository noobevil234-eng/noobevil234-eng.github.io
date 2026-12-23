// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-f03d9c30', FILES = ["./", "./models.js?v=f03d9c30", "./clothes.js?v=f03d9c30", "./sounds.js?v=f03d9c30", "./shaders.js?v=f03d9c30", "./engine.js?v=f03d9c30", "./maps.js?v=f03d9c30", "./world.js?v=f03d9c30", "./fine.js?v=f03d9c30", "./toys.js?v=f03d9c30", "./arsenal.js?v=f03d9c30", "./legend.js?v=f03d9c30", "./guns.js?v=f03d9c30", "./funny.js?v=f03d9c30", "./mood.js?v=f03d9c30", "./music.js?v=f03d9c30", "./perks.js?v=f03d9c30", "./pack.js?v=f03d9c30", "./souls.js?v=f03d9c30", "./voice.js?v=f03d9c30", "./ring.js?v=f03d9c30", "./course.js?v=f03d9c30", "./body.js?v=f03d9c30", "./nav.js?v=f03d9c30", "./wobbler.js?v=f03d9c30", "./giant.js?v=f03d9c30", "./climb.js?v=f03d9c30", "./cars.js?v=f03d9c30", "./whale.js?v=f03d9c30", "./craft.js?v=f03d9c30", "./scenery.js?v=f03d9c30", "./map.js?v=f03d9c30", "./store.js?v=f03d9c30", "./vr.js?v=f03d9c30", "./net.js?v=f03d9c30", "./lobby.js?v=f03d9c30", "./player.js?v=f03d9c30", "./match.js?v=f03d9c30", "./rooms.js?v=f03d9c30", "./game.js?v=f03d9c30", "./app.js?v=f03d9c30", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
