import {setCaption} from './caption.mjs'
import {appearanceControls} from './appearance.mjs'
import {localStage,trailTile} from '../../desktop/viewport.mjs'
import {connect,desktopFPS} from '../../desktop/bridge.mjs'
const desktop=typeof ATASHI_DESKTOP!=='undefined'&&ATASHI_DESKTOP
import {Cues,soundSwitch,stardust} from './effects.mjs'
import {Gestures,demo} from './gestures.mjs'
import * as T from 'three'
import {Follower,clamp} from './motion.mjs'
import {rig} from './rig.js'
const $=id=>document.getElementById(id),canvas=$('stage'),sky=$('scene'),size=$('size')
const {sin,cos,PI}=Math
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,5000)
const actor=rig()
scene.add(actor.pet)
if(!desktop)appearanceControls(actor.setPurple)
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
const focusStage=desktop?localStage(renderer,camera,star):null
const hearts=[],sparks=[]
for(let i=0;i<3;i++){
 const heart=sprite(g=>{
  g.beginPath();g.moveTo(0,93)
  g.bezierCurveTo(-174,-20,-64,-134,0,-60)
  g.bezierCurveTo(64,-134,174,-20,0,93)
  g.fillStyle='#ff91ac';g.fill()
  g.lineWidth=10;g.strokeStyle='#a54a70';g.stroke()
 })
 hearts.push(heart)
 const spark=star.clone()
 spark.material=star.material.clone()
 scene.add(spark);sparks.push(spark)
}
const target={x:0,y:0,idle:0}
let w,h,dpr,pet,last=performance.now(),clock=0,auto=true,intro=true
const dust=$('dust'),trail=stardust(dust,desktop?trailTile:null),playSound=soundSwitch($('sound')),cues=new Cues()
let night=document.body.classList.contains('night')
$('night').onclick=()=>{
 night=!night
 document.body.classList.toggle('night',night)
 $('night').setAttribute('aria-pressed',night)
 setCaption($('night'),night?'回到晨曦':'月夜')
 background()
}
function background(){
 const c=sky.getContext('2d')
 c.setTransform(dpr,0,0,dpr,0,0)
 c.clearRect(0,0,w,h)
 if(night){
  const r=Math.min(w,h)*.064
  const download=document.querySelector('nav.downloads')
  const x=download&&w>640?w*.72:w*.24
  const y=download&&w<=640?Math.max(h*.24,download.getBoundingClientRect().bottom+r+10):h*.24
  c.save()
  c.fillStyle='#fff0b9';c.shadowBlur=27*dpr;c.shadowColor='#ffe6a6'
  c.translate(x,y);c.rotate(.56)
  c.beginPath();c.arc(0,0,r,PI/2,1.5*PI)
  c.bezierCurveTo(-.65*r,-.67*r,-.65*r,.67*r,0,r)
  c.fill()
  c.restore()
 }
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
  c.fillStyle=night?(layer?'#25274d':'#514573'):(layer?'#cb9bb455':'#bca0bd47');c.fillRect(x,y,width,h-y)
  if(rand()<.5){c.beginPath();c.moveTo(x,y);c.lineTo(x+width/2,y-width*.43);c.lineTo(x+width,y);c.fill()}
  else c.fillRect(x+width*.7,y-15,5,16)
  c.fillStyle=night?'#ffdb98db':'#fff3caad'
  for(let j=y+13;j<h;j+=17)for(let i=x+7;i<x+width-6;i+=12)if(rand()>.64)c.fillRect(i,j,5,8)
  x+=width+rand()*4
 }
}
function resize(){
 w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio,desktop?1:2)
 if(!desktop){renderer.setPixelRatio(dpr);renderer.setSize(w,h)}
 if(desktop){dust.width=dust.height=1;dust.style.inset='0 auto auto 0'}
 else{dust.width=w*dpr;dust.height=h*dpr;dust.style.width=w+'px';dust.style.height=h+'px'}
 if(!desktop){sky.width=w*dpr;sky.height=h*dpr;background()}
 Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2})
 camera.updateProjectionMatrix()
 if(!pet)pet=new Follower(w*.48,h*.46)
 else{pet.x=clamp(pet.x,0,w);pet.y=clamp(pet.y,0,h)}
}
resize();window.addEventListener('resize',resize)
let demoTime=0,press=null,show=false
const strokes=new Gestures()
const hint=$('hint')
const tips='轻点跳跃 · 拖动伸手 · 左右轻抚或快摇 · 滚轮抛星'
function mode(value,preview=false,interactive=false){
 target.preview=preview
 show=interactive
 press=null
 target.drag=false
 strokes.reset()
 pet.fx.stop()
 demoTime=0
 setCaption(hint,preview?'抱星 · 坐下 · 入睡 · 苏醒':value?'移动鼠标追星 · 停下抱星 · 轻点跳跃':tips)
 $('rest').setAttribute('aria-pressed',preview)
 $('interact').setAttribute('aria-pressed',show)
 auto=value;canvas.style.cursor=auto||show||preview?'default':'none'
 $('orbit').setAttribute('aria-pressed',auto);$('free').setAttribute('aria-pressed',!auto&&!preview&&!show)
}
mode(true)
$('free').onclick=()=>{intro=false;mode(false)}
$('orbit').onclick=()=>{intro=false;mode(true)}
$('rest').onclick=()=>{intro=false;mode(false,true)}
$('interact').onclick=()=>{intro=false;mode(false,false,true)}
function sample(x,y,t){
 if(x===target.x&&y===target.y)return
 if(Math.hypot(x-target.x,y-target.y)>.5)target.idle=0
 target.x=x;target.y=y
 if(target.drag)return
 const kind=strokes.sample(x,y,t)
 if(kind&&pet.jump>=.9)pet.fx.start(kind)
}
function aim(e){
 if(!e.isPrimary||target.preview||show)return
 if(intro){intro=false;mode(false)}
 if(auto)return
 if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>7)target.drag=true
 sample(e.clientX,e.clientY,e.timeStamp/1000)
}
canvas.onpointermove=aim
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 if(target.preview||show||auto){intro=false;mode(false)}
 strokes.reset()
 pet.fx.stop()
 press={x:e.clientX,y:e.clientY,id:e.pointerId}
 canvas.setPointerCapture(e.pointerId)
 aim(e)
}
canvas.onpointerup=e=>{
 if(press?.id!==e.pointerId)return
 aim(e)
 if(!target.drag)pet.requestJump()
 press=null
 target.drag=false
 target.idle=0
 strokes.reset()
}
canvas.onlostpointercapture=canvas.onpointercancel=()=>{press=null;target.drag=false}
canvas.onwheel=e=>{
 if(e.ctrlKey||!e.deltaY||press)return
 e.preventDefault()
 if(target.preview||show||auto){intro=false;mode(false)}
 if(!pet.fx.kind)pet.fx.start('toss',Math.sign(e.deltaY))
}
let host,frameID=0,deadline=0,sleepTimer=0
function wake(){
 deadline=0
 if(sleepTimer){
  clearTimeout(sleepTimer)
  sleepTimer=0
  frameID=0
 }
 if(host.paused){
  cancelAnimationFrame(frameID)
  frameID=0
 }else if(!frameID){
  last=performance.now()-1000/60
  frameID=requestAnimationFrame(frame)
 }
}
if(desktop){
 window.addEventListener("resize",wake)
 intro=false
 mode(false)
 host=connect({setPurple:actor.setPurple,wake,sample,target,size,getPet:()=>pet,sound:$('sound'),dust,reset:()=>strokes.reset()})
}
// Verlet velocities and distance constraints run at a fixed 120 Hz.
const tick=1/120
let pending=tick
function frame(now){
 if(desktop){
  if(host.paused){frameID=0;return}
  if(now<deadline-1){frameID=requestAnimationFrame(frame);return}
  const interval=1000/desktopFPS(pet,target)
  deadline=(Math.abs(now-deadline)<interval/2?deadline:now)+interval
  host.frames=(host.frames||0)+1
 }
 const dt=clamp((now-last)/1000,.0001,desktop ? (pet.rest.sleep>.999 ? .2 : .1) : .05);last=now;clock+=dt
 if(desktop)host.step(dt)
 const k=Math.min(+size.value,h*.42,w*.50)/340
 if(auto){
  const angle=clock*1.22
  target.x=w*(.5+.33*cos(angle));target.y=h*(.42+.26*sin(angle));target.idle=0
 }else if(show){
  const before=demoTime
  demoTime=(demoTime+dt)%18
  if(demoTime<before)strokes.reset()
  const input=demo(demoTime,w,h)
  target.drag=input.drag
  target.idle+=dt
  sample(input.x,input.y,demoTime)
  if(before<11.45&&demoTime>=11.45)pet.fx.start('toss')
  setCaption(hint,demoTime<4?'轻轻左右抚摸':demoTime<8.1?'快速摇晃 · 晕乎乎坐下':demoTime<10.2?'按住拖动 · 伸手够星星':demoTime<13?'滚动滚轮 · 抛起星星':'快速划动 · 腾空追星，停下急刹')
 }else if(target.preview){
  demoTime=(demoTime+dt)%12
  const u=clamp((demoTime-9.7)/2.3,0,1)
  target.x=w*(.5+.31*sin(2*PI*u)*sin(PI*u))
  target.y=h*.49
  target.idle=u>0?0:demoTime
 }else target.idle+=dt
 if(desktop)host.resume()
 pending+=dt
 while(pending>=tick){
  pending-=tick
  pet.step(tick,target,k,w,h)
  // Once the pose has settled, sample breathing at the display rate. Keep
  // the follower clock and every active spring transition at 120 Hz.
  if(!desktop||pending<tick||pet.rest.sleep<.995||target.idle<1.5||pet.fx.kind||pet.pendingJump||pet.jump<.9)
   actor.update(pet,clock-pending,tick,host)
 }
 const offset=desktop?host.place(dt):0
 const offsetY=desktop?host.offsetY:0
 const x=pet.x-w/2+offset,y=h/2-pet.y-offsetY
 actor.pet.scale.setScalar(k)
 const altitude=pet.air*92+pet.flight.height
 actor.pet.position.set(x,y+k*(-170+altitude),0)
 camera.position.set(0,0,2000);camera.lookAt(0,0,0)
 shadow.position.set(x,y-k*167,-400);shadow.scale.set(k*(310-80*altitude/92),k*34,1)
 const {sit,breath,sleep,play,rock}=pet.rest
 const cradle=(1.7+sleep)*sin(breath)-58*sit+6*play*sin(rock)
 const held=desktop&&(target.idle<.38||target.drag)?0:pet.hug
 if(desktop)star.material.opacity=target.drag ? .18 : 1
 star.position.set(T.MathUtils.lerp(target.x-w/2,x-offset,held)+offset,
  T.MathUtils.lerp(h/2-target.y,y+offsetY+k*(cradle-48),held)-offsetY,k*(380-(288+24*sit)*held))
 star.scale.setScalar(k*129*(1-.1*sit));star.material.rotation=.09*sin(clock*3)*(1-pet.hug)+.13*play*sin(rock)
 const fx=pet.fx
 if(fx.toss>0&&!target.drag){
  star.position.y+=fx.toss*Math.min(238*k,Math.max(0,h/2-star.position.y-60*k))
  star.material.rotation+=fx.spin
  star.position.x+=k*134*sin(fx.spin)
  star.position.z+=k*290*T.MathUtils.smoothstep(fx.toss,0,.26)
 }
 for(let i=0;i<3;i++){
  const heart=hearts[i],spark=sparks[i]
  heart.visible=fx.pet>.01
  spark.visible=fx.dizzy>.01
  const u=(fx.petAge*.85+i/3)%1,a=fx.dizzyAge*5+2*PI*i/3
  heart.position.set(x+k*(i===1?-1:1)*(100+25*sin(u*PI)),y+k*(65+150*u),k*400)
  heart.scale.setScalar(k*43*fx.pet*sin(PI*u))
  spark.position.set(x+k*115*cos(a),y+k*(199-58*sit+21*sin(a)),k*400)
  spark.scale.setScalar(k*(39+7*sin(a))*fx.dizzy)
  spark.material.rotation=-a
 }
 let burst=false
 cues.update(pet,kind=>{
  playSound(kind)
  burst ||= kind==='catch'||kind==='toss'
 })
 if(!desktop||host.trail)trail(dt,star.position.x+w/2,h/2-star.position.y,k,burst,night)
 if(desktop)focusStage(w,h,x,y,k)
 renderer.render(scene,camera)
 if(desktop)host.report(star.position.x+w/2,h/2-star.position.y,now)
 // Skip empty refresh callbacks between settled frames. Mouse events and
 // actions cancel this wait immediately through wake().
 // Deep sleep needs no display-link polling. wake() cancels the pending
 // timeout immediately on input, resizing, configuration or suspension.
 if(desktop&&desktopFPS(pet,target)===6){
  sleepTimer=setTimeout(()=>{
   sleepTimer=0
   frame(performance.now())
  },Math.max(0,deadline-performance.now()))
  return
 }
 const delay=desktop?deadline-performance.now()-18:0
 if(delay>18){
  sleepTimer=setTimeout(()=>{
   sleepTimer=0
   frameID=requestAnimationFrame(frame)
  },delay)
 }else frameID=requestAnimationFrame(frame)
}
frameID=requestAnimationFrame(frame)
