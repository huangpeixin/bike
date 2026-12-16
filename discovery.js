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
    return lines
  }
  return new Map()
}
const seriesNotes={
  'Bacchetta/Pronto':'骑手靠着椅背，双脚向前踩踏。这个系列里也有能让两个人一起骑的版本。',
  'Freedom Concepts/Expedition':'采用带靠背的座椅，骑手可以靠坐着踩踏。系列里也有用三个轮子支撑车身的款式。',
  'Hase bikes/PINO':'前面的人靠坐，后面的人直坐。这辆双人车的前座位置还可以用来载货。',
  'Trek/Trikester':'给小朋友骑的三轮车，前面一个轮子，后面两个轮子，停下来时车身也能站稳。',
  'Specialized/Tarmac':'早期的 Tarmac 以轻巧见长。到了 SL8，设计师把转向管往后挪，腾出空间把车头做得更尖，像船头一样分开气流，让平路冲刺也更省力。',
  'Trek/Madone':'对比前几代和第七代，车座下面多了一个大洞。设计师让气流从这里穿过，还让支撑车座的部分能微微弯曲，减轻路面传来的震动。',
  'Giant/Propel':'从 2013 年的 Advanced SL 到后来的碟刹款，Propel 一直在跟风阻较劲。车架管从侧面看很宽，从正面看却很窄，像机翼一样引导空气流过。',
  'Giant/TCR':'1997 年，TCR 把上管向后倾斜，缩小车架三角形，用更少的材料减重。铝合金的 SLR 也沿用了这个轮廓。',
  'Specialized/Epic':'越野赛车上坡时怕避震器跟着踩踏上下晃，下坡时又需要它吸收冲击。早期 Epic 的 Brain 装置能感受车轮传来的撞击，遇到坑洼才让避震器动起来。',
  'Pinarello/Dogma F':'链条装在右边，用力踩踏时，车架两侧受力并不一样。Dogma F 延续了前代左右不对称的设计，让两边的管子各自应付不同的拉力。',
  'Canyon bicycles/Aeroad':'从早期的 CF SLX 到后来的 CFR，目标都是让车手在高速时少受风阻。看后轮前方，车架顺着轮胎弯出一道弧线，把车架和车轮之间的空隙缩小了。',
  'SCOTT/Addict':'Addict 从轻量公路赛车发展出几条路线。RC 为爬坡和冲刺减轻重量，Gravel 则给宽胎留出空间，让车手离开柏油路也能骑得稳。',
  'SCOTT/Spark':'老款 Spark 的后避震器一眼就能看到。后来设计师把它藏进车架下方，既能挡住飞溅的泥沙，又能把重量放得更低，山路转弯更灵活。',
  'Trek/Émonda':'早期 Émonda 一心为爬坡减重。后来设计师发现，上坡也得顶着风骑，于是把部分圆管改成扁管，让车手在缓坡上提速时更省力。',
  'Giant/Revolt':'Revolt 想把柏油路和碎石小径连成一趟旅程。后来有些车款能调整后轮的位置，向前挪让转弯更灵活，向后挪就能装下更宽的轮胎。',
  'Cannondale/SuperSix EVO':'早期的车架接近两个规整的三角形。后来连接后轮的两根细管往下移，车座下方留出更长一截能弯曲的管子，骑过粗糙路面时就没那么颠。',
  'Trek/Domane':'这款公路车的设计灵感来自欧洲古典赛的石板路。早期的 IsoSpeed 结构让座管能相对上管轻微摆动，车轮压过一道道石缝时，骑手就少挨几下颠。',
  'Canyon bicycles/Endurace':'Endurace 把公路赛车的骑姿改得更直立，让长途骑行时肩颈轻松些。后来部分车款又把座管做成两片，像叠在一起的竹片，能随颠簸弯曲。',
  'Wilier/Filante':'为了让赛车在侧风里也骑得快，设计师重新考虑了前叉的形状。前叉两条腿向外张开，和旋转的前轮拉开距离，给空气留出通过的空间。',
  'Canyon bicycles/Grail':'第一代碳纤维 Grail 把车把做成两层，上层可以微微弯曲，缓和碎石路的震动。第二代为了比赛时更好地俯身迎风，又换回了更低的单层车把。',
  'Giant/Defy':'从 2009 年款到后来的碳纤维款，Defy 关心的是一整天骑下来有多累。后来出现的 D 形座管一面圆、一面平，能向后微弯，缓和路面的震动。',
  'Cervélo/S5':'公路赛车的车把和前轮之间，原本挤着把立和线管。后来的 S5 把支撑车把的部分分成两支，正面看像字母 V，让气流从中间穿过去。',
  'Specialized/Stumpjumper':'1981 年的 Stumpjumper 靠粗轮胎应付山路，还没有今天的避震器。后来前后轮都能上下活动，越过树根和石头时，轮胎更容易贴住地面。',
  'Specialized/Roubaix':'名字来自以石块路闻名的巴黎–鲁贝赛。早期车款用软垫缓和震动，后来又在车把下装进小弹簧，让前轮颠起来时，双手还能稳稳握住车把。',
  'Giant/Trance':'从 2007 年的 Trance 0 到后来的电助力款，林道上反复出现的树根都是一道考题。车架中间的短连杆让后轮能向上让一步，越过树根后再贴回地面。',
  'Merida Bikes/REACTO':'从早期的圈刹车到后来的碟刹车，瑞克多一直想让冲刺更省力。设计师把水滴形车架管的尾巴截短，既能让空气顺着管壁流过，又少用了一截材料。',
  'Trek/Fuel':'早在 2003 年款 Fuel 100 上，前后轮就都有避震。后来车系里又多了 Fuel EXe，把小电机藏在脚踏附近，让车手爬完长坡还能留点力气玩下坡。',
  'Colnago/Y1Rs':'2024 年亮相的 Y1Rs 把传统三角形车架拆出了新花样。车座的支撑从上管向后伸出，下面的座管就能紧贴后轮弯曲，减少空气在缝隙里打转。',
  'Orbea/Oiz':'过去，越野赛车常靠缩短避震行程来减重。随着赛道上的石阶和落差增多，后来的 Oiz 让车轮有了更大的上下活动空间，下坡时更容易掌握方向。',
  'Canyon bicycles/Ultimate':'Ultimate 靠轻巧的车架在爬坡时节省体力。后来设计师又向同门的 Aeroad 借了一招，把线管收进车头，尽量减少迎风的面积。',
  'BMC/Teammachine':'2013 年款 SLR 01 用圈刹，2019 年款 ALR DISC ONE 则用碟刹。把刹车挪到轮心附近，轮圈沾上雨水时，刹车片也不用直接夹着湿轮圈。',
  'Giant/Reign':'从 2007 年的 Reign 0 到后来的电助力款，这个系列始终偏爱陡峭山路。长长的前叉能缩进去一大截，让前轮落地的冲击慢一点传到双手。',
  'Specialized/Diverge':'早期 Diverge 靠宽胎从柏油路骑进碎石地。后来 STR 版本连车座下方也加了减震结构，让车子在碎石上跳动时，骑手还能坐稳了踩踏。',
  'Bianchi/Specialissima':'比安奇的这款爬坡车常穿着标志性的青绿色。对比 2019 和 2021 年的 Dura Ace 车款，刹车从轮圈边移到了轮心旁，雨天长下坡也更容易控制速度。',
  'Cannondale/Scalpel':'早期的 Scalpel 让连接后轮的细管本身就能弯曲，省去一些活动关节，减轻越野赛车的重量。有些版本连前叉都只留了左边一条腿。',
  'Colnago/C68':'C68 延续了科尔纳戈 C 系列分段制作、再拼合车架的工艺。到了 Gravel 版本，设计师把轮胎周围的空间放宽，让碎石路上的泥巴不容易卡住车轮。',
  'Specialized/Aethos':'当越来越多公路赛车把管子做扁来减小风阻，Aethos 却用回了细圆管。设计师仔细调整管子连接处的形状，让碳纤维铺得更顺，用更少的材料支撑车架。',
  'Colnago/V4Rs':'从 V3Rs 到 V4Rs，设计师把职业车手试骑样车的感受带回了设计室。车手既要在山路上轻快加速，也要在最后冲刺时用力踩下去，车架还稳得住。',
  'Specialized/Turbo Levo':'Levo 把林道山地车和电机结合在一起。2017 年款已经把电池藏进了斜着的粗管里，电机靠近脚踏，让多出来的重量尽量集中在车身中下方。',
  'Specialized/P.Slope':'为土坡腾跃设计的山地车。紧凑的车架方便车手在空中移动身体，后避震负责缓冲落地时的冲击。',
  'Specialized/P.3':'用于土坡腾跃的技巧车，车架低矮，方便车手站着踩踏、移动重心。',
  'Merida Bikes/SCULTURA':'斯特拉最初以轻量爬坡见长。到了第五代，它借用了瑞克多的破风设计，把车头的线管藏了起来，骑出山路进入平地后也能减少风阻。',
  'Xds/AD':'2025 年款有 AD450，2026 年款里还能看到 AD300。看 AD300 的车头，刹车和变速的管线都藏在里面，迎风的一面就少了几道凸出的线。',
  'Xds/X-LAB AD':'喜德盛的竞赛公路车系。AD9 有多种比赛纪念涂装，同样的车架能穿上不同的「队服」。',
  'Pardus/ROBIN':'从成人到小朋友都有对应尺寸的公路车系。名字里带 KIDS 的是儿童款。',
  'Winspace/M6':'银贝斯的公路车系。同样用 105 变速系统，机械款靠拉线换挡，Di2 款靠电机换挡。',
  'Brompton Bicycle/C Line':'1975 年，安德鲁·里奇在伦敦的卧室里想出了三折法。C Line 沿用了这个巧思，先把后轮翻到车架下，再折回前轮，把油乎乎的链条夹在里面，拎起来不容易蹭脏衣服。'
}
const ridingNotes={
  'road-aero':'主打减少风阻，适合在平路上保持高速。',
  'road-endurance-sportive':'为长距离公路骑行设计，骑姿更注重舒适。',
  'road-climbing':'擅长爬坡，车架设计特别看重减轻重量。',
  'road-triathlon':'用于铁人三项，车手可以把前臂放在车把上，降低身体来减少风阻。',
  'road-time-trial':'用于计时赛，车手独自骑完规定路线，比谁用时更短。',
  'track-racing':'在椭圆形场地赛道上竞速，弯道向内倾斜。',
  'track-pursuit':'用于场地追逐赛，双方从跑道相对的两侧出发。',
  'mtb-cross-country':'适合山地越野，需要在土路上连续爬坡、转弯和下坡。',
  'mtb-trail-all-mountain':'适合起伏的林间小路，沿途常有树根、石块和急弯。',
  'mtb-enduro':'适合山地耐力赛，既要自己骑上山，又要在下坡时争取速度。',
  'mtb-downhill':'专为山地速降设计，长行程避震能缓冲陡坡上的冲击。',
  'atb-cyclocross':'用于公路越野赛，遇到泥地或障碍时，车手还会扛起车跑。',
  'bmx-race':'在有连续小坡和弯道的赛道上比速度。',
  'bmx-freestyle':'用于自由式小轮车运动，车手利用斜坡腾空做动作。',
  'bmx-flatland':'在平地上做平衡和旋转动作，不需要斜坡。',
  dj:'用于土坡腾跃，车手借助连续的坡面起跳和落地。',
  'cargo-child-carrying':'专门为接送孩子设计，车上留有乘坐空间。'
}
const rideByType=[
  '适合在铺装路面上骑行，讲究轻快省力。',
  '适合土路和山路，轮胎需要在不平的地面上抓得稳。',
  '适合柏油路和碎石路交替的路线。',
  '适合在城里代步，日常骑行常要起步、停车和转弯。',
  '踩踏时电机能帮忙，爬坡和逆风骑行更省力。',
  '车身可以折起来，方便携带，也能省下停车空间。',
  '车身紧凑，方便车手灵活地移动重心。',
  '为小朋友设计，选车时要看身高和跨上车架时的余量。',
  '车上留有专门的载物空间，方便运送日用品。',
  '适合带着行李骑长途，重视舒适和载重后的稳定性。',
  '车身结构比较特别，可以从车座和轮子的位置看起。'
]
const seriesTypes=['公路车','山地车','砾石车','通勤车','电助力车','折叠车','小轮车','儿童车','货运车','旅行车','特殊车型']
const specialBikes={
  tandem:'双人车，两名骑手一前一后，一起踩踏前进。',
  tricycle:'三轮车，停车时三个轮子也能支撑车身。',
  recumbent:'躺式自行车，骑手靠着椅背，双脚向前踩踏。',
  unicycle:'独轮车，只有一个轮子，要靠身体调整平衡。',
  'balance-bike':'儿童平衡车，小朋友用脚蹬地前进，先练习掌握平衡。'
}
let brakeCodes=''
const brakeNames={R:'圈刹',H:'油压碟刹',D:'机械碟刹',C:'倒踩刹车'}
const brakeDesign={
  R:'刹车时，两块刹车皮夹住轮圈，车轮就慢了下来。',
  H:'捏下刹把，油管里的压力就会推动刹车片夹紧碟片，手指不用太费力。',
  D:'捏下刹把，钢线就会拉动刹车片，夹住车轮中心附近的碟片。',
  C:'刹车藏在后轮中心，脚踏板往回一踩就能减速。'
}
function seriesHistory(family){
  const dated=family.filter(index=>records[index][4]).sort((left,right)=>records[left][4]-records[right][4])
  const year=index=>records[index][4]
  const frame=index=>frameMaterial(index)==='复合材料'?'':frameMaterial(index)
  const brake=index=>brakeNames[brakeCodes[index]]
  const exampleName=index=>{
    const name=records[index][3]
    return name&&name.length<=16&&name!==records[index][2]?` ${name} `:''
  }
  for(const feature of [brake,frame]){
    const first=dated.find(index=>feature(index))
    if(first===undefined)continue
    const last=dated.findLast(index=>year(index)>lastYear(first)&&feature(index)&&feature(index)!==feature(first))
    if(last===undefined)continue
    const before=feature(first),after=feature(last)
    if(feature===brake){
      const change=`${year(first)} 年款里有${before}，${year(last)} 年款里能看到${after}。`
      if(before==='圈刹'&&after.endsWith('碟刹'))return change+'碟刹夹住轮心附近的碟片，雨天较少受轮圈积水影响。'
      return change+brakeDesign[brakeCodes[last]]
    }
    return `${year(first)} 年款里有${before}车架，${year(last)} 年款里还能看到${after}车架。${frameDesign[after]}`
  }
  const electric=dated.find(index=>groupName(index).includes('电变'))
  if(electric!==undefined)return `${year(electric)} 年款里有电子变速版，按一下按钮，小电机就会把链条拨到另一个齿轮上。`
  const example=dated.find(index=>brake(index))??family.find(index=>brake(index))
  if(example!==undefined){
    const model=exampleName(example)
    const lead=year(example)?year(example)+' 年款'+(model||'中有车型'):'有车型'
    return `${lead}采用${brake(example)}。${brakeDesign[brakeCodes[example]]}`
  }
  const sample=dated.find(index=>frame(index))??family.find(index=>frame(index))
  if(sample!==undefined)return `${year(sample)?year(sample)+' 年款里有':'有车款采用'}${frame(sample)}车架。${frameDesign[frame(sample)]}`
  return ''
}
const frameDesign={
  '钢':'钢管强度高，车架管可以做得很细。',
  '铝合金':'铝合金比较轻，车架管做得粗一些也能控制住重量。',
  '钛合金':'钛合金比钢轻，也不容易生锈。',
  '碳纤维':'碳纤维可以一层层朝不同方向铺，哪里受力大就在哪里加强。',
  '镁合金':'镁合金密度低，有助于减轻车架的重量。'
}
function seriesIntro(family){
  const [,brand,series]=records[family[0]]
  const note=seriesNotes[`${brand}/${series}`]
  if(note)return note
  const categories=new Map()
  for(const index of family){
    const [category]=records[index]
    categories.set(category,(categories.get(category)||0)+1)
  }
  const [category,count]=[...categories].sort((left,right)=>right[1]-left[1])[0]
  const [,,,,,,,sport,kind]=records[family[0]]
  const sameKind=family.every(index=>records[index][8]===kind)
  const history=seriesHistory(family)
  if(sameKind&&specialBikes[kind])return specialBikes[kind]+history
  if(count<family.length*.7){
    const kinds=[...categories.keys()].map(value=>seriesTypes[value])
    return `这个系列既有${kinds[0]}，也有${kinds.slice(1,3).join('、')}${kinds.length>3?'等车型':''}。${history}`
  }
  if(category===10){
    const values=key=>[...new Set(family.map(index=>regional[records[index][5]]?.[2].find(([label])=>label===key)?.[1]).filter(Boolean))]
    const positions=values('产品定位')
    const specs=[...values('车架材料').map(name=>name+'车架'),...values('速别')]
    if(positions.length)return `面向${positions.join('和')}的车款${specs.length?'，采用'+specs.join('、'):''}。`
  }
  const sameSport=family.every(index=>records[index][7]===sport)
  const purpose=sameSport&&ridingNotes[sport]||rideByType[category]
  const label=sameSport&&category===2&&sport==='atb-cyclocross'?'公路越野车':seriesTypes[category]
  if(history)return `${categories.size>1?'以'+label+'为主':label}，${purpose}${history}`
  const kits=[...new Set(family.map(shortGroup).filter(name=>name&&name.length<=14))]
  const detail=kits.length?`有车款配备 ${kits.slice(0,2).join(' 或 ')} 套件。`:''
  return `${label}，${purpose}${detail}`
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
