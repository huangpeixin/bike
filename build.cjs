const fs=require('node:fs')
const vm=require('node:vm')
const sharp=require('sharp')
const {transformSync}=require('esbuild')
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,'utf8')
const join=files=>files.map(read).join('\n')
const compact=(files,loader)=>transformSync(join(files),{loader,minify:true,charset:'utf8',target:'es2022'}).code

async function build(){
  const app=read('app.js')
  const featured=app.match(/^const featured = .+$/m)[0]
  const local=app.match(/^const local = .+$/m)[0]
  const data=join(['picks.js','catalog.js','china.js'])
  const [rows,ids]=vm.runInNewContext(`${data}\n${local}\n${featured}\n;[bikes,featured.slice(0,36)]`)
  const firstCards=Object.fromEntries(ids.map(index=>[index,rows[index]]))
  const firstImages={}
  for(const index of ids.slice(0,4)){
    const bytes=await sharp(`photos/${index}.webp`).resize({width:380,withoutEnlargement:true}).webp({quality:78}).toBuffer()
    firstImages[index]='data:image/webp;base64,'+bytes.toString('base64')
  }
  const years=new Set()
  for(const row of rows){
    if(row[4])for(let year=row[4];year<=(row[9]||row[4]);year++)years.add(year)
  }
  const values={
    styles:compact(['style.css','album.css'],'css'),
    scripts:compact(['picks.js','assets.js','app.js','detail.js'],'js'),
    firstCards:JSON.stringify(firstCards).replace(/</g,'\\u003c'),
    firstImages:JSON.stringify(firstImages),
    allYears:JSON.stringify([...years].sort((left,right)=>right-left))
  }
  const html=read('shell.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>values[key])
  fs.writeFileSync('index.html',html)
}
build()
