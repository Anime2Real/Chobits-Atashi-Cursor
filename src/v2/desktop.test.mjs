import test from 'node:test'
import assert from 'node:assert/strict'
import {viewport,fits,trailTile,localStage} from '../../desktop/viewport.mjs'
import {Follower} from './motion.mjs'
import {connect,desktopFPS} from '../../desktop/bridge.mjs'

test('desktop pointer preserves clicks, drag, edge switching and pause',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={fx:{stop(){}},hug:0,jump:0,requestJump(){this.jump++}},target={}
 const host=connect({getPet:()=>pet,target,size:{value:132},dust:{},reset(){},
  sample(x,y){if(x!==target.x||y!==target.y)Object.assign(target,{x,y,idle:0})}})
 const move=(x,down=false)=>{
  window.atashi.move(x,300,down,false)
  host.step(1/60)
 }
 move(250);move(250,true);move(251)
 assert.equal(pet.jump,1)
 move(300,true);move(420,true)
 assert(target.drag)
 move(421)
 assert(!target.drag)
 assert.equal(pet.jump,1)
 move(975)
 const x=target.x
 move(976)
 assert(Math.abs(target.x-x)<60)
 assert.equal(target.x,976)
 assert.equal(target.y,300)
 assert.equal(host.place(.5),0)
 const hold=()=>{
  pet.hug=1;target.idle=1
  pet.x=target.x
  return host.place(.4)
 }
 assert.equal(hold(),48)
 move(1100)
 assert(host.place(.05)>0)
 assert.equal(host.place(.08),0)
 assert.equal(hold(),-48)
 window.atashi.configure(132,true,false,false,0)
 assert.equal(hold(),0)
 window.atashi.configure(132,true,false,false,120)
 move(3)
 assert.equal(target.x,3)
 assert.equal(hold(),120)
 move(500)
 assert.equal(host.place(.13),0)
 assert.equal(target.x,500)
 window.atashi.configure(96,false,false,true)
 assert(host.paused&&!host.trail)
})

test('desktop reports coverage only while the rendered star is on the pointer',()=>{
 const messages=[]
 globalThis.window={webkit:{messageHandlers:{starCoverage:{postMessage:v=>messages.push(v)}}}}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const host=connect({getPet:()=>({}),target:{},size:{value:132},dust:{},reset(){},sample(){}})
 window.atashi.move(500,350,false,true)
 host.report(500,350,0)
 host.report(500,350,50)
 host.report(500,350,120)
 host.report(548,350,130)
 host.report(500,350,180)
 host.report(500,210,200)
 host.report(500,350,250)
 window.atashi.configure(132,true,false,true,0)
 host.report(500,350,260)
 assert.deepEqual(messages,[true,true,false,true,false,true,false])
})

test('desktop clears the pointer line above or below, then returns to the raw pointer',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={hug:1},target={idle:2}
 const host=connect({getPet:()=>pet,target,size:{value:132},dust:{},reset(){},sample(){}})
 for(const height of [96,112,132,184]){
  window.atashi.configure(height,true,false,false,48)
  for(const [x,y] of [[600,400],[1190,400],[600,10],[1190,10],[600,798]]){
   window.atashi.move(x,y,false,true)
   const anchor=Math.max(height*172/340,Math.min(800-height*173/340,y-height*48/340))
   const dx=host.place(.4)
   assert.equal(dx,x===1190?-48:48)
   const center=anchor+host.offsetY
   assert(y===10?center-height/2>=y+23.99:center+height/2<=y-23.99)
  }
  target.idle=0
  host.place(.13)
  assert.equal(host.offsetY,0)
  target.idle=2
  window.atashi.configure(height,true,false,false,0)
  assert.equal(host.place(.4),0)
  assert.equal(host.offsetY,0)
 }
})

