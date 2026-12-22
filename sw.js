'use strict';
const shellVersion=21;
const prefix='msb-github:'+self.registration.scope+':';
const name=prefix+shellVersion;
const url=path=>new URL(path,self.registration.scope).href;
const hashes={"./":"c3c51d054d296db10b29541cb8631929d5f5eff116489ca0385d75cb944c8a51","./package.bin?v=21":"5ecc334d8edc775a9a743ab31cc9c3c9f21f92163e4ee8b396448c2c76af8651","./boot.js?v=21":"d62b61593a001682ce1bb4d6aa332b4eda13ce784b767f736c1748b5b0e7688c","./manifest.webmanifest":"89c44fb69cc71ff02392304a1eda9628bee913ee907d4cd8096a6ff1503bdd8c","./icon-180.png":"40eed3e33f13a82db86ed7b97dff161d30f17c986f3d5ae1568a60e542bde664","./icon-192.png":"2456d0ddf810de57d884408ca436a303f430e36eec1fc11831f427e3a7b51a7c","./icon-512.png":"6ab03dcb10f27d7dd126d03973587228bc89b9f55053984261dc690eb480fae4"};
const assets=Object.keys(hashes);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(new URL(self.registration.scope).pathname==='/')throw Error('Use a project subdirectory');
 const cache=await caches.open(name);
 await Promise.all(assets.map(async path=>{
  const source=new URL(url(path));
  source.searchParams.set('build',shellVersion);
  const r=await fetch(source,{cache:'no-store',redirect:'error'});
  if(!r.ok||r.type!=='basic')throw Error('Asset unavailable');
  const bytes=await r.clone().arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==hashes[path])throw Error('Release not ready');
  await cache.put(url(path),r)
 }));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);
 for(const client of await self.clients.matchAll({type:'window'}))if(client.url.startsWith(self.registration.scope))client.postMessage({shellVersion})
})()));
self.addEventListener('message',e=>{
 if(e.data==='version')e.source?.postMessage({shellVersion});
 if(e.data==='ready'&&e.ports[0])e.waitUntil((async()=>{
  const store=await caches.open(name);
  e.ports[0].postMessage((await Promise.all(assets.map(path=>store.match(url(path),{ignoreVary:true})))).every(Boolean))
 })())
});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const href=e.request.url===url('index.html')?url('./'):e.request.url;
 if(!assets.some(path=>url(path)===href))return;
 e.respondWith(caches.open(name).then(c=>c.match(href,{ignoreVary:true})).then(x=>x||fetch(e.request)))
});
