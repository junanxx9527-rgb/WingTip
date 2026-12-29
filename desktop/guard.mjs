// A single supervisor per local profile. Explicit off/revoke always wins.
import {createServer} from 'node:net'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {root,manage,close} from '../plugins/wingtip/store.mjs'
import {scope,folder,status,setting,closeControl} from './control.mjs'
const name='\\\\.\\pipe\\wingtip-guard-'+createHash('sha256').update(root.toLowerCase()).digest('hex').slice(0,24)
const lock=createServer(socket=>socket.end())
try{lock.listen(name);await once(lock,'listening')}catch(e){if(e.code==='EADDRINUSE')process.exit(0);throw e}
try{
 let backoff=1000
 while(scope().enabled){
  const current=scope()
  const grant=manage('details',current)
  if(!['ready','pending'].includes(grant.status)){setting(grant.status==='off'?'revoke':'off');break}
  if(status().live){await delay(2500);continue}
  const t=Date.now()
  const proc=spawn(process.execPath,[path.join(folder,'watch.mjs')],{windowsHide:true,cwd:folder,stdio:'ignore'})
  const watchdog=setInterval(()=>{
   if(Date.now()-t>30000&&!status().live&&proc.exitCode===null)proc.kill()
  },10000)
  try{await once(proc,'exit')}finally{clearInterval(watchdog)}
  if(!scope().enabled)break
  backoff=Date.now()-t>15000?1000:Math.min(60000,backoff*2)
  await delay(backoff)
 }
}finally{lock.close();closeControl();close()}
