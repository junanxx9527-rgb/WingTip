import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs'
import {cardFor} from '../plugins/wingtip/guidance.mjs'
import {methods} from '../plugins/wingtip/engine.mjs'
import {targetFor} from './targets.mjs'
import {userGap,allowed,userText} from './events.mjs'

// Read one exact local thread key, never enumerate unrelated text or read attachments.
export function promptText(value){
 const p=value?.draft?.prompt??value?.prompt??value
 if(typeof p==='string')return p.length<=1600?p.trim():''
 const doc=p?.document??p
 if(doc?.type!=='doc'||!Array.isArray(doc.content))return ''
 let out='',nodes=0
 function read(n,d){
  if(++nodes>300||d>10||out.length>1600)return
  if(n?.type==='text'&&typeof n.text==='string')out+=n.text
  else if(['paragraph','doc','heading','hard_break','hardBreak','bulletList','listItem','orderedList'].includes(n?.type)){
   if(Array.isArray(n.content))for(const child of n.content)read(child,d+1)
   if(n.type!=='doc')out+='\n'
  }
 }
 read(doc,0)
 return nodes>300||out.length>1600?'':out.trim()
}
export function draftReader(home){
 const name=path.join(home,'.codex-global-state.sqlite')
 if(!fs.existsSync(name)||fs.lstatSync(name).isSymbolicLink())throw Error('未找到本地草稿库')
 const db=new DatabaseSync(name,{readOnly:true})
 try{
  db.exec('PRAGMA busy_timeout=30; PRAGMA query_only=ON')
  const version=db.prepare('PRAGMA data_version')
  const owners="(scope='atom' or scope glob 'electron-owner-atoms:*')"
  const filter=owners+" and key='composer-prompt-drafts-v2'"
  const alias=db.prepare("select scope,value from settings where "+owners+" and key=? limit 2")
  const byClient=db.prepare("select json_quote(json_extract(value,?)) draft from settings where scope=? and key='composer-prompt-drafts-v2'")
  const probe=db.prepare("select 1 from settings where "+filter+" limit 1")
  const query=db.prepare("select json_quote(json_extract(value,?)) draft from settings where "+filter+" and json_type(value,?) in ('object','text') limit 2")
  return {available:()=>!!probe.get(),version:()=>version.get().data_version,close:()=>db.close(),read(id){
   if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))return ''
   const key='$."local:'+id+'"',rows=query.all(key,key)
   if(rows.length>1)return ''
   let raw=rows[0]?.draft
   if(!raw){
    // Some composers still have only the client alias while the local thread binds.
    const found=alias.all('thread-client-id-v1:'+encodeURIComponent('local:'+id))
    if(found.length!==1)return ''
    const client=JSON.parse(found[0].value)
    if(typeof client!=='string'||!/^client-new-thread:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(client))return ''
    raw=byClient.get('$."'+client+'"',found[0].scope)?.draft
   }
   return raw&&raw.length<180000?promptText(JSON.parse(raw)):''
  }}
 }catch(e){db.close();throw e}
}
export function assess(c,text,now,disabled=[],state=()=>{}){
 const original=text
 text=userText(text)
 if(!text||c.muted||/密码|口令|密钥|验证码|token|secret|password|sk-[a-z0-9]|https?:\/\/|不要提醒|只举例|举个例子|示例|不要执行|^\s*[/#]|(^|\s)@/i.test(text)){state('已跳过这次输入');return}
 const e={role:'user',text}
 const gap=userGap(c,e)
 if(!gap){state('已读到输入，暂无建议');return}
 if(!allowed(c,gap[0],now,disabled)){state(disabled.includes(gap[0])?'该提醒已停用':'近期已提醒，暂不重复');return}
 return {...cardFor(gap,methods),variant:gap[3],draft:true,...targetFor(gap[0],original)}
}
// Session-local, do not use this content as a sent request or as learning evidence.
export function change(c,text,now){
 const initial=c.edit===undefined
 const fingerprint=text?createHash('sha256').update(text).digest('hex'):''
 if(c.edit===fingerprint)return false
 c.edit=fingerprint;c.due=!initial&&text?now+850:0
 return !initial
}
export function settle(c,now,disabled,read,state=()=>{}){
 if(!c.due||now<c.due)return
 const late=now-c.due>6000
 c.due=0
 if(late||c.muted){state('已跳过过期输入');return}
 const text=read()
 if(!change(c,text,now))return assess(c,text,now,disabled,state)
 state(text?'输入已更新，等待停笔':'停笔前已清空')
}
