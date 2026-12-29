import test from 'node:test'
import assert from 'node:assert/strict'
import {consider} from '../desktop/events.mjs'
import {adapt,offered,observe,totals} from '../desktop/response.mjs'
import {upgrades} from '../plugins/wingtip/opportunities.mjs'
import {feedbackState} from '../desktop/feedback.mjs'
const ask=(c,text,role='user',disabled=[])=>consider(c,{role,text,at:1},1,disabled)
const cases=[
 ['M02','这个启动闪退怎么又出现了，请修复','已修复，从原入口可正常启动。','回归用例','已留档。','只修这个问题。'],
 ['M05','比较两轮测试的通过率变化','同一批用例，通过率从 81% 提升到了 89%。','新增失败','新增失败和修复项已列出。','只报总分。'],
 ['M08','同一句访谈原话要在多个章节使用，帮我整理材料','已整理原话并附上时间戳。','编号','已生成反向索引。','不用索引。'],
 ['M09','请给两套界面原型','已生成两版，第一版从导航进入，第二版用底部按钮。','同一个日常任务','已对比同一操作。','只换字体。']
]
for(const [id,q,a,cue,done,skip] of cases)test(id+' only after matching completion, specific upgrade, independent check',()=>{
 const send=(req,ans,disabled=[])=>{
  const c={log:[]}
  ask(c,req)
  return ask(c,ans,'assistant',disabled)
 }
 const card=send(q,a)
 assert.equal(card?.id,id)
 assert.ok(card.advanced)
 const b=adapt(card,[])
 assert.equal(b.title,upgrades[id][1])
 assert.equal(b.check,upgrades[id][4])
 assert.ok(b.say.includes(cue))
 assert.ok(!JSON.stringify(b).includes(q))
 assert.ok(feedbackState().offer({card,id:'x'})[1].includes('s'))
 const counts=totals(),session={}
 offered(session,b,counts,2)
 observe(session,{role:'user',at:4,text:b.say},counts,4)
 assert.deepEqual(counts,{cards:1,replies:1,signals:1})
 assert.ok(adapt(card,[{topic:id,type:'work',outcome:'pass',actor:'self',advanced:false}]))
 assert.equal(adapt(card,[{topic:id,type:'work',outcome:'pass',actor:'self',advanced:true,proof:'已独立完成并核对'}]),null)
 assert.equal(send(q,a+done),undefined)
 assert.equal(send(q+skip,a),undefined)
 assert.equal(send('感谢',a),undefined)
 assert.equal(send(q,a+'尚未完成。'),undefined)
 assert.equal(send(q,a,[id]),undefined)
})
test('negative evidence overrides superficially matched words',()=>{
 const replies=[
  '已修复，可正常启动，但没有从原入口检查。',
  '两轮不是同一批用例，通过率从 81% 提升到了 89%。',
  '已整理引文，但是没有时间戳。',
  '第一版已完成，有导航入口，第二版还在制作。'
 ]
 for(const [i,[,q]] of cases.entries()){
  const c={log:[]};ask(c,q)
  assert.equal(ask(c,replies[i],'assistant'),undefined,q)
 }
})
test('inherit category only for unambiguous continuation and matching completion',()=>{
 for(const [next,reply,expected] of [
  ['这份也一样','已导出。','M07'],
  ['下一份照旧','已完成导出。','M07'],
  ['这份也一样','已完成。',undefined],
  ['这份也一样','已整理。',undefined],
  ['这是最后一份讲义，继续导出','已导出。',undefined],
  ['下一份讲义继续导出，不用批量','已导出。',undefined],
  ['请帮我换一个好看点的字体','已导出。',undefined]
 ]){
  const c={log:[]}
  ask(c,'把这份讲义导出为 PDF');ask(c,'已完成导出。','assistant')
  ask(c,next);assert.equal(ask(c,reply,'assistant')?.id,expected,next)
 }
})
