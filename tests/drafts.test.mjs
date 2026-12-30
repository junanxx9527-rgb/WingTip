import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {draftReader,change,settle,assess,promptText} from '../desktop/drafts.mjs'
import {brief} from '../desktop/brief.mjs'
const id=randomUUID(),key='local:'+id,t='这个不行，再改改'
const doc=text=>({draft:{prompt:{document:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text},{type:'attachment',text:'ignore'}]}]}}}})
test('exact local draft lookup, late creation, changed data, owner ambiguity',()=>{
 const dir=fs.mkdtempSync(path.resolve('wingtip-check-')),db=new DatabaseSync(path.join(dir,'.codex-global-state.sqlite'))
 let r
 try{
  db.exec('create table settings(scope text,key text,value text)')
  r=draftReader(dir)
  const v=r.version()
  assert.equal(r.available(),false)
  const save=db.prepare("insert into settings values(?,'composer-prompt-drafts-v2',?)")
  save.run('electron-owner-atoms:sample',JSON.stringify({[key]:doc(t),[id]:'skip',home:'skip'}))
  assert.notEqual(r.version(),v)
  assert.equal(r.available(),true)
  assert.equal(r.read(randomUUID()),'')
  assert.equal(r.read('home'),'')
  assert.equal(r.read(id),t)
  save.run('atom',JSON.stringify({[key]:'another'}))
  assert.equal(r.read(id),'')
 }finally{r?.close();db.close();fs.rmSync(dir,{recursive:true})}
 assert.equal(promptText('x'.repeat(1601)),'')
})
test('skip old content, wait for stability, cancel edits, suppress duplicate after send',()=>{
 const c={log:[]}
 assert.equal(change(c,t,0),false)
 assert.equal(settle(c,900,[],()=>t),undefined)
 change(c,'',1000)
 change(c,t,1200)
 assert.equal(settle(c,2000,[],()=>t),undefined)
 assert.equal(settle(c,2200,[],()=>''),undefined)
 change(c,t,2300)
 assert.equal(JSON.stringify(c).includes(t),false)
 assert.equal(settle(c,3200,[],()=>t).id,'M09')
 c.log.push({id:'M09',at:3200})
 assert.equal(assess(c,t,3300),undefined)
})
test('draft intent, exclusions and personal tone',()=>{
 const c={log:[]}
 for(const text of ['论文结论哪来的','换个窗口接着做','你反复确认授权','我想学但请直接给答案'])
  assert.ok(brief(assess(c,text,0)).tip)
 for(const text of ['密码 这个不行，再改改','只举例 换个窗口接着做','别改配色，只改按钮位置','请给我两个标题'])assert.equal(assess(c,text,0),undefined)
 assert.equal(assess(c,t,0,['M09']),undefined)
 assert.equal(assess({...c,muted:true},t,0),undefined)
 assert.equal(assess({...c,previous:'已修改了界面布局'},'还是不行',0).variant,'design')
})

import {adapt,signal,observe,offered,totals} from '../desktop/response.mjs'
test('resolve bound client id in same account, reject unrelated aliases and cross-owner drafts',()=>{
 const dir=fs.mkdtempSync(path.resolve('wingtip-check-')),db=new DatabaseSync(path.join(dir,'.codex-global-state.sqlite'))
 const client='client-new-thread:'+randomUUID()
 let r
 try{
  db.exec('create table settings(scope text,key text,value text)')
  const put=db.prepare('insert into settings values(?,?,?)')
  put.run('electron-owner-atoms:1','thread-client-id-v1:'+encodeURIComponent(key),JSON.stringify(client))
  put.run('electron-owner-atoms:2','composer-prompt-drafts-v2',JSON.stringify({[client]:doc('other')}))
  r=draftReader(dir)
  assert.equal(r.read(id),'')
  put.run('electron-owner-atoms:1','composer-prompt-drafts-v2',JSON.stringify({[client]:doc(t)}))
  assert.equal(r.read(id),t)
  assert.equal(r.read(randomUUID()),'')
  db.exec("update settings set value=json_quote('home') where key like 'thread-client%'")
  assert.equal(r.read(id),'')
 }finally{r?.close();db.close();fs.rmSync(dir,{recursive:true})}
})
test('independent work abbreviates guidance, misses restore it, safety checks stay complete',()=>{
 const history=topic=>[{topic,type:'work',actor:'self',outcome:'pass',proof:'核对通过'}]
 const card={id:'M09',draft:true},known=history('M09')
 assert.ok(adapt(card,known).tip.length<adapt(card,[]).tip.length)
 assert.equal(adapt({...card,draft:false},known).tip,adapt(card,known).tip)
 assert.deepEqual(adapt(card,[...known,{topic:'M09',type:'work',outcome:'miss'}]),adapt(card,[]))
 assert.deepEqual(adapt({id:'M13'},history('M13')),adapt({id:'M13'},[]))
 assert.equal(adapt({id:'M07',draft:true},history('M07')),null)
 assert.ok(adapt({id:'M07'},[{topic:'M07',type:'lesson'}]))
})
test('only first subsequent user turn within 3 min contributes to reply signals',()=>{
 const c={},counts=totals(),msg={role:'user',text:'保留配色，只调整按钮',at:1500}
 offered(c,{id:'M09'},counts,1000)
 observe(c,{...msg,role:'assistant'},counts,1200)
 observe(c,msg,counts,1700);observe(c,msg,counts,1700)
 assert.deepEqual(counts,{cards:1,replies:1,signals:1})
 offered(c,{id:'M09'},counts,2000)
 observe(c,msg,counts,2100)
 offered(c,{id:'M09'},counts,2200)
 observe(c,{...msg,at:183000},counts,183100)
 offered(c,{id:'M09'},counts,184000)
 observe(c,{...msg,at:185000,text:'谢谢'},counts,185100)
 assert.deepEqual(counts,{cards:4,replies:2,signals:1})
 assert.equal(signal('M09','保留配色'),false)
 assert.equal(signal('M09','示例：保留颜色只改位置'),false)
 assert.equal(signal('M17','把原文具体页码给我'),true)
 assert.equal(JSON.stringify(counts).includes('保留'),false)
})

