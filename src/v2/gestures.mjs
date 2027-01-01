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

// Keep the outgoing pose and its oscillator running during a crossfade.
// The foreground name is only for input priority and one-shot cues.
class Track {
 constructor(duration){
  this.duration=duration
  this.age=duration
  this.weight=0
 }
 start(){
  this.age=0
  this.weight=1
  this.fade=0
 }
 step(dt,active){
  if(!this.weight)return 0
  this.age=min(this.duration,this.age+dt)
  if(!active){
   this.fade+=dt
   this.weight=1-smooth(this.fade/.2)
  }
  if(this.age===this.duration)this.weight=0
  return this.weight*smooth(this.age/.24)*smooth((this.duration-this.age)/.42)
 }
}

export class Reaction {
 constructor(){
  this.kind=''
  this.pet=this.dizzy=this.reach=this.toss=this.spin=0
  this.tracks={pet:new Track(1.55),dizzy:new Track(2.35),toss:new Track(1)}
  this.returnTurn=0
  this.direction=1
 }
 get petAge(){return this.tracks.pet.age}
 get dizzyAge(){return this.tracks.dizzy.age}
 start(kind,dir=1){
  const track=this.tracks[kind]
  if(!Object.hasOwn(this.tracks,kind)||track.weight)return
  this.kind=kind
  if(kind==='toss')this.direction=dir
  track.start()
 }
 stop(){this.kind=''}
 step(dt,drag){
  const {pet,dizzy,toss}=this.tracks
  this.pet=pet.step(dt,this.kind==='pet')
  this.dizzy=dizzy.step(dt,this.kind==='dizzy')
  if(toss.weight&&!toss.fade)this.returnTurn=Math.round(toss.age)
  toss.step(dt,this.kind==='toss')
  const u=toss.age
  this.toss=toss.weight*4*u*(1-u)
  // Return to the nearest whole turn when a press interrupts the arc.
  const turns=smooth(u)
  const end=this.returnTurn
  this.spin=toss.weight?this.direction*2*PI*(end+(turns-end)*toss.weight):0
  this.reach+=(Number(!!drag)-this.reach)*(1-Math.exp(-14*dt))
  if(this.kind&&!this.tracks[this.kind].weight)this.stop()
 }
}

// Feed the same stroke recognizer used for live pointer movement.
export function demo(t,w,h){
 // Make one long pass along the larger dimension, then leave the star still
 // for the entire landing. Use ordinary pursuit, even in the showcase.
 if(t>=13){
  const pos=smooth((t-13)/.45)*-.36+.72*smooth((t-14.5)/.36)-.36*smooth((t-17)/.8)
  return {x:w*(.5+(w>=h?pos:0)),y:h*(.47+(w<h?pos:0)),drag:false}
 }
 const slow=t<2.94,fast=t>=4.1&&t<5.43,drag=t>=8.1&&t<10.2
 const x=slow?min(55,w*.12)*sin(PI*3.4*t):
  fast?min(136,w*.30)*sin(PI*6.4*(t-4.1)):
  t>=5.43&&t<8.1?min(136,w*.30)*min(1,(8.1-t)*3):drag?w*.32*sin(PI*(t-8.1)/1.05):0
 return {x:w/2+x,y:h*.47+(drag?36*sin(PI*(t-8.1)):0),drag}
}
