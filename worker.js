const root=self.registration.scope
const prefix=`bike:${root}:`
const core=prefix+'core:'+version
const media=prefix+'media'
const album='album.bin?v='+hashes['album.bin'].slice(0,12)
const home=new URL('./',root).href
const mediaLimit=240

async function installFile(cache,file){
  const key=file==='index.html'?home:new URL(file==='album.bin'?album:file,root).href
  const response=await fetch(file==='album.bin'?key:`${key}?install=${version}`)
  if(!response.ok)throw Error(`资源不可用 ${file}`)
  const bytes=await response.clone().arrayBuffer()
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const hex=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('')
  if(hex!==hashes[file])throw Error(`资源校验失败 ${file}`)
  await cache.put(key,response)
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(core)
    await Promise.all(Object.keys(hashes).map(file=>installFile(cache,file)))
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const old=(await caches.keys()).filter(key=>key.startsWith(prefix+'core:')&&key!==core)
    await Promise.all(old.map(key=>caches.delete(key)))
    await self.clients.claim()
  })())
})

function isMedia(url){
  if(url.startsWith(root)&&/^overview\/.+\.webp(?:\?|$)/i.test(url.slice(root.length)))return true
  return url.startsWith(root)&&/^(?:(?:small|badges|photos|covers|archive|china|angles)\/.+\.(?:webp|png|jpe?g|gif|svg|avif)|data\/\d+\.js|viewer\.bundle\.js)(?:\?|$)/i.test(url.slice(root.length))
}
let writes=Promise.resolve()
function store(cache,request,response){
  if(!response.ok||response.status!==200||response.headers.get('Content-Length')==='0')return
  const copy=response.clone()
  writes=writes.then(async()=>{
    if(!(await copy.clone().arrayBuffer()).byteLength)return
    await cache.put(request,copy)
    const keys=await cache.keys()
    if(keys.length>mediaLimit)await Promise.all(keys.slice(0,keys.length-mediaLimit).map(key=>cache.delete(key)))
  }).catch(error=>console.warn('图片或参数未缓存',error))
  return writes
}
async function readMedia(request,keepAlive){
  const cache=await caches.open(media).catch(()=>null)
  if(!cache)return fetch(request)
  const saved=await cache.match(request)
  if(saved)return saved
  const response=await fetch(request)
  keepAlive(store(cache,request,response))
  return response
}
self.addEventListener('message',event=>{
  const urls=event.data?.visited
  if(!Array.isArray(urls))return
  event.waitUntil((async()=>{
    const cache=await caches.open(media)
    for(const url of urls.slice(-60)){
      if(typeof url!=='string'||!isMedia(url)||await cache.match(url))continue
      const response=await fetch(url,{mode:'same-origin',cache:'only-if-cached'}).catch(()=>null)
      if(response?.ok)await store(cache,url,response)
    }
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||request.headers.has('range'))return
  const url=new URL(request.url)
  if(isMedia(url.href)||url.origin==='https://wsrv.nl'&&request.mode==='cors'&&request.destination==='image'){
    let writing
    const response=readMedia(request,work=>{writing=work})
    event.waitUntil(response.then(()=>writing,()=>{}))
    event.respondWith(response)
    return
  }
  if(!url.href.startsWith(root))return
  const file=url.pathname.slice(new URL(root).pathname.length)
  const page=request.mode==='navigate'&&(!file||file==='index.html')
  if(!page&&!(file in hashes))return
  event.respondWith((async()=>{
    const cache=await caches.open(core)
    const saved=await cache.match(page?home:request,{ignoreSearch:file!=='album.bin'})
    if(!saved)return fetch(request)
    if(page&&(url.searchParams.has('v')||request.cache==='reload')){
      try{
        const response=await fetch(request)
        if(response.ok&&response.headers.get('Content-Length')!=='0')return response
      }catch{}
    }
    return saved
  })())
})
