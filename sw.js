const C='premier-tour-2',F=['./','index.html','app.js','manifest.webmanifest','data/app.json','data/demo.json','icons/192.png','icons/180.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.allSettled(F.map(f=>c.add(f)))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('premier-tour-')&&x!=C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Réseau d'abord, copie locale si hors connexion
self.addEventListener('fetch',e=>{if(e.request.method!='GET')return;e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type=='opaque'){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||(e.request.mode=='navigate'?caches.match('index.html'):Response.error())))});
