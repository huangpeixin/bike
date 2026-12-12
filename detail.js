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
let disposeViewer
let current
function scriptFile(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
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
  const key=Math.floor(index/250)
  if(!chunks.has(key)) await scriptFile(`data/${key}.js`)
  if(chunks.size>8) chunks.delete(chunks.keys().next().value)
  return (await chunks.get(key))[index%250]
}
function describe(index,spec){
  const [cat,brand,series,name,year,id,image,sport,kind,last,official]=bikes[index]
  const {frame,groupset,brakes=[],drivetrain=[],suspension,wheels=[],motors,sizes,colors,parts,gearing}=spec
  const material=frame?.material_detail||translate(frame?.material)
  const group=[groupset?.manufacturer,groupset?.series,groupset?.electronic?'电子变速':''].filter(Boolean).join(' ')
  const activity=activities[sport]||sport
  const drive=drivetrain.map(value=>value.replace(/-(front|rear)$/,'')).join(' × ')
  const gear=gearing?.front?.join(' / ')
  const tire=unique(wheels.map(wheel=>wheel.bsd&&wheel.tire_width?`${wheel.tire_width}-${wheel.bsd}`:''))
  const summary=[material&&`车架材质为 ${material}`,group&&`搭载 ${group}`,drive&&/^\d+ × \d+$/.test(drive)&&`采用 ${drive} 传动`].filter(Boolean).join('，')
  const geometry=sizes.map(([label,values])=>{
    const facts=[['前伸量',values.reach],['堆高',values.stack],['轴距',values.wheelbase],['跨高',values.standover]].filter(pair=>pair[1]).map(pair=>pair.join(' ')).join(' · ')
    return field(label,facts)
  }).join('')
  return `<p>${escapeText(summary?summary+'。':'')}${blurbs[cat]}</p>${saveButton(index,true)}
    <dl>${field('系列',series+(official?'':'（按名称分组）'))}${field('年份',last&&last!==year?`${year} – ${last}`:year)}
    ${field('用途',activity)}${kind!=='bike'?field('车种',translate(kind)):''}${field('驱动',unique(spec.propulsion.map(translate)))}
    ${field('车架',material)}${field('套件',group)}${field('传动',drive)}${field('牙盘',gear&&gear+' T')}${field('飞轮',gearing?.rear?.length?gearing.rear.join(' – ')+' T':'')}
    ${field('刹车',unique(brakes.map(brake=>translate(brake.type))))}${field('车把',translate(spec.handlebar_type))}
    ${field('轮胎 ETRTO',tire)}${field('轮圈座径',unique(wheels.map(wheel=>wheel.bsd&&wheel.bsd+' mm')))}
    ${field('前避震',suspension?.front?.travel&&suspension.front.travel+' mm')}${field('后避震',suspension?.rear?.travel&&suspension.rear.travel+' mm')}
    ${motors.map(motor=>field('电机',[motor.manufacturer,motor.model,motor.rated_power&&motor.rated_power+' W',motor.max_torque&&motor.max_torque+' Nm'].filter(Boolean).join(' '))+field('电池',motor.battery?.capacity&&motor.battery.capacity+' Wh')).join('')}
    ${field('尺码',unique(sizes.map(size=>size[0])))}${field('配色',unique(colors))}</dl>
    ${geometry?`<details><summary>车架几何（mm）</summary><dl>${geometry}</dl></details>`:''}
    ${parts.length?`<details><summary>零件清单</summary><dl>${parts.map(([key,value])=>field(translate(key),value)).join('')}</dl></details>`:''}
    ${spec.description?`<details><summary>原文介绍</summary>${escapeText(spec.description)}</details>`:''}
    <a class="source" target="_blank" rel="noopener" href="https://github.com/bikeindex/bikebook/blob/4ef5189d7f3a5be8f92c486dec4a2da1ca5f631b/vehicle_models/${escapeText(id)}.json">BikeBook 原始档案 ↗</a>`
}
function stopViewer(){
  disposeViewer?.()
  disposeViewer=null
}
async function openBike(index){
  current=index
  const [cat,brand,series,name,year,id,image,sport,kind]=bikes[index]
  const canModel=kind==='bike'&&![8,10].includes(cat)
  dialog.innerHTML=`<button class="close" aria-label="关闭">×</button><div class="detail">
    <div class="media"><div class="visual">${photo(index,false)}</div>
    <div class="tabs"><button aria-pressed="true">实车图</button>${canModel?'<button aria-pressed="false" disabled>3D 结构</button>':''}</div>
    <p class="muted">${image?'点击图片放大':''}</p></div>
    <div class="info"><small>${types[cat]}　/　${escapeText(brand)}　/　${year}</small><h2>${escapeText(name)}</h2><div id="specs">正在读取档案…</div></div></div>`
  dialog.showModal()
  dialog.scrollTop=0
  dialog.querySelector('.close').onclick=()=>dialog.close()
  const visual=dialog.querySelector('.visual')
  const hint=dialog.querySelector('.media p')
  visual.onclick=event=>{
    if(event.target.tagName!=='IMG') return
    const large=document.createElement('button')
    large.className='zoom'
    large.innerHTML=photo(index,false)
    large.onclick=()=>large.remove()
    dialog.append(large)
    large.focus()
  }
  const body=dialog.querySelector('#specs')
  try{
    const spec=await getSpecs(index)
    if(current!==index)return
    body.innerHTML=describe(index,spec)
    if(!canModel)return
    const [real,model]=dialog.querySelectorAll('.tabs button')
    model.disabled=false
    real.onclick=()=>{
      stopViewer()
      visual.innerHTML=photo(index,false)
      hint.textContent=image?'点击图片放大':''
      real.ariaPressed='true'
      model.ariaPressed='false'
    }
    model.onclick=async()=>{
      if(model.ariaPressed==='true')return
      real.ariaPressed='false'
      model.ariaPressed='true'
      visual.textContent='正在加载…'
      hint.textContent='拖动旋转 · 滚轮缩放 · 结构示意，非原厂模型'
      try{
        if(!window.drawBike)await scriptFile('viewer.bundle.js')
        if(!dialog.open||current!==index||model.ariaPressed!=='true')return
        disposeViewer=window.drawBike(visual,cat,spec,index)
      }catch{
        visual.textContent='3D 加载失败，请检查浏览器 WebGL 支持'
      }
    }
  }catch{
    body.innerHTML=saveButton(index,true)+'参数读取失败，请使用新版浏览器并保留完整的数据目录。'
  }
}
dialog.onclose=()=>{current=null;stopViewer()}
dialog.onclick=event=>{if(event.target===dialog)dialog.close()}
