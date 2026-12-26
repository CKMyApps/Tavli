const CACHE='tavli-web-015-pwa-id';
const files=['./','index.html','style.css?v=014','app.mjs?v=015','engine.mjs','config.mjs?v=014','online-room.mjs?v=014','manifest.webmanifest','assets/background.jpg','assets/icon.png','assets/icon-192.png','assets/icon-512.png','assets/icon-180.png','assets/favicon.ico','assets/donate-qr.png'];
const shell=new Set(files.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('tavli-web-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url),scope=new URL(self.registration.scope);
  if(u.origin!==scope.origin||u.pathname.includes('/api/'))return;
  if(e.request.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html')){
    e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match(new URL('index.html',scope)))));return;
  }
  if(shell.has(u.href))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)));
});
