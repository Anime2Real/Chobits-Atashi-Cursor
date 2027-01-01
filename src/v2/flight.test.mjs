import test from 'node:test'
import assert from 'node:assert/strict'
import {Follower} from './motion.mjs'
import {gait} from './gait.mjs'
import {rig} from './rig.js'
import {Vector3} from 'three'

const dt=1/120
test('a sprint lifts the feet, then pitches forward before the ear sweep and recovers',()=>{
 const f=new Follower(180,400),actor=rig()
 const {flight}=f
 let peak=0,lean=0,sweep=0,leanAt=0,sweepAt=0
 for(let i=0;i<420;i++){
  f.step(dt,{x:1190,y:400,idle:i*dt},.7,1440,820)
  actor.update(f,i*dt,dt)
  assert.equal(f.air,0)
  assert(flight.height>=0&&flight.height<=56)
  if(flight.height>peak)peak=flight.height
  if(flight.height>54)assert(gait(f).drive<.04)
  if(flight.pitch>lean){lean=flight.pitch;leanAt=i}
  if(flight.sweep>sweep){sweep=flight.sweep;sweepAt=i}
  for(const c of actor.chains)assert(c.offset[0].length()<1e-6)
 }
 assert(peak>54&&lean>.6&&sweep>.6&&sweepAt>leanAt)
 assert(f.hug>.99&&flight.height<.01&&flight.pitch===0&&flight.sweep===0)
})

test('slow travel and stationary jump never trigger flight or braking',()=>{
 const f=new Follower(400,300)
 for(let i=0;i<540;i++){
  if(i===360)f.requestJump()
  f.step(dt,{x:400+Math.min(i,180)*1.5,y:300,idle:Math.max(0,i-180)*dt},.8,1200,720)
  assert.equal(f.flight.height,0)
  assert.equal(f.flight.pitch,0)
 }
})

for(const hz of [30,60,120])test('drag reaches on foot and waits for release to hug at '+hz+' Hz',()=>{
 const f=new Follower(200,340),k=.62
 const star={x:1000,y:340,drag:true,idle:0}
 for(let i=0;i<hz*3;i++){
  star.idle=i/hz
  for(let j=0;j<120/hz;j++)f.step(dt,star,k,1280,720)
  assert.equal(f.flight.height,0)
  assert.equal(f.flight.pitch,0)
  assert.equal(f.hug,0)
 }
 assert(f.fx.reach>.99&&Math.abs(star.x-f.x-214*k)<.01)
 star.drag=false
 for(let i=0;i<300;i++)f.step(dt,star,k,1280,720)
 assert(f.hug>.99&&f.fx.reach<.01)
})

test('dragging at corners keeps the head on screen and leaves the pointer unchanged',()=>{
 const f=new Follower(400,300)
 for(const x of [0,800])for(const y of [0,600]){
  const star=Object.freeze({x,y,drag:true,idle:0})
  for(let i=0;i<120;i++){
   f.step(dt,star,1,800,600)
   assert(f.x>=99.99&&f.x<=700.01&&f.y-f.flight.height>=171.99&&f.y<=427.01)
  }
 }
})

import {demo} from './gestures.mjs'
test('the interaction demo shows a full takeoff and brake on wide and tall screens',()=>{
 for(const [w,h,k] of [[1280,800,.65],[390,844,.55]]){
  const f=new Follower(w*.5,h*.47)
  let last,peak=0,brake=0,idle=0
  for(let i=0;i<480;i++){
   const star=demo(13+i*dt,w,h)
   idle=last&&star.x===last.x&&star.y===last.y?idle+dt:0
   f.step(dt,{...star,idle},k,w,h)
   if(i*dt>1.5){
    peak=Math.max(peak,f.flight.height)
    brake=Math.max(brake,f.flight.pitch)
   }
   last=star
  }
  assert(peak>45&&brake>.5)
 }
})

test('both mitten roots stay inside the moving dress during diagonal flights and hard stops',()=>{
 const actor=rig(),f=new Follower(640,360)
 const dress=actor.pet.getObjectByName('Dress')
 const hands=[-1,1].map(side=>actor.pet.getObjectByName('Hand'+side))
 const root=new Vector3()
 for(const direction of [-1,1])for(const degrees of [0,30,50,62,70,80,90,115,145,180]){
  for(const braking of [false,true]){
   f.yaw=direction*degrees*Math.PI/180
   f.speed=braking?350:1350
   f.bank=.85*direction
   f.lift=1
   f.phase=1.6
   f.flight.glide=braking?.1:1
   f.flight.pitch=braking?.9:0
   actor.update(f,1,dt)
   for(const hand of hands){
    root.fromBufferAttribute(hand.geometry.attributes.position,0)
    dress.worldToLocal(hand.localToWorld(root))
    // The shoulder section at y=136 has a minimum radius above 43.
    assert(Math.abs(root.y-136)<.01&&Math.hypot(root.x,root.z)<43,
     'detached '+hand.name+' at '+degrees*direction+' degrees')
   }
  }
 }
})

test('running palms clear the skirt throughout the stride before takeoff',()=>{
 const actor=rig(),f=new Follower(640,360)
 const dress=actor.pet.getObjectByName('Dress'),palm=new Vector3()
 for(const speed of [250,320,440,590,720,825]){
  for(const degrees of [-90,-55,0,45,70,90,115,180])for(let i=0;i<32;i++){
   f.speed=speed
   f.yaw=degrees*Math.PI/180
   f.phase=i*Math.PI/16
   actor.update(f,i*dt,dt)
   for(const s of [-1,1]){
    const hand=actor.pet.getObjectByName('Hand'+s)
    // Center of the y=101 mitten ring, including the profile shader's
    // 9 * (136-101)/45 setback. Compare in the tilted dress frame.
    palm.set(s*34,101,56-7*hand.material.uniforms.profile.value)
    dress.worldToLocal(hand.localToWorld(palm))
    // Approximate the skirt flare from the y=111 and y=80 rings.
    const radius=57+.65*(111-palm.y)
    assert(Math.hypot(palm.x,palm.z)>radius,
     hand.name+' inside skirt at speed '+speed+', yaw '+degrees+', step '+i)
   }
  }
 }
})
