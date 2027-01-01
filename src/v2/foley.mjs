// Short, mono sound effects. Render once per device sample rate and cache
// the resulting buffers so gestures never allocate a graph of oscillators.
export const lengths={jump:.45,land:.34,catch:1.32,pet:.86,dizzy:1.04,toss:1.3}
const {PI,sin,cos,exp,min,max}=Math
const tau=2*PI
export function renderCue(kind,rate){
 const out=new Float32Array(Math.ceil(lengths[kind]*rate))
 let seed=137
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
 // Two-pole resonator driven by deterministic noise for fabric and air.
 function brush(start,len,attack,level,hz,band){
  let a=0,b=0
  const r=exp(-PI*band/rate),scale=Math.sqrt(1-r*r)
  layer(start,len,attack,len*.29,level,t=>{
   const noise=2*(seed=seed*16807%2147483647)/2147483647-1
   const angle=tau*hz(t)/rate
   const next=r*(a*cos(angle)-b*sin(angle))+noise*scale
   b=r*(a*sin(angle)+b*cos(angle))
   a=next
   return b
  })
 }
 function glass(start,hz,volume,tail){
  // A slightly split resonance beats gently as the glass ring fades.
  for(const [ratio,gain,life,delay] of [[1,1,1,0],[1.003,.34,.8,.007],[2.36,.26,.46,.002],[3.81,.085,.24,.004]]){
   tone(start+delay,tail,.012,tail*.22*life,volume*gain,()=>hz*ratio)
  }
 }
 switch(kind){
  case 'jump':
   brush(0,.33,.045,.054,t=>480+2250*t,430)
   tone(.014,.36,.025,.082,.087,t=>360+260*(1-exp(-t*15)))
   tone(.018,.24,.02,.048,.027,t=>730+450*(1-exp(-t*15)))
   break
  case 'land':
   brush(0,.27,.008,.093,t=>540-920*t,320)
   brush(.034,.28,.03,.039,()=>1360,750)
   tone(0,.25,.007,.043,.147,t=>126+103*exp(-t*38))
   break
  case 'catch':
   brush(0,.25,.024,.035,()=>920,620)
   glass(.008,892,.082,1.28)
   break
  case 'pet':
   for(const at of [0,.32]){
    brush(at,.48,.115,.088,t=>840+310*sin(t*8),520)
    brush(at,.44,.12,.037,t=>1870-1150*t,760)
    tone(at,.5,.11,.15,.047,t=>315+38*sin(t*8))
   }
   break
  case 'dizzy':
   for(const at of [0,.27,.53]){
    const f=690-465*at
    tone(at,.46,.028,.095,.065,t=>f*(1+.12*cos(19*t)-.48*t))
    brush(at,.41,.048,.044,t=>f*1.6+220*sin(18*t),390)
   }
   break
  case 'toss':
   brush(0,.63,.08,.073,t=>540+1480*sin(4.7*t),510)
   glass(.065,1183,.049,.67)
   brush(.59,.41,.13,.047,t=>1520-2200*t,600)
   glass(.925,892,.046,.36)
   break
 }
 return out
}
