import test from 'node:test'
import assert from 'node:assert/strict'
import {Gestures,demo,Reaction} from './gestures.mjs'
import {Follower} from './motion.mjs'

for(const hz of [20,30,40,60,120])test('stroke recognition at '+hz+' Hz',()=>{
 for(const width of [360,760,1440]){
  const gestures=new Gestures(),events=[]
  let last
  for(let i=1;i<8*hz;i++){
   const t=i/hz,{x,y}=demo(t,width,540)
   if(x===last)continue
   last=x
   const action=gestures.sample(x,y,t)
   if(action)events.push(action)
  }
  assert.deepEqual(events,['pet','dizzy'])
 }
})
test('ignore jitter, vertical movement and isolated reversals',()=>{
 for(const [x,y,interval] of [[8,0,.07],[55,110,.1],[90,1,.8]]){
  const g=new Gestures()
  for(let i=0;i<30;i++)assert.equal(g.sample(x*(i%2),y*(i%2),i*interval),undefined)
 }
})
test('dizzy sits briefly then releases movement',()=>{
 const f=new Follower(400,300)
 f.fx.start('dizzy')
 for(let i=0;i<420;i++){
  f.step(1/120,{x:950,y:300,idle:0},.65,1100,700)
  if(i===150)assert(f.rest.sit===1&&f.x===400&&f.fx.dizzy===1)
 }
 assert(f.rest.sit===0&&f.fx.kind===''&&f.x>700)
})
test('throw returns to the pointer, drag releases',()=>{
 const fx=new Reaction()
 fx.start('toss',-1)
 for(let i=0;i<60;i++)fx.step(1/120,true)
 assert(fx.reach>.99&&fx.toss>.99&&fx.spin<0)
 for(let i=0;i<80;i++)fx.step(1/120,false)
 assert(fx.reach<.01&&fx.toss===0&&fx.spin===0)
})
