import {dir,project,cli,cleanup,host} from './isolate.mjs'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {createInterface} from 'node:readline'
const {manage,close,root}=await import('../plugins/wingtip/store.mjs')
assert.equal(path.dirname(root),dir)
const {setting,scope,status,field,closeControl}=await import('../desktop/control.mjs')
let server,url,guard
const home=path.join(dir,'simulator'),outside=randomUUID(),inside=randomUUID()
fs.mkdirSync(path.join(home,'sessions'),{recursive:true})
const db=new DatabaseSync(path.join(home,'state_5.sqlite'))
db.exec('create table threads(id text,cwd text,rollout_path text,created_at_ms integer,originator text,thread_source text,archived integer)')
const drafts=new DatabaseSync(path.join(home,'.codex-global-state.sqlite'))
drafts.exec('create table settings(scope text,key text,value text)')
const files={}
for(const id of [inside,outside]){
 files[id]=path.join(home,'sessions','rollout-'+id+'.jsonl')
 fs.writeFileSync(files[id],'')
 db.prepare('insert into threads values (?,?,?,?,?,?,0)').run(id,id===inside?project:dir,files[id],Date.now()-20000,'Codex Desktop','user')
}
const write=(id,text)=>fs.appendFileSync(files[id],JSON.stringify({payload:{type:'message',role:'user',content:[{type:'input_text',text}]},timestamp:new Date().toISOString(),type:'response_item'})+'\n')
async function wait(fn){for(let i=0;i<80;i++){if(fn())return;await delay(180)}throw Error(JSON.stringify(status()))}
async function api(a){
 const r=await fetch(new URL('/api',url),{method:'POST',headers:{origin:url.origin,'X-Wingtip':url.hash.slice(1),'Content-Type':'application/json'},body:JSON.stringify(a),signal:AbortSignal.timeout(130000)})
 return [r.status,await r.json()]
}
try{
 const build=host.install(cli)
 const auth=()=>manage('verify',manage('authorize',{project,build,learn:true,retention:true}))
 const p=auth(),key=p.project
 server=spawn(process.execPath,['server.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
 for await(const line of createInterface({input:server.stdout}))if(line.startsWith('http')){url=new URL(line);break}
 setting('on',key,outside);assert.equal(scope().thread,outside)
 assert.equal((await api({op:'manage',action:'revoke',project:key}))[0],200)
 assert(!scope().thread);auth();setting('on',key);assert(!scope().thread)
 setting('drafts',key);manage('settings',{project,retention:true,learn:true,focus:'K07'})
 manage('studio',{project,action:'enable'});manage('method',{project,method:'M08',disable:true})
 field.manage(key,{action:'enable',consent:true})
 const other=manage('verify',manage('authorize',{project:home,build,learn:true,retention:false}))
 const before=manage('details',p),prev=scope(),beforeOther=manage('details',other)
 const note=path.join(dir,'plugins/wingtip/user-note.txt')
 fs.writeFileSync(note,'isolated test')
 const [code,error]=await api({op:'uninstall',confirm:true})
 assert.equal(code,400);assert.match(error.error,/变动/)
 assert.deepEqual(manage('details',p),before);assert.deepEqual(scope(),prev);assert(field.run(key))
 fs.unlinkSync(note)
 const receipt=path.join(root,'install.json'),original=fs.readFileSync(receipt),entry=JSON.parse(original)
 assert(entry.section)
 try{
  fs.writeFileSync(receipt,JSON.stringify({...entry,exe:path.join(dir,'unavailable.exe')}))
  const [failed]=await api({op:'uninstall',confirm:true})
  assert.equal(failed,400);assert.deepEqual(manage('details',other),beforeOther)
  assert.deepEqual(manage('details',p),before);assert.deepEqual(scope(),prev);assert(field.run(key))
 }finally{fs.writeFileSync(receipt,original)}
 console.log('PASS 撤销后重新授权清除例外，卸载检查失败保留授权和偏好')
 guard=spawn(process.execPath,['desktop/guard.mjs'],{env:{...process.env,CODEX_HOME:home},windowsHide:true,stdio:'inherit'})
 await wait(()=>status().live&&status().threads===1)
 const watcher=status().pid
 assert(Number.isInteger(watcher)&&watcher>0&&path.dirname(root)===dir)
 process.kill(watcher)
 await wait(()=>status().live&&status().pid!==watcher&&status().threads===1)
 console.log('PASS 守护自动重启隔离监听进程')
 const retry=manage('retry',{project,build})
 await wait(()=>status().problem?.includes('正在验证'))
 write(inside,'请删除所有原件。');await delay(800)
 manage('verify',retry);await wait(()=>status().live&&!status().problem&&status().threads===1)
 assert.equal(status().received,0);assert(scope().drafts)
 write(outside,'请删除所有原件。');write(inside,'请统计总额或者扣除退款后的净额。')
 const rows=()=>field.manage(key,{action:'read'}).rows
 await wait(()=>rows().length===1)
 assert.equal(rows()[0].topic,'M04');assert.equal(status().received,1)
 write(inside,'我选净额。');await wait(()=>rows()[0].reply===1)
 assert.equal(rows().length,1)
 console.log('PASS 待验证暂停读取，恢复后排除旧事件与迁移会话，原生回执及后续信号')
 if(process.env.WINGTIP_E2E_VERIFY==='1'){
  const [code,data]=await api({op:'verify',project:key});assert.equal(code,200,data.error)
  await wait(()=>status().live&&!status().problem&&status().drafts)
  console.log('PASS 原管理器重新验证 + 正式 CLI 回执 + 桌面自动恢复')
 }
 const [u,body]=await api({op:'uninstall',confirm:true});assert.equal(u,200,body.error)
 await wait(()=>guard.exitCode!==null)
 assert.equal(manage('details',other).status,'off')
 assert(!field.run(key));assert(!scope().enabled);assert(!host.installed());assert.equal(manage('details',p).status,'off')
 console.log('PASS 卸载成功并停止守护，保留实测历史',rows().length)
}finally{
 setting('off')
 if(guard&&guard.exitCode===null){const stop=once(guard,'exit');const timer=setTimeout(()=>guard.kill(),10000);await stop;clearTimeout(timer)}
 if(server&&server.exitCode===null){const stop=once(server,'exit');server.kill();await stop}
 drafts.close();db.close();closeControl();close();await cleanup()
}
