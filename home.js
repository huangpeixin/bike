const dailyBikes=[
  [67097,'Madone','找找座垫下方的小三角','沿着座杆往下看，车架在这里分成两支。中间的开口让支撑座垫的部分能轻微弯曲，缓和路面的颠簸。'],
  [55476,'V10','这辆速降车有两处避震','前轮上方是一对长长的前叉。再看脚踏上方，那根斜放的黑色弹簧负责缓冲后轮传来的冲击。'],
  [27658,'TCR','上管为什么斜着走？','目光从车把移向座垫，蓝色上管一路向下。车架的前三角变小了，座管上方也露出了更长的一截座杆。'],
  [14,'Tandem','后座也有车把，谁来转弯？','顺着后排车把看过去，它接在前排座杆上。前面的人掌握方向，两个人一起踩踏。'],
  [67030,'Checkpoint','公路车的弯把，山路上的宽胎','看看轮胎两侧的浅棕色胎壁，再看前叉和轮胎之间的空隙。这辆砾石车给粗胎留出了空间。'],
  [12181,'Cargowagen','后轮为什么离座垫这么远？','仔细看这副红色货架，它一直伸到后轮末端。拉长的车尾给货物留出了空间。'],
  [60880,'Tarmac','刹车线藏到哪儿去了？','从车把到前叉，几乎看不到外露的线管。打开这辆车的 3D 视图，转到正面看看车头。']
]
const eras=[
  [72846,27658,'看刹车的位置。老款的夹器在前叉顶端，新款的刹车碟片移到了轮轴旁。'],
  [73936,40672,'看后轮上方。老款的两根后上叉接近上管，新款的连接点沿着座管向下移了。'],
  [73805,12433,'看车把。早期 Grail 的双层横把很抢眼，2027 款换成了单层弯把。'],
  [73829,12638,'看前轮和下管之间的缝隙。新款下管更贴近轮胎，车头和前叉的轮廓也变得更连贯。'],
  [72870,73699,'同样叫传奇 700，传动系统却很好辨认。看脚踏旁的牙盘，老款有多片齿盘，新款只留一片，后轮上的大飞轮更显眼了。'],
  [73045,67097,'顺着座垫往下看。2016 款上管和座管直接相接，十年后，这个位置多了一个三角形的开口。'],
  [72834,27659,'两辆车的名字里都写着轮径。老款用 27.5 英寸车轮，新款用 29 英寸车轮。再看看后轮中央的飞轮，最大的那片也变大了。'],
  [60341,60880,'沿后轮上方的斜管往前找。SL4 的后上叉一直延伸到上管附近，SL8 的接点下移，座管露出一截。'],
  [73545,37134,'找找后避震器。2015 款的黑色避震器斜放在上管下方，2026 款把它竖了起来，靠近座管。'],
  [73985,40692,'看车头到前叉的过渡。红色车架的头管高而直，绿色车架的上管更平，前轮上方的轮廓也更紧凑。'],
  [73009,45761,'先看后轮，再看脚踏。新款多了后货架和挡泥板，脚踏中间还能看到电机外壳。'],
  [73116,45849,'从侧面看车头。老款的休息把向前伸，新款把前臂支撑抬高了。再看后轮，新款轮圈明显更深。']
]
const classics=[[67097,'气动公路'],[5122,'全避震山地'],[67030,'砾石骑行'],[8714,'城市折叠']]
const curiosities=[[14,'双人自行车','前后两副脚踏，骑车也要合拍。'],[12181,'长尾货运车','把货架延伸到后轮上方，给行李腾地方。'],[16064,'把太阳能板装上车','看后轮之间，储物箱的盖子还有第二个用途。']]
const homeBikes=[...new Set([...dailyBikes,...eras,...classics,...curiosities].map(([index])=>index).concat(eras.map(([,index])=>index)))]

