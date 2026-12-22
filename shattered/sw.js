// Keeps Shattered Static on the headset (and in the Chromebook app) so it plays with no internet.
// The page itself is always fetched fresh when online, past the browser's own cache too (so updates show up straight away);
// the saved copy is used only when there's no connection. Other files are served from the saved copy.
const CACHE='shattered-v98';
const FILES=['./','./index.html','./three.min.js','./manifest.webmanifest','./pc.webmanifest','./icon-192.png','./icon-512.png','./laugh.mp3','./scream.mp3','./ar_shot.mp3','./ar_burst.mp3','./ar_back.mp3','./ar_fwd.mp3','./ar_magin.mp3','./ar_magout.mp3','./twitch_scream.mp3','./sawman.mp3','./drowned.mp3','./weeper_cry.mp3','./weeper_scream.mp3','./alarm.mp3','./announce.mp3','./school_song.mp3','./posters/0.jpg','./posters/1.jpg','./posters/2.jpg','./posters/3.jpg','./posters/4.jpg','./posters/5.jpg','./posters/6.jpg','./posters/7.jpg','./posters/8.jpg','./posters/9.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).catch(()=>{}).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  const page=r.mode==='navigate'||/\/(index\.html)?$/.test(new URL(r.url).pathname);
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(page){try{const res=await fetch(r,{cache:'no-store'});if(res&&res.ok)c.put('./index.html',res.clone());return res;}catch(_){return (await c.match('./index.html'))||Response.error();}}
    const hit=await c.match(r,{ignoreSearch:true});if(hit)return hit;
    try{const res=await fetch(r);if(res&&res.ok)c.put(r,res.clone());return res;}catch(_){return Response.error();}}));});
