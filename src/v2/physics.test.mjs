import test from 'node:test'
import assert from 'node:assert/strict'
import {footPose,stride,soleOffset} from './gait.mjs'
import {rig} from './rig.js'
import {Follower} from './motion.mjs'

const dt=1/120
test('stance cancels forward travel, left and right alternate',()=>{
 for(const speed of [150,450,900,1350]){
  const cycle=stride(speed)
  for(const side of [1,-1]){
   const start=side===1?0:Math.PI
   const a=footPose(start,side,speed)
   const b=footPose(start+2*Math.PI*speed*dt/cycle,side,speed)
   assert(a.contact&&b.contact)
   assert(Math.abs(b.z-a.z+speed*dt)<1e-6)
   assert.equal(b.lift,0)
   assert(!footPose(start+Math.PI*1.5,side,speed).contact)
  }
 }
})
test('sole rests on the ground for the full pitch range',()=>{
 const geo=rig().pet.getObjectByName('Foot1').geometry
 const a=geo.attributes.position
 for(let angle=-.95;angle<=.95;angle+=.05){
  let low=Infinity
  for(let i=0;i<a.count;i++)low=Math.min(low,(a.getY(i)-1)*Math.cos(angle)-(a.getZ(i)-18)*Math.sin(angle))
  assert(Math.abs(low+soleOffset(geo,angle,18))<1e-5)
 }
})
test('ear roots stay pinned, tips respond independently and settle after reversals and jumping',()=>{
 const actor=rig(),f=new Follower(640,360)
 let peak=0,asymmetry=0
 for(let i=0;i<1080;i++){
  if(i===225)f.jump=0
  f.step(dt,{x:i>=600?640:(i%180<90?1150:130),y:360,idle:Math.max(0,i-600)*dt},.65,1280,720)
  actor.update(f,i*dt,dt)
  for(const c of actor.chains){
   assert(c.offset[0].length()<1e-6)
   for(const q of c.nodes)assert(q.y>=0&&Number.isFinite(q.length()))
   peak=Math.max(peak,c.offset.at(-1).length())
  }
  asymmetry=Math.max(asymmetry,Math.abs(actor.chains[0].offset.at(-1).y-actor.chains[1].offset.at(-1).y))
 }
 assert(peak>5&&peak<90)
 assert(asymmetry>3)
 for(const c of actor.chains)assert(c.offset.at(-1).length()<1)
})
