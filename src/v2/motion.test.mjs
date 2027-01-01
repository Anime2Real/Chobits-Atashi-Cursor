import test from 'node:test'
import assert from 'node:assert/strict'
import {Follower,wrap} from './motion.mjs'
for(const hz of [30,60,120])for(const [w,h,k] of [[390,844,.55],[1280,800,.65]]){
 test(`${w}px / ${hz}Hz • orbit, reversal, catch and release`,()=>{
  const f=new Follower(w/2,h/2)
  function frame(x,y,idle=0){
   const before={...f},n=120/hz
   for(let i=0;i<n;i++)f.step(1/120,{x,y,idle},k,w,h)
   const delta=wrap(f.yaw-before.yaw)
   assert.ok(Math.abs(delta)<=11/hz+1e-6)
   assert.ok(Math.hypot(f.x-before.x,f.y-before.y)<=1350*k/hz+1e-6)
   return delta
  }
  const period=Math.round(hz*2*Math.PI/1.22)
  let rotation=0
  for(let j=0;j<period*2;j++){
   const a=j*1.22/hz
   const delta=frame(w*(.5+.33*Math.cos(a)),h*(.42+.26*Math.sin(a)))
   if(j>=period)rotation+=delta
  }
  assert.ok(Math.abs(rotation+Math.PI*2)<.08)
  for(const x of [w-5,5,w-5,5])for(let i=0;i<hz*.45;i++)frame(x,h/2)
  for(let i=0;i<hz*3;i++)frame(w/2,h/2,i/hz)
  assert.ok(f.hug>.99&&Math.abs(f.yaw)<.01)
  frame(w/2+1,h/2)
  assert.ok(f.hug>.99)
  for(let i=0;i<hz/3;i++)frame(w*.9,h*.2)
  assert.ok(f.hug<.01)
 })
}
