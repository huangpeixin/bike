const materials=['','铝合金','钢','钛合金','复合材料','碳纤维','镁合金']
const uses={
  'road-aero':'气动','road-endurance-sportive':'耐力','road-climbing':'爬坡',
  'road-triathlon':'铁三','road-time-trial':'计时','mtb-cross-country':'越野 XC',
  'mtb-trail-all-mountain':'林道','mtb-enduro':'山地耐力','mtb-downhill':'速降',
  'atb-gravel':'砾石','atb-cyclocross':'公路越野','commuting':'通勤',
  'road-bike-touring':'公路旅行','mtb-bikepacking':'山地旅行'
}
const facetOptions={
  power:['动力',['','电助力','人力']],
  material:['车架',materials],
  use:['用途',uses]
}
const refine=document.querySelector('#refine')
const facets=document.querySelector('#facets')
facets.innerHTML=Object.entries(facetOptions).map(([key,[label,choices]])=>
  `<select aria-label="${label}" data-key="${key}"><option value="">${label}</option>${Object.entries(choices).filter(([,name])=>name).map(([value,name])=>`<option value="${value}">${name}</option>`).join('')}</select>`
).join('')+'<button>重置</button>'
function toggleFacets(open){
  facets.hidden=!open
  refine.ariaExpanded=String(open)
}
refine.onclick=()=>toggleFacets(facets.hidden)
facets.onchange=event=>changeFilters({[event.target.dataset.key]:event.target.value})
facets.querySelector('button').onclick=()=>changeFilters({material:'',power:'',use:''})
function updateFacets(){
  const count=Object.keys(facetOptions).filter(key=>filters[key]).length
  refine.textContent=count?`筛选 ${count}`:'筛选'
  refine.disabled=!!filters.picker
  if(filters.picker||!count)toggleFacets(false)
  for(const select of facets.querySelectorAll('select'))select.value=filters[select.dataset.key]||''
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
let lookup
function searchMatches(ids,terms){
  if(!terms.length)return {ids}
  lookup??=records.map(([,brand,series,name])=>({
    brand:normalize(brand),series:normalize(series),name:normalize(name),
    parts:name.toLowerCase().split(/[\s/._-]+/).filter(Boolean)
  }))
  const words=terms.filter(term=>!yearTerm.test(term))
  if(!words.length)return {ids}
  const exactSeries=[],models=[],prefix=[],brands=[]
  for(const index of ids){
    const item=lookup[index]
    const brand=records[index][1]
    const modelWords=words.filter(term=>term!==item.brand&&!aliases[brand]?.split(' ').some(alias=>normalize(alias)===term))
    if(!modelWords.length){brands.push(index);continue}
    const text=modelWords.join('')
    if(text===item.series)exactSeries.push(index)
    if(item.name===text)models.push(index)
    else if(item.name.startsWith(text)||modelWords.every(word=>item.parts.includes(word)))prefix.push(index)
  }
  if(brands.length)return {ids:brands}
  if(exactSeries.length)return {ids:exactSeries}
  if(models.length||prefix.length){
    const matches=[...models,...prefix]
    return {ids:matches,direct:models.length>0||matches.length<=24||groupSeries(matches).length===1,exact:new Set(models)}
  }
  return {ids,direct:ids.length<=12}
}
function modelLine(index){
  const [,brand,series,name]=records[index]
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
function seriesOverview(items){
  if(!items.length)return
  const lines=new Map()
  for(const index of items){
    const line=modelLine(index)
    if(!line)continue
    if(!lines.has(line))lines.set(line,[])
    lines.get(line).push(index)
  }
  const showLines=lines.size>=2&&items.length>=6
  const summary=[spanYears(items),`${items.length} 款`].filter(Boolean).join(' · ')
  const choices=showLines?[...lines].map(([line,group])=>{
    const cover=group.find(index=>records[index][6])??group[0]
    return `<button data-line="${escapeText(line)}" aria-pressed="${line===filters.line}">
      <span class="cover">${photo(cover,true,true)}</span>
      <strong>${escapeText(line)}</strong><small>${spanYears(group)} · ${group.length} 款</small></button>`
  }).join(''):''
  const [,brand,series]=records[items[0]]
  const restricted=items.length<records.reduce((count,row)=>count+Number(row[1]===brand&&row[2]===series),0)
  main.querySelector('.wrap').insertAdjacentHTML('afterbegin',`<div class="overview"><strong>${escapeText(series)}</strong><small>${summary}</small>${restricted?'<button data-all-series>完整系列</button>':''}${items.length>1||comparison?'<button data-compare>对比</button>':''}</div>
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
    values.innerHTML=[...labels].map(label=>`<div class="pair-row"><small>${escapeText(label)}</small>${specs.map(fields=>`<div>${escapeText(fields.get(label)||'—')}</div>`).join('')}</div>`).join('')||'暂无配置资料'
  }catch{
    values.innerHTML='<button>配置加载失败，点此重试</button>'
    values.querySelector('button').onclick=()=>showComparison(pair)
  }
}
