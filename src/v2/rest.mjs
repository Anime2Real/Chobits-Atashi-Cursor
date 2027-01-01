const {sin,min,max}=Math
function ease(x){
 x=max(0,min(1,x))
 return x*x*(3-2*x)
}
const approach=(x,target,rate,dt)=>x+(target-x)*(1-Math.exp(-rate*dt))

// Only the pauses are shortened in the preview. Poses, blinks and
// transitions use real seconds, even when the idle clock is accelerated.
export class Rest {
 constructor(){
  this.elapsed=this.seat=this.sleep=this.look=this.play=this.smile=0
  this.blink=this.breath=this.rock=this.lids=this.nod=0
  this.nextBlink=2.4
 }
 get sit(){return ease(this.seat)}
 step(dt,holding,preview,dizzy=false){
  this.elapsed=holding?this.elapsed+dt:0
  const t=this.elapsed
  const [lookAt,sitAt,playAt,sleepAt]=preview?[1,2.3,3.4,6.1]:[3,8,15,30]
  this.seat=min(1,max(0,this.seat+dt*(dizzy?1/.45:t>=sitAt?1/.78:-1/.39)))
  this.sleep=approach(this.sleep,+(t>=sleepAt),holding?2.6:10,dt)
  this.play=approach(this.play,+(t>=playAt&&t<sleepAt-.35),holding?4:13,dt)
  this.look=approach(this.look,+(t>=lookAt&&t<sitAt+.35),holding?4:12,dt)
  this.smile=approach(this.smile,+(t>.08&&t<.46),14,dt)
  this.breath+=dt*(2.6-1.18*this.sleep)
  this.rock+=dt*3.9
  this.nextBlink-=dt
  if(this.nextBlink<-.2)this.nextBlink=2.1+Math.random()*2.6
  this.blink=ease(-this.nextBlink/.075)*ease((this.nextBlink+.2)/.09)
  this.lids=max(this.blink,ease(this.smile),ease(this.sleep))
  this.nod=.18*this.look+.13*this.sleep+.055*this.play*(1+sin(this.rock))
 }
}
