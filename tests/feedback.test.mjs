import assert from 'node:assert/strict'
import test from 'node:test'
import {feedbackState} from '../desktop/feedback.mjs'
const state={enabled:true,muted:false,observing:9}
const card=(topic='M09',extra={})=>({id:'session-1',card:{id:topic},observing:9,...extra})
test('one action per displayed tip, no feedback for demo, stale event, preview or replay',()=>{
 const f=feedbackState(),counts={}
 for(const n of [card('M09',{preview:true}),card('M09',{replay:true})])assert.deepEqual(f.offer(n),['',''])
 const a=card(),b=card()
 const [key]=f.offer(a),[next,flags]=f.offer(b)
 assert.equal(flags,'sv')
 assert.ok(!f.respond('feedback|skip|'+key,b,state,counts))
 b.awaiting=true
 assert.ok(!f.respond('feedback|skip|'+next,b,state,counts))
 b.awaiting=false
 assert.ok(f.respond('feedback|skip|'+next,b,state,counts))
 assert.ok(!f.respond('feedback|known|'+next,b,state,counts))
 assert.deepEqual(counts,{skip:1})
 assert.ok(f.suppressed('session-1','M09'))
 assert.ok(!f.suppressed('session-2','M09'))
 assert.ok(!f.suppressed('session-1','M07'))
 f.forget('session-1')
 assert.ok(!f.active)
})
test('user preferences work with statistics off and restore across the project, without affecting protection',()=>{
 const f=feedbackState(),counts={},n=card('M07',{observing:0})
 const [key,flags]=f.offer(n)
 assert.equal(flags,'s')
 assert.ok(f.respond('feedback|known|'+key,n,{...state,observing:0},counts))
 assert.ok(f.suppressed('session-2','M07'))
 assert.ok(!f.suppressed('session-2','M08'))
 assert.deepEqual(counts,{})
 f.clear()
 assert.ok(!f.suppressed('session-1','M07'))
 for(const id of ['M10','M12','M13','M14','M16']){
  const safety=card(id),[ticket,flags]=f.offer(safety)
  assert.equal(flags,'v')
  assert.ok(!f.respond('feedback|known|'+ticket,safety,state,counts))
  assert.ok(!f.respond('feedback|skip|'+ticket,safety,state,counts))
  assert.ok(!f.respond('feedback|useful|'+ticket,safety,{...state,observing:10},counts))
  assert.ok(f.respond('feedback|useful|'+ticket,safety,state,counts))
  assert.ok(!f.suppressed('session-1',id))
 }
 assert.deepEqual(counts,{useful:5})
})

import {adapt} from '../desktop/response.mjs'
test('preferences and actual work are specific to the method, basic and advanced stay independent',()=>{
 for(const topic of ['M05','M07','M08','M09']){
  for(const advanced of [true,false]){
   for(const choice of ['known','skip']){
    const f=feedbackState(),n=card(topic)
    n.card.advanced=advanced
    const [ticket]=f.offer(n)
    assert.ok(f.respond('feedback|'+choice+'|'+ticket,n,state,{}))
    assert.ok(f.suppressed(n.id,topic,advanced))
    assert.ok(!f.suppressed(n.id,topic,!advanced))
    assert.equal(f.suppressed('session-2',topic,advanced),choice==='known')
    f.clear()
    assert.ok(!f.suppressed(n.id,topic,advanced))
   }
  }
  const basic={id:topic,reason:'测试'},extra={...basic,advanced:true}
  const work={topic,type:'work',outcome:'pass',proof:'从原入口核对过',actor:'self',advanced:true}
  const baseWork={...work,advanced:false}
  assert.deepEqual(adapt(basic,[work]),adapt(basic,[]))
  assert.deepEqual(adapt(extra,[baseWork]),adapt(extra,[]))
  assert.equal(adapt(extra,[work,baseWork]),null)
  assert.deepEqual(adapt(basic,[baseWork,work]),adapt(basic,[baseWork]))
  for(const later of [{actor:'agent'},{actor:'help'},{proof:''},{outcome:'miss'},{outcome:'unknown'}])
   assert.ok(adapt(extra,[work,{...work,...later}]))
 }
})
