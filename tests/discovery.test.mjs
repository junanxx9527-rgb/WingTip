import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {ranked,profile,upgrades} from '../plugins/wingtip/opportunities.mjs'
import {record,erasePractice} from '../plugins/wingtip/learning.mjs'
import {adapt} from '../desktop/response.mjs'
import {promptFor,decodeReview} from '../desktop/review.mjs'
import {consider} from '../desktop/events.mjs'
import {fieldStore} from '../desktop/field.mjs'
import {summarize} from '../web/field-summary.js'

const q='访谈报告有八个章节，每段原话都标好了时间戳。同一句发言被引用在三四个地方，只要受访者修正一句，我就得逐章翻找，常常漏改。下周还要处理四十份，有没有更合适的交互做法？'
const message=text=>[{role:'user',text}]
const raw={decision:'discover',method:'M08',evidence:'我就得逐章翻找',tip:'试一条双向索引',reason:'多处引用容易漏改。',say:'选一句原话编号，反查引用位置。',check:'核对引用段落是否齐全。'}
const decode=(text=q,x={},disabled=[])=>decodeReview(JSON.stringify({...raw,...x}),message(text),disabled)
const work=x=>record([],{topic:'M08',type:'work',outcome:'pass',actor:'help',advanced:true,proof:'只在本机核对的凭证',...x})
const knows=record([],{type:'discovery',topic:'M08',familiarity:'known'})
test('条件句不同于范围限制，模型机会需定位到本次用户的原话',()=>{
 assert.equal(decode().advanced,true)
 assert.equal(decode('只要现有结果。'+q),null)
 assert.equal(decode('不要扩展。'+q),null)
 assert.equal(decode('我已有双向索引。'+q),null)
 assert.throws(()=>decode(q,{evidence:'凭空推断'}))
 assert.throws(()=>decode(q,{},['M08']))
 assert.throws(()=>decode(q,{method:'M13'}))
 assert.throws(()=>decode(q,{reason:'你不会用这个方法'}))
 assert(!promptFor(message(q),['M08']).includes('双向索引'))
 assert.match(promptFor(message(q)),/本轮候选.*双向索引/)
})
test('同一进阶动作，少给一级帮助，允许恢复并保护基础动作',()=>{
 const ai=decode(),local={...ai,model:false}
 for(const card of [ai,local]){
  for(const [help,mode] of [['demo','direction'],['direction','cue'],['cue','try']]){
   const rows=[work({help})]
   assert.equal(profile('M08',rows).mode,mode)
   assert.equal(ranked(q,rows)[0].step,adapt(card,rows).tip.replace(/^AI · /,''))
   assert(!JSON.stringify(adapt(card,rows)).includes('凭证'))
  }
  assert.equal(adapt(card,[knows]),null)
  assert.equal(adapt(card,[work({actor:'self'})]),null)
  assert(adapt(card,[work({actor:'self',advanced:false})]))
  assert(adapt(card,[knows,work({outcome:'miss'})]))
  assert(adapt(card,[knows,work({actor:'agent'})]))
  assert(adapt(card,erasePractice([{...knows,id:'one'}],'one')))
  assert(adapt(card,[knows,{...knows,familiarity:'restore'}]))
 }
 assert.equal(adapt(ai,[]).say,ai.say)
 assert(!ranked(q,[knows]).some(x=>x.id==='M08'))
 assert.throws(()=>work({help:'expert'}))
 assert.throws(()=>record([],{topic:'M08',type:'discovery',familiarity:'expert'}))
 assert.equal(work({actor:'self',help:'demo'}).help,'unknown')
})
test('本机和模型均可减少基础提示，风险卡保留原话',()=>{
 const basic={...decode(),advanced:false}
 assert.equal(adapt(basic,[work({advanced:false,actor:'self'})]),null)
 assert(adapt(basic,[knows]))
 const risk={...basic,id:'M13'}
 assert.deepEqual(adapt(risk,[{...work({actor:'self',advanced:false}),topic:'M13'}]),risk)
})
test('当前任务胜过无关的历史；主动求助、完成后和复杂任务的入口',()=>{
 assert.equal(ranked('帮我把标题从周一改成周二',[work({actor:'self'})]).length,0)
 assert.equal(ranked('只改标题，其他不变')[0],undefined)
 const task='逐篇整理论文摘要写综述，结论有冲突，不知道先做什么'
 const a=ranked(task)[0]
 assert(a.fit);assert.equal(a.id,'M17');assert.match(a.plan[1],/口径可比/)
 assert(!ranked('整理论文摘要')[0].plan)
 assert(!ranked(task,[],['M17']).some(x=>x.id==='M17'))
 const send=(q,a)=>{const c={log:[]};consider(c,{text:q,at:1,role:'user'},1);return consider(c,{text:a,at:2,role:'assistant'},2)}
 const card=send(task,'已整理六十篇论文的摘要和结论。')
 assert(card.advanced);assert.equal(card.id,'M17');assert.match(adapt(card,[]).say,/可证伪/)
 assert(!send(task,'已整理六十篇论文的摘要，列出冲突的对照和反例。')?.advanced)
 assert(!send(task,'还没完成，已整理两篇论文摘要。')?.advanced)
 assert.equal(Object.keys(upgrades).filter(x=>profile(x,[]).mode!=='show').length,0)
})
test('实际展示、新鲜度、尝试、负结果、独立迁移和未知分别计数',()=>{
 const db=new DatabaseSync(':memory:'),f=fieldStore(db),p='test'
 const act=(action,x={})=>f.manage(p,{action,...x})
 act('enable',{consent:true})
 const event=kind=>f.event(p,f.run(p),kind,{topic:'M08',stage:'discovery',origin:'model'})
 event('skipped');event('shown')
 const id=event('shown'),result={id,outcome:'miss',check:'file',novelty:'new',adoption:'tried'}
 assert.throws(()=>act('result',{...result,novelty:'guess'}))
 const rows=act('result',result).rows
 assert.deepEqual(summarize(rows).discovery,{shown:2,new:1,known:0,tried:1,pass:0,miss:1,transfer:0})
 act('disable');assert.throws(()=>act('result',result));act('erase');db.close()
})

