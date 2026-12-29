import {DatabaseSync} from 'node:sqlite'
import {randomUUID,randomBytes,createHash} from 'node:crypto'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
const root=process.env.WINGTIP_DATA||path.join(os.homedir(),'.wingtip')
fs.mkdirSync(root,{recursive:true})
import {methods} from '../plugins/wingtip/engine.mjs'
const db=new DatabaseSync(path.join(root,'research.sqlite'))
db.exec('PRAGMA busy_timeout=4000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS papers(id TEXT PRIMARY KEY,data TEXT); CREATE TABLE IF NOT EXISTS people(hash TEXT PRIMARY KEY,id TEXT UNIQUE,role TEXT); CREATE TABLE IF NOT EXISTS saved(owner TEXT,id TEXT,PRIMARY KEY(owner,id));')
export const close=()=>db.close()
const hash=s=>createHash('sha256').update(s).digest('hex')
export const types={
 '方法发现':['卡点与假设','尝试与适用条件','前后现象','反例或未知项'],
 '实验报告':['问题、对照与指标','输入、版本与预算','全部结果（含失败）','限制和排除项'],
 '复现报告':['原文与复现问题','保持项、变化项和操作','独立结果','限制与反例'],
 '研究论文':['问题与相关工作','方案、数据与复现材料','结果与分析','限制、披露与反例']
}
function check(ok,msg='当前身份、分配或稿件状态不允许此操作'){if(!ok)throw Error(msg)}
const text=(s,max=6000)=>{check(typeof s==='string'&&s.trim()&&s.length<=max,'请填写所有必要字段，并检查长度');return s.trim()}
export function issue(role,id){
 check(['editor','reviewer','replicator','maintainer','author'].includes(role)&&/^[a-zA-Z0-9_-]{2,32}$/.test(id)&&id!=='local','身份或账号格式不正确')
 const token=randomBytes(32).toString('hex')
 db.prepare('insert into people values(?,?,?)').run(hash(token),id,role)
 return token
}
export function identity(token){
 if(!token)return {role:'author',id:'local'}
 const who=db.prepare('select id,role from people where hash=?').get(hash(token));check(who,'无效角色凭证');return who
}
const all=()=>db.prepare('select data from papers').all().map(x=>JSON.parse(x.data))
function publication(p){
 const {id,body,rev,history,outcome,protocol,report,corrections,release,published,withdrawn}=p
 return {id,body,rev,history:history.filter(h=>['publish','amend','release','withdraw','retract'].includes(h.action)).map(({action,at,note})=>({action,at,note})),outcome,protocol,report,corrections,release,published,withdrawn}
}
export function library(who){
 const {role,id}=who,list=all()
 const queue=list.filter(p=>p.author===id||role==='editor'&&p.stage!=='draft'||role==='reviewer'&&p.reviewer===id||role==='replicator'&&p.replicator===id||role==='maintainer'&&p.published)
  .map(p=>{
   if(p.author===id)return p
   const {lastKey,...shared}=p
   shared.body=p.versions.at(-1).body
   shared.history=p.history.filter(h=>h.action!=='save')
   return shared
  })
 return {who,types,methods,papers:list.filter(p=>p.published).map(publication),queue,
  people:role==='editor'?db.prepare("select id,role from people where role in ('reviewer','replicator')").all():[],
  saved:db.prepare('select id from saved where owner=?').all(id).map(x=>x.id)}
}
function bodyOf(b,strict){
 const out={}
 for(const key of ['type','title','by','question','procedure','results','limits','method']){
  const val=String(b?.[key]??'').trim()
  check(val.length<=6000,'单个字段最多 6000 字')
  out[key]=strict&&key!=='method'?text(val):val
 }
 check(Object.hasOwn(types,out.type)&&(!out.method||Object.hasOwn(methods,out.method)),'类型或方法编号无效')
 if(strict)check(!/(?:[a-z]:[\\/]|\/Users\/|\/home\/|sk-[\w-]{12,}|-----BEGIN .*PRIVATE KEY|bearer\s+\S+|(?:password|api_key)\s*[:=]\s*\S+)/i.test(Object.values(out).join('\n')),'可能含有本机路径或凭据，请先脱敏')
 return out
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export function research(w,a){
 db.exec('BEGIN IMMEDIATE')
 try{
  const result=mutate(w,a)
  db.exec('COMMIT')
  return result
 }catch(e){db.exec('ROLLBACK');throw e}
}
function mutate(w,a){
 const {id,role}=w,act=a.action
 if(act==='bookmark'){
  const item=text(a.id,80)
  db.prepare(a.on?'insert or ignore into saved values(?,?)':'delete from saved where owner=? and id=?').run(id,item)
  return {}
 }
 let p=all().find(x=>x.id===a.id)
 if(!a.id&&act==='submit'&&role==='author'&&a.key){
  const prior=all().find(x=>x.author===id&&x.lastKey===a.key)
  if(prior){check(same(prior.body,bodyOf(a.body,true)),'提交编号冲突');return prior}
 }
 if(!a.id&&['save','submit'].includes(act)&&role==='author')p={id:'R-'+randomUUID().slice(0,8).toUpperCase(),author:id,stage:'draft',seq:0,rev:0,history:[],versions:[],corrections:[]}
 check(p,'未找到稿件')
 const own=p.author===id,editor=role==='editor'&&!own,keeper=role==='maintainer'&&!own,stage=p.stage
 if(act==='submit'&&own&&p.lastKey&&p.lastKey===a.key&&same(p.body,bodyOf(a.body,true)))return p
 check(p.seq===(a.seq??0),'记录已更新，请刷新查看最新版本')
 let note=''
 if(act==='save'||act==='submit'||act==='discard'){
  check(own&&['draft','revise'].includes(stage))
  if(act==='discard'){check(stage==='draft');db.prepare('delete from papers where id=?').run(p.id);return {}}
  p.body=bodyOf(a.body,act==='submit')
  if(act==='submit'){
   check(a.consent===true&&typeof a.key==='string'&&a.key.length>0,'必须预览并确认署名、脱敏及本地可见范围')
   check(!same(p.body,p.versions.at(-1)?.body),'退修后请修改正文再提交')
   if(p.rev)check(['question','procedure','results','limits'].some(k=>p.body[k]!==p.versions.at(-1).body[k]),'请根据意见修订正文')
   p.rev++;p.lastKey=a.key;p.stage='submitted'
   p.versions.push({rev:p.rev,body:p.body,at:Date.now(),consent:'本地研究库'})
   for(const k of ['reviewer','replicator','report','outcome','protocol','recommended'])delete p[k]
  }
 }else if(act==='assign'){
  check(editor&&stage==='submitted'&&a.checked===true,'请编辑先核对重复和利益冲突')
  check(db.prepare('select 1 from people where id=? and role=?').get(a.to,'reviewer')&&a.to!==p.author)
  p.reviewer=a.to;p.stage='review'
 }else if(act==='revise'||act==='reject'){
  check(editor&&['submitted','review','reviewed','replicated'].includes(stage)||!own&&stage==='review'&&id===p.reviewer)
  note=text(a.note);p.stage=act
 }else if(act==='recommend'){
  check(!own&&stage==='review'&&id===p.reviewer);note=text(a.note);p.stage='reviewed';p.recommended=true
 }else if(act==='replicate'){
  check(editor&&stage==='reviewed'&&db.prepare('select 1 from people where id=? and role=?').get(a.to,'replicator')&&![p.author,p.reviewer].includes(a.to))
  p.replicator=a.to;p.stage='assigned'
 }else if(act==='freeze'){
  check(!own&&stage==='assigned'&&id===p.replicator)
  p.protocol=Object.fromEntries(['input','comparison','budget','exclude','stop'].map(k=>[k,text(a[k])]))
  p.stage='frozen'
 }else if(act==='report'){
  check(!own&&stage==='frozen'&&id===p.replicator&&['支持','无增益','相反','不确定'].includes(a.outcome))
  p.outcome=a.outcome;p.report=text(a.note);p.stage='replicated'
 }else if(act==='publish'){
  check(editor&&['reviewed','replicated'].includes(stage)&&p.recommended)
  note=text(a.note);p.stage='published';p.published=Date.now()
 }else if(act==='release'){
  check(keeper&&stage==='published'&&p.outcome==='支持'&&p.body.method&&a.checked===true&&!p.release&&!p.corrections.length,'仅可发行经过支持性复现、无待处理更正且已复核边界的关联方法')
  note=text(a.note)
  p.release={source:p.id,version:p.body.method+'-'+p.id+'-r'+p.rev,method:p.body.method,adapter:'1.0.0',boundary:note,at:Date.now()}
 }else if(['amend','withdraw','retract'].includes(act)){
  check(stage==='published'&&(act==='withdraw'?keeper&&p.release&&!p.release.revoked:editor))
  note=text(a.note);p.corrections.push({at:Date.now(),note,act})
  if(p.release)p.release.revoked=true
  if(act==='retract'){p.stage='retracted';p.withdrawn=true}
 }else throw Error('未知研究操作')
 p.seq++
 p.history.push({actor:id,action:act,rev:p.rev,note,at:Date.now(),stage:p.stage,...(act==='freeze'?{protocol:p.protocol}:act==='report'?{report:p.report,outcome:p.outcome}:{})})
 db.prepare('insert or replace into papers values(?,?)').run(p.id,JSON.stringify(p))
 return p
}
export const releases=()=>all().filter(p=>p.release).map(p=>p.release)
