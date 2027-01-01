// Keep the simulation and gesture recognizer in raw pointer coordinates.
// Only the rendered character and held star move aside after a catch.
export function connect({sample,target,size,getPet,sound,dust,reset}){
 let initialized=false,side=1,enabled=false,start=null
 let px=0,py=0,from=0,to=0,elapsed=0
 let covered=false,reportedAt=-Infinity
 const config={report(x,y,now){
  // Report the actual rendered centre, including toss, hug and return motion.
  const next=initialized&&!config.paused&&Math.hypot(px-x,py-y)<size.value*.10
  if(next===covered&&(!next||now-reportedAt<100))return
  covered=next
  reportedAt=now
  window.webkit?.messageHandlers?.starCoverage?.postMessage(covered)
 },trail:true,paused:false,distance:48,offset:0,
  step(dt){
   if(!initialized)return
   sample(px,py,performance.now()/1000)
  },
  place(dt){
   const pet=getPet(),margin=+size.value*.52
   const left=pet.x-margin,right=innerWidth-margin-pet.x
   const d=config.distance
   const held=pet.hug>.85&&target.idle>=.38&&!target.drag
   if(held){
    if(right<d&&left>right)side=-1
    if(left<d&&right>left)side=1
   }
   const goal=held?side*d:0
   if(goal!==to){
    from=config.offset
    to=goal
    elapsed=0
   }
   elapsed+=dt
   const u=Math.min(1,elapsed/(to===0 ? .12 : .32))
   config.offset=from+(to-from)*u*u*(3-2*u)
   return config.offset
  }
 }
 window.atashi={
  configure(height,trail,audio,paused,distance=48){
   size.value=height
   config.distance=distance
   if(!trail)dust.width=dust.width
   config.trail=trail
   config.paused=paused
   if(enabled!==audio){enabled=audio;sound.click()}
   if(paused){start=null;target.drag=false;initialized=false}
  },
  move(x,y,down,newScreen){
   const pet=getPet()
   px=x;py=y
   if(!initialized||newScreen){
    reset()
    start=null
    target.drag=false
    from=to=config.offset=0
    pet.x=x;pet.y=y-48*size.value/340
    initialized=true
   }
   if(down&&!start)start={x,y}
   if(start&&Math.hypot(x-start.x,y-start.y)>7)target.drag=true
   if(!down&&start){
    if(!target.drag)pet.requestJump()
    target.drag=false
    start=null
   }
  },
  action(name){
   const pet=getPet()
   if(name==='jump')pet.requestJump()
   else pet.fx.start(name)
  },
  inspect(){
   const {x,y,hug,air,fx}=getPet()
   return {x:x+config.offset,y,hug,air,kind:fx.kind,drag:target.drag,trail:config.trail,
    offset:config.offset,distance:config.distance,size:+size.value,paused:config.paused,frames:config.frames||0}
  }
 }
 return config
}
