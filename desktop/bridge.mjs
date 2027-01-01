// Coordinates arrive in AppKit points converted to CSS pixels by the host.
export function connect({sample,target,size,getPet,sound,dust,reset}){
 let initialized=false,side=1,enabled=false,start=null
 let offset=0,px=0,py=0
 const config={trail:true,paused:false,step(dt){
  if(!initialized)return
  const space=+size.value*.85
  const remaining=side*space-offset
  offset+=Math.abs(remaining)<.5?remaining:remaining*(1-Math.exp(-14*dt))
  const goalX=Math.max(space,Math.min(innerWidth-space,px+offset))
  const goalY=Math.max(size.value*.65,Math.min(innerHeight-size.value*.4,py+size.value*.16))
  sample(goalX,goalY,performance.now()/1000)
 }}
 window.atashi={
  configure(height,trail,audio,paused){
   size.value=height
   if(!trail)dust.width=dust.width
   config.trail=trail
   config.paused=paused
   if(enabled!==audio){enabled=audio;sound.click()}
   if(paused){start=null;target.drag=false;initialized=false}
  },
  move(x,y,down,newScreen){
   const pet=getPet(),height=+size.value
   const space=height*.85
   px=x;py=y
   if(x>innerWidth-Math.min(innerWidth*.32,2*space))side=-1
   if(x<Math.min(innerWidth*.32,2*space))side=1
   const goalX=Math.max(space,Math.min(innerWidth-space,x+side*space))
   const goalY=Math.max(height*.65,Math.min(innerHeight-height*.4,y+height*.16))
   if(!initialized||newScreen){
    reset()
    start=null
    target.drag=false
    offset=side*space
    pet.x=goalX;pet.y=goalY-48*height/340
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
   return {x,y,hug,air,kind:fx.kind,drag:target.drag,trail:config.trail,
    size:+size.value,paused:config.paused,frames:config.frames||0}
  }
 }
 return config
}
