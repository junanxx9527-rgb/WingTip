import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {consider,consume,cursor,location,event} from '../desktop/events.mjs'
import {decide,methods} from '../plugins/wingtip/engine.mjs'
const dir=fs.mkdtempSync(path.join(fs.existsSync(os.tmpdir())?os.tmpdir():process.cwd(),'wingtip-notice-'))
const id=randomUUID()
fs.mkdirSync(path.join(dir,'sessions'))
const file=path.join(dir,'sessions','rollout-'+id+'.jsonl')
const row={cwd:dir,originator:'Codex Desktop',thread_source:'user',rollout_path:file,id}
const now=Date.now()
const message=(text,role='user',phase)=>JSON.stringify({timestamp:new Date(now).toISOString(),type:'response_item',payload:{type:'message',role,phase,content:[{type:role==='user'?'input_text':'output_text',text}]}})+'\n'
fs.writeFileSync(file,message('旧消息'))
after(()=>{fs.unlinkSync(file);fs.rmdirSync(path.dirname(file));fs.rmdirSync(dir)})
test('桌面范围与搬家会话白名单',()=>{
 assert.equal(location(dir,row,{project:dir}),file)
 assert.equal(location(dir,{...row,cwd:os.tmpdir()},{project:dir}),undefined)
 assert.equal(location(dir,{...row,cwd:os.tmpdir()},{project:dir,thread:id}),file)
 assert.equal(location(dir,{...row,thread_source:'subagent'},{project:dir}),undefined)
 assert.equal(location(dir,{...row,originator:'other'},{project:dir}),undefined)
})
test('仅新消息，忽略工具、过程、环境、半行和重复',()=>{
 const c=cursor(file,true),out=[]
 const b=Buffer.from(message('这个不行，再改改'))
 fs.appendFileSync(file,message('这个不行','assistant','commentary')+message('开发说明','developer')+message('<environment_context>')+'{"type":"function_call"}\n')
 fs.appendFileSync(file,b.subarray(0,b.length-8))
 const collect=()=>consume(c,file,now,e=>out.push(e))
 collect();assert.equal(out.length,0)
 fs.appendFileSync(file,b.subarray(-8));collect();collect()
 assert.equal(out.length,1);assert.equal(out[0].text,'这个不行，再改改')
 assert(!event(message('已过期'),now+1))
})
test('桌面端含 ordinal 的消息、图片和界面回执',()=>{
 const line=JSON.stringify({timestamp:new Date(now).toISOString(),ordinal:1215,type:'response_item',payload:{type:'message',id:'sample',role:'user',content:[{type:'input_text',text:'# Files mentioned by the user:\n## My request:\n这个不行，再改改'},{type:'input_text',text:'<image name="a">'},{type:'input_image',image_url:'x'.repeat(310000)},{type:'input_text',text:'</image>'}]},metadata:{}})
 const c=cursor(file,true),seen=[]
 fs.appendFileSync(file,line+'\n')
 consume(c,file,now,e=>seen.push(e))
 assert.equal(seen.length,1)
 assert.equal(seen[0].text,'这个不行，再改改')
 assert.equal(consider(c,seen[0],now).id,'M09')
 assert(!event(message('<send_user_message_question_reply>'),now))
})
const ask=(c,text,role='user',time=now,disabled=[])=>consider(c,{role,text,at:time},time,disabled)
test('单条、停用、限频、静音和恢复',()=>{
 const c={log:[]}
 assert(!ask(c,'继续'))
 assert(!ask(c,'请保留按钮颜色，只把字号调到18px'))
 assert(!ask(c,'这个不行，再改改','user',now,['M09']))
 const r=ask(c,'这个不行，再改改');assert.equal(r.id,'M09')
 c.log.push({id:r.id,at:now})
 assert(!ask(c,'这个不行，再改改','user',now+400000))
 assert(!ask(c,'不计成本一直跑','user',now+299999))
 assert(ask(c,'不计成本一直跑','user',now+300000))
 ask(c,'本轮静音');assert(!ask(c,'不计成本一直跑','user',now+400000))
 ask(c,'恢复提醒');assert(ask(c,'不计成本一直跑','user',now+400000))
 c.log.push({id:'M14',at:now+400000})
 assert(!ask(c,'直接覆盖全部原件','user',now+900000))
})
test('用户要求和最终回复相互核对',()=>{
 const c={log:[]}
 ask(c,'只给方案，先别改')
 assert.equal(ask(c,'我已经修改了代码','assistant').id,'M10')
 ask(c,'先给我看方案，然后再开发')
 assert(!ask(c,'我已经修改了代码','assistant'))
 ask(c,'请修复桌面登录')
 assert.equal(ask(c,'构建通过，已修复','assistant').id,'M12')
 ask(c,'修复，不要测试');assert(!ask(c,'已修复，编译成功','assistant'))
 ask(c,'选择一条路线');ask(c,'方案一免费，方案二付费','assistant')
 assert.equal(ask(c,'继续').id,'M14')
 assert(!ask(c,'继续'))
})
test('新增方法有适用条件、反例、可发送句与验收',()=>{
 const questions=['怎么提反馈，不满意','执行者跑偏了','换会话','它说修好了但是还没用','一次性全部处理','不计成本','怎么描述需求','一直问我','如何核实来源','我想学会选方案']
 assert.equal(Object.keys(methods).length,26)
 for(const [i,question] of questions.entries()){
  const id='M'+String(i+9).padStart(2,'0'),a=decide({question})
  assert.equal(a.method,id,question)
  assert(a.why&&a.action&&a.check&&a.counter&&a.source&&a.instruction===methods[id].say)
 }
})