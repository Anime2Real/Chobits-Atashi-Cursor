import test from 'node:test'
import assert from 'node:assert/strict'
import {Cues} from './effects.mjs'
test('one cue per action, without repeats during held poses',()=>{
 const cues=new Cues(),events=[]
 const frame=(air,hug,kind='')=>{
  for(let i=0;i<20;i++)cues.update({air,hug,fx:{kind}},e=>events.push(e))
 }
 frame(0,0);frame(.2,0);frame(.9,0);frame(0,0)
 frame(0,1);frame(0,.6);frame(0,1,'toss');frame(0,1)
 frame(0,0,'pet');frame(0,0,'dizzy');frame(0,1)
 assert.deepEqual(events,['jump','land','catch','toss','pet','dizzy','catch'])
})
