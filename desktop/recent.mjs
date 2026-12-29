import {DatabaseSync} from 'node:sqlite'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import {location,event} from './events.mjs'
import {manage,key} from '../plugins/wingtip/store.mjs'

// User-triggered only. List metadata first, read the selected thread on a second click.
export function recent({project,id},home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')){
 const p=key(project)
 if(manage('details',{project:p}).status!=='ready')throw Error('请先验证当前项目。')
 const db=new DatabaseSync(path.join(home,'state_5.sqlite'),{readOnly:true})
 try{
  const rows=db.prepare("select id,cwd,rollout_path,originator,thread_source,archived from threads where archived=0 and originator='Codex Desktop' and thread_source='user' and cwd collate nocase in (?,?)").all(p,path.toNamespacedPath(p))
  const valid=[]
  for(const row of rows){
   if(id&&row.id!==id)continue
   const file=location(home,row,{project:p})
   if(!file)continue
   if(id)return {text:excerpt(file)}
   valid.push({id:row.id,at:fs.statSync(file).mtimeMs})
  }
  if(id)throw Error('这段会话已经不可用，请重新选择。')
  return {threads:valid.sort((a,b)=>b.at-a.at).slice(0,12)}
 }finally{db.close()}
}
function excerpt(file){
 const f=fs.openSync(file,'r')
 try{
  const size=fs.fstatSync(f).size,len=Math.min(4194304,size)
  const buf=Buffer.alloc(len),n=fs.readSync(f,buf,0,len,size-len)
  const lines=buf.toString('utf8',0,n).split('\n')
  if(size>len)lines.shift()
  const out=[]
  for(let i=lines.length-1;i>=0&&out.length<8;i--){
   let m
   try{m=event(lines[i],0)}catch{continue}
   if(!m||/密码|密钥|验证码|口令|api[_ -]?key|password|bearer |secret|sk-[a-z0-9]{10}|^<[^>]+>/i.test(m.text))continue
   const text=m.text.replace(/\s+/g,' ')
   out.unshift((m.role==='user'?'我':'Codex')+' · '+text.slice(0,700)+(text.length>700?'…':''))
  }
  if(!out.length)throw Error('最近的记录里没有可复盘的短消息。请手动选择片段。')
  return out.join('\n')
 }finally{fs.closeSync(f)}
}