import {consider} from '../desktop/events.mjs'
test('casual revision requests, editor separators and quotation marks match before and after sending',()=>{
 for(const text of ['「这个不行，再改改」','这个不行，再改改\u200b','这样还是不行，再改一下','能不能改得更好看一点？','这个不行，再改改。','能不能优化一下']){
  const card=assess({log:[]},text,300)
  assert.equal(card?.id,'M09',text)
  assert.equal(consider({log:[]},{role:'user',text,at:300},300)?.id,'M09',text)
 }
 for(const text of ['先不要改，给两个版本','能不能优化一下登录速度','比如“这个不行，再改改”','别改配色，只调整间距','请解释「这个不行，再改改」','可以','还是不行','按方案二再改一下']){
  assert.equal(assess({log:[]},text,300),undefined,text)
 }
 assert.equal(assess({log:[],previous:'已修复登录问题'},'这样还是不行，再改一下',300).variant,'retry')
})
test('the last draft outcome explains silence without retaining the text',()=>{
 let last=''
 const save=s=>{last=s}
 assess({log:[]},'只改按钮位置',100,[],save)
 assert.equal(last,'已读到输入，暂无建议')
 assess({log:[{id:'M09',at:50}]},t,100,[],save)
 assert.equal(last,'近期已提醒，暂不重复')
 assess({log:[]},t,100,['M09'],save)
 assert.equal(last,'该提醒已停用')
})

import {targetFor} from '../desktop/targets.mjs'
test('authored phrase suggestions only send unique geometry and never draft strings',()=>{
 const text='这批讲义发给组员，直接覆盖全部原件。'
 const card=assess({log:[]},text,100)
 assert.deepEqual(card.span,[text.indexOf('直接覆盖'),4,text.length])
 assert.match(brief(card).tip,/“直接覆盖”/)
 assert.ok(!JSON.stringify(card).includes('讲义'))
 assert.deepEqual(targetFor('M09','再改改再改改'),{})
 assert.equal(targetFor('M09','再改改\n').span,undefined)
 assert.equal(targetFor('M09','😀再改改').span,undefined)
 assert.equal(targetFor('M09','再改改\u200B').span,undefined)
 assert.deepEqual(assess({log:[]},'「这个不行，再改改」',10).span,[6,3,10])
 assert.equal(assess({log:[]},'保留颜色，只改标题字号，别整批直接覆盖原件。',10),undefined)
})

test('发送后只用预设短语，跳过重复匹配和未知文案',async()=>{
 const {sentPhrase}=await import('../desktop/targets.mjs')
 assert.equal(sentPhrase('M12','受限数据。编译通过，已解决。'),'编译通过')
 assert.equal(sentPhrase('M13','直接覆盖全部原件。'),'直接覆盖全部原件')
 assert.equal(sentPhrase('M12','编译通过，编译通过。'),'')
 assert.equal(sentPhrase('M01','请联系张先生'),'')
 assert.equal(sentPhrase('M09','优化一下优化一下'),'')
})
