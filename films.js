const filmSources={
  BV1tE421P7Yp:[107,1,'2b38fa49235fc97811757faff882797ff558d4a3'],
  BV1EhvaevEg2:[351,0,'0ba1b55436146ef024c03c1974fc1853dcc16b8c'],
  BV1HVKazxE1o:[1447,1,'6d0f75f42462879eb7e6f80b7da40bc8818762c4'],
  BV1xW421R73t:[98,0,'5d80c6764429bb74f4a20f40c63493a8b43b602a'],
  BV14n4y1d77J:[91,1,'f878014eed7dd5e42948620c0b0f00dd1fab05c7'],
  BV1gJTz6EEgq:[609,1,'18a8e7ad5383c9fce623e0d4e44cf580d00f1e3a'],
  BV1My411B7fp:[2228,1,'ebeb7ded42838653006daddf8fc6794259ac2de8'],
  BV1NgWAeKEpo:[21,0,'14f44dbd76c1d68b67a2252d6111a47fbdb4e7a6'],
  BV1ww4m1Y7WP:[83,1,'e3f3c5c3f102452a110ac136e335159b0a63c67f'],
  BV1gxpCesEXu:[71,2,'7bb650d8a4736ee43e96be657bcdc31fbe5f31ff'],
  BV1Xu4y1x7px:[138,0,'801fc9071abc2dd4dadd350b4973da655404eaee'],
  BV1pS411N7LV:[92,2,'af5c9cdc9de98e13dd60b3057cd8586951a27c93'],
  BV1kFKqzzEaE:[1497,2,'6e5b34672f309e732215d5b18eae3958b4f51df4'],
  BV1kYD5Y5EJz:[381,2,'9ee0c5b8772e67c0e6568f498aa62b2f7fffaf0b'],
  BV1RGeJ6vELv:[242,2,'a8e4c5ce3c23e7d9375ad9981907025021d5ef41'],
  BV1Xk4y1U7A4:[15,0,'846ec8ac54577fa8d722ca063d9fd8f6c23a0fa1'],
  BV1aGgxziEEz:[128,1,'47819296998cb23dbeaa736d8d42205469f99f65'],
  BV14Xaoe2ERV:[47,1,'92161df05b18a60d5fa0c64449119090d6a22bbe'],
  BV1kZ4deREx8:[176,0,'60c9c47425f4a866486290aba651e4e9fc9f5385']
}
const films=[
  ['BV1tE421P7Yp','公路','赛事','波加查单飞，追击集团为什么追不上？','2024 环法 · 第 4 赛段','波加查','环法'],
  ['BV1EhvaevEg2','小轮车','入门','跟邓雅文看懂自由式小轮车','巴黎奥运会 · 自由式公园赛','邓雅文','巴黎奥运会'],
  ['BV1HVKazxE1o','山地','赛事','从山顶出发，跟车手冲下地狱山','2025 地狱山速降 · 决赛','Hugo Pigeon','地狱山速降'],
  ['BV1xW421R73t','场地','入门','场地赛里，谁先加速谁就赢吗？','弯道攻防与冲刺时机'],
  ['BV14n4y1d77J','公路','车手','范阿尔特，能冲刺也能爬坡','认识全能型车手','范阿尔特'],
  ['BV1Xu4y1x7px','公路','器材','近看一辆自组的 S-Works Tarmac SL8','闪电 · 整车与零件','','','Tarmac','SL8'],
  ['BV1My411B7fp','山地','赛事','超级雪崩，起跑就要抢线路','2024 超级雪崩 · 跟车视角','','超级雪崩'],
  ['BV1NgWAeKEpo','场地','入门','车手一秒钟能踩几圈？','高踏频训练'],
  ['BV1ww4m1Y7WP','公路','赛事','最后一个弯，冲刺手怎么抢位置？','2024 环法 · 第 6 赛段','赫鲁内维亨','环法'],
  ['BV1gxpCesEXu','公路','赛事','最后一站才揭晓的黄衫之争','2024 女子环法 · 收官赛段','','女子环法'],
  ['BV1pS411N7LV','公路','车手','波利特，主将身前的破风手','认识平路副将','波利特'],
  ['BV1kFKqzzEaE','山地','赛事','换个视角看地狱山的线路选择','2025 地狱山速降 · 跟车视角','Kilian Bron','地狱山速降'],
  ['BV1kYD5Y5EJz','公路','器材','Roubaix SL8 Comp 耐力公路车实测','闪电 · 电变与碳纤维车架','','','Roubaix','SL8'],
  ['BV1RGeJ6vELv','公路','车手','认识意大利年轻车手芬恩','从青年组出发','芬恩'],
  ['BV1Xk4y1U7A4','公路','赛事','范阿尔特与范德普尔的冲刺对决','短片 · 摇车冲刺','范阿尔特'],
  ['BV1aGgxziEEz','公路','赛事','风秃山上，波加查与温格高的较量','2025 环法 · 第 16 赛段','波加查','环法'],
  ['BV14Xaoe2ERV','小轮车','车手','邓雅文的奥运领奖时刻','巴黎奥运会 · 女子自由式小轮车','邓雅文','巴黎奥运会'],
  ['BV1kZ4deREx8','公路','赛事','波加查在蒙特利尔夺冠','2024 蒙特利尔大奖赛','波加查','蒙特利尔大奖赛'],
  ['BV1gJTz6EEgq','公路','器材','Tarmac SL9 的速度从哪来？','闪电 · 车架与空气动力学','','','Tarmac','SL9']
].map(([id,sport,kind,title,subtitle,rider,race,series,line])=>{
  const [seconds,host,hash]=filmSources[id]
  return {id,sport,kind,title,subtitle,rider,race,series,line,seconds,cover:`https://i${host}.hdslb.com/bfs/archive/${hash}.jpg`}
})
function seriesFilms(brand,series,line){
  if(brand!=='Specialized'||!films.some(item=>item.series===series&&(!line||item.line===line)))return ''
  return `<a class="watch-series" href="#films?series=${series}${line?'&line='+line:''}">影像</a>`
}
function filmHash(params,id){
  const query=new URLSearchParams(params)
  if(id)query.set('play',id)
  return '#films'+(query.size?'?'+query:'')
}
function filmTile(item,params){
  const duration=Math.floor(item.seconds/60)+':'+String(item.seconds%60).padStart(2,'0')
  return `<a class="film-tile" href="${filmHash(params,item.id)}">
    <div class="film-poster"><img loading="lazy" decoding="async" alt="" referrerpolicy="no-referrer" src="${item.cover}@640w_360h_1c.webp"><time>${duration}</time></div>
    <div><strong>${item.title}</strong><p>${item.subtitle}</p></div></a>`
}
function renderFilms(){
  const query=new URLSearchParams(route.split('?')[1])
  const menu=document.querySelector('#film-menu')
  const scope=['series','race','rider'].find(key=>query.has(key)&&films.some(item=>item[key]===query.get(key)))
  const group=scope?query.get(scope):''
  const pool=scope?films.filter(item=>item[scope]===group):films
  const line=scope==='series'&&pool.some(item=>item.line===query.get('line'))?query.get('line'):''
  const category=scope?'':query.get('category')
  const matches=pool.filter(item=>line?item.line===line:item.kind===category||item.sport===category)
  const list=matches.length?matches:pool
  const params=scope?{[scope]:group,...(line?{line}:{})}:matches.length?{category}:{}
  const active=list.find(item=>item.id===query.get('play'))
  const back=()=>history.state?.from?history.back():location.replace(filmHash(active?params:{}))
  const heading=active?'正在播放':`${group} ${line}`.trim()
  menu.innerHTML=active||scope?`<button aria-label="返回"><svg viewBox="0 0 24 24"><path d="m15 4-8 8 8 8"/></svg></button><strong>${escapeText(heading)}</strong>`:
    ['全部','赛事','车手','入门','器材','公路','山地','小轮车','场地'].map(label=>`<a href="${filmHash(label==='全部'?{}:{category:label})}" aria-current="${label===(params.category||'全部')?'page':'false'}">${label}</a>`).join('')
  if(menu.firstElementChild.matches('button'))menu.firstElementChild.onclick=back
  else{
    const selected=menu.querySelector('[aria-current=page]')
    menu.scrollLeft=selected.offsetLeft-(menu.clientWidth-selected.offsetWidth)/2
  }
  header.classList.toggle('film-detail',!!(active||scope))
  const remaining=list.filter(item=>item!==active)
  if(active)remaining.sort((left,right)=>filmAffinity(right,active)-filmAffinity(left,active))
  main.innerHTML=`<section class="wrap cinema">
    ${active?filmPlayer(active):''}
    ${active&&remaining.length?'<h2>接着看</h2>':''}
    <div class="film-grid">${remaining.map(item=>filmTile(item,params)).join('')}</div></section>`
}
function filmAffinity(item,active){
  return Number(item.sport===active.sport)+Number(item.kind===active.kind)+
    ['rider','race','series'].filter(key=>active[key]&&active[key]===item[key]).length*3
}
function filmPlayer(item){
  const links=['rider','race'].filter(key=>item[key]&&films.some(other=>other!==item&&other[key]===item[key]))
    .map(key=>`<a href="${filmHash({[key]:item[key]})}">${item[key]} ›</a>`)
  if(item.series)links.push(`<a href="#album?brand=Specialized&series=${item.series}&line=${item.line}">${item.series} ${item.line} 图册 ›</a>`)
  return `<div class="screen">
    <iframe src="https://player.bilibili.com/player.html?bvid=${item.id}&page=1&autoplay=1&danmaku=0" title="${item.title}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
    <h1>${item.title}</h1><p>${item.subtitle}</p>
    <div class="film-links">${links.join('')}<a target="_blank" rel="noopener noreferrer" href="https://www.bilibili.com/video/${item.id}/">B站原片 ↗</a></div>
  </div>`
}