function homeSeries(index){
  const [,brand,series]=records[index]
  return '#album?'+new URLSearchParams({brand,series})
}
function homePhoto(index,large=false){
  const row=records[index]
  const source=large&&thumbnailSource(index,row)||`small/${index}.webp`
  return `<img src="${escapeText(source)}" alt="${escapeText(row[1]+' '+row[3])}" ${large?'fetchpriority="high"':'loading="lazy"'}>`
}
function createHome(grid){
  const home=document.createElement('div')
  home.className='wrap gallery-home'
  const today=new Date()
  let currentDay=Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000)%dailyBikes.length
  home.innerHTML=`<section class="daily">
    <div class="daily-bar"><strong>今日名车</strong><button data-next-bike>换一辆 <span>↻</span></button></div>
    <div class="daily-body" aria-live="polite"></div>
  </section>
  <div class="home-jumps"><button data-jump="types">按车型找</button><button data-jump="brands">品牌馆</button><button data-jump="all">全部车系 ↓</button></div>
  <section class="evolution">
    <h2>单车进化史</h2>
    <div class="era-menu">
      <button data-step="-1" aria-label="上一组">‹</button>
      <select aria-label="选择对比车系">${eras.map(([index],position)=>{
        const [,brand,series]=records[index]
        return `<option value="${position}">${escapeText((aliases[brand]?.split(' ')[0]||brand)+' '+series)}</option>`
      }).join('')}</select>
      <span></span><button data-step="1" aria-label="下一组">›</button>
    </div>
    <div class="era-body" aria-live="polite"></div>
  </section>
  <section data-home="types"><h2>按车型探索</h2></section>
  <section data-home="brands"><h2>品牌馆</h2></section>
  <section><h2>经典车系</h2><div class="classic-grid">${classics.map(([index,label])=>`
    <a href="${homeSeries(index)}">${homePhoto(index)}<strong>${escapeText(records[index][2])}</strong><small>${label}</small></a>`).join('')}</div></section>
  <section><h2>有趣的自行车</h2><div class="odd-grid">${curiosities.map(([index,title,caption])=>`
    <button data-bike="${index}">${homePhoto(index)}<span><strong>${title}</strong><small>${caption}</small></span></button>`).join('')}</div></section>`
  home.querySelector('[data-home=types]').append(grid)
  grid.insertAdjacentHTML('beforeend','<button data-jump="all">全部车系 ↓</button>')
  function showBike(){
    const [index,title,question,text]=dailyBikes[currentDay]
    const [,brand,,,year]=records[index]
    home.querySelector('.daily-body').innerHTML=`<button data-bike="${index}">${homePhoto(index,true)}</button>
      <div><small>${brand} · ${year}</small><h1>${title}</h1><strong>${question}</strong><p>${text}</p>
      <div class="daily-actions"><button data-bike="${index}">看这辆车</button><a href="${homeSeries(index)}">完整车系 ›</a></div></div>`
  }
  let eraPosition=0
  let view='pair'
  const picker=home.querySelector('.era-menu select')
  picker.onchange=()=>showEra(picker.selectedIndex)
  function showEra(position){
    eraPosition=position
    const [early,recent,detail]=eras[position]
    picker.selectedIndex=position
    home.querySelector('.era-menu span').textContent=`${position+1} / ${eras.length}`
    home.querySelector('.era-body').innerHTML=`<div class="era-views" role="group" aria-label="查看年款">
        <button data-view="pair">并排看</button><button data-view="early">${records[early][4]} 大图</button><button data-view="recent">${records[recent][4]} 大图</button>
      </div><div class="era-pair"></div>
      <div class="era-note"><p>${detail}</p><div><button data-era-compare ${ranked?'':'disabled'}>对比配置</button><a href="${homeSeries(early)}">完整车系 ›</a></div></div>`
    showView(view)
  }
  function showView(mode){
    view=mode
    const [early,recent]=eras[eraPosition]
    const pair=mode==='pair'
    const items=pair?[early,recent]:[mode==='early'?early:recent]
    for(const button of home.querySelectorAll('[data-view]'))button.ariaPressed=String(button.dataset.view===mode)
    const photos=home.querySelector('.era-pair')
    photos.classList.toggle('era-large',!pair)
    photos.innerHTML=items.map(index=>`<button data-bike="${index}">${homePhoto(index,!pair)}
      ${pair?`<strong>${records[index][4]}</strong>`:''}<small>${escapeText(records[index][3])}</small></button>`).join('')
  }
  home.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-next-bike')){
      currentDay=(currentDay+1)%dailyBikes.length
      showBike()
    }
    if(button.dataset.step)showEra((eraPosition+Number(button.dataset.step)+eras.length)%eras.length)
    if(button.dataset.view)showView(button.dataset.view)
    if(button.hasAttribute('data-era-compare')){
      const pair=eras[eraPosition].slice(0,2)
      history.pushState({pair},'')
      showComparison(pair)
    }
    if(button.dataset.jump){
      const target=button.dataset.jump==='all'?browseTools:home.querySelector(`[data-home="${button.dataset.jump}"]`)
      target.scrollIntoView({block:'start'})
    }
  })
  showBike()
  showEra(0)
  return home
}
