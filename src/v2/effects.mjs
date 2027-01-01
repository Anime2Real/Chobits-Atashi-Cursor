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
  if(!this.airborne&&f.air>0){this.airborne=true;emit('jump')}
  if(this.airborne&&f.air===0){this.airborne=false;emit('land')}
  if(f.fx.kind!==this.kind){
   this.kind=f.fx.kind
   if(this.kind)emit(this.kind)
  }
 }
}

// Short, non-musical synthesized effects keep the standalone page offline.
const sounds={
 jump:[310,920,.16],land:[185,62,.1],catch:[1450,960,.24],
 pet:[470,690,.28],dizzy:[540,155,.43],toss:[600,1550,.23]
}
export function soundSwitch(button){
 let ctx,master,enabled=false
 function play(kind){
  if(!enabled||ctx.state!=='running'||document.hidden)return
  const [from,to,length]=sounds[kind],t=ctx.currentTime
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.frequency.setValueAtTime(from,t)
  osc.frequency.exponentialRampToValueAtTime(to,t+length)
  if(kind==='dizzy'||kind==='pet'){
   for(let i=0;i<16;i++)osc.detune.linearRampToValueAtTime(Math.sin(i*1.5)*190,t+i*length/16)
  }
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(.095,t+.009)
  gain.gain.exponentialRampToValueAtTime(.0001,t+length)
  osc.connect(gain).connect(master)
  osc.start(t);osc.stop(t+length)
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
   button.textContent=enabled?'音效开':'音效关'
   if(enabled)play('catch')
  }catch{
   button.disabled=true
   button.textContent='音效不可用'
  }
 }
 return play
}

export function stardust(canvas){
 const c=canvas.getContext('2d'),pool=[]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let lastX,lastY
 function add(x,y,r,dx,dy,life){
  if(pool.length>=90)pool.shift()
  pool.push({x,y,r,dx,dy,life,t:0})
 }
 return (dt,x,y,k,burst,night)=>{
  const scale=canvas.width/innerWidth
  c.setTransform(scale,0,0,scale,0,0)
  c.clearRect(0,0,innerWidth,innerHeight)
  if(reduced.matches){pool.length=0;lastX=undefined;return}
  const d=Math.hypot(x-lastX,y-lastY)
  if(d>=12&&d<180){
   const count=Math.min(7,Math.floor(d/12))
   for(let i=0;i<count;i++){
    const u=i/count
    add(lastX+(x-lastX)*u,lastY+(y-lastY)*u,k*(4+9*Math.random()),(Math.random()-.5)*50,18+Math.random()*26,.36+Math.random()*.33)
   }
  }
  if(!(d<12)){lastX=x;lastY=y}
  if(burst)for(let i=0;i<14;i++){
   const a=i*Math.PI/7,v=k*(72+Math.random()*94)
   add(x+Math.cos(a)*44*k,y+Math.sin(a)*44*k,k*(8+Math.random()*10),v*Math.cos(a),v*Math.sin(a),.65)
  }
  c.fillStyle=night?'#fff6b8':'#fff9dc'
  c.shadowColor=night?'#ffce69':'#ffac31'
  c.shadowBlur=6*scale
  for(let i=pool.length-1;i>=0;i--){
   const p=pool[i]
   p.t+=dt
   if(p.t>=p.life){pool.splice(i,1);continue}
   p.x+=dt*p.dx;p.y+=dt*p.dy
   const u=p.t/p.life,r=p.r*(1-u)
   c.globalAlpha=1-u*u
   c.beginPath()
   for(let j=0;j<8;j++){
    const a=j*Math.PI/4+u*.8,l=j%2?r*.24:r
    c.lineTo(p.x+l*Math.cos(a),p.y+l*Math.sin(a)*1.35)
   }
   c.closePath();c.fill()
  }
 }
}
