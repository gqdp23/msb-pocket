'use strict';
const shellVersion=19;
const prefix='msb-github:'+self.registration.scope+':';
const name=prefix+shellVersion;
const url=path=>new URL(path,self.registration.scope).href;
const hashes={"./":"5b9c4240d0b8a35b0f89b39cd8866990098f31b3abfd48fa03024550c128f661","./package.bin?v=19":"85ed0e704d45c089e9281d60b384a9942a98206c9a0574fefe20892ed5cf8d18","./boot.js?v=19":"f3dffd6d3c414e987a369c6224cae5ef69c3ec768881624b5c294f88ee2186ed","./manifest.webmanifest":"89c44fb69cc71ff02392304a1eda9628bee913ee907d4cd8096a6ff1503bdd8c","./icon-180.png":"40eed3e33f13a82db86ed7b97dff161d30f17c986f3d5ae1568a60e542bde664","./icon-192.png":"2456d0ddf810de57d884408ca436a303f430e36eec1fc11831f427e3a7b51a7c","./icon-512.png":"6ab03dcb10f27d7dd126d03973587228bc89b9f55053984261dc690eb480fae4"};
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
