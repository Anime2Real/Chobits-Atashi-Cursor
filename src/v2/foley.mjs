// Short, mono sound effects. Render once per device sample rate and cache
// the resulting buffers so gestures never allocate a graph of oscillators.
export const lengths={jump:.45,land:.34,catch:1.32,pet:.86,dizzy:1.04,toss:1.3}
const {PI,sin,cos,exp,min,max}=Math
const tau=2*PI
export function renderCue(kind,rate){
 const out=new Float32Array(Math.ceil(lengths[kind]*rate))
 function layer(start,len,attack,decay,level,source){
  const offset=Math.round(start*rate)
  for(let i=0;i<min(out.length-offset,len*rate);i++){
   const t=i/rate
   const fade=sin(PI*.5*min(1,t/attack,max(0,len-t)/.045))
   out[offset+i]+=source(t)*level*fade*fade*exp(-t/decay)
  }
 }
 // Integrate pitch for continuous phase even during an irregular wobble.
 function tone(start,len,attack,decay,level,hz){
  let phase=0
  layer(start,len,attack,decay,level,t=>{
   phase+=tau*hz(t)/rate
   return sin(phase)
  })
 }
 function glass(start,hz,volume,tail){
  // One soft overtone fades before the main resonance.
  for(const [ratio,gain,life,delay] of [[1,1,1,0],[2.16,.13,.42,.006]]){
   tone(start+delay,tail,.016,tail*.24*life,volume*gain,()=>hz*ratio)
  }
 }
 switch(kind){
  case 'jump':
   tone(.014,.36,.025,.082,.087,t=>360+260*(1-exp(-t*15)))
   tone(.018,.24,.02,.048,.014,t=>720+520*(1-exp(-t*15)))
   break
  case 'land':
   tone(.008,.23,.015,.058,.028,t=>302+102*exp(-t*30))
   tone(0,.25,.012,.054,.132,t=>126+103*exp(-t*38))
   break
  case 'catch':
   glass(.008,810,.087,1.28)
   break
  case 'pet':
   for(const at of [0,.32]){
    tone(at,.5,.085,.18,.085,t=>315+38*sin(t*8))
   }
   break
  case 'dizzy':
   for(const at of [0,.27,.53]){
    const f=690-465*at
    tone(at,.46,.028,.095,.07,t=>f*(1+.08*cos(19*t)-.48*t))
   }
   break
  case 'toss':
   glass(.012,1020,.063,.67)
   glass(.925,810,.057,.36)
   break
 }
 return out
}
