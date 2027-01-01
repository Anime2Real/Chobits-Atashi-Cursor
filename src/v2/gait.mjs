const {sin,cos,PI,min,max}=Math
const smooth=x=>x*x*(3-2*x)
const unit=x=>max(0,min(1,x))

// Cycle distance is in model units. The faster gait spends less time in
// contact, keeping the planted foot within reach even at the speed cap.
export function stride(speed){
 return 92+speed*.20
}
export function footPose(phase,side,speed){
 const cycle=stride(speed),run=smooth(unit((speed-110)/820))
 const stance=.59-.27*run
 const u=(phase/(2*PI)+(side===1?0:.5))%1
 const half=cycle*stance*.5
 if(u<stance)return {z:half-cycle*u,lift:0,contact:true}
 const v=(u-stance)/(1-stance)
 // Cubic Hermite with the same backward velocity at toe-off and landing.
 const z=half*(2*smooth(v)-1)-cycle*(1-stance)*v*(1-v)*(1-2*v)
 return {z,lift:(13+17*run)*sin(PI*v)**2,contact:false}
}
export function gait(f){
 const {phase,air,speed,turn}=f
 const drive=unit(speed/125)*(1-air)
 const fast=unit(speed/850)
 const feet=[-1,1].map(s=>footPose(phase,s,speed))
 const pulse=cos(2*phase-2*PI*(.59-.27*smooth(unit((speed-110)/820))))
 const bounce=drive*((2+fast*6)*(1-pulse)-2)-4*f.brake
 return {feet,drive,bounce,lean:.15*fast+.04*f.push-.09*f.brake,
  roll:drive*.032*sin(phase)-turn*.006, swing:drive*(feet[1].z-feet[0].z)/112}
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
