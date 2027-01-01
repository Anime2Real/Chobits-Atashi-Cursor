import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from '../../desktop/bridge.mjs'

test('desktop pointer preserves clicks, drag, edge switching and pause',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={hug:0,jump:0,requestJump(){this.jump++}},target={}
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
 for(const height of [96,132,184]){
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
