import test from 'node:test'
import assert from 'node:assert/strict'
import {messages,resolveLanguage,translate} from '../languages.mjs'

test('shared links override preferences without losing browser fallback',()=>{
 assert.equal(resolveLanguage('ja',['zh-CN'],'en'),'en')
 assert.equal(resolveLanguage('ja',['en-GB'],'zh'),'zh-CN')
 assert.equal(resolveLanguage('ja',['en-US'],'bad'),'ja')
 assert.equal(resolveLanguage(null,['fr','ja-JP']),'ja')
 assert.equal(resolveLanguage(null,['zh-TW','en']),'zh-CN')
 assert.equal(resolveLanguage('unknown',['de']),'zh-CN')
})
test('all translated labels have English and Japanese text',()=>{
 for(const key of Object.keys(messages)){
  assert.equal(translate(key,'zh-CN'),key)
  assert.match(translate(key,'en'),/^[^\p{Script=Han}]+$/u)
  assert.ok(translate(key,'ja').length)
 }
 assert.equal(translate('✦　追逐星星','en'),'✦ Chasing stars')
})
