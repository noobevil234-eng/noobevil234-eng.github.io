// Keeps Wobbers VR on the headset so it plays with no internet. The page itself is always fetched fresh when there is a connection.
// Every script's address has a version in it, so a new version of the page never gets an old script.
const CACHE = 'wobbers-06332019', FILES = ["./", "./models.js?v=06332019", "./clothes.js?v=06332019", "./sounds.js?v=06332019", "./shaders.js?v=06332019", "./engine.js?v=06332019", "./eyes.js?v=06332019", "./maps.js?v=06332019", "./world.js?v=06332019", "./fine.js?v=06332019", "./toys.js?v=06332019", "./arsenal.js?v=06332019", "./legend.js?v=06332019", "./guns.js?v=06332019", "./funny.js?v=06332019", "./mood.js?v=06332019", "./music.js?v=06332019", "./perks.js?v=06332019", "./pack.js?v=06332019", "./souls.js?v=06332019", "./voice.js?v=06332019", "./ring.js?v=06332019", "./course.js?v=06332019", "./body.js?v=06332019", "./nav.js?v=06332019", "./wobbler.js?v=06332019", "./giant.js?v=06332019", "./climb.js?v=06332019", "./cars.js?v=06332019", "./whale.js?v=06332019", "./craft.js?v=06332019", "./scenery.js?v=06332019", "./map.js?v=06332019", "./store.js?v=06332019", "./vr.js?v=06332019", "./net.js?v=06332019", "./lobby.js?v=06332019", "./player.js?v=06332019", "./match.js?v=06332019", "./rooms.js?v=06332019", "./game.js?v=06332019", "./app.js?v=06332019", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./credits.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wobbers-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return; const page = r.mode === 'navigate' && !/(credits|check)\.html$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) { try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) c.put('./', res.clone()); return res; } catch { return await c.match('./') || Response.error(); } }
    const hit = await c.match(r); if (hit) return hit; try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return Response.error(); }
  }));
});
