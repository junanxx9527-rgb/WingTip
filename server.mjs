import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {spawn,execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {manage,projects,key} from './plugins/wingtip/store.mjs'
import {skills,decide} from './plugins/wingtip/engine.mjs'
import {identity,library,research,releases} from './lib/research.mjs'
import {detect,install,uninstall,hostCall,installed} from './lib/codex.mjs'

import {recent} from './desktop/recent.mjs'
import {scope,field,status as desktopStatus,setting,start,previewPosition,resetPosition} from './desktop/control.mjs'
let lastUse=Date.now()
const tray=process.argv.includes('--tray')
if(tray)setInterval(()=>{if(!busy&&Date.now()-lastUse>3600000)server.close(()=>process.exit(0))},60000).unref()
const secret=randomBytes(32).toString('hex')
const files={'/wording.mjs':'../desktop/wording.mjs','/targets.mjs':'../desktop/targets.mjs','/sticker.js':'sticker.js','/check.js':'check.js',...Object.fromEntries(['knowledge','decision','intent','diagnose','signals','guidance'].map(s=>['/'+s+'.mjs','../plugins/wingtip/'+s+'.mjs'])),'/opportunities.mjs':'../plugins/wingtip/opportunities.mjs','/studio.js':'studio.js','/studio.css':'studio.css','/routes.mjs':'../plugins/wingtip/routes.mjs','/learning.mjs':'../plugins/wingtip/learning.mjs','/':'index.html','/app.js':'app.js','/art.js':'art.js','/style.css':'style.css'}
for(const asset of ['lift.html','lift.css','lift.js','lift-data.js','field.js','field-summary.js'])files['/'+asset]=asset
let host,busy=false,origin
const revocations=()=>releases().filter(x=>x.revoked).map(x=>x.version)
function sync(){const revoked=revocations();for(const p of projects())if(p.status!=='off')manage('sync',{...p,revoked})}
async function api(token,a){
 const local=token===secret
 if(local)lastUse=Date.now()
 if(!token)throw Error('请从启动窗口重新打开页面')
 const who=identity(local?null:token)
 if(a.op==='state')return {local,...library(who),...(local?{host,installed:installed(),projects:projects(),skills,desktop:desktopStatus()}:{})}
 if(a.op==='research'){
  const result=research(who,a)
  if(['amend','withdraw','retract'].includes(a.action))sync()
  return result
 }
 if(!local)throw Error('只有本机管理器能更改接入')
 if(a.op==='field'){
  const p=manage('details',a)
  if(!['read','disable','erase'].includes(a.action)&&p.status!=='ready')throw Error('请先验证该项目。')
  return field.manage(p.project,a)
 }
 if(a.op==='recent')return recent(a)
 if(a.op==='studio')return manage('studio',a)
 if(a.op==='desktop'){
  if(a.action==='status')return desktopStatus()
  if(a.action==='place')return previewPosition()
  if(a.action==='autoPlace'){resetPosition();return desktopStatus()}
  if(a.action==='on'){
   if(!a.consent)throw Error('请确认项目范围。')
   setting('on',a.project)
   return start()
  }
  if(['drafts','sentOnly','observe','forgetCounts'].includes(a.action)){
   if(a.action==='observe'&&a.consent!==true)throw Error('请确认只汇总本次跟随的提醒与后续消息')
   if(a.action==='drafts'&&a.consent!==true)throw Error('请确认草稿范围')
   setting(a.action,a.project);return desktopStatus()
  }
  if(['smartOn','smartOff','smartProbe'].includes(a.action)){
   if(a.action==='smartOn'&&a.consent!==true)throw Error('请确认仅将新发消息和最终回复交给 Codex 模型。')
   setting(a.action,a.project);return desktopStatus()
  }
  if(a.action==='removeException'){setting('removeException',a.project);return desktopStatus()}
  if(!['mute','unmute','test','off'].includes(a.action))throw Error('未知桌面操作')
  setting(a.action)
  return desktopStatus()
 }
 if(a.op==='stop'){
  if(busy)throw Error('请在验证结束后退出')
  setTimeout(()=>server.close(()=>{if(tray)process.exit(0)}),100)
  return {}
 }
 if(a.op==='trial'){
  if(!['M01','M03','M07'].includes(a.method)||typeof a.question!=='string')throw Error('无效的试算参数')
  return decide({method:a.method,question:a.question,facts:a.facts})
 }
 if(a.op==='detect'){
  host=detect(a.exe)
  for(const p of projects())if(p.status==='ready'&&p.build!==host.build)manage('retry',{...p,build:host.build})
  return host
 }
 if(a.op==='preview'){
  if(!host)throw Error('请先检测本机')
  return {project:key(a.project),...host}
 }
 if(a.op==='install'){
  if(!host||!a.consent)throw Error('请确认接入范围')
  const project=key(a.project)
  install(host.exe)
  host=detect(host.exe)
  const p=manage('authorize',{project,build:host.build,retention:a.retention,learn:a.learn})
  sync()
  return {status:p.status,project}
 }
 if(a.op==='verify'){
  if(busy)throw Error('另一项验证尚未结束')
  busy=true
  try{
   host=detect(host?.exe)
   const p=manage('retry',{project:a.project,build:host.build})
   return await hostCall(host.exe,p.project,async(call,meta)=>{
    const ack=await call('probe',{nonce:p.nonce})
    if(meta.skill!=='wingtip:coach'||!meta.enabled)throw Error('Codex 未启用 wingtip:coach 技能，请检查插件后重试。')
    if(ack.project!==p.project||ack.nonce!==p.nonce||ack.adapter!=='1.0.0'||!['probe','coach','feedback'].every(x=>meta.tools.includes(x)))throw Error('接入器或项目不匹配')
    manage('verify',{project:p.project,nonce:p.nonce,build:host.build})
    return {meta,build:host.build}
   })
  }catch(e){
   const s=scope()
   if(s.project===a.project?.toLowerCase()&&manage('details',a).status==='pending')setting('off')
   throw e
  }finally{busy=false}
 }
 if(a.op==='manage'){
  if(!['details','settings','delete','feedback','revoke','resume','pause'].includes(a.action))throw Error('操作不受支持')
  if(a.action==='resume'){
   host=detect(host?.exe)
   if(manage('details',a).build!==host.build)return manage('retry',{project:a.project,build:host.build})
  }
  const out=manage(a.action,a.action==='feedback'?{...a,action:a.event}:a)
  if(a.action==='revoke')field.manage(out.project,{action:'disable'})
  if(a.action==='delete'&&a.id==='*')field.manage(out.project,{action:'erase'})
  if(['revoke','pause'].includes(a.action)&&scope().project===out.project)setting(a.action==='revoke'?'revoke':'off')
  return out
 }
 if(a.op==='sync'){sync();return {}}
 if(a.op==='method'){
  const rel=a.version&&releases().find(r=>r.version===a.version&&r.method===a.method&&!r.revoked&&r.adapter==='1.0.0')
  if(a.version&&!rel)throw Error('版本已失效或不兼容')
  return manage('method',{project:a.project,method:a.method,source:rel?.source,adapter:rel?.adapter,boundary:rel?.boundary,version:rel?.version,disable:a.disable,rollback:a.rollback})
 }
 if(a.op==='uninstall'){
  if(a.confirm!==true||busy)throw Error('请在验证结束后确认卸载')
  // Keep all grants intact until the installer confirms removal.
  uninstall()
  setting('revoke')
  for(const p of projects()){manage('revoke',p);field.manage(p.project,{action:'disable'})}
  host=null
  if(process.platform==='win32'&&!process.env.WINGTIP_DATA){
   // Only remove our own per-user shortcut. Never touch the login profile in isolated runs.
   try{
    const exe=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe')
    execFileSync(exe,['-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('./desktop/login.ps1',import.meta.url)),'-Action','Remove'],{windowsHide:true,timeout:10000,stdio:'pipe'})
   }catch{return {warning:'插件已卸载，跟随已停止。登录快捷方式未清理，请核对启动文件夹中的 Wingtip Desktop。'}}
  }
  return {}
 }
 throw Error('无效操作')
}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 try{
  if('http://'+req.headers.host!==origin)throw Error('仅接受本机访问')
  if(req.method==='GET'&&Object.hasOwn(files,req.url)){
   const file=files[req.url],type=file.endsWith('html')?'text/html':file.endsWith('js')?'text/javascript':'text/css'
   res.setHeader('Content-Type',type+'; charset=utf-8')
   return res.end(readFileSync(new URL('./web/'+file,import.meta.url)))
  }
  if(req.method!=='POST'||req.url!=='/api'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')throw Error('请求来源不匹配')
  let body='';req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;if(body.length>90000)throw Error('提交内容过长')}
  const data=await api(req.headers['x-wingtip'],JSON.parse(body))
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.end(JSON.stringify(data))
 }catch(e){res.writeHead(400,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:e.message}))}
})
server.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+server.address().port
 sync()
 if(!tray&&scope().enabled)start().catch(e=>console.warn(e.message))
 const url=origin+'/#'+secret
 console.log('Wingtip · 本地管理器已启动。关闭此窗口停止仪表盘，插件仍可按需工作。')
 if(tray&&process.send)process.send(url)
 else console.log(url)
 if(process.argv.includes('--open')&&!process.env.WINGTIP_NO_OPEN&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).unref()
})
