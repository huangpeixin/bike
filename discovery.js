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
facets.innerHTML=Object.keys(facetOptions).map(key=>
  `<button data-key="${key}" aria-haspopup="dialog" aria-controls="choices"></button>`
).join('')+'<button data-reset>重置</button>'
function toggleFacets(open){
  facets.hidden=!open
  refine.ariaExpanded=String(open)
}
refine.onclick=()=>toggleFacets(facets.hidden)
function openChoices(key){
  const [label,values]=facetOptions[key]
  const entries=key==='year'?values.map(year=>[String(year),year]):Object.entries(values).filter(([,name])=>name)
  choices.dataset.field=key
  choices.querySelector('h2').textContent=label
  options.innerHTML=[['','不限'],...entries].map(([value,name])=>
    `<button data-value="${value}" aria-pressed="${value===(filters[key]||'')}">${escapeText(name)}</button>`
  ).join('')
  choices.showModal()
  const selected=options.querySelector('[aria-pressed=true]')||options.firstElementChild
  selected.focus({preventScroll:true})
  selected.scrollIntoView({block:'nearest'})
}
facets.onclick=event=>{
  const button=event.target.closest('button')
  if(!button)return
  if(button.dataset.key)openChoices(button.dataset.key)
  else changeFilters({year:'',material:'',power:'',use:''})
}
choices.onclick=event=>{
  const option=event.target.closest('[data-value]')
  if(option){
    choices.close()
    changeFilters({[choices.dataset.field]:option.dataset.value})
  }else if(event.target===choices||event.target.closest('.choice-head button'))choices.close()
}
options.onkeydown=event=>{
  const columns=getComputedStyle(options).gridTemplateColumns.split(' ').length
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key]
  if(!step)return
  event.preventDefault()
  options.children[[...options.children].indexOf(event.target)+step]?.focus()
}
function updateFacets(){
  const count=Object.keys(facetOptions).filter(key=>filters[key]).length
  refine.querySelector('span').textContent=count?`筛选 ${count}`:'筛选'
  refine.classList.toggle('active',!!count)
  refine.disabled=!!filters.picker
  if(filters.picker||!count)toggleFacets(false)
  facets.querySelector('[data-reset]').hidden=!count
  for(const button of facets.querySelectorAll('[data-key]')){
    const key=button.dataset.key
    const [label,values]=facetOptions[key]
    const selected=key==='year'?filters.year:values[filters[key]]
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
function matchesFacets(index){
  const code=attributes[index]
  return (!filters.power||Math.floor(code/10)===Number(filters.power))&&
    (!filters.material||code%10===Number(filters.material))&&
    (!filters.use||records[index][7]===filters.use)
}
const yearTerm=/^(199[89]|20[012]\d)$/
const lookup=[]
function mostCommon(items,label){
  const counts=new Map()
  for(const index of items){
    const value=label(index)
    if(value)counts.set(value,(counts.get(value)||0)+1)
  }
  return [...counts].sort((left,right)=>right[1]-left[1])[0]?.[0]||''
}
const activity=index=>uses[records[index][7]]||types[records[index][0]]
const purpose=items=>mostCommon(items,activity)
const frameMaterial=index=>materials[attributes[index]%10]
let groupNames=[],groupCodes=''
function groupName(index){
  return groupNames[groupCodes.charCodeAt(index)]||regional[records[index][5]]?.[2].find(([label])=>label==='套件')?.[1]||''
}
function shortGroup(index){
  const name=groupName(index).replace(/^(Shimano|SRAM|Campagnolo)\s+/i,'')
  return name.length<=22?name:''
}
function brandOverview(brand,groups){
  const label=aliases[brand]?.split(' ')[0]||brand
  const reset=linkTo({brand:'',series:'',query:'',year:'',cat:'',material:'',power:'',use:''})
  main.querySelector('.wrap').insertAdjacentHTML('afterbegin',`<div class="brand-profile">
    <span>${badge(brand)}</span><div>${label!==brand?`<strong>${escapeText(label)}</strong>`:''}
    <small>${groups.length} 个系列</small></div>
    <a href="${reset}">全部品牌</a></div>`)
}
function searchMatches(ids,terms){
  if(!terms.length)return {ids}
  const words=terms.filter(term=>!yearTerm.test(term))
  if(!words.length)return {ids}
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
function seriesOverview(items){
  if(!items.length)return
  const lines=seriesLines(items)
  const showLines=lines.size>1
  const mainUse=purpose(items)
  const summary=[mainUse,spanYears(items),`${items.length} 款`].filter(Boolean).join(' · ')
  const choices=showLines?[...lines].map(([line,group])=>{
    const cover=group.find(index=>records[index][6])??group[0]
    const material=mostCommon(group,frameMaterial)
    const years=spanYears(group)
    const detail=[purpose(group),material,years].find(value=>value&&value!==line&&value!==mainUse)
    return `<button data-line="${escapeText(line)}" aria-pressed="${line===filters.line}">
      <span class="cover" data-alternate="${group.filter(index=>index!==cover&&records[index][6]).slice(0,2)}">${photo(cover,true,true)}</span>
      <strong>${escapeText(line)}</strong><small>${escapeText(detail?detail+' · ':'')}${group.length} 款</small>${years&&![detail,line].includes(years)?`<small>${years}</small>`:''}</button>`
  }).join(''):''
  const [,brand,series]=records[items[0]]
  const restricted=items.length<records.reduce((count,row)=>count+Number(row[1]===brand&&row[2]===series),0)
  const brandLink=linkTo({brand,series:'',query:'',year:'',cat:'',material:'',power:'',use:'',saved:''})
  main.querySelector('.wrap').insertAdjacentHTML('afterbegin',`<div class="overview"><div><a class="maker" href="${brandLink}">${escapeText(aliases[brand]?.split(' ')[0]||brand)} ›</a> <strong>${escapeText(series)}</strong><small>${escapeText(summary)}</small></div>${restricted?'<button data-all-series>完整系列</button>':''}${items.length>1||comparison?'<button data-compare>对比</button>':''}</div>
    ${showLines?`<div class="lines"><button data-line="" aria-pressed="${!lines.has(filters.line)}">全部</button>${choices}</div>`:''}`)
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
        const key=term.textContent==='车型'&&records[index][5].startsWith('cn:')?'用途':term.textContent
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
