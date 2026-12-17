const materials=['','铝合金','钢','钛合金','复合材料','碳纤维','镁合金']
const uses={
  'road-aero':'气动','road-endurance-sportive':'耐力','road-climbing':'爬坡',
  'road-triathlon':'铁三','road-time-trial':'计时','mtb-cross-country':'越野 XC',
  'mtb-trail-all-mountain':'林道','mtb-enduro':'山地耐力','mtb-downhill':'速降',
  'atb-gravel':'砾石','atb-cyclocross':'公路越野','commuting':'通勤',
  'road-bike-touring':'公路旅行','mtb-bikepacking':'山地旅行'
}
const facetOptions={
  year:['年份',allYears],
  power:['动力',['','电助力','人力']],
  material:['车架',materials],
  use:['用途',uses]
}
const refine=document.querySelector('#refine')
const facets=document.querySelector('#facets')
const choices=document.querySelector('#choices')
const options=choices.querySelector('.options')
const facetKeys=Object.keys(facetOptions)
let facetRows=[]
let draft={}
let available={}
facets.innerHTML=facetKeys.map(key=>`<button data-key="${key}"></button>`).join('')
refine.onclick=()=>{
  draft=Object.fromEntries(facetKeys.map(key=>[key,filters[key]||'']))
  updateOptions()
  choices.showModal()
  openChoices(facetKeys.find(key=>draft[key])||'year')
}
function updateOptions(){
  available=Object.fromEntries(facetKeys.map(key=>[key,new Set()]))
  let hasResults=false
  for(const index of facetRows){
    const row=records[index]
    const code=attributes[index]
    if(matchesFacets(index,draft))hasResults=true
    if(row[4]&&matchesFacets(index,draft,'year')){
      for(let year=row[4];year<=lastYear(index);year++)available.year.add(year)
    }
    const power=Math.floor(code/10)
    if(power&&matchesFacets(index,draft,'power'))available.power.add(String(power))
    if(code%10&&matchesFacets(index,draft,'material'))available.material.add(String(code%10))
    if(uses[row[7]]&&matchesFacets(index,draft,'use'))available.use.add(row[7])
  }
  choices.querySelector('[data-apply]').disabled=!hasResults&&facetKeys.some(key=>draft[key])
}
function openChoices(key){
  if(!available[key].size&&!draft[key])key=facetKeys.find(field=>available[field].size||draft[field])||'year'
  const values=facetOptions[key][1]
  const entries=key==='year'?values.filter(year=>available.year.has(year)).map(year=>[String(year),year]):
    Object.entries(values).filter(([value,name])=>name&&available[key].has(value))
  choices.dataset.field=key
  updateDraft()
  options.innerHTML=[['','不限'],...entries].map(([value,name])=>
    `<button data-value="${value}" aria-pressed="${value===draft[key]}">${escapeText(name)}</button>`
  ).join('')
  const selected=options.querySelector('[aria-pressed=true]')||options.firstElementChild
  selected.focus({preventScroll:true})
  selected.scrollIntoView({block:'nearest'})
}
choices.onclick=event=>{
  const button=event.target.closest('button')
  if(event.target===choices||button?.closest('.choice-head'))return choices.close()
  if(!button)return
  if(button.dataset.key)return openChoices(button.dataset.key)
  if(button.hasAttribute('data-reset')){
    for(const key of facetKeys)draft[key]=''
    updateOptions()
    return openChoices(choices.dataset.field)
  }
  if(button.hasAttribute('data-apply')){
    choices.close()
    changeFilters(draft,header.dataset.mode!=='browse')
  }else if(button.hasAttribute('data-value')){
    draft[choices.dataset.field]=button.dataset.value
    updateOptions()
    for(const option of options.children)option.ariaPressed=String(option===button)
    updateDraft()
  }
}
options.onkeydown=event=>{
  const columns=getComputedStyle(options).gridTemplateColumns.split(' ').length
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key]
  if(!step)return
  event.preventDefault()
  options.children[[...options.children].indexOf(event.target)+step]?.focus()
}
function updateFacets(rows){
  facetRows=rows
  const count=facetKeys.filter(key=>filters[key]).length
  refine.dataset.count=count||''
  refine.querySelector('span').textContent=count?`筛选 ${count}`:'筛选'
  refine.classList.toggle('active',!!count)
  refine.disabled=!!filters.picker||!rows.length&&!count
}
function updateDraft(){
  for(const button of facets.querySelectorAll('[data-key]')){
    const key=button.dataset.key
    const [label,values]=facetOptions[key]
    const selected=key==='year'?draft.year:values[draft[key]]
    button.hidden=!available[key].size&&!draft[key]&&key!==choices.dataset.field
    button.ariaPressed=String(key===choices.dataset.field)
    button.textContent=selected||label
    button.classList.toggle('active',!!selected)
    button.ariaLabel=selected?`${label} ${selected}`:label
  }
}
function matchesType(index,cat){
  const [primary,,,,,,,sport]=records[index]
  if(!cat||Number(cat)===primary)return true
  switch(cat){
    case '0':return sport.startsWith('road-')
    case '1':return sport==='mtb'||sport.startsWith('mtb-')
    case '2':return sport==='atb-gravel'
    case '3':return sport==='commuting'
    case '4':return attributes[index]>=10&&attributes[index]<20
    case '6':return sport.startsWith('bmx')
    case '8':return sport.startsWith('cargo')
    case '9':return sport.includes('touring')||sport.includes('bikepacking')
    default:return false
  }
}
function matchesFacets(index,selection,except){
  const code=attributes[index]
  const {year,power,material,use}=selection
  return (except==='year'||!year||records[index][4]&&records[index][4]<=Number(year)&&lastYear(index)>=Number(year))&&
    (except==='power'||!power||Math.floor(code/10)===Number(power))&&
    (except==='material'||!material||code%10===Number(material))&&
    (except==='use'||!use||records[index][7]===use)
}
const yearTerm=/^(199[89]|20[012]\d)$/
const lookup=[]
const activity=index=>uses[records[index][7]]||types[records[index][0]]
const frameMaterial=index=>materials[attributes[index]%10]
let groupNames=[],groupCodes=''
function groupName(index){
  return groupNames[groupCodes.charCodeAt(index)]||regional[records[index][5]]?.[2].find(([label])=>label==='套件')?.[1]||''
}
function shortGroup(index){
  const name=groupName(index).replace(/^(Shimano|SRAM|Campagnolo)\s+/i,'')
  return name.length<=22?name:''
}
function brandOverview(brand){
  const label=aliases[brand]?.split(' ')[0]||brand
  brandButton.classList.add('brand-profile')
  brandButton.innerHTML=badge(brand)
  brandButton.ariaLabel=`${label}，切换品牌`
}
function searchMatches(ids,terms){
  if(!terms.length)return {ids}
  const words=terms.filter(term=>!yearTerm.test(term))
  if(!words.length)return {ids}
  if(/^(?:闪电|specialized)?sworks$/.test(words.join('')))return {ids:ids.filter(index=>records[index][1]==='Specialized'&&/\bs[ -]?works\b/i.test(records[index][3])),direct:true}
  const exactSeries=[],models=[],prefix=[],brands=[],seriesParts=[]
  for(const index of ids){
    const [,brand,series,name]=records[index]
    const item=lookup[index]??={brand:normalize(brand),series:normalize(series),name:normalize(name)}
    const modelWords=words.filter(term=>term!==item.brand&&!aliases[brand]?.split(' ').some(alias=>normalize(alias)===term))
    if(!modelWords.length){brands.push(index);continue}
    const text=modelWords.join('')
    if(text===item.series)exactSeries.push(index)
    else if(modelWords.includes(item.series))seriesParts.push(index)
    if(item.name===text)models.push(index)
    else if(item.name.startsWith(text)||modelWords.every(word=>(item.parts??=name.toLowerCase().split(/[\s/._-]+/)).includes(word)))prefix.push(index)
  }
  const oneBrand=items=>items.every(index=>records[index][1]===records[items[0]][1])
  if(brands.length)return {ids:brands,brand:oneBrand(brands)&&records[brands[0]][1]}
  if(exactSeries.length)return {ids:exactSeries,series:oneBrand(exactSeries)&&exactSeries.every(index=>records[index][2]===records[exactSeries[0]][2])}
  if(seriesParts.length&&!models.length&&words.some(word=>seriesParts.every(index=>normalize(groupName(index)).includes(word)))){
    return {ids:seriesParts,series:oneBrand(seriesParts)&&seriesParts.every(index=>records[index][2]===records[seriesParts[0]][2])}
  }
  if(models.length||prefix.length){
    const matches=[...models,...prefix]
    return {ids:matches,direct:models.length>0||matches.length<=24||groupSeries(matches).length===1,exact:new Set(models)}
  }
  return {ids,direct:ids.length<=12}
}
function modelLine(index){
  const [,brand,series,name]=records[index]
  if(brand==='Trek'&&series==='Fuel')return name.match(/^Fuel (EXe|EX|LX|MX|EX\+)(?=\s|$)/i)?.[0]
  if(brand==='Victoria')return name.match(/\b(Diamant|Trapez|Wave)\b/i)?.[0]
  if(brand==='Univega'&&series==='Alpina')return name.match(/^Alpina (HT|SL|E|LTD|H[Tt]S)\b/i)?.[0]
  if(brand==='Haibike')return name.match(/^(?:SDURO|XDURO) ([A-Za-z]+)/i)?.[1]
  if(brand==='BMC')return name.match(/\b(SLR 01|SLR01|SLR|SLR02|ALR|SLX|SL)\b/i)?.[0].replace(' ','')
  if(brand==='Cannondale')return name.match(/\b(Neo|Carbon|Alloy|Hi-MOD|SE|CX)\b/i)?.[0]
  if(brand==='Giant'||brand==='Liv'){
    const line=name.match(/\b(Advanced(?: SL\b| Pro\b| E\+)?|SLR\b|SL\b|Alliance\b|Composite\b)/i)?.[1]
    return line&&line.replace(/\w+/g,word=>word.length<=3&&word.toLowerCase()!=='pro'?word.toUpperCase():word[0].toUpperCase()+word.slice(1).toLowerCase())
  }
  if(brand==='Specialized'&&/^(Tarmac|Roubaix)$/i.test(series))return name.match(/\bSL\d+\b/i)?.[0].toUpperCase()
  if(brand==='Trek')return name.match(/\b(SLR|SL|ALR|AL|SSL)\b/i)?.[0].toUpperCase()
  if(brand==='Xds')return name.match(/^(?:X-LAB )?(?:AD|RS)\d+/i)?.[0]
  if(brand==='Canyon bicycles')return name.match(/\b(CFR|CF SLX|CF SL|CF|AL)\b/i)?.[0].toUpperCase()
  if(brand==='Specialized')return name.match(/\b(S-Works|Pro|Expert|Comp|Sport|Elite)\b/i)?.[0]
}
const seriesTrims={
  Giant:['ADVANCED SL','ADVANCED PRO','ADVANCED','COMPOSITE','SLR','SL'],
  Trek:['SLR','SSL','SL','ALR','AL'],
  'Canyon bicycles':['CFR','CF SLX','CF SL','CF','AL'],
  BMC:['SLR01','SLR02','SLR','SLX','SL','ALR'],
  Specialized:['S-WORKS','S-LEVEL','PRO','EXPERT','COMP','ELITE','SPORT'],
  Cannondale:['LAB71','HI-MOD','CARBON','ALLOY']
}
const kitLevels=[
  /\b(?:Dura[- ]?Ace|Red|Super Record|XTR|XX1?|XX SL)\b/i,
  /\b(?:Ultegra|Force|Record|XT|X0[1]?|GRX 8\d\d)\b/i,
  /\b(?:105|Rival|Chorus|SLX|GX|X9|X1|Eagle 90|Alfine|GRX 6\d\d)\b/i,
  /\b(?:Tiagra|Apex|Centaur|Deore|NX|X7|Eagle 70|Advent X|GRX 4\d\d)\b/i,
  /\b(?:Sora|Alivio|SX|X5|Cues|Nexus|Advent)\b/i,
  /\b(?:Claris|Acera|X4|Essa|2300)\b/i,
  /\bAltus\b/i,
  /\bTourney\b/i
]
function seriesGrade(index){
  const [,brand,series,name,,id]=records[index]
  const kit=groupName(index)||regional[id]?.[2].find(([label])=>/^(后变速器|后拨|指拨)$/.test(label))?.[1]||
    name.match(/\b(?:Dura[- ]?Ace|Ultegra|105|Tiagra|Claris|Sora|XTR|Deore(?: XT)?|SRAM (?:Red|Force|Rival|Apex|GX|XX1?))(?: (?:Di2|eTap|AXS))?\b/i)?.[0]||''
  const level=kitLevels.findIndex(pattern=>pattern.test(kit))
  const equipment=level<0?0:(kitLevels.length-level)*2+Number(/电变|Di2|AXS|eTap/i.test(kit))
  const maker=brand==='Liv'?'Giant':brand
  const trims=seriesTrims[maker]
  let line=modelLine(index)?.toUpperCase()
  let variant=0
  if(maker==='Giant'){
    const number=name.match(/\b(?:Advanced(?: SL| Pro)?|SLR?|Composite)(?: Disc)? (\d)\b/i)
    if(number)variant=10-Number(number[1])
  }else if(maker==='Trek'||maker==='Canyon bicycles'){
    variant=Number(name.match(/\b(?:SLR?|ALR?|CF(?: SLX?)?|CFR) (\d(?:\.\d)?)\b/i)?.[1]||0)
  }else if(maker==='Specialized'){
    line=name.match(/\b(S-Works|S-Level|Pro|Expert|Comp|Elite|Sport)\b/i)?.[1].toUpperCase()
  }else if(maker==='Cannondale'&&series==='SuperSix EVO'){
    line=name.match(/\b(LAB71|Hi-MOD)\b/i)?.[1].toUpperCase()||'CARBON'
    const number=name.match(/\b(?:EVO|Hi-MOD) (\d)\b/i)
    if(number)variant=10-Number(number[1])
  }else if(maker==='Xds'){
    const number=Number(name.match(/^(?:X-LAB )?(?:AD|RS)(\d+)/i)?.[1]||0)
    variant=number<10?number*100:number
  }else if(maker==='Merida Bikes'&&/^(REACTO|SCULTURA)$/i.test(series)){
    variant=/\bTEAM\b/i.test(name)?10000:Number(name.match(/\b\d{3,4}\b/)?.[0]||0)
  }
  const tier=trims?.indexOf(line)??-1
  const trim=tier<0?0:trims.length-tier
  return maker==='Xds'?[trim,variant,equipment]:[trim,equipment,variant]
}
function orderSeries(items){
  const grades=new Map(items.map(index=>[index,seriesGrade(index)]))
  return items.sort((left,right)=>{
    const first=grades.get(left),second=grades.get(right)
    return second[0]-first[0]||second[1]-first[1]||second[2]-first[2]||yearOrder(left,right)
  })
}
function spanYears(items){
  const dates=items.map(index=>records[index][4]).filter(Boolean)
  if(!dates.length)return ''
  const first=Math.min(...dates),last=seriesYear(items)
  if(last>first+1&&items.every(index=>lastYear(index)===records[index][4]&&[first,last].includes(lastYear(index))))return `${first}、${last}`
  return first===last?String(first):`${first}–${last}`
}
function seriesLines(items){
  if(items.length<6)return new Map()
  for(const label of [modelLine,frameMaterial,activity,shortGroup,modelYear]){
    const lines=new Map()
    const rest=[]
    for(const index of items){
      const line=label(index)
      if(!line){rest.push(index);continue}
      if(!lines.has(line))lines.set(line,[])
      lines.get(line).push(index)
    }
    const maxUnknown=label===modelLine ? 0.7 : 0.5
    if(lines.size<2||rest.length>items.length*maxUnknown)continue
    if(label===shortGroup&&lines.size>10)continue
    if(label!==modelYear){
      if(Math.max(...Array.from(lines.values(),group=>group.length))>items.length*.94)continue
      if(rest.length)lines.set('其他款',rest)
    }
    if(label===modelYear)return new Map([...lines].sort((left,right)=>seriesYear(right[1])-seriesYear(left[1])))
    return lines
  }
  return new Map()
}
const seriesNotes={
  'Bacchetta/Pronto':'把一把躺椅架在两个轮子上，大概就是 Pronto 的模样。脚踏搬到身体前方，后背也有了支撑。到了 2025 年款 Duetto，车架又往后长了一截，两个人可以靠着各自的椅背，一起踩着车去兜风。',
  'Freedom Concepts/Expedition':'有些孩子很想自己骑车，却很难在窄窄的车座上坐稳。Expedition 把靠背和座椅一起装上车，三轮版本还替骑手撑住了平衡。这样一来，孩子就能把注意力放在第一次踩动脚踏、自己选方向的快乐上。',
  'Hase bikes/PINO':'坐在双人车后座，眼前常常只有同伴的后背。PINO 把前座放低，让前面的人靠坐着，后面的人坐直掌舵。两个人看得见同一片风景，聊起天来也不用回头。独自出门时，前座还可以用来装行李。',
  'Trek/Trikester':'从 2004 年款看到 2015 年款，Trikester 一直有一对分得很开的后轮。它们和前轮在地上围出一个三角形，车停下也能站住。刚学骑车的小朋友可以慢慢琢磨，怎样一边蹬着脚踏，一边绕过眼前的弯。',
  'Specialized/Tarmac':'山顶终点要轻，平路冲刺又要快。闪电曾经分别用 Tarmac 和 Venge 来解这两道题。到了 SL7，车手可以骑同一辆车应付两种赛段。再看 SL8 的侧面，转向管往后挪了，车头便有了一个能分开气流的尖鼻子。',
  'Trek/Madone':'把两代 Madone 并排放在一起，能看出设计师藏东西的本领。第五代把刹车藏进了车架轮廓里，第七代却在车座下方开了一个洞。空气可以从这里穿过，托住车座的部分也能微微弯曲，替车手缓一缓路上的颠簸。',
  'Giant/Propel':'从侧面看，2013 年款 Propel Advanced SL 的车架管宽得很显眼。可站到终点线迎着它看，那些宽管又变成了窄窄的边。捷安特把管子做成类似机翼的形状，让空气顺着两侧滑过去。冲刺越快，这个小把戏就越有用。',
  'Giant/TCR':'1997 年，迈克·巴罗斯把公路车近乎水平的上管向后放低。车架的三角形变小了，用料也少了。这就是 TCR 名字里 Compact（紧凑）的由来。第二年，西班牙 ONCE 车队骑着它登上环法赛场。看 2022 年的 SLR，还能认出那条斜线。',
  'Specialized/Epic':'一辆车怎么分清，是车手在用力踩，还是石头从下面撞了一下？早期的 Epic 给后避震装了一颗叫 Brain 的「大脑」。平路上它让车身少些晃动，后轮撞上树根时，里面的小阀门才打开。车手可以一直握着车把，不用腾手去拨开关。',
  'Pinarello/Dogma F':'从车尾往前看，Dogma F 左右两边的管子竟然长得不太一样。秘密就在右脚旁边，链条只沿车架的一侧拉动后轮。皮纳瑞罗沿用了前几代 Dogma 的巧思，按照两边各自承受的力量去塑形，做出一辆看起来不对称、踩起来却追求平衡的车。',
  'Canyon bicycles/Aeroad':'画一辆公路车，车座下面通常是一根直管。画 Aeroad 时，笔尖得顺着后轮拐个弯。从 CF SLX 到 CFR，都能找到这道紧贴轮胎的弧线。它缩小了车架和转动的后轮之间的空隙，让迎面吹来的风更顺畅地绕过去。',
  'SCOTT/Addict':'如果一条爬山公路在半山腰变成了碎石路，该骑哪辆 Addict？这个从轻量公路车起家的系列，后来走出了不同的路线。RC 把重量省在爬坡时，Gravel 则把前叉和后轮旁的空间让给更宽的轮胎，让人有机会骑到柏油路尽头以外的地方。',
  'SCOTT/Spark':'翻到老款 Spark，能在车架中间找到一支后避震器。再看后来的车，它竟然消失了。设计师把避震器倒过来藏进车架下方，躲开了后轮甩起的泥沙。仔细看脚踏上方，那里留着一扇小盖板，打开才能见到它。',
  'Trek/Émonda':'第一代 Émonda 有一款整车只重 4.65 公斤，差不多是五瓶一升装的水。可山路总有几段缓坡，速度一起来，风也开始拖后腿。后来的 Émonda 把部分车架管压扁，想让爬坡手在坡度变缓时也保住好不容易争来的几秒。',
  'Giant/Revolt':'一头是平整的柏油路，另一头是铺满碎石的河滩。一辆 Revolt 怎样兼顾两头？在部分新款的后轮轴旁，有一块可以翻转的小零件。把后轮往前挪，车子转弯更灵活。往后挪，轮胎和车架之间就多出了装宽胎的空间。',
  'Cannondale/SuperSix EVO':'沿着老款 SuperSix EVO 的后轮轴向上看，两根细管一直伸到上管旁。后来，它们在半路就接上了座管。接头往下一移，上面能轻轻弯曲的那一段就长了。车手仍然骑着轻巧的爬坡车，遇上粗糙的沥青路却能少受些颠簸。',
  'Trek/Domane':'巴黎到鲁贝的路上，有一段段能把人颠离车座的石块路。2012 年，崔克听取车手坎切拉拉的意见，做出了 Domane。它让座管可以相对上管轻轻摆动，车轮跳起来，骑手还能坐稳踩踏。第二年，坎切拉拉就骑着它赢下了巴黎–鲁贝赛。',
  'Canyon bicycles/Endurace':'出发时轻轻趴在车把上很舒服，四个小时后，脖子和腰可能就有意见了。Endurace 让车手坐得更直一些，还在部分车款上把座管分成了两片。两片像叠起来的竹片一样滑动、弯曲，经过路面接缝时，车座也能让一让。',
  'Wilier/Filante':'跑得快的车，为什么偏偏把前叉做得这么宽？Filante 的设计师留意到，前轮的辐条也在飞快地搅动空气。把前叉两条腿向外挪，旋转的车轮和静止的叉腿之间就多出了一条风道，斜着吹来的风也有路可走。',
  'Canyon bicycles/Grail':'第一代碳纤维 Grail 有个让人过目不忘的双层车把。骑在碎石上，双手握住上层，中间就能像吊桥一样微微下沉。到了第二代，设计师更在意比赛时怎样把身体伏低，那座「吊桥」又变回了低矮的单层把。',
  'Giant/Defy':'一条铺得不太平的路，骑十分钟和骑一天是两回事。从 2009 年款一路看过来，Defy 把减轻疲劳的心思藏进了一根管子。后来出现的 D 形座管一面圆、一面平，受力时可以向后微弯，把一次次细小的震动缓下来。',
  'Cervélo/S5':'认出一辆 S5，最好的位置可能在终点线正前方。早期车把中央只有一根支撑，后来它分成两支，张开成字母 V。迎面来的空气可以从中间穿过，原来露在外面的线管也藏进了车头。冲刺手压低肩膀时，整辆车迎风的轮廓就更干净了。',
  'Specialized/Stumpjumper':'1981 年，想骑车冲下山坡的人常得自己凑零件改车。闪电把粗轮胎、宽车把和低速挡装到一起，让人能直接买到一辆开进山里的车。那时的 Stumpjumper 连避震前叉都没有。今天再看，两只轮子都能跟着树根和石块上下跳动了。',
  'Specialized/Roubaix':'巴黎–鲁贝赛的石块路能把车手的手掌震得发麻。闪电干脆借了终点城市的名字，给这辆车取名 Roubaix。早期车架上能找到一小块一小块的软垫，后来车把下方又藏进了弹簧。前轮在石头上跳，握把的双手却能少跟着跳几下。',
  'Giant/Trance':'骑进树林，前轮刚爬过树根，后轮又撞了上去。看 2007 年款 Trance 0 的车架中间，有两根很短的连杆。它们一起转动，让后轮能向上退让，再伸回地面。后来有了电助力版本，这套让轮胎跟着地形走的办法依然认得出来。',
  'Merida Bikes/REACTO':'瑞克多的车架里藏着一滴被切掉尾巴的水。早期破风车常把管子做成细长的水滴形，可尖尾巴也要占空间、添重量。美利达把尾端削平，让气流沿着前半段滑过。于是从侧面看，车架管又深又宽，从后面看却只有一道窄窄的平边。',
  'Trek/Fuel':'对许多爱骑林道的人来说，最好玩的几分钟下坡，得先花很久才能爬上去。2003 年款 Fuel 100 已经有前后避震，专门对付路上的坑洼。后来 Fuel EXe 在脚踏旁多了一台小电机，悄悄帮上一点力，让骑手还有兴致再爬一次、再玩一趟。',
  'Colnago/Y1Rs':'在 2024 年亮相的 Y1Rs 上，试着从车座往下画一条线，画到半路就会碰到空气。设计师把车座单独托在一根向后伸出的短管上。这样一来，下面那根管子就能顺着后轮弯下去，不必为了接住车座而离开轮胎。',
  'Orbea/Oiz':'越野赛过去常在长坡上分出胜负，如今赛道里还排着石阶、树根和落差。Oiz 的设计师遇到了一道难题，怎样让车手下坡敢放开手脚，上坡又不必拖着沉重的车架？后来的比赛款给前后轮都留出了 120 毫米的避震行程。',
  'Canyon bicycles/Ultimate':'把 Ultimate 和同门的 Aeroad 并排看，一个管子纤细，一个侧面宽阔。轻巧的 Ultimate 原本最擅长陪车手爬长坡。可翻过山顶，往往还有一大段迎风的路。后来它也把线管收进车头，保留了细巧的轮廓，又少了几根兜风的线。',
  'BMC/Teammachine':'找找两代 Teammachine 的刹车藏在哪儿。2013 年的 SLR 01 把刹车架在轮胎上方，捏下手柄就夹住轮圈。到 2019 年的 ALR DISC ONE，刹车已经搬到轮轴旁，专门夹一张金属碟片。轮圈溅满雨水，刹车也有了自己的工作面。',
  'Giant/Reign':'从陡坡往下看，前轮越过石阶的一瞬间，身体很容易往前扑。看 2007 年的 Reign 0，再看后来的 SX，前轮都远远探在车把前面。斜伸出去的长前叉给车手留出移动重心的空间，落地时还能缩进去一大截，接住那一下冲击。',
  'Specialized/Diverge':'碎石路上的车手常常得站起来，用膝盖替自己减震。Diverge 最早给宽胎留足空间，后来 STR 又试了个大胆的办法，让托着车座的管子也能前后摆动。车轮一路跳过小石头，骑手却可以继续坐着，稳稳地把脚踏一圈圈踩下去。',
  'Bianchi/Specialissima':'青绿色很容易让人认出比安奇，认出这辆爬坡车的年代却要看车轮。2019 年的 Dura Ace 款靠夹住轮圈减速，2021 年的 Di2 款在轮心旁多了金属碟片。爬到山顶之后还有长长的下坡，轻快地上山和稳当地下山同样重要。',
  'Cannondale/Scalpel':'有些 Scalpel 的前轮只靠左边一条叉腿撑着，右边完全敞开。车架后面也有一道有趣的减法题。早期设计让连接后轮的细管自己弯曲，替代一部分沉重的活动关节。越野车既要翻石头又要抢着上坡，车架上省下几克，车手就能少扛几克。',
  'Colnago/C68':'许多碳纤维车架在模具里一次成形，C68 却保留了科尔纳戈 C 系列像拼积木一样的做法。工匠先分别做好几段车架，再把它们接成一辆车。看看 Road 和 Gravel 的轮胎旁边，同一种手艺，也能给不同的路面留出不同宽度的空间。',
  'Specialized/Aethos':'在公路赛车的管子越做越扁的时候，Aethos 却用回了老式赛车那样的细圆管。设计师把功夫花在管子相接的地方，让一层层碳纤维顺着圆滑的转角铺过去，少用一些补强材料。看起来很朴素的轮廓，正是车架能做得这么轻的秘密。',
  'Colnago/V4Rs':'从 V3Rs 到 V4Rs，职业车手也参与了选车架。他们把不同的样车骑进比赛，比较爬坡时的轻快和冲刺时的支撑。最终留下的这一款，后来陪着波加查在 2024 年先穿上环意的粉衫，又把环法的黄衫带到了终点。',
  'Specialized/Turbo Levo':'给林道山地车添上电机和电池，最棘手的问题是这些重量该放在哪儿。2017 年的 Levo 把电池收进斜着的粗管，电机放在两脚之间。这样爬坡有人帮忙，到了下坡，沉甸甸的部分也靠近车身中下方，方便骑手左右压弯。',
  'Specialized/P.Slope':'腾空时，车手希望车子小巧得能在身下转一圈。落地时，又盼着它像大山地车一样接住冲击。P.Slope 在低矮的车架里挤进了一支短短的后避震器。仔细看车座下方，就能找到这辆土坡车为落地准备的小机关。',
  'Specialized/P.3':'在土坡场上，P.3 的车座低得让人怀疑怎么坐。其实从冲上坡面到腾空落地，车手大半时间都站在脚踏上。翻看 2004 和 2014 年款，低低的上管一直给双腿留着一大片空地，方便车手在空中把车拉近身体，再推回脚下。',
  'Merida Bikes/SCULTURA':'美利达有两位性格不同的公路车兄弟。斯特拉擅长爬长坡，瑞克多喜欢在平路上冲刺。到了第五代，斯特拉向兄弟借了一招，把车把前面绕来绕去的线管藏进车头。山顶过后还有迎风的平路，轻巧的车架也有了破风的本领。',
  'Xds/AD':'把喜德盛 2025 年的 AD450 和 2026 年的 AD300 放在一起，先找找车把前面的线。AD300 把刹车油管和变速线收进一体式车把，再从车头引进铝合金车架。手指一拨，后轮边的链条照样换挡，中间的路却几乎全藏起来了。',
  'Xds/X-LAB AD':'自行车也会穿队服。翻看喜德盛的 AD9，能找到比赛纪念款，还能找到品牌三十周年纪念款。盖住车架上的颜色和字样，再看前叉、车头和后轮前的弧线，仍能认出同一家族的轮廓。颜色记下了不同的日子，车形留下了比赛的线索。',
  'Pardus/ROBIN':'大人弯下腰就能握住的弯把，换成小朋友可能要伸直胳膊才够得着。瑞豹把 ROBIN 做成了从成人赛车到 KIDS 童车的一家子。顺着车座到车把的距离看过去，小车把两个位置拉近了，也把趴低身体骑公路车的乐趣留了下来。',
  'Winspace/M6':'2026 年的两辆银贝斯 M6，变速器上都写着 105，手指拨一下，里面发生的事却不同。机械版靠一根细钢线拉动变速器，Di2 版则把指令交给小电机。听后轮旁边那一声轻响，就知道是谁把链条送上了下一片齿轮。',
  'Brompton Bicycle/C Line':'1975 年，安德鲁·里奇在伦敦的卧室里琢磨，怎样把自行车折得更小。窗外的布朗普顿礼拜堂给了车子名字。今天的 C Line 还会这套三折戏法，后轮翻到车架底下，前轮再折回来，沾着油的链条刚好夹在里面，拎上火车也不容易蹭脏裤腿。',
  'Giant/Anthem':'在山地越野赛里，刚刚超到前面的车手，可能被一段乱石路又颠回了后面。捷安特给 Anthem 装上后避震，却一直想把它做得更轻。后来的 Advanced Pro 让碳纤维后叉自己微微弯曲，省去一组连杆，爬坡时也能少带一点重量。',
  'Canyon bicycles/Spectral':'如果把上山和下山看得一样有趣，山地车该用多大的轮子？在 Spectral 家族里能找到一种特别的搭配，前轮大，后轮小。大前轮容易滚过横在路上的树根，小后轮则给骑手的身体留出更多往后移的空间。',
  'BMC/Fourstroke':'陡坡前，山地车手常常得先把屁股压在车座上，才能让升降座管缩下去。Fourstroke 的部分比赛款把这件事交给了压缩空气。车手按一下车把上的按钮，车座就会自己降下来，双腿能立刻腾出地方应付下坡。',
  'Specialized/Allez':'Allez 在法语里是一声「加油！」，路边观众常常这样给车手打气。从早年的钢架到后来的铝合金车架，这个名字陪许多人骑上了第一辆弯把公路车。再看 Sprint 版本，宽扁的管子和低下去的后叉，已经有了同门 Tarmac 的影子。',
  'Cannondale/Topstone':'骑上碎石路，想让后轮能跳动，是不是一定得装一根大弹簧？一些碳纤维 Topstone 在座管中间安了一根转轴。后轮压上凸起时，后叉能绕着它轻轻转动，车架本身也跟着弯一点。这套藏在车架里的机关叫 Kingpin。',
  'Bianchi/Oltre':'公路车手常把手肘往里收，好让迎面吹来的风绕过身体。比安奇在 Oltre RC 上也试着替双腿挡风。仔细看车头两侧，会发现像小耳朵一样突出的导流片。它们把空气向外引，想在车手双腿前方留出一片风小些的地方。',
  'Canyon bicycles/Lux':'越野马拉松一骑就是几个小时，最怕水喝光了还没到补给站。全避震山地车的车架中央通常挤着一支避震器。Lux 把它贴近上管横着安放，下面就腾出了一块三角形的地方，部分车架甚至装得下两只大水壶。',
  'Trek/Checkpoint':'在美国中部的乡间，笔直的公路一转弯，常常就成了望不到头的碎石路。Checkpoint 把宽胎和长途旅行需要的安装孔放在一起。看看前叉两旁和车架上方那些小圆点，装上水壶和车包，就能把一日骑行变成一趟过夜旅行。',
  'Cannondale/Synapse':'一整天的公路骑行里，最让人分心的有时是身后驶来的车。后来的 Synapse 在部分版本上把尾灯和后方雷达装到一起，再用车架上的一块电池统一供电。原先出发前得分别充电的几件装备，现在有了同一个插头。',
  'BMC/Roadmachine':'比赛结束，赛车可以被抬上队车。长途骑行的人却得自己带着工具回家。新一代 Roadmachine 的部分车款把一扇小门藏在水壶架下面。拿开水壶架，补胎工具就能顺着开口放进粗粗的下管，过弯时也不会在背上晃。',
  'SCOTT/Foil':'老款 Foil 最好认的是深深的车架管，它们让气流沿着车身滑过去。后来设计师又在车座下动起脑筋，把部分新款的座管分成内外两层。外面维持破风的轮廓，里面那一层却可以轻轻弯曲，坐着冲过粗糙路面时就没那么颠了。',
  'SCOTT/Scale':'在越野赛起点，把 Scale 和 Spark 放在一起，找找哪辆少了一支避震器。Scale 把后轮直接连在车架上，省下了后避震和一串活动关节。换来的好处是爬坡轻快，到了乱石路，骑手就得多靠弯曲的膝盖帮忙。',
  'BMC/Kaius':'有的砾石车要驮着行李露营，Kaius 惦记的却是碎石路上的终点线。它把公路赛车上低低的车头和足够容纳宽胎的前叉放到了一起。遇见长直路，车手能俯身迎风。遇见碎石，宽胎又可以帮忙稳住方向。',
  'Colnago/V5Rs':'沿着 V4Rs 的轮廓再减掉一点重量，哪里还能动刀？到了 V5Rs，科尔纳戈把车头做得更窄，也重新安排了碳纤维铺叠的方向。职业车手要在山坡上一遍遍站起来加速，车架既得轻，脚下用力的地方还得撑得住。',
  'Canyon bicycles/Grizl':'同一家族的 Grail 想在碎石路上快一点，Grizl 则想知道这条路能通到多远。看看它前叉两侧排成一列的小孔，那里能固定装行李的支架。把睡袋和衣物分到前轮两边，骑手就不用背着一大包东西去翻山了。'
}
const ridingNotes={
  'road-aero':'冲刺手一低头，头盔、肩膀和车把几乎连成一条线。破风车也得想办法缩小迎风的轮廓。',
  'road-endurance-sportive':'骑过一百公里，平时感觉不到的细小震动也会让双手发麻。耐力公路车得让人到傍晚还愿意骑下去。',
  'road-climbing':'山路绕了一圈又一圈，车手每向上爬一米，都得把整辆车也抬高一米。这就是爬坡车珍惜每一克重量的原因。',
  'road-triathlon':'刚游完泳就要上车，骑完还得跑步。铁人三项选手把前臂搁在车把上，收拢肩膀，想给最后一段留点力气。',
  'road-time-trial':'个人计时赛里，前面没有队友替你挡风。车手把身子伏得很低，独自追赶的对手是秒表。',
  'track-racing':'场地赛的弯道高高翘起，车手一圈圈掠过同一条终点线。弯道上抢到的半个轮子，可能就是整场比赛的差距。',
  'track-pursuit':'追逐赛的两名对手从跑道两边同时出发。相隔半圈，谁先赶上对方，谁就能提前结束比赛。',
  'mtb-cross-country':'越野赛一圈里，上坡要抢位置，下坡又要绕开碎石。车手刚刚坐下发力，转眼就得站起来越过树根。',
  'mtb-trail-all-mountain':'树林里的小路常常只有一辆车宽。刚刚绕开一棵树，前轮就得翻过下一道露出地面的树根。',
  'mtb-enduro':'山地耐力赛有个有趣的规矩，许多爬坡路段只限时，真正比快的是下坡。骑手得带着同一辆车完成两件事。',
  'mtb-downhill':'速降比赛从山上出发，车手很少有机会坐下。石头接着石头，车轮得在下一次撞击到来前重新贴回地面。',
  'atb-cyclocross':'公路越野车有时会骑到车手肩上。遇到一排挡板或一段深泥，扛起车跑几步，反而比留在车座上更快。',
  'bmx-race':'起跑门一倒，小轮车手就冲向一串土坡。让车轮贴着坡背压下去，有时比高高飞起来更快。',
  'bmx-freestyle':'自由式小轮车手会把斜坡当成跳板。车身得在短短的腾空时间里跟着人转动，再稳稳回到脚下。',
  'bmx-flatland':'一小片平地就是舞台。车手把重心移到一个轮子上，另一只轮子便能绕着它画出一道圆弧。',
  dj:'土坡车手在坡顶把车拉起，落地前再把前轮对准下一个斜面。低矮的车身给双腿让出了空当。',
  'cargo-child-carrying':'早晨送孩子去学校，后座多了一位会动的小乘客。起步、转弯和停稳，都得给乘客多留一点余地。'
}
const rideByType=[
  '公路骑行最舒服的一刻，是车轮安静地向前滚，两脚像节拍器一样交替落下。麻烦在于，路面和坡度总在变。',
  '土路上最难对付的，往往是弯道里的那一小片松土。山地车得让人选准路线，再稳稳地骑过去。',
  '柏油路到了尽头，前方还有一条撒满碎石的小路。砾石车想让人保留公路上的轻快，也有继续往前探路的底气。',
  '从家门口骑到车站，也许只有两公里，却要拐好几个弯，停下来再起步好几次。通勤车的本领就藏在这段路里。',
  '回家的最后一段上坡，车筐里装着刚买的东西，两条腿也有些累了。这正是电助力车能帮上忙的时候。',
  '一趟旅程里，有时车载着人，有时人拎着车。折叠车展开得好骑，收起来还得挤进座位旁的空当。',
  '在小轮车场上，车手常常离开车座，站在脚踏上移动身体。紧凑的车身给膝盖和手臂留出了做动作的地方。',
  '学骑车时，孩子得同时照顾脚下的踏板和眼前的路。车把离得近一点，手臂就能留点弯，转弯时也更从容。',
  '空车去市场，装着一周的菜回来。同一辆货运车，去时和回来的重量相差不少，起步和转弯却都得稳当。',
  '一趟骑行要带上换洗衣服、食物，甚至还有帐篷。旅行车每天清早都得驮着这些行李，陪骑手翻过下一座山。',
  '同样是靠双脚带动车轮，车座、车把和脚踏换个位置，身体发力的方式就会跟着改变。'
]
const specialBikes={
  tandem:'两个人踩着同一辆车，最先要学会的是商量。前面的人看见坑洼，得提前喊一声，好让后面的伙伴也做好准备。',
  tricycle:'普通自行车停下时得伸脚撑地。三轮车让三个接地点围出一个三角形，骑手可以停在原地，慢慢决定往哪边走。',
  recumbent:'把车座换成一张有靠背的椅子，再把脚踏移到身前，人就能躺着骑车。背部有了依靠，手掌也少承担了一部分体重。',
  unicycle:'少了一个轮子，前后平衡也得自己管。独轮车手稍稍前倾，脚下就得及时多踩一点，让车轮赶回身体正下方。',
  'balance-bike':'把脚踏拿掉，孩子反而能先学会骑车里最难的一件事。两脚蹬地加速，再轻轻抬起，滑出去的几秒钟就是第一次自己掌握平衡。',
  'cargo-rear':'把后轮附近的载物区拉长，自行车就有了自己的小货厢。装上行李后，骑手仍然能从车把上方看清前面的路。',
  'cargo-trike':'要把一箱东西搬上车，得先让车站稳。三只轮子在地上撑出一个三角形，双手就能腾出来照顾货物。',
  'cargo-trike-rear':'两只后轮之间留出了一块装货的地方。停车卸货时，车身有三处支撑，骑手就能把双手都腾出来。'
}
let brakeCodes='',storyFacts={}
const brakeNames={R:'圈刹',H:'油压碟刹',D:'机械碟刹',C:'倒踩刹车'}
const brakeDesign={
  R:'刹车时，两块刹车皮夹住轮圈，车轮就慢了下来。',
  H:'捏下刹把，油管里的压力就会推动刹车片夹紧碟片，手指不用太费力。',
  D:'捏下刹把，钢线就会拉动刹车片，夹住车轮中心附近的碟片。',
  C:'刹车藏在后轮中心，脚踏板往回一踩就能减速。'
}
const frameDesign={
  '钢':'钢管里面是空的，外面一圈薄薄的管壁就能撑起人和车的重量。这也是许多老式钢车架看起来那么纤细的缘故。',
  '铝合金':'把一张纸卷成粗筒，它就不容易弯了。铝合金密度低，设计师也能用类似的办法，把车架管做粗，同时控制重量。',
  '钛合金':'钛比钢轻，表面还会自己长出一层薄薄的保护膜。许多钛车架干脆露出金属本来的灰银色。',
  '碳纤维':'碳纤维像一束束细线，顺着线的方向特别能承受拉力。把它们朝不同方向交叠起来，就能在车架受力大的地方多加几层。',
  '复合材料':'把不同材料结合起来，可以让擅长承受拉力的部分沿着受力方向排列，再由周围的材料把它们固定在一起。',
  '镁合金':'同样大小的一块金属，镁比铝还轻。做车架时就能多留一些材料给受力大的接头，又不至于让整辆车太沉。'
}
function storyModel(index,previous){
  const [,brand,series,model,year]=records[index]
  if(previous!==undefined&&records[previous][3]===model)return `${year} 年的同名款`
  const name=model||series
  if(name.length>26)return `${year?year+' 年的':''}${previous===undefined?'一款 '+series:'另一款车'}`
  return `${year?year+' 年款 ':''}${name.length<5||name===series&&name.length+brand.length<19?brand+' ':''}${name}`.trim()
}
function storyScene(index){
  const [category,,,,,,,sport,kind]=records[index]
  return specialBikes[kind]||([5,7,8].includes(category)?rideByType[category]:ridingNotes[sport])||rideByType[category]
}
function designChange([field,first,before,last,after,speeds]){
  const start=storyModel(first)
  const end=storyModel(last,first)
  if(field==='rings')return `前面的齿盘少了，爬坡用的轻挡去哪儿了？${start} 的脚踏旁有${before===3?'三':'两'}片齿盘，${end} 只剩一片。再看后轮，那里排着 ${speeds} 片齿轮。链条往大齿轮上一挪，踩起来就轻了，左手也不用再管前面换挡。`
  if(field==='travel')return `车轮撞上一块石头，前叉能往回缩多少？${start} 留了 ${before} 毫米，${end} 则有 ${after} 毫米。${after>before?'多出的这段距离，能让前轮越过更大的起伏，双手不必一下接住全部冲击。':'行程长能给落地多留点余地，短一些则更容易在用力踩踏时保持车头平稳。'}`
  if(field==='width')return `${start} 的轮胎宽 ${before} 毫米，${end} 则是 ${after} 毫米。这 ${Math.abs(after-before)} 毫米有什么用？宽胎通常能装下更多空气，可以降低胎压，让橡胶顺着地面的小凸起变形，少把震动传给骑手。`
  return `沿着链条找到后轮，${start} 这里排着 ${before} 片齿轮，${end} 则有 ${after} 片。为什么要挤进这么多齿轮？如果最轻和最重的挡位相近，中间多出几级，坡度稍有变化，双脚也能维持原来的节奏。`
}
function designDetail([field,index,value]){
  const name=storyModel(index)
  if(field==='internal')return `${name} 把 ${value} 个挡位藏在后轮中心。外面看着只有一片齿轮，里面却有好几颗小齿轮绕着中间那颗转，像个小小的太阳系。`
  if(field==='climb'){
    const [front,rear]=value
    return `${name} 用 ${front} 齿的牙盘带动后轮的 ${rear} 齿大飞轮，脚踩一圈，后轮只转约 ${(front/rear).toFixed(2)} 圈。多踩几圈，就能省些爬坡的力气。`
  }
  if(field==='bar')return `${name} `+['','用的是横把。双手向两边分开，离转向的轴心远了一些，像推门时把手放在远离门轴的一边，转动起来就省力。','用了向下弯的车把。同一根管子，上面能扶，中间能握，下面还能勾住。骑得久了，换个握法就能让手腕歇一歇。','把车把两端弯向了骑手。双手跟着往回收，肩膀放松下来，抬头看路也更自然。'][value]
  if(field==='travel')return `${name} 的前叉有 ${value} 毫米行程。${value>=140?'前轮落地时，前叉先缩进去，再慢慢伸出来。原本一瞬间的撞击被分摊到这段距离里，双手就容易稳住车把。':'车轮碰到凸起时，前叉能向里缩，让车轮往上走，车把却不用跟着跳那么高。'}`
  if(field==='torque')return `${name} 的电机最大扭矩是 ${value} 牛·米。想想用扳手拧一颗很紧的螺丝，扭矩说的就是那股转动的劲儿。从坡底起步时，这股劲儿尤其有用。`
  if(field==='speeds')return `${name} 的后轮旁排着 ${value} 片齿轮。上坡换到大齿轮，脚下就轻一些。平路换回小齿轮，同样踩一圈，车子能走得更远。`
  const tire=value>=80?'这么宽的胎装得下很多空气。遇上沙地，调低胎压能让轮胎摊开一点，像穿着雪鞋走路，脚下就不容易陷进去。':
    value>=45?'轮胎里装着一圈厚厚的空气。压到石子时，橡胶可以顺着石子的形状凹进去，车轮就不用整个往上跳。':
    value>=32?'看起来不起眼的几厘米，里面藏着一圈空气。过路面接缝时，先变形的是轮胎，传到车座上的那一下就轻了。':
    '两条窄胎每次只用一小块橡胶接触地面。胎压越高，这块地方越小，路面稍有不平，双手也就越容易感觉到。'
  return `${name} 用了 ${value} 毫米宽的轮胎。${tire}`
}
function storyMaterial(index){
  const local=regional[records[index][5]]?.[2].find(([key])=>key==='车架材料')?.[1]
  return frameDesign[local]?local:frameMaterial(index)
}
function seriesIntro(family){
  return seriesStory(family).replace(/([\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g,'$1')
}
function seriesStory(family){
  const [,brand,series]=records[family[0]]
  const note=seriesNotes[`${brand}/${series}`]
  if(note)return note
  const facts=storyFacts[Math.min(...family)]
  if(facts?.length>3)return designChange(facts)
  const dated=family.filter(index=>records[index][4]).sort((left,right)=>records[left][4]-records[right][4])
  const rim=dated.find(index=>brakeCodes[index]==='R')
  const disc=rim===undefined?undefined:dated.findLast(index=>records[index][4]>lastYear(rim)&&
    records[index][0]===records[rim][0]&&['H','D'].includes(brakeCodes[index]))
  if(disc!==undefined)return `找一找刹车搬到了哪里。${storyModel(rim)} 靠两块刹车皮夹住轮圈减速，${storyModel(disc,rim)} 却把刹车移到了轮轴旁。那里多了一张专门用来刹车的金属碟片，雨天骑过水洼，轮圈上的积水就不容易干扰刹车了。`
  const early=dated.find(index=>frameDesign[storyMaterial(index)]&&storyMaterial(index)!=='复合材料')
  const late=early===undefined?undefined:dated.findLast(index=>records[index][4]>lastYear(early)&&
    records[index][0]===records[early][0]&&frameDesign[storyMaterial(index)]&&storyMaterial(index)!=='复合材料'&&storyMaterial(index)!==storyMaterial(early))
  if(late!==undefined)return `车漆下面藏着一个区别。${storyModel(early)} 用${storyMaterial(early)}车架，${storyModel(late,early)} 用${storyMaterial(late)}车架。${frameDesign[storyMaterial(late)]}`
  if(facts&&facts[0]!=='bar'){
    const [field,index]=facts
    const climbScenes={
      0:'公路拐过弯突然变陡，车手的脚步却没乱。看看链条两头的齿轮，就知道这个轻快的节奏从哪儿来。',
      1:'陡坡上要是猛踩一脚，后轮很容易在松土上打滑。山地车手常会提前换到轻挡，坐稳了慢慢踩。',
      2:'碎石爬坡有个小窍门，坐着均匀地踩，让后轮一直压住地面。要做到这一点，车手得有个足够轻的挡位。',
      9:'驮着帐篷翻山，骑手宁可慢一点，也想把力气留给明天。旅行车最轻的那个挡位，这时就派上了用场。'
    }
    return (field==='climb'?climbScenes[records[index][0]]:storyScene(index))+designDetail(facts)
  }
  const sample=early??family.find(index=>frameDesign[storyMaterial(index)]||brakeNames[brakeCodes[index]])??family[0]
  const name=storyModel(sample)
  const scene=storyScene(sample)
  const material=storyMaterial(sample)
  if(frameDesign[material])return `${scene}${name} 选用了${material}车架。${frameDesign[material]}`
  const brake=brakeCodes[sample]
  if(brakeNames[brake])return `${scene}${name} 用的是${brakeNames[brake]}。${brakeDesign[brake]}`
  if(facts&&records[facts[1]][8]==='bike')return storyScene(facts[1])+designDetail(facts)
  if(records[sample][8]==='balance-bike')return `${scene}在 ${name} 上，孩子的双脚还兼任小小的起落架。车慢下来时，只要把脚放回地面，就能重新站稳。`
  if(records[sample][8]==='unicycle')return `${scene}在 ${name} 上，脚踏就在轮轴两端。少了连接前后轮的链条，双脚轻轻往回带一点，也能直接改变车轮的转动。`
  if(records[sample][8]==='recumbent')return `${scene}看看 ${name} 靠背的角度。身体躺得越低，迎风的面积通常越小，眼睛看出去的风景也跟着低了下来。`
  return `${scene}看 ${name} 的侧面，车座、车把和脚踏之间的距离，决定了骑手要把身体往前倾多少，双腿又能伸展到哪里。`
}
function seriesOverview(items,lines){
  if(!items.length)return
  for(const [label,group] of lines){
    const matches=group.filter(index=>matchesFacets(index,filters))
    if(matches.length)lines.set(label,matches)
    else lines.delete(label)
  }
  const showLines=lines.size>1||lines.has(filters.line)
  const labels=[...lines.keys()]
  if(labels.every(line=>/^SL\d+$/.test(line)||line==='其他款')){
    labels.sort((left,right)=>(Number(right.slice(2))||0)-(Number(left.slice(2))||0))
  }
  const choices=showLines?labels.map(line=>
    `<button data-line="${escapeText(line)}" aria-pressed="${line===filters.line}">${escapeText(line)}</button>`
  ).join(''):''
  const [,brand,series]=records[items[0]]
  const family=[]
  records.forEach((row,index)=>{
    if(row[1]===brand&&row[2]===series)family.push(index)
  })
  const restricted=items.length<family.length
  const summary=[!restricted&&spanYears(items),`${items.length} 款`].filter(Boolean).join(' · ')
  const brandLink=linkTo({brand,series:'',query:'',year:'',cat:'',material:'',power:'',use:'',saved:''})
  const stripMarkup=showLines?`<div class="lines"><button data-line="" aria-pressed="${!lines.has(filters.line)}">全部</button>${choices}</div>`:''
  const compare=items.length>1||comparison?'<button data-compare>对比</button>':''
  const maker=`<a class="maker" href="${brandLink}">${escapeText(aliases[brand]?.split(' ')[0]||brand)}</a>`
  const searching=header.dataset.mode==='search'
  const compact=!searching&&showLines&&!restricted&&series.length<=20
  if(compact)pageTitle.insertAdjacentHTML('beforeend',`<small>${maker} · ${escapeText(summary)}</small>`)
  const info=compact?stripMarkup:`<div>${maker}${searching?`<strong>${escapeText(series)}</strong>`:''} <small>${escapeText(summary)}</small>${restricted?'<button data-all-series>完整系列</button>':''}</div>`
  const films=seriesFilms(brand,series,filters.line)
  const intro=`<p class="series-intro">${escapeText(seriesIntro(family))}</p>`
  const toolbar=`<div class="overview">${info}${films}${compare}</div>`
  main.querySelector('.wrap').insertAdjacentHTML('afterbegin',compact?intro+toolbar:toolbar+intro+stripMarkup)
  const strip=main.querySelector('.lines')
  if(strip&&filters.line)strip.scrollLeft=strip.querySelector('[aria-pressed=true]').offsetLeft-45
  return showLines?lines.get(filters.line):null
}
function fullSeries(index){
  const [,brand,series]=records[index]
  changeFilters({brand,series,line:'',cat:'',year:'',power:'',material:'',use:'',query:'',saved:'',picker:''},dialog.open)
}
let comparison=null
function updateComparison(){
  const button=main.querySelector('[data-compare]')
  if(!button)return
  button.textContent=comparison?`取消对比 ${comparison.length}/2`:'对比'
  button.ariaPressed=String(!!comparison)
  for(const card of main.querySelectorAll('[data-bike]')){
    card.classList.toggle('selected',!!comparison?.includes(Number(card.dataset.bike)))
  }
}
function compareBike(index){
  if(comparison.includes(index))comparison=[]
  else if(!comparison.length)comparison.push(index)
  else{
    const pair=[comparison[0],index]
    comparison=null
    history.pushState({pair},'')
    showComparison(pair)
  }
  updateComparison()
}
async function showComparison(pair){
  dialog.className='comparison'
  dialog.setAttribute('aria-label','车辆对比')
  dialog.innerHTML=`<div class="compare-head"><strong>${escapeText(records[pair[0]][2])}</strong><button class="close" aria-label="关闭">×</button></div>
    <div class="compare-body"><div class="compare-pair">${pair.map(index=>`<div><div class="image">${photo(index,false,true)}</div><small>${modelYear(index)}</small><strong>${escapeText(records[index][3])}</strong></div>`).join('')}</div>
    <div class="compare-values"><div class="placeholder"></div></div></div>`
  const values=dialog.querySelector('.compare-values')
  dialog.querySelector('.close').onclick=()=>history.back()
  dialog.showModal()
  try{
    const specs=await Promise.all(pair.map(async index=>{
      const panel=document.createElement('div')
      panel.innerHTML=describe(index,await getSpecs(index))
      const fields=new Map()
      for(const term of panel.querySelectorAll('dt')){
        const key=term.textContent==='车型'&&/^(cn|archive):/.test(records[index][5])?'用途':term.textContent
        if(['系列','年份','年款'].includes(key))continue
        const value=term.nextElementSibling.textContent
        fields.set(key,unique([fields.get(key),value]))
      }
      return fields
    }))
    if(!values.isConnected)return
    const labels=new Set([...specs[0].keys(),...specs[1].keys()])
    const difference=label=>specs.every(fields=>fields.has(label))&&specs[0].get(label)!==specs[1].get(label)
    const priority=['车架','套件','传动','刹车','轮组','电机','电池','前避震','后避震']
    const rank=label=>difference(label)?(priority.includes(label)?priority.indexOf(label):priority.length):100
    values.innerHTML=[...labels].sort((left,right)=>rank(left)-rank(right)).map(label=>`<div class="pair-row${difference(label)?' differs':''}"><small>${escapeText(label)}</small>${specs.map(fields=>`<div>${escapeText(fields.get(label)||'—')}</div>`).join('')}</div>`).join('')||'暂无配置资料'
  }catch{
    values.innerHTML='<button>配置加载失败，点此重试</button>'
    values.querySelector('button').onclick=()=>showComparison(pair)
  }
}
