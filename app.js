const main = document.querySelector('main')
extraCovers.forEach(index=>thumbnails.add(index))
const dialog = document.querySelector('dialog')
const search = document.querySelector('input')
const types = ['公路车','山地车','砾石车','城市通勤','电助力车','折叠车','BMX / 技巧','儿童车','货运车','旅行车','其他车型']
const covers = [12421,60995,5234,5196,66975,8708,12666,38770,12181,17525,11134]
const aliases = {'Trek':'崔克','Giant':'捷安特','Specialized':'闪电','Merida Bikes':'美利达','Brompton Bicycle':'小布 布朗普顿','Cannondale':'佳能戴尔','Bianchi':'比安奇','Pinarello':'皮纳瑞罗','Scott':'斯科特','Canyon bicycles':'峡谷','Colnago':'梅花','Cervélo':'西法利奥','Liv':'丽以芙','Dahon':'大行','Santa Cruz':'圣克鲁兹','Fuji':'富士','Orbea':'奥贝亚','Cube':'立方体'}
const spinBikes = new Set([6765,60880])
aliases.SCOTT='斯科特'
Object.assign(aliases,domesticAliases)
for(const row of bikes){
  if(!row[6]&&domesticSpecs[row[5]]?.[3])row[6]=domesticSpecs[row[5]][3]
}
const local = new Set([...picks.flat(),12077,12667,12668,12675,133,13648,13672,14013,1490,2315,26561,27651,33413,37630,38713,38727,38750,40430,44304,44315,48901,5197,60758,60928,63223,66168,6830,737,753,7858,882,8993])
const featured = [...new Set([6765,60880,27658,60995,5234,67097,8708,40671,66975,12638,27675,67030,...local])]
const indexes = typeof bikes==='undefined'?[]:bikes.map((row,index)=>index)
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
const arrow = '<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>'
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
  const id=bikes[index][5]
  if(garage.has(id)) garage.delete(id)
  else garage.add(id)
  try { localStorage.veloGarage=JSON.stringify([...garage]) }
  catch { toast('浏览器未允许存储，仅本次有效') }
  document.querySelectorAll(`[data-save="${index}"]`).forEach(button=>button.outerHTML=saveButton(index))
  if(location.hash==='#garage'&&!dialog.open)render(false)
}
function saveButton(index){
  const active=garage.has(bikes[index][5])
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
  const row=bikes[index]
  if(!row[6]) return '<span class="muted">暂无实车图</span>'
  const original=/^(china\/|https:\/\/)/.test(row[6])?row[6]:`https://bikebook.bikeindex.org/${row[6]}`
  const thumb=thumbnails.has(index)?`covers/${index}.webp`:''
  const url=local.has(index)?`photos/${index}.webp`:preview&&thumb?thumb:original
  const fallback=url===original?thumb||domesticSpecs[row[5]]?.[3]||'':original
  return `<img class="loading" decoding="async" referrerpolicy="no-referrer" data-photo="${index}" data-fallback="${escapeText(fallback===url?'':fallback)}" ${lazy?'data-src':'src'}="${escapeText(url)}">`
}
document.addEventListener('load',event=>{
  if(event.target.tagName==='IMG')event.target.classList.remove('loading')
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
function categories(){
  return `<section class="wrap"><div class="cats">${covers.map((index,cat)=>`<a href="#all/${cat}">${photo(index,false)}<strong>${types[cat]}</strong></a>`).join('')}<a href="#all">全部车型 ${arrow}</a></div></section>`
}
function popular(ids){
  const priority=new Map(featured.map((index,rank)=>[index,featured.length-rank]))
  const families=new Map()
  const scores=new Map()
  for(const index of ids){
    const [cat,brand,series,,year]=bikes[index]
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
  return ids.sort((left,right)=>Number(!!bikes[right][6])-Number(!!bikes[left][6])||scores.get(right)-scores.get(left))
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
    count:main.querySelector('.cards,.directory')?.childElementCount||0,
    series:main.querySelector('#filter')?.value,
    brand:main.querySelector('[aria-label="品牌"]')?.value,
    year:main.querySelector('[aria-label="年份"]')?.value,
    withImage:main.querySelector('.filters input')?.checked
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
    const [cat,brand,series,name,year,id,image,sport,kind,last]=bikes[index]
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
function list(ids,{title='',back='',byType=false,filterable=false}={}){
  filterable=ids.length>1&&(filterable||byType)
  const brands=byType?[...new Set(ids.map(index=>bikes[index][1]))].sort((left,right)=>left.localeCompare(right)):[]
  const brandFilter=byType?`<select aria-label="品牌"><option value="">全部品牌</option>${brands.map(name=>`<option value="${escapeText(name)}">${escapeText(name)} ${aliases[name]||''}</option>`).join('')}</select>`:''
  const years=new Set()
  if(filterable) for(const index of ids){
    const row=bikes[index]
    if(row[4])for(let year=row[4];year<=(row[9]||row[4]);year++)years.add(year)
  }
  const empty=location.hash==='#garage'?`<a href="#home">去图鉴收集 ${arrow}</a>`:'没有匹配的车型'
  main.innerHTML=`<section class="wrap">
    ${title?`<div class="heading"><a href="${back}">‹ ${escapeText(title)}</a></div>`:''}
    ${filterable?`<div class="filters">${brandFilter}<select aria-label="年份"><option value="">全部年份</option>${[...years].sort((first,second)=>second-first).map(year=>`<option>${year}</option>`).join('')}</select><label><input type="checkbox"> 仅看有图</label></div>`:''}
    <div class="cards"></div><div class="empty" ${ids.length?'hidden':''}>${empty}</div>
    </section>`
  if(!filterable)return cards(ids)
  const filters=main.querySelector('.filters')
  const state=positions.get(route)
  if(state?.brand&&byType)filters.querySelector('[aria-label="品牌"]').value=state.brand
  if(state?.year)filters.querySelector('[aria-label="年份"]').value=state.year
  filters.querySelector('input').checked=!!state?.withImage
  filters.onchange=()=>{
    const year=Number(document.querySelector('[aria-label="年份"]').value)
    const brand=document.querySelector('.filters [aria-label="品牌"]')?.value
    const withImage=document.querySelector('.filters input').checked
    const results=ids.filter(index=>{
      const row=bikes[index]
      return (!brand||brand===row[1])&&(!withImage||row[6])&&(!year||year>=row[4]&&year<=(row[9]||row[4]))
    })
    document.querySelector('.empty').hidden=!!results.length
    cards(results)
  }
  filters.onchange()
}
function directory(ids,cat,brand){
  const groups=new Map()
  for(const index of ids){
    const key=bikes[index][brand?2:1]
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(index)
  }
  const entries=[...groups].map(([name,items])=>{
    const withPhoto=brand?sortBikes(items.filter(index=>bikes[index][6])):[]
    const cover=withPhoto.find(index=>spinBikes.has(index))??withPhoto.find(index=>local.has(index)||thumbnails.has(index)||bikes[index][6].startsWith('china/'))??withPhoto[0]
    const priority=brand?Number(cover!==undefined):Number(!!badges[name])
    const alternate=withPhoto.filter(index=>index!==cover).slice(0,2)
    return {name,items,cover,priority,alternate}
  }).sort((first,second)=>second.priority-first.priority||second.items.length-first.items.length)
  main.insertAdjacentHTML('beforeend',`<section class="wrap">${brand?`<div class="heading"><a href="#brands/${cat}">‹ ${escapeText(brand)}</a><input id="filter" type="search" placeholder="查找系列" aria-label="筛选"></div>`:''}
    <div class="directory ${brand?'series':'brands'}"></div><p class="empty" hidden>没有匹配项</p></section>`)
  const grid=document.querySelector('.directory')
  const input=document.querySelector('#filter')
  function showEntries(){
    const query=normalize(input?.value||'')
    const matches=entries.filter(({name})=>normalize(name+' '+(brand?'':aliases[name]||'')).includes(query))
    document.querySelector('.empty').hidden=!!matches.length
    continuous(grid,matches,({name,cover,alternate})=>{
      const link=brand?`models/${cat}/${encodeURIComponent(brand)}/`:`series/${cat}/`
      const picture=brand?(cover===undefined?'<small>暂无实车图</small>':photo(cover,true,true)):badge(name)
      const label=brand?name:aliases[name]?.split(' ')[0]||name.replace(/ (Bicycles|Bikes|Bicycle)$/i,'')
      return `<a href="#${link}${encodeURIComponent(name)}"><span class="cover" data-alternate="${alternate.join(',')}">${picture}</span>${brand||badges[name]?`<strong>${escapeText(label)}</strong>`:''}</a>`
    })
  }
  if(input){
    input.value=positions.get(route)?.series||''
    input.oninput=showEntries
  }
  showEntries()
}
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
  const [page='home',cat='all',brand,series]=(location.hash.slice(1)||'home').split('/').map(decodeURIComponent)
  if(reset)dialog.close()
  const byType=page==='all'||(page==='home'&&cat!=='all')
  const tab=byType?'types':['series','models','search'].includes(page)?'brands':page
  document.querySelectorAll('nav a').forEach(link=>link.classList.toggle('active',link.hash==='#'+tab))
  main.innerHTML=''
  resetImages()
  search.form.hidden=page!=='search'&&page!=='brands'
  if(page!=='search') search.value=''
  if(page==='home'&&!byType){
    list(featured)
  }else if(page==='types'){
    main.innerHTML=categories()
  }
  else if(page==='garage') list(indexes.filter(index=>garage.has(bikes[index][5])))
  else if(page==='search'){
    if(!location.hash.includes('/')){
      search.value=''
      directory(indexes,'all')
      search.focus()
      return
    }
    search.value=cat
    const query=searchTerms(cat)
    keys??=bikes.map(([cat,brand,series,name,year,id,photo,sport,kind,last])=>{
      const facts=domesticSpecs[id]?.[2].filter(([label])=>!['发布年份','当年参考价','资料说明'].includes(label)).map(([,value])=>value)
      return normalize([brand,aliases[brand]||'',name,series,types[cat],year,last,sport,kind,facts?.join('|')].join('|'))
    })
    const matches=query.length?indexes.filter(index=>query.every(term=>{
      const row=bikes[index]
      return /^(199[89]|20[012]\d)$/.test(term)?Number(term)>=row[4]&&Number(term)<=(row[9]||row[4]):keys[index].includes(term)
    })):[]
    list(sortBikes(matches),{filterable:true})
    const brands=[...new Set(matches.map(index=>bikes[index][1]))].filter(name=>query.every(term=>normalize(name+' '+(aliases[name]||'')).includes(term)))
    if(brands.length){
      main.querySelector('section').insertAdjacentHTML('afterbegin',`<div class="matching">${brands.map(name=>`<a href="#series/all/${encodeURIComponent(name)}">${escapeText(name)}</a>`).join('')}</div>`)
    }
  }else{
    const ids=indexes.filter(index=>{
      const row=bikes[index]
      return (cat==='all'||row[0]===Number(cat))&&(!brand||brand===row[1])&&(!series||series===row[2])
    })
    if(byType){
      list(popular(ids),{title:types[cat]||'全部车型',back:'#types',byType:true})
      return
    }
    if(page==='brands'||page==='series') directory(ids,cat,brand)
    else list(sortBikes(ids),{title:series||'全部车型',back:`#series/${cat}/${encodeURIComponent(brand)}`,filterable:true})
  }
}
function sortBikes(ids){
  return ids.sort((left,right)=>Number(!!bikes[right][6])-Number(!!bikes[left][6])||bikes[right][4]-bikes[left][4]||Number(local.has(right))-Number(local.has(left)))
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
  const term=search.value.trim()
  const hash=term?'#search/'+encodeURIComponent(term):'#brands'
  if(location.hash===hash)return
  history.replaceState(null,'',hash)
  const value=search.value
  const caret=search.selectionStart
  render(false)
  search.value=value
  search.setSelectionRange(caret,caret)
}
search.oninput=event=>{
  clearTimeout(searchTimer)
  if(!event.isComposing)searchTimer=setTimeout(searchNow,180)
}
search.form.onsubmit=event=>{
  event.preventDefault()
  searchNow()
  search.blur()
}
document.addEventListener('keydown',event=>{
  if(event.key==='/'&&!dialog.open&&event.target.tagName!=='INPUT'){
    event.preventDefault()
    if(search.form.hidden)location.hash='search'
    else search.focus()
  }
})
window.addEventListener('popstate',event=>{
  if((location.hash||'#home')!==route)render()
  if(event.state?.bike!==undefined){
    if(dialog.open&&current===event.state.bike)dialog.querySelector('.zoom')?.remove()
    else openBike(event.state.bike)
    if(event.state.zoom)showZoom(event.state.bike)
  }else if(dialog.open)dialog.close()
})
if(indexes.length)render()
