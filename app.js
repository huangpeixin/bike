const main = document.querySelector('main')
extraCovers.forEach(index=>thumbnails.add(index))
const dialog = document.querySelector('dialog')
const search = document.querySelector('input')
const types = ['公路车','山地车','砾石车','城市通勤','电助力车','折叠车','BMX / 技巧','儿童车','货运车','旅行车','其他车型']
const aliases = {'Trek':'崔克','Giant':'捷安特','Specialized':'闪电','Merida Bikes':'美利达','Brompton Bicycle':'小布 布朗普顿','Cannondale':'佳能戴尔','Bianchi':'比安奇','Pinarello':'皮纳瑞罗','Scott':'斯科特','Canyon bicycles':'峡谷','Colnago':'梅花','Cervélo':'西法利奥','Liv':'丽以芙','Dahon':'大行','Santa Cruz':'圣克鲁兹','Fuji':'富士','Orbea':'奥贝亚','Cube':'立方体'}
aliases.SCOTT='斯科特'
let records=firstCards
let regional={}
const normalize = text => text.normalize('NFD').toLowerCase().replace(/[\s\p{M}._/-]/gu,'')
let keys=[]
let indexed=0
function indexRows(limit){
  while(indexed<limit){
    const [cat,brand,series,name,year,id,,sport,kind,last]=records[indexed]
    const facts=regional[id]?.[2].filter(([label])=>!['发布年份','当年参考价','资料说明'].includes(label)).map(([,value])=>value)
    keys[indexed]=normalize([brand,aliases[brand]||'',name,series,types[cat],year,last,sport,kind,groupName(indexed),facts?.join('|')].join('|'))
    indexed++
  }
}
function prepareSearch(){
  if(indexed>=records.length)return
  indexRows(Math.min(indexed+1200,records.length))
  if(window.requestIdleCallback)requestIdleCallback(prepareSearch)
  else setTimeout(prepareSearch,20)
}
function searchTerms(text){
  text=text.replace(/瑞克多(?:\s*reacto)?/gi,' REACTO ')
  const terms=text.normalize('NFKC').replace(/的(?=\s*\d{2,4}(?:年|款))/g,' ').replace(/(?<!\d)((?:19|20)?\d{2})\s*(?:年款?|款)的?/g,(_,year)=>` ${year.length===2?(Number(year)>90?'19':'20')+year:year} `).replace(/^(20[012]\d)(?=[a-z\u4e00-\u9fff])/i,'$1 ').trim().split(/\s+/).map(normalize).filter(Boolean)
  const names=Object.entries(aliases).flatMap(([brand,alias])=>[brand,...alias.split(' ')]).map(normalize).sort((left,right)=>right.length-left.length)
  return terms.flatMap(term=>{
    const brand=names.find(name=>term.length>name.length&&(term.startsWith(name)||term.endsWith(name)))
    if(!brand)return [term]
    return [brand,term.startsWith(brand)?term.slice(brand.length):term.slice(0,-brand.length)]
  })
}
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
const imageQueue=new Set()
const loadingImages=new Set()
const canPreload=()=>!document.hidden&&!navigator.connection?.saveData&&!/2g|3g/.test(navigator.connection?.effectiveType)
let direction=1
let scrollFrame
let settleTimer
let scrolling=false
function drainImages(){
  if(dialog.open||document.hidden)return
  const ahead=canPreload()&&!scrolling?Math.min(innerHeight,900):0
  const candidates=[]
  for(const image of imageQueue){
    if(!image.isConnected){imageQueue.delete(image);continue}
    const {top,bottom}=image.getBoundingClientRect()
    const distance=top>=innerHeight?top-innerHeight+1:bottom<=0?bottom-1:0
    if(!distance||distance*direction>0&&Math.abs(distance)<=ahead)candidates.push({image,distance:Math.abs(distance)})
  }
  candidates.sort((left,right)=>left.distance-right.distance)
  for(const {image,distance} of candidates){
    if(loadingImages.size>=(distance?2:6))break
    imageQueue.delete(image)
    imageObserver.unobserve(image)
    loadingImages.add(image)
    image.fetchPriority=distance?'low':'high'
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
},{rootMargin:'900px 0px'})
document.addEventListener('visibilitychange',drainImages)
window.addEventListener('resize',drainImages)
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
function photoSource(index,preview){
  const row=records[index]
  const original=/^(china\/|archive\/|https:\/\/)/.test(row[6])?row[6]:`https://bikebook.bikeindex.org/${row[6]}`
  const full=local.has(index)?coverPath(index,row):original
  const small=extraSmall.has(index)||thumbnailSource(index,row)?`small/${index}.webp`:
    original.startsWith('https://bikebook.bikeindex.org/')?`https://wsrv.nl/?url=${encodeURIComponent(original.slice(8))}&w=360&h=270&fit=inside&output=webp&q=73`:
    original.replace(/@\d+w$/,'@360w')
  if(preview)return {url:small,fallback:full}
  if(!local.has(index)&&!bikeFrames.has(index)&&original.startsWith('https://bikebook.bikeindex.org/')){
    return {url:`https://wsrv.nl/?url=${encodeURIComponent(original.slice(8))}&w=1800&we&output=webp&q=90`,fallback:original}
  }
  return {url:full,fallback:local.has(index)?original:regional[row[5]]?.[3]||small}
}
function photo(index,lazy=true,preview=false){
  if(!records[index][6]) return '<span class="muted">暂无实车图</span>'
  if(preview&&lazy&&firstImages[index])return firstPhoto(index,firstImages[index])
  const {url,fallback}=photoSource(index,preview)
  return `<img class="loading" decoding="async" ${url.startsWith('https://wsrv.nl/')?'crossorigin="anonymous"':''} ${preview?'':'fetchpriority="high"'} referrerpolicy="no-referrer" data-photo="${index}" data-fallback="${escapeText(fallback===url?'':fallback)}" ${lazy?'data-src':'src'}="${escapeText(url)}">`
}
for(const image of document.querySelectorAll('[data-first] img[data-photo]')){
  if(image.complete)revealPhoto(image)
}
document.addEventListener('load',event=>{
  const image=event.target
  if(image.tagName==='IMG'&&image.classList.contains('loading')){
    revealPhoto(image)
  }
  if(loadingImages.delete(event.target))drainImages()
},true)
document.addEventListener('error',event=>{
  if(event.target.tagName==='IMG'){
    if(!event.target.isConnected)return
    if(event.target.closest('.film-poster'))return event.target.remove()
    if(event.target.dataset.fallback){
      event.target.removeAttribute('crossorigin')
      event.target.src=event.target.dataset.fallback
      delete event.target.dataset.fallback
      return
    }
    const fallback=event.target.closest('[data-alternate]')
    if(fallback){
      const [next,...remaining]=fallback.dataset.alternate.split(',').filter(Boolean)
      fallback.dataset.alternate=remaining.join(',')
      if(next){
        const queued=loadingImages.delete(event.target)
        fallback.innerHTML=photo(Number(next),false,true)
        if(queued)loadingImages.add(fallback.querySelector('img'))
        return
      }
    }
    const message=document.createElement('span')
    if(event.target.nextElementSibling?.classList.contains('still')){
      event.target.nextElementSibling.dataset.photo=event.target.dataset.photo
      event.target.nextElementSibling.classList.remove('still')
      event.target.remove()
      return
    }
    message.className='muted'
    const retry=event.target.closest('.visual')
    message.textContent=event.target.classList.contains('badge')?event.target.alt:retry?'实车图加载失败，点此重试':'实车图加载失败'
    if(retry){
      const index=Number(event.target.dataset.photo)
      message.onclick=()=>retry.innerHTML=photo(index,false)
    }
    event.target.replaceWith(message)
    if(loadingImages.delete(event.target))drainImages()
  }
},true)
let observer
let activeBikes=[]
let route=''
const positions=new Map()
history.scrollRestoration='manual'
function remember(){
  if(!route)return
  positions.set(route,{
    top:window.scrollY,
    count:main.querySelectorAll('.cards article,.directory a').length
  })
}
let restoreCount=0
let appendCards
let albumGroups
function continuous(grid,items,markup){
  observer?.disconnect()
  const existing=grid.hasAttribute('data-first')?grid.childElementCount:0
  grid.removeAttribute('data-first')
  if(!existing)grid.replaceChildren()
  resetImages()
  grid.hidden=!items.length
  let offset=existing
  function append(){
    const block=items.slice(offset,offset+Math.max(36,restoreCount))
    restoreCount=0
    const start=grid.childElementCount
    grid.insertAdjacentHTML('beforeend',block.map((item,position)=>markup(item,offset+position)).join(''))
    for(let child=start;child<grid.childElementCount;child++){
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
function cards(results,exact,context=''){
  albumGroups=null
  activeBikes=context==='series'?results:results.sort((left,right)=>exact&&Number(exact.has(right))-Number(exact.has(left))||yearOrder(left,right))
  continuous(main.querySelector('.cards'),activeBikes,index=>cardMarkup(index,photo(index,true,true),shortGroup(index),context))
}
function album(ids,profile){
  activeBikes=[]
  albumGroups=ids?albumSeries(ids,filters.order):firstSeries.map(([index])=>[index])
  sorting.hidden=albumGroups.length<2
  continuous(main.querySelector('.cards'),albumGroups,(items,position)=>{
    const index=items[0]
    const snapshot=!ranked&&firstSeries[position]
    const count=snapshot?snapshot[1]:items.length
    const year=snapshot?snapshot[2]:seriesYear(items)
    return seriesMarkup(index,photo(index,true,albumGroups.length>1),count,year,items.slice(1,3).filter(other=>records[other][6]),!!profile)
  })
  if(profile&&header.dataset.mode==='search'){
    const link=linkTo({brand:profile,query:'',searching:''})
    main.querySelector('.wrap').insertAdjacentHTML('afterbegin',`<a class="brand-profile result-brand" href="${link}">${badge(profile)}</a>`)
  }
}
function directory(ids){
  const groups=new Map()
  for(const index of ids){
    const key=records[index][1]
    if(!groups.has(key))groups.set(key,new Set())
    groups.get(key).add(records[index][2])
  }
  const priority=new Map(featuredBrands.map((name,rank)=>[name,featuredBrands.length-rank]))
  const entries=[...groups.keys()].sort((left,right)=>(priority.get(right)||0)-(priority.get(left)||0)||Number(!!badges[right])-Number(!!badges[left])||groups.get(right).size-groups.get(left).size)
  main.insertAdjacentHTML('beforeend',`<section class="wrap"><div class="heading"><a href="${linkTo({brand:'',series:'',picker:'',searching:''})}">全部品牌</a></div>
    <div class="directory brands"></div><p class="empty" hidden>没有匹配项</p></section>`)
  const grid=document.querySelector('.directory')
  function showEntries(){
    const query=normalize(search.value)
    const matches=entries.filter(name=>normalize(name+' '+(aliases[name]||'')).includes(query)||normalize((aliases[name]||'')+name).includes(query))
    document.querySelector('.empty').hidden=!!matches.length
    continuous(grid,matches,name=>{
      const link=linkTo({brand:name,series:'',picker:''})
      const label=aliases[name]?.split(' ')[0]||name.replace(/ (Bicycles|Bikes|Bicycle)$/i,'')
      const examples=[...groups.get(name)].slice(0,2).join(' · ')
      return `<a href="${link}"><span class="cover">${badge(name)}</span>${badges[name]||aliases[name]?`<strong>${escapeText(label)}</strong>`:''}<small>${groups.get(name).size} 个系列</small><span class="examples">${escapeText(examples)}</span></a>`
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
const pageTitle=document.querySelector('#page-title')
const sorting=document.querySelector('#sorting')
const sortLabel=sorting.querySelector('summary')
sorting.onclick=event=>{
  const button=event.target.closest('[data-order]')
  if(!button)return
  sorting.open=false
  sortLabel.focus({preventScroll:true})
  changeFilters({order:button.dataset.order})
}
document.addEventListener('click',event=>{
  if(!sorting.contains(event.target))sorting.open=false
})
sorting.onkeydown=event=>{
  if(event.key==='Escape'){
    sorting.open=false
    sortLabel.focus()
  }
}
let filters={}
let ranked
let albumFailed=false
let filterDirectory
function linkTo(change){
  const params=new URLSearchParams()
  if('series' in change&&!('line' in change))change={...change,line:''}
  for(const [key,value] of Object.entries({...filters,...change})){
    if(value)params.set(key,value)
  }
  return params.size?'#album?'+params:'#home'
}
function changeFilters(change,replace=false){
  const hash=linkTo(change)
  if(hash===location.hash)return
  if(replace)history.replaceState(history.state?.bike!==undefined?null:history.state,'',hash)
  else history.pushState({from:route},'',hash)
  render()
}
function readFilters(){
  if(route.startsWith('#album?')){
    const params=new URLSearchParams(route.slice(7))
    params.delete('photo')
    const result=Object.fromEntries(params)
    if(result.brand==='Specialized'&&/^s-works$/i.test(result.series)){
      result.query=['S-Works',result.query].filter(Boolean).join(' ')
      delete result.series
    }
    if(result.series)result.series=catalogSeries(result.brand,result.series)
    return result
  }
  const [page,cat,brand,series]=route.slice(1).split('/').map(decodeURIComponent)
  if(page==='search')return {query:cat}
  if(page==='garage')return {saved:'1'}
  return {cat:cat==='all'?'':cat,brand,series,picker:page==='brands'?'brand':page==='series'?'series':''}
}
function openSearch(){
  if(search.form.hidden)changeFilters({searching:'1',series:'',line:'',brand:'',saved:''})
  header.classList.remove('away')
  search.focus()
}
savedButton.onclick=()=>changeFilters({saved:'1',year:'',cat:'',power:'',material:'',use:''})
findButton.onclick=openSearch
brandButton.onclick=()=>changeFilters({picker:'brand'})
seriesButton.onclick=()=>{
  clearTimeout(searchTimer)
  if(history.state?.fromAlbum||history.state?.from)return history.back()
  if(filters.picker)return changeFilters({picker:''})
  if(filters.series)return changeFilters({series:'',query:''})
  changeFilters({brand:'',query:'',searching:'',line:'',saved:''})
}
function renderHeader(){
  const {picker,query,searching,brand,series,saved}=filters
  sorting.open=false
  sorting.hidden=true
  for(const button of sorting.querySelectorAll('button')){
    const selected=button.dataset.order===(filters.order||'')
    button.ariaPressed=String(selected)
    if(selected){
      sortLabel.textContent=button.textContent
      sortLabel.ariaLabel=`系列排序，${button.textContent}`
    }
  }
  const mode=picker||searching||query&&!series?'search':saved||brand||series?'detail':'browse'
  header.dataset.mode=mode
  header.classList.remove('away')
  seriesButton.hidden=mode==='browse'
  brandButton.hidden=mode==='search'||!!series||!!saved
  brandButton.classList.remove('brand-profile')
  brandButton.textContent='品牌'
  brandButton.ariaLabel='品牌'
  if(brand&&!brandButton.hidden)brandOverview(brand)
  pageTitle.hidden=mode!=='detail'||!saved&&!series
  pageTitle.innerHTML=`<strong>${escapeText(saved?'喜欢的车':series)}</strong>`
  refine.hidden=!!picker
  search.form.hidden=mode!=='search'
  search.placeholder=picker?'查找品牌':'品牌、系列或型号'
  search.ariaLabel=picker?'查找品牌':'搜索车型'
  findButton.ariaExpanded=String(!search.form.hidden)
}
rail.onclick=event=>{
  if(event.target.matches('button'))changeFilters({cat:event.target.dataset.cat,series:'',picker:'',brand:filters.series?'':filters.brand})
}
let lastTop=0
window.addEventListener('scroll',()=>{
  const top=Math.max(0,scrollY)
  direction=top<lastTop?-1:1
  scrolling=true
  if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;drainImages()})
  clearTimeout(settleTimer)
  settleTimer=setTimeout(()=>{scrolling=false;drainImages()},110)
  if(Math.abs(top-lastTop)<10&&top>0)return
  header.classList.toggle('away',top>header.offsetHeight&&top>lastTop&&document.activeElement!==search)
  lastTop=top
},{passive:true})
const browseTools=document.createElement('section')
const typeGrid=main.querySelector('.type-grid')
const homeGallery=createHome(typeGrid)
browseTools.className='browse-tools'
const filterBar=header.querySelector('.filters')
function placeBrowseTools(){
  header.classList.toggle('gallery-header',route==='#home')
  if(header.dataset.mode!=='browse'){
    filterBar.insertBefore(brandButton,pageTitle)
    filterBar.append(sorting,refine)
    return
  }
  const popularBrands=[['Giant','捷安特'],['Xds','喜德盛'],['Specialized','闪电'],['Trek','崔克'],['Merida Bikes','美利达']]
  const available=ranked&&(filters.cat||refine.classList.contains('active'))?new Set(facetRows.filter(index=>matchesFacets(index,filters)).map(index=>records[index][1])):null
  const shortcuts=popularBrands.filter(([name])=>!available||available.has(name))
  browseTools.innerHTML=`<div class="brand-shortcuts">${shortcuts.map(([name,label])=>
    `<a href="${linkTo({brand:name})}"><span class="mark">${badge(name)}</span>${label}</a>`).join('')}</div>
    <div class="series-tools"><h1>车系</h1></div>`
  brandButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>全部品牌'
  browseTools.firstElementChild.append(brandButton)
  browseTools.lastElementChild.append(sorting,refine)
  main.prepend(browseTools)
  if(route==='#home'){
    homeGallery.querySelector('[data-home=brands] .brand-shortcuts')?.remove()
    homeGallery.querySelector('[data-home=brands]').append(browseTools.firstElementChild)
    browseTools.querySelector('h1').textContent='全部车系'
    main.prepend(homeGallery)
  }
}
let tabSwipe
document.addEventListener('touchstart',event=>{
  tabSwipe=null
  if(event.touches.length!==1||dialog.open||choices.open||sorting.open||window.visualViewport?.scale>1)return
  if(route==='#home'||!event.target.closest('main,#film-menu')||event.target.closest('details,.strip,.lines,.matching,.screen'))return
  const active=header.querySelector('[data-mode=browse] #types [aria-pressed=true],[data-mode=films] #film-menu a[aria-current=page]')
  if(!active)return
  const touch=event.touches[0]
  if(touch.clientX<24||touch.clientX>innerWidth-24)return
  tabSwipe={touch,route,active}
},{passive:true})
document.addEventListener('touchmove',event=>{
  if(!tabSwipe)return
  const touch=event.touches[0]
  const vertical=Math.abs(touch.clientY-tabSwipe.touch.clientY)
  if(vertical>10&&vertical>=Math.abs(touch.clientX-tabSwipe.touch.clientX))tabSwipe=null
},{passive:true})
document.addEventListener('touchcancel',()=>{tabSwipe=null})
document.addEventListener('touchend',event=>{
  const swipe=tabSwipe
  tabSwipe=null
  if(!swipe||swipe.route!==route||event.touches.length||dialog.open||choices.open)return
  const touch=event.changedTouches[0]
  const delta=touch.clientX-swipe.touch.clientX
  const distance=Math.abs(delta)
  if(distance<Math.max(48,Math.min(84,innerWidth*.15))||distance<Math.abs(touch.clientY-swipe.touch.clientY)*1.6)return
  const target=delta<0?swipe.active.nextElementSibling:swipe.active.previousElementSibling
  if(!target||!target.isConnected)return
  if(event.cancelable)event.preventDefault()
  if(target.matches('button'))target.click()
  else{
    history.pushState({from:route},'',target.hash)
    render()
  }
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    main.animate([{transform:`translateX(${-Math.sign(delta)*24}px)`,opacity:.65},{transform:'none',opacity:1}],{duration:190,easing:'ease-out'})
  }
},{passive:false})
function render(reset=true){
  remember()
  route=location.hash||'#home'
  const state=positions.get(route)
  restoreCount=state?.count||0
  renderRoute(reset)
  placeBrowseTools()
  restoreCount=0
  window.scrollTo(0,state?.top||0)
  direction=1
}
function renderRoute(reset){
  observer?.disconnect()
  clearTimeout(searchTimer)
  const previousFilters=filters
  filters=readFilters()
  if(previousFilters.brand!==filters.brand||previousFilters.series!==filters.series||previousFilters.query!==filters.query||filters.picker)comparison=null
  if(filters.picker==='series')Object.assign(filters,{picker:'',series:''})
  const {cat,brand,series,query='',picker,year,saved}=filters
  updateFacets([])
  if(reset){
    dialog.close()
    choices.close()
  }
  const cinema=route.startsWith('#films')
  document.querySelector('#film-menu').hidden=!cinema
  for(const link of header.querySelectorAll('.section-link')){
    link.ariaCurrent=(link.hash==='#films')===cinema?'page':null
  }
  if(cinema){
    sorting.open=false
    header.classList.remove('away')
    header.dataset.mode='films'
    resetImages()
    return renderFilms()
  }
  renderHeader()
  for(const button of rail.children){
    const active=button.dataset.cat===(cat||'')
    button.ariaPressed=String(active)
    if(active&&(button.offsetLeft<rail.scrollLeft||button.offsetLeft+button.offsetWidth>rail.scrollLeft+rail.clientWidth)){
      rail.scrollLeft=button.offsetLeft-rail.clientWidth/2+button.offsetWidth/2
    }
  }
  if(picker){
    if(reset)search.value=''
  }else if(search.value.trim()!==query)search.value=query
  filterDirectory=null
  const initial=route==='#home'&&main.querySelector('[data-first]')
  if(!initial)main.innerHTML=''
  resetImages()
  if(!ranked){
    if(route==='#home'){
      if(!initial)main.innerHTML='<section class="wrap"><div class="cards"></div></section>'
      album()
      if(albumFailed)showAlbumRetry()
    }else if(albumFailed){
      showAlbumRetry()
    }else{
      activeBikes=[]
      main.innerHTML=`<section class="wrap cards skeleton pending" aria-busy="true">${'<article><div class="card"><span class="mark"></span><span class="image"></span><span class="caption"><strong></strong><small>&nbsp;</small></span></div></article>'.repeat(16)}</section>`
    }
    return
  }
  const terms=searchTerms(query)
  if(terms.length)indexRows(records.length)
  const matches=ranked.filter(index=>{
    const row=records[index]
    if(!matchesType(index,cat)||saved&&!garage.has(row[5]))return false
    if(picker!=='brand'&&brand&&brand!==row[1])return false
    if(!picker&&series&&series!==row[2])return false
    const inYear=value=>Number(value)>=row[4]&&Number(value)<=(row[9]||row[4])
    return terms.every(term=>yearTerm.test(term)?inYear(term):keys[index].includes(term))
  })
  const result=searchMatches(matches,terms)
  const inSeries=series&&brand||!saved&&result.series&&result.ids.length>1
  const lines=inSeries?seriesLines(orderSeries(result.ids)):null
  updateFacets(lines?.get(filters.line)||result.ids)
  const ids=result.ids.filter(index=>matchesFacets(index,filters))
  if(picker)return directory(ids)
  const empty=saved&&!garage.size?'还没有喜欢的车':'没有匹配的车型'
  main.innerHTML=`<section class="wrap"><div class="cards"></div><div class="empty" ${ids.length?'hidden':''}>${empty}<br><a href="#home">查看全部</a></div></section>`
  if(!ids.length&&brand&&series){
    const full=linkTo({cat:'',year:'',material:'',power:'',use:'',query:'',line:''})
    main.querySelector('.empty a').outerHTML=`<a href="${full}">完整系列</a>`
  }else if(!ids.length&&query&&(brand||cat||year||saved||filters.material||filters.power||filters.use)){
    main.querySelector('.empty a').outerHTML=`<a href="#search/${encodeURIComponent(query)}">在全部车中查找</a>`
  }
  if(inSeries){
    if(!ids.length)comparison=null
    const line=seriesOverview(ids,lines)
    cards(line||ids,null,'series')
    updateComparison()
  }
  else if(saved||result.direct)cards(ids,result.exact)
  else album(ids,result.brand||(!query&&brand))
}
function sortBikes(ids){
  return ids.sort((left,right)=>Number(!!records[right][6])-Number(!!records[left][6])||records[right][4]-records[left][4]||Number(local.has(right))-Number(local.has(left)))
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]')
  if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
    event.preventDefault()
    if(link.hash===route){window.scrollTo(0,0);return}
    history.pushState({from:route},'',link.hash)
    render()
    return
  }
  const button=event.target.closest('button')
  if(!button)return
  if(button.hasAttribute('data-compare')){
    comparison=comparison?null:[]
    updateComparison()
    return
  }
  if(button.hasAttribute('data-line')){
    const hash=linkTo({line:button.dataset.line})
    history.replaceState(history.state,'',hash)
    render()
    return
  }
  if(button.hasAttribute('data-all-series')){
    fullSeries(dialog.open?current:activeBikes[0])
    return
  }
  if(button.hasAttribute('data-series')){
    const [,brand,series]=records[Number(button.dataset.series)]
    const query=searchTerms(filters.query||'').filter(term=>yearTerm.test(term)).join(' ')
    history.pushState({fromAlbum:true},'',linkTo({brand,series,picker:'',query,searching:''}))
    render()
  }
  if(button.hasAttribute('data-bike')){
    const index=Number(button.dataset.bike)
    if(comparison)return compareBike(index)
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
  const query=search.value.trim()
  const terms=searchTerms(query)
  const otherBrand=filters.brand&&Object.entries(aliases).some(([brand,names])=>
    brand!==filters.brand&&[brand,...names.split(' ')].some(name=>terms.includes(normalize(name))))
  changeFilters({query,searching:query?'':'1',picker:'',series:'',line:'',brand:filters.series||otherBrand?'':filters.brand},true)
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
  if(event.key==='/'&&!route.startsWith('#films')&&!dialog.open&&!choices.open&&event.target.tagName!=='INPUT'){
    event.preventDefault()
    openSearch()
  }
})
window.addEventListener('popstate',event=>{
  if((location.hash||'#home')!==route)render()
  if(event.state?.pair)return showComparison(event.state.pair)
  if(event.state?.bike!==undefined&&records[event.state.bike]){
    const faces=dialog.open&&dialog.querySelector('.faces:not(.outgoing)')
    if(faces&&(current===event.state.bike||!event.state.configuration&&!event.state.zoom)){
      if(current!==event.state.bike)history.replaceState({bike:current},'')
      const zoom=dialog.querySelector('.zoom')
      zoom?.remove()
      if(zoom)faces.querySelector('.close').focus({preventScroll:true})
      setCardFace(faces,!!event.state.configuration)
    }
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
function showAlbumRetry(){
  const retry=document.createElement('button')
  retry.className='album-retry'
  retry.textContent='图册未加载完整，点此重试'
  retry.onclick=()=>{
    albumFailed=false
    retry.remove()
    if(route!=='#home')render(false)
    completeAlbum()
  }
  main.prepend(retry)
}
async function loadAlbum(){
  if(location.protocol==='file:'||!window.DecompressionStream){
    await Promise.all([scriptFile('catalog.js',true),scriptFile('china.js?v=8',true),scriptFile('archive.js?v=1',true),scriptFile('groups.js?v=2',true).catch(()=>{})])
    prepareCatalog(bikes,domesticSpecs)
    return {rows:bikes,domestic:domesticSpecs,names:domesticAliases}
  }
  for(let attempt=0;attempt<2;attempt++){
    const controller=new AbortController()
    let timeout
    const resetTimeout=()=>{
      clearTimeout(timeout)
      timeout=setTimeout(()=>controller.abort(),15000)
    }
    resetTimeout()
    try{
      const response=await fetch(attempt?`${catalogURL}&retry=${Date.now()}`:catalogURL,{signal:controller.signal})
      if(!response.ok||!response.body)throw Error(`图册请求失败 ${response.status}`)
      resetTimeout()
      const progress=new TransformStream({
        transform(chunk,output){
          resetTimeout()
          output.enqueue(chunk)
        }
      })
      const stream=response.body.pipeThrough(progress).pipeThrough(new DecompressionStream('gzip'))
      const data=await new Response(stream).json()
      const codes=atob(data.codes)
      if(data.rows.length!==attributes.length||codes.length!==attributes.length)throw Error('图册数据不完整')
      groupNames=data.groups
      groupCodes=codes
      brakeCodes=data.brakes||''
      storyFacts=data.details||{}
      return data
    }catch(error){
      if(attempt)throw error
    }finally{
      clearTimeout(timeout)
    }
  }
}
async function completeAlbum(){
  try{
    const {rows,domestic,names}=await loadAlbum()
    records=rows
    regional=domestic
    Object.assign(aliases,names)
    ranked=popular(records.map((row,index)=>index))
    homeGallery.querySelector('[data-era-compare]').disabled=false
    setTimeout(prepareSearch,100)
    if(route.startsWith('#films'))return
    const groups=route==='#home'&&albumSeries(ranked)
    if(groups&&albumGroups?.every(([index],offset)=>groups[offset][0]===index)){
      updateFacets(ranked)
      albumGroups.splice(0,albumGroups.length,...groups)
      observer.observe(main.querySelector('.cards').lastElementChild)
    }else render(false)
    if(!dialog.open)restoreBike()
  }catch(error){
    console.error('图册加载失败',error)
    albumFailed=true
    if(route.startsWith('#films'))return
    main.querySelector('.pending')?.remove()
    showAlbumRetry()
  }
}
render()
requestAnimationFrame(()=>requestAnimationFrame(completeAlbum))
