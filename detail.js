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
  if(/^(cn|archive):/.test(records[index][5]))return null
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
  if(specs&&(!preview||!requests.size))getSpecs(index,'low').catch(()=>{})
  if(!records[index][6])return
  const {url,fallback}=photoSource(index,preview)
  const key=preview?url:index
  if(warmed.has(key))return
  const image=new Image()
  if(url.startsWith('https://wsrv.nl/'))image.crossOrigin='anonymous'
  image.fetchPriority='low'
  image.referrerPolicy='no-referrer'
  image.onerror=()=>{if(warmed.get(key)===image)warmed.delete(key)}
  image.src=url
  warmed.set(key,image)
  if(warmed.size>4)warmed.delete(warmed.keys().next().value)
  if(!preview){
    image.dataset.photo=index
    image.dataset.fallback=fallback===url?'':fallback
    image.className='loading'
    image.decode().then(()=>{
      if(warmed.get(key)!==image)return
      frameBike(image)
      image.classList.remove('loading')
    }).catch(()=>{})
  }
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
  if(!spec)return `<dl>${field('系列',series)}${field('年款',year||'待核')}${field('车型',activities[sport]||sport)}${facts}</dl>`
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
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
function translateCard(axis,distance){
  return `translate${axis}(${distance}px)`
}
const cardGap=8
function changeBike(direction,axis='Y',drag=0,preview){
  if(dialog.querySelector('.zoom')||dialog.classList.contains('comparison'))return
  const position=activeBikes.indexOf(current)
  if(position<0)return
  const offset=position+direction
  const next=activeBikes[offset]
  if(next===undefined)return
  const previous=dialog.querySelector('.faces')
  const scroll=previous.querySelector('.back .cardbody').scrollTop
  previous.classList.add(`tone${cardTone(current)}`)
  const grid=main.querySelector('.cards')
  if(offset>=grid.querySelectorAll('article').length)appendCards()
  history.replaceState({bike:next},'')
  openBike(next,direction,preview)
  if(!reduceMotion.matches){
    const incoming=dialog.querySelector('.faces')
    const travel=direction*(axis==='Y'?incoming.offsetHeight+cardGap:incoming.offsetWidth)
    const timing={duration:260,easing:'cubic-bezier(.2,.72,.23,1)',fill:'both'}
    previous.inert=true
    previous.classList.add('outgoing')
    previous.querySelector('#specs').removeAttribute('id')
    dialog.append(previous)
    previous.querySelector('.back .cardbody').scrollTop=scroll
    previous.animate([{transform:translateCard(axis,drag)},{transform:translateCard(axis,-travel)}],timing).onfinish=()=>previous.remove()
    incoming.animate([{transform:translateCard(axis,travel+drag)},{transform:'none'}],{...timing,fill:'none'})
  }
  const card=grid.querySelector(`[data-bike="${next}"]`)
  if(!card)return
  const rect=card.getBoundingClientRect()
  if(rect.top<0||rect.bottom>innerHeight-54)window.scrollBy(0,rect.top-(innerHeight-rect.height)/2)
}
let gesture
function dragCards(delta){
  const {faces,position}=gesture
  const direction=-Math.sign(delta)
  const index=direction&&position>=0?activeBikes[position+direction]:undefined
  if(direction!==gesture.direction){
    gesture.preview?.remove()
    gesture.preview=null
    gesture.direction=direction
    if(index!==undefined){
      const flipped=faces.classList.contains('flipped')
      const preview=createBikeCard(index,flipped)
      preview.inert=true
      preview.classList.add('outgoing',`tone${cardTone(index)}`)
      dialog.append(preview)
      gesture.preview=preview
      gesture.travel=direction*(faces.offsetHeight+cardGap)
      if(flipped)getSpecs(index).then(spec=>{
        if(preview.isConnected&&preview.inert)preview.querySelector('.info').innerHTML=describe(index,spec)
      }).catch(()=>{})
    }
  }
  const {preview,travel}=gesture
  gesture.drag=preview?-direction*Math.min(Math.abs(delta),Math.abs(travel)):16*Math.tanh(delta/16)
  faces.style.transform=gesture.drag?translateCard('Y',gesture.drag):''
  if(preview)preview.style.transform=translateCard('Y',travel+gesture.drag)
}
function finishTilt(faces){
  faces.classList.remove('dragging')
  faces.style.removeProperty('--tilt')
}
function cancelSwipe(){
  if(gesture?.axis==='X')finishTilt(gesture.faces)
  else if(gesture?.drag){
    const {faces,axis,drag,preview,travel}=gesture
    faces.style.transform=''
    const timing={duration:160,easing:'ease-out'}
    faces.animate([{transform:translateCard(axis,drag)},{transform:'none'}],timing)
    if(preview){
      preview.style.transform=translateCard(axis,travel)
      preview.animate([{transform:translateCard(axis,travel+drag)},{transform:preview.style.transform}],timing).onfinish=()=>preview.remove()
    }
  }
  gesture=null
}
dialog.ontouchstart=event=>{
  cancelSwipe()
  if(event.touches.length===2&&event.target.closest('.visual:not(.turning)')?.querySelector('img')&&!dialog.querySelector('.zoom')){
    history.pushState({...history.state,zoom:true},'')
    showZoom(current)
  }
  dialog.querySelector('.zoom')?.beginTouch(event)
  const faces=event.target.closest('.faces:not(.outgoing)')
  if(!faces||event.touches.length!==1||event.target.closest('.turning,.turnbar,button:not(.flip-title),.zoom,a'))return
  for(const animation of faces.getAnimations())animation.finish()
  dialog.querySelectorAll('.outgoing').forEach(card=>card.remove())
  const body=event.target.closest('.cardbody')
  gesture={faces,start:event.touches[0],top:!body||body.scrollTop<=1,bottom:!body||body.scrollTop+body.clientHeight>=body.scrollHeight-1,drag:0}
}
dialog.ontouchmove=event=>{
  if(!gesture)return dialog.querySelector('.zoom')?.moveTouch(event)
  const horizontal=event.touches[0].clientX-gesture.start.clientX
  const vertical=event.touches[0].clientY-gesture.start.clientY
  if(!gesture.axis){
    if(Math.max(Math.abs(horizontal),Math.abs(vertical))<6)return
    gesture.axis=Math.abs(vertical)>=Math.abs(horizontal)?'Y':'X'
    if(gesture.axis==='Y')gesture.position=activeBikes.indexOf(current)
    if(gesture.axis==='Y'&&!(vertical<0?gesture.bottom:gesture.top))return cancelSwipe()
  }
  if(event.cancelable)event.preventDefault()
  const delta=gesture.axis==='Y'?vertical:horizontal
  if(gesture.axis==='Y'&&!(delta<0?gesture.bottom:gesture.top))return cancelSwipe()
  gesture.distance=delta
  if(reduceMotion.matches)return
  if(gesture.axis==='X'){
    const {faces}=gesture
    faces.classList.toggle('reverse',(delta>0)!==faces.classList.contains('flipped'))
    faces.classList.add('dragging')
    faces.style.setProperty('--tilt',`${65*Math.tanh(delta/150)}deg`)
    return
  }
  dragCards(delta)
}
dialog.ontouchend=event=>{
  dialog.querySelector('.zoom')?.endTouch(event)
  if(!gesture||event.touches.length)return
  const {faces,axis,distance=0,drag,preview}=gesture
  if(!axis)return cancelSwipe()
  if(event.cancelable)event.preventDefault()
  if(Math.abs(distance)<48)return cancelSwipe()
  if(axis==='X'){
    gesture=null
    finishTilt(faces)
    faces.querySelector('.detail:not([inert]) .flip').click()
    return
  }
  const direction=-Math.sign(distance)
  const position=activeBikes.indexOf(current)
  if(position<0||activeBikes[position+direction]===undefined)return cancelSwipe()
  gesture=null
  changeBike(direction,axis,drag,preview)
}
dialog.ontouchcancel=cancelSwipe
dialog.onkeydown=event=>{
  if(event.target.matches('input')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return
  const vertical=event.key==='ArrowUp'||event.key==='ArrowDown'
  const direction=event.key==='ArrowRight'||event.key==='ArrowDown'?1:-1
  const body=dialog.querySelector('.faces.flipped:not(.outgoing) .back .cardbody')
  if(vertical&&body&&(direction>0?body.scrollTop+body.clientHeight<body.scrollHeight-1:body.scrollTop>1)){
    event.preventDefault()
    body.scrollBy(0,direction*48)
    return
  }
  event.preventDefault()
  changeBike(direction,vertical?'Y':'X')
}
function cardHeader(index,label){
  return `<div class="cardhead"><span class="mark">${badge(records[index][1])}</span>
    <span class="edition">${modelYear(index)}</span>
    <button class="flip" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24"><path d="M7 6h10a4 4 0 0 1 4 4v2M17 18H7a4 4 0 0 1-4-4v-2M10 3 7 6l3 3m4 6 3 3-3 3"/></svg></button>
    ${saveButton(index)}<button class="close" aria-label="关闭">×</button></div>`
}
function setupFlip(){
  const faces=dialog.querySelector('.faces')
  const front=faces.querySelector('.front')
  const back=faces.querySelector('.back')
  for(const button of faces.querySelectorAll('.flip,.flip-title,.return-front')){
    button.onclick=()=>{
      const flipped=faces.classList.toggle('flipped')
      front.inert=flipped
      back.inert=!flipped
      const active=flipped?back:front
      if(flipped)back.querySelector('.cardbody').scrollTop=0
      active.querySelector(button.matches('.flip')?'.flip':'.flip-title').focus({preventScroll:true})
      front.querySelector('.visual').refreshView?.()
    }
  }
  for(const button of faces.querySelectorAll('.close'))button.onclick=()=>history.back()
}
function createBikeCard(index,flipped){
  const [,brand,series,name]=records[index]
  const hasViews=spinBikes.has(index)
  const identity=action=>`<div class="identity"><h2><button class="flip-title" aria-label="${escapeText(name)}，${action}">${escapeText(name)}</button></h2></div>`
  const explore=series&&(filters.series!==series||filters.line||filters.year||filters.query)&&ranked?.some(other=>other!==index&&records[other][1]===brand&&records[other][2]===series)
  const faces=document.createElement('div')
  const ready=warmed.get(index)
  faces.className=flipped?'faces flipped':'faces'
  faces.innerHTML=`<div class="detail front" ${flipped?'inert':''}>${cardHeader(index,'配置')}
    <div class="cardbody">
    <div class="media"><div class="visual">${ready?'':photo(index,false)}</div>
    ${hasViews?`<button data-turn aria-pressed="false" aria-label="查看 3D 模型">3D</button>
    <div class="turnbar" hidden><button type="button" aria-label="自动旋转">▶</button><button aria-label="重置视角">↺</button></div>`:''}
    <p class="muted"></p></div>
    ${identity('查看配置')}${explore?'<div class="cardfoot"><button data-all-series>完整系列 ›</button></div>':''}</div></div>
    <div class="detail back" ${flipped?'':'inert'}>${cardHeader(index,'正面')}
    <div class="cardbody">${identity('查看正面')}
    <section class="info"><div class="placeholder" aria-busy="true"></div></section>
    <button class="return-front">返回正面</button></div></div>`
  if(ready){
    warmed.delete(index)
    ready.onerror=null
    ready.fetchPriority='high'
    faces.querySelector('.visual').append(ready)
    if(ready.complete&&ready.classList.contains('loading'))revealPhoto(ready)
  }
  return faces
}
function openBike(index,step=1,preview){
  disposeViewer?.()
  disposeViewer=null
  const flipped=dialog.open&&dialog.querySelector('.faces.flipped:not(.outgoing)')
  current=index
  const [,brand,,name]=records[index]
  const hasViews=spinBikes.has(index)
  dialog.className=`tone${cardTone(index)}`
  dialog.setAttribute('aria-label',`${brand} ${name}`)
  const faces=preview||createBikeCard(index,flipped)
  faces.inert=false
  faces.classList.remove('outgoing')
  faces.style.transform=''
  faces.querySelector('.info').id='specs'
  dialog.replaceChildren(faces)
  setupFlip()
  if(!dialog.open)dialog.showModal()
  else dialog.querySelector('.detail:not([inert]) .close').focus({preventScroll:true})
  dialog.scrollTop=0
  const visual=dialog.querySelector('.visual')
  const hint=dialog.querySelector('.media p')
  if(hasViews)setupViews(index,visual,hint)
  visual.onclick=event=>{
    if(!visual.querySelector('img')||visual.classList.contains('turning'))return
    history.pushState({...history.state,zoom:true},'')
    showZoom(index,event)
  }
  loadConfiguration(index,visual)
  const position=activeBikes.indexOf(index)
  if(position>=0)warmBike(activeBikes[position+step],{preview:false})
}
async function loadConfiguration(index,visual){
  const body=dialog.querySelector('#specs')
  try{
    const spec=await getSpecs(index)
    if(!body.isConnected||current!==index)return
    body.innerHTML=describe(index,spec)
    if(!visual.preload)return
    const image=visual.querySelector('img')
    if(image)await image.decode().catch(()=>{})
    setTimeout(()=>{
      if(!body.isConnected||!dialog.open||!canPreload()||dialog.querySelector('.zoom,.turning'))return
      visual.preload()
    },450)
  }catch{
    body.innerHTML='<button>参数加载失败，点此重试</button>'
    body.querySelector('button').onclick=()=>{
      body.innerHTML='<div class="placeholder" aria-busy="true"></div>'
      loadConfiguration(index,visual)
    }
  }
}
dialog.onclose=()=>{
  if(dialog.open)return
  gesture=null
  disposeViewer?.()
  disposeViewer=null
  current=null
  dialog.replaceChildren()
  if(filters.saved)render(false)
  drainImages()
}
dialog.oncancel=event=>{event.preventDefault();history.back()}
dialog.onclick=event=>{if(event.target===dialog)history.back()}
restoreBike()
