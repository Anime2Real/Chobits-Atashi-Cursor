import test from 'node:test'
import assert from 'node:assert/strict'
import {Cues,LightPath} from './effects.mjs'
test('one cue per action, without repeats during held poses',()=>{
 const cues=new Cues(),events=[]
 const frame=(air,hug,kind='')=>{
  for(let i=0;i<20;i++)cues.update({air,hug,fx:{kind}},e=>events.push(e))
 }
 frame(0,0);frame(.2,0);frame(.9,0);frame(0,0)
 frame(0,1);frame(0,.6);frame(0,1,'toss');frame(0,1)
 frame(0,0,'pet');frame(0,0,'dizzy');frame(0,1)
 assert.deepEqual(events,['jump','catch','toss','pet','dizzy','catch'])
})

import {lengths,renderCue} from './foley.mjs'
test('all effects fade to silence and leave headroom for overlapping gestures',()=>{
 for(const rate of [44100,48000,96000])for(const kind of Object.keys(lengths)){
  const pcm=renderCue(kind,rate)
  assert.equal(pcm[0],0)
  assert(Math.abs(pcm.at(-1))<.00001)
  const peak=pcm.reduce((a,x)=>Math.max(a,Math.abs(x)),0)
  assert(peak>.04&&peak<.3,kind)
 }
})

test('each takeoff sounds once and landing is silent',()=>{
 const cues=new Cues(),events=[]
 for(const air of [0,.3,1,.2,0,0,.4,1,.3,0]){
  cues.update({air,hug:0,fx:{kind:''}},e=>events.push(e))
 }
 assert.deepEqual(events,['jump','jump'])
})

test('light path follows distance at different frame rates and clears at rest',()=>{
 for(const hz of [30,60,120]){
  const trail=new LightPath()
  for(let i=0;i<=hz/2;i++)trail.step(1/hz,i*600/hz,80,1)
  assert.equal(trail.points.length,30)
  assert(trail.points.every((p,i)=>p.x===(i+1)*10))
  for(let i=0;i<.66*hz;i++)trail.step(1/hz,300,80,1)
  assert.equal(trail.points.length,0)
 }
})
test('no stripe across pointer jumps, bounded light samples during rapid turns',()=>{
 const trail=new LightPath()
 trail.step(.01,10,10,.5)
 trail.step(.01,650,200,.5)
 assert.equal(trail.points.length,0)
 for(let i=0;i<90;i++)trail.step(.01,650+i%2*140,200,.5)
 assert(trail.points.length>0&&trail.points.length<=36)
})
