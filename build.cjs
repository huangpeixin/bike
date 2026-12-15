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

function buildAttributes(rows,domestic){
  let specs
  const groups=['']
  const codes=Buffer.alloc(rows.length)
  const attributes=rows.map(([cat,,,,,id],index)=>{
    const regional=/^(cn|archive):/.test(id)
    if(!regional&&index%250===0){
      const encoded=read(`data/${index/250}.js`).split('"')[1]
      specs=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')))
    }
    const spec=regional?null:specs[index%250]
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
  return {attributes,groups,codes:codes.toString('base64')}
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
  const ids=firstSeries.map(([index])=>index)
  const firstCards=Object.fromEntries(ids.map(index=>[index,rows[index]]))
  const articles=[]
  for(const [index,count,year] of firstSeries.slice(0,4)){
    const width=index===ids[0]?960:360
    const bytes=await sharp(coverPath(index,rows[index])).resize({width,withoutEnlargement:true}).avif({quality:50}).toBuffer()
    articles.push(render(index,'data:image/avif;base64,'+bytes.toString('base64'),count,year))
  }
  const years=new Set()
  for(const row of rows){
    if(row[4])for(let year=row[4];year<=(row[9]||row[4]);year++)years.add(year)
  }
  const {attributes,groups,codes}=buildAttributes(rows,domestic)
  const catalog=gzipSync(JSON.stringify({rows,domestic,names,groups,codes}))
  fs.writeFileSync('album.bin',catalog)
  const values={
    catalogVersion:digest(catalog).slice(0,12),
    heart,
    extraSmall:JSON.stringify(fs.readdirSync('small').filter(name=>/^\d+\.webp$/.test(name)).map(name=>parseInt(name,10)).filter(index=>rows[index]&&!thumbnailSource(index,rows[index]))),
    firstSeries:JSON.stringify(firstSeries),
    heatOrder:JSON.stringify(heatOrder),
    types:['全部','公路','山地','砾石','通勤','电助力','折叠','BMX','儿童','货运','旅行','其他'].map((name,index)=>`<button aria-pressed="${!index}" data-cat="${index?index-1:''}">${name}</button>`).join(''),
    styles:compact(['style.css','album.css','films.css'],'css'),
    attributes,
    scripts:compact(['picks.js','assets.js','card.js','framing.js','films.js','discovery.js','app.js','detail.js'],'js'),
    firstCards:JSON.stringify(firstCards).replace(/</g,'\\u003c'),
    articles:articles.join(''),
    allYears:JSON.stringify([...years].sort((left,right)=>right-left))
  }
  const html=read('shell.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>values[key])
  fs.writeFileSync('index.html',html)
  const assets=['index.html','album.bin','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','icon-maskable.png']
  const hashes=Object.fromEntries(assets.map(file=>[file,digest(fs.readFileSync(file))]))
  const worker=read('worker.js')
  const version=digest(JSON.stringify(hashes)+worker).slice(0,16)
  fs.writeFileSync('sw.js',`const version='${version}'\nconst hashes=${JSON.stringify(hashes)}\n${worker}`)
}
build()
