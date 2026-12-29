import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {ranked} from './opportunities.mjs'
import {record,progress,erasePractice} from './learning.mjs'
import {route,coachRoute} from './routes.mjs'
import {decide,summary,methods} from './engine.mjs'
export const root=process.env.WINGTIP_DATA||path.join(os.homedir(),'.wingtip')
fs.mkdirSync(root,{recursive:true})
const db=new DatabaseSync(path.join(root,'personal.sqlite'))
db.exec('PRAGMA busy_timeout=4000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS project (id TEXT PRIMARY KEY,data TEXT NOT NULL);')
export const close=()=>db.close()
export function key(p){
 if(typeof p!=='string'||!path.isAbsolute(p)||p.startsWith('\\\\'))throw Error('请填写本机项目文件夹的绝对路径')
 if(!fs.statSync(p).isDirectory())throw Error('项目目录无效')
 const real=fs.realpathSync.native(p)
 return process.platform==='win32'?real.toLowerCase():real
}
function update(id,fn){
 db.exec('BEGIN IMMEDIATE')
 try{
  const row=db.prepare('select data from project where id=?').get(id)
  const p=row?JSON.parse(row.data):{project:id,status:'off',records:[],packs:{},muted:[],disabled:[],changes:[]}
  const result=fn(p)
  if(!row||JSON.stringify(p)!==row.data)db.prepare('insert or replace into project values(?,?)').run(id,JSON.stringify(p))
  db.exec('COMMIT')
  return result
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function projects(){
 return db.prepare('select data from project').all().map(row=>{
  const {project,build,status,lastProbe,retention,learn,focus,lastSync}=JSON.parse(row.data)
  return {project,build,status,lastProbe,retention,learn,focus,lastSync}
 })
}
function required(s){if(typeof s!=='string'||!s.trim()||s.length>4000)throw Error('请补齐必要文字，每项限 4000 字');return s.trim()}
const roles=['user','agent','mentor','template','unknown']
function feedback(p,a){
 const r=p.records.find(r=>r.id===a.id)
 if(!r)throw Error('找不到该决定。未开启留存时只在原会话处理。')
 const action=a.action
 if(action==='mute')p.muted=[...new Set([...p.muted,r.task])]
 else if(action==='unmute')p.muted=p.muted.filter(t=>t!==r.task)
 else if(action==='accept')r.accepted=true
 else if(action==='execute'){r.executed=true;r.executor=roles.includes(a.executor)?a.executor:'unknown'}
 else if(['ignore','planned','progress','goal','failed'].includes(action)){
  r.correction=action;r.note=String(a.reason||'').slice(0,500)
  if(action!=='ignore')r.invalid=true
 }else if(['outcome','correct'].includes(action)){
  for(const k of ['proposer','chooser','executor'])if(a[k]!==undefined)r[k]=roles.includes(a[k])?a[k]:'unknown'
  for(const k of ['reason','result','evidence'])if(a[k]!==undefined)r[k]=String(a[k]).slice(0,1000)
  for(const k of ['unaided','novel','supported'])if(a[k]!==undefined)r[k]=a[k]===true
  r.checked=!!(r.evidence?.trim()&&r.result?.trim())
  r.updated=Date.now()
 }else throw Error('不支持此反馈')
 return {id:r.id,accepted:!!r.accepted,executed:!!r.executed,verification:r.checked?'有用户提供的结果和验收引用':'未知',correction:r.correction,muted:p.muted.includes(r.task)}
}
export function manage(action,a){
 const id=action==='authorize'?key(a.project):process.platform==='win32'?a.project?.toLowerCase():a.project
 if(!id||action!=='authorize'&&!db.prepare('select 1 from project where id=?').get(id))throw Error('请先授权此项目')
 return update(id,p=>{
  switch(action){
   case 'authorize':
    p.status='pending';p.build=a.build;p.nonce=randomUUID();p.retention=a.retention===true;p.learn=a.learn===true;break
   case 'verify':
    if(!p.nonce||p.nonce!==a.nonce||p.status!=='pending'||p.build!==a.build)throw Error('验证请求已失效')
    p.status='ready';p.lastProbe=Date.now();delete p.nonce;break
   case 'retry':if(p.status==='off')throw Error('需重新授权');p.status='pending';p.nonce=randomUUID();p.build=a.build;break
   case 'revoke':p.practiceOn=false;p.status='off';p.packs={};p.disabled=[];p.muted=[];p.retention=false;p.learn=false;p.focus='';delete p.nonce;break
   case 'pause':if(p.status!=='ready')throw Error('尚未验证');p.status='paused';break
   case 'resume':if(p.status!=='paused')throw Error('尚未暂停');p.status='ready';break
   case 'settings':p.retention=a.retention===true;p.learn=a.learn===true;p.focus=String(a.focus||'').slice(0,100);break
   case 'studio':{
    const rows=p.practice||[]
    if(a.action==='erase')p.practice=erasePractice(rows,a.id)
    else if(a.action==='disable')p.practiceOn=false
    else if(p.status!=='ready')throw Error('请先恢复项目，或选择仅本页。')
    else if(a.action==='enable')p.practiceOn=true
    else if(a.action==='log'){
     if(!p.practiceOn||p.disabled.includes(a.entry?.topic))throw Error('该项目没有启用学习记录或方法已停用。')
     const entry=record(rows,a.entry)
     if(entry.type!=='lesson'||!rows.some(x=>x.type==='lesson'&&x.topic===entry.topic))p.practice=[...rows,{...entry,id:randomUUID()}]
    }else if(a.action!=='read')throw Error('未知学习操作')
    return {on:!!p.practiceOn,logs:p.practiceOn?p.practice||[]:[],count:p.practice?.length||0,disabled:p.disabled,versions:Object.fromEntries(Object.entries(p.packs).map(([k,v])=>[k,v?.version]))}
   }
   case 'delete':
    if(a.id==='*')p.practice=[]
    p.records=p.records.filter(r=>a.id!=='*'&&r.id!==a.id)
    p.muted=p.muted.filter(t=>p.records.some(r=>r.task===t));break
   case 'feedback':return feedback(p,a)
   case 'method':{
    if(p.status!=='ready'||!Object.hasOwn(methods,a.method))throw Error('请先接入并验证项目')
    const m=a.method
    p.disabled=p.disabled.filter(x=>x!==m)
    if(a.disable){p.disabled.push(m);delete p.packs[m]}
    else if(a.rollback){p.packs[m]=p.packs[m]?.previous||null}
    else if(p.packs[m]?.version!==(a.version||'draft1'))p.packs[m]={version:a.version||'draft1',source:a.source||'v0.4',boundary:a.boundary,adapter:a.adapter,previous:p.packs[m]||null}
    else break
    p.changes.push({at:Date.now(),method:m,reason:a.disable?'已停用':a.rollback?'手动回退':'确认使用',version:p.packs[m]?.version})
    break
   }
   case 'sync':{
    for(const [m,pack] of Object.entries(p.packs)){
     function filter(v){if(!v)return null
      const previous=filter(v.previous)
      if(a.revoked.includes(v.version)){p.changes.push({at:Date.now(),method:m,version:v.version,reason:'收到撤回，已回退至可用版本或基础求助'});return previous}
      return {...v,previous}
     }
     p.packs[m]=filter(pack)
    }
    p.lastSync=Date.now();break
   }
   case 'details':break
   default:throw Error('未知项目操作')
  }
  return {...p,summary:p.retention?summary(p.records):{}}
 })
}
export function invoke(name,a){
 const id=key(a.project)
 if(id!==key(process.cwd()))throw Error('未授权跨项目访问，请从已验证的项目根目录启动 Codex。')
 if(!db.prepare('select 1 from project where id=?').get(id))throw Error('当前项目尚未授权，请先在 Wingtip 接入。')
 return update(id,p=>{
  if(name==='probe'){
   if(p.status==='off'||(a.nonce&&p.nonce!==a.nonce))throw Error('未授权或请求已过期')
   return {project:id,nonce:a.nonce,status:p.status,mode:'仅求助',adapter:'1.0.0',retention:p.retention,learn:p.learn}
  }
  if(p.status!=='ready')throw Error('当前项目未验证或已暂停。请在插件接入页处理。')
  if(name==='feedback'){
   if(!p.retention)throw Error('已关闭留存，请仅在当前会话纠正。')
   return feedback(p,a)
  }
  if(name!=='coach')throw Error('未知操作')
  const task=required(a.task),node=required(a.node),rev=a.goalRev??1
  if(!Number.isSafeInteger(rev)||rev<1)throw Error('目标版本无效')
  const question=required(a.question),now=Date.now(),records=p.retention?p.records:[]
  const same=records.filter(r=>r.task===task)
  if(same.some(r=>r.rev>rev))throw Error('目标已更新，请使用新版本')
  const history=same.filter(r=>r.rev===rev)
  const duplicate=history.find(r=>r.node===node)
  if(duplicate)return {id:duplicate.id,duplicate:true,correction:duplicate.correction,action:'此决定已登记。有新证据时请使用新决定编号，避免重复计数。'}
  const context=String(a.context||'未指定').slice(0,160)
  const advice=decide({...a,question,context},{...p,records,history,now})
  if(!(advice.assessment==='used'&&!advice.method)&&!(advice.assessment==='gap'&&!route(advice.method))&&!/仅核对已提供的事实|已有等效验收|已有.*回执|原定次数|撤销/.test(advice.action)&&!/^不启动测试/.test(advice.action)&&!a.facts?.equivalent&&!a.facts?.covered&&!a.facts?.noTest&&!a.facts?.planned&&!/不用测试|别测试|不要测试|按计划复测/.test(question)&&!history.some(r=>r.invalid)){
   if(a.intent==='discover'&&!a.facts?.direct){
    const option=ranked(question+' '+(a.evidence||''),p.practiceOn?p.practice||[]:[],p.disabled)[0]
    if(option){
     const {id,title,signal,old,how,check,limit,why}=option
     advice.opportunity={id,title,signal,old,how,check,limit,why,fit:option.fit,firstStep:option.step,support:option.mode,plan:option.plan}
    }
   }
   const guided=coachRoute(question+' '+(a.evidence||''),route(advice.method)&&advice.method!=='M18'?advice.method:null,p.disabled)
   if(guided&&(!advice.method||['learn','discover'].includes(a.intent)||guided.topic===advice.method)){
    advice.guide=guided
    if(p.practiceOn){const h=progress(guided.topic,p.practice||[]);advice.pastPractice={label:h.label,level:h.level}}
   }
  }
  const rid=randomUUID()
  const elapsedMs=Date.now()-now
  if(p.retention){
   p.records.push({id:rid,task,node,rev,at:now,context,skill:advice.skill,method:advice.method,version:advice.version,action:advice.action,
    why:advice.why,counter:advice.counter,check:advice.check,source:advice.source,actor:advice.actor,scope:advice.scope,elapsedMs,basis:String(a.evidence||question).slice(0,240),proposer:'mentor',chooser:'unknown',executor:'unknown',checked:false})
  }
  return {...advice,id:p.retention?rid:null,retained:p.retention,muted:p.muted.includes(task),cost:'未独立调用模型，宿主费用未知',elapsedMs}
 })
}
