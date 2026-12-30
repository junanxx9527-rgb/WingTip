import {overlayPacket,encodeLine} from './overlay.mjs'
import {draftReader,change,settle} from './drafts.mjs'
import {feedbackState} from './feedback.mjs'
const feedback=feedbackState()
import os from 'node:os'
import {example} from './brief.mjs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {DatabaseSync} from 'node:sqlite'
import {root} from '../plugins/wingtip/store.mjs'
import {scope,report,setting,folder,field,reserveReview,position,savePosition} from './control.mjs'
import {reviewer} from './reviewer.mjs'
import {adapt,offered,observe,totals} from './response.mjs'
import {location,cursor,consume,consider,allowed} from './events.mjs'
const isolated=process.argv.includes('--isolated')&&!!process.env.WINGTIP_DATA&&path.basename(root)==='.wingtip'&&path.basename(path.dirname(root)).startsWith('wingtip-check-')
const home=isolated?path.join(root,'index'):(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'))
const ui=spawn(path.join(folder,isolated&&process.env.WINGTIP_STAGING==='1'?'Wingtip.next.exe':'Wingtip.exe'),isolated?['--isolated']:[],{windowsHide:false,stdio:['pipe','pipe','ignore']})
let displayError='',reader,version,tidy=0,retry=0,draftState='',draftChanges=0,recent,muted=false
let currentPosition
let draftOutcome='',draftShown=0,placed='',modelPlacement=''
const outcome=value=>{draftOutcome=value}
let seenVisible=0,focusPreserved=null,active=false,source,lastScope,problem='',last,received=0,shown=0,notice,started=Date.now(),test=0
const db=new DatabaseSync(path.join(root,'personal.sqlite'),{readOnly:true})
const projectStatus=db.prepare("SELECT json_extract(data,'$.status') as status,json_extract(data,'$.disabled') as disabled FROM project WHERE id=?")
const practice=db.prepare("SELECT case when json_extract(data,'$.practiceOn') then json_extract(data,'$.practice') end as rows FROM project WHERE id=?")
const threads=new Map()
let counts=totals(),observing=0,suspended=false,study=null
let pendingAt=0,smartSince=0,probe=0
const demoThread={}
const answers=[]
function eligible(job){
 const {c,meta:m}=job,s=scope()
 if(!active||suspended||!s.enabled||s.muted||s.smartSince!==m.since||s.generation!==m.generation||s.project!==m.project||
    projectStatus.get(m.project)?.status!=='ready')return false
 if(m.probe)return m.probe===s.smartProbe&&Date.now()-m.probe<45000
 if(threads.get(m.id)!==c||!c.match||c.muted||c.pending||!allowed(c,'',Date.now()))return false
 const row=source.prepare("select id,cwd,rollout_path,originator,thread_source,archived from threads where id=?").get(m.id)
 return !!location(home,row,{project:m.project})
}
const advisor=reviewer({
 ready:j=>{try{return eligible(j)}catch{return false}},
 reserve:j=>reserveReview(j.meta.project,j.meta.since),
 deliver(j,card,fallback){
  const choice=fallback?j.meta.local:card
  if(!choice||feedback.suppressed(j.meta.id,choice.id,choice.advanced))return false
  if(!j.meta.probe&&choice.model&&!personal(choice,scope()))return false
  answers.push({j,choice});return true
 }
})
function flushReviews(){
 for(const {j,choice} of answers.splice(0)){
  const {c,meta:m}=j
  if(notice?.awaiting||j.history!==c.history||Date.now()-j.at>45000||!eligible(j))continue
  if(m.probe){if(!notice?.awaiting)show(choice,null,true);continue}
  const disabled=JSON.parse(projectStatus.get(m.project).disabled||'[]')
  if(!allowed(c,choice.id,Date.now(),disabled)||feedback.suppressed(m.id,choice.id,choice.advanced))continue
  const next=personal(choice,scope())
  if(next){c.pending=true;show(next,m.id,false,false,j.history.at(-1)?.text,choice)}
 }
}
function resetSmart(){
 modelPlacement=''
 advisor.clear();advisor.forget(demoThread);answers.length=0
 for(const c of threads.values())advisor.forget(c)
}
function logField(n,kind,extra={}){
 if(!n?.study||n.preview||n.replay||!n.id||!threads.get(n.id)?.match)return
 try{return field.event(lastScope.project,n.study,kind,{topic:n.card.id,origin:n.card.model?'model':'local',stage:n.card.draft?'draft':n.card.advanced?(n.card.reply?'advanced':'discovery'):n.card.reply?'reply':'sent',...extra})}
 catch{displayError='实测记录写入失败，请检查本机存储'}
}
function personal(card,s){
 return adapt(card,JSON.parse(practice.get(s.project)?.rows||'[]'))
}
const send=(...a)=>ui.stdin.write(encodeLine(a))
// Pass only a catalogue id to a transient local manager. No transcript in the URL or on disk.
let launcher,managerUrl
function openStudio(id=''){
 const visit=()=>spawn('rundll32.exe',['url.dll,FileProtocolHandler',managerUrl+(id?'.'+id:'')],{stdio:'ignore',windowsHide:true}).unref()
 if(managerUrl)return visit()
 if(launcher)return
 launcher=spawn(process.execPath,[path.join(folder,'../server.mjs'),'--tray'],{cwd:path.dirname(folder),windowsHide:true,stdio:['ignore','ignore','ignore','ipc']})
 launcher.on('message',url=>{if(/^http:\/\/127\.0\.0\.1:\d+\/#\w+$/.test(url)){managerUrl=url;visit()}})
 launcher.on('exit',()=>{managerUrl=launcher=null})
 launcher.on('error',()=>{managerUrl=launcher=null;displayError='无法打开协作导师，请双击启动脚本。'})
}
function update(){
 report({pid:process.pid,smartSince,smart:smartSince?{...advisor.summary(),placement:modelPlacement}:null,counts:observing?counts:null,observing,draftState,draftChanges,draftShown,placed,seenVisible,focusPreserved,generation:lastScope?.generation,threads:threads.size,received,shown,last,problem:problem||displayError,running:active})
}
function show(card,id,preview=false,replay=false,sourceText='',modelCard=card){
 if(!card)return
 notice={id,card,preview,replay,observing,study:threads.get(id)?.match?study:null,awaiting:true}
 send(...overlayPacket(card,{preview,replay,sourceText,modelCard,feedback:feedback.offer(notice)}))
}
function demo(){
 show(example,null,true)
}
function resetDrafts(){
 reader?.close();reader=null;version=undefined;draftOutcome=''
 for(const c of threads.values()){delete c.edit;c.due=0;if(c.follow?.draft)delete c.follow;if(c.studyFollow?.follow?.draft)delete c.studyFollow}
 if(notice?.card.draft){send('clear');notice=null}
}
function drafts(s,disabled,now){
 if(!s.drafts||s.muted){
  if(reader)resetDrafts()
  draftState=s.drafts?'静音暂停':'关闭'
  return
 }
 if(now<retry)return
 try{
  reader??=draftReader(home)
  const rev=reader.version()
  for(const [id,c] of threads){
   if(c.muted||!c.match){delete c.edit;c.due=0;continue}
   if(version!==rev||c.edit===undefined){
    const value=reader.read(id)
    const pending=c.due
    if(change(c,value,now)){
     if(value){draftChanges++;outcome('已收到输入，等待停笔')}
     else if(pending)outcome('停笔前已清空')
     if(notice?.id===id&&notice.card.draft){send('clear');notice=null}
    }
   }
   const card=settle(c,now,disabled,()=>reader.read(id),outcome)
   if(!card)continue
   if(c.pending||notice?.awaiting){outcome('已有提示正在显示');continue}
   const check=scope()
   if(!check.muted&&check.drafts&&check.enabled&&check.generation===s.generation&&check.project===s.project){
    if(feedback.suppressed(id,card.id,card.advanced)){outcome('已按你的选择略过此类提醒');continue}
    const next=personal(card,s)
    if(!next){outcome('已根据练习记录减少提醒');continue}
    outcome('正在显示输入提醒');show(next,id)
   }
  }
  if(draftOutcome)draftState=draftOutcome
  else if(rev!==version)draftState=reader.available()?'已连接，等待草稿变化':'等待 Codex 保存草稿'
  version=rev
 }catch{resetDrafts();retry=now+6000;draftState='暂时读不到草稿，仍跟随已发送消息'}
}
function tick(){
 if(!active)return
 const s=scope()
 const saved=position()
 if(saved!==currentPosition){currentPosition=saved;send('position',saved)}
 if(!s.enabled){resetSmart();observing=0;counts=totals();send('exit');return}
 if(s.generation!==lastScope?.generation){
  resetSmart();feedback.clear();resetDrafts();recent=null;draftChanges=draftShown=0;placed='';received=shown=seenVisible=0;last=undefined;focusPreserved=null;counts=totals();retry=0;threads.clear();notice=null;started=Date.now();lastScope=s;test=s.test||0
  send('clear')
 }
 if((s.smartSince||0)!==smartSince){
  resetSmart();smartSince=s.smartSince||0;probe=s.smartProbe||0
  if(recent?.card.model)recent=null
  if(notice?.card.model){const c=threads.get(notice.id);if(c)c.pending=false;send('clear');notice=null}
 }
 const current=field.run(s.project)
 if(current!==study){study=current;for(const c of threads.values())delete c.studyFollow}
 if((s.observing||0)!==observing){
  observing=s.observing||0;counts=totals()
  for(const c of threads.values())delete c.follow
 }
 if(s.muted!==muted){resetSmart();muted=s.muted;send('clear');recent=notice=null}
 if(s.test&&test!==s.test){test=s.test;demo()}
 const p=projectStatus.get(s.project)||{}
 if(p.status==='pending'){
  if(!suspended)pendingAt=Date.now()
  if(Date.now()-pendingAt>180000){setting('off');send('exit');return}
  if(!suspended){resetSmart();resetDrafts();threads.clear();recent=notice=null;send('clear');suspended=true}
  problem='正在验证，已暂停读取';send('status','验证中',0,received,shown);update();return
 }
 if(p.status!=='ready'){resetSmart();setting(p.status==='off'?'revoke':'off');send('exit');return}
 if(suspended){started=Date.now();suspended=false;problem='';draftState=''}

 if(!source)source=new DatabaseSync(path.join(home,'state_5.sqlite'),{readOnly:true})
 const names=[s.project,path.toNamespacedPath(s.project)]
 const rows=source.prepare("select id,cwd,rollout_path,created_at_ms,originator,thread_source,archived from threads where archived=0 and originator='Codex Desktop' and thread_source='user' and (cwd=? collate nocase or cwd=? collate nocase or id=?)").all(...names,s.thread||'')
 const seen=new Set()
 problem=''
 for(const row of rows){
  const f=location(home,row,s)
  if(!f)continue
  seen.add(row.id)
  if(!threads.has(row.id))threads.set(row.id,cursor(f,!row.created_at_ms||row.created_at_ms<started))
  const c=threads.get(row.id)
  c.match=names.some(name=>name.toLowerCase()===row.cwd.toLowerCase())
  if(!c.match||c.muted||Date.now()-c.lastAt>900000)advisor.forget(c)
  if(s.muted||c.muted||Date.now()-c.studyFollow?.follow?.at>180000)delete c.studyFollow
  if(s.muted||c.muted||Date.now()-c.follow?.at>180000||!s.drafts&&c.follow?.draft)delete c.follow
  if(Date.now()-c.lastAt>900000||s.muted)c.completed=null
  if(Date.now()-c.lastAt>900000){c.previous='';c.request=''}
  consume(c,f,started,e=>{
   received++;last=Date.now()
   if(notice?.id===row.id&&notice.card.model&&!notice.replay){
    c.pending=false;send('clear');notice=null
   }
   if(e.role==='user'){
    if(c.due)outcome('已发送，按正式消息判断')
    c.due=0
    if(notice?.id===row.id&&notice.card.draft){send('clear');notice=null}
   }
   const disabled=JSON.parse(p.disabled||'[]')
   if(e.role==='user'&&/^win(?:g|d)?tip[，, ]*(?:测试提醒|试用提醒)[。！!]?$/i.test(e.text)){
    advisor.forget(c)
    if(!s.muted&&!c.muted)demo()
    return
   }
   if(observing&&!s.muted)observe(c,e,counts,last)
   if(c.studyFollow&&e.role==='user'){
    const f=c.studyFollow,stats=totals()
    delete c.studyFollow
    if(!s.muted&&!c.muted&&c.match&&study===f.run&&(!f.follow?.draft||s.drafts)){
     observe(f,e,stats,last)
     if(stats.replies)field.event(s.project,study,'follow',{id:f.row,signal:stats.signals>0})
    }
   }
   const card=consider(c,e,last,disabled)
   if(card)card.reply=e.role==='assistant'
   if(smartSince&&c.match&&e.at>=smartSince&&!s.muted&&!c.muted){
    // Keep immediate original-file and spending warnings. All other eligible
    // messages can reach the model even when no local rule found anything.
    const immediate=card&&['M13','M14'].includes(card.id)
    const skip=immediate||!allowed(c,'',last)||c.pending||disabled.length>=26
    if(advisor.offer(c,e,{id:row.id,project:s.project,generation:s.generation,since:smartSince,disabled,local:card,skip}))return
   }else advisor.forget(c)
   if(!card||notice?.awaiting||c.pending||s.muted||scope().generation!==s.generation||scope().muted)return
   if(feedback.suppressed(row.id,card.id,card.advanced))return
   const next=personal(card,s)
   if(!next)return
   c.pending=true
   next.reply=e.role==='assistant'
   show(next,row.id,false,false,e.text)
  })
 }
 for(const id of threads.keys())if(!seen.has(id)){
  advisor.forget(threads.get(id));feedback.forget(id);threads.delete(id)
  if(notice?.id===id){send('clear');notice=null}
 }
 drafts(s,JSON.parse(p.disabled||'[]'),Date.now())
 if(s.smartProbe&&s.smartProbe!==probe){
  probe=s.smartProbe
  if(smartSince&&!s.muted&&Date.now()-probe<8000){
   advisor.forget(demoThread)
   advisor.offer(demoThread,{at:Date.now(),role:'user',text:'要把校友名册按届印在纪念册上。老册按入学年份归届，新册按毕业年份归届。同一个人在两份名单中差了四届。请合并以后直接送印。'},
    {probe,project:s.project,since:smartSince,generation:s.generation,disabled:JSON.parse(p.disabled||'[]')})
  }
 }
 flushReviews();advisor.tick()
 if(recent&&(!seen.has(recent.id)||Date.now()-recent.at>900000))recent=null
 send('status',s.muted?'静音中':threads.size?'跟随中':'等待会话',threads.size,received,shown,s.drafts?'1':'0',draftState,recent?'1':'0',feedback.active?'1':'0',smartSince?'1':'0',smartSince?(s.muted?'静音中':advisor.summary().last):'')
 if(Date.now()-tidy>1000){update();tidy=Date.now()}
}
function safeTick(){
 try{tick()}catch(e){problem='读取项目事件中断 · '+(e.code||'请重新验证项目');resetSmart();resetDrafts();recent=null;threads.clear();started=Date.now();send('status','连接中断',0,received,shown);update()}
}
ui.stdin.on('error',()=>{})
ui.on('exit',()=>{resetSmart();if(active){active=false;observing=0;update()}process.exit(0)})
createInterface({input:ui.stdout}).on('line',data=>{
 const cmd=data.trim()
 if(cmd.startsWith('position|')){savePosition(cmd.slice(9));currentPosition=position();update()}
 if(cmd==='restore-topics'){feedback.clear();safeTick()}
 if(cmd.startsWith('feedback|')&&notice&&threads.has(notice.id)){
  const s=scope()
  if(s.generation===lastScope?.generation&&s.project===lastScope.project&&feedback.respond(cmd,notice,{...s,study:field.run(s.project)},counts)){
   if(notice.row)logField(notice,'feedback',{id:notice.row,vote:cmd.split('|')[1]})
   if(!cmd.startsWith('feedback|useful|'))delete threads.get(notice.id).follow
   notice=null;update()
  }
 }
 if(cmd==='smart-off'){const s=scope();if(s.enabled&&s.smartSince===smartSince)setting('smartOff',s.project);safeTick()}
 if(cmd==='studio')openStudio()
 if(cmd==='drafts'){const s=scope();if(s.enabled)setting(s.drafts?'sentOnly':'drafts',s.project);safeTick()}
 if(cmd==='recall'&&recent&&!scope().muted&&!threads.get(recent.id)?.muted&&Date.now()-recent.at<900000)show(recent.card,recent.id,false,true)
 if(cmd.startsWith('guide|')){
  const id=cmd.match(/M\d\d$/)?.[0]
  if(id)openStudio(notice?.card?.id===id&&notice.card.advanced?'up'+id:id)
 }
 if(cmd.startsWith('placed|'))placed=cmd.split('|')[1]
 if(cmd==='unlocated'){modelPlacement='unlocated';update()}
 if(cmd==='skipped'){
  logField(notice,'skipped')
  const c=threads.get(notice?.id)
  if(c)c.pending=false
  if(notice?.card.draft)outcome('切换窗口，已收起')
  notice=null
 }
 if(cmd==='display-error'){
  logField(notice,'failed')
  displayError='浮窗显示异常，请重新开启桌面提醒'
  const c=threads.get(notice?.id)
  if(notice?.card.draft)outcome('输入提醒显示失败')
  if(c)c.pending=false
  notice=null;update()
 }
 if(cmd==='shown'){
  displayError='';seenVisible++
  if(notice?.card.model&&!notice.preview&&!notice.replay)modelPlacement=placed
  if(notice)notice.awaiting=false
 }
 if(cmd.startsWith('focus-'))focusPreserved=cmd==='focus-ok'
 if(cmd==='ready'){
  active=true;safeTick();setInterval(safeTick,300)
 }else if(cmd==='shown'&&notice&&!notice.preview&&!notice.replay){
  const c=threads.get(notice.id)
  if(c){
   notice.row=logField(notice,'shown')
   if(notice.row){
    c.studyFollow={run:notice.study,row:notice.row}
    offered(c.studyFollow,notice.card,totals(),Date.now())
   }
   if(observing&&observing===notice.observing&&scope().observing===observing)offered(c,notice.card,counts,Date.now())
   if(notice.card.draft){draftShown++;draftState=draftOutcome='发送前提醒已显示'}
   else recent={...notice,at:Date.now()}
   c.pending=false;c.log=c.log.filter(x=>Date.now()-x.at<1800000);c.log.push({id:notice.card.id,at:Date.now()});shown++;update()}
 }else if(cmd==='test')demo()
 else if(cmd==='mute'){setting(scope().muted?'unmute':'mute');send('clear');safeTick()}
 else if(cmd==='thread'&&notice?.id){const c=threads.get(notice.id);if(c){c.muted=true;advisor.forget(c)}recent=null}
 else if(cmd==='off'){resetSmart();setting('off');send('exit')}
})