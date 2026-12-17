const CACHE='memoroll-shell-v1';
const ASSETS=[
  './','./index.html','./css/style.css',
  './js/app.js','./js/audio.js','./js/camera.js','./js/editor.js','./js/export.js','./js/frames.js',
  './manifest.webmanifest','./assets/icons/icon-192.png','./assets/icons/icon-512.png'
];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  // Only app/static network resources are cached. Local blob/data photo URLs never enter this handler.
  event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{
    if(res.ok && ['document','script','style','image','audio','manifest'].includes(req.destination)){
      const copy=res.clone(); caches.open(CACHE).then(cache=>cache.put(req,copy));
    }
    return res;
  })));
});
