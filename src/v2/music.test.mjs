import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const script=readFileSync(new URL('./music.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]

function player(){
 const window=new EventTarget()
 window.atashiCopy=(node,key)=>node.textContent=key
 const nodes={}
 const getElementById=id=>nodes[id]??=new EventTarget()
 let timer,consent,allowed=false
 const song=getElementById('song')
 song.paused=true
 song.pause=()=>{song.paused=true}
 song.play=async()=>{
  if(!allowed)throw new DOMException('Blocked','NotAllowedError')
  song.paused=false
  song.onplaying()
 }
 runInNewContext(script,{window,document:{getElementById},Element:class {},location:{hostname:'localhost'},
  localStorage:{getItem:()=>consent,setItem:(_,value)=>{consent=value}},setTimeout:fn=>{timer=fn}})
 return {song,nodes,timer,async gesture(type,allow=false){
  allowed=allow
  window.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch'}))
  await new Promise(resolve=>setImmediate(resolve))
 }}
}

test('blocked autoplay can retry on touch release and again on click',async()=>{
 const {song,nodes,timer,gesture}=player()
 timer()
 await gesture('pointerdown')
 assert.equal(nodes.music.textContent,'♫ 点击播放')
 await gesture('touchend')
 assert.equal(song.paused,true)
 await gesture('click',true)
 assert.equal(song.paused,false)
 nodes.toggle.onclick()
 await gesture('click',true)
 assert.equal(song.paused,true)
})

test('touch release before the initial autoplay timer can start music',async()=>{
 const {song,timer,gesture}=player()
 await gesture('touchend',true)
 assert.equal(song.paused,false)
 timer()
 assert.equal(song.paused,false)
})
