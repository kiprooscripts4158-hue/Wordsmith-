const CACHE_NAME='wordsmith-shell-v7';
const SHELL_URLS=['/','/manifest.webmanifest','/icon.svg','/WORDSMITH%20App%20Icon.png'];

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  for(const url of SHELL_URLS){
   const response=await fetch(url,{cache:'reload'});
   if(!response.ok)throw new Error('Could not refresh the application shell: '+url);
   await cache.put(url,response);
  }
  const response=await fetch('/',{cache:'reload'});
  const html=await response.text();
  const assets=[...html.matchAll(/(?:src|href)="([^"]*assets[^"]*)"/g)].map(match=>match[1]);
  await Promise.all(assets.map(async asset=>{
   const fresh=await fetch(asset,{cache:'reload'});
   if(!fresh.ok)throw new Error('Could not refresh application asset: '+asset);
   await cache.put(asset,fresh);
  }));
  await self.skipWaiting();
 })());
});

self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys()
  .then(keys=>Promise.all(keys.filter(key=>key.startsWith('wordsmith-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key))))
  .then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 // Never cache authentication, database, or uploaded-file API responses.
 if(url.pathname.startsWith('/rest/v1/')||url.pathname.startsWith('/auth/v1/')||url.pathname.startsWith('/storage/v1/'))return;

 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:'no-cache'});
    if(response&&response.ok){
     const cache=await caches.open(CACHE_NAME);
     await cache.put('/',response.clone());
    }
    return response;
   }catch{
    return (await caches.match('/'))||Response.error();
   }
  })());
  return;
 }

 if(url.pathname.startsWith('/assets/')||/\.(?:css|js|svg|woff2?)$/i.test(url.pathname)){
  // Network first: a stale cached JavaScript bundle must never hide a production fix.
  // Keep a cached copy only as an offline fallback.
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:'no-cache'});
    if(response&&response.ok){
     const cache=await caches.open(CACHE_NAME);
     await cache.put(request,response.clone());
    }
    return response;
   }catch{
    return (await caches.match(request))||Response.error();
   }
  })());
 }
});
