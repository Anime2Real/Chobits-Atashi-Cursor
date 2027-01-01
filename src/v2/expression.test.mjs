import test from 'node:test'
import assert from 'node:assert/strict'
import {Reaction} from './gestures.mjs'
import {Follower} from './motion.mjs'
import {rig} from './rig.js'

const dt=1/120
test('a new gesture blends in while the previous oscillator finishes and drag stays independent',()=>{
 const fx=new Reaction()
 fx.start('pet')
 for(let i=0;i<60;i++)fx.step(dt,false)
 fx.start('dizzy')
 for(let i=1;i<=30;i++){
  const before=fx.pet
  fx.step(dt,true)
  assert(fx.pet<=before&&before-fx.pet<.07)
  if(fx.pet>0)assert(Math.abs(fx.petAge-fx.dizzyAge-.5)<1e-8)
  if(i===12)assert(fx.pet>.45&&fx.dizzy>.3&&fx.reach>.7)
 }
 assert.equal(fx.pet,0)
 assert.equal(fx.dizzy,1)
 fx.stop()
 fx.step(dt,false)
 assert(fx.dizzy>.98)
 for(let i=0;i<25;i++)fx.step(dt,false)
 assert.equal(fx.dizzy,0)
})

test('interrupted throws return without jumping across the star orbit',()=>{
 for(const frame of [20,50,59,62,90]){
  const fx=new Reaction()
  fx.start('toss',-1)
  for(let i=0;i<frame;i++)fx.step(dt,false)
  fx.stop()
  for(let i=0;i<26;i++){
   const {spin,toss}=fx
   fx.step(dt,false)
   assert(Math.abs(Math.sin(fx.spin)-Math.sin(spin))<.3)
   assert(Math.abs(fx.toss-toss)<.09)
  }
  assert.equal(fx.toss,0)
  assert.equal(fx.spin,0)
 }
})

test('listening alternates ears after each long hug, fades on movement and settles in sleep',()=>{
 const f=new Follower(400,300),actor=rig(),e=f.expression
 const target={x:400,y:348,idle:1}
 function advance(seconds){
  for(let i=0;i<Math.round(seconds/dt);i++){
   f.step(dt,target,1,800,600)
   actor.update(f,i*dt,dt)
  }
 }
 advance(1)
 for(const lead of [1,-1]){
  advance(4.48-f.rest.elapsed)
  assert.equal(e.lead,lead)
  assert((e.right-e.left)*lead>.8&&e.tilt*lead>.025)
  const chain=actor.chains.find(c=>c.side===lead)
  assert(chain.shifts.at(-1).y>15&&chain.offset[0].length()<1e-6)
  advance(.18)
  assert((lead===1?e.left:e.right)>.2)
  if(lead===1){
   target.idle=0
   target.x=720
   advance(.35)
   assert(Math.abs(e.tilt)+Math.abs(e.left)+Math.abs(e.right)<.005)
   target.x=400
   target.idle=1
   advance(1)
  }
 }
 advance(30)
 assert(f.rest.sleep>.99&&e.left<0&&Math.abs(e.left-e.right)<.001)
})
