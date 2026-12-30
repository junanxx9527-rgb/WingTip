import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as tick} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'
import {cleanMessage,historyFor,promptFor,decodeReview,dailyLimit,evidenceFor,contextFor,locateEvidence} from '../desktop/review.mjs'
import {overlayPacket,encodeLine} from '../desktop/overlay.mjs'
import {reviewer} from '../desktop/reviewer.mjs'
import {event} from '../desktop/events.mjs'
import {fieldStore} from '../desktop/field.mjs'
import {summarize} from '../web/field-summary.js'
const e=(text,at=1,role='user')=>({text,at,role})
const example={decision:'guide',method:'M04',evidence:'归属',tip:'先确认毕业届别。',reason:'两种口径会改变归属。',say:'请只列出归属分歧。',check:'核对两个年份的归属。'}
test('只接受可见消息，过滤敏感值和草稿，历史有边界',()=>{
 for(const x of ['验证码为 000000','{"token":"not-real"}','bearer fake','不要发给模型','<codex_internal_context>','\x60\x60\x60code\x60\x60\x60','静音所有提醒'])assert(!cleanMessage(e(x)))
 for(const x of [{draft:true},{role:'tool'},{phase:'commentary'}])assert(!cleanMessage({...e('测试'),...x}))
 const assistant=phase=>event(JSON.stringify({type:'response_item',timestamp:new Date().toISOString(),payload:{role:'assistant',type:'message',phase,content:[{type:'output_text',text:'完成交付'}]}}),0)
 assert(!cleanMessage(assistant(undefined)));assert(!assistant('commentary'));assert.equal(cleanMessage(assistant('final_answer')).text,'完成交付')
 const x=cleanMessage({...e('看看 E:\\Example\\私有.md，联系 a@example.org，访问 https://example.org。<oai-mem-citation>private'),id:'private'})
 assert.doesNotMatch(JSON.stringify(x),/Example|私有|private|example\.org/)
 let h=[]
 for(let i=0;i<8;i++)h=historyFor(h,e(String(i),i))
 assert.deepEqual(h.map(x=>x.text),['4','5','6','7'])
 assert.deepEqual(historyFor(h,e('密码 123')),[])
 assert.deepEqual(historyFor(h,e('已完成',999999,'assistant')),[])
})
test('模型可独立从全部可用方法选择，证据须在原话中，禁止方法和越权文本被拒',()=>{
 const h=[e('只做审计，不改文件。归属尚未确定。')]
 const prompt=promptFor(h,['M18'])
 assert.match(prompt,/M04｜只补改变决定的信息/);assert.doesNotMatch(prompt,/M18｜/)
 assert.equal(prompt.split('\n').filter(x=>/^M\d\d｜/.test(x)).length,25)
 const decode=(a={},disabled=[])=>decodeReview(JSON.stringify({...example,...a}),h,disabled)
 assert.match(decode().say,/只做分析或审计，不执行。不改文件/)
 assert.equal(decode({decision:'quiet'}),null)
 assert.throws(()=>decode({},['M04']))
 for(const a of [{method:'M99'},{evidence:'伪造引文'},{say:'请直接修改原件'},{say:'https://example.org'},{tip:'x'.repeat(90)}])assert.throws(()=>decode(a))
})
test('模型选句脱离关键词表，个性化后仍能逐字定位，序列化不携带定位字段',()=>{
 const evidence='两份登记表采用了不同的年份口径'
 const h=[e('先核对北区材料。'+evidence+'，合并会产生四年的偏差。')]
 const card=decodeReview(JSON.stringify({...example,evidence}),h)
 assert.equal(evidenceFor(card),evidence)
 assert(contextFor(card).includes('，合并会'))
 assert(!JSON.stringify(card).includes(evidence))
 const packet=overlayPacket({...card,cueOnly:true},{modelCard:card,feedback:['7','s']})
 assert.deepEqual(packet.slice(10),['7','s','cue',evidence,'evidence',contextFor(card)])
 assert.deepEqual(encodeLine(packet).trimEnd().split('|').map(x=>Buffer.from(x,'base64').toString()),packet)
 for(const opt of [{preview:true},{replay:true}])assert.deepEqual(overlayPacket(card,opt).slice(13),['','normal',''])
 assert.deepEqual(overlayPacket({...card,draft:true}).slice(13),['','normal',''])
 assert.deepEqual(overlayPacket({...card}).slice(13),['','evidence',''])
})
test('只定位本轮来源，拒绝重复、遮盖、草稿和跨段引用',()=>{
 const word='年级和毕业年份需要分开'
 const h=[e(word+'，先核对。'),e('已经把人数和文件数量等同。',2,'assistant')]
 assert.equal(locateEvidence(h,word),'')
 assert(locateEvidence(h,word,true).includes(word))
 assert(locateEvidence(h,'文件数量').includes('文件数量'))
 assert.equal(locateEvidence([e(word+'。'+word)],word),'')
 for(const marker of ['部分内容已隐藏','[代码省略]','两行分开\n另一段话','验证码是一个例外','https://example.org'])assert.equal(locateEvidence([e(marker)],marker),'')
 for(const flags of [{draft:true},{unconfirmed:true}])assert.equal(locateEvidence([{...e(word),...flags}],word),'')
 const stale=decodeReview(JSON.stringify({...example,evidence:word}),h)
 assert.deepEqual(overlayPacket(stale).slice(13),['','evidence',''])
})
function fixture(run){
 let now=1000,ready=true,permit=true
 const calls=[],delivered=[],c={}
 const a=reviewer({clock:()=>now,ready:()=>ready,reserve:()=>permit,run:(...args)=>{calls.push(args);return run(...args)},deliver:(j,card,fallback)=>{delivered.push({card,fallback});return true}})
 return {a,c,calls,delivered,advance:async(t=1000)=>{now+=t;a.tick();await tick()},send:(text,role='user')=>a.offer(c,e(text,now,role),{disabled:[]}),mute:()=>{ready=false},cap:()=>{permit=false}}
}
test('没命中本机规则仍可提醒，同轮更新合并，模型静默时不补规则卡片',async()=>{
 const f=fixture(async h=>({card:h.length===2?example:null,ms:5,tokens:3}))
 f.send('名册归属');await f.advance(100);assert.equal(f.calls.length,0)
 f.send('只给出分歧','assistant');await f.advance()
 assert.equal(f.calls.length,1);assert.equal(f.delivered[0].card,example)
 f.send('确认完毕');await f.advance()
 assert.equal(f.a.summary().quiet,1);assert.equal(f.delivered.length,1)
})
test('换话题、静音和撤销取消未返回的建议，超时退回本机，达到限额不再调用',async()=>{
 for(const action of ['change','mute','clear']){
  let resolve
  const f=fixture(()=>new Promise(r=>resolve=r))
  f.send('归属');await f.advance()
  if(action==='change')f.send('后续消息')
  if(action==='mute')f.mute()
  if(action==='clear')f.a.clear()
  await f.advance(50)
  assert(f.calls[0][2].aborted);resolve({card:example});await tick();assert.equal(f.delivered.length,0)
 }
 const f=fixture(async()=>{throw Error('timeout')})
 f.send('归属');await f.advance()
 assert(f.delivered[0].fallback);assert.equal(f.a.summary().errors,1)
 assert(!f.send('不要重试'));await f.advance();assert.equal(f.calls.length,1)
 const g=fixture(async()=>{throw Error('should never run')})
 g.cap();g.send('归属');await g.advance()
 assert.equal(g.calls.length,0);assert(g.delivered[0].fallback)
})
test('旧实测表原位升级，模型与本机分别统计，不落正文',()=>{
 const db=new DatabaseSync(':memory:')
 db.exec("create table field_event(id text primary key,project text,at integer,kind text,topic text,stage text,vote text,reply integer,result text);insert into field_event values('old','p',1,'shown','M04','sent','useful',null,null)")
 const f=fieldStore(db)
 f.manage('p',{action:'enable',consent:true})
 const run=f.run('p'),id=f.event('p',run,'shown',{topic:'M12',stage:'reply',origin:'model',text:'不要保存原文'})
 f.event('p',run,'feedback',{id,vote:'interrupt'})
 const rows=f.manage('p',{action:'read'}).rows
 assert(!JSON.stringify(rows).includes('不要保存原文'))
 const {origins}=summarize(rows)
 assert.equal(origins.local.useful,1);assert.equal(origins.model.negative,1);db.close()
})
test('每日次数在重开后不清零，静音和切换权限后失效',async()=>{
 const {project,cleanup}=await import('./isolate.mjs')
 const {setting,status,scope,reserveReview,closeControl}=await import('../desktop/control.mjs')
 const {manage,close}=await import('../plugins/wingtip/store.mjs')
 try{
  const {project:id}=manage('verify',manage('authorize',{project,build:'test'}))
  setting('on',id);setting('smartOn',id)
  const t=scope().smartSince
  setting('mute');assert(!reserveReview(id,t));setting('unmute')
  for(let i=0;i<dailyLimit;i++)assert(reserveReview(id,t))
  assert(!reserveReview(id,t));setting('off');assert(!status().smart.on)
  setting('on',id);assert(!status().smart.on);setting('smartOn',id)
  assert.equal(status().smart.today,dailyLimit);assert(!reserveReview(id,scope().smartSince))
  setting('revoke');assert(!status().smart.on)
 }finally{closeControl();close();await cleanup()}
})
