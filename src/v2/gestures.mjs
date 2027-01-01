const {abs,min,max,sin,PI}=Math
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}

// Confirm a reversal only after leaving the extremum by several pixels.
// Measure complete strokes, independent of the mouse sample rate.
export class Gestures {
 constructor(){
  this.reset()
 }
 reset(){
  this.peak=null
  this.dir=0
  this.strokes=[]
  this.until=0
 }
 sample(x,y,t){
  if(t<this.until)return
  const p={x,y,t}
  if(!this.peak||t-this.last>.35){
   this.peak=this.start=p
   this.dir=0
   this.strokes=[]
  }
  this.last=t
  const dx=x-this.peak.x
  if(!this.dir){
   if(abs(dx)<9)return
   this.dir=Math.sign(dx)
  }
  if(dx*this.dir>=0){this.peak=p;return}
  if(abs(dx)<9)return
  const a=this.start,b=this.peak
  this.start=b
  this.peak=p
  this.dir=-this.dir
  const distance=abs(b.x-a.x),duration=b.t-a.t
  if(distance<24||duration<=0||duration>.62||abs(b.y-a.y)>distance*.6){
   this.strokes=[]
   return
  }
  this.strokes.push({distance,duration})
  if(this.strokes.length<4)return
  const speed=this.strokes.map(s=>s.distance/s.duration).sort((a,b)=>a-b)
  const dizzy=(speed[1]+speed[2])/2>850
  this.reset()
  this.until=t+(dizzy?3:2)
  return dizzy?'dizzy':'pet'
 }
}

export class Reaction {
 constructor(){
  this.kind=''
  this.age=this.pet=this.dizzy=this.reach=this.toss=this.spin=0
 }
 start(kind,dir=1){
  this.kind=kind
  this.direction=dir
  this.age=0
 }
 step(dt,drag){
  this.age+=dt
  const duration=this.kind==='dizzy'?2.35:this.kind==='pet'?1.55:1
  const u=min(1,this.age/duration)
  const envelope=smooth(this.age/.24)*smooth((duration-this.age)/.42)
  this.pet=this.kind==='pet'?envelope:0
  this.dizzy=this.kind==='dizzy'?envelope:0
  this.toss=this.kind==='toss'?4*u*(1-u):0
  this.spin=this.kind==='toss'?this.direction*2*PI*smooth(u):0
  this.reach+=(Number(!!drag)-this.reach)*(1-Math.exp(-14*dt))
  if(u===1)this.kind=''
 }
}

// Feed the same stroke recognizer used for live pointer movement.
export function demo(t,w,h){
 const slow=t<2.94,fast=t>=4.1&&t<5.43,drag=t>=8.1&&t<10.2
 const x=slow?min(55,w*.12)*sin(PI*3.4*t):
  fast?min(136,w*.30)*sin(PI*6.4*(t-4.1)):
  t>=5.43&&t<8.1?min(136,w*.30)*min(1,(8.1-t)*3):drag?w*.32*sin(PI*(t-8.1)/1.05):0
 return {x:w/2+x,y:h*.47+(drag?36*sin(PI*(t-8.1)):0),drag}
}
