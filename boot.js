'use strict';
(async()=>{
 const $=s=>document.getElementById(s);
 const version=20, expected='83d3244c1dc8f269bfbefa701e0962942cf7dbcb5f34c596c191e6096c4cbd93';
 const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 if(ios&&!standalone){$('install').hidden=false;$('start').hidden=true;return}
 const fail=text=>{$('heading').textContent='Не удалось запустить';$('msg').textContent=text;$('retry').hidden=false};
 $('retry').onclick=()=>location.reload();
 try{
  if(!isSecureContext||!crypto.subtle||!window.indexedDB)throw Error();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
  const result=await fetch('./package.bin?v='+version,{cache:'no-store',redirect:'error'});
  if(!result.ok)throw Error();
  const data=new Uint8Array(await result.arrayBuffer());
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==expected){fail('Сборка ещё обновляется. Повтори через минуту.');return}
  const db=await new Promise((ok,no)=>{
   const q=indexedDB.open('msb-activation-v1',1);
   q.onupgradeneeded=()=>q.result.createObjectStore('local');
   q.onsuccess=()=>ok(q.result);q.onerror=q.onblocked=()=>no(Error())
  });
  const access=k=>new Promise((resolve,reject)=>{
   const tx=db.transaction('local',k?'readwrite':'readonly'),store=tx.objectStore('local');
   const record=k?store.put(k,'key'):store.get('key');
   tx.oncomplete=()=>resolve(record.result);tx.onabort=()=>reject(Error())
  });
  const decrypt=async k=>{
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:new TextEncoder().encode('MSB release '+version)},k,data.slice(12));
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  };
  const show=pkg=>{
   db.close();
   $('welcome').textContent=pkg.style;
   document.body.innerHTML=pkg.body;
   const el=document.createElement('script'),url=URL.createObjectURL(new Blob([pkg.code],{type:'text/javascript'}));
   el.src=url;el.onload=()=>URL.revokeObjectURL(url);
   el.onerror=()=>{URL.revokeObjectURL(url);$('gate').textContent='Ошибка запуска. Закрой и открой приложение заново.'};
   document.body.append(el)
  };
  const saved=await access();
  if(saved){
   try{show(await decrypt(saved));return}
   catch{fail('Эта версия не открылась. Не удаляй приложение. Проверь обновление позже.');return}
  }
  $('heading').textContent='Первая установка';$('activation').hidden=false;
  $('activation').onsubmit=async e=>{
   e.preventDefault();
   const field=$('code'),btn=e.target.querySelector('button');
   if(btn.disabled)return;
   const raw=field.value.replace(/[\s-]/g,'');
   if(!/^[a-f0-9]{32}$/i.test(raw)){$('msg').textContent='Нужно 32 символа. Допустимы цифры и буквы A–F.';return}
   btn.disabled=true;$('msg').textContent='';
   const bytes=Uint8Array.from(raw.match(/../g),v=>parseInt(v,16));
   try{
    const k=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
    const pkg=await decrypt(k);
    await access(k);field.value='';show(pkg)
   }catch(err){
    $('msg').textContent=err.name==='OperationError'?'Ключ не подошёл. Сверь символы с файлом.':'Не удалось сохранить ключ. Проверь свободное место и доступ к хранилищу.';
    btn.disabled=false
   }finally{bytes.fill(0)}
  }
 }catch{fail('Проверь интернет и доступ к хранилищу. При первой установке нужна сеть.')}
})();
