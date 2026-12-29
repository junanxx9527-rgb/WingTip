import {project,cleanup,dir} from './isolate.mjs'
import path from 'node:path'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const {manage,close,root}=await import('../plugins/wingtip/store.mjs')
assert.equal(root,path.join(dir,'.wingtip'))
const {setting,status,closeControl}=await import('../desktop/control.mjs')
const home=process.env.CODEX_HOME
assert.equal(home,path.join(dir,'.codex'))
const db=new DatabaseSync(path.join(home,'state_5.sqlite'))
const drafts=new DatabaseSync(path.join(home,'.codex-global-state.sqlite'))
const sleep=n=>new Promise(r=>setTimeout(r,n))
let worker,done
try{
 const id=randomUUID(),sessions=path.join(home,'sessions'),file=path.join(sessions,'rollout-'+id+'.jsonl')
 fs.mkdirSync(sessions);fs.writeFileSync(file,'')
 db.exec('create table threads (id text, cwd text, rollout_path text,created_at_ms integer, originator text,thread_source text,archived integer)')
 db.prepare('insert into threads values (?,?,?,?,?,?,0)').run(id,project,file,Date.now()-90000,'Codex Desktop','user')
 drafts.exec('create table settings(scope text,key text,value text)')
 const p=manage('authorize',{project,build:'test'})
 manage('verify',p)
 const layout=execFileSync('desktop/Wingtip.exe',['--anchor'],{encoding:'utf8',windowsHide:true,timeout:7000})
 console.log(layout.trim())
 assert.match(layout,/layout-ok (caret|editor|window) /)
 setting('on',project);setting('drafts',project)
 worker=spawn(process.execPath,['desktop/watch.mjs'],{windowsHide:true,stdio:'inherit'})
 done=once(worker,'exit')
 async function wait(fn){
  for(let i=0;i<80;i++){if(fn(status()))return;await sleep(100)}
  throw Error('等待显示超时 '+JSON.stringify(status()))
 }
 await wait(s=>s.live&&s.threads===1)
 const at=Date.now()
 drafts.prepare("insert into settings values('atom','composer-prompt-drafts-v2',?)").run(JSON.stringify({['local:'+id]:{prompt:'这个不行，再改改'}}))
 await wait(s=>s.draftShown===1||s.problem||s.draftState?.includes('收起'))
 const s=status()
 console.log('draft',s.draftState,s.placed,s.focusPreserved,'ms',Date.now()-at)
 assert.equal(s.draftShown,1)
 assert.equal(s.focusPreserved,true)
 assert.match(s.placed,/^(caret|editor|window|phrase)$/)
 await sleep(5200)
}finally{
 setting('off')
 if(worker){const timer=setTimeout(()=>worker.kill(),3500);await done;clearTimeout(timer)}
 db.close();drafts.close();closeControl();close();await cleanup()
}
