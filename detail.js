const activities={
  'road-aero':'气动公路','road-biking':'公路骑行','road-endurance-sportive':'耐力公路','road-triathlon':'铁人三项','road-time-trial':'计时赛','road-climbing':'爬坡','road-all-road':'多路况公路','road-bike-touring':'公路旅行','road-randonneuring':'长距离骑行','track-racing':'场地竞速',
  'mtb':'山地骑行','mtb-trail-all-mountain':'林道 / 全山地','mtb-cross-country':'山地越野 XC','mtb-enduro':'山地耐力赛','mtb-downhill':'山地速降','mtb-freeride':'自由骑','mtb-bikepacking':'山地旅行',
  'atb-gravel':'砾石骑行','atb-cyclocross':'公路越野','atb':'全地形','commuting':'城市通勤','bmx':'BMX','bmx-race':'小轮车竞速','bmx-freestyle':'自由式小轮车','dj':'土坡腾跃','cargo':'货运','dirt-travel':'非铺装旅行'
}
const blurbs=[
  '公路车以铺装路面的骑行效率为主。选车时可结合车架前伸量和堆高，判断上身需要前倾多少。',
  '山地车面向林道、碎石和起伏路面。避震行程和轮胎宽度会影响越障能力与操控感。',
  '适合在铺装路和砂石路之间切换。想走更松软的路面，可以重点看胎宽和低速齿比。',
  '适合城市街道和日常出行。车把形式、上下车便利性和载物条件都值得关注。',
  '电机为骑行提供动力。对比不同车型时，可以结合电机扭矩、电池容量和常走路线的坡度。',
  '折叠结构方便收纳与接驳出行。选车前可以核对折叠尺寸和携带方式。',
  '这类车侧重短距离操控，竞速、腾跃和自由式对车架长度和车把高度的需求各有不同。',
  '儿童选车要结合身高、跨高和刹把距离，确保能稳定停车、轻松控制车把。',
  '货运车通过延长后架或设置前置货舱来装载物品。满载时要留足转弯和制动空间。',
  '长途骑行重视舒适性和负重后的操控。可重点比较低速齿比、轮胎和载物安装位。',
  '这类车型采用专门的车身布局，具体用途和配置请参照原始档案。'
]
const translations={'composite':'复合材料','aluminum':'铝合金','steel':'钢','titanium':'钛合金','carbon':'碳纤维','drop_bar':'弯把','horizontal':'平把','upright':'直立把','disc-hydraulic':'油压碟刹','disc-mechanical':'机械碟刹','rim':'圈刹','foot-pedal':'人力脚踏','pedal-assist':'电助力','throttle':'电门驱动','bike':'自行车','tandem':'双人车','recumbent':'躺车','tricycle':'三轮车','unicycle':'独轮车','balance-bike':'平衡车','fork':'前叉','brake':'刹车','derailleur':'变速器','crankset':'牙盘','saddle':'坐垫','tire':'外胎','shifter':'指拨 / 手变','cassette':'飞轮','wheel':'轮组','frame':'车架','motor':'电机','rear-shock':'后避震'}
const translate=value=>translations[value]||value
const unique=items=>[...new Set(items.filter(Boolean))].join(' / ')
const field=(name,value)=>value?`<dt>${escapeText(name)}</dt><dd>${escapeText(value)}</dd>`:''
const chunks=new Map()
const requests=new Map()
let current
function scriptFile(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.fetchPriority='high'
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
async function getSpecs(index){
  if(bikes[index][5].startsWith('cn:'))return null
  const key=Math.floor(index/250)
  if(!chunks.has(key)){
    if(!requests.has(key))requests.set(key,scriptFile(`data/${key}.js`).finally(()=>requests.delete(key)))
    await requests.get(key)
  }
  if(chunks.size>8) chunks.delete(chunks.keys().next().value)
  try{return (await chunks.get(key))[index%250]}
  catch(error){chunks.delete(key);throw error}
}
function describe(index,spec){
  const [cat,brand,series,name,year,id,image,sport,kind,last,official]=bikes[index]
  const domestic=domesticSpecs[id]
  const source=domestic?`<small><a class="source" target="_blank" rel="noopener" href="${escapeText(domestic[1])}">${escapeText(domestic[0])}</a></small>`:''
  const facts=domestic?.[2].map(([label,value])=>field(label,value)).join('')
  if(!spec)return `<dl>${field('系列',series)}${field('年款',year||'待核')}${field('车型',sport)}${facts}</dl>${source}`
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
    <dl>${field('系列',series+(official?'':'（按名称分组）'))}${field('年份',last&&last!==year?`${year} – ${last}`:year)}
    ${field('用途',activity)}${kind!=='bike'?field('车型',translate(kind)):''}${field('驱动',unique(spec.propulsion.map(translate)))}
    ${field('车架',material)}${field('套件',group)}${field('传动',drive)}${field('牙盘',gear&&gear+' T')}${field('飞轮',gearing?.rear?.length?gearing.rear.join(' – ')+' T':'')}
    ${field('刹车',unique(brakes.map(brake=>translate(brake.type))))}${field('车把',translate(spec.handlebar_type))}
    ${field('轮胎 ETRTO',tire)}${field('轮圈座径',unique(wheels.map(wheel=>wheel.bsd&&wheel.bsd+' mm')))}
    ${field('前避震',suspension?.front?.travel&&suspension.front.travel+' mm')}${field('后避震',suspension?.rear?.travel&&suspension.rear.travel+' mm')}
    ${motors.map(motor=>field('电机',[motor.manufacturer,motor.model,motor.rated_power&&motor.rated_power+' W',motor.max_torque&&motor.max_torque+' Nm'].filter(Boolean).join(' '))+field('电池',motor.battery?.capacity&&motor.battery.capacity+' Wh')).join('')}
    ${field('尺码',unique(sizes.map(size=>size[0])))}${field('配色',unique(colors))}</dl>
    ${geometry?`<h3>车架几何（mm）</h3><dl>${geometry}</dl>`:''}
    ${parts.length?`<h3>零件清单</h3><dl>${parts.map(([key,value])=>field(translate(key),value)).join('')}</dl>`:''}
    <p>${escapeText(spec.description||blurbs[cat])}</p>
    ${domestic?`<h3>国内版本参考</h3><dl>${facts}</dl>${source}<br>`:''}
    <small>数据改编自 <a class="source" target="_blank" rel="noopener" href="https://github.com/bikeindex/bikebook/blob/4ef5189d7f3a5be8f92c486dec4a2da1ca5f631b/vehicle_models/${escapeText(id)}.json">Bike Index · BikeBook</a> · <a class="source" target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></small>`
}
function setupViews(index,visual,hint){
  const original=visual.innerHTML
  const [real,turn,details]=dialog.querySelectorAll('.tabs button')
  const bar=dialog.querySelector('.turnbar')
  const slider=bar.querySelector('input')
  const canvas=document.createElement('canvas')
  canvas.setAttribute('role','img')
  canvas.width=Math.min(1200,Math.round(visual.clientWidth*devicePixelRatio))
  canvas.height=Math.round(canvas.width*735/1200)
  const context=canvas.getContext('2d')
  const positions=['传动侧','右前方','正前方','左前方','非传动侧','左后方','正后方','右后方']
  const source=[`photos/${index}.webp`]
  const bmc=slot=>['angles/bmc.webp',2,slot]
  const tarmac=slot=>['angles/tarmac.webp',3,slot]
  const frames=index===6765?
    [source,['angles/bmc-2.jpg'],bmc(0),bmc(1),['angles/bmc-side.webp',2,2],bmc(2),bmc(3),['angles/bmc-3.jpg']]:
    [source,tarmac(0),tarmac(1),tarmac(2),tarmac(3),tarmac(6),tarmac(7),tarmac(8)]
  const closeups=[['angles/bmc-4.jpg'],['angles/bmc-5.jpg']]
  const cache=new Map()
  let sequence=frames
  let position=0
  let pending=0
  let rendered=-1
  function load(path){
    if(!cache.has(path)){
      const image=new Image()
      image.src=path
      cache.set(path,image.decode().then(()=>image).catch(error=>{
        cache.delete(path)
        throw error
      }))
    }
    return cache.get(path)
  }
  function paint(){
    pending=0
    if(!canvas.isConnected||!dialog.open||rendered===position)return
    const [,columns=1]=sequence[position]
    const frame=sequence[position].picture
    if(!frame)return
    const label=sequence===frames?positions[position]:['车头与前叉','上管与水壶架'][position]
    const text=`${label} · ${columns===1?'实车图':'AI 合成，仅供参考'}`
    context.clearRect(0,0,canvas.width,canvas.height)
    context.drawImage(frame,0,0)
    rendered=position
    hint.textContent=text
    canvas.setAttribute('aria-label',text)
  }
  function prepare(item){
    if(item.picture||item.loading)return
    const [path,columns=1,slot=0]=item
    item.loading=true
    load(path).then(image=>{
      if(!visual.isConnected||!dialog.open)return
      const frame=document.createElement('canvas')
      frame.width=canvas.width
      frame.height=canvas.height
      const width=image.naturalWidth/columns
      const height=image.naturalHeight/columns
      const scale=Math.min(canvas.width/width,canvas.height/height)
      frame.getContext('2d').drawImage(image,slot%columns*width,Math.floor(slot/columns)*height,width,height,
        (canvas.width-width*scale)/2,(canvas.height-height*scale)/2,width*scale,height*scale)
      item.picture=frame
      if(sequence[position]===item&&canvas.isConnected&&!pending)pending=requestAnimationFrame(paint)
    }).catch(()=>{
      if(sequence[position]===item&&canvas.isConnected)hint.textContent='图片加载失败，滑动重试'
    }).finally(()=>item.loading=false)
  }
  function show(next){
    position=(next+sequence.length)%sequence.length
    slider.value=position
    if(!sequence[position].picture){
      hint.textContent='正在加载…'
      prepare(sequence[position])
    }else if(rendered===position) {
      hint.textContent=canvas.getAttribute('aria-label')
    }else if(!pending)pending=requestAnimationFrame(paint)
  }
  function select(tab){
    rendered=-1
    for(const button of [real,turn,details].filter(Boolean))button.ariaPressed=String(button===tab)
    visual.classList.toggle('turning',tab!==real)
    bar.hidden=tab===real
    if(tab===real){
      visual.innerHTML=original
      hint.textContent=''
      return
    }
    sequence=tab===turn?frames:closeups
    slider.max=sequence.length-1
    if(!canvas.isConnected&&visual.querySelector('img')?.naturalWidth){
      const image=visual.querySelector('img')
      const scale=Math.min(canvas.width/image.naturalWidth,canvas.height/image.naturalHeight)
      const width=image.naturalWidth*scale
      const height=image.naturalHeight*scale
      context.clearRect(0,0,canvas.width,canvas.height)
      context.drawImage(image,(canvas.width-width)/2,(canvas.height-height)/2,width,height)
    }
    visual.replaceChildren(canvas)
    show(tab===turn?1:0)
    sequence.forEach(prepare)
  }
  real.onclick=()=>select(real)
  turn.onclick=()=>select(turn)
  if(!navigator.connection?.saveData)frames.forEach(prepare)
  if(details)details.onclick=()=>select(details)
  slider.oninput=()=>show(Number(slider.value))
  let start
  canvas.onpointerdown=event=>{
    canvas.setPointerCapture(event.pointerId)
    start={left:event.clientX,position}
  }
  canvas.onpointermove=event=>{
    if(!start||!canvas.hasPointerCapture(event.pointerId))return
    const steps=Math.round((event.clientX-start.left)/(canvas.clientWidth/sequence.length))
    const next=(start.position+steps%sequence.length+sequence.length)%sequence.length
    if(next!==position)show(next)
  }
  canvas.onlostpointercapture=()=>start=null
}
function showZoom(index){
  const large=document.createElement('button')
  large.className='zoom'
  large.ariaLabel='关闭大图'
  large.innerHTML=photo(index,false)
  large.onclick=()=>history.back()
  dialog.append(large)
  large.focus()
}
function changeBike(direction){
  if(dialog.querySelector('.zoom'))return
  const offset=activeBikes.indexOf(current)+direction
  const next=activeBikes[offset]
  if(next===undefined)return
  const grid=main.querySelector('.cards')
  if(offset>=grid.childElementCount)appendCards()
  history.replaceState({bike:next},'')
  openBike(next)
  const card=grid.children[offset]
  const rect=card.getBoundingClientRect()
  if(rect.top<0||rect.bottom>innerHeight-54)window.scrollBy(0,rect.top-(innerHeight-rect.height)/2)
}
let gesture
dialog.ontouchstart=event=>{
  gesture=event.touches.length===1&&!event.target.closest('.turning,.turnbar,button,.zoom,a')?event.touches[0]:null
}
dialog.ontouchend=event=>{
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
async function openBike(index){
  current=index
  const [cat,brand,series,name,year,id,image,sport,kind]=bikes[index]
  const hasViews=spinBikes.has(index)
  dialog.className=`tone${cardTone(index)}`
  dialog.setAttribute('aria-label',`${brand} ${name}`)
  dialog.innerHTML=`<div class="detail">
    <div class="cardhead"><span class="mark">${badge(brand)}</span>${saveButton(index)}<button class="close" aria-label="关闭">×</button></div>
    <div class="cardbody">
    <div class="media"><div class="visual">${photo(index,false,true)}</div>
    ${hasViews?`<div class="tabs"><button aria-pressed="true">实车</button><button data-turn aria-pressed="false">360°</button>${index===6765?'<button aria-pressed="false">细节</button>':''}</div>
    <div class="turnbar" hidden><input type="range" min="0" step="1" aria-label="切换角度"></div>`:''}
    <p class="muted"></p></div>
    <div class="identity"><small>${types[cat]}　/　${year||'年款待核'}</small><h2>${escapeText(name)}</h2></div>
    <section class="info" id="specs">正在读取档案…</section>${serial(index)}</div></div>`
  if(!dialog.open)dialog.showModal()
  else dialog.querySelector('.close').focus({preventScroll:true})
  dialog.scrollTop=0
  dialog.querySelector('.close').onclick=()=>history.back()
  const visual=dialog.querySelector('.visual')
  const hint=dialog.querySelector('.media p')
  if(hasViews)setupViews(index,visual,hint)
  visual.onclick=event=>{
    if(event.target.tagName!=='IMG') return
    history.pushState({bike:index,zoom:true},'')
    showZoom(index)
  }
  const body=dialog.querySelector('#specs')
  try{
    const spec=await getSpecs(index)
    if(current!==index)return
    body.innerHTML=describe(index,spec)
  }catch{
    body.innerHTML='<button>参数加载失败，点此重试</button>'
    body.querySelector('button').onclick=()=>openBike(index)
  }
}
dialog.onclose=()=>{
  if(dialog.open)return
  current=null
  dialog.replaceChildren()
  if(location.hash==='#garage')render(false)
  drainImages()
}
dialog.oncancel=event=>{event.preventDefault();history.back()}
dialog.onclick=event=>{if(event.target===dialog)history.back()}
if(history.state?.bike!==undefined){
  openBike(history.state.bike)
  if(history.state.zoom)showZoom(history.state.bike)
}
