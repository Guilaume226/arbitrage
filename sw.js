// PWA : aucun dossier, PDF, photo, jeton ou échange Supabase mis en cache.
'use strict';
const CACHE='char-arbitrage-public-v13';
const offline=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.add(offline)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('char-arbitrage-public-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.mode!=='navigate'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>caches.match(offline).then(page=>page||Response.error())));
});
