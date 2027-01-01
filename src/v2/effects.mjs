import {setCaption} from './caption.mjs'
import {renderCue} from './foley.mjs'
// Emit only on state transitions, even when a pose lasts several seconds.
export class Cues {
 constructor(){
  this.held=false
  this.airborne=false
  this.kind=''
 }
 update(f,emit){
  if(!this.held&&f.hug>.88){this.held=true;emit('catch')}
  if(f.hug<.25)this.held=false
  if(!this.airborne&&f.air>0)emit('jump')
  this.airborne=f.air>0
  if(f.fx.kind!==this.kind){
   this.kind=f.fx.kind
   if(this.kind)emit(this.kind)
  }
 }
}

export function soundSwitch(button){
 let ctx,master,enabled=false
 const samples=new Map()
 function play(kind){
  if(!enabled||ctx.state!=='running'||document.hidden)return
  if(!samples.has(kind)){
   const data=renderCue(kind,ctx.sampleRate)
   const buffer=ctx.createBuffer(1,data.length,ctx.sampleRate)
   buffer.copyToChannel(data,0)
   samples.set(kind,buffer)
  }
  const source=ctx.createBufferSource()
  source.buffer=samples.get(kind)
  source.connect(master)
  source.start()
 }
 button.onclick=async()=>{
  try{
   if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain()
    master.connect(ctx.destination)
   }
   if(!enabled)await ctx.resume()
   enabled=!enabled
   master.gain.setTargetAtTime(+enabled,ctx.currentTime,.008)
   button.setAttribute('aria-pressed',enabled)
   setCaption(button,enabled?'音效开':'音效关')
   if(enabled)play('catch')
  }catch{
   button.disabled=true
   setCaption(button,'音效不可用')
  }
 }
 return play
}

// Sample by distance so slow movement and high refresh rates do not pile
// more light onto the same point. A jump across the page starts a new path.
const lifetime=.65
const maxSamples=36
const trailWidth=.5
export class LightPath {
 constructor(){this.reset()}
 reset(){
  this.points=[]
  this.x=this.y=undefined
  this.carry=0
 }
 step(dt,x,y,k){
  const points=this.points
  for(const p of points)p.age+=dt
  while(points.length&&points[0].age>=lifetime)points.shift()
  const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy)
  const gap=Math.max(3,10*k)
  if(!Number.isFinite(d)||d>Math.max(190,420*k)){
   this.carry=0
  }else if(d>0){
   let step=gap-(this.carry%gap)
   for(;step<=d;step+=gap){
    const u=step/d
    points.push({tx:dx/d,ty:dy/d,x:this.x+dx*u,y:this.y+dy*u,age:dt*(1-u),
     speck:Math.random()<.43,offset:Math.random()-.5,size:Math.random()})
   }
   this.carry=gap-(step-d)
   if(points.length>maxSamples)points.splice(0,points.length-maxSamples)
  }
  // Fade by distance as well as time so a fast swipe keeps a short tail.
  for(let i=0;i<points.length;i++){
   points[i].fadeProgress=Math.max(points[i].age/lifetime,(points.length-1-i)/maxSamples)
  }
  this.x=x;this.y=y
 }
}

function glowBrush(night){
 const stamp=document.createElement('canvas')
 stamp.width=stamp.height=160
 const ctx=stamp.getContext('2d')
 const g=ctx.createRadialGradient(80,80,0,80,80,80)
 const stops=night?['#fffbd9','#ffe49eba','#ffad7555','#ff95c51a','#ff99c000']:
  ['#fffefa','#fff6baba','#ffc04d68','#ff936424','#ff936400']
 const radii=[0,.22,.47,.73,1]
 radii.forEach((r,i)=>g.addColorStop(r,stops[i]))
 ctx.fillStyle=g
 ctx.fillRect(0,0,160,160)
 return stamp
}

export function stardust(canvas,tile){
 const c=canvas.getContext('2d'),path=new LightPath(),bursts=[]
 const brushes=[glowBrush(false),glowBrush(true)]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function glint(x,y,r,alpha){
  c.globalAlpha=alpha
  c.beginPath()
  c.moveTo(x,y-r)
  for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])c.quadraticCurveTo(x,y,x+a*r*.76,y+b*r)
  c.fill()
 }
 let width,height,painted=false
 return (dt,x,y,k,burst,night)=>{
  const scale=tile?1:canvas.width/innerWidth
  c.setTransform(scale,0,0,scale,0,0)
  if(painted)c.clearRect(0,0,innerWidth,innerHeight)
  painted=false
  if(reduced.matches||width!==canvas.width||height!==canvas.height){
   path.reset();bursts.length=0
   width=canvas.width;height=canvas.height
   if(reduced.matches)return
  }
  path.step(dt,x,y,k)
  if(burst)bursts.push({x,y,age:0})
  if(!path.points.length&&!bursts.length){
   if(tile&&canvas.width>1){
    canvas.width=canvas.height=1
    width=height=1
   }
   return
  }
  let left=0,top=0
  if(tile){
   const bounds=tile(path.points,bursts,k,innerWidth,innerHeight)
   if(bounds.width>canvas.width)canvas.width=width=bounds.width
   if(bounds.height>canvas.height)canvas.height=height=bounds.height
   left=bounds.l;top=bounds.t
   canvas.style.transform='translate3d('+left+'px,'+top+'px,0)'
  }
  painted=true
  const stamp=brushes[+night]
  c.shadowBlur=0
  c.globalCompositeOperation=night?'lighter':'source-over'
  for(const p of path.points){
   const u=p.fadeProgress,fade=1-u*u*(3-2*u)
   const r=k*(88+32*Math.sin(Math.PI*u))
   c.globalAlpha=fade*(night ? .12 : .19)
   // Preserve the length of the glow along the path at every heading.
   c.setTransform(scale*p.tx,scale*p.ty,-scale*p.ty*trailWidth,scale*p.tx*trailWidth,
    scale*p.x-left,scale*(p.y+18*k*u*u)-top)
   c.drawImage(stamp,-r,-r,2*r,2*r)
  }
  c.setTransform(scale,0,0,scale,-left,-top)
  c.globalCompositeOperation='source-over'
  for(const b of bursts){
   b.age+=dt
   const u=Math.min(1,b.age/.74),r=k*(80+132*(1-(1-u)**3))
   c.globalAlpha=.84*(1-u)
   c.drawImage(stamp,b.x-r,b.y-r,2*r,2*r)
  }
  c.shadowColor=night?'#ffc057':'#ffa532'
  c.shadowBlur=5*scale
  c.fillStyle=night?'#fffde5':'#fffef3'
  for(const p of path.points){
   if(!p.speck)continue
   const u=p.fadeProgress
   const offset=k*p.offset*155*trailWidth
   glint(p.x-p.ty*offset,p.y+p.tx*offset+18*k*u*u,
    k*(6+13*p.size)*(1-u*.65),Math.sin(Math.PI*u)**.65)
  }
  for(const b of bursts){
   const u=Math.min(1,b.age/.74)
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6+u*.18,r=k*(43+(i%2?85:120)*(1-(1-u)**3))
    glint(b.x+r*Math.cos(a),b.y+r*Math.sin(a),k*(i%2?12:20)*(1-u),1-u*u)
   }
  }
  while(bursts.length&&bursts[0].age>=.74)bursts.shift()
 }
}
