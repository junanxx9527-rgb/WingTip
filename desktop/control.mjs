import fs from 'node:fs'
import {createInterface} from 'node:readline'
import {fieldStore} from './field.mjs'
import {model,effort,dailyLimit} from './review.mjs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {root,key,manage} from '../plugins/wingtip/store.mjs'
export const folder=fileURLToPath(new URL('.',import.meta.url))
const db=new DatabaseSync(path.join(root,'desktop.sqlite'))
db.exec('PRAGMA busy_timeout=2500; CREATE TABLE IF NOT EXISTS control (id INTEGER PRIMARY KEY, data TEXT);')
export const field=fieldStore(db)
const get=id=>JSON.parse(db.prepare('select data from control where id=?').get(id)?.data||'{}')
const put=(id,item)=>db.prepare('insert or replace into control values(?,?)').run(id,JSON.stringify(item))
export const scope=()=>get(1)
export const position=()=>get(4).position||'auto'
export function savePosition(value){
 if(value!=='auto'&&!/^\d{1,2},(?:10000|\d{1,4}),(?:10000|\d{1,4})$/.test(value))throw Error('无效的贴图位置')
 put(4,{position:value})
}
let placement
export function previewPosition(){
 if(placement){placement.show();return placement.ready}
 const child=spawn(path.join(folder,'Wingtip.exe'),['--position'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 const send=(...args)=>child.stdin.write(args.map(x=>Buffer.from(x).toString('base64')).join('|')+'\n')
 const show=()=>send('card','体验 · M09','按住这段文字，拖到想放的位置。','', '松手就能记住位置。点右上角关闭。','','sent')
 let resolve,reject,geometry
 const ready=new Promise((ok,fail)=>{resolve=ok;reject=fail})
 placement={show,ready,child}
 const finish=()=>{clearTimeout(timer);if(placement?.child===child)placement=null;reject(Error('无法显示贴图，请关闭其他定位窗口后重试。'))}
 child.on('error',finish);child.on('exit',finish);child.stdin.on('error',()=>{})
 const timer=setTimeout(()=>{reject(Error('桌面贴图启动超时'));child.kill()},5000)
 createInterface({input:child.stdout}).on('line',line=>{
  if(placement?.child!==child)return
  if(line==='ready'){send('position',position());show()}
  if(line.startsWith('geometry|'))geometry=line.slice(9).split(',').map(Number)
  if(line==='shown'){clearTimeout(timer);resolve({shown:true,geometry})}
  if(line.startsWith('position|'))savePosition(line.slice(9))
  if(['closed','display-error','skipped'].includes(line)){finish();child.stdin.end()}
 })
 return ready
}
export function resetPosition(){
 if(placement){placement.child.stdin.end();placement=null}
 savePosition('auto')
}

// One local daily counter, shared across restarts and project switches. No messages.
function usage(){
 const day=new Date().toLocaleDateString('sv-SE'),r=get(3)
 return r.day===day?r:{day,calls:0}
}
export function reserveReview(project,since){
 db.exec('BEGIN IMMEDIATE')
 try{
  const s=scope(),r=usage()
  if(!since||s.smartSince!==since||!s.enabled||s.project!==project||s.muted||r.calls>=dailyLimit){db.exec('ROLLBACK');return false}
  put(3,{...r,calls:r.calls+1});db.exec('COMMIT');return true
 }catch(e){db.exec('ROLLBACK');throw e}
}
export const report=data=>put(2,{...data,at:Date.now()})
export function status(){
 const s=scope(),r=get(2)
 const live=r.at>Date.now()-7500&&r.generation===s.generation&&r.running
 return {fixed:position()!=='auto',smart:{on:!!s.smartSince,model,effort,dailyLimit,today:usage().calls,...(live&&s.smartSince&&r.smartSince===s.smartSince?r.smart:{})},pid:live?r.pid:null,fieldOn:!!(s.project&&field.run(s.project)),exception:s.thread?.slice(-6),placed:live?r.placed:null,observing:!!s.observing,counts:live&&s.observing&&s.observing===r.observing?r.counts:null,drafts:!!s.drafts,draftState:live?r.draftState:null,draftChanges:live?r.draftChanges:0,draftShown:live?r.draftShown||0:0,seenVisible:r.seenVisible,focusPreserved:r.focusPreserved,project:s.project,enabled:!!s.enabled,live:!!live,muted:!!s.muted,threads:live?r.threads:0,received:r.received||0,shown:r.shown||0,last:r.last,at:r.at,problem:s.enabled&&!live?'桌面助手未连接，请重新开启':r.problem}
}
export function setting(action,project,thread){
 const prev=scope()
 if(action==='revoke'){if(prev.project)field.manage(prev.project,{action:'disable'});put(1,{enabled:false,generation:Date.now()});put(2,{});return}
 if(action==='smartProbe'){
  if(!prev.enabled||!prev.smartSince||prev.muted||prev.project!==key(project)||!status().live||manage('details',prev).status!=='ready')throw Error('请先开启智能提醒并恢复跟随。')
  if(status().smart.busy||usage().calls>=dailyLimit)throw Error('有正在进行的调用或已到今日上限。')
  put(1,{...prev,smartProbe:Date.now()});return
 }
 if(['smartOn','smartOff'].includes(action)){
  if(!prev.enabled||prev.project!==key(project))throw Error('请先确认当前跟随的项目。')
  if(action==='smartOn'&&manage('details',prev).status!=='ready')throw Error('请先验证项目。')
  put(1,{...prev,smartSince:action==='smartOn'?Date.now():0});return
 }
 if(action==='removeException'){
  if(prev.project!==project)throw Error('跟随项目已变化，请刷新。')
  delete prev.thread;put(1,{...prev,generation:Date.now()});return
 }
 if(action==='off'){put(2,{...get(2),counts:null,observing:0});put(1,{...prev,enabled:false,smartSince:0,drafts:false,muted:false,observing:0,generation:Date.now()});return}
 if(action==='mute'||action==='unmute'){put(1,{...prev,muted:action==='mute'});return}
 if(action==='observe'||action==='forgetCounts'){
  if(!prev.enabled||prev.project!==key(project))throw Error('请先确认当前正在跟随的项目。')
  put(1,{...prev,observing:action==='observe'?Date.now():0})
  if(action==='forgetCounts')put(2,{...get(2),counts:null,observing:0})
  return
 }
 if(action==='drafts'||action==='sentOnly'){
  if(!prev.enabled||prev.project!==key(project))throw Error('请先确认当前正在跟随的项目。')
  put(1,{...prev,drafts:action==='drafts'});return
 }
 if(action==='test'){put(1,{...prev,test:Date.now()});return}
 if(action!=='on')throw Error('未知桌面操作')
 const id=key(project)
 if(manage('details',{project:id}).status!=='ready')throw Error('请先验证项目')
 if(thread&&!/^[a-f0-9-]{36}$/.test(thread))throw Error('会话标识错误')
 put(1,{enabled:true,drafts:false,generation:Date.now(),project:id,thread:thread||undefined,muted:false})
}
export async function start(){
 if(!scope().enabled||status().live)return status()
 if(scope().observing)setting('forgetCounts',scope().project)
 if(!fs.existsSync(path.join(folder,'Wingtip.exe')))throw Error('缺少桌面组件，请重新构建。')
 const proc=spawn(process.execPath,[path.join(folder,'guard.mjs')],{cwd:folder,windowsHide:true,detached:true,stdio:'ignore'})
 proc.unref()
 for(let n=0;n<45;n++){
  await new Promise(r=>setTimeout(r,150))
  if(status().live)return status()
 }
 throw Error('桌面组件尚未就绪。请关闭重复的托盘实例并重试。')
}
export const closeControl=()=>db.close()
