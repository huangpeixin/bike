import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const point=([horizontal,vertical,depth=0])=>new THREE.Vector3(horizontal-500,300-vertical,depth)
const circle=Math.PI*2
const sides=[-1,1]

export function roadBike(index,photo){
  const bmc=index===6765
  const rear=bmc?204:203
  const front=bmc?795:797
  const axle=bmc?391:398
  const crank=bmc?443:450
  const bottom=bmc?435:444
  const batches=new Map()
  const finish=(color,metalness=.25,roughness=.36,map=null)=>new THREE.MeshStandardMaterial({color,metalness,roughness,map})
  const lacquer=finish(bmc?0xd81820:0xebece6,.24,.22)
  const carbon=finish(0x17181b,.36,.32)
  const satin=finish(0x303135,.38,.39)
  const tape=finish(0x202124,.04,.72)
  const tire=finish(0x151517,.02,.82)
  const alloy=finish(0xbab9b4,.84,.29)
  const graphite=finish(0x474649,.7,.27)
  const texture=new THREE.Texture(photo)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.needsUpdate=true
  texture.anisotropy=4
  const lettering=location.protocol==='file:'?lacquer:finish(0xffffff,.14,.3,texture)
  const decals=document.createElement('canvas')
  decals.width=decals.height=1024
  const brush=decals.getContext('2d')
  brush.translate(512,512)
  brush.textAlign='center'
  function inscription(text,radius,spacing,font,color){
    brush.save()
    brush.rotate(-spacing*(text.length-1)/2)
    brush.font=font
    brush.fillStyle=color
    for(const letter of text){
      brush.fillText(letter,0,-radius)
      brush.rotate(spacing)
    }
    brush.restore()
  }
  for(const sign of sides){
    brush.rotate(Math.PI)
    inscription(bmc?'PIRELLI':'TURBO',487,.028,'italic 900 15px Arial','#b2afa5')
    inscription(bmc?'CR 50':'ROVAL',417,bmc?.032:.108,bmc?'bold 14px Arial':'italic 900 45px Arial',bmc?'#777678':'#09090a')
  }
  const labels=finish(0xffffff,.2,.55,new THREE.CanvasTexture(decals))
  labels.map.colorSpace=THREE.SRGBColorSpace
  labels.alphaTest=.3
  function add(geometry,material){
    if(!batches.has(material))batches.set(material,[])
    batches.get(material).push(geometry)
  }
  function rod(start,end,radius,material,tip=radius,segments=12){
    const origin=point(start)
    const axis=point(end).sub(origin)
    const center=origin.addScaledVector(axis,.5)
    const shape=new THREE.CylinderGeometry(tip,radius,axis.length(),segments)
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize()))
    add(shape.translate(...center.toArray()),material)
  }
  function bend(path,radius,material){
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(point)),path.length*4,radius,10),material)
  }
  function oval(center,width,height,depth,material){
    add(new THREE.SphereGeometry(1,24,12).scale(width,height,depth).translate(...point(center).toArray()),material)
  }
  function hoop(center,radius,width,material){
    add(new THREE.TorusGeometry(radius,width,8,radius>100?112:64).translate(...point(center).toArray()),material)
  }
  function loft(path,material){
    const vertices=[],uv=[],faces=[]
    const steps=24
    const origin=point(path[0])
    const axis=point(path.at(-1)).sub(origin).normalize()
    const across=new THREE.Vector3(-axis.y,axis.x,0).normalize()
    const depth=axis.clone().cross(across)
    for(const [level,section] of path.entries()){
      const center=point(section)
      for(let slot=0;slot<steps;slot++){
        const angle=circle*slot/steps
        const offset=section[3]*Math.cos(angle)
        const vertex=center.clone().addScaledVector(across,offset).addScaledVector(depth,section[4]*Math.sin(angle))
        vertices.push(...vertex.toArray())
        const sample=center.clone().addScaledVector(across,offset*.91)
        if(material===lettering&&slot>steps/2){
          const along=center.clone().sub(origin).dot(axis)
          sample.addScaledVector(axis,origin.distanceTo(point(path.at(-1)))-2*along)
        }
        uv.push((sample.x+500)/1000,1-(300-sample.y)*photo.naturalWidth/(1000*photo.naturalHeight))
        if(level){
          const first=(level-1)*steps+slot
          const next=(level-1)*steps+(slot+1)%steps
          faces.push(first,next,first+steps,next,next+steps,first+steps)
        }
      }
    }
    const last=(path.length-1)*steps
    for(let slot=1;slot<steps-1;slot++)faces.push(0,slot+1,slot,last,last+slot,last+slot+1)
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geometry.setIndex(faces)
    geometry.computeVertexNormals()
    add(geometry,material)
  }
  function wheel(horizontal,isRear){
    const center=[horizontal,axle,0]
    const radius=bmc?204:203
    function revolve(profile,material){
      const points=profile.map(([distance,width])=>new THREE.Vector2(distance,width))
      add(new THREE.LatheGeometry(points,128).rotateX(Math.PI/2).translate(...point(center).toArray()),material)
    }
    revolve([[radius-18,-6],[radius-14,-8],[radius-8,-8.5],[radius-3,-6],[radius,-2],[radius,2],[radius-3,6],[radius-8,8.5],[radius-14,8],[radius-18,6],[radius-18,-6]],tire)
    revolve([[radius-16,-8],[radius-15,-9],[radius-29,-9],[radius-39,-6],[radius-44,-2],[radius-44,2],[radius-39,6],[radius-29,9],[radius-15,9],[radius-16,8],[radius-16,-8]].reverse(),carbon)
    const hub=(start,end,width,material)=>rod([horizontal,axle,start],[horizontal,axle,end],width,material,width,32)
    hub(-30,30,7,carbon)
    for(const sign of sides){
      const printing=new THREE.PlaneGeometry(radius*2,radius*2)
      if(sign<0)printing.rotateY(Math.PI)
      add(printing.translate(...point([horizontal,axle,sign*9.1]).toArray()),labels)
      hoop([horizontal,axle,sign*8.8],radius-17,.65,graphite)
      const flange=sign*(isRear&&sign===1?12:20)
      hub(flange-2,flange+2,13,satin)
      for(let spoke=0;spoke<12;spoke++){
        const angle=(spoke*2+(sign+1)/2)*circle/24
        const crossed=angle+(spoke%2?1:-1)*.95
        rod([horizontal+11*Math.cos(crossed),axle+11*Math.sin(crossed),flange],
          [horizontal+(radius-43)*Math.cos(angle),axle+(radius-43)*Math.sin(angle),0],bmc?.52:.8,carbon,.52,6)
      }
    }
    hub(-28,-23,12,graphite)
    const disc=[horizontal,axle,-25]
    hoop(disc,44,2.2,alloy)
    hoop(disc,39,1.6,alloy)
    for(let arm=0;arm<36;arm++){
      const angle=circle*arm/36
      const polar=(distance,offset)=>[horizontal+distance*Math.cos(angle+offset),axle+distance*Math.sin(angle+offset),-25]
      rod(polar(39,0),polar(44,.07),1.25,alloy)
      if(arm%6===0){
        rod(polar(10,-.45),polar(40,0),3.5,graphite,2.6)
        rod(polar(26,-.14),polar(40,-.46),2,graphite)
      }
    }
    const brake=horizontal+(isRear?35:-35)
    oval([brake,axle-25,-25],13,10,8,carbon)
    rod([brake,axle-25,-25],[horizontal,axle,-31],4,satin)
  }
  wheel(rear,true)
  wheel(front,false)
  const top=bmc?151:168
  const head=bmc?673:692
  const crown=bmc?706:714
  const joint=bmc?227:238
  loft([[crank,bottom,0,20,22],[406,340,0,12,13],[378,joint+19,0,13,15],[371,joint,0,15,15],[356,top-4,0,15,13]],lacquer)
  if(bmc){
    for(const sign of sides){
      bend([[430,382,sign*10],[410,300,sign*11],[421,306,sign*21],[452,307,sign*19],[462,308,0]],2.8,satin)
      bend([[508,354,sign*12],[566,282,sign*9],[551,289,sign*20],[510,289,sign*14],[501,290,0]],2.8,satin)
    }
  }
  loft([[357,top+4,0,10,13],[386,top-2,0,7,11],[493,bmc?134:146,0,bmc?5:10,12],[630,bmc?124:124,0,bmc?15:12,15],[head,118,0,17,17]],bmc?lettering:lacquer)
  loft([[head-2,105,0,19,16],[head+9,136,0,25,20],[crown-9,170,0,28,21],[crown,192,0,20,19]],lacquer)
  const lower=bmc?[491,391,0,16,17]:[493,397,0,13,17]
  const upper=bmc?[650,210,0,19,18]:[672,200,0,15,18]
  loft([[crank,bottom,0,20,22],lower],lacquer)
  loft([lower,upper],lettering)
  loft([upper,[crown-9,161,0,24,19]],lacquer)
  rod([crank,bottom,-24],[crank,bottom,24],20,lacquer,20,28)
  for(const sign of sides){
    loft([[rear,axle,40*sign,6,4],[rear+53,axle+10,38*sign,6,4],[356,bottom-16,28*sign,8,6],[crank,bottom,14*sign,12,8]],lacquer)
    loft([[rear,axle,40*sign,6,4],[rear+27,axle-27,39*sign,4,4],[349,joint+9,20*sign,5,4],[376,joint,8*sign,10,7]],lacquer)
    loft([[front,axle,32*sign,7,4],[front-18,axle-42,32*sign,9,5],[crown+18,226,24*sign,15,6],[crown,191,9*sign,18,10]],lacquer)
    for(const [horizontal,width] of [[rear,40],[front,32]]){
      rod([horizontal,axle,sign*(width-11)],[horizontal,axle,sign*(width+3)],5,graphite)
      rod([horizontal,axle,sign*(width+2)],[horizontal,axle,sign*(width+4)],3,alloy)
    }
  }
  loft([[357,top,0,11,9],[328,48,0,11,8],[318,28,0,15,10]],carbon)
  oval([318,27,0],16,6,15,graphite)
  for(const sign of sides)bend([[281,12,sign*23],[309,26,sign*13],[339,24,sign*11],[365,12,sign*6]],2.3,graphite)
  loft([[bmc?252:240,5,0,1,30],[268,8,0,7,42],[291,10,0,10,40],[317,8,0,7,25],[351,7,0,4,14],[bmc?396:383,9,0,3,10]],tape)
  const bar=bmc?744:761
  const level=bmc?68:79
  rod([head,106,0],[head-8,level+7,0],15,carbon)
  loft([[head-14,level+10,0,7,15],[head+3,level+5,0,11,17],[bar,level,0,8,14]],carbon)
  for(const sign of sides){
    const side=sign*117
    bend([[bar,level,0],[bar,level,side*.6],[bar+9,level,side*.9],[bar+30,level,side]],9,carbon)
    bend([[bar+6,level,side*.8],[bar+39,level,side],[bar+66,level-7,side],[bar+55,level+37,side],[bar+18,level+66,side],[bar-35,level+78,side*1.04],[bar-69,level+81,side*1.06]],9,tape)
    loft([[bar+17,level,side,9,10],[bar+54,level-6,side,12,11],[bar+71,level-29,side,8,10]],tape)
    bend([[bar+67,level-9,side],[bar+73,level+8,side],[bar+68,level+43,side],[bar+75,level+65,side]],3,carbon)
    for(let wrap=0;wrap<10;wrap++)rod([bar+7,level,sign*(75+wrap*3)],[bar+7,level,sign*(76+wrap*3)],9.4,satin)
  }
  function sprocket(horizontal,vertical,depth,radius,material,teeth){
    hoop([horizontal,vertical,depth],radius,2.2,material)
    for(let tooth=0;tooth<teeth;tooth++){
      const angle=circle*tooth/teeth
      const radial=length=>[horizontal+length*Math.cos(angle),vertical+length*Math.sin(angle),depth]
      rod(radial(radius),radial(radius+3),1.9,material,.95,6)
      if(tooth%Math.ceil(teeth/5)===0)rod(radial(5),radial(radius),radius*.13,material,radius*.06)
    }
  }
  for(let gear=0;gear<11;gear++){
    const radius=40-gear*2.7
    hoop([rear,axle,15+gear*2],radius,1.4,alloy)
    if(gear%5===0)sprocket(rear,axle,15+gear*2,radius,alloy,Math.round(radius*.9))
  }
  sprocket(crank,bottom,27,44,graphite,36)
  sprocket(crank,bottom,31,60,carbon,52)
  hoop([crank,bottom,31],55,4,carbon)
  for(const sign of sides){
    const depth=sign*38
    loft([[crank,bottom,depth,14,8],[crank+sign*46,bottom+sign*8,depth,11,7],[crank+sign*102,bottom+sign*17,depth,9,6]],carbon)
    rod([crank+sign*101,bottom+sign*17,depth-7],[crank+sign*101,bottom+sign*17,depth+7],4,alloy)
  }
  rod([crank,bottom,-46],[crank,bottom,46],10,graphite)
  rod([crank-36,bottom-91,5],[crank-22,bottom-61,29],6,satin)
  rod([crank-34,bottom-58,35],[crank+3,bottom-67,35],3,alloy)
  const pulley=rear+16
  oval([rear-8,axle+41,39],29,13,12,carbon)
  rod([rear,axle,40],[rear-21,axle+41,39],6,graphite)
  bend([[rear-12,axle+41,36],[pulley+7,axle+57,36],[pulley-9,axle+114,36]],5,carbon)
  sprocket(pulley,axle+111,29,12,carbon,11)
  const chain=[[rear,axle-17,29],[crank,bottom-62,31],[crank+51,bottom-35,31],[crank+61,bottom,31],[crank+36,bottom+49,31],[crank,bottom+62,31],[pulley,axle+124,29],[pulley-12,axle+115,29],[pulley+10,axle+55,29],[rear-18,axle+13,29],[rear-15,axle-11,29],[rear,axle-17,29]]
  for(let link=1;link<chain.length;link++){
    const start=chain[link-1],end=chain[link]
    const count=Math.ceil(point(start).distanceTo(point(end))/6)
    for(let part=0;part<count;part++){
      const at=fraction=>start.map((value,axis)=>value+(end[axis]-value)*fraction/count)
      rod(at(part),at(part+1),1.45,part%2?alloy:graphite,1.45,6)
    }
  }
  const group=new THREE.Group()
  for(const [material,geometries] of batches){
    group.add(new THREE.Mesh(mergeGeometries(geometries),material))
  }
  return group
}
