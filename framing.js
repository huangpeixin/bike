const bikeFrames=new Map()
const sample=document.createElement('canvas')
const sampleWidth=192
sample.width=sampleWidth
sample.height=144
const pixels=CSS.supports('width','1cqw')&&sample.getContext('2d',{willReadFrequently:true})

function measureBike(image){
  const {width,height}=sample
  pixels.fillStyle='white'
  pixels.fillRect(0,0,width,height)
  pixels.drawImage(image,0,0,width,height)
  const {data}=pixels.getImageData(0,0,width,height)
  let left=width,right=0,top=height,bottom=0,ink=0,border=0
  for(let row=0;row<height;row++){
    for(let column=0;column<width;column++){
      const offset=(row*width+column)*4
      const shade=Math.min(data[offset],data[offset+1],data[offset+2])
      if(shade>224)continue
      if(!row||!column||row===height-1||column===width-1)border++
      if(shade<155)ink++
      left=Math.min(left,column)
      right=Math.max(right,column+1)
      top=Math.min(top,row)
      bottom=Math.max(bottom,row+1)
    }
  }
  const span=(right-left)/width
  const rise=(bottom-top)/height
  const aspect=image.naturalWidth/image.naturalHeight
  const ratio=aspect*span/rise
  if(border>190||ink<100||span<.42||rise<.25||ratio<.9||ratio>2.6)return null
  return {aspect,span,rise,horizontal:50*(1-(left+right)/width),vertical:50*(1-(top+bottom)/height)}
}

function frameBike(image){
  if(!pixels||!image.dataset.photo||image.closest('.zoom')||!image.naturalWidth)return
  const index=Number(image.dataset.photo)
  const aspect=image.naturalWidth/image.naturalHeight
  let frame=bikeFrames.get(index)
  if(image.crossOrigin||image.src.startsWith('data:')||new URL(image.src).origin===location.origin){
    try{
      frame=measureBike(image)
      if(bikeFrames.size>=512)bikeFrames.delete(bikeFrames.keys().next().value)
      bikeFrames.set(index,frame)
    }catch{
      sample.width=sampleWidth
      return
    }
  }
  if(!frame||Math.abs(frame.aspect/aspect-1)>.015)return
  image.style.width=`min(${94/frame.span}cqw,${94*aspect/frame.rise}cqh)`
  image.style.height='auto'
  image.style.translate=`${frame.horizontal}% ${frame.vertical}%`
}

async function revealPhoto(image){
  await image.decode().catch(()=>{})
  if(!image.isConnected||!image.naturalWidth)return
  frameBike(image)
  image.classList.remove('loading')
  if(image.nextElementSibling?.classList.contains('still'))image.nextElementSibling.remove()
}
