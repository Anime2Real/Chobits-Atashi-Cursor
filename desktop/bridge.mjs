// Only settled poses may slow down. Input bypasses the frame deadline.
export function desktopFPS(pet,target){
 if(target.drag||target.idle<1.5||pet.hug<.99||pet.jump<.9||pet.pendingJump||pet.fx.kind)return 60
 const {seat,sleep}=pet.rest
 if(seat>0&&seat<1)return 60
 return sleep>.999?6:sleep>.97?12:seat===1?20:30
}

// Keep the simulation and gesture recognizer in raw pointer coordinates.
// Only the rendered character and held star move aside after a catch.
export function connect({sample,target,size,getPet,sound,dust,reset,setPurple=()=>{},wake=()=>{}}){
 let initialized=false,enabled=false,start=null
 let px=0,py=0,from=0,to=0,fromY=0,toY=0,elapsed=0
 let left=false,belowLine=false,parked=false
 function clearOffset(){
  parked=false
  from=to=config.offset=fromY=toY=config.offsetY=elapsed=0
 }
 let covered=false,reportedAt=-Infinity
 const config={report(x,y,now){
  // Report the actual rendered centre, including toss, hug and return motion.
  const next=initialized&&!config.paused&&Math.hypot(px-x,py-y)<size.value*.10
  if(next===covered&&(!next||now-reportedAt<100))return
  covered=next
  reportedAt=now
  window.webkit?.messageHandlers?.starCoverage?.postMessage(covered)
 },sway:0,heave:0,clickJump:true,trail:true,paused:false,distance:48,verticalGap:24,offset:0,offsetY:0,
  step(dt){
   if(!initialized)return
   sample(px,py,performance.now()/1000)
  },
  resume(){
   // Transfer the rendered position into the follower before its next step.
   // The star can track the pointer immediately, even during a partial park.
   if((target.idle<.38||target.drag)&&(config.offset||config.offsetY)){
    const pet=getPet()
    pet.x+=config.offset
    pet.y+=config.offsetY
    clearOffset()
   }
  },
  place(dt){
   const pet=getPet(),height=Math.min(+size.value,innerHeight*.42,innerWidth*.50)
   const d=config.distance
   // A jump releases the star, but only pointer motion releases the parking spot.
   parked=target.idle>=.38&&!target.drag&&(parked||pet.hug>.85)
   let goal=0,goalY=0
   const buffer=24
   const oldX=config.offset,oldY=config.offsetY
   if(parked&&d>0){
    const margin=height*.52
    const room=innerWidth-px-d-margin
    left=px>=innerWidth/2&&room<(left?buffer:0)
    goal=left?-d:d
   }
   if(parked&&config.verticalGap>0){
    // The pointer marks the text line. Leave space for the feet and shadow
    // above it, or for the hood below it when near the menu bar.
    const gap=Math.min(config.verticalGap,Math.max(py-height-40,innerHeight-py-height,0))
    const above=py-height/2-gap
    const below=py+height/2+gap
    belowLine=below+height/2<=innerHeight&&above<height/2+40+(belowLine?buffer:0)
    const center=belowLine?below:above
    // Use the settled anchor, not the animated position, to avoid restarting
    // the ease on every frame while the follower finishes closing the gap.
    const anchor=Math.max(height*172/340,Math.min(innerHeight-height*173/340,py-height*48/340))
    goalY=center-anchor
   }
   if(goal!==to||goalY!==toY){
    from=config.offset
    fromY=config.offsetY
    to=goal
    toY=goalY
    elapsed=0
   }
   elapsed+=dt
   const u=Math.min(1,elapsed/(to===0&&toY===0 ? .12 : .32))
   const ease=u*u*(3-2*u)
   config.offset=from+(to-from)*ease
   config.offsetY=fromY+(toY-fromY)*ease
   // Filter parking velocity so the pose relaxes after the base stops.
   const follow=1-Math.exp(-dt*17)
   const drive=delta=>Math.tanh(delta/(height*Math.max(dt,.001)*2))
   config.sway+=(drive(config.offset-oldX)-config.sway)*follow
   config.heave+=(drive(oldY-config.offsetY)-config.heave)*follow
   return config.offset
  }
 }
 window.atashi={
  configure(height,trail,audio,paused,distance=48,verticalGap=distance===0?0:24,clickJump=true,purple=false){
   config.purple=purple
   setPurple(purple)
   config.clickJump=clickJump
   size.value=height
   config.distance=distance
   config.verticalGap=verticalGap
   if(!trail)dust.width=dust.width
   config.trail=trail
   config.paused=paused
   wake()
   if(enabled!==audio){enabled=audio;sound.click()}
   if(paused){start=null;target.drag=false;initialized=false}
  },
  move(x,y,down,newScreen){
   wake()
   const pet=getPet()
   px=x;py=y
   if(!initialized||newScreen){
    reset()
    start=null
    target.drag=false
    clearOffset()
    left=belowLine=false
    config.sway=config.heave=0
    pet.x=x;pet.y=y-48*size.value/340
    initialized=true
   }
   if(down&&!start){
    reset()
    pet.fx.stop()
    start={x,y}
   }
   if(start&&Math.hypot(x-start.x,y-start.y)>7)target.drag=true
   if(!down&&start){
    if(!target.drag&&config.clickJump)pet.requestJump()
    target.drag=false
    start=null
   }
  },
  action(name,direction=1){
   if(name==='wheel'&&(config.paused||target.drag||start||!initialized||getPet().fx.kind))return
   if(name==='wheel')name='toss'
   wake()
   const pet=getPet()
   if(name==='jump')pet.requestJump()
   else pet.fx.start(name,direction)
  },
  inspect(){
   const {x,y,hug,air,fx}=getPet()
   return {x:x+config.offset,y:y+config.offsetY,hug,air,kind:fx.kind,drag:target.drag,trail:config.trail,
    purple:config.purple,clickJump:config.clickJump,offset:config.offset,distance:config.distance,verticalGap:config.verticalGap,size:+size.value,paused:config.paused,frames:config.frames||0}
  }
 }
 return config
}
