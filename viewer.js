import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {roadBike} from './road-bike.js'

window.drawBike=function(container,index,photo,play,reset,failed){
  const model=roadBike(index,photo)
  const scene=new THREE.Scene()
  scene.add(model)
  const camera=new THREE.PerspectiveCamera(31,1,5,6000)
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  const canvas=renderer.domElement
  canvas.ariaLabel='自行车 3D 模型'
  const environment=new RoomEnvironment()
  const generator=new THREE.PMREMGenerator(renderer)
  const studio=generator.fromScene(environment,.04)
  scene.environment=studio.texture
  scene.environmentIntensity=.82
  environment.dispose()
  generator.dispose()
  const key=new THREE.DirectionalLight(0xfff8ed,1.65)
  key.position.set(4,7,3)
  const rim=new THREE.DirectionalLight(0xe5f2ff,2)
  rim.position.set(-3,4,-4)
  scene.add(key,rim)
  const shade=document.createElement('canvas')
  shade.width=shade.height=128
  const brush=shade.getContext('2d')
  const gradient=brush.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#1014218a')
  gradient.addColorStop(.4,'#10142133')
  gradient.addColorStop(1,'#10142100')
  brush.fillStyle=gradient
  brush.fillRect(0,0,128,128)
  const shadow=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade),transparent:true,depthWrite:false})
  for(const offset of [-296,296]){
    const contact=new THREE.Mesh(new THREE.PlaneGeometry(375,109),shadow)
    contact.rotation.x=-Math.PI/2
    contact.position.set(offset,index===6765?-295:-301,0)
    scene.add(contact)
  }
  const controls=new OrbitControls(camera,canvas)
  controls.minDistance=315
  controls.maxDistance=2300
  controls.rotateSpeed=.72
  controls.autoRotateSpeed=2.8
  controls.enableDamping=true
  controls.dampingFactor=.12
  controls.maxTargetRadius=460
  let frame=0
  let previous=0
  let disposed=false
  const front=container.closest('.front')
  function schedule(){
    if(!frame&&!disposed&&!document.hidden&&!front?.inert)frame=requestAnimationFrame(draw)
  }
  container.refreshView=schedule
  function draw(now){
    frame=0
    const delta=Math.min(.05,(now-previous)/1000)
    previous=now
    const changed=controls.update(delta)
    const endView=Math.abs(Math.sin(controls.getAzimuthalAngle()))
    const tilt=Math.abs(Math.cos(controls.getPolarAngle()))
    camera.zoom=1/(1+endView**2*(.2+tilt*.5))
    camera.updateProjectionMatrix()
    try{renderer.render(scene,camera)}catch{failed();return}
    if(changed||controls.autoRotate)schedule()
  }
  function rotate(enabled){
    controls.autoRotate=enabled
    play.textContent=enabled?'Ⅱ':'▶'
    play.ariaLabel=enabled?'暂停旋转':'自动旋转'
    schedule()
  }
  function home(){
    controls.enableDamping=false
    controls.update()
    controls.enableDamping=true
    controls.target.set(0,0,0)
    camera.position.set(455,190,1320)
    controls.update()
    schedule()
  }
  function resize(){
    const {clientWidth:width,clientHeight:height}=container
    if(!width||!height)return
    renderer.setSize(width,height,false)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    schedule()
  }
  play.onclick=()=>rotate(!controls.autoRotate)
  reset.onclick=()=>{rotate(false);home()}
  controls.addEventListener('start',()=>rotate(false))
  controls.addEventListener('change',schedule)
  const observer=new ResizeObserver(resize)
  observer.observe(container)
  document.addEventListener('visibilitychange',schedule)
  canvas.addEventListener('webglcontextlost',failed)
  container.replaceChildren(canvas)
  resize()
  home()
  rotate(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  return ()=>{
    disposed=true
    delete container.refreshView
    cancelAnimationFrame(frame)
    observer.disconnect()
    document.removeEventListener('visibilitychange',schedule)
    canvas.removeEventListener('webglcontextlost',failed)
    controls.dispose()
    scene.traverse(part=>{
      part.geometry?.dispose()
      part.material?.map?.dispose()
      part.material?.dispose()
    })
    studio.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
    play.onclick=reset.onclick=null
  }
}
