const main = document.querySelector('main')
const dialog = document.querySelector('dialog')
const search = document.querySelector('input')
const types = ['公路车','山地车','砾石车','城市通勤','电助力车','折叠车','BMX / 技巧','儿童车','货运车','旅行车','其他车种']
const covers = [12421,60995,5234,5196,66975,8708,12666,38770,12181,17525,11134]
const aliases = {'Trek':'崔克','Giant':'捷安特','Specialized':'闪电','Merida Bikes':'美利达','Brompton Bicycle':'小布 布朗普顿','Cannondale':'佳能戴尔','Bianchi':'比安奇','Pinarello':'皮纳瑞罗','Scott':'斯科特','Canyon bicycles':'峡谷','Colnago':'梅花','Cervélo':'西法利奥','Liv':'丽以芙','Dahon':'大行','Santa Cruz':'圣克鲁兹','Fuji':'富士','Orbea':'奥贝亚','Cube':'立方体'}
const spinBikes = new Set([6765,60880])
aliases.SCOTT='斯科特'
const local = new Set([...picks.flat(),12077,12667,12668,12675,133,13648,13672,14013,1490,2315,26561,27651,33413,37630,38713,38727,38750,40430,44304,44315,48901,5197,60758,60928,63223,66168,6830,737,753,7858,882,8993])
const featured = [...new Set([6765,60880,27658,60995,5234,67097,8708,40671,66975,12638,27675,67030,...local])]
const indexes = bikes.map((row,index)=>index)
const escapeText = value => String(value??'').replace(/[&<>"']/g,letter=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[letter]))
const normalize = text => text.normalize('NFD').toLowerCase().replace(/[\s\p{M}._/-]/gu,'')
const keys = bikes.map(([cat,brand,series,name,year,,photo,sport,kind,last])=>normalize([brand,aliases[brand]||'',name,series,types[cat],year,last,sport,kind].join(' ')))
const number = value => value.toLocaleString('en-US')
const arrow = '<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>'
const heart = '<svg viewBox="0 0 24 24"><path d="M12 21 3.8 13C-2 6 6 0 12 6.7 18 0 26 6 20.2 13Z"/></svg>'
const garage = new Set()
try { JSON.parse(localStorage.veloGarage||'[]').forEach(id=>garage.add(id)) } catch {}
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
  const total=document.querySelector('#total')
  if(total) total.textContent=garage.size
  if(location.hash==='#garage') render(false)
}
function saveButton(index,wide=false){
  const active=garage.has(bikes[index][5])
  const label=active?'从车库移除':'加入车库'
  return `<button class="save ${wide?'wide':''}" data-save="${index}" aria-label="${label}" title="${label}" aria-pressed="${active}">${heart}${wide?(active?'已加入车库':label):''}</button>`
}
function photo(index,lazy=true,preview=false){
  const row=bikes[index]
  if(!row[6]) return '<span class="muted">暂无实车图</span>'
  const url=local.has(index)?`photos/${index}.webp`:preview&&thumbnails.has(index)?`covers/${index}.webp`:`https://bikebook.bikeindex.org/${row[6]}`
  return `<img ${lazy?'loading="lazy"':''} alt="${escapeText(row[1]+' '+row[3])}" src="${escapeText(url)}">`
}
document.addEventListener('error',event=>{
  if(event.target.tagName==='IMG'){
    const fallback=event.target.closest('[data-alternate]')
    if(fallback){
      const [next,...remaining]=fallback.dataset.alternate.split(',').filter(Boolean)
      fallback.dataset.alternate=remaining.join(',')
      if(next){
        fallback.innerHTML=photo(Number(next),true,true)
        return
      }
    }
    const message=document.createElement('span')
    message.className='muted'
    message.textContent=event.target.classList.contains('badge')?event.target.alt:'实车图加载失败'
    event.target.replaceWith(message)
  }
},true)
function badge(brand){
  const file=badges[brand]
  return file?`<img class="badge" loading="lazy" src="badges/${file}" alt="${escapeText(brand)}">`:`<b>${escapeText(brand)}</b>`
}
function album(cat){
  const tabs=['精选',...types]
  const active=cat==='all'?0:Number(cat)+1
  const selected=active?featured.filter(index=>bikes[index][0]===Number(cat)):featured
  const group=active?indexes.filter(index=>bikes[index][0]===Number(cat)&&!local.has(index)):[]
  const controls=`<div class="strip">${tabs.map((label,position)=>`<a href="#home${position?'/'+(position-1):''}" class="${position===active?'chosen':''}">${label}</a>`).join('')}</div>`
  list([...selected,...sortBikes(group)],'车卡图鉴',`<a class="collection" href="#garage">${heart} 已收集 <b id="total">${garage.size}</b></a>`,controls)
  const strip=document.querySelector('.strip')
  strip.scrollLeft=(strip.querySelector('.chosen')?.offsetLeft||0)-strip.clientWidth/2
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
    const short=name.replace(' - ',' ').replace('Shimano Dura-Ace','Dura-Ace')
    const tint=({6765:0,60880:1,27658:2,60995:3,5234:4,67097:5})[index]??index%6
    return `<article class="tone${tint}"><button class="card" data-bike="${index}" aria-label="${escapeText(brand+' '+name+' '+years)}">
      <span class="mark">${badge(brand)}</span>
      <span class="image">${photo(index,true,true)}</span>
      <span class="caption"><small>${types[cat]} · ${years}${spinBikes.has(index)?'<em>360°</em>':''}</small><strong>${escapeText(short)}</strong></span>
      <span class="serial">№ ${String(index+1).padStart(5,'0')}<i></i></span></button>${saveButton(index)}</article>`
  }).join(''))
  count+=block.length
  document.querySelector('.more').hidden=count>=results.length
}
function list(ids,title,extra='',controls=''){
  results=ids
  count=0
  const filterable=ids.length>1&&!extra&&location.hash!=='#garage'
  const years=new Set()
  if(filterable) for(const index of ids){
    const row=bikes[index]
    for(let year=row[4];year<=(row[9]||row[4]);year++)years.add(year)
  }
  main.insertAdjacentHTML('beforeend',`<section class="wrap"><div class="heading"><h2>${escapeText(title)} ${controls?'':`<small>${number(ids.length)} 款</small>`}</h2>${extra}</div>${controls}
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
  const entries=[...groups].map(([name,items])=>{
    const withPhoto=brand?sortBikes(items.filter(index=>bikes[index][6])):[]
    const cover=withPhoto.find(index=>spinBikes.has(index))??withPhoto.find(index=>local.has(index)||thumbnails.has(index))??withPhoto[0]
    const priority=brand?Number(cover!==undefined):Number(!!badges[name])
    const alternate=withPhoto.filter(index=>index!==cover).slice(0,2)
    return {name,items,cover,priority,alternate}
  }).sort((first,second)=>second.priority-first.priority||second.items.length-first.items.length)
  main.insertAdjacentHTML('beforeend',`<section class="wrap"><div class="heading"><h2>${brand?'选择系列':'品牌图鉴'} <small>${groups.size}</small></h2><input id="filter" type="search" placeholder="筛选${brand?'系列':'品牌'}" aria-label="筛选"></div>
    <div class="directory ${brand?'series':'brands'}">${entries.map(({name,items,cover,alternate})=>{
      const link=brand?`models/${cat}/${encodeURIComponent(brand)}/`:`series/${cat}/`
      const picture=brand?(cover===undefined?'<small>暂无实车图</small>':photo(cover,true,true)):badge(name)
      const label=brand?name:aliases[name]?.split(' ')[0]||name.replace(/ (Bicycles|Bikes|Bicycle)$/i,'')
      return `<a href="#${link}${encodeURIComponent(name)}"><span class="cover" data-alternate="${alternate.join(',')}">${picture}</span><strong>${escapeText(label)}</strong><small>${items.length} 款</small></a>`
    }).join('')}</div><p class="empty" hidden>没有匹配项</p></section>`)
  const input=document.querySelector('#filter')
  input.oninput=()=>{
    let found=0
    document.querySelectorAll('.directory a').forEach((link,index)=>{
      const name=entries[index].name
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
  const tab=['series','models'].includes(page)?'brands':page
  document.querySelectorAll('nav a').forEach(link=>link.classList.toggle('active',link.hash==='#'+tab))
  main.innerHTML=''
  if(page!=='search') search.value=''
  if(page==='home'){
    album(cat)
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
    main.innerHTML=page==='brands'&&cat==='all'?'':`<div class="wrap path"><a href="#types">${base||'分类'}</a> / <a href="#brands/${cat}">品牌</a>${brand?` / <a href="#series/${cat}/${encodeURIComponent(brand)}">${escapeText(brand)}</a>`:''}${series?' / '+escapeText(series):''}</div>`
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
