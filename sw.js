const V='gota-d7b8926b81',AUDIO='gota-audio-d7b8926b81';
const CORE=['./','index.html','style.css','art.js','scenes.js','conj.js','data.js','pics.js','app.js','manifest.webmanifest','icon-180.png','icon-512.png'];
const PACKS=Array.from({length:11},(_,i)=>`audio-${i+1}.bin`);
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('gota-')&&x!==V&&x!==AUDIO).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='audio')e.waitUntil(caches.open(AUDIO).then(async c=>{for(const p of PACKS)if(!await c.match(p))await c.add(p).catch(()=>{})}))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const name=u.pathname.endsWith('.bin')?AUDIO:V;
 e.respondWith(caches.open(name).then(async c=>{const h=await c.match(e.request,{ignoreSearch:true});if(h)return h;try{const r=await fetch(e.request);if(r.status===200)c.put(e.request,r.clone());return r}catch(x){if(e.request.mode==='navigate')return c.match('index.html');throw x}}))});
