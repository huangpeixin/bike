const activities={
  'road-aero':'气动公路','road-biking':'公路骑行','road-endurance-sportive':'耐力公路','road-triathlon':'铁人三项','road-time-trial':'计时赛','road-climbing':'爬坡','road-all-road':'多路况公路','road-bike-touring':'公路旅行','road-randonneuring':'长距离骑行','track-racing':'场地竞速',
  'mtb':'山地骑行','mtb-trail-all-mountain':'林道 / 全山地','mtb-cross-country':'山地越野 XC','mtb-enduro':'山地耐力赛','mtb-downhill':'山地速降','mtb-freeride':'自由骑','mtb-bikepacking':'山地旅行',
  'atb-gravel':'砾石骑行','atb-cyclocross':'公路越野','atb':'全地形','commuting':'城市通勤','bmx':'BMX','bmx-race':'小轮车竞速','bmx-freestyle':'自由式小轮车','dj':'土坡腾跃','cargo':'货运','dirt-travel':'非铺装旅行'
}
const translations={'composite':'复合材料','aluminum':'铝合金','steel':'钢','titanium':'钛合金','carbon':'碳纤维','drop_bar':'弯把','horizontal':'平把','upright':'直立把','disc-hydraulic':'油压碟刹','disc-mechanical':'机械碟刹','rim':'圈刹','foot-pedal':'人力脚踏','pedal-assist':'电助力','throttle':'电门驱动','bike':'自行车','tandem':'双人车','recumbent':'躺车','tricycle':'三轮车','unicycle':'独轮车','balance-bike':'平衡车','fork':'前叉','brake':'刹车','derailleur':'变速器','crankset':'牙盘','saddle':'坐垫','tire':'外胎','shifter':'指拨 / 手变','cassette':'飞轮','wheel':'轮组','frame':'车架','motor':'电机','rear-shock':'后避震'}
const translate=value=>translations[value]||value
const unique=items=>[...new Set(items.filter(Boolean))].join(' / ')
const field=(name,value)=>value?`<dt>${escapeText(name)}</dt><dd>${escapeText(value)}</dd>`:''
const chunks=new Map()
const requests=new Map()
let current
function scriptFile(src,ordered=false,priority='high'){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.async=!ordered
    script.fetchPriority=ordered?'auto':priority
    script.src=src
    script.onload=resolve
    script.onerror=reject
    document.head.append(script)
  })
}
function loadSpecs(encoded){
  const key=Number(document.currentScript.getAttribute('src').match(/\d+/)[0])
  const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  chunks.set(key,new Response(stream).json())
}
async function getSpecs(index,priority){
  if(records[index][5].startsWith('cn:'))return null
  const key=Math.floor(index/250)
  if(!chunks.has(key)){
    if(!requests.has(key))requests.set(key,scriptFile(`data/${key}.js`,false,priority).finally(()=>requests.delete(key)))
    await requests.get(key)
  }
  if(chunks.size>8) chunks.delete(chunks.keys().next().value)
  try{return (await chunks.get(key))[index%250]}
  catch(error){chunks.delete(key);throw error}
}
const warmed=new Map()
function warmBike(index,{specs=true,preview=true}={}){
  if(index===undefined||!canPreload())return
  if(specs&&!requests.size)getSpecs(index,'low').catch(()=>{})
  if(!records[index][6])return
  const {url}=photoSource(index,preview)
  if(warmed.has(url))return
  const image=new Image()
  if(url.startsWith('https://wsrv.nl/'))image.crossOrigin='anonymous'
  image.fetchPriority='low'
  image.referrerPolicy='no-referrer'
  image.onerror=()=>warmed.delete(url)
  image.src=url
  warmed.set(url,image)
  if(warmed.size>4)warmed.delete(warmed.keys().next().value)
}
let intentTimer
main.addEventListener('pointerover',event=>{
  if(event.pointerType!=='mouse')return
  const card=event.target.closest('.card')
  if(!card||card.contains(event.relatedTarget))return
  clearTimeout(intentTimer)
  intentTimer=setTimeout(()=>{
    if(!card.isConnected||!card.matches(':hover')||dialog.open||!canPreload())return
    if(card.dataset.bike)warmBike(Number(card.dataset.bike))
    else if(ranked&&card.dataset.series){
      const items=albumGroups.find(group=>group[0]===Number(card.dataset.series))
      if(items)warmBike(sortBikes([...items]).find(index=>!firstImages[index]),{specs:false})
    }
  },220)
})
function describe(index,spec){
  const [cat,brand,series,name,year,id,image,sport,kind,last,official]=records[index]
  const domestic=regional[id]
  const facts=domestic?.[2].filter(([label])=>label!=='资料说明').map(([label,value])=>field(label,value)).join('')
  if(!spec)return `<dl>${field('系列',series)}${field('年款',year||'待核')}${field('车型',sport)}${facts}</dl>`
  const {frame,groupset,brakes=[],drivetrain=[],suspension,wheels=[],motors,sizes,colors,parts,gearing}=spec
  const material=frame?.material_detail||translate(frame?.material)
  const group=[groupset?.manufacturer,groupset?.series,groupset?.electronic?'电子变速':''].filter(Boolean).join(' ')
  const activity=activities[sport]||sport
  const drive=drivetrain.map(value=>value.replace(/-(front|rear)$/,'')).join(' × ')
  const gear=gearing?.front?.join(' / ')
  const tire=unique(wheels.map(wheel=>wheel.bsd&&wheel.tire_width?`${wheel.tire_width}-${wheel.bsd}`:''))
  const geometry=sizes.map(([label,values])=>{
    const facts=[['前伸量',values.reach],['堆高',values.stack],['轴距',values.wheelbase],['跨高',values.standover]].filter(pair=>pair[1]).map(pair=>pair.join(' ')).join(' · ')
    return field(label,facts)
  }).join('')
  return `
    <dl>${field('系列',series)}${field('年份',last&&last!==year?`${year} – ${last}`:year)}
    ${field('用途',activity)}${kind!=='bike'?field('车型',translate(kind)):''}${field('驱动',unique(spec.propulsion.map(translate)))}
    ${field('车架',material)}${field('套件',group)}${field('传动',drive)}${field('牙盘',gear&&gear+' T')}${field('飞轮',gearing?.rear?.length?gearing.rear.join(' – ')+' T':'')}
    ${field('刹车',unique(brakes.map(brake=>translate(brake.type))))}${field('车把',translate(spec.handlebar_type))}
    ${field('轮胎 ETRTO',tire)}${field('轮圈座径',unique(wheels.map(wheel=>wheel.bsd&&wheel.bsd+' mm')))}
    ${field('前避震',suspension?.front?.travel&&suspension.front.travel+' mm')}${field('后避震',suspension?.rear?.travel&&suspension.rear.travel+' mm')}
    ${motors.map(motor=>field('电机',[motor.manufacturer,motor.model,motor.rated_power&&motor.rated_power+' W',motor.max_torque&&motor.max_torque+' Nm'].filter(Boolean).join(' '))+field('电池',motor.battery?.capacity&&motor.battery.capacity+' Wh')).join('')}
    ${field('尺码',unique(sizes.map(size=>size[0])))}${field('配色',unique(colors))}</dl>
    ${geometry?`<h3>车架几何（mm）</h3><dl>${geometry}</dl>`:''}
    ${parts.length?`<h3>零件清单</h3><dl>${parts.map(([key,value])=>field(translate(key),value)).join('')}</dl>`:''}
    ${domestic?`<h3>国内版本</h3><dl>${facts}</dl>`:''}
    ${spec.description&&!/https?:|www\./i.test(spec.description)?`<p>${escapeText(spec.description)}</p>`:''}`
}
let viewerRequest
let disposeViewer
function loadViewer(priority){
  if(!viewerRequest)viewerRequest=scriptFile('viewer.bundle.js?v=3d2',false,priority).catch(error=>{
    viewerRequest=null
    throw error
  })
  return viewerRequest
}
function setupViews(index,visual,hint){
  const turn=dialog.querySelector('[data-turn]')
  const bar=dialog.querySelector('.turnbar')
  const [play,reset]=bar.querySelectorAll('button')
  let version=0
  function restore(image){
    version++
    disposeViewer?.()
    disposeViewer=null
    visual.classList.remove('waiting','turning')
    hint.textContent=''
    bar.hidden=true
    turn.ariaPressed='false'
    turn.ariaLabel='查看 3D 模型'
    turn.textContent='3D'
    visual.replaceChildren(image)
  }
  visual.preload=()=>loadViewer('low').catch(()=>{})
  function activate(){
    const image=visual.querySelector('img')
    if(!image)return
    turn.onclick=()=>{restore(image);turn.onclick=activate}
    turn.ariaPressed='true'
    turn.ariaLabel='返回实车图'
    turn.textContent='×'
    hint.textContent=''
    visual.classList.add('turning','waiting')
    const request=++version
    const active=()=>request===version&&visual.isConnected&&dialog.open
    function failed(){
      if(!active())return
      restore(image)
      turn.onclick=activate
      hint.textContent='3D 暂时不可用，已显示实车图'
    }
    Promise.all([loadViewer('high'),image.decode()]).then(()=>{
      if(!active())return
      disposeViewer=window.drawBike(visual,index,image,play,reset,failed)
      visual.classList.remove('waiting')
      bar.hidden=false
    }).catch(failed)
  }
  turn.onclick=activate
}
function showZoom(index,openingTap){
  const large=document.createElement('button')
  large.className='zoom'
  large.ariaLabel='关闭大图'
  large.innerHTML=photo(index,false)
  dialog.append(large)
  large.focus()
  const image=large.querySelector('img')
  let previous=openingTap
  let closeTimer
  let drag
  let moved=false
  let left=0
  let top=0
  let scale=1
  let pinch
  const original=openingTap?.target.getBoundingClientRect()
  const preview=dialog.querySelector('.visual img')
  function move(horizontal,vertical){
    large.classList.toggle('magnified',scale>1)
    const source=image.naturalWidth?image:preview
    const fit=Math.min(image.clientWidth/source.naturalWidth,image.clientHeight/source.naturalHeight)
    const limitX=source.naturalWidth?Math.max(0,(source.naturalWidth*fit*scale-image.clientWidth)/2):0
    const limitY=source.naturalHeight?Math.max(0,(source.naturalHeight*fit*scale-image.clientHeight)/2):0
    left=Math.max(-limitX,Math.min(limitX,horizontal))
    top=Math.max(-limitY,Math.min(limitY,vertical))
    image.style.transform=`translate(${left}px,${top}px) scale(${scale})`
  }
  large.onpointerdown=event=>{
    if(event.pointerType==='touch')return
    moved=false
    if(!large.classList.contains('magnified'))return
    large.setPointerCapture(event.pointerId)
    drag={startX:event.clientX,startY:event.clientY,left,top}
  }
  large.onpointermove=event=>{
    if(!drag)return
    const deltaX=event.clientX-drag.startX
    const deltaY=event.clientY-drag.startY
    if(Math.hypot(deltaX,deltaY)>5)moved=true
    if(moved)move(drag.left+deltaX,drag.top+deltaY)
  }
  large.onlostpointercapture=()=>drag=null
  function measure(touches){
    const [first,second=first]=touches
    const rect=large.getBoundingClientRect()
    return {
      horizontal:(first.clientX+second.clientX-rect.left-rect.right)/2,
      vertical:(first.clientY+second.clientY-rect.top-rect.bottom)/2,
      distance:Math.max(1,Math.hypot(second.clientX-first.clientX,second.clientY-first.clientY))
    }
  }
  function begin(touches){
    pinch=touches.length?{...measure(touches),scale,left,top}:null
  }
  large.beginTouch=event=>{
    clearTimeout(closeTimer)
    moved=event.touches.length>1
    if(moved){
      previous=null
      if(event.cancelable)event.preventDefault()
    }
    begin(event.touches)
  }
  large.moveTouch=event=>{
    if(!pinch||!event.touches.length)return
    const point=measure(event.touches)
    if(event.touches.length===1&&Math.hypot(point.horizontal-pinch.horizontal,point.vertical-pinch.vertical)<4)return
    moved=true
    if(event.cancelable)event.preventDefault()
    scale=Math.min(5,Math.max(1,pinch.scale*point.distance/pinch.distance))
    const ratio=scale/pinch.scale
    move(point.horizontal+(pinch.left-pinch.horizontal)*ratio,point.vertical+(pinch.top-pinch.vertical)*ratio)
  }
  large.endTouch=event=>begin(event.touches)
  large.onclick=event=>{
    clearTimeout(closeTimer)
    if(moved)return
    if(!event.detail||!image)return history.back()
    if(previous&&event.timeStamp-previous.timeStamp<340&&Math.hypot(event.clientX-previous.clientX,event.clientY-previous.clientY)<44){
      const rect=previous===openingTap?original:image.getBoundingClientRect()
      previous=null
      scale=scale>1?1:2.5
      const factor=1.5*image.clientWidth/rect.width
      move((rect.left+rect.width/2-event.clientX)*factor,(rect.top+rect.height/2-event.clientY)*factor)
      return
    }
    previous=event
    closeTimer=setTimeout(()=>{if(large.isConnected)history.back()},340)
  }
}
let related=[]
let relatedImages
function revealBike(strip,index){
  const chosen=strip.querySelector(`[data-related="${index}"]`)
  if(!chosen)return
  const top=chosen.offsetTop-32
  if(top<strip.scrollTop||chosen.offsetTop+chosen.offsetHeight>strip.scrollTop+strip.clientHeight){
    strip.scrollTop=Math.max(0,top)
  }
}
function showSeries(index){
  relatedImages?.disconnect()
  related=[]
  const strip=dialog.querySelector('.related')
  if(!strip||!ranked)return
  const [,brand,series]=records[index]
  if(!series)return
  const family=ranked.filter(other=>{
    const row=records[other]
    return row[1]===brand&&row[2]===series
  }).sort(yearOrder)
  if(family.length<2)return
  const line=modelLine(index)
  const focus=filters.line||filters.query&&line&&normalize(filters.query).includes(normalize(line))&&line
  const subset=focus?family.filter(other=>modelLine(other)===focus):[]
  const visible=new Set(activeBikes)
  related=subset.length?subset:!filters.saved&&visible.has(index)?family.filter(other=>visible.has(other)):family
  strip.hidden=false
  const groups=new Map()
  for(const other of related){
    const years=modelYear(other)
    if(!groups.has(years))groups.set(years,[])
    groups.get(years).push(other)
  }
  const explore=related.length<family.length||!filters.series
  strip.innerHTML=(explore?`<button data-all-series>查看 ${escapeText(series)} 全系列 · ${family.length} 款 ›</button>`:'')+[...groups].map(([years,items])=>{
    const buttons=items.map(other=>{
      const fullName=records[other][3]
      const name=fullName.toLowerCase().startsWith(series.toLowerCase()+' ')?fullName.slice(series.length+1):fullName
      return `<button data-related="${other}" aria-pressed="${other===index}" aria-label="${escapeText(fullName)} ${years}">
        <span class="cover">${photo(other,true,true)}</span><strong>${escapeText(name)}</strong></button>`
    }).join('')
    return `<div class="year-group"><h3>${years}</h3>${buttons}</div>`
  }).join('')
  if(!explore)revealBike(strip,index)
  relatedImages=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!target.isConnected||!target.dataset.src)continue
      relatedImages.unobserve(target)
      target.fetchPriority='low'
      target.src=target.dataset.src
      delete target.dataset.src
    }
  },{root:strip,rootMargin:canPreload()?'100px 0px':'0px'})
  for(const image of strip.querySelectorAll('img[data-src]'))relatedImages.observe(image)
  strip.onclick=event=>{
    const button=event.target.closest('[data-related]')
    if(button)selectRelated(Number(button.dataset.related))
  }
}
function selectRelated(index){
  if(index===undefined||current===index)return
  history.replaceState({bike:index,related:true},'')
  openBike(index,related.indexOf(index)<related.indexOf(current)?-1:1)
}
function changeBike(direction){
  if(dialog.querySelector('.zoom')||dialog.classList.contains('comparison'))return
  if((history.state?.related||activeBikes.length<=1)&&related.length)return selectRelated(related[related.indexOf(current)+direction])
  const offset=activeBikes.indexOf(current)+direction
  const next=activeBikes[offset]
  if(next===undefined)return
  const grid=main.querySelector('.cards')
  if(offset>=grid.childElementCount)appendCards()
  history.replaceState({bike:next},'')
  openBike(next,direction)
  const card=grid.children[offset]
  const rect=card.getBoundingClientRect()
  if(rect.top<0||rect.bottom>innerHeight-54)window.scrollBy(0,rect.top-(innerHeight-rect.height)/2)
}
let gesture
dialog.ontouchstart=event=>{
  if(event.touches.length===2&&event.target.closest('.visual:not(.turning)')?.querySelector('img')&&!dialog.querySelector('.zoom')){
    history.pushState({...history.state,zoom:true},'')
    showZoom(current)
  }
  dialog.querySelector('.zoom')?.beginTouch(event)
  gesture=event.touches.length===1&&!event.target.closest('.turning,.turnbar,.related,button,.zoom,a')?event.touches[0]:null
}
dialog.ontouchmove=event=>dialog.querySelector('.zoom')?.moveTouch(event)
dialog.ontouchend=event=>{
  dialog.querySelector('.zoom')?.endTouch(event)
  if(!gesture||event.touches.length)return
  const touch=event.changedTouches[0]
  const distance=gesture.clientX-touch.clientX
  if(Math.abs(distance)>55&&Math.abs(distance)>Math.abs(gesture.clientY-touch.clientY)*1.7){
    if(event.cancelable)event.preventDefault()
    changeBike(Math.sign(distance))
  }
  gesture=null
}
dialog.ontouchcancel=()=>gesture=null
dialog.onkeydown=event=>{
  if(event.target.matches('input')||!['ArrowLeft','ArrowRight'].includes(event.key))return
  event.preventDefault()
  changeBike(event.key==='ArrowRight'?1:-1)
}
function cardHeader(index,label){
  return `<div class="cardhead"><span class="mark">${badge(records[index][1])}</span>
    <button class="flip">${label}</button>
    ${saveButton(index)}<button class="close" aria-label="关闭">×</button></div>`
}
function setupFlip(){
  const faces=dialog.querySelector('.faces')
  const front=faces.querySelector('.front')
  const back=faces.querySelector('.back')
  for(const button of faces.querySelectorAll('.flip')){
    button.onclick=()=>{
      const flipped=faces.classList.toggle('flipped')
      front.inert=flipped
      back.inert=!flipped
      const active=flipped?back:front
      active.querySelector('.flip').focus({preventScroll:true})
      front.querySelector('.visual').refreshView?.()
    }
  }
  for(const button of faces.querySelectorAll('.close'))button.onclick=()=>history.back()
}
function openBike(index,step=1){
  disposeViewer?.()
  disposeViewer=null
  const strip=related.includes(index)&&dialog.querySelector('.related')
  const scrollTop=strip?.scrollTop
  current=index
  const [cat,brand,series,name,year,id,image,sport,kind]=records[index]
  const hasViews=spinBikes.has(index)
  dialog.className=`tone${cardTone(index)}`
  dialog.setAttribute('aria-label',`${brand} ${name}`)
  const identity=`<div class="identity"><h2>${escapeText(name)}</h2></div>`
  dialog.innerHTML=`<div class="faces">
    <div class="detail front">${cardHeader(index,'配置')}
    <div class="cardbody">
    <div class="media"><div class="visual">${photo(index,false)}</div>
    ${hasViews?`<button data-turn aria-pressed="false" aria-label="查看 3D 模型">3D</button>
    <div class="turnbar" hidden><button type="button" aria-label="自动旋转">▶</button><button aria-label="重置视角">↺</button></div>`:''}
    <p class="muted"></p></div>
    ${identity}<section class="related" aria-label="同系列" hidden></section></div></div>
    <div class="detail back" inert>${cardHeader(index,'正面')}
    <div class="cardbody">${identity}
    <section class="info" id="specs"><div class="placeholder" aria-busy="true"></div></section>${serial(index)}</div></div></div>`
  setupFlip()
  if(!dialog.open)dialog.showModal()
  else dialog.querySelector('.close').focus({preventScroll:true})
  dialog.scrollTop=0
  if(strip){
    dialog.querySelector('.related').replaceWith(strip)
    strip.querySelector('[aria-pressed=true]').ariaPressed='false'
    const chosen=strip.querySelector(`[data-related="${index}"]`)
    chosen.ariaPressed='true'
    strip.scrollTop=scrollTop
    revealBike(strip,index)
  }else showSeries(index)
  const visual=dialog.querySelector('.visual')
  const hint=dialog.querySelector('.media p')
  if(hasViews)setupViews(index,visual,hint)
  visual.onclick=event=>{
    if(!visual.querySelector('img')||visual.classList.contains('turning'))return
    history.pushState({...history.state,zoom:true},'')
    showZoom(index,event)
  }
  loadConfiguration(index,visual,step)
}
async function loadConfiguration(index,visual,step){
  const body=dialog.querySelector('#specs')
  try{
    const spec=await getSpecs(index)
    if(!body.isConnected||current!==index)return
    body.innerHTML=describe(index,spec)
    const image=visual.querySelector('img')
    if(image)await image.decode().catch(()=>{})
    setTimeout(()=>{
      if(!body.isConnected||!dialog.open||!canPreload()||dialog.querySelector('.zoom,.turning'))return
      const items=history.state?.related?related:activeBikes
      warmBike(items[items.indexOf(index)+step],{preview:false})
      visual.preload?.()
    },450)
  }catch{
    body.innerHTML='<button>参数加载失败，点此重试</button>'
    body.querySelector('button').onclick=()=>{
      body.innerHTML='<div class="placeholder" aria-busy="true"></div>'
      loadConfiguration(index,visual,step)
    }
  }
}
dialog.onclose=()=>{
  if(dialog.open)return
  disposeViewer?.()
  disposeViewer=null
  relatedImages?.disconnect()
  related=[]
  current=null
  dialog.replaceChildren()
  if(filters.saved)render(false)
  drainImages()
}
dialog.oncancel=event=>{event.preventDefault();history.back()}
dialog.onclick=event=>{if(event.target===dialog)history.back()}
restoreBike()
