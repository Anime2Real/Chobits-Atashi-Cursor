import test from 'node:test'
import assert from 'node:assert/strict'
import {Follower} from './motion.mjs'

function scene(preview=false){
 const f=new Follower(500,300)
 const target={x:500,y:348,idle:1,preview}
 const advance=seconds=>{
  for(let i=0;i<Math.round(seconds*120);i++)f.step(1/120,target,1,1100,680)
 }
 return {f,target,advance}
}
test('a quiet hug progresses through looking down, sitting, play and sleep',()=>{
 const {f,advance}=scene()
 advance(.5)
 assert(f.rest.smile>.9)
 advance(3.5)
 assert(f.rest.look>.9&&f.rest.sit===0)
 advance(5.1)
 assert(f.rest.sit===1&&f.rest.play===0)
 advance(7)
 assert(f.rest.play>.9&&f.rest.sleep===0)
 advance(16)
 assert(f.rest.sleep>.98&&f.rest.lids>.99&&f.rest.play<.01)
})
test('wake before running, including mid-sit interruptions',()=>{
 for(const time of [2.9,4,8]){
  const {f,target,advance}=scene(true)
  advance(time)
  assert(f.rest.sit>0)
  target.x=1040
  target.idle=0
  advance(.1)
  if(time>=4)assert.equal(f.x,500)
  advance(.65)
  assert(f.rest.sit===0&&f.rest.sleep<.01&&f.x>500&&f.hug<.01)
 }
})
test('a click during sleep stands up before launching',()=>{
 const {f,advance}=scene(true)
 advance(8)
 f.requestJump()
 advance(.25)
 assert(f.rest.sit>0&&f.air===0)
 advance(.52)
 assert(f.rest.sit===0&&f.air>.98)
 advance(1)
 assert(f.hug>.95&&f.air===0)
})
test('a stationary star near a corner can still be held',()=>{
 const {f,target,advance}=scene()
 target.x=1
 target.y=1
 advance(11)
 assert(f.hug>.99&&f.rest.sit===1)
})
