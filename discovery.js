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
  const restricted=items.length<records.reduce((count,row)=>count+Number(row[1]===brand&&row[2]===series),0)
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
  main.querySelector('.wrap').insertAdjacentHTML('afterbegin',`<div class="overview">${info}${films}${compare}</div>${compact?'':stripMarkup}`)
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
