// Local assets only. Visiting once prepares the workspace for offline practice.
const CACHE='abacasm-v1';
const ASSETS=['./','./index.html','./css/style.css','./js/app.js','./js/ui.js','./js/core.js','./js/storage.js','./js/abacus.js','./js/clock.js','./js/session.js','./js/lessons.js','./js/charts.js','./assets/logo/logo.png','./assets/fonts/Lexend.ttf','./assets/fonts/Fraunces.ttf'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok&&ASSETS.some(p=>new URL(p,self.registration.scope).href===e.request.url)){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request).then(c=>c||Response.error())));});
