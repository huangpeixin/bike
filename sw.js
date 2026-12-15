const version='f4c109bf7f97867c'
const hashes={"index.html":"5a96f3dc3a591185c906c67f63b2b414710a9cb38ac621a29dec686c5dfda6df","album.bin":"60edd107d750f50ccebaebd9fbbba7abd973b80055f87e5e80e918ffa333498d","manifest.webmanifest":"d17da4399a0458e700b11b79cd4738d2bd0cc926c0b8b8e7ea9481fa96afda13","icon-180.png":"39cf2ebcd7078ad14eec785768d14e161fca068b81a3932d6b851a049bfd9292","icon-192.png":"6b1547a899be333c63a683dcb0804a63f1b7f5b237fcc0f9c794b2a54415fed5","icon-512.png":"63468a1b3f5b87d7350973b03d8445bf6bda9ac13567129e0ff4ee3642c209a0","icon-maskable.png":"544e49a39f61ac45ce342fa329679e7b063e303d204a25d6b6474b6b98c67546"}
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
