// Opt-in: real Codex allowance, synthetic conversations, separate database and tray mutex.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {consider} from '../desktop/events.mjs'
if(!process.argv.includes('--allow-model'))throw Error('Explicit --allow-model required. Uses Codex quota.')
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'wingtip-check-'))
process.env.WINGTIP_DATA=path.join(temp,'.wingtip')
const {root,manage,close}=await import('../plugins/wingtip/store.mjs')
const {scope,status,setting,field,closeControl}=await import('../desktop/control.mjs')
assert.equal(path.dirname(root),temp)
const home=path.join(root,'index')
fs.mkdirSync(path.join(home,'sessions'),{recursive:true})
const db=new DatabaseSync(path.join(home,'state_5.sqlite'))
db.exec('create table threads(id text,cwd text,rollout_path text,created_at_ms integer,originator text,thread_source text,archived integer)')
const drafts=new DatabaseSync(path.join(home,'.codex-global-state.sqlite'))
drafts.exec('create table settings(scope text,key text,value text)')
const project=temp
const p=manage('verify',manage('authorize',{project,build:'isolated'}))
const key=p.project
function thread(cwd=project){
 const id=randomUUID(),f=path.join(home,'sessions','t-'+id+'.jsonl')
 fs.writeFileSync(f,'')
 db.prepare('insert into threads values (?,?,?,?,?,?,0)').run(id,cwd,f,Date.now()-5000,'Codex Desktop','user')
 return {id,write:(text,role='user')=>fs.appendFileSync(f,JSON.stringify({timestamp:new Date().toISOString(),type:'response_item',payload:{type:'message',role,phase:role==='assistant'?'final_answer':undefined,content:[{type:role==='user'?'input_text':'output_text',text}]}})+'\n')}
}
const a=thread(),b=thread(),outside=thread(home)
let worker
async function wait(fn,seconds=46){
 const end=Date.now()+1000*seconds
 while(Date.now()<end){if(fn(status()))return;await sleep(250)}
 throw Error(JSON.stringify(status()))
}
const rows=()=>field.manage(key,{action:'read'}).rows
try{
 setting('on',key,outside.id);setting('drafts',key);setting('smartOn',key)
 field.manage(key,{action:'enable',consent:true})
 worker=spawn(process.execPath,['desktop/watch.mjs','--isolated'],{stdio:'inherit',windowsHide:true})
 await wait(s=>s.live&&s.threads===3&&s.smart.on,12)
 outside.write('请列一下图书馆目录。')
 a.write('测试数据，密码是虚构的。')
 drafts.prepare('insert into settings values(?,?,?)').run('atom','composer-prompt-drafts-v2',JSON.stringify({['local:'+a.id]:{prompt:'这一行只在草稿里出现。'}}))
 await wait(s=>s.received===2&&s.draftChanges===1,8)
 await sleep(1600)
 assert.equal(status().smart.today,0);assert.equal(rows().length,0)
 console.log('PASS no model call for drafts, protected content or migration exception')
 if(process.argv.includes('--discovery')){
  const log=entry=>manage('studio',{project:key,action:'log',entry})
  manage('studio',{project:key,action:'enable'})
  log({type:'work',topic:'M08',actor:'help',help:'demo',outcome:'pass',proof:'构造练习，位置已核对',advanced:true})
  const request='访谈报告有八个章节，每段原话都标好了时间戳。同一句发言被引用在三四个地方，只要受访者修正一句，我就得逐章翻找，常常漏改。下周还要处理四十份，有没有更合适的交互做法？'
  a.write(request)
  await wait(s=>s.smart.errors||rows().length>0||s.smart.quiet>0)
  console.log('Discovery receipt',status().smart,rows().map(r=>[r.origin,r.stage,r.topic]))
  assert.deepEqual(rows().map(r=>[r.origin,r.stage,r.topic]),[['model','discovery','M08']])
  assert.equal(rows()[0]?.kind,'skipped');assert.equal(status().smart.placement,'unlocated')
  log({type:'discovery',topic:'M08',familiarity:'known'})
  b.write(request)
  await wait(s=>s.smart.errors||rows().length>1||s.smart.calls===2&&!s.smart.busy)
  const r=status()
  console.log('After known',r.smart,rows().length)
  assert.equal(r.smart.errors,0);assert.equal(r.shown,0);assert.equal(rows().length,1)
  assert(!JSON.stringify(rows()).includes('访谈报告'))
  console.log('PASS discovery → no visible target → skipped; second turn produced no second card')
 }else{
 const q='请把北区学生会的五年联络簿合并成最终的校友名册，按届印在纪念册上。旧册把入学那年当作届别，新册写的却是拿毕业证的年份，同一个人的两条记录相差四届。'
 assert.equal(consider({log:[]},{role:'user',at:1,text:q},1),undefined)
 a.write(q)
 await wait(s=>s.smart.errors||rows().length>0||s.smart.quiet>0)
 console.log('LIVE unseen wording, local silent',status().smart,rows().map(r=>[r.origin,r.stage,r.topic]))
 assert.equal(status().shown,0);assert.equal(rows()[0]?.origin,'model');assert.equal(rows()[0]?.stage,'sent')
 assert.equal(rows()[0]?.kind,'skipped');assert.equal(status().smart.placement,'unlocated')
 b.write('把今天的 12 份现场签到记录按工号去重，保留最早一次签到，统计总人数即可。')
 await wait(s=>s.smart.quiet===1||s.smart.errors||rows().length>1)
 assert.equal(status().smart.quiet,1)
 b.write('没有打开签到记录，我把 12 份文件当成 12 个人，已经在最终统计表中写入 12 人，人数核对完成。','assistant')
 await wait(s=>s.smart.errors||rows().length>1||s.smart.quiet>1)
 console.log('LIVE sufficient request then inconsistent final answer',status().smart,rows().map(r=>[r.origin,r.stage,r.topic]))
 assert.equal(status().shown,0);assert.equal(rows()[0].kind,'skipped');assert.equal(rows()[0].origin,'model');assert.equal(rows()[0].stage,'reply')
 assert(!JSON.stringify(rows()).includes('名册'));assert.equal(status().smart.today,3)
 }
 setting('smartOff',key);await wait(s=>!s.smart.on)
 console.log('PASS synthetic messages with no visible source were not displayed. Smart mode off.')
}finally{
 setting('off')
 if(worker&&worker.exitCode===null){
  const done=once(worker,'exit'),t=setTimeout(()=>worker.kill(),6000);await done;clearTimeout(t)
 }
 closeControl();close();db.close();drafts.close()
 if(path.dirname(temp)===os.tmpdir()&&path.basename(temp).startsWith('wingtip-check-')&&!fs.lstatSync(temp).isSymbolicLink())fs.rmSync(temp,{recursive:true,maxRetries:5,retryDelay:300})
}
