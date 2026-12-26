// Keeps the Teapot map on the headset so it plays with no internet. The page is fetched fresh when online
// (so updates show up straight away); the saved copy is used only when there's no connection.
const CACHE='teapot-v28';
const FILES=['./','./casino/cards.webp','./casino/chips.webp','./casino/floor.webp','./casino/meme1.webp','./casino/meme2.webp','./casino/meme3.webp','./casino/meme4.webp','./casino/sky.webp','./casino/pieces.webp','./computer.png','./boot/boot.mp3','./boot/meat.webp','./boot/screen.png','./dice/die1.png','./hell/flash1.webp','./hell/veins.webp','./hell/flesh-anim.webp','./hell/sky.webp','./hell/monster.png','./hell/monster.mp3','./hell/hand-anim.webp','./hell/hands.mp3','./hell/flash2.webp','./hell/flash3.webp','./hell/flash4.webp','./hell/pit.webp','./hell/quiet.webp','./event/scare.webp','./dice/die2.png','./hands/gestures.png','./hands/hand1.webp','./hands/hand2.webp','./hands/talk1.png','./hands/talk2.png','./hands/talk3.png','./icon-192.png','./icon-512.png','./index.html','./lib/addons/geometries/TeapotGeometry.js','./lib/addons/objects/Reflector.js','./lib/three.module.js','./manifest.webmanifest','./mimic/eyes.webp','./mimic/face.webp','./mimic/scream.mp3','./music1.mp3','./music3.mp3','./net.js','./popups/p1.jpg','./popups/p2.jpg','./popups/p3.jpg','./popups/p4.jpg','./popups/p5.jpg','./skulls.jpg','./trees/tree1.png','./trees/tree2.png','./trees/tree3.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).catch(()=>{}).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  const page=r.mode==='navigate'||/\/(index\.html)?$/.test(new URL(r.url).pathname);
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(page){try{const res=await fetch(r,{cache:'no-store'});if(res&&res.ok)c.put('./index.html',res.clone());return res;}catch(_){return (await c.match('./index.html'))||Response.error();}}
    const hit=await c.match(r,{ignoreSearch:true});if(hit)return hit;
    try{const res=await fetch(r);if(res&&res.ok)c.put(r,res.clone());return res;}catch(_){return Response.error();}}));});
