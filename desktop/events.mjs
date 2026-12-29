import {userText,userGap,replyGap} from '../plugins/wingtip/diagnose.mjs'
export {userText,userGap,contextGap} from '../plugins/wingtip/diagnose.mjs'
import {boundaries} from '../plugins/wingtip/decision.mjs'
import {opportunity} from './advanced.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {methods} from '../plugins/wingtip/engine.mjs'
import {cardFor} from '../plugins/wingtip/guidance.mjs'
export function event(line,after){
 // Check only the envelope before parsing visible messages. No tools or reasoning.
 if(!/"type"\s*:\s*"response_item"/.test(line)||!/"type"\s*:\s*"message"/.test(line))return
 const x=JSON.parse(line),p=x.payload,at=Date.parse(x.timestamp)
 if(x.type!=='response_item'||p?.type!=='message'||!Array.isArray(p.content))return
 if(!Number.isFinite(at)||at<after||!['assistant','user'].includes(p.role))return
 if(p.role==='assistant'&&p.phase&&p.phase!=='final_answer')return
 const text=p.content?.filter(c=>c.type===(p.role==='user'?'input_text':'output_text')).map(c=>c.text).join('\n').trim()
 if(!text||/<codex_internal_context|<environment_context>|^# AGENTS.md|^<send_user_message_question_reply>|^<subagent_|^<turn_aborted/.test(text))return
 const body=(text.includes('## My request:')?text.split('## My request:').at(-1):text).replace(/\s*<\/?image[^>]*>\s*$/gi,'').replace(/\s*<image[^>]*>\s*$/i,'').trim()
 if(body.length>6000)return
 return {role:p.role,text:body,at,...(p.role==='assistant'&&p.phase!=='final_answer'?{unconfirmed:true}:{})}
}
export function cursor(filename,fromNow){
 const stat=fs.statSync(filename)
 return {pos:fromNow?stat.size:0,ino:stat.ino,tail:'',overflow:false,request:'',previous:'',log:[],muted:false}
}
export function consume(c,file,after,fn){
 const st=fs.statSync(file)
 if(st.size<c.pos||st.ino!==c.ino){Object.assign(c,cursor(file,true));return}
 if(st.size===c.pos)return
 const f=fs.openSync(file,'r')
 try{
  let max=8*1024*1024
  while(c.pos<st.size&&max>0){
   const buf=Buffer.alloc(Math.min(262144,st.size-c.pos))
   const size=fs.readSync(f,buf,0,buf.length,c.pos)
   if(!size)break
   c.pos+=size;max-=size
   const parts=(c.tail+buf.toString('latin1',0,size)).split('\n')
   c.tail=parts.pop()
   for(const b of parts){
    if(c.overflow){c.overflow=false;continue}
    if(!b.includes('"response_item"')||!b.includes('"message"'))continue
    let e
    try{e=event(Buffer.from(b,'latin1').toString('utf8'),after)}catch{continue}
    if(e)fn(e)
   }
   if(c.tail.length>8388608||c.overflow){c.overflow=true;c.tail=''}
  }
 }finally{fs.closeSync(f)}
}
// Compare the category of two consecutive finished requests. Keep no extra message bodies.
function finished(c,e,now){
 if(e.role!=='assistant')return
 const prior=c.completed
 c.completed=null
 const q=c.request
 if(c.muted||!q||/不用|不要|别再|只做|手工核对|不批量|已.{0,4}自动|举例|例如|假如|计划内|Wingtip|问导师|盲评|复测/i.test(q))return
 if(/最后一|到此为止|只剩一|不再需要|无需复用|只处理|别批量|不做自动化|就这两|只要这|不用复用|别提醒/.test(q))return
 if(!/已.{0,7}(导出|提取|转换|整理|生成|汇总|完成|转好|转成|裁剪|保存)/.test(e.text)||/尚未|没有完成|失败|未完成|无法|不成功|自动化|批处理|批量|复用|脚本|已是最后/.test(e.text))return
 // A short follow-up can inherit only the type of work, never the previous content.
 const again=prior&&now-prior.at<=900000&&/^(?:请|也|继续|再|这份|这张|下一份|下一张|第二份|第二张|按上次|照上次|照旧|一样|同样|处理|做|来|一遍|吧|[，。！\s])+$/u.test(q)&&/这份|这张|下一份|下一张|第二份|第二张/.test(q)&&/一样|同样|照旧|照上次|按上次/.test(q)
 const category=again?prior.category:[/转换|转成|导出/,/提取|摘录|抽取/,/整理|汇总|合并/,/裁剪|压缩|缩放/].findIndex(rx=>rx.test(q))
 const material=again?prior.material:[/文档|讲义|文件|pdf|docx/i,/表格|csv|xlsx|报表/i,/图片|照片|海报|png|jpg/i,/访谈|录音|逐字稿|字幕/].findIndex(rx=>rx.test(q))
 if(category<0||material<0)return
 if(again&&![/转换|转成|导出/,/提取|摘录|抽取/,/整理|汇总|合并/,/裁剪|压缩|缩放/][category].test(e.text))return
 c.completed={category,material,at:now}
 if(!prior||prior.category!==category||prior.material!==material||now-prior.at>900000||!again&&!/下一|再一|这份也|这张也|继续|同样|照上|第二|第[三四五六七八九]|接下来/.test(q))return
 return ['M07','还有同类工作吗？','相邻两轮都提到了同类操作，回复也都报告已完成。若后面还有多份，可以先算算复用是否划算。']
}
export function allowed(c,id,now,disabled=[]){
 const recent=c.log.filter(x=>now-x.at<1800000)
 return !disabled.includes(id)&&!c.muted&&recent.length<2&&!recent.some(x=>x.id===id||now-x.at<300000)
}
export function consider(c,e,now,disabled=[]){
 if(now-e.at>120000||e.at>now+30000)return
 if(e.role==='assistant'&&!c.request)return
 if(e.role==='user')e={...e,text:userText(e.text)}
 if(e.role==='user'&&/^(?:Wingtip[，, ]*)?(?:本轮静音|别再提醒这个|本任务静音)[。！]?$/i.test(e.text))c.muted=true
 if(e.role==='user'&&/^(?:Wingtip[，, ]*)?(?:恢复提醒|取消静音)[。！]?$/i.test(e.text))c.muted=false
 const repeated=finished(c,e,now)
 const success=e.role==='assistant'&&(opportunity(c.request,e.text)||repeated)
 const gap=e.role==='user'?userGap(c,e):replyGap(c.request,e.text)||success
 if(gap&&e.role==='assistant')gap[4]=boundaries(c.request).prefix
 if(e.role==='user'){c.request=e.text;c.previous=''}else{c.previous=e.text;c.request=''}
 c.lastAt=now
 if(!gap||!allowed(c,gap[0],now,disabled))return
 const card=cardFor(gap,methods)
 if(gap[3])card.variant=gap[3]
 if(success&&card&&gap===success)card.advanced=true
 return card
}
export function location(home,row,scope){
 if(!row||!/^[0-9a-f-]{36}$/i.test(row.id)||row.originator!=='Codex Desktop'||row.thread_source!=='user'||row.archived)return
 const normal=s=>path.resolve(s.replace(/^\\\\\?\\/,'')).toLowerCase()
 if(normal(row.cwd)!==normal(scope.project)&&row.id!==scope.thread)return
 const file=row.rollout_path.replace(/^\\\\\?\\/,'')
 if(!path.isAbsolute(file)||!normal(file).startsWith(normal(path.join(home,'sessions'))+path.sep)||!file.endsWith(row.id+'.jsonl'))return
 if(!fs.existsSync(file)||normal(fs.realpathSync.native(file))!==normal(file))return
 return file
}