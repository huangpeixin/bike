const main = document.querySelector('main')
extraCovers.forEach(index=>thumbnails.add(index))
const dialog = document.querySelector('dialog')
const search = document.querySelector('input')
const types = ['公路车','山地车','砾石车','城市通勤','电助力车','折叠车','BMX / 技巧','儿童车','货运车','旅行车','其他车型']
const aliases = {'Trek':'崔克','Giant':'捷安特','Specialized':'闪电','Merida Bikes':'美利达','Brompton Bicycle':'小布 布朗普顿','Cannondale':'佳能戴尔','Bianchi':'比安奇','Pinarello':'皮纳瑞罗','Scott':'斯科特','Canyon bicycles':'峡谷','Colnago':'梅花','Cervélo':'西法利奥','Liv':'丽以芙','Dahon':'大行','Santa Cruz':'圣克鲁兹','Fuji':'富士','Orbea':'奥贝亚','Cube':'立方体'}
const spinBikes = new Set([6765,60880])
aliases.SCOTT='斯科特'
let records=firstCards
let regional={}
const local = new Set([...picks.flat(),12077,12667,12668,12675,133,13648,13672,14013,1490,2315,26561,27651,33413,37630,38713,38727,38750,40430,44304,44315,48901,5197,60758,60928,63223,66168,6830,737,753,7858,882,8993])
const featured = [...new Set([6765,60880,27658,60995,5234,67097,8708,40671,66975,12638,27675,67030,...local])]
const escapeText = value => String(value??'').replace(/[&<>"']/g,letter=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[letter]))
const normalize = text => text.normalize('NFD').toLowerCase().replace(/[\s\p{M}._/-]/gu,'')
let keys
function searchTerms(text){
  const terms=text.replace(/(?<!\d)((?:19|20)?\d{2})\s*(?:年款?|款)的?/g,(_,year)=>` ${year.length===2?(Number(year)>90?'19':'20')+year:year} `).trim().split(/\s+/).map(normalize).filter(Boolean)
  const names=Object.entries(aliases).flatMap(([brand,alias])=>[brand,...alias.split(' ')]).map(normalize).sort((left,right)=>right.length-left.length)
  return terms.flatMap(term=>{
    const brand=names.find(name=>term.length>name.length&&(term.startsWith(name)||term.endsWith(name)))
    if(!brand)return [term]
    return [brand,term.startsWith(brand)?term.slice(brand.length):term.slice(0,-brand.length)]
  })
}
const heart = '<svg viewBox="0 0 24 24"><path d="M12 21 3.8 13C-2 6 6 0 12 6.7 18 0 26 6 20.2 13Z"/></svg>'
const garage = new Set()
try { JSON.parse(localStorage.veloGarage||'[]').forEach(id=>garage.add(id)) } catch {}
let toastTimer
function toast(message){
  const output=document.querySelector('output')
  output.hidden=false
  output.textContent=message
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>output.hidden=true,2200)
}
function save(index){
  const id=records[index][5]
  if(garage.has(id)) garage.delete(id)
  else garage.add(id)
  try { localStorage.veloGarage=JSON.stringify([...garage]) }
  catch { toast('浏览器未允许存储，仅本次有效') }
  document.querySelectorAll(`[data-save="${index}"]`).forEach(button=>button.outerHTML=saveButton(index))
  if(filters.saved&&!dialog.open)render(false)
}
function saveButton(index){
  const active=garage.has(records[index][5])
  const label=active?'从车库移除':'加入车库'
  return `<button class="save" data-save="${index}" aria-label="${label}" title="${label}" aria-pressed="${active}">${heart}</button>`
}
const imageQueue=new Set()
const loadingImages=new Set()
function drainImages(){
  if(dialog.open)return
  for(const image of imageQueue){
    if(loadingImages.size>=6)break
    imageQueue.delete(image)
    if(!image.isConnected)continue
    imageObserver.unobserve(image)
    loadingImages.add(image)
    image.src=image.dataset.src
    delete image.dataset.src
  }
}
const imageObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(isIntersecting&&target.isConnected&&target.dataset.src)imageQueue.add(target)
    else imageQueue.delete(target)
  }
  drainImages()
},{rootMargin:'460px 0px'})
function resetImages(){
  imageObserver.disconnect()
  imageQueue.clear()
  for(const image of loadingImages){
    if(!image.isConnected){
      loadingImages.delete(image)
      image.removeAttribute('src')
    }
  }
}
function photo(index,lazy=true,preview=false){
  const row=records[index]
  if(!row[6]) return '<span class="muted">暂无实车图</span>'
  if(preview&&lazy&&firstImages[index])return `<img data-photo="${index}" src="${firstImages[index]}" data-fallback="photos/${index}.webp">`
  const original=/^(china\/|https:\/\/)/.test(row[6])?row[6]:`https://bikebook.bikeindex.org/${row[6]}`
  const thumb=thumbnails.has(index)?`covers/${index}.webp`:''
  const url=local.has(index)?`photos/${index}.webp`:preview&&thumb?thumb:original
  const fallback=url===original?thumb||regional[row[5]]?.[3]||'':original
  return `<img class="loading" decoding="async" referrerpolicy="no-referrer" data-photo="${index}" data-fallback="${escapeText(fallback===url?'':fallback)}" ${lazy?'data-src':'src'}="${escapeText(url)}">`
}
document.addEventListener('load',event=>{
  const image=event.target
  if(image.tagName==='IMG'&&image.classList.contains('loading')){
    image.decode().catch(()=>{}).then(()=>image.classList.remove('loading'))
  }
  if(loadingImages.delete(event.target))drainImages()
},true)
document.addEventListener('error',event=>{
  if(event.target.tagName==='IMG'){
    if(!event.target.isConnected)return
    if(event.target.dataset.fallback){
      event.target.src=event.target.dataset.fallback
      delete event.target.dataset.fallback
      return
    }
    const fallback=event.target.closest('[data-alternate]')
    if(fallback){
      const [next,...remaining]=fallback.dataset.alternate.split(',').filter(Boolean)
      fallback.dataset.alternate=remaining.join(',')
      if(next){
        fallback.innerHTML=photo(Number(next),false,true)
        return
      }
    }
    const message=document.createElement('span')
    message.className='muted'
    const retry=event.target.closest('.visual')
    message.textContent=event.target.classList.contains('badge')?event.target.alt:retry?'实车图加载失败，点此重试':'实车图加载失败'
    if(retry){
      const index=Number(event.target.dataset.photo)
      message.onclick=()=>retry.innerHTML=photo(index,false,true)
    }
    event.target.replaceWith(message)
    if(loadingImages.delete(event.target))drainImages()
  }
},true)
function badge(brand){
  const file=badges[brand]
  return file?`<img class="badge" loading="lazy" fetchpriority="low" src="badges/${file}" alt="${escapeText(brand)}">`:`<b>${escapeText(brand)}</b>`
}
function popular(ids){
  const priority=new Map(featured.map((index,rank)=>[index,featured.length-rank]))
  const families=new Map()
  const scores=new Map()
  for(const index of ids){
    const [cat,brand,series,,year]=records[index]
    const key=`${cat}/${brand}/${series}`
    if(!families.has(key))families.set(key,{years:new Set(),count:0})
    const family=families.get(key)
    family.years.add(year)
    family.count++
    scores.set(index,family)
  }
  const seen=new Set()
  for(const index of sortBikes(ids)){
    const family=scores.get(index)
    const score=family.years.size+Math.log2(family.count)
    scores.set(index,priority.has(index)?100+priority.get(index):score+(seen.has(family)?0:40))
    seen.add(family)
  }
  return ids.sort((left,right)=>Number(!!records[right][6])-Number(!!records[left][6])||scores.get(right)-scores.get(left))
}
const cardTone=index=>({6765:0,60880:1,27658:2,60995:3,5234:4,67097:5})[index]??index%6
const serial=index=>`<span class="serial">№ ${String(index+1).padStart(5,'0')}</span>`
let observer
let activeBikes=[]
let route=''
const positions=new Map()
history.scrollRestoration='manual'
function remember(){
  if(!route)return
  positions.set(route,{
    top:window.scrollY,
    count:main.querySelector('.cards,.directory')?.childElementCount||0
  })
}
let restoreCount=0
let appendCards
function continuous(grid,items,markup){
  observer?.disconnect()
  grid.replaceChildren()
  resetImages()
  grid.hidden=!items.length
  let offset=0
  function append(){
    const block=items.slice(offset,offset+Math.max(36,restoreCount))
    restoreCount=0
    grid.insertAdjacentHTML('beforeend',block.map(markup).join(''))
    for(let child=offset;child<offset+block.length;child++){
      const image=grid.children[child].querySelector('img[data-src]')
      if(image)imageObserver.observe(image)
    }
    offset+=block.length
    if(offset<items.length)observer.observe(grid.lastElementChild)
  }
  appendCards=append
  observer=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting&&entry.target===grid.lastElementChild)&&grid.isConnected){
      observer.disconnect()
      append()
    }
  },{rootMargin:'900px 0px'})
  append()
}
function cards(results){
  activeBikes=results
  continuous(main.querySelector('.cards'),results,index=>{
    const [cat,brand,series,name,year,id,image,sport,kind,last]=records[index]
    const years=last&&last!==year?`${year}–${last}`:year||'年款待核'
    const short=name.replace(' - ',' ').replace('Shimano Dura-Ace','Dura-Ace')
    const tint=cardTone(index)
    return `<article class="tone${tint}"><button class="card" data-bike="${index}" aria-label="${escapeText(brand+' '+name+' '+years)}">
      <span class="mark">${badge(brand)}</span>
      <span class="image">${photo(index,true,true)}</span>
      <span class="caption"><small>${years}${spinBikes.has(index)?'<em>360°</em>':''}</small><strong>${escapeText(short)}</strong></span>
      </button>${saveButton(index)}</article>`
  })
}
function directory(ids,brand){
  const groups=new Map()
  for(const index of ids){
    const key=records[index][brand?2:1]
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(index)
  }
  const entries=[...groups].map(([name,items])=>{
    const withPhoto=brand?sortBikes(items.filter(index=>records[index][6])):[]
    const cover=withPhoto.find(index=>spinBikes.has(index))??withPhoto.find(index=>local.has(index)||thumbnails.has(index)||records[index][6].startsWith('china/'))??withPhoto[0]
    const priority=brand?Number(cover!==undefined):Number(!!badges[name])
    const alternate=withPhoto.filter(index=>index!==cover).slice(0,2)
    return {name,items,cover,priority,alternate}
  }).sort((first,second)=>second.priority-first.priority||second.items.length-first.items.length)
  const reset=brand?{series:''}:{brand:'',series:''}
  const title=brand?'系列':'品牌'
  main.insertAdjacentHTML('beforeend',`<section class="wrap"><div class="heading"><a href="${linkTo({...reset,picker:''})}">全部${title}</a></div>
    <div class="directory ${brand?'series':'brands'}"></div><p class="empty" hidden>没有匹配项</p></section>`)
  const grid=document.querySelector('.directory')
  function showEntries(){
    const query=normalize(search.value)
    const matches=entries.filter(({name})=>normalize(name+' '+(brand?'':aliases[name]||'')).includes(query))
    document.querySelector('.empty').hidden=!!matches.length
    continuous(grid,matches,({name,cover,alternate})=>{
      const link=linkTo({...reset,[brand?'series':'brand']:name,picker:''})
      const picture=brand?(cover===undefined?'<small>暂无实车图</small>':photo(cover,true,true)):badge(name)
      const label=brand?name:aliases[name]?.split(' ')[0]||name.replace(/ (Bicycles|Bikes|Bicycle)$/i,'')
      return `<a href="${link}"><span class="cover" data-alternate="${alternate.join(',')}">${picture}</span>${brand||badges[name]?`<strong>${escapeText(label)}</strong>`:''}</a>`
    })
  }
  filterDirectory=showEntries
  showEntries()
}
const header=document.querySelector('header')
const rail=document.querySelector('#types')
const brandButton=document.querySelector('#brand')
const seriesButton=document.querySelector('#series')
const savedButton=document.querySelector('#saved')
const findButton=document.querySelector('#find')
const yearSelect=document.querySelector('.filters select')
const withImage=document.querySelector('.filters input')
let filters={}
let ranked
let filterDirectory
function linkTo(change){
  const params=new URLSearchParams()
  for(const [key,value] of Object.entries({...filters,...change})){
    if(value)params.set(key,value)
  }
  return params.size?'#album?'+params:'#home'
}
function changeFilters(change,replace=false){
  const hash=linkTo(change)
  if(hash===location.hash)return
  if(replace)history.replaceState(null,'',hash)
  else history.pushState(null,'',hash)
  render()
}
function readFilters(){
  if(route.startsWith('#album?'))return Object.fromEntries(new URLSearchParams(route.slice(7)))
  const [page,cat,brand,series]=route.slice(1).split('/').map(decodeURIComponent)
  if(page==='search')return {query:cat}
  if(page==='garage')return {saved:'1'}
  return {cat:cat==='all'?'':cat,brand,series,picker:page==='brands'?'brand':page==='series'?'series':''}
}
function toggleSearch(open){
  if(filters.picker){
    search.value=''
    filterDirectory?.()
    search.focus()
    return
  }
  search.form.hidden=!open
  findButton.ariaExpanded=String(open)
  header.classList.remove('away')
  if(open)search.focus()
  else if(filters.query)changeFilters({query:''},true)
}
savedButton.innerHTML=heart
savedButton.onclick=()=>changeFilters({saved:filters.saved?'':'1',picker:''})
findButton.onclick=()=>toggleSearch(search.form.hidden)
search.form.querySelector('button').onclick=()=>filters.picker?changeFilters({picker:''}):toggleSearch(false)
brandButton.onclick=()=>changeFilters({picker:filters.picker==='brand'?'':'brand'})
seriesButton.onclick=()=>changeFilters({picker:filters.picker==='series'?'':'series'})
yearSelect.onchange=()=>changeFilters({year:yearSelect.value})
withImage.onchange=()=>changeFilters({photo:withImage.checked?'1':''})
rail.innerHTML=['全部','公路','山地','砾石','通勤','电助力','折叠','BMX','儿童','货运','旅行','其他'].map((name,index)=>`<button data-cat="${index?index-1:''}">${name}</button>`).join('')
rail.onclick=event=>{
  if(event.target.matches('button'))changeFilters({cat:event.target.dataset.cat,brand:'',series:'',year:'',picker:''})
}
let lastTop=0
window.addEventListener('scroll',()=>{
  const top=Math.max(0,scrollY)
  if(Math.abs(top-lastTop)<10&&top>0)return
  header.classList.toggle('away',top>header.offsetHeight&&top>lastTop&&document.activeElement!==search)
  lastTop=top
},{passive:true})
function render(reset=true){
  remember()
  route=location.hash||'#home'
  const state=positions.get(route)
  restoreCount=state?.count||0
  renderRoute(reset)
  restoreCount=0
  window.scrollTo(0,state?.top||0)
}
function renderRoute(reset){
  observer?.disconnect()
  clearTimeout(searchTimer)
  filters=readFilters()
  const {cat,brand,series,query='',picker,year,photo,saved}=filters
  if(reset)dialog.close()
  header.classList.remove('away')
  for(const button of rail.children){
    const active=button.dataset.cat===(cat||'')
    button.ariaPressed=String(active)
    if(active&&(button.offsetLeft<rail.scrollLeft||button.offsetLeft+button.offsetWidth>rail.scrollLeft+rail.clientWidth)){
      rail.scrollLeft=button.offsetLeft-rail.clientWidth/2+button.offsetWidth/2
    }
  }
  brandButton.textContent=aliases[brand]?.split(' ')[0]||brand||'品牌'
  seriesButton.hidden=!brand
  seriesButton.textContent=series||'系列'
  savedButton.ariaPressed=String(!!saved)
  withImage.checked=!!photo
  search.form.hidden=!picker&&!query&&document.activeElement!==search
  search.placeholder=picker?`查找${picker==='brand'?'品牌':'系列'}`:'品牌、系列或型号'
  findButton.ariaExpanded=String(!search.form.hidden)
  if(picker){
    if(reset)search.value=''
  }else if(search.value.trim()!==query)search.value=query
  filterDirectory=null
  main.innerHTML=''
  resetImages()
  if(!ranked){
    yearSelect.innerHTML='<option value="">年份</option>'+allYears.map(date=>`<option>${date}</option>`).join('')
    yearSelect.value=year||''
    if(route==='#home'){
      main.innerHTML='<section class="wrap"><div class="cards"></div></section>'
      cards(featured.filter(index=>firstCards[index]))
    }else{
      activeBikes=[]
      main.innerHTML=`<section class="wrap cards skeleton pending" aria-busy="true">${'<article><div class="card"><span class="mark"></span><span class="image"></span><span class="caption"><small>&nbsp;</small><strong></strong></span></div></article>'.repeat(16)}</section>`
    }
    return
  }
  const terms=searchTerms(query)
  if(terms.length){
    keys??=records.map(([cat,brand,series,name,year,id,photo,sport,kind,last])=>{
      const facts=regional[id]?.[2].filter(([label])=>!['发布年份','当年参考价','资料说明'].includes(label)).map(([,value])=>value)
      return normalize([brand,aliases[brand]||'',name,series,types[cat],year,last,sport,kind,facts?.join('|')].join('|'))
    })
  }
  const years=new Set()
  const ids=ranked.filter(index=>{
    const row=records[index]
    if(cat&&row[0]!==Number(cat)||saved&&!garage.has(row[5])||photo&&!row[6])return false
    if(picker!=='brand'&&brand&&brand!==row[1])return false
    if(!picker&&series&&series!==row[2])return false
    const inYear=value=>Number(value)>=row[4]&&Number(value)<=(row[9]||row[4])
    if(!terms.every(term=>/^(199[89]|20[012]\d)$/.test(term)?inYear(term):keys[index].includes(term)))return false
    if(row[4])for(let date=row[4];date<=(row[9]||row[4]);date++)years.add(date)
    return !year||inYear(year)
  })
  if(year&&/^\d{4}$/.test(year))years.add(Number(year))
  yearSelect.innerHTML='<option value="">年份</option>'+[...years].sort((left,right)=>right-left).map(date=>`<option>${date}</option>`).join('')
  yearSelect.value=year||''
  if(picker)return directory(ids,picker==='series'?brand:'')
  const empty=saved&&!garage.size?'车库还没有收藏':'没有匹配的车型'
  main.innerHTML=`<section class="wrap"><div class="cards"></div><div class="empty" ${ids.length?'hidden':''}>${empty}<br><a href="#home">查看全部</a></div></section>`
  cards(query||series?sortBikes(ids):ids)
}
function sortBikes(ids){
  return ids.sort((left,right)=>Number(!!records[right][6])-Number(!!records[left][6])||records[right][4]-records[left][4]||Number(local.has(right))-Number(local.has(left)))
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]')
  if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
    event.preventDefault()
    if(link.hash===route){window.scrollTo(0,0);return}
    history.pushState(null,'',link.hash)
    render()
    return
  }
  const button=event.target.closest('button')
  if(!button)return
  if(button.hasAttribute('data-bike')){
    const index=Number(button.dataset.bike)
    history.pushState({bike:index},'')
    openBike(index)
  }
  if(button.hasAttribute('data-save')) save(Number(button.dataset.save))
})
let searchTimer
function searchNow(){
  clearTimeout(searchTimer)
  if(search.form.hidden)return
  if(filters.picker){
    filterDirectory?.()
    window.scrollTo(0,0)
    return
  }
  changeFilters({query:search.value.trim(),picker:''},true)
}
search.oninput=event=>{
  clearTimeout(searchTimer)
  if(!event.isComposing)searchTimer=setTimeout(searchNow,filters.picker?60:140)
}
search.form.onsubmit=event=>{
  event.preventDefault()
  searchNow()
  search.blur()
}
document.addEventListener('keydown',event=>{
  if(event.key==='/'&&!dialog.open&&event.target.tagName!=='INPUT'){
    event.preventDefault()
    toggleSearch(true)
  }
})
window.addEventListener('popstate',event=>{
  if((location.hash||'#home')!==route)render()
  if(event.state?.bike!==undefined&&records[event.state.bike]){
    if(dialog.open&&current===event.state.bike)dialog.querySelector('.zoom')?.remove()
    else openBike(event.state.bike)
    if(event.state.zoom)showZoom(event.state.bike)
  }else if(dialog.open)dialog.close()
})
function restoreBike(){
  const state=history.state
  if(state?.bike===undefined||!records[state.bike]||dialog.open)return
  openBike(state.bike)
  if(state.zoom)showZoom(state.bike)
}
async function completeAlbum(){
  try{
    await Promise.all(['catalog.js','china.js?v=8'].map(path=>scriptFile(path,true)))
    records=bikes
    regional=domesticSpecs
    Object.assign(aliases,domesticAliases)
    for(const row of records){
      if(!row[6]&&regional[row[5]]?.[3])row[6]=regional[row[5]][3]
    }
    ranked=popular(records.map((row,index)=>index))
    if(route==='#home'&&activeBikes.length&&activeBikes.every((index,offset)=>ranked[offset]===index)){
      for(let offset=activeBikes.length;offset<ranked.length;offset++)activeBikes.push(ranked[offset])
      observer.observe(main.querySelector('.cards').lastElementChild)
    }else render(false)
    restoreBike()
  }catch{
    main.innerHTML='<p class="empty"><button>图册加载失败，点此重试</button></p>'
    main.querySelector('button').onclick=()=>location.reload()
  }
}
render()
requestAnimationFrame(()=>requestAnimationFrame(completeAlbum))
