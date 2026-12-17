const fs=require('node:fs')
const vm=require('node:vm')
const sharp=require('sharp')
const {gunzipSync,gzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const {transformSync,buildSync}=require('esbuild')
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,'utf8')
const digest=data=>createHash('sha256').update(data).digest('hex')
const join=files=>files.map(read).join('\n')
const compact=(files,loader)=>transformSync(join(files),{loader,minify:true,charset:'utf8',target:'es2022'}).code

async function buildThumbnails(rows,source){
  fs.mkdirSync('small',{recursive:true})
  const queue=rows.entries()
  async function resize(){
    for(const [index,row] of queue){
      const input=source(index,row)
      if(!input)continue
      const output=`small/${index}.webp`
      if(fs.existsSync(output)&&fs.statSync(output).mtimeMs>=fs.statSync(input).mtimeMs)continue
      await sharp(input).resize({width:360,height:270,fit:'inside',withoutEnlargement:true}).webp({quality:73}).toFile(output)
    }
  }
  await Promise.all(Array.from({length:4},resize))
}

function storyDetails(rows,families){
  const details={}
  for(const family of families.values()){
    const ordered=family.slice().sort((left,right)=>(rows[left.index][4]||Infinity)-(rows[right.index][4]||Infinity))
    const key=family[0].index
    const changes=[
      ['rings',(first,last)=>first.rings>1&&last.rings===1&&last.speeds>=9],
      ['travel',(first,last)=>Math.abs(first.travel-last.travel)>=20],
      ['width',(first,last)=>Math.abs(first.width-last.width)>=5],
      ['speeds',(first,last)=>last.speeds-first.speeds>=2&&first.rings===last.rings]
    ]
    for(const [field,changed] of changes){
      const first=ordered.find(item=>item[field]&&rows[item.index][4])
      if(!first)continue
      const start=rows[first.index]
      const last=ordered.findLast(item=>item[field]&&rows[item.index][4]>(start[9]||start[4])&&
        rows[item.index][0]===start[0]&&rows[item.index][8]===start[8]&&changed(first,item))
      if(!last)continue
      details[key]=[field,first.index,first[field],last.index,last[field],last.speeds]
      break
    }
    if(details[key])continue
    for(const field of ['internal','climb','travel','torque','width','speeds','bar']){
      const example=ordered.find(item=>item[field])
      if(!example)continue
      details[key]=[field,example.index,example[field]]
      break
    }
  }
  return details
}
function buildAttributes(rows,domestic){
  let specs
  const groups=['']
  const codes=Buffer.alloc(rows.length)
  const brakes=[]
  const families=new Map()
  const between=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max?value:0
  const attributes=rows.map(([cat,,,,,id],index)=>{
    const regional=/^(cn|archive):/.test(id)
    if(!regional&&index%250===0){
      const encoded=read(`data/${index/250}.js`).split('"')[1]
      specs=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')))
    }
    const spec=regional?null:specs[index%250]
    const key=rows[index][1]+'\0'+rows[index][2]
    if(!families.has(key))families.set(key,[])
    const wheel=spec?.wheels?.length===1?spec.wheels[0]:null
    const rings=between(spec?.gearing?.front?.length,1,3)
    const speeds=Number(spec?.drivetrain?.find(part=>/^\d+-rear$/.test(part))?.split('-')[0])
    const hub=spec?.drivetrain?.find(part=>/^\d+-internal-rear$/.test(part))
    const small=between(Math.min(...(spec?.gearing?.front||[])),18,50)
    const large=between(Math.max(...(spec?.gearing?.rear||[])),20,54)
    families.get(key).push({
      index,rings,speeds:rings?between(speeds,5,14):0,
      internal:between(parseInt(hub,10),2,14),
      climb:small&&large>small&&speeds>=7&&[0,1,2,9].includes(cat)?[small,large]:null,
      bar:!spec?.frame?.material&&({'horizontal':1,drop_bar:2,rearward:3})[spec?.handlebar_type],
      width:between(wheel?.tire_width,18,130),
      travel:between(spec?.suspension?.front?.travel,20,220),
      torque:between(spec?.motors?.[0]?.max_torque,15,180)
    })
    const brake=spec?.brakes?.length===1?spec.brakes[0].type:''
    brakes.push(({'disc-hydraulic':'H','disc-mechanical':'D','coaster-brake':'C',
      'linear-pull':'R',caliper:'R',cantilever:'R','hydraulic-rim':'R','u-brake':'R'})[brake]||'-')
    const group=spec?.groupset
    if(group?.series){
      const name=[group.manufacturer,group.series,group.electronic?'电变':''].filter(Boolean).join(' ')
      if(!groups.includes(name))groups.push(name)
      codes[index]=groups.indexOf(name)
    }
    const drive=spec?.propulsion||[]
    const power=cat===4||drive.some(value=>['pedal-assist','throttle'].includes(value))?1:drive.length||id.startsWith('archive:')?2:0
    const frame=spec?.frame
    const description=regional?domestic[id]?.[2].find(([key])=>key==='车架')?.[1]:frame?.material_detail
    let material={aluminum:1,steel:2,titanium:3,composite:4,magnesium:6}[frame?.material]||0
    if(!material||material===4){
      if(/碳纤|碳素|全碳|\bcarbon\b/i.test(description))material=5
      else if(regional&&/铝合金/.test(description))material=1
      else if(regional&&/钛合金/.test(description))material=3
      else if(regional&&/铬钼钢|高碳钢/.test(description))material=2
    }
    return (power*10+material).toString(36)
  }).join('')
  if(groups.length>256)throw Error('套件索引已超出单字节容量')
  fs.writeFileSync('groups.js',`groupNames=${JSON.stringify(groups)}\ngroupCodes=atob('${codes.toString('base64')}')\n`)
  return {attributes,groups,codes:codes.toString('base64'),brakes:brakes.join(''),details:storyDetails(rows,families)}
}
function popularityIndex(rows,keyFor){
  const families=new Map(rows.map((row,index)=>[keyFor(row),index]))
  const scored=[]
  for(const line of read('popularity.tsv').trimEnd().split(/\r?\n/).slice(1)){
    const [brand,series,,,,,score]=line.split('\t')
    const key=brand+'\0'+series
    if(!families.has(key))throw Error(`未知或重复的系列 ${brand} ${series}`)
    if(score){
      if(!(Number(score)>0&&Number(score)<=100))throw Error(`无效热度 ${brand} ${series}`)
      scored.push([families.get(key),Number(score)])
    }
    families.delete(key)
  }
  if(families.size)throw Error(`热度表缺少 ${families.size} 个系列`)
  return scored.sort((left,right)=>right[1]-left[1]).map(([index])=>index)
}
async function build(){
  for(const [file,size,margin] of [['180',180,7],['192',192,7],['512',512,18],['maskable',512,73]]){
    const side=size-2*margin
    const background='#ffffff'
    await sharp('photos/60996.webp').resize(side,side,{fit:'contain',background})
      .flatten({background}).extend({top:margin,bottom:margin,left:margin,right:margin,background})
      .png().toFile(`icon-${file}.png`)
  }
  buildSync({absWorkingDir:__dirname,entryPoints:['viewer.js'],outfile:'viewer.bundle.js',bundle:true,minify:true,target:'es2022',nodePaths:require.resolve.paths('three')})
  const data=join(['picks.js','assets.js','catalog.js','china.js','archive.js','card.js'])
  const [rows,firstSeries,heart,render,coverPath,thumbnailSource,domestic,heatOrder,names]=vm.runInNewContext(`${data}
    const records=bikes,garage=new Set()
    extraCovers.forEach(index=>thumbnails.add(index))
    prepareCatalog(records,domesticSpecs)
    const heatOrder=popularityIndex(records,familyKey)
    const groups=albumSeries(popular(bikes.keys())).slice(0,36)
    ;[bikes,groups.map(items=>[items[0],items.length,seriesYear(items)]),heart,(index,src,count,year)=>seriesMarkup(index,firstPhoto(index,src),count,year),coverPath,thumbnailSource,domesticSpecs,heatOrder,domesticAliases]`,{popularityIndex})
  await buildThumbnails(rows,thumbnailSource)
  const typeLabels=['公路','山地','砾石','通勤','电助力','折叠','BMX','儿童','货运','旅行','其他']
  const examples=[60996,5122,67030,12367,10431,8714,30674,38592,12693,23395,4]
  const overviewDir='overview'
  fs.mkdirSync(overviewDir,{recursive:true})
  const overviewTone='#f3f6fa'
  for(const index of examples){
    const source=`small/${index}.webp`
    if(!fs.existsSync(source))throw Error(`车型封面缺少素材 ${source}`)
    const {data,info}=await sharp(source).flatten({background:overviewTone}).raw().toBuffer({resolveWithObject:true})
    const background=[243,246,250]
    let left=info.width,right=0,top=info.height,bottom=0
    for(let y=0;y<info.height;y++){
      for(let x=0;x<info.width;x++){
        const offset=(y*info.width+x)*3
        if(Math.abs(data[offset]-background[0])+Math.abs(data[offset+1]-background[1])+Math.abs(data[offset+2]-background[2])>42){
          left=Math.min(left,x)
          right=Math.max(right,x+1)
          top=Math.min(top,y)
          bottom=Math.max(bottom,y+1)
        }
      }
    }
    if(right-left<info.width*.25||bottom-top<info.height*.18)throw Error(`车型封面无法识别车体 ${source}`)
    const pad=Math.round(Math.max(right-left,bottom-top)*.045)
    const crop={left:Math.max(0,left-pad),top:Math.max(0,top-pad),width:Math.min(info.width,right+pad)-Math.max(0,left-pad),height:Math.min(info.height,bottom+pad)-Math.max(0,top-pad)}
    await sharp(source).flatten({background:overviewTone}).extract(crop)
      .resize(240,144,{fit:'contain',background:overviewTone})
      .webp({quality:82,alpha:false}).toFile(`${overviewDir}/${index}.webp`)
  }
  const ids=firstSeries.map(([index])=>index)
  const {gallery,eras}=vm.runInNewContext(read('home.js')+'\n;({gallery:homeBikes,eras})')
  for(const [early,recent] of eras){
    if(rows[early][1]!==rows[recent][1]||rows[early][2]!==rows[recent][2]||!(rows[early][4]<rows[recent][4])){
      throw Error(`新旧车系或年款不匹配 ${early} ${recent}`)
    }
  }
  for(const index of gallery){
    if(!rows[index]||!fs.existsSync(`small/${index}.webp`))throw Error(`首页车型缺少图片 ${index}`)
    ids.push(index)
  }
  const firstCards=Object.fromEntries(ids.map(index=>[index,rows[index]]))
  const articles=[]
  for(const [index,count,year] of firstSeries.slice(0,4)){
    const bytes=await sharp(coverPath(index,rows[index])).resize({width:360,withoutEnlargement:true}).avif({quality:50}).toBuffer()
    articles.push(render(index,'data:image/avif;base64,'+bytes.toString('base64'),count,year))
  }
  const years=new Set()
  for(const row of rows){
    if(row[4])for(let year=row[4];year<=(row[9]||row[4]);year++)years.add(year)
  }
  const {attributes,groups,codes,brakes,details}=buildAttributes(rows,domestic)
  const catalog=gzipSync(JSON.stringify({rows,domestic,names,groups,codes,brakes,details}))
  fs.writeFileSync('album.bin',catalog)
  const values={
    filmVersion:digest(read('film-library.js')).slice(0,12),
    catalogVersion:digest(catalog).slice(0,12),
    heart,
    extraSmall:JSON.stringify(fs.readdirSync('small').filter(name=>/^\d+\.webp$/.test(name)).map(name=>parseInt(name,10)).filter(index=>rows[index]&&!thumbnailSource(index,rows[index]))),
    firstSeries:JSON.stringify(firstSeries),
    heatOrder:JSON.stringify(heatOrder),
    types:['全部',...typeLabels].map((name,index)=>`<button aria-pressed="${!index}" data-cat="${index?index-1:''}">${name}</button>`).join(''),
    overview:typeLabels.map((name,cat)=>{
      const index=examples[cat]
      if(rows[index]?.[0]!==cat||!fs.existsSync(`small/${index}.webp`))throw Error(`车型封面不匹配 ${name}`)
      return `<a href="#album?cat=${cat}"><span class="image"><img src="${overviewDir}/${index}.webp" width="240" height="144" alt="" decoding="async"></span>${name}</a>`
    }).join(''),
    styles:compact(['style.css','album.css','films.css','home.css'],'css'),
    attributes,
    scripts:compact(['picks.js','assets.js','card.js','framing.js','film-selection.js','films.js','discovery.js','home.js','app.js','detail.js'],'js'),
    firstCards:JSON.stringify(firstCards).replace(/</g,'\\u003c'),
    articles:articles.join(''),
    allYears:JSON.stringify([...years].sort((left,right)=>right-left))
  }
  const html=read('shell.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>values[key])
  fs.writeFileSync('index.html',html)
  const assets=['index.html','album.bin','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','icon-maskable.png',...examples.map(index=>`${overviewDir}/${index}.webp`)]
  const hashes=Object.fromEntries(assets.map(file=>[file,digest(fs.readFileSync(file))]))
  const worker=read('worker.js')
  const version=digest(JSON.stringify(hashes)+worker).slice(0,16)
  fs.writeFileSync('sw.js',`const version='${version}'\nconst hashes=${JSON.stringify(hashes)}\n${worker}`)
}
build()
