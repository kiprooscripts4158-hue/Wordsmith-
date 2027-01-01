const CACHE_NAME='wordsmith-shell-v13';
const SHELL_URLS=['/','/manifest.webmanifest','/icon.svg','/WORDSMITH%20App%20Icon.png'];

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  // The HTML shell is essential. Keep the previous worker active if it cannot be fetched.
  const shell=await fetch('/',{cache:'reload'});
  if(!shell.ok)throw new Error('The new WORDSMITH shell could not be verified.');
  await cache.put('/',shell.clone());
  // Optional shell resources must not block an otherwise healthy app update.
  await Promise.allSettled(['/manifest.webmanifest','/icon.svg','/WORDSMITH%20App%20Icon.png'].map(async url=>{
   const response=await fetch(url,{cache:'reload'});
   if(response.ok)await cache.put(url,response);
  }));
  const html=await shell.text();
  const assets=[...html.matchAll(/(?:src|href)="([^"]*assets[^"]*)"/g)].map(match=>match[1]);
  await Promise.allSettled(assets.map(async asset=>{
   const fresh=await fetch(asset,{cache:'reload'});
   if(fresh.ok)await cache.put(asset,fresh);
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
    if(response&&response.ok)return response;
    if(response&&response.status<500)return response;
    return (await caches.match('/'))||response||Response.error();
   }catch{
    return (await caches.match('/'))||Response.error();
   }
  })());
  return;
 }

 if(url.pathname.startsWith('/assets/')){
  // Vite production assets are content-hashed: an exact URL is immutable.
  // Serve the cached bundle immediately; a new deployment gets a new URL.
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_NAME);
   const cached=await cache.match(request);
   if(cached)return cached;
   const response=await fetch(request);
   if(response&&response.ok)await cache.put(request,response.clone());
   return response;
  })());
  return;
 }

 if(/\.(?:css|js|svg|woff2?)$/i.test(url.pathname)){
  // Non-hashed public assets stay network-first so changed files are not pinned.
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:'no-cache'});
    if(response&&response.ok){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone());}
    if(response&&response.ok)return response;
    if(response&&response.status<500)return response;
    return (await caches.match(request))||response||Response.error();
   }catch{return (await caches.match(request))||Response.error();}
  })());
 }
});

self.addEventListener('push',event=>{
 let payload={};
 try{payload=event.data?event.data.json():{};}catch{payload={body:event.data?.text()||''};}
 const title=payload.title||'WORDSMITH';
 const options={
  body:payload.body||'You have an update from WORDSMITH.',
  icon:payload.icon||'/icon.svg',
  badge:payload.badge||'/icon.svg',
  image:payload.image||undefined,
  tag:payload.tag||undefined,
  data:{url:payload.url||'/'},
  renotify:Boolean(payload.tag),
  silent:false,
  vibrate:[100,50,100]
 };
 event.waitUntil(self.registration.showNotification(title,options));
});

self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const raw=event.notification.data?.url||'/';
 let target='/';
 try{const parsed=new URL(raw,self.location.origin);if(parsed.origin===self.location.origin)target=parsed.pathname+parsed.search+parsed.hash;}catch{/* Ignore malformed notification destinations. */}
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{
  const existing=windows.find(client=>new URL(client.url).origin===self.location.origin);
  if(existing){await existing.navigate(target);return existing.focus();}
  return self.clients.openWindow(target);
 }));
});
