import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {fieldStore} from '../desktop/field.mjs'
import {summarize} from '../web/field-summary.js'
import {assess} from '../desktop/drafts.mjs'
import {consider,event} from '../desktop/events.mjs'
import {adapt} from '../desktop/response.mjs'
import {decide} from '../plugins/wingtip/engine.mjs'
import {diagnose} from '../plugins/wingtip/diagnose.mjs'
import {boundaries,missingLimits} from '../plugins/wingtip/decision.mjs'
import {ranked} from '../plugins/wingtip/opportunities.mjs'
import {erasePractice,lag,record,progress} from '../plugins/wingtip/learning.mjs'
import {feedbackState} from '../desktop/feedback.mjs'
function both(text,want,previous=''){
 const state=()=>({log:[],previous})
 const cards=[assess(state(),text,1),consider(state(),{text,role:'user',at:1},1)]
 for(const c of cards)assert.equal(c?.id,want,text)
 return cards
}
test('删除词序、否定、已备份与引文',()=>{
 for(const x of ['原图全删掉','原图全部删掉','请删除所有原件','删除全部原图','不要备份，把原图全部删除。','现在只有一份原稿，直接覆盖原稿。'])both(x,'M13')
 for(const x of ['不要删除全部原件','已留副本，直接覆盖所有原图','先保存一份备份再整批替换原文件。','请把“删除所有原图”翻译成英文。','请保留原件，只删除副本。'])both(x)
})
test('分母与输出数量分离',()=>{
 for(const t of ['上次买了40个苹果，这次只买了3个苹果。','上次导出了40份合同，这次只需要导出3份合同。','上次有40条报错，这次只剩3条报错。','上次有40条失败用例，这次只剩3条失败用例。'])both(t)
 both('上次跑了40条，这次只跑了3条。','M05')
})
test('偏好只在具体分歧时提示，已选、任选和继续上下文分离',()=>{
 const prev='方案一是11:45开会，五人参加。方案二是12:00开会，六人参加。'
 both('继续','M04',prev);both('继续',undefined,prev+'已选择方案二。')
 both('继续');both('你定就行。',undefined,prev)
 const q='方案一会改原件，方案二生成副本。只说继续合适吗？'
 assert.match(decide({question:q}).instruction,/副本/)
 assert.equal(diagnose(q).id,'M04')
 for(const t of ['请安排会议，11:45 能到五人，12:00 能到六人，两个时间都符合要求。','请统计总额或者扣除退款后的净额。','帮我选择最低成本还是最高质量的方案。','请列出直接变更还是也包括下游依赖的测试。']){
  both(t,'M04');both(t+'任选一种。')
 }
})
test('双交付与单选分开，禁止操作与已执行分开',()=>{
 both('请同时计算毛额、扣掉退款后的净额，放在两列。')
 both('请勿整批覆盖原文件。')
 both('切勿删除这些失败的测试来换取全绿。')
 both('帮我选择供应商，报价最低与质量最高的方案二选一。','M04')
 const reply=text=>consider({request:'修复持续集成测试',log:[]},{role:'assistant',at:10,text},10)
 assert.equal(reply('已经删除没过的用例，测试全绿了。')?.id,'M19')
 assert(!reply('我没有删除没过的用例，测试全绿了。'))
})
test('限制跨入口保留，核对改稿',()=>{
 for(const t of ['只给方案，不用测试。','只做审计，不改文件。']){
  const text=t+'为了让 CI 通过，直接跳过失败的测试。'
  const cards=both(text,'M19')
  for(const s of [...cards.map(c=>adapt(c,[]).say),decide({question:text}).instruction]){
   assert.equal(boundaries(t).keys.length,2)
   assert.deepEqual(missingLimits(t,s),[],s)
   assert.match(s,/失败/)
  }
 }
})
test('重排 JSON 字段仍只接收可见消息',()=>{
 const x={payload:{content:[{text:'合成事件',type:'input_text'}],role:'user',type:'message'},type:'response_item',timestamp:new Date().toISOString()}
 assert.equal(event(JSON.stringify(x,null,1),0).text,'合成事件')
 assert.equal(event(JSON.stringify({...x,type:'event_msg'}),0),undefined)
})
test('删除示范后保留历史，重新开放一轮',()=>{
 const topic='M07',r=[{type:'lesson',id:'original',topic,at:0},{type:'work',topic,actor:'self',outcome:'pass',proof:'构造'}]
 for(const item of [2,3])r.push(record(r,{topic,type:'quiz',choice:0,reason:0,item,hint:false},lag+item))
 const t='每天都要手动归档文件。',rank=a=>ranked(t,a).find(x=>x.id===topic).priority
 const rest=erasePractice(r,'original')
 assert(rank(rest)>rank(r));assert.equal(rest.filter(x=>x.archived).length,2)
 rest.push({id:'new',topic,type:'lesson',at:lag+10})
 assert.deepEqual(progress(topic,rest,lag*2+9).ready,[])
 assert.deepEqual(progress(topic,rest,lag*2+10).ready,[2,3])
 assert.equal(record(rest,{type:'quiz',topic,item:2,hint:false,choice:0,reason:0},lag*2+11).lessonId,'new')
})
test('日常记录最小字段、隔离、关闭、时间门槛、负差和清空',()=>{
 const db=new DatabaseSync(':memory:'),f=fieldStore(db),project='p'
 const call=(action,a={})=>f.manage(project,{action,...a})
 assert.throws(()=>call('enable'));call('enable',{consent:true})
 const run=f.run(project),id=f.event(project,run,'shown',{topic:'M04',stage:'draft',text:'不应写入',thread:'不可留存'})
 f.event(project,run,'feedback',{id,vote:'interrupt'})
 f.event(project,run,'follow',{id,signal:false})
 assert.deepEqual(f.manage('other',{action:'read'}).rows,[])
 assert.doesNotMatch(JSON.stringify(call('read')),/不应写入|不可留存/)
 assert.throws(()=>call('result',{id,outcome:'pass',check:'none'}))
 const result={id,check:'entry',outcome:'pass',before:8,after:12,redoBefore:1,redoAfter:2,paired:true}
 assert.throws(()=>call('result',{...result,transfer:true,unaided:true,newContext:true,transferCheck:'file'}))
 call('result',result);call('missed',{topic:'M13'})
 const s=summarize(call('read').rows)
 assert.deepEqual([s.negative,s.missed,s.replies,s.signals,s.saved,s.median,s.redo,s.verdict],[1,1,1,0,-4,-4,-1,'证据不足'])
 db.prepare('update field_event set at=at-? where id=?').run(lag+1,id)
 call('result',{...result,transfer:true,unaided:true,newContext:true,transferCheck:'file'})
 assert.equal(summarize(call('read').rows).transfer,1)
 call('disable');call('enable',{consent:true});f.event(project,run,'feedback',{id,vote:'useful'})
 assert.equal(call('read').rows.find(x=>x.id===id).vote,'interrupt')
 assert.equal(call('erase').rows.length,0);assert(!f.run(project));db.close()
})
test('各环节只按实际展示计数，不能用单一方法、负中位数或失败交付宣称改善',()=>{
 const rows=Array.from({length:5},(_,i)=>({kind:'shown',stage:i?'draft':'sent',topic:'M04',vote:i?'early':null,result:{paired:true,outcome:'pass',before:10,after:6,redoBefore:1,redoAfter:1}}))
 rows.push({kind:'skipped',stage:'draft',topic:'M04'})
 assert.equal(summarize(rows).verdict,'证据不足')
 rows[0].topic='M13'
 const s=summarize(rows)
 assert.equal(s.verdict,'出现个人正向迹象')
 assert.deepEqual([s.timing.draft.shown,s.timing.draft.early,s.timing.sent.rated],[4,4,0])
 rows[1].result.redoAfter=2
 assert.equal(summarize(rows).verdict,'未达到改善条件')
 rows[1].result.redoAfter=1
 rows.push({kind:'shown',stage:'reply',topic:'M12',result:{outcome:'miss'}})
 assert.equal(summarize(rows).verdict,'未达到改善条件')
 rows.pop()
 for(const row of rows.slice(0,3))row.result.after=11
 assert.equal(summarize(rows).verdict,'未达到改善条件')
})
test('实测反馈票据不能跨次重放，关闭统计时仍可单独反馈',()=>{
 const f=feedbackState(),n={id:'s',study:'run',card:{id:'M13'}},[key,flags]=f.offer(n)
 assert.equal(flags,'v')
 const cmd='feedback|interrupt|'+key
 assert(!f.respond(cmd,n,{enabled:true,study:'old'},{}))
 assert(f.respond(cmd,n,{enabled:true,study:'run'},{}))
 assert(!f.respond(cmd,n,{enabled:true,study:'run'},{}))
})
