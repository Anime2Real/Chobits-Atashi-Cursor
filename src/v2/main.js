import * as T from 'three'
import {Follower,clamp} from './motion.mjs'
import {rig} from './rig.js'
const $=id=>document.getElementById(id),canvas=$('stage'),sky=$('scene'),size=$('size')
const {sin,cos,PI}=Math
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,5000)
const actor=rig()
scene.add(actor.pet)
function sprite(draw){
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d');ctx.translate(128,128);draw(ctx)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const o=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
 scene.add(o);return o
}
const shadow=sprite(g=>{
 const grad=g.createRadialGradient(0,0,0,0,0,128)
 grad.addColorStop(0,'#65365052');grad.addColorStop(1,'#65365000')
 g.fillStyle=grad;g.fillRect(-128,-128,256,256)
})
const star=sprite(g=>{
 g.lineJoin='round';g.lineWidth=5;g.strokeStyle='#825033'
 const gold=g.createLinearGradient(0,-100,0,100)
 gold.addColorStop(0,'#fff4ac');gold.addColorStop(1,'#ffd264')
 g.fillStyle=gold;g.shadowBlur=26;g.shadowColor='#ffbe33'
 g.beginPath()
 for(let i=0;i<10;i++){
  const a=i*PI/5,r=i%2?57:106
  g.lineTo(sin(a)*r,-cos(a)*r)
 }
 g.closePath();g.fill();g.shadowBlur=0;g.stroke()
 g.lineCap='round';g.strokeStyle='#fffbe1';g.lineWidth=6
 g.beginPath();g.moveTo(-60,-22);g.lineTo(-25,-28);g.lineTo(-10,-57);g.stroke()
})
star.renderOrder=2
const target={x:0,y:0,idle:0}
let w,h,dpr,pet,last=performance.now(),clock=0,auto=true,intro=true
function background(){
 const c=sky.getContext('2d')
 c.setTransform(dpr,0,0,dpr,0,0)
 let seed=73
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<w/6;i++){
  const x=rand()*w,y=rand()*h*.8,r=.6+rand()**6*5
  c.fillStyle='#fffdeb';c.beginPath()
  for(let j=0;j<8;j++){const a=j*PI/4,l=j%2?r*.25:r;c.lineTo(x+l*cos(a),y+l*sin(a)*1.3)}
  c.fill()
 }
 for(let layer=0;layer<2;layer++)for(let x=-6;x<w;){
  const width=27+rand()*55,y=h*(.85+.084*layer-.12*rand()-.18*Math.pow(Math.abs(x/w-.5)*2,3))
  c.fillStyle=layer?'#cb9bb455':'#bca0bd47';c.fillRect(x,y,width,h-y)
  if(rand()<.5){c.beginPath();c.moveTo(x,y);c.lineTo(x+width/2,y-width*.43);c.lineTo(x+width,y);c.fill()}
  else c.fillRect(x+width*.7,y-15,5,16)
  c.fillStyle='#fff3caad'
  for(let j=y+13;j<h;j+=17)for(let i=x+7;i<x+width-6;i+=12)if(rand()>.64)c.fillRect(i,j,5,8)
  x+=width+rand()*4
 }
}
function resize(){
 w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio,2)
 renderer.setPixelRatio(dpr);renderer.setSize(w,h)
 sky.width=w*dpr;sky.height=h*dpr;background()
 Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2})
 camera.updateProjectionMatrix()
 if(!pet)pet=new Follower(w*.48,h*.46)
 else{pet.x=clamp(pet.x,0,w);pet.y=clamp(pet.y,0,h)}
}
resize();window.addEventListener('resize',resize)
let demoTime=0
function mode(value,preview=false){
 target.preview=preview
 demoTime=0
 $('rest').setAttribute('aria-pressed',preview)
 auto=value;canvas.style.cursor=auto?'default':'none'
 $('orbit').setAttribute('aria-pressed',auto);$('free').setAttribute('aria-pressed',!auto&&!preview)
}
mode(true)
$('free').onclick=()=>{intro=false;mode(false)}
$('orbit').onclick=()=>{intro=false;mode(true)}
$('rest').onclick=()=>{intro=false;mode(false,true)}
function aim(e){
 if(target.preview)return
 if(intro){intro=false;mode(false)}
 if(auto)return
 if(Math.hypot(e.clientX-target.x,e.clientY-target.y)>.5)target.idle=0
 target.x=e.clientX;target.y=e.clientY
}
canvas.onpointermove=aim
canvas.onpointerdown=e=>{if(target.preview)mode(false);aim(e);pet.requestJump()}
// Verlet velocities and distance constraints run at a fixed 120 Hz.
const tick=1/120
let pending=tick
function frame(now){
 const dt=clamp((now-last)/1000,.0001,.05);last=now;clock+=dt
 const k=Math.min(+size.value,h*.42,w*.50)/340
 if(auto){
  const angle=clock*1.22
  target.x=w*(.5+.33*cos(angle));target.y=h*(.42+.26*sin(angle));target.idle=0
 }else if(target.preview){
  demoTime=(demoTime+dt)%12
  const u=clamp((demoTime-9.7)/2.3,0,1)
  target.x=w*(.5+.31*sin(2*PI*u)*sin(PI*u))
  target.y=h*.49
  target.idle=u>0?0:demoTime
 }else target.idle+=dt
 pending+=dt
 while(pending>=tick){
  pending-=tick
  pet.step(tick,target,k,w,h)
  actor.update(pet,clock-pending,tick)
 }
 const x=pet.x-w/2,y=h/2-pet.y
 actor.pet.scale.setScalar(k)
 actor.pet.position.set(x,y+k*(-170+pet.air*92),0)
 camera.position.set(0,0,2000);camera.lookAt(0,0,0)
 shadow.position.set(x,y-k*167,-400);shadow.scale.set(k*(310-80*pet.air),k*34,1)
 const {sit,breath,sleep,play,rock}=pet.rest
 const cradle=(1.7+sleep)*sin(breath)-58*sit+6*play*sin(rock)
 star.position.set(T.MathUtils.lerp(target.x-w/2,x,pet.hug),
  T.MathUtils.lerp(h/2-target.y,y+k*(cradle-48),pet.hug),k*(380-(288+24*sit)*pet.hug))
 star.scale.setScalar(k*129*(1-.1*sit));star.material.rotation=.09*sin(clock*3)*(1-pet.hug)+.13*play*sin(rock)
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
