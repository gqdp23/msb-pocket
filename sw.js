'use strict';
const shellVersion=25;
const prefix='msb-github:'+self.registration.scope+':';
const name=prefix+shellVersion;
const url=path=>new URL(path,self.registration.scope).href;
const hashes={"./":"3dd6751399bb76cc0c3d7356daf25a17516d3fc04a6bbafd46360cc28c520fa9","./package.bin?v=25":"fa60e610f53ef87e362f940fd065f6724f4efa893ecb628bd5d4bebd8b02e723","./boot.js?v=25":"c4474e88762c524224315f3c92b43dba24fac4f0aa7564e0b8e1288c90933f44","./manifest.webmanifest":"3ee17bf79f88c8af5295ead7fefb9f0de7b4ff475170bae257201d17a0b7686f","./icon-180.png?v=25":"b90ab5ee69bdb81f72c9b5058cc5d6c6a7946e2b7d729fe4fc76dfc7b901889d","./icon-192.png?v=25":"880d2702d7a5ec72734f71513af30443dc0e165439db57fefd5a4c3c105ecf2c","./icon-512.png?v=25":"d25cc4f2d8619808f0e4b7f485295e6a3a4d9b67c2b33afceb8dd3e01c0592ce"};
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
