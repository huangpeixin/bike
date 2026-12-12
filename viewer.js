import * as THREE from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'

window.drawBike = function(container,category,spec,index){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true})
  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(32,1,5,12000)
  const canvas=renderer.domElement
  container.replaceChildren(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  const controls=new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.minDistance=950
  controls.maxDistance=6500
  const vector=coords=>new THREE.Vector3(...coords)
  const materials=new Map()
  const rubber=0x18191b,metal=0xa7abb0,dark=0x303235
  const paint=({6765:0xee241b,5234:0x22cbbd,60995:0xe2e2df,67097:0x8f1d1a})[index]||0x286189
  function mesh(geometry,color,location){
    if(!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,metalness:color===rubber?.08:.48,roughness:color===rubber?.8:.32}))
    const part=new THREE.Mesh(geometry,materials.get(color))
    part.position.copy(vector(location))
    scene.add(part)
    return part
  }
  function tube(start,end,radius,color=paint,tip=radius){
    const direction=vector(end).sub(vector(start))
    const part=mesh(new THREE.CylinderGeometry(tip,radius,direction.length(),16),color,start)
    part.position.addScaledVector(direction,.5)
    part.quaternion.setFromUnitVectors(vector([0,1,0]),direction.normalize())
  }
  function ring(center,radius,width,color){
    mesh(new THREE.TorusGeometry(radius,width,12,96),color,center)
  }
  const mountain=category===1||!!spec.suspension?.front
  const compact=[5,6,7].includes(category)
  const drop=spec.handlebar_type==='drop_bar'||(!spec.handlebar_type&&[0,2].includes(category))
  const middle=spec.sizes[Math.floor(spec.sizes.length/2)]?.[1]||{}
  const clamp=THREE.MathUtils.clamp
  const base=clamp(Number(middle.wheelbase)||(mountain?1180:compact?920:1000),760,1430)
  const rear=-base/2,front=base/2
  function wheel(center,info){
    const width=clamp((Number(info?.tire_width)||(mountain?59:compact?44:28))/2,11,50)
    const rim=clamp(Number(info?.bsd)/2||(compact?203:311),130,330)
    ring([center,0,0],rim+width,width,rubber)
    ring([center,0,0],rim-9,mountain?10:15,dark)
    ring([center,0,0],rim-22,2,metal)
    tube([center,0,-56],[center,0,56],16,dark)
    for(let spoke=0;spoke<28;spoke++){
      const angle=spoke*Math.PI/14
      tube([center,0,spoke%2?28:-28],[center+(rim-16)*Math.cos(angle),(rim-16)*Math.sin(angle),0],1.35,dark)
    }
    if(spec.brakes?.some(brake=>brake.type?.includes('disc'))){
      ring([center,0,-42],73,6,metal)
      for(let arm=0;arm<6;arm++){
        const angle=arm*Math.PI/3
        tube([center,0,-42],[center+72*Math.cos(angle),72*Math.sin(angle),-42],4,metal)
      }
    }
  }
  wheel(rear,spec.wheels?.at(-1))
  wheel(front,spec.wheels?.[0])
  const bottom=[rear+clamp(Number(middle.chainstay)||415,315,505),-55,0]
  const seat=[bottom[0]-130,category===5?153:compact?220:mountain?330:445,0]
  const head=[front-(mountain?220:145),clamp(Number(middle.stack)-55||(compact?330:495),285,640),0]
  const fork=[head[0]+47,head[1]-(compact?90:130),0]
  tube(bottom,seat,26,paint,19)
  tube(seat,head,17,paint,24)
  tube(bottom,fork,category===4?48:34,paint,27)
  tube(head,fork,29)
  const saddle=[seat[0]-34,category===6?310:category===7?380:655,0]
  tube(seat,saddle,14,dark)
  const pad=mesh(new THREE.SphereGeometry(1,28,16),rubber,saddle)
  pad.scale.set(123,18,61)
  const stem=[head[0]-22,head[1]+(category===5?280:65),0]
  const bar=[stem[0]+82,stem[1]+10,0]
  tube(head,stem,15,dark)
  tube(stem,bar,17,dark)
  for(const sign of [-1,1]){
    const axle=[rear,0,sign*62]
    tube(axle,bottom,10,paint,17)
    tube(axle,[seat[0]+18,seat[1]-45,0],10)
    tube([front,0,sign*53],fork,mountain?18:10,paint,22)
    if(mountain)tube([front,0,sign*54],[fork[0]+70,fork[1]*.65,sign*44],22,dark)
    const reach=drop?195:mountain?355:280
    const grip=[bar[0]-15,bar[1]+(drop?0:32),sign*reach]
    tube(bar,grip,13,dark)
    if(drop){
      const curve=new THREE.CatmullRomCurve3([grip,[bar[0]+74,bar[1],sign*reach],[bar[0]+95,bar[1]-66,sign*reach],[bar[0]+55,bar[1]-110,sign*reach],[bar[0]-38,bar[1]-112,sign*reach]].map(vector))
      mesh(new THREE.TubeGeometry(curve,28,16,12,false),rubber,[0,0,0])
      tube([bar[0]+64,bar[1],sign*reach],[bar[0]+85,bar[1]+35,sign*reach],15,rubber)
    }else tube(grip,[grip[0],grip[1],sign*(reach-115)],18,rubber)
    const pedal=[bottom[0]+sign*112,bottom[1]-sign*115,sign*67]
    tube([bottom[0],bottom[1],sign*60],pedal,14,dark)
    tube(pedal,[pedal[0],pedal[1],sign*150],17,rubber)
  }
  tube([bottom[0],bottom[1],-66],[bottom[0],bottom[1],66],28,dark)
  const radius=mountain?66:98
  ring([bottom[0],bottom[1],58],radius,9,dark)
  for(let arm=0;arm<5;arm++){
    const angle=arm*Math.PI*.4
    tube([bottom[0],bottom[1],58],[bottom[0]+radius*Math.cos(angle),bottom[1]+radius*Math.sin(angle),58],10,dark)
  }
  for(let cog=0;cog<9;cog++)ring([rear,0,34+cog*3],73-cog*5,3,metal)
  for(const sign of [-1,1])tube([rear,sign*43,55],[bottom[0],bottom[1]+sign*radius,58],4,metal)
  const key=new THREE.DirectionalLight(0xffffff,2.4)
  key.position.set(3,6,4)
  scene.add(key,new THREE.HemisphereLight(0xffffff,0xb8c0d0,2))
  const bounds=new THREE.Box3().setFromObject(scene)
  const size=bounds.getSize(new THREE.Vector3())
  controls.target.copy(bounds.getCenter(new THREE.Vector3()))
  function render(){renderer.render(scene,camera)}
  function resize(){
    const {clientWidth,clientHeight}=canvas
    if(!clientWidth||!clientHeight)return
    renderer.setSize(clientWidth,clientHeight,false)
    camera.aspect=clientWidth/clientHeight
    camera.updateProjectionMatrix()
    const distance=Math.max(size.y,size.x/camera.aspect)*2
    camera.position.copy(controls.target).add(vector([distance*.22,distance*.12,distance]))
    controls.update()
    render()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  controls.addEventListener('change',render)
  resize()
  return ()=>{
    observer.disconnect()
    controls.dispose()
    scene.traverse(part=>part.geometry?.dispose())
    materials.forEach(material=>material.dispose())
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
}
