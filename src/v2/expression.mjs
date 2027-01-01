// Expression is additive: it never owns pointer tracking, gait or gesture time.
const {sin,PI,exp,max}=Math
const listenAt=4.2
function pulse(t,width){
 return t>0&&t<width?sin(PI*t/width)**2:0
}
export class Expression {
 constructor(){
  this.lead=1
  this.elapsed=this.tilt=this.left=this.right=this.joy=this.lids=0
 }
 step(dt,rest,fx,lift){
  const {elapsed,sleep,smile}=rest
  // Alternate only after a sustained catch. Pointer jitter isn't a new listen.
  if(!elapsed&&this.elapsed>listenAt)this.lead*=-1
  this.elapsed=elapsed
  const t=elapsed%6.4-listenAt
  const free=(1-sleep)*(1-lift)*(1-max(fx.pet,fx.dizzy,fx.reach,fx.toss))
  const approach=1-exp(-21*dt)
  const listen=free*pulse(t,.82)
  this.tilt+=(this.lead*.078*listen-this.tilt)*approach
  this.joy=max(smile,fx.pet)
  this.lids=max(rest.lids,fx.pet)*(1-fx.dizzy)
  for(const side of [-1,1]){
   const first=side===this.lead
   const twitch=pulse(t-(first ? .05 : .23),.39)*(first?1:.54)
   const perk=free*twitch+listen*(first ? .35 : -.15)
   const happy=fx.pet*(.28+.21*sin(fx.petAge*10+side*.82))
   const key=side<0?'left':'right'
   const target=perk+happy+free*.46*smile-.26*sleep
   this[key]+=(target-this[key])*approach
  }
 }
}
