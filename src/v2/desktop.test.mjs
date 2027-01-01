import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from '../../desktop/bridge.mjs'

test('desktop pointer preserves clicks, drag, edge switching and pause',()=>{
 globalThis.window={}
 globalThis.innerWidth=1200
 globalThis.innerHeight=800
 const pet={jump:0,requestJump(){this.jump++}},target={}
 const host=connect({getPet:()=>pet,target,size:{value:132},dust:{},reset(){},
  sample(x,y){Object.assign(target,{x,y})}})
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
 for(let i=0;i<60;i++)host.step(1/60)
 assert(target.x<976)
 window.atashi.configure(96,false,false,true)
 assert(host.paused&&!host.trail)
})
