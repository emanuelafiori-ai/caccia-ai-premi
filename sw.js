const CACHE='caccia-ai-premi-v31-share-pdf-online';
const ASSETS=['./','./index.html','./receipts.js','./free-plays.js','./contest-sheets.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./data/latest.json'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
 self.skipWaiting();
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('caccia-ai-premi-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 const u=new URL(event.request.url);
 if(u.pathname.endsWith('/data/latest.json')){
  event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>{
   if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));}
   return response;
  }).catch(async()=>{
   const cache=await caches.open(CACHE);return (await cache.match(event.request,{ignoreSearch:true}))||Response.error();
  }));
  return;
 }
 if(u.pathname.endsWith('/contest-sheets.js')){
  event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>{
   if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));}
   return response;
  }).catch(async()=>{
   const cache=await caches.open(CACHE);return (await cache.match(event.request,{ignoreSearch:true}))||Response.error();
  }));
  return;
 }
 if(event.request.mode==='navigate'||u.pathname.endsWith('/index.html')){
  event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>{
   if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put('./index.html',copy)));}
   return response;
  }).catch(async()=>{
   const cache=await caches.open(CACHE);return (await cache.match('./index.html'))||Response.error();
  }));
  return;
 }
 event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});