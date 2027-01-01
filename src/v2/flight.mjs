const {exp,min,max,sin,PI}=Math
const blend=(x,target,rate,dt)=>x+(target-x)*(1-exp(-rate*dt))
function pulse(t,width){return t>0&&t<width?sin(PI*t/width)**2:0}
function ease(x){
 x=min(1,max(0,x))
 return x*x*(3-2*x)
}

export class Flight {
 constructor(){
  this.glide=this.pitch=this.sweep=this.height=0
  this.peak=this.force=0
  this.stopTime=1
 }
 step(dt,f,pursuing,drag,room){
  // Only sustained pursuit can launch. Walking back to the star, dragging
  // and explicit jumps must not arm the landing response.
  const ready=f.jump>=.9&&!f.pendingJump&&f.rest.seat===0&&!f.fx.pet&&!f.fx.dizzy
  const chase=ready&&!drag&&pursuing&&f.fx.reach<.05
  const target=chase?ease((f.speed-830)/390):0
  this.glide=blend(this.glide,target,target>this.glide?9:14,dt)
  if(!ready||drag||f.fx.reach>.05)this.peak=0
  if(chase&&f.speed>850)this.peak=max(this.peak,f.speed)
  if(this.peak&&f.speed<this.peak*.67){
   if(this.stopTime>.5){
    this.force=ease((this.peak-720)/530)
    this.stopTime=0
   }
   this.peak=0
  }
  if(this.peak)this.peak*=exp(-dt*1.3)
  this.stopTime+=dt
  const force=this.force*(1-f.fx.reach)*(1-f.air)
  this.pitch=force*(pulse(this.stopTime,.3)-.24*pulse(this.stopTime-.3,.18))
  this.sweep=force*pulse(this.stopTime-.065,.36)
  this.height=min(max(0,room),56*this.glide)*(1-f.air)
 }
}
