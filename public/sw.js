const CACHE_NAME='wordsmith-shell-v1';
const SHELL_URLS=['/','/manifest.webmanifest','/icon.svg'];

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL_URLS)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('wordsmith-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(url.pathname.startsWith('/rest/v1/')||url.pathname.startsWith('/auth/v1/')||url.pathname.startsWith('/storage/v1/'))return;
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request);
    if(response&&response.ok){const cache=await caches.open(CACHE_NAME);await cache.put('/',response.clone());}
    return response;
   }catch{return (await caches.match('/'))||Response.error();}
  })());
  return;
 }
 if(url.pathname.startsWith('/assets/')||/\.(?:css|js|svg|woff2?)$/i.test(url.pathname)){
  event.respondWith((async()=>{
   const cached=await caches.match(request);
   if(cached)return cached;
   const response=await fetch(request);
   if(response&&response.ok){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone());}
   return response;
  })());
 }
});
