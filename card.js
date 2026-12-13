const spinBikes=new Set([6765,60880])
function catalogSeries(brand,series,name=''){
  if(brand==='Specialized'&&['Bikes','Fahrräder','S-WORKS'].includes(series)){
    const model=name.replace(/^S-Works\s+/i,'').toLowerCase()
    return ['Tarmac','Stumpjumper','Allez','Epic','Rockhopper','Roubaix','Diverge'].find(value=>model.startsWith(value.toLowerCase()+' '))||series
  }
  if(brand==='Cannondale'&&series==='SuperSix'&&/^SuperSix EVO\b(?! Neo)/i.test(name))return 'SuperSix EVO'
  if(brand!=='Xds')return series
  if(series==='AD300')return 'AD'
  return series.replace(/^(X-LAB (?:AD|RS))[89]$/,'$1')
}
function prepareCatalog(rows,domestic){
  for(const row of rows){
    row[2]=catalogSeries(row[1],row[2],row[3])
    if(!row[6]&&domestic[row[5]]?.[3])row[6]=domestic[row[5]][3]
  }
}
const coreSeries=[
  'Giant/TCR','Specialized/Tarmac','Merida Bikes/REACTO','Trek/Madone',
  'Giant/Propel','Xds/AD','Merida Bikes/SCULTURA','Giant/XTC',
  'Brompton Bicycle/C Line','Pinarello/Dogma F','Specialized/Stumpjumper','Canyon bicycles/Aeroad',
  'Cannondale/SuperSix EVO','Cervélo/S5','Trek/Domane','Giant/Defy',
  'Specialized/Roubaix','Pardus/ROBIN','Bianchi/Oltre','Specialized/Epic',
  'Trek/Marlin','Giant/Escape','Xds/传奇','Liv/Langma',
  'Canyon bicycles/Ultimate','Specialized/Allez','Giant/Contend','Merida Bikes/BIG.NINE',
  'Giant/Revolt','Trek/Checkpoint','Specialized/Diverge','Dahon/Mu',
  'SCOTT/Foil','Colnago/C68','Giant/Talon','Specialized/Rockhopper',
  'Canyon bicycles/Endurace','SCOTT/Addict','Bianchi/Impulso','Merida Bikes/SILEX',
  'Trek/Fuel','Giant/Trance','Brompton Bicycle/P Line','Xds/X-LAB AD',
  'Pardus/SPARK','Canyon bicycles/Grail','Merida Bikes/CROSSWAY','Cervélo/R5'
]
function popular(ids){
  const priority=new Map(coreSeries.map((key,position)=>[key,coreSeries.length-position]))
  const families=groupSeries(ids).map(items=>{
    const [,brand,series]=records[items[0]]
    const years=new Set()
    for(const index of items){
      for(let year=records[index][4];year&&year<=lastYear(index);year++)years.add(year)
    }
    return {items,rank:priority.get(`${brand}/${series}`)||0,photo:!!records[items[0]][6],coverage:years.size+Math.log2(items.length)}
  })
  families.sort((left,right)=>right.rank-left.rank||right.photo-left.photo||right.coverage-left.coverage)
  return families.flatMap(family=>family.items)
}
const local = new Set([...picks.flat(),12077,12667,12668,12675,133,13648,13672,14013,1490,2315,26561,27651,33413,37630,38713,38727,38750,40430,44304,44315,48901,5197,60758,60928,60996,63223,66168,6830,737,753,7858,882,8993,56736,71897])
const featured = [...new Set([6765,60880,27658,73704,60995,5234,67097,73699,8708,40671,73720,66975,12638,27675,67030,73663,73692,73718,...local])]
const featuredBrands=['Giant','Xds','Specialized','Trek','Merida Bikes','Pardus','UCC','Camp','Winspace','Trinx','Missile']
const coverPath=(index,row)=>local.has(index)?`photos/${index}.webp`:row[6]
function thumbnailSource(index,row){
  if(local.has(index)||/^(china|archive)\//.test(row[6]))return coverPath(index,row)
  return thumbnails.has(index)?`covers/${index}.webp`:''
}
const escapeText=value=>String(value??'').replace(/[&<>"']/g,letter=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[letter]))
const heart='<svg viewBox="0 0 24 24"><path d="M12 21 3.8 13C-2 6 6 0 12 6.7 18 0 26 6 20.2 13Z"/></svg>'
const cardTone=index=>({6765:0,60880:1,27658:2,60995:3,5234:4,67097:5})[index]??index%6
function badge(brand){
  const file=badges[brand]
  return file?`<img class="badge" loading="lazy" fetchpriority="low" src="badges/${file}" alt="${escapeText(brand)}">`:`<b>${escapeText(brand)}</b>`
}
function saveButton(index){
  const active=garage.has(records[index][5])
  const label=active?'从车库移除':'加入车库'
  return `<button class="save" data-save="${index}" aria-label="${label}" title="${label}" aria-pressed="${active}">${heart}</button>`
}
function firstPhoto(index,src){
  return `<img class="loading" data-photo="${index}" src="${src}" data-fallback="${escapeText(coverPath(index,records[index]))}">`
}
const lastYear=index=>records[index][9]||records[index][4]||0
function modelYear(index){
  const start=records[index][4]
  const end=lastYear(index)
  return start&&start!==end?`${start}–${end}`:String(end||'年款待核')
}
function yearOrder(left,right){
  return lastYear(right)-lastYear(left)||records[right][4]-records[left][4]||
    Number(spinBikes.has(right))-Number(spinBikes.has(left))||coverOrder(left,right)
}
const featuredRank=new Map(featured.map((index,rank)=>[index,featured.length-rank]))
function coverOrder(left,right){
  return Number(!!records[right][6])-Number(!!records[left][6])||lastYear(right)-lastYear(left)||
    (featuredRank.get(right)||0)-(featuredRank.get(left)||0)||Number(thumbnails.has(right))-Number(thumbnails.has(left))||left-right
}
function groupSeries(ids){
  const groups=new Map()
  for(const index of ids){
    const row=records[index]
    const key=row[1]+'\0'+row[2]
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(index)
  }
  return [...groups.values()].map(items=>items.sort(coverOrder))
}
const seriesYear=items=>items.reduce((year,index)=>Math.max(year,lastYear(index)),0)
function seriesMarkup(index,picture,count,year,alternates=[],inBrand=false){
  const [,brand,series]=records[index]
  const date=year?`${year} 款`:''
  return `<article class="tone${cardTone(index)}"><button class="card" data-series="${index}" aria-label="${escapeText(brand+' '+series)} ${date} ${count} 款">
    ${inBrand?'':`<span class="mark">${badge(brand)}</span>`}
    <span class="image" data-alternate="${alternates.join(',')}">${picture}</span>
    <span class="caption"><strong>${escapeText(series)}</strong><small>${year?year+' · ':''}${count} 款</small></span>
    </button></article>`
}
function cardMarkup(index,picture,newYear,group='',context=''){
  const [cat,brand,series,name,year,id,image,sport,kind,last]=records[index]
  const years=modelYear(index)
  const grouped=context==='series'
  let title=name
  if(grouped&&series){
    const start=` ${name} `.toLowerCase().indexOf(` ${series} `.toLowerCase())
    if(start>=0)title=(name.slice(0,start)+name.slice(start+series.length+1)).trim()||name
  }
  const short=title.replace(' - ',' ').replace('Shimano Dura-Ace','Dura-Ace')
  return `${newYear&&grouped?`<h3 class="year-heading">${years}</h3>`:''}<article class="tone${cardTone(index)}${newYear?' new-year':''}"><button class="card" data-bike="${index}" aria-label="${escapeText(brand+' '+name+' '+years)}">
    ${context?'':`<span class="mark">${badge(brand)}</span>`}
    <span class="image">${picture}</span>
    <span class="caption"><strong>${escapeText(short)}</strong><small>${grouped?'':years}${group?`<span class="kit">${escapeText(group)}</span>`:''}${spinBikes.has(index)?'<em>3D</em>':''}</small></span>
    </button>${saveButton(index)}</article>`
}
