import test from 'node:test'
import assert from 'node:assert/strict'
import state from '../../desktop/portable/state.cjs'

test('Wayland and explicit window mode avoid global cursor reads',()=>{
 const mode=state.windowMode
 assert.equal(mode('linux',{XDG_SESSION_TYPE:'wayland'},[]),true)
 assert.equal(mode('linux',{WAYLAND_DISPLAY:'wayland-0'},[]),true)
 assert.equal(mode('linux',{XDG_SESSION_TYPE:'x11'},[]),false)
 assert.equal(mode('win32',{},[]),false)
 assert.equal(mode('win32',{},['--windowed']),true)
})
test('portable desktop uses display-local DIP coordinates and stays out of taskbars',()=>{
 const area={x:-1920,y:-1040,width:1920,height:1000}
 assert.deepEqual(state.localPoint({x:-1900,y:-1020},area),[20,20])
 assert.deepEqual(state.localPoint({x:-1,y:-10},area),[1919,999])
 assert.deepEqual(state.localPoint({x:-1950,y:-1120},area),[0,0])
})
test('invalid saved settings fall back independently, preserving zeros and false',()=>{
 assert.deepEqual(state.settings({height:-1,opacity:0,trail:false,audio:'true',distance:0,gap:0}),
  {height:112,opacity:100,trail:false,audio:false,purple:false,distance:0,gap:0})
})
