import test from 'node:test'
import assert from 'node:assert/strict'
import {footPose,stride,soleOffset,gait,Hem} from './gait.mjs'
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

test('short pauses preserve ear carry, closing steps do not relaunch the tips',()=>{
 const actor=rig(),f=new Follower(200,310)
 const tipHeights=[]
 let previousLift=1
 for(let i=0;i<600;i++){
  // Four 200 ms strokes interrupted by 400 ms rests, then a full stop.
  const j=i%72
  const x=360+Math.min(4,Math.floor(i/72)+Math.min(j/24,1))*155
  const idle=(i>=240?i-240:Math.max(0,j-24))*dt
  f.step(dt,{x,y:310,idle},.65,1300,700)
  actor.update(f,i*dt,dt)
  if(i>=144&&i<216)tipHeights.push(actor.chains[0].nodes.at(-1).y)
  if(i>=288){
   assert(f.lift<=previousLift+1e-6)
   previousLift=f.lift
  }
 }
 assert(Math.max(...tipHeights)-Math.min(...tipHeights)<30)
 assert(f.hug>.99&&f.lift<.001)
})

test('walking has double support, jogging and sprinting gain flight time',()=>{
 const contacts=[90,450,1200].map(speed=>{
  let count=0
  for(let i=0;i<100;i++)for(const side of [-1,1]){
   if(footPose(i*Math.PI/50,side,speed).contact)count++
  }
  return count
 })
 assert(contacts[0]>100&&contacts[1]<100&&contacts[2]<contacts[1])
})

test('a reversal plants one foot, banks and lets the hem settle',()=>{
 const f=new Follower(400,300),hem=new Hem()
 const move=(x,idle=0)=>{
  f.step(dt,{x,y:300,idle},.65,1300,700)
  hem.step(f,dt)
 }
 f.yaw=Math.PI/2
 for(let i=0;i<30;i++)move(1200)
 const x=f.x
 for(let i=0;i<9;i++)move(120)
 assert(Math.abs(f.x-x)<1&&f.brake>.2&&f.bank<0)
 const feet=gait(f).feet
 assert(feet.some(p=>p.turnLift>8)&&feet.some(p=>p.turnLift===0))
 assert(hem.offset[2]<0)
 for(let i=0;i<360;i++)move(480,i*dt)
 assert(Math.hypot(...hem.offset)<.01)
})

test('multiple taps queue one complete second jump with no midair reset',()=>{
 const f=new Follower(400,300)
 f.requestJump()
 let launches=0
 for(let i=0;i<360;i++){
  const before=f.air
  if(i>=30&&i<=42)f.requestJump()
  f.step(dt,{x:400,y:348,idle:1},1,800,600)
  if(f.air>.5&&before<=.5)launches++
  assert(Math.abs(f.air-before)<.065)
  if(i===5||i===85)assert(f.crouch>8&&f.air===0)
  if(i===44)assert(f.air>.99)
 }
 assert.equal(launches,2)
 assert(f.air===0&&f.crouch===0&&f.hug>.99)
})

test('stationary gestures carry the ear roots with the hood and release the tips',()=>{
 for(const kind of ['pet','dizzy','toss','drag']){
  const actor=rig(),f=new Follower(400,300)
  const hood=actor.pet.getObjectByName('Hood')
  if(kind!=='drag')f.fx.start(kind)
  let height=0,spread=0,asymmetry=0
  for(let i=0;i<480;i++){
   f.step(dt,{x:400,y:348,idle:1,drag:kind==='drag'&&i<160},1,800,600)
   actor.update(f,i*dt,dt)
   for(const c of actor.chains){
    const root=c.sections[0].rest.clone().applyQuaternion(hood.quaternion).add(hood.position)
    assert(root.distanceTo(c.nodes[0])<1e-5)
    const tip=c.shifts.at(-1)
    height=Math.max(height,tip.y)
    spread=Math.max(spread,Math.abs(tip.x))
   }
   const [a,b]=actor.chains
   asymmetry=Math.max(asymmetry,Math.abs(a.shifts.at(-1).y-b.shifts.at(-1).y))
  }
  assert(height>8&&height<55&&spread>6,kind)
  if(kind==='pet'||kind==='dizzy')assert(asymmetry>12)
  for(const c of actor.chains)assert(c.shifts.at(-1).length()<1)
 }
})

test('parking leans the hood and both ear tips trail without detaching',()=>{
 const actor=rig(),f=new Follower(400,300)
 const hood=actor.pet.getObjectByName('Hood')
 for(let i=0;i<240;i++){
  const drive=i>0&&i<36 ? .7 : 0
  actor.update(f,i*dt,dt,{sway:drive,heave:drive})
  for(const chain of actor.chains){
   const root=chain.sections[0].rest.clone().applyQuaternion(hood.quaternion).add(hood.position)
   assert(root.distanceTo(chain.nodes[0])<1e-5)
   if(i===35)assert(hood.rotation.z<0&&chain.shifts.at(-1).x<-4)
   if(i===239)assert(chain.shifts.at(-1).length()<1)
  }
 }
})
