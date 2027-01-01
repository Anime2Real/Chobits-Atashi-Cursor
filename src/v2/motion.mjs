import {Reaction} from './gestures.mjs'
import {Expression} from './expression.mjs'
import {Flight} from './flight.mjs'
import {Rest} from './rest.mjs'
import {stride} from './gait.mjs'
const {sin,cos,atan2,exp,hypot,PI}=Math
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
export const wrap=a=>atan2(sin(a),cos(a))
const damp=(a,b,k,dt)=>a+(b-a)*(1-exp(-k*dt))
export class Follower {
 constructor(x,y){
  this.rest=new Rest()
  this.fx=new Reaction()
  this.flight=new Flight()
  this.expression=new Expression()
  Object.assign(this,{x,y,yaw:0,turn:0,run:0,phase:0,speed:0,push:0,brake:0,lift:0,wind:0,hug:0,wait:1,air:0,jump:1,queued:false,crouch:0,pivot:0,support:1,bank:0})
 }
 requestJump(){
  if(this.rest.seat>0)this.pendingJump=true
  else if(this.jump>=.9)this.jump=0
  else this.queued=true
 }
 step(dt,star,k,w,h){
  const {fx,flight:motion}=this
  fx.step(dt,star.drag)
  const reacting=fx.kind==='pet'||fx.kind==='dizzy'
  const dx=star.x-this.x,dy=star.y-this.y,dist=hypot(dx,dy)
  const moving=star.drag||star.idle<.38&&!(this.hug>.9&&hypot(dx,dy-48*k)<8*k)
  if(this.pendingJump&&this.rest.seat===0){
   this.pendingJump=false
   this.jump=0
  }
  this.jump+=dt
  if(this.jump>=.9&&this.queued){
   this.jump-=.9
   this.queued=false
  }
  const jumpPhase=clamp((this.jump-.1)/.56,0,1)
  this.air=4*jumpPhase*(1-jumpPhase)
  // Load the legs before launch, then absorb the landing more quickly
  // than the body returns to its resting height.
  const land=this.jump-.66
  this.crouch=this.jump<.1?10*sin(PI*this.jump/.1)**2:
   land<0?0:land<.06?14*ease(land/.06):14*(1-ease((land-.06)/.18))
  // Maintain a radial following distance. Changing direction never changes
  // position directly, even when the pointer crosses the character.
  // At the screen edges the pointer itself can be out of reach.
  // Start closing the gap relative to the nearest valid standing point.
  const goalX=clamp(star.x,100*k,w-100*k)
  const reachable=hypot(goalX-this.x,clamp(star.y,172*k,h-173*k)-this.y)
  if(moving||reachable>k*310)this.wait=0
  else this.wait+=dt
  const close=ease(this.wait/.42)
  const gap=(1-close)*k*214
  const goalY=clamp(star.y-48*k*close,172*k,h-173*k)
  const ex=goalX-this.x,ey=goalY-this.y
  const err=hypot(ex,ey)
  const turnHome=reacting||!moving&&this.wait>.18
  let wanted=turnHome?0:this.yaw
  if(!turnHome&&dist>k*45)wanted=atan2(dx,dy/.78)
  let diff=wrap(wanted-this.yaw)
  // For a near reversal prefer to show the face, not the back of the hood.
  if(Math.abs(diff)>2.65&&Math.abs(sin(wanted))>.85&&cos(this.yaw+diff/2)<0)
   diff-=Math.sign(diff)*2*PI
  const ready=1-ease(this.rest.seat/.55)
  const rotation=ready*clamp(diff*(1-exp(-16*dt)),-11*dt,11*dt)
  this.yaw=wrap(this.yaw+rotation)
  this.turn=damp(this.turn,rotation/dt,13,dt)
  const pivot=turnHome?0:ease((Math.abs(diff)-.48)/1.1)
  if(pivot>.5&&this.pivot<.1)this.support=this.phase<PI?1:-1
  this.pivot=damp(this.pivot,pivot,pivot>this.pivot?30:12,dt)
  this.bank=damp(this.bank,clamp(this.turn/10,-1,1)*Math.min(1,this.speed/320+.55*pivot),16,dt)
  const forward=turnHome?1:ease((cos(diff)+.2)/1.2)
  const travel=reacting?0:ready*Math.min(1350*k*dt,Math.max(0,err-gap)*(1-exp(-8*dt))*forward)
  if(err>0){this.x+=travel*ex/err;this.y+=travel*ey/err}
  const velocity=travel/(k*dt)
  this.run=damp(this.run,Math.min(1,velocity/480+Math.abs(this.turn)*.022),13,dt)
  this.push=clamp((velocity-this.speed)/650,-1,1)
  this.brake=damp(this.brake,Math.max(0,-this.push),15,dt)
  this.speed=damp(this.speed,velocity,16,dt)
  const pursuing=this.wait===0&&(star.idle<.14||dist>310*k)
  motion.step(dt,this,pursuing,star.drag,this.y/k-172)
  this.phase=(this.phase+2*PI*travel/(k*stride(this.speed))*(1-this.air)*(1-motion.glide))%(2*PI)
  // A short hesitation should not fold the ears back to their resting
  // shape. Drive the wind envelope only from pursuit, never the closing
  // steps that bring the star to the chest.
  const wind=pursuing?ease((this.speed-60)/560):0
  const response=wind>this.wind?10:this.wait>0?7:1.35
  this.wind=damp(this.wind,wind,response,dt)
  this.lift=damp(this.lift,this.wind,12,dt)
  const catchable=!reacting&&!star.drag&&close===1&&Math.abs(this.yaw)<.16&&this.jump>=.9&&err<10*k&&!this.pendingJump
  this.rest.step(dt,catchable&&this.hug>.85,star.preview,fx.dizzy>.5&&fx.dizzyAge>.48&&this.jump>=.9&&Math.abs(this.yaw)<.18)
  this.expression.step(dt,this.rest,fx,this.lift)
  this.hug=damp(this.hug,catchable?1:0,catchable?12:30,dt)
 }
}
