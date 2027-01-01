import test from 'node:test'
import assert from 'node:assert/strict'
import {rig} from './rig.js'

test('outfit switch preserves ear shader bindings, skin and original pink',()=>{
 const actor=rig()
 const uniform=(name,key='base')=>actor.pet.getObjectByName(name).material.uniforms[key].value
 const names=['Hood','Dress','Ear-1','Ear1']
 const colors=()=>names.map(n=>[uniform(n).getHex(),uniform(n,'shadow').getHex()])
 const pink=colors(),skin=uniform('Hand1').getHex()
 actor.setPurple(true)
 for(const [i,c] of colors().entries())assert.notDeepEqual(c,pink[i])
 assert.equal(uniform('Ear1','hoodTint'),uniform('Hood'))
 assert.equal(uniform('Hand1').getHex(),skin)
 actor.setPurple(false)
 assert.deepEqual(colors(),pink)
})