test('desktop horizontal and vertical parking can be disabled independently',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={hug:1},target={idle:2}
 const host=connect({getPet:()=>pet,target,size:{value:132},dust:{},reset(){},sample(){}})
 window.atashi.move(600,400,false,true)
 for(const [dx,gap] of [[0,36],[72,36],[72,0],[0,0]]){
  window.atashi.configure(132,true,false,false,dx,gap)
  assert.equal(host.place(.4),dx)
  const expected=gap?132*48/340-66-gap:0
  assert(Math.abs(host.offsetY-expected)<.001)
 }
})

test('parking hands off the visible position without snapping, including mid-slide',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={hug:1},target={}
 const host=connect({getPet:()=>pet,target,size:{value:132},dust:{},reset(){},sample(){}})
 for(const frames of [8,25]){
  target.idle=1
  window.atashi.move(600,400,false,true)
  for(let i=0;i<frames;i++)host.place(1/60)
  assert(host.sway>0&&host.heave>0)
  const x=pet.x+host.offset,y=pet.y+host.offsetY
  target.idle=0
  host.resume()
  host.resume()
  assert.deepEqual([pet.x,pet.y,host.offset,host.offsetY],[x,y,0,0])
  for(let i=0;i<40;i++)host.place(1/60)
  assert(Math.abs(host.sway)+Math.abs(host.heave)<.001)
 }
})

test('parking keeps the fallback side until both axes have space again',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={hug:1},target={idle:2}
 const host=connect({getPet:()=>pet,target,size:{value:132},dust:{},reset(){},sample(){}})
 for(const [x,y,dx,sign] of [[1080,200,48,-1],[1085,195,-48,1],[1080,200,-48,1],[1050,225,48,-1]]){
  window.atashi.move(x,y,false,false)
  assert.equal(host.place(.4),dx)
  assert.equal(Math.sign(host.offsetY),sign)
 }
})

test('disabling click jumps keeps the explicit jump command',()=>{
 globalThis.window={}
 const pet={fx:{stop(){}},jumps:0,requestJump(){this.jumps++}}
 connect({getPet:()=>pet,target:{},size:{value:132},dust:{},reset(){},sample(){}})
 window.atashi.configure(132,true,false,false,48,24,false)
 window.atashi.move(600,400,true,true)
 window.atashi.move(600,400,false,false)
 assert.equal(pet.jumps,0)
 window.atashi.action('jump')
 assert.equal(pet.jumps,1)
})

test('desktop frame limits follow the settled pose and yield to interaction',()=>{
 const target={idle:40},pet={jump:1,hug:1,fx:{},rest:{seat:0,sleep:0}}
 const fps=()=>desktopFPS(pet,target)
 assert.equal(fps(),30)
 pet.rest.seat=.5
 assert.equal(fps(),60)
 pet.rest.seat=1
 assert.equal(fps(),20)
 pet.rest.sleep=.99
 assert.equal(fps(),12)
 pet.rest.sleep=1
 assert.equal(fps(),6)
 pet.fx.kind='toss'
 assert.equal(fps(),60)
 pet.fx.kind=''
 pet.pendingJump=true
 assert.equal(fps(),60)
 pet.pendingJump=false
 target.idle=0
 assert.equal(fps(),60)
})

test('desktop viewport preserves pixel alignment and contains held and tossed stars',()=>{
 for(const h of [96,112,132,184]){
  const k=h/340
  for(const x of [0,0.49,300.7,1400]){
   const tile=viewport(x,226.5,k)
   assert(Number.isInteger(tile.left)&&Number.isInteger(tile.top))
   assert(tile.side<500)
   for(const dx of [-134,0,134])for(const dy of [-238,0,106])
    assert(fits(tile,x+k*dx,226.5+k*dy,129*k))
   assert(!fits(tile,x+tile.side,226.5,129*k))
  }
 }
})

test('trail tiles include distant glints and bursts without clipping visible edges',()=>{
 for(const k of [96/340,184/340]){
  for(const x of [0,420,2048]){
   const dots=[{x,y:10},{x:x+80,y:210}]
   const bursts=[{x:1995,y:1300}]
   const {l,t,width,height}=trailTile(dots,bursts,k,2048,1330)
   for(const p of [...dots,...bursts]){
    const r=(p===bursts[0]?212:155)*k
    assert(l<=Math.max(0,p.x-r)&&t<=Math.max(0,p.y-r))
    assert(l+width>=Math.min(2048,p.x+r)&&t+height>=Math.min(1330,p.y+r))
   }
  }
 }
})

