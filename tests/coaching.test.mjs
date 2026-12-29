import test from 'node:test'
import assert from 'node:assert/strict'
import {progress,record,probes,lag} from '../plugins/wingtip/learning.mjs'
import {routes,candidates,exampleFor,coverage,sourceIndex,compareLists} from '../plugins/wingtip/routes.mjs'
import {decide} from '../plugins/wingtip/engine.mjs'
import {consider} from '../desktop/events.mjs'
const examples=[
 ['M03','我想学会自己判断应该先做小样还是查全量'],
 ['M05','上次是全量 40 条，这次只跑了 3 条都通过了，是不是可以说成功率提升了？'],
 ['M08','这 30 份访谈都有时间戳，我正一条条把原话和时间点复制进报告。'],
 ['M07','每次都得手动把这批结果转换成表格。']
]
for(const [id,text] of examples)test('给出实际机会 '+id,()=>{
 const ask=(t,d)=>consider({log:[]},{text:t,role:'user',at:1},1,d)
 assert.equal(ask(text).id,id)
 assert.equal(candidates(text)[0].id,id)
 assert.equal(ask(text,[id]),undefined)
 assert.equal(ask('不用提醒。'+text),undefined)
 assert.equal(ask('比如，'+text),undefined)
})
test('学习、数量差和来源条件反转',()=>{
 const a=decide({question:examples[0][1],intent:'learn'})
 assert.match(a.practice,/错误会出现在/)
 assert.match(coverage(examples[1][1]),/若后者.*37 条/)
 assert.equal(coverage('上次 50 份现在 3 条'),undefined)
 assert.match(decide({question:'这些访谈没有时间戳，怎么摘录',intent:'discover'}).instruction,/不生成时间点/)
 assert.match(sourceIndex('无标记'),/仅行号/)
 assert.match(compareLists('a,b,c,c','c,d'),/共同 1 项。上轮有、本轮没有 2 项（a、b）。本轮新增 1 项（d）/)
})
test('每条路线的示范、练习和关联可用',()=>{
 assert.equal(routes.length,12)
 for(const r of routes){
  assert.equal(probes[r.id].length,4)
  assert.equal(new Set(r.plans.map((p,i)=>exampleFor(r,i))).size,3)
  assert.ok(routes.some(x=>x.id===r.next))
  for(const line of [...r.plans,...probes[r.id]])assert.ok(line.length===4&&line.every(x=>x.length))
 }
})
test('记录时序、去重、时间门槛与帮助归属',()=>{
 const topic='M03',rows=[]
 const write=(type,params,t)=>rows.push(record(rows,{topic,type,...params},t))
 const quiz=(item,hint=false,choice=0,t=5)=>write('quiz',{item,hint,choice,reason:0},t)
 assert.throws(()=>record([],{topic,type:'quiz',item:2,hint:false,choice:0}),/依据/)
 quiz(0);assert(rows[0].baseline)
 assert.throws(()=>quiz(0))
 write('lesson',{},10)
 assert.throws(()=>quiz(2,false,0,lag+9))
 assert.deepEqual(progress(topic,rows,lag+10).ready,[2,3])
 quiz(2,true,0,lag+10);quiz(3,false,0,lag+11)
 assert.notEqual(progress(topic,rows).level,'compact')
 assert.equal(progress('M05',rows).label,'暂无个人依据')
 rows.splice(2,1);quiz(2,false,0,lag+12);assert.equal(progress(topic,rows).level,'compact')
 assert.throws(()=>write('work',{actor:'self',outcome:'pass'},lag+13))
 write('work',{actor:'help',outcome:'miss',proof:'缺一处引用'},lag+13)
 assert.equal(progress(topic,rows).level,'explain')
})
test('真实 SQLite 项目隔离、拒绝、重新启用、清理',async()=>{
 const {project,dir,cleanup}=await import('./isolate.mjs')
 const {manage,invoke,close}=await import('../plugins/wingtip/store.mjs')
 const previous=process.cwd()
 try{
  for(const path of [project,dir])manage('verify',manage('authorize',{project:path,build:'test'}))
  const call=(action,entry)=>manage('studio',{project,action,entry})
  const entry={type:'work',topic:'M03',outcome:'miss',actor:'help',proof:'构造回执'}
  assert.throws(()=>call('log',entry));call('enable')
  call('log',entry);process.chdir(project)
  const input={task:'a',node:'1',question:examples[0][1],project,intent:'learn'}
  assert.equal(invoke('coach',input).pastPractice.level,'explain')
  assert.equal(manage('studio',{project:dir,action:'read'}).logs.length,0)
  call('disable');assert.equal(invoke('coach',input).pastPractice,undefined)
  assert.equal(call('read').logs.length,0)
  assert.equal(call('enable').logs.length,1)
  manage('method',{project,method:'M03',disable:true})
  assert.throws(()=>call('log',entry))
  manage('pause',{project});assert.throws(()=>call('read'))
  manage('delete',{project,id:'*'})
  assert.deepEqual(manage('details',{project}).practice,[])
 }finally{process.chdir(previous);close();await cleanup()}
})

test('顺利完成后的复用机会，单次、过期、异类和已自动化的任务保持安静',()=>{
 const run=(q,a='已导出 PDF。',t=4,skip=[])=>{
  const c={log:[]}
  const turn=(text,role,at)=>consider(c,{text,role,at},at,skip)
  assert(!turn('请把这份讲义导出为 PDF','user',1))
  assert(!turn('已导出 PDF。','assistant',2))
  assert(!turn(q,'user',3))
  return turn(a,'assistant',t)
 }
 const q='继续把下一份讲义导出为 PDF'
 assert.equal(run(q).advanced,true)
 assert(!run(q,'已经用脚本批量导出。'))
 assert(!run(q,'目前转换失败'))
 assert(!run(q,undefined,900003))
 assert(!run(q,undefined,4,['M07']))
 assert(!run('下一张照片请裁剪一下'))
})
test('成功任务推荐在有证据后调整顺序，过滤停用和本轮跳过项',async()=>{
 const {ranked,upgrades}=await import('../plugins/wingtip/opportunities.mjs')
 const t='手动把访谈摘录复制到报告'
 const logs=[{type:'lesson',topic:'M08',at:1},{type:'work',topic:'M08',actor:'self',outcome:'pass',proof:'回听原声'},...[2,3].map(item=>({topic:'M08',type:'quiz',at:lag+2,delayed:true,correct:true,reasonCorrect:true,item,hint:false}))]
 assert.equal(ranked(t)[0].id,'M08')
 assert.equal(ranked(t,logs)[0].id,'M07')
 assert.equal(ranked('',logs)[0].id,'M17')
 assert(!ranked(t,logs,['M08'],['M07']).some(x=>['M08','M07'].includes(x.id)))
 assert.equal(Object.keys(upgrades).length,12)
})

