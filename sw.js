const version='5f3881e4ff7cf215'
const hashes={"index.html":"76ba8a0eac883d85e4f9b4ea7e516a9b25066b6ed44865db983e6483b9e998ff","album.bin":"ff3ce640f807f11af387cdbfe10e15716e853a3ba6aa10930e830d46821b30c2","manifest.webmanifest":"d17da4399a0458e700b11b79cd4738d2bd0cc926c0b8b8e7ea9481fa96afda13","icon-180.png":"39cf2ebcd7078ad14eec785768d14e161fca068b81a3932d6b851a049bfd9292","icon-192.png":"6b1547a899be333c63a683dcb0804a63f1b7f5b237fcc0f9c794b2a54415fed5","icon-512.png":"63468a1b3f5b87d7350973b03d8445bf6bda9ac13567129e0ff4ee3642c209a0","icon-maskable.png":"544e49a39f61ac45ce342fa329679e7b063e303d204a25d6b6474b6b98c67546","overview/60996.webp":"5ba36cd07eca296eb42d5bc37cff5b4541298445d784c043768c6c9348c750f0","overview/5122.webp":"35aa05b6985b9d2060db88516d678f508ccaa6cbfc6e0a52508cf1ca505c6e17","overview/67030.webp":"cba27542598908dee8db0ddf2ac431b1f3d679f18e0142cc3cafc715142029fb","overview/12367.webp":"952046a6e20ebe7ab6ebb4f3a6afb54ffd6afe8ae24d2abdf2ac469749067e08","overview/10431.webp":"5fb59dcf31ef98f7003e813d26a22175e4e6a9f08b5abfb78e8b8949b87bbd41","overview/8714.webp":"826df950de297c2d8ffd565da30f7933d98e6c2d04bf8b0e382f58c8d8639b1e","overview/30674.webp":"ed663f4d2ee838c7418b810b42b9b52415f4ee97b9f9bb6fc244eb6f9c6b09d7","overview/38592.webp":"b3224c2ffc403aa7a97417fc78ff8e1ec5f8c1d82ec81f656f93191582015cfa","overview/12693.webp":"921aaa4d3b79d93117b3c33e3adca4259be5b864e2bec9b9b2cd72551cf38e24","overview/23395.webp":"7622c13059d0e200d59b2f59ba2683a8db6f0d430f65c6b9319813150714249d","overview/4.webp":"cb082e3aa6bf07ee670bf96494e3bd702890e1bb712ec184a6a81b9d546e3f98"}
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