test('distant stars and the in-hand sprite alternate without reallocating the stage',t=>{
 const free={style:{},width:256,height:256}
 const star={visible:true,material:{map:{image:free},opacity:1,rotation:0},position:{x:0,y:0},scale:{x:40}}
 const camera={updateProjectionMatrix(){}}
 const sizes=[]
 const renderer={domElement:{style:{}},setSize(...args){sizes.push(args)}}
 const original=globalThis.document
 globalThis.document={body:{append(node){assert.equal(node,free)}}}
 t.after(()=>{globalThis.document=original})
 const draw=localStage(renderer,camera,star)
 draw(2048,1330,0,0,96/340)
 assert(star.visible)
 star.position.x=850
 draw(2048,1330,3,1,96/340)
 assert(!star.visible)
 assert.equal(free.style.display,'block')
 assert.match(free.style.transform,/1746px,537px/)
 draw(2048,1330,850,0,96/340)
 assert(star.visible)
 assert.equal(free.style.display,'none')
 assert.deepEqual(sizes,[[260,260]])
 draw(1280,720,0,0,184/340)
 assert.equal(sizes.length,2)
 assert.equal(camera.right-camera.left,sizes[1][0])
})

test('wheel wakes the pet and tosses in either direction without interrupting gestures',()=>{
 globalThis.window={}
 const events=[]
 const pet={fx:{kind:'',stop(){this.kind=''},start(kind,dir){this.kind=kind;events.push([kind,dir])}}}
 const target={}
 connect({getPet:()=>pet,target,size:{value:112},dust:{},reset(){},sample(){},wake(){events.push('wake')}})
 const api=window.atashi
 api.action('wheel')
 assert.deepEqual(events,[])
 api.move(300,400,false,true)
 api.action('wheel',-1)
 api.action('wheel',1)
 assert.deepEqual(events,['wake','wake',['toss',-1]])
 api.move(300,400,true,false)
 api.move(330,400,true,false)
 api.action('wheel',1)
 assert.equal(pet.fx.kind,'')
 api.move(330,400,false,false)
 api.action('wheel',1)
 assert.deepEqual(events.at(-1),['toss',1])
 pet.fx.kind=''
 api.configure(112,true,false,true)
 api.action('wheel')
 assert.equal(pet.fx.kind,'')
})


test('stationary clicks jump in place until actual movement resumes pursuit',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 for(const [x,y,seconds] of [[640,270,4],[1190,10,36]]){
  const k=112/340,pet=new Follower(x,y),target={x,y,idle:0}
  const host=connect({getPet:()=>pet,target,size:{value:112},reset(){},
   sample(x,y){if(x!==target.x||y!==target.y)Object.assign(target,{x,y,idle:0})}})
  const frame=()=>{
   host.step(1/60)
   target.idle+=1/60
   host.resume()
   for(let i=0;i<2;i++)pet.step(1/120,target,k,1200,800)
   host.place(1/60)
   return window.atashi.inspect()
  }
  window.atashi.move(x,y,false,true)
  for(let i=0;i<seconds*60;i++)frame()
  const base=frame()
  assert.equal(Math.abs(base.offset),48)
  let peak=0
  for(let i=0;i<200;i++){
   if(i===0||i===9)window.atashi.move(x,y,true,false)
   if(i===6||i===10)window.atashi.move(x,y,false,false)
   const state=frame()
   assert(Math.abs(state.x-base.x)<.01 && Math.abs(state.y-base.y)<.01,
    'click changed the parked anchor at frame '+i)
   peak=Math.max(peak,state.air)
  }
  assert(peak>.95)
  window.atashi.move(x-20,y+20,false,false)
  assert.equal(frame().offset,0)
  assert.equal(host.offsetY,0)
 }
})
