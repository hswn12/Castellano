// Incrémentez V à chaque changement de code pour forcer la mise à jour du cache.
const V='es-v9',F=['./','index.html','style.css','app.js','data/vocab.json','manifest.webmanifest','icons/madrid-180.png','icons/madrid-192.png','icons/madrid-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))));self.clients.claim()});
// Cache d'abord (hors ligne), mise à jour en arrière-plan (visible au lancement suivant).
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(caches.open(V).then(async c=>{
    const m=await c.match(e.request,{ignoreSearch:true});
    const n=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>m);
    return m||n;
  }));
});
