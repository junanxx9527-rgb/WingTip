import test from 'node:test'
import assert from 'node:assert/strict'
import {decide} from '../plugins/wingtip/engine.mjs'
import {diagnose} from '../plugins/wingtip/diagnose.mjs'
import {consider} from '../desktop/events.mjs'
import {assess} from '../desktop/drafts.mjs'

const prev='目标是两周内准备雅思口语，每天有半小时，按天列训练任务。'
const question='给我做个计划'
test('计划只在主动求助时补充，前文足够时不重复',()=>{
 const result=decide({question})
 assert.equal(result.method,'M15')
 assert.equal(result.assessment,'optional')
 assert.match(result.instruction,/目标.*每天的安排/)
 assert.doesNotMatch(result.instruction,/打开入口/)
 assert.equal(diagnose(question).say,result.instruction)
 assert.equal(diagnose(question,{disabled:['M15']}).id,undefined)
 assert.equal(decide({question:'Codex · '+prev+'\n我 · '+question}).method,null)
 for(const previous of ['',prev]){
  assert.equal(assess({log:[],previous},question,50),undefined)
  assert.equal(consider({log:[],previous},{role:'user',text:question,at:50},50),undefined)
 }
})