test('商店升级仅续接原目录同发行方同架构的 Codex',async()=>{
 const {registeredCli}=await import('../lib/codex.mjs')
 const root=String.raw`C:\Program Files\WindowsApps\OpenAI.Codex_26.1218.6710.0_x64__2p2nqsd0c76g0\app\resources`
 const old=root+'\\codex.exe',next=root.replace('6710','14179')
 const dirs=['C:\\Other',next.replace('x64','arm64'),next.replace('2p2nqsd0c76g0','other'),next]
 assert.equal(registeredCli(old,dirs,f=>f!==old),next+'\\codex.exe')
 assert.equal(registeredCli(old,dirs,()=>true),old)
 assert.equal(registeredCli(old,dirs.slice(0,-1),f=>f!==old),old)
})

test('先随机分配再填结果，保留超预算、无回执和未完成项，独立于提醒统计',()=>{
 const db=new DatabaseSync(':memory:'),f=fieldStore(db)
 const call=(action,a={})=>f.manage('p',{action,...a})
 call('enable',{consent:true})
 const set={topic:'M17',minutes:10,consent:true}
 assert.throws(()=>call('reserveSet',{...set,consent:false}))
 const rows=call('reserveSet',set).rows
 assert.deepEqual(rows.map(x=>x.result.arm).sort(),['A','B','C','D'])
 assert.deepEqual(rows.map(x=>x.result.position).sort(),[1,2,3,4])
 assert.equal(new Set(rows.map(x=>x.result.block)).size,1)
 const finish=(i,extra={})=>call('finishTrial',{id:rows[i].id,minutes:8,redo:0,independent:true,followed:true,check:'test',outcome:'pass',...extra})
 assert.throws(()=>finish(0,{check:'none'}))
 finish(0);assert.throws(()=>finish(0))
 finish(1,{minutes:11});finish(2,{independent:false})
 const a=summarize(call('read').rows)
 assert.equal(a.shown,0);assert.equal(a.n,0)
 const at=i=>a.trials[rows[i].result.arm]
 assert.equal(at(0).within,1);assert.equal(at(1).over,1);assert.equal(at(2).missing,1);assert.equal(at(3).pending,1)
 assert.equal(Object.values(a.trials).reduce((n,r)=>n+r.within,0),1)
 finish(3,{outcome:'unfinished',followed:false})
 const last=summarize(call('read').rows).trials[rows[3].result.arm]
 assert.equal(last.unfinished,1);assert.equal(last.deviation,1);assert.equal(last.all,1)
 assert.equal(f.manage('other',{action:'read'}).rows.length,0)
 assert.equal(call('erase').rows.length,0);db.close()
})

test('本地试做区拒绝合并冲突，不把缺失样本算成退步',async()=>{
 const {trialPreview}=await import('../plugins/wingtip/opportunities.mjs')
 assert.match(trialPreview('M05','A 1 0\nB 1 -\nC 0 1\nD - 0'),/共同范围 2 项.*\n新增失败 1 项（A）\n修复 1 项（C）/)
 assert.match(trialPreview('M05','A 1 0\nA 0 1'),/暂不汇总/)
 assert.match(trialPreview('M08','Q1|A|甲\nQ1|A|乙\nQ2|B|甲'),/甲 → Q1、Q2/)
 assert.match(trialPreview('M08','Q1|A|甲\nQ1|B|乙'),/暂不汇总/)
})
