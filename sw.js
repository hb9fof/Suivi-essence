const CACHE="mon-suivi-carburant-v1.3.1";
const ASSETS=["./","./index.html","./style.css","./app.js","./cloud.js","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:"reload"}))).then(async()=>{const keys=await caches.keys();if(!keys.some(k=>k.startsWith("mon-suivi-carburant-v1." )&&k!==CACHE))await self.skipWaiting();}))));
self.addEventListener("message",e=>{if(e.data?.type==="SKIP_WAITING")e.waitUntil(self.skipWaiting());});
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("mon-suivi-carburant-")&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==self.location.origin)return; e.respondWith((async()=>{const c=await caches.open(CACHE);if(e.request.mode==="navigate")return (await c.match("./index.html"))||fetch(e.request);return (await c.match(e.request))||fetch(e.request);})());});
