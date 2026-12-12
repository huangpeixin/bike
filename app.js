const main = document.querySelector('main')
const dialog = document.querySelector('dialog')
const search = document.querySelector('input')
const types = ['公路车','山地车','砾石车','城市通勤','电助力车','折叠车','BMX / 技巧','儿童车','货运车','旅行车','其他车种']
const covers = [12421,60995,5234,5196,66975,8708,12666,38770,12181,17525,11134]
const aliases = {'Trek':'崔克','Giant':'捷安特','Specialized':'闪电','Merida Bikes':'美利达','Brompton Bicycle':'小布 布朗普顿','Cannondale':'佳能戴尔','Bianchi':'比安奇','Pinarello':'皮纳瑞罗','Scott':'斯科特','Canyon bicycles':'峡谷','Colnago':'梅花','Cervélo':'西法利奥','Liv':'丽以芙','Dahon':'大行','Santa Cruz':'圣克鲁兹','Fuji':'富士','Orbea':'奥贝亚','Cube':'立方体'}
const slides = [
  [6765,'Teammachine','R 01 FIVE','气动公路车'],
  [60995,'S-Works','Stumpjumper 15 EVO','全避震山地车'],
  [5234,'Impulso PRO','GRX Di2','砾石车'],
  [67097,'Madone SLR 9','AXS 1x Gen 8','气动公路车']
]
aliases.SCOTT='斯科特'
const local = new Set([...picks.flat(),12077,12667,12668,12675,133,13648,13672,14013,1490,2315,26561,27651,33413,37630,38713,38727,38750,40430,44304,44315,48901,5197,60758,60928,63223,66168,6830,737,753,7858,882,8993])
const featured = [...new Set([60880,27675,67030,40671,27658,8708,66975,12638,...local])]
const indexes = bikes.map((row,index)=>index)
const escapeText = value => String(value??'').replace(/[&<>"']/g,letter=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[letter]))
const normalize = text => text.normalize('NFD').toLowerCase().replace(/[\s\p{M}._/-]/gu,'')
const keys = bikes.map(([cat,brand,series,name,year,,photo,sport,kind,last])=>normalize([brand,aliases[brand]||'',name,series,types[cat],year,last,sport,kind].join(' ')))
const number = value => value.toLocaleString('en-US')
const arrow = '<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>'
const heart = '<svg viewBox="0 0 24 24"><path d="M12 21 3.8 13C-2 6 6 0 12 6.7 18 0 26 6 20.2 13Z"/></svg>'
const garage = new Set()
try { JSON.parse(localStorage.veloGarage||'[]').forEach(id=>garage.add(id)) } catch {}
let slide = 0
let results = []
let count = 0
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
  document.querySelectorAll(`[data-save="${index}"]`).forEach(button=>button.outerHTML=saveButton(index,button.classList.contains('wide')))
  if(location.hash==='#garage') render(false)
}
function saveButton(index,wide=false){
  const active=garage.has(bikes[index][5])
  const label=active?'从车库移除':'加入车库'
  return `<button class="save ${wide?'wide':''}" data-save="${index}" aria-label="${label}" title="${label}" aria-pressed="${active}">${heart}${wide?(active?'已加入车库':label):''}</button>`
}
function photo(index,lazy=true){
  const row=bikes[index]
  if(!row[6]) return '<span class="muted">暂无实车图</span>'
  const url=local.has(index)?`photos/${index}.webp`:`https://bikebook.bikeindex.org/${row[6]}`
  return `<img ${lazy?'loading="lazy"':''} alt="${escapeText(row[1]+' '+row[3])}" src="${escapeText(url)}">`
}
document.addEventListener('error',event=>{
  if(event.target.tagName==='IMG'){
    const message=document.createElement('span')
    message.className='muted'
    message.textContent='实车图加载失败'
    event.target.replaceWith(message)
  }
},true)
function hero(){
  const [index,title,subtitle,type]=slides[slide]
  const row=bikes[index]
  document.querySelector('.hero').innerHTML=`<div class="wrap stage">
    <div class="intro"><b class="maker">${row[1]}</b><h1>${title}<br><span class="${subtitle.length>14?'long':''}">${subtitle}</span></h1>
    <p>${type}<i></i>${row[4]} 款</p>
    <button class="primary" data-bike="${index}">查看车型 ${arrow}</button></div>
    <button class="heroImage" data-bike="${index}">${photo(index,false)}</button>
    <div class="dots">${slides.map((item,position)=>`<button data-slide="${position}" aria-label="第 ${position+1} 辆" aria-pressed="${position===slide}"></button>`).join('')}</div>
    <div class="arrows"><button data-slide="${(slide+3)%4}" aria-label="上一辆">${arrow}</button><button data-slide="${(slide+1)%4}" aria-label="下一辆">${arrow}</button></div>
    </div>`
}
function categories(all=false){
  return `<section class="wrap"><div class="heading"><h2>${all?'车型分类':'按类型探索'}</h2>${all?'<a href="#all">全部车型 '+arrow+'</a>':'<a href="#types">全部分类 '+arrow+'</a>'}</div>
  <div class="cats">${covers.slice(0,all?11:8).map((index,cat)=>`<a href="#brands/${cat}">${photo(index,false)}<strong>${types[cat]}</strong>${all?`<small>${number(bikes.filter(row=>row[0]===cat).length)} 款</small>`:''}</a>`).join('')}</div></section>`
}
function cards(){
  const block=results.slice(count,count+24)
  document.querySelector('.cards').insertAdjacentHTML('beforeend',block.map(index=>{
    const [cat,brand,series,name,year,id,image,sport,kind,last]=bikes[index]
    const years=last&&last!==year?`${year}–${last}`:year
    return `<article><button class="card" data-bike="${index}"><div class="image">${photo(index)}</div><small>${escapeText(brand)} · ${years}</small><strong>${escapeText(name)}</strong></button>${saveButton(index)}</article>`
  }).join(''))
  count+=block.length
  document.querySelector('.more').hidden=count>=results.length
}
function list(ids,title,extra=''){
  results=ids
  count=0
  const filterable=ids.length>1&&!extra&&location.hash!=='#garage'
  const years=new Set()
  if(filterable) for(const index of ids){
    const row=bikes[index]
    for(let year=row[4];year<=(row[9]||row[4]);year++)years.add(year)
  }
  main.insertAdjacentHTML('beforeend',`<section class="wrap"><div class="heading"><h2>${escapeText(title)} <small>${number(ids.length)} 款</small></h2>${extra}</div>
    ${filterable?`<div class="filters"><select aria-label="年份"><option value="">全部年份</option>${[...years].sort((first,second)=>second-first).map(year=>`<option>${year}</option>`).join('')}</select><label><input type="checkbox"> 仅看有图</label></div>`:''}
    <div class="cards"></div><div class="empty" ${ids.length?'hidden':''}>${location.hash==='#garage'?'点击车型上的爱心，把喜欢的车存到此浏览器。':'没有匹配的车型，请调整筛选或搜索条件。'}<br><a href="#types">浏览分类 ${arrow}</a></div>
    <button class="more">加载更多</button></section>`)
  if(filterable) document.querySelector('.filters').onchange=()=>{
    const year=Number(document.querySelector('select').value)
    const withImage=document.querySelector('.filters input').checked
    results=ids.filter(index=>{
      const row=bikes[index]
      return (!withImage||row[6])&&(!year||year>=row[4]&&year<=(row[9]||row[4]))
    })
    document.querySelector('h2 small').textContent=number(results.length)+' 款'
    document.querySelector('.empty').hidden=!!results.length
    document.querySelector('.cards').replaceChildren()
    count=0
    cards()
  }
  cards()
}
function directory(ids,cat,brand){
  const groups=new Map()
  for(const index of ids){
    const key=bikes[index][brand?2:1]
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(index)
  }
  const sorted=[...groups].sort((first,second)=>second[1].length-first[1].length)
  main.insertAdjacentHTML('beforeend',`<section class="wrap"><div class="heading"><h2>${brand?'选择系列':'品牌索引'} <small>${groups.size}</small></h2><input id="filter" type="search" placeholder="筛选${brand?'系列':'品牌'}" aria-label="筛选"></div>
    <div class="directory">${sorted.map(([name,items])=>`<a href="#${brand?'models':'series'}/${cat}/${brand?encodeURIComponent(brand)+'/':''}${encodeURIComponent(name)}"><span>${escapeText(name)} ${brand?'':`<small>${aliases[name]?.split(' ')[0]||''}</small>`}</span><small>${items.length} 款</small></a>`).join('')}</div><p class="empty" hidden>没有匹配项</p></section>`)
  const input=document.querySelector('#filter')
  input.oninput=()=>{
    let found=0
    document.querySelectorAll('.directory a').forEach((link,index)=>{
      const name=sorted[index][0]
      link.hidden=!normalize(name+' '+(brand?'':aliases[name]||'')).includes(normalize(input.value))
      if(!link.hidden) found++
    })
    document.querySelector('.empty').hidden=!!found
  }
}
function render(reset=true){
  const [page='home',cat='all',brand,series]=(location.hash.slice(1)||'home').split('/').map(decodeURIComponent)
  if(reset){
    dialog.close()
    window.scrollTo(0,0)
  }
  document.querySelectorAll('header a').forEach(link=>link.classList.toggle('active',link.hash==='#'+page))
  main.innerHTML=''
  if(page!=='search') search.value=''
  if(page==='home'){
    main.innerHTML='<div class="hero"></div>'+categories()
    hero()
    list(featured,'精选车型',`<a href="#all">全部车型 ${arrow}</a>`)
  }else if(page==='types') main.innerHTML=categories(true)
  else if(page==='garage') list(indexes.filter(index=>garage.has(bikes[index][5])),'我的车库')
  else if(page==='search'){
    search.value=cat
    const query=cat.split(/\s+/).map(normalize)
    const matches=indexes.filter(index=>query.every(term=>keys[index].includes(term)))
    list(sortBikes(matches),'搜索结果')
  }else{
    const base=cat==='all'?'全部分类':types[cat]
    const ids=indexes.filter(index=>{
      const row=bikes[index]
      return (cat==='all'||row[0]===Number(cat))&&(!brand||brand===row[1])&&(!series||series===row[2])
    })
    main.innerHTML=`<div class="wrap path"><a href="#types">${base||'分类'}</a> / <a href="#brands/${cat}">品牌</a>${brand?` / <a href="#series/${cat}/${encodeURIComponent(brand)}">${escapeText(brand)}</a>`:''}${series?' / '+escapeText(series):''}</div>`
    if(page==='brands'||page==='series') directory(ids,cat,brand)
    else list(sortBikes(ids),series||'全部车型')
  }
}
function sortBikes(ids){
  return ids.sort((left,right)=>Number(!!bikes[right][6])-Number(!!bikes[left][6])||bikes[right][4]-bikes[left][4]||Number(local.has(right))-Number(local.has(left)))
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button')
  if(!button)return
  if(button.hasAttribute('data-slide')){ slide=Number(button.dataset.slide); hero() }
  if(button.hasAttribute('data-bike')) openBike(Number(button.dataset.bike))
  if(button.hasAttribute('data-save')) save(Number(button.dataset.save))
  if(button.classList.contains('more')) cards()
})
document.querySelector('form').onsubmit=event=>{
  event.preventDefault()
  if(search.value.trim()) location.hash='search/'+encodeURIComponent(search.value.trim())
  search.blur()
}
document.addEventListener('keydown',event=>{
  if(event.key==='/'&&!dialog.open&&event.target.tagName!=='INPUT'){
    event.preventDefault()
    search.focus()
  }
})
window.addEventListener('hashchange',()=>render())
render()
