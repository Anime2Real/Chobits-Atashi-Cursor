const {sin,cos,PI,min,max}=Math
const smooth=x=>x*x*(3-2*x)
const unit=x=>max(0,min(1,x))

// Cycle distance is in model units. The faster gait spends less time in
// contact, keeping the planted foot within reach even at the speed cap.
export function stride(speed){
 const jog=smooth(unit((speed-130)/250))
 return 54+speed*.20+38*jog
}
function stanceShare(speed){
 return .63-.16*smooth(unit((speed-130)/300))-.15*smooth(unit((speed-430)/550))
}
export function footPose(phase,side,speed){
 const cycle=stride(speed),run=smooth(unit((speed-110)/820))
 const stance=stanceShare(speed)
 const u=(phase/(2*PI)+(side===1?0:.5))%1
 const half=cycle*stance*.5
 if(u<stance)return {z:half-cycle*u,lift:0,contact:true}
 const v=(u-stance)/(1-stance)
 // Cubic Hermite with the same backward velocity at toe-off and landing.
 const z=half*(2*smooth(v)-1)-cycle*(1-stance)*v*(1-v)*(1-2*v)
 return {z,lift:(13+17*run)*sin(PI*v)**2,contact:false}
}
export function gait(f){
 const {phase,air,speed,flight}=f
 const ground=(1-air)*(1-flight.glide)
 const drive=smooth(unit(speed/36))*ground
 const fast=smooth(unit(speed/970))
 const plant=f.pivot*(1-air)
 const feet=[-1,1].map(s=>{
  const step=footPose(phase,s,speed)
  const support=s===f.support
  step.z*=1-plant*(support ? .9 : .6)
  step.lift*=1-plant
  step.turnLift=support?0:12*plant
  return step
 })
 const pulse=cos(2*phase-2*PI*stanceShare(speed))
 const bounce=drive*(1-plant)*((2+fast*6)*(1-pulse)-2)-9*f.brake-5*plant-f.crouch-16*flight.pitch
 return {feet,drive,bounce,lean:(.15*fast+.04*f.push+.085*f.brake)*(1-flight.glide)+.003*f.crouch+
  .39*flight.glide+.28*flight.pitch,
  roll:drive*.032*sin(phase)-.105*f.bank*(1-air), swing:drive*(feet[1].z-feet[0].z)/112}
}

// A damped hem follows the torso with a delay. Only the bottom rings
// receive the full displacement, leaving the neckline attached.
export class Hem {
 constructor(){
  this.offset=[0,0,0]
  this.velocity=[0,0,0]
  this.air=0
 }
 step(f,dt){
  const height=f.air+f.flight.height/92
  const vertical=(height-this.air)/dt
  this.air=height
  const run=unit(f.speed/1000)
  const target=[-12*f.bank,5*run+f.crouch*.35-1.3*vertical,
   -10*run-9*f.push+10*f.brake]
  for(let i=0;i<3;i++){
   this.velocity[i]+=dt*(240*(target[i]-this.offset[i])-21*this.velocity[i])
   this.offset[i]+=dt*this.velocity[i]
  }
  return this.offset
 }
}

// Each loft ring has its depth extrema at 0 and 180 degrees. After foot
// pitch, one of those two points is always the lowest point of that ring.
export function soleOffset(geometry,pitch,pivotZ){
 const a=geometry.attributes.position,c=cos(pitch),s=sin(pitch)
 let low=Infinity
 for(let i=0;i<a.count;i+=48){
  low=min(low,(a.getY(i)-1)*c-(a.getZ(i)-pivotZ)*s)
 }
 return -low
}
